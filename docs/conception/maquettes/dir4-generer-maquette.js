'use strict';
// DIR-4 (version 6) : générateur de la maquette « Prochaine commande », contre le moteur de `production` actuel (DIR-4b et DIR-4d livrés).
// Usage : node docs/conception/maquettes/dir4-generer-maquette.js   (écrit dir4-prochaine-commande-2026-12-30.html à côté de ce fichier)
//
// Règle (leçon de #766) : chaque chiffre, chaque date et chaque message de la carte sort du VRAI moteur de commande
// (nexus-carburant-commande-moteur.js), appelé avec les mêmes entrées fictives, la date de livraison de la commande en cours
// (`commandeEnCoursLivraisonPrevueLe`, DIR-4b) et, pour le second calcul, un volume de commande en cours de 0.
// Les messages « Couverture du pont insuffisante » et « Commande impossible aujourd'hui » sont écrits par le moteur
// (libelleCouverturePont, libellesCommandeImpossible, DIR-4d) : le générateur ne les recompose pas.
// Le générateur échoue si le moteur ne rend pas les valeurs que la maquette affirme. Aucune lecture de base, aucun réseau,
// aucune horloge (dates fictives fixes). Valeurs fictives : « Station A (fictive) ».
const fs = require('fs'), path = require('path'), vm = require('vm');
const RACINE = path.join(__dirname, '..', '..', '..');
const SRC_MOTEUR = fs.readFileSync(path.join(RACINE, 'nexus-carburant-commande-moteur.js'), 'utf8');
function charger(src) { const sb = { console }; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantCommandeMoteur; }
const M = charger(SRC_MOTEUR);

const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const sansEspaceFine = t => String(t).replace(/[\u202f\u00a0]/g, ' ');

