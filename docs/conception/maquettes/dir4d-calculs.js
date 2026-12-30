'use strict';
// DIR-4d : calculs de REFERENCE des messages (1) « Couverture du pont insuffisante » et (2) « Commande impossible aujourd'hui »,
// écrits au-dessus du VRAI moteur de production (nexus-carburant-commande-moteur.js, aucune ligne modifiée). Prototype de la fiche,
// pas du code livré : la règle codée devra donner les mêmes nombres. Valeurs fictives : « Station A (fictive) ».
const fs = require('fs'), path = require('path'), vm = require('vm');
const RACINE = path.join(__dirname, '..', '..', '..');
function chargerMoteur(patch) {
  let s = fs.readFileSync(path.join(RACINE, 'nexus-carburant-commande-moteur.js'), 'utf8');
  if (patch) s = patch(s);
  const sb = { console }; vm.createContext(sb); vm.runInContext(s, sb); return sb.NexusCarburantCommandeMoteur;
}
const PAS = 1000;
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const jjmm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const CONFIG = (extra) => Object.assign({ cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 }, extra || {});
function historique(debut, ventes) { const h = []; for (let i = 60; i >= 1; i--) { const d = plus(debut, -i); h.push({ date: d, ventes: { go: null, sp95: ventes(d), gnr: null } }); } return h; }

// Évaluation du jour avec le vrai moteur ; renvoie aussi les entrées pour les calculs de référence.
function evaluer(M, o, jour, heure) {
  const config = CONFIG(o.cfg), hist = historique(jour, o.ventes);
  const cm = hist.slice(-14).reduce((s, h) => s + h.ventes.sp95, 0) / 14;
  const args = { carburant: 'sp95', maintenantISO: jour, heureMaintenantHHMM: heure || '08:00', config, joursFeriesISO: o.feries || [], joursFermesISO: o.fermes || [], stockActuelL: o.stock, limiteRemplissageL: o.cap, consommationMoyenneJour: cm, historiqueParJour: hist, stockFiable: true };
  const ev = M.evaluerCarburant(args);
  const fin = ev.scenarioMaintenant && ev.scenarioMaintenant.livraisonISO ? M.estFinDeMois(ev.scenarioMaintenant.livraisonISO) : false;
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: !fin });
  return { ev, g, args, config, hist, cm, volume: g.commandeRecommandee ? (g.commandeRecommandee.volumes.sp95 || 0) : 0 };
}

// (1) Couverture du pont : besoin brut jusqu'à la livraison d'après le pont, moins ce que la cuve peut recevoir.
// Y = capacité disponible à la livraison, arrondie au millier inférieur, jamais au-delà de la limite de remplissage (un stock prévu négatif
// gonfle la capacité : on ne peut pas recevoir plus que la cuve vide). X = manque, arrondi au millier supérieur. Ne change ni l'état ni le volume.
function couverturePont(M, r) {
  const ap = r.ev.avantPont; if (!ap) return null;
  const B = M.besoinCouvrantLivraisonSuivante({ scenario: r.ev.scenarioMaintenant, config: r.config, joursFeriesISO: r.args.joursFeriesISO, historiqueParJour: r.hist, carburant: 'sp95', joursFermesISO: r.args.joursFermesISO, livraisonSuivanteForceeISO: ap.livraisonApresPontISO });
  if (B == null || !(B > 0)) return null;
  const capa = Math.min(Math.max(0, r.ev.capaciteDisponibleL), r.args.limiteRemplissageL);
  const Y = Math.floor(capa / PAS) * PAS;
  const manque = Math.ceil(Math.max(0, B - Y) / PAS) * PAS;
  return { besoinL: B, capaciteL: Y, manqueCouverturePontL: manque, jusquAuISO: ap.livraisonApresPontISO };
}

// (2) Commande impossible : état « sécurité » ou « moment idéal », mais capacité disponible à la livraison sous le minimum camion.
// Prochaine possibilité : premier jour de commande ultérieur (14 jours au plus) où la capacité à la livraison atteint le minimum.
// Rupture estimée : premier jour où le stock, sans aucune livraison, passerait sous zéro.
function commandeImpossible(M, o, jour, r) {
  const ev = r.ev, sc = ev.scenarioMaintenant; if (!sc || !sc.livraisonISO) return null;
  const minL = r.config.minimum_camion_litres;
  if (!(ev.etat === 'securite' || ev.etat === 'moment_ideal') || !(ev.capaciteDisponibleL < minL)) return null;
  const Y = Math.floor(Math.max(0, ev.capaciteDisponibleL) / PAS) * PAS;
  let prochaine = null;
  const bloques = M.unionJours(r.args.joursFeriesISO, r.args.joursFermesISO);
  for (let i = 1; i <= 14 && !prochaine; i++) {
    const d = plus(jour, i);
    if (r.config.jours_commande_iso && M.estJourCommandePossible(d, r.config, bloques) !== true) continue;
    const s = M.evaluerScenarioCommande(Object.assign({}, r.args, { dateCommandeISO: d, heureCommandeHHMM: '00:00', ancreStockISO: jour, commandesEnCoursVolumeL: 0 }));
    if (!s || !s.livraisonISO || s.stockPrevuLivraisonL == null) continue;
    const capa = Math.min(r.args.limiteRemplissageL, Math.max(0, r.args.limiteRemplissageL - s.stockPrevuLivraisonL));
    if (capa >= minL) prochaine = { commandeLe: d, livraisonLe: s.livraisonISO, capaciteL: Math.floor(capa / PAS) * PAS };
  }
  let stock = o.stock, rupture = null;
  for (let i = 0; i < 21 && !rupture; i++) {
    const d = plus(jour, i);
    const p = M.prevoirConsommationJour({ historiqueParJour: r.hist, carburant: 'sp95', dateCibleISO: d, estJourFerie: (r.args.joursFeriesISO || []).includes(d), joursFeriesHistoriquesISO: r.args.joursFeriesISO });
    const v = (r.args.joursFermesISO || []).includes(d) ? 0 : (p.prevision != null ? p.prevision : r.cm);
    stock -= v; if (stock < 0) rupture = d;
  }
  return { commandeImpossibleMotif: 'capacite_sous_minimum_camion', capaciteDisponibleL: Y, minimumCamionL: minL, livraisonLe: sc.livraisonISO, prochaine, ruptureEstimeeLe: rupture,
    tropTard: !!(prochaine && rupture && rupture < prochaine.livraisonLe) };
}
module.exports = { chargerMoteur, CONFIG, evaluer, couverturePont, commandeImpossible, jjmm, plus, historique };