// ---------- calcul réel ----------
// `o` : stock, conso, cap, jour, feries, fermes, vol (commande en cours, L), liv (livraison prévue de cette commande), heure, camionComplet.
function evaluer(o, MM) {
  const Mo = MM || M, hist = [];
  for (let i = 60; i >= 1; i--) hist.push({ date: plus(o.jour, -i), ventes: { go: null, sp95: o.conso, gnr: null } });
  const ev = Mo.evaluerCarburant({ carburant: 'sp95', maintenantISO: o.jour, heureMaintenantHHMM: o.heure || '08:00', config: CONFIG, joursFeriesISO: o.feries || [], joursFermesISO: o.fermes || [], stockActuelL: o.stock, limiteRemplissageL: o.cap || 40000, consommationMoyenneJour: o.conso, historiqueParJour: hist, commandeEnCoursVolumeL: o.vol || 0, commandeEnCoursLivraisonPrevueLe: o.liv || null, stockFiable: true, anomalieMajeure: !!o.anomalie });
  const g = Mo.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config: CONFIG, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: !!o.camionComplet });
  return { ev, g, etat: ev.etat, dateEffective: ev.scenarioMaintenant.dateEffective, livraisonISO: ev.scenarioMaintenant.livraisonISO, stockPrevuL: ev.scenarioMaintenant.stockPrevuLivraisonL,
    joursAvantBesoin: ev.joursAvantBesoin, volumeL: g.commandeRecommandee ? g.commandeRecommandee.volumes.sp95 : null, comptee: ev.commandeEnCoursComptee };
}
const COMPTEE = 8000, LIV_COMMANDE = '2027-01-01'; // commande en cours, livraison du 1er janvier (férié), fournisseur n'a pas confirmé
const ENTREES = {
  A: { stock: 7000, conso: 1750, jour: '2026-12-30', feries: ['2027-01-01'] },
  B: { stock: 11000, conso: 3500, jour: '2026-12-29', feries: ['2027-01-01'] },
  C: { stock: 6000, conso: 3500, jour: '2026-12-29', feries: ['2027-01-01'] },
};
function deuxCalculs(e) { return { avec: evaluer({ ...e, vol: COMPTEE, liv: LIV_COMMANDE }), sans: evaluer({ ...e, vol: 0, liv: null }) }; }
const A = deuxCalculs(ENTREES.A), B = deuxCalculs(ENTREES.B), C = deuxCalculs(ENTREES.C);
function exiger(cond, msg) { if (!cond) { console.error('Le moteur ne rend pas ce que la maquette affirme : ' + msg); process.exit(1); } }
// Valeurs de #781 (DIR-4b), rejouées ici contre le moteur de production actuel.
exiger(A.avec.stockPrevuL === 5250 && A.avec.etat === 'a_anticiper' && A.avec.volumeL === null && A.avec.joursAvantBesoin === 5, 'A avec la commande : à anticiper, stock prévu 5 250 L, rien aujourd\'hui, commande probable dans 5 jours');
exiger(A.avec.comptee.comptee === false && A.avec.comptee.motif === 'livraison_apres_scenario' && A.avec.comptee.livraisonPrevueLe === LIV_COMMANDE && A.avec.livraisonISO === '2026-12-31', 'A : la commande du 1er janvier n\'est pas comptée pour la livraison du 31/12');
exiger(A.sans.etat === 'moment_ideal' && A.sans.volumeL === 5000 && A.sans.dateEffective === '2026-12-30', 'A sans la commande : moment idéal, 5 000 L le 30/12');
exiger(B.avec.etat === 'moment_ideal' && B.avec.volumeL === 13000 && B.avec.stockPrevuL === 7500, 'B : moment idéal, 13 000 L, stock prévu 7 500 L');
exiger(B.sans.volumeL === 13000 && B.sans.etat === B.avec.etat && B.sans.dateEffective === B.avec.dateEffective, 'B : le second calcul rend EXACTEMENT la même chose (13 000 L, même état, même date)');
exiger(C.avec.etat === 'securite' && C.avec.volumeL === 6000 && C.avec.stockPrevuL === 2500, 'C : sécurité, 6 000 L, stock prévu 2 500 L');
exiger(C.sans.volumeL === 6000 && C.sans.etat === C.avec.etat && C.sans.dateEffective === C.avec.dateEffective, 'C : le second calcul rend EXACTEMENT la même chose (6 000 L, sécurité)');
// Cinquième badge : même cas C, mais une anomalie majeure rend la confiance du carburant « à confirmer » (cas qui existe déjà dans la page, aucune règle ne change).
const C_PROBABLE = evaluer({ ...ENTREES.C, vol: COMPTEE, liv: LIV_COMMANDE, anomalie: true });
const CAUSES_PROBABLE = M.resumerCausesConfirmationCommande({ sp95: C_PROBABLE.ev }, ['sp95']);
const ETAT_CONF_PROBABLE = M.etatConfirmationCommande({ commandeRecommandee: C_PROBABLE.g.commandeRecommandee, causesAConfirmer: CAUSES_PROBABLE });
exiger(C_PROBABLE.etat === 'securite' && C_PROBABLE.ev.confiance === 'a_confirmer' && CAUSES_PROBABLE.length === 1 && CAUSES_PROBABLE[0].cause === 'anomalie_majeure' && ETAT_CONF_PROBABLE === 'proposition_a_confirmer', 'cas C avec anomalie : sécurité, confiance à confirmer, une cause (anomalie majeure), état de confirmation « proposition à confirmer »');
// Commande comptée : même cas C avec une livraison de la commande le 30/12 (le jour de la livraison du scénario).
const C_COMPTEE = evaluer({ ...ENTREES.C, vol: COMPTEE, liv: '2026-12-30' });
exiger(C_COMPTEE.comptee.comptee === true && C_COMPTEE.comptee.motif === 'comptee' && C_COMPTEE.stockPrevuL === 10500, 'cas commande comptée : stock prévu 10 500 L, commande comptée');
// Commande sans date : le moteur ne la compte pas (DIR-4b, #784).
const A_SANS_DATE = evaluer({ ...ENTREES.A, vol: COMPTEE, liv: null });
exiger(A_SANS_DATE.comptee.comptee === false && A_SANS_DATE.comptee.motif === 'date_inconnue', 'commande sans date : motif date_inconnue');

// Exemples DIR-4d (fiche #786, livrés).
const NOEL = { stock: 7500, conso: 4500, cap: 12000, jour: '2026-12-23', feries: ['2026-12-25'], fermes: ['2026-12-28'] };
const D1 = evaluer(NOEL);
exiger(D1.etat === 'securite' && D1.volumeL === 9000 && D1.ev.manqueCouverturePontL === 15000 && D1.ev.couverturePont.capaciteL === 9000 && D1.ev.couverturePont.jusquAuISO === '2026-12-29', 'volet 1 : sécurité, 9 000 L, manque 15 000 L jusqu\'au 29/12');
const D2 = evaluer({ stock: 13000, conso: 2500, cap: 15000, jour: '2026-12-23', feries: ['2026-12-25'] });
exiger(!D2.volumeL && D2.ev.commandeImpossibleMotif === 'capacite_sous_minimum_camion' && D2.ev.commandeImpossible.capaciteDisponibleL === 4000 && D2.ev.commandeImpossible.prochaine.commandeLe === '2026-12-24' && D2.ev.commandeImpossible.tropTard === false, 'volet 2 : 0 L, capacité 4 000 L, prochaine possibilité le 24/12, pas de rupture');
const D2B = evaluer({ stock: 15000, conso: 4000, cap: 15000, jour: '2026-12-23', feries: ['2026-12-25'], fermes: ['2026-12-28'] });
exiger(D2B.ev.commandeImpossible && D2B.ev.commandeImpossible.tropTard === true && D2B.ev.commandeImpossible.ruptureEstimeeLe === '2026-12-26', 'volet 2 bis : trop tard, rupture estimée le 26/12');
// Week-end de fin de mois : jeudi 29 avril 2027, stock 8 000 L, 3 500 L par jour, cuve 28 000 L. Référence « avant » = même moteur, règle du week-end neutralisée en mémoire.
const WE_O = { stock: 8000, conso: 3500, cap: 28000, jour: '2027-04-29' };
const REGLE_V3 = "const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))\n      ? reserveCibleJours(scenario.dateEffective, config) : null;";
exiger(SRC_MOTEUR.includes(REGLE_V3), 'la règle du week-end de fin de mois (DIR-4d, volet 3) est présente dans le moteur');
const WE_AVANT = evaluer(WE_O, charger(SRC_MOTEUR.replace(REGLE_V3, () => 'const reserveFinMoisJours = null;'))), WE = evaluer(WE_O);
exiger(WE_AVANT.volumeL === 5000 && WE.volumeL === 9000 && WE.etat === 'moment_ideal', 'week-end de fin de mois : 9 000 L au lieu de 5 000 L, même état');

// ---------- mise en forme ----------
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const dateLongue = iso => { const d = new Date(iso + 'T12:00:00Z'); const j = d.getUTCDate(); return (j === 1 ? '1er' : j) + ' ' + MOIS[d.getUTCMonth()]; };
const dateAvecJour = iso => JOURS[new Date(iso + 'T12:00:00Z').getUTCDay()] + ' ' + dateLongue(iso);
const HEURE = CONFIG.cutoff_heure.replace(/^0/, '').replace(/:00$/, ' h').replace(':', ' h ');
const litres = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' L';
const E = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Une consigne = ce que le moteur recommande, ou « rien aujourd'hui » avec la date tirée de joursAvantBesoin.
function consigneDe(c, entree) {
  if (c.volumeL != null && c.volumeL > 0) return { texte: 'Commander ' + litres(c.volumeL) + ' ' + dateAvecJour(c.dateEffective) + ' avant ' + HEURE + '.', echeance: c.dateEffective };
  const d = M.ajouterJoursISO(entree.jour, c.joursAvantBesoin);
  return { texte: "Rien à commander aujourd'hui. Prochaine commande probable : " + dateAvecJour(d) + ' avant ' + HEURE + '.', echeance: d, rien: true };
}
// Les deux calculs diffèrent-ils ? (consigne ou état). Sinon : une seule consigne, pas de « Sans la livraison » (DIR-4b : B et C).
function different(c, entree) { const a = consigneDe(c.avec, entree), b = consigneDe(c.sans, entree); return a.texte !== b.texte || c.avec.etat !== c.sans.etat; }
exiger(different(A, ENTREES.A) === true && different(B, ENTREES.B) === false && different(C, ENTREES.C) === false, 'seul l\'exemple A garde deux cas ; B et C rendent la même consigne avec et sans la commande');
function deuxCas(c, entree) {
  const a = consigneDe(c.avec, entree), b = consigneDe(c.sans, entree);
  const ligneA = { cle: 'avec', rep: 'Avec la livraison', texte: a.texte, echeance: a.echeance };
  const ligneB = { cle: 'sans', rep: 'Sans la livraison', texte: b.texte, echeance: b.echeance };
  const lignes = ligneB.echeance < ligneA.echeance ? [ligneB, ligneA] : [ligneA, ligneB];
  const memeEcheance = ligneA.echeance === ligneB.echeance;
  return { lignes, memeEcheance, verifier: !memeEcheance ? 'Vérifiez la livraison auprès du fournisseur avant ' + dateAvecJour(lignes[0].echeance) + ' à ' + HEURE + '.' : null };
}
// Phrase sur la commande en cours, lue dans `commandeEnCoursComptee` du moteur (DIR-4b). Textes proposés, à valider par le gérant (Q13).
function phraseComptee(cc, livraisonScenarioISO) {
  if (cc.motif === 'comptee') return 'Les ' + litres(cc.volumeL) + ' de SP95 sont prévus le ' + dateLongue(cc.livraisonPrevueLe) + ' : ils sont comptés pour la livraison du ' + dateLongue(livraisonScenarioISO) + '.';
  if (cc.motif === 'livraison_apres_scenario') return 'Les ' + litres(cc.volumeL) + ' de SP95 sont prévus le ' + dateLongue(cc.livraisonPrevueLe) + ' : ils ne sont pas comptés pour la livraison du ' + dateLongue(livraisonScenarioISO) + '.';
  if (cc.motif === 'date_inconnue') return 'Commande de ' + litres(cc.volumeL) + ' de SP95 sans date de livraison : elle n\'est pas comptée dans le calcul. Indiquez sa date de livraison prévue.';
  return '';
}
// Libellés et couleurs des états : lus dans le code de production, jamais écrits à la main (Guardian, 8205642426).
// ETAT_COMMANDE_STYLE (NEXUS-Carburants-Pilotage-v1.html) donne le libellé et le jeton de couleur de chaque état ; nexus-badge-etat.js donne la valeur du jeton en Nuit et en Jour.
const PAGE_PILOTAGE = fs.readFileSync(path.join(RACINE, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8');
const BADGE_JS = fs.readFileSync(path.join(RACINE, 'nexus-badge-etat.js'), 'utf8');
const ETATS = {};
for (const m of PAGE_PILOTAGE.slice(PAGE_PILOTAGE.indexOf('const ETAT_COMMANDE_STYLE = {'), PAGE_PILOTAGE.indexOf('const escCP', PAGE_PILOTAGE.indexOf('const ETAT_COMMANDE_STYLE = {'))).matchAll(/^\s{4}(\w+): \{ (gravite|action): (?:'([^']*)'|null), libelle: '((?:[^'\\]|\\.)*)', c: '(?:var\(--nbe-(\w+)\)|[^']*)'/gm)) ETATS[m[1]] = { type: m[2], libelle: m[4].replace(/\\'/g, "'"), jeton: m[5] || null };
function jetons(sel) { const l = BADGE_JS.split('\n').find(x => x.includes(sel)); const o = {}; for (const m of l.matchAll(/--nbe-(\w[\w-]*):(#[0-9A-Fa-f]{3,6})/g)) o[m[1]] = m[2]; return o; }
const JETONS_NUIT = jetons("':root{--nbe-"), JETONS_JOUR = jetons(':root[data-theme="jour"]');
exiger(ETATS.confortable && ETATS.a_anticiper && ETATS.moment_ideal && ETATS.securite, 'les quatre états de ETAT_COMMANDE_STYLE sont lus dans la page de production');
exiger(ETATS.securite.libelle === 'Risque de rupture' && ETATS.securite.jeton === 'critique' && ETATS.moment_ideal.libelle === "Commander aujourd'hui" && ETATS.moment_ideal.type === 'action' && ETATS.confortable.libelle === 'Rien à faire' && ETATS.a_anticiper.libelle === 'À surveiller', 'libellés et jetons des quatre états');
exiger(JETONS_NUIT.critique && JETONS_JOUR.critique && JETONS_NUIT.accent && JETONS_JOUR['on-accent'], 'jetons de nexus-badge-etat.js lus pour Nuit et Jour');
exiger(ETATS.securite_probable && ETATS.securite_probable.libelle.startsWith('Risque de rupture probable') && ETATS.securite_probable.libelle.endsWith('à confirmer') && ETATS.securite_probable.jeton === 'verifier', 'cinquième badge : securite_probable, « Risque de rupture probable ... à confirmer », jeton verifier (orange)');
// Le libellé du badge et le séparateur des causes contiennent un tiret long dans la page de production : la maquette l'écrit avec une virgule (règle d'écriture du dépôt).
const sansTiret = t => String(t).replace(/ \u2014 /g, ', ');
const bConf = PAGE_PILOTAGE.slice(PAGE_PILOTAGE.indexOf('const LIBELLE_ETAT_CONFIRMATION = {'), PAGE_PILOTAGE.indexOf('const infoEtatConfirmation'));
const CONFIRMATION = {}; for (const m of bConf.matchAll(/(\w+): \{ libelle: '([^']*)', couleur: 'var\(--(\w+)\)'/g)) CONFIRMATION[m[1]] = { libelle: m[2], jeton: m[3] };
exiger(CONFIRMATION.proposition_a_confirmer && CONFIRMATION.proposition_a_confirmer.libelle === 'Proposition à confirmer' && CONFIRMATION.proposition_a_confirmer.jeton === 'amber', 'libellé et jeton de « Proposition à confirmer » lus dans la page');
const badgeEtat = cle => { const e = ETATS[cle]; return '<span class="badge ' + (e.type === 'action' ? 'agir' : 'grav g-' + e.jeton) + '">' + E(sansTiret(e.libelle)) + '</span>'; };
const enTete = (badge, ok) => '<div class="tete"><span class="titre">Prochaine commande</span>' + (ETATS[badge] ? badgeEtat(badge) : '<span class="badge qual' + (ok ? ' ok' : '') + '">' + E(badge) + '</span>') + '</div>';

function carteCommande(c, entree, confirmee) {
  const cc = c.avec.comptee;
  const titre = confirmee ? 'SP95 · Livraison du ' + dateLongue(cc.livraisonPrevueLe) + ' confirmée par le fournisseur.' : 'SP95 · Livraison du ' + dateLongue(cc.livraisonPrevueLe) + ' à confirmer';
  const compte = '<div class="l">' + E(phraseComptee(cc, c.avec.livraisonISO)) + '</div>';
  const etat = c.avec.etat;
  let corps;
  if (!confirmee && different(c, entree)) {
    const cas = deuxCas(c, entree);
    corps = (cas.verifier ? '<div class="l warn">' + E(cas.verifier) + '</div>' : '') + '<div class="alt"><div class="altt">Deux cas, une seule commande à passer</div>'
      + cas.lignes.map((x, i) => '<div class="cas' + (i === 0 ? ' premier' : '') + '"><span class="rep">' + E(x.rep) + '</span><span class="tx' + (i === 0 && !cas.memeEcheance ? ' fort' : '') + '">' + E(x.texte) + '</span></div>').join('<div class="ou">ou</div>')
      + '<div class="l mid">Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à la réponse du fournisseur s\'applique.</div></div>';
  } else {
    const k = consigneDe(c.avec, entree);
    corps = '<div class="l fort">' + E(k.texte) + '</div>' + (confirmee ? '' : '<div class="l warn">Confirmation fournisseur à vérifier.</div>');
  }
  return '<div class="carte">' + enTete(confirmee ? 'Livraison confirmée' : etat, confirmee) + '<div class="bloc"><div class="bt">' + E(titre) + '</div>' + compte + corps + '</div><button class="btn" aria-expanded="false">Voir les calculs</button></div>';
}
// Version 8 : la décision d'abord, sans répétition (revue du gérant 8207240426 et 8207306543). Cas B et C : même ordre.
const abr = t => String(t).replace(/ janvier$/, " janv.").replace(/ décembre$/, " déc.").replace(/ janvier /, " janv. ").replace(/ décembre /, " déc. ").replace(/ avril/, " avr.");
const dateAbr = iso => abr(dateAvecJour(iso));
function carteDecision(c, entree, nom) {
  const a = c.avec, ap = a.ev.avantPont, cc = a.comptee;
  let corps = '<div class="bloc"><div class="l fort">SP95 · Commander ' + E(litres(a.volumeL)) + ' ' + E(dateAbr(a.dateEffective)) + ' avant ' + E(HEURE) + '</div><div class="l">Livraison prévue ' + E(dateAbr(a.livraisonISO)) + '</div></div>';
  if (ap) corps += '<div class="bloc"><div class="bt">Dernier créneau avant le ' + E(dateAbr(ap.livraisonApresPontISO)) + '</div>'
    + '<div class="l">Pour une livraison le ' + E(dateAbr(ap.livraisonDernierISO)) + ', commander au plus tard le ' + E(dateAbr(ap.dernierJourCommandeISO)) + ' avant ' + E(HEURE) + '.</div>'
    + '<div class="l mid">Aucune livraison possible du ' + E(dateAbr(plus(ap.livraisonDernierISO, 1)).replace(/ \S+\.$/, '')) + ' au ' + E(dateAbr(plus(ap.livraisonApresPontISO, -1))) + '</div></div>';
  const horsCal = (CONFIG.jours_livraison_iso.indexOf(((new Date(cc.livraisonPrevueLe + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1) < 0) || ENTREES[nom].feries.indexOf(cc.livraisonPrevueLe) >= 0;
  corps += '<div class="bloc"><div class="bt">Commande en cours · ' + E(litres(cc.volumeL)) + ' de SP95</div>'
    + '<div class="l warn">' + (horsCal ? 'Livraison prévue le ' + E(dateLongue(cc.livraisonPrevueLe)) + ', hors calendrier. Date à vérifier auprès du fournisseur.' : 'Livraison prévue ' + E(dateAbr(cc.livraisonPrevueLe)) + '. Confirmation fournisseur à vérifier.') + '</div>'
    + '<div class="l mid">Ces ' + E(litres(cc.volumeL)) + ' ne sont pas comptés pour la livraison du ' + E(dateLongue(a.livraisonISO)) + '.</div></div>';
  return '<div class="carte">' + enTete(a.etat) + corps + '<button class="btn" aria-expanded="false">Voir les calculs</button></div>';
}
// Commande échue : une seule alerte avec l'action, juste sous le badge, puis le dernier créneau (badge, alerte et créneau dans un écran de 390 par 812 px).
function carteEchue() {
  const e = evaluer({ ...ENTREES.B, vol: COMPTEE, liv: '2026-12-28' }), ap = e.ev.avantPont;
  const alerte = '<div class="bloc"><div class="l rouge">SP95 · ' + E(litres(COMPTEE)) + ' prévus le 28/12. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau.</div><div class="l mid">Le calcul inclut ces ' + E(litres(COMPTEE)) + '.</div></div>';
  const cre = ap ? '<div class="bloc"><div class="bt">Dernier créneau avant le ' + E(dateAbr(ap.livraisonApresPontISO)) + '</div><div class="l">Pour une livraison le ' + E(dateAbr(ap.livraisonDernierISO)) + ', commander au plus tard le ' + E(dateAbr(ap.dernierJourCommandeISO)) + ' avant ' + E(HEURE) + '.</div></div>' : '';
  return '<div class="carte"><div class="tete"><span class="titre">Prochaine commande</span><span class="badge g-verifier">À confirmer</span></div>' + alerte + cre + '<button class="btn" aria-expanded="false">Voir les calculs</button></div>';
}
// Carte sans commande en cours, avec les messages DIR-4d écrits par le moteur.
function ligneRouge(t) { return '<div class="l rouge">' + E(sansEspaceFine(t)) + '</div>'; }
function blocPont(ap) {
  return '<div class="bloc"><div class="bt">Dernier créneau avant ' + E(dateLongue(ap.livraisonApresPontISO)) + '</div><div class="l mid">Aucune livraison possible du ' + E(dateLongue(plus(ap.livraisonDernierISO, 1))) + ' au ' + E(dateLongue(plus(ap.livraisonApresPontISO, -1))) + '.</div></div>';
}
function carteSansCommande(r, libelleEtat) {
  const ap = r.ev.avantPont, v = r.volumeL;
  let corps = '';
  const ci = r.ev.commandeImpossible;
  if (ci) {
    const [l1, l2] = M.libellesCommandeImpossible(ci);
    corps += '<div class="bloc">' + ligneRouge(l1) + '<div class="l">' + E(sansEspaceFine(l2)) + '</div></div>';
  } else {
    corps += '<div class="bloc"><div class="bt">Commande proposée : ' + E(litres(v)) + ' de SP95</div><div class="l fort">À commander ' + E(dateAvecJour(r.dateEffective)) + ' avant ' + E(HEURE) + '</div><div class="l mid">Livraison prévue ' + E(dateAvecJour(r.livraisonISO)) + '</div></div>';
  }
  if (r.ev.couverturePont) corps += '<div class="bloc">' + ligneRouge(M.libelleCouverturePont(r.ev.couverturePont)) + '</div>';
  if (ap) corps += blocPont(ap);
  return '<div class="carte">' + enTete(libelleEtat) + corps + '<button class="btn" aria-expanded="false">Voir les calculs</button></div>';
}
function carteProbable() {
  const COURT = { go: 'GO', sp95: 'SP95', gnr: 'GNR' }, c = CAUSES_PROBABLE[0];
  const k = consigneDe(C_PROBABLE, ENTREES.C);
  const cause = '<div class="cause"><div class="cause-t" style="color:var(--t-' + CONFIRMATION[ETAT_CONF_PROBABLE].jeton + ')">Commande : ' + E(CONFIRMATION[ETAT_CONF_PROBABLE].libelle.toUpperCase()) + '</div><div class="l mid">1 élément à résoudre</div><div class="l">→ ' + E(sansTiret(COURT[c.carburant] + ' : ' + c.libelle + (c.action ? ' \u2014 ' + c.action : ''))) + '</div></div>';
  return '<div class="carte">' + enTete('securite_probable') + '<div class="bloc"><div class="bt">Commande proposée : ' + E(litres(C_PROBABLE.volumeL)) + ' de SP95</div><div class="l fort">' + E(k.texte) + '</div></div>' + cause + '<button class="btn" aria-expanded="false">Voir les calculs</button></div>';
}
function carteWeekEnd() {
  const corps = '<div class="bloc"><div class="bt">Commande proposée : ' + E(litres(WE.volumeL)) + ' de SP95</div><div class="l fort">À commander ' + E(dateAvecJour(WE.dateEffective)) + ' avant ' + E(HEURE) + '</div><div class="l mid">Livraison prévue ' + E(dateAvecJour(WE.livraisonISO)) + '</div>'
    + '<div class="l mid">Elle couvre le week-end de fin de mois : avant ce lot, le même cas proposait ' + E(litres(WE_AVANT.volumeL)) + '.</div></div>';
  return '<div class="carte">' + enTete('moment_ideal') + corps + '<button class="btn" aria-expanded="false">Voir les calculs</button></div>';
}
function calculs() {
  return `<div class="carte calculs"><div class="tete"><span class="titre">Voir les calculs</span><span class="badge qual ok">ouvert</span></div>
<div class="bloc"><div class="bt">Commandes en cours</div>
<div class="l">SP95 8 000 L · livraison prévue vendredi 1er janvier · commande passée hors NEXUS</div>
<div class="l warn">Confirmation fournisseur à vérifier</div><div class="l">Comptée pour les livraisons à partir du 1er janvier</div>
<div class="l sep">SP95 3 000 L · commande validée dans NEXUS</div><div class="l warn">Livraison prévue le 28/12 · Réception non enregistrée dans NEXUS</div><div class="l warn">Confirmation fournisseur à vérifier</div>
<div class="l mid">Non comptée : le calcul ne retient que la commande la plus récente de chaque carburant.</div></div>
<div class="bloc"><div class="bt">Commande sans date de livraison</div><div class="l warn">${E(phraseComptee(A_SANS_DATE.comptee))}</div><div class="l mid">Ligne déjà présente dans la page (#781, #784) : la carte la reprend, elle ne l'ajoute pas une seconde fois.</div></div>
<div class="bloc"><div class="bt">Jaugeage</div><div class="l">Jaugeage GO mesuré le 28/12 à 05:52, corrigé le 28/12 à 09:10 : 18 400 L</div>
<div class="l mid">Historique des corrections : 1 correction (motif conservé dans la version du relevé).</div></div>
<div class="bloc"><div class="bt">Marge en jours</div><div class="l">GO : 6,4 j</div><div class="l">SP95 : marge confortable (calculée, plus de 30 jours)</div><div class="l mid">SP98 : Marge non calculable</div><div class="l mid">GNR : marge non affichée, calcul suspendu.</div>
<div class="l">SP95 : marge estimée si vous attendez : −1,5 j (format de nexus-formats-fr.js, DIR-5b)</div></div></div>`;
}
function legende() { return '<div class="carte"><div class="tete"><span class="titre">Les cinq badges d\'état (aide de la maquette, absente de la vraie carte)</span></div><div class="bloc">' + ['confortable', 'a_anticiper', 'moment_ideal', 'securite', 'securite_probable'].map(k => '<div class="l">' + badgeEtat(k) + ' <span class="mid">' + (k === 'securite_probable' ? 'état « securite » avec une confiance non fiable' : 'état « ' + k + ' » du moteur') + '</span></div>').join('') + '</div></div>'; }
const ex = t => '<div class="ex">' + E(t) + '</div>';
function jeu(classeTheme, classeLargeur, estMobile) {
  const a = ex('Exemple A : mercredi 30 décembre, 08 h, stock 7 000 L, 1 750 L par jour. Seul cas où les deux calculs diffèrent : deux cas.') + carteCommande(A, ENTREES.A, false);
  const b = ex('Exemple B (version 8) : mardi 29 décembre, 08 h, stock 11 000 L, 3 500 L par jour. Décision d\'abord, une seule occurrence de chaque date.') + carteDecision(B, ENTREES.B, 'B') + ex('Commande échue (version 8) : livraison prévue le 28/12, aucune réception enregistrée. Une alerte, puis le dernier créneau.') + carteEchue();
  const c = ex('Exemple C (version 8) : mardi 29 décembre, 08 h, stock 6 000 L, 3 500 L par jour. État critique, même ordre que B.') + carteDecision(C, ENTREES.C, 'C');
  const cA = ex('Exemple A, livraison confirmée par le fournisseur : une seule consigne.') + carteCommande(A, ENTREES.A, true);
  const d1 = ex('DIR-4d, volet 1 : mercredi 23 décembre, cuve de 12 000 L, 4 500 L par jour, pont de Noël. Messages écrits par le moteur.') + carteSansCommande(D1, 'securite');
  const d2 = ex('DIR-4d, volet 2 : mercredi 23 décembre, cuve de 15 000 L, 2 500 L par jour. Plus de « À commander » : le message dit la prochaine possibilité.') + carteSansCommande(D2, 'moment_ideal');
  const d2b = ex('DIR-4d, volet 2 bis : stock 15 000 L, 4 000 L par jour, 28/12 fermé : trop tard.') + carteSansCommande(D2B, 'moment_ideal');
  const pr = ex('Cinquième badge : exemple C avec une anomalie majeure (confiance à confirmer). Cas déjà produit par la page, aucune règle changée.') + carteProbable();
  const we = ex('DIR-4d, volet 3 : jeudi 29 avril 2027, week-end de fin de mois, stock 8 000 L, 3 500 L par jour, cuve 28 000 L.') + carteWeekEnd();
  const corps = estMobile ? `<div class="col">${legende()}${a}${b}${c}${cA}${d1}${d2}${d2b}${pr}${we}${calculs()}</div>` : `<div class="deux"><div class="col">${legende()}${a}${b}${c}${cA}</div><div class="col">${d1}${d2}${d2b}${pr}${we}${calculs()}</div></div>`;
  return `<div class="${classeLargeur}"><div class="cadre ${classeTheme}">${corps}</div></div>`;
}

const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Maquette DIR-4 v8, carte Prochaine commande (valeurs fictives, Station A)</title><style>
body{margin:0;padding:16px;font:14px/1.4 system-ui,sans-serif;background:#222;color:#eee}
h1{font-size:16px} .rang{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;margin-bottom:16px}
.cadre{${Object.entries(JETONS_NUIT).map(([k,v])=>'--nbe-'+k+':'+v).join(';')};--t-bg:#0b1220;--t-panel:#121c2e;--t-raised:#1a2740;--t-line:#2b3a57;--t-text:#e8eef9;--t-mid:#a9b6cf;--t-cyan:#5cd6ff;--t-green:#4ade80;--t-amber:#fbbf24;--t-red:var(--nbe-critique);background:var(--t-bg);color:var(--t-text);padding:12px;box-sizing:border-box}
.cadre.jour{${Object.entries(JETONS_JOUR).map(([k,v])=>'--nbe-'+k+':'+v).join(';')};--t-bg:#f4f6fa;--t-panel:#fff;--t-raised:#eef2f8;--t-line:#c5cfe0;--t-text:#14213a;--t-mid:#45536e;--t-cyan:#0a5f80;--t-green:#0b6b32;--t-amber:#8a5a00;--t-red:var(--nbe-critique)}
.m390{width:390px} .m1280{width:1280px}
.col{display:flex;flex-direction:column;gap:10px;min-width:0} .deux{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.carte{background:var(--t-panel);border:1px solid var(--t-line);border-radius:10px;padding:12px}
.tete{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px}
.titre{font-weight:700} .badge{border:1px solid currentColor;border-radius:8px;padding:2px 8px;font-size:12px;font-weight:600;white-space:normal} .badge.qual{color:var(--t-mid)} .badge.qual.ok{color:var(--t-green)}
.badge.g-conforme{color:var(--nbe-conforme)} .badge.g-verifier{color:var(--nbe-verifier)} .badge.g-critique{color:var(--nbe-critique)} .badge.agir{background:var(--nbe-accent);border-color:var(--nbe-accent);color:var(--nbe-on-accent)}
.bloc{background:var(--t-raised);border-radius:8px;padding:8px 10px;margin-bottom:8px}
.bt{font-weight:600;margin-bottom:4px} .l{font-size:13px;margin:2px 0;overflow-wrap:anywhere} .warn{color:var(--t-amber)} .fort{font-weight:700} .mid{color:var(--t-mid)} .sep{margin-top:8px;font-weight:600}
.rouge{color:var(--t-red);font-weight:700}
.cause{background:var(--t-raised);border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:12px}.cause-t{font-weight:700;font-family:ui-monospace,monospace;font-size:11px}
.ex{font-size:12px;color:var(--t-mid);margin:2px 2px 0}
.alt{margin-top:8px;border-left:3px solid var(--t-cyan);padding-left:8px}.altt{font-size:12px;font-weight:700;color:var(--t-cyan);margin-bottom:4px;text-transform:uppercase;letter-spacing:.03em}
.cas{display:flex;gap:8px;align-items:baseline;font-size:13px;margin:2px 0}.cas .rep{flex:none;white-space:nowrap;font-size:11px;font-weight:700;color:var(--t-cyan);border:1px solid var(--t-cyan);border-radius:8px;padding:0 6px;text-align:center}
.ou{font-size:11px;color:var(--t-mid);text-align:center;margin:1px 0;text-transform:uppercase;letter-spacing:.08em}
.btn{min-height:44px;padding:0 14px;border:1px solid var(--t-line);background:transparent;color:var(--t-cyan);border-radius:8px;font-size:13px;width:100%}
</style></head><body><h1>DIR-4 v8 : carte Prochaine commande (maquette, valeurs fictives). Chiffres, dates et messages : sortie du moteur de commande de production (DIR-4b et DIR-4d livrés).</h1>
<div class="rang">${jeu('nuit', 'm390', true)}${jeu('jour', 'm390', true)}</div>
<div class="rang">${jeu('nuit', 'm1280', false)}</div>
<div class="rang">${jeu('jour', 'm1280', false)}</div>
</body></html>`;
const sortie = path.join(__dirname, 'dir4-prochaine-commande-2026-12-30.html');
fs.writeFileSync(sortie, html);
if (/[\u2014\u2013\u00a0\u202f]/.test(html)) { console.error('Le fichier contient un tiret cadratin, demi-cadratin ou une espace insécable.'); process.exit(1); }
console.log('écrit : ' + sortie);
const r = (n, c, e) => console.log(n, 'avec', JSON.stringify({ etat: c.avec.etat, vol: c.avec.volumeL, stockPrevu: c.avec.stockPrevuL, comptee: c.avec.comptee.motif }), 'sans', JSON.stringify({ etat: c.sans.etat, vol: c.sans.volumeL }), 'deux cas :', different(c, e));
r('A', A, ENTREES.A); r('B', B, ENTREES.B); r('C', C, ENTREES.C);
console.log('D1', sansEspaceFine(M.libelleCouverturePont(D1.ev.couverturePont)));
console.log('D2', M.libellesCommandeImpossible(D2.ev.commandeImpossible).map(sansEspaceFine).join(' | '));
console.log('Week-end', WE_AVANT.volumeL, '->', WE.volumeL);
