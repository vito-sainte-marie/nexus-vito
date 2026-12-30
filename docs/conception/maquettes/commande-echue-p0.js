'use strict';
// COMMANDE-ECHUE : rejeu de la COUCHE DONNÉES réelle (nexus-carburants-p0-fixes.js chargé tel quel, par-dessus le vrai nexus-carburant-commande-donnees-core.js
// et le vrai moteur) avec une BASE SIMULÉE (faux client Supabase en mémoire, même méthode que test_carburant_commande_p0_traversee_reliquat_20260907.js).
// AVANT : la production. APRÈS : la règle 2.3 de la fiche (une réception n'est ajoutée au jaugeage que si elle se termine APRÈS lui) posée EN MÉMOIRE sur une
// copie du texte de p0-fixes ; rien n'est écrit dans le dépôt. Valeurs fictives, aucune lecture de base.
// Usage : node docs/conception/maquettes/commande-echue-p0.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const RACINE = path.join(__dirname, '..', '..', '..');
const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
const C = require('./commande-echue-calculs.js');

const JOUR = '2027-01-07';      // jeudi, hors fin de mois
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], maximum_camion_litres: 36000, minimum_camion_litres: 10000, stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1 };
const CUVES = { sp95: { actif: true, label: 'SP95', cuves: [{ id: 'unique', capacite: 30276, limite_remplissage: 28000 }] }, go: { actif: false, label: 'GO', cuves: [] }, gnr: { actif: false, label: 'GNR', cuves: [] } };
const HORAIRES = { quart1: { normal: '06:00', fin_normal: '14:00' }, quart2: { normal: '14:00', fin_normal: '22:00' } };
const add = C.plus;
const HISTO = []; for (let i = 14; i >= 1; i--) { const d = add(JOUR, -i); HISTO.push({ date: d, quart: '1', litrage_sp95: 1450, litrage_gazole: null, litrage_gnr: null }); HISTO.push({ date: d, quart: '2', litrage_sp95: 1550, litrage_gazole: null, litrage_gnr: null }); }

// Patch en mémoire de p0-fixes (règle 2.3) : chargerLivraisonsDocumentaires reçoit l'instant du jaugeage et écarte les visites terminées avant lui.
function appliquerRegleP0(s) {
  const ancres = [
    ['async function chargerLivraisonsDocumentaires(client, siteId, dateDebutIncluse, dateFinExclue) {', 'async function chargerLivraisonsDocumentaires(client, siteId, dateDebutIncluse, dateFinExclue, instantJaugeage) {'],
    ["    var visites = qVisites.data || [];\n", "    var visites = (qVisites.data || []).filter(function (v) { return !instantJaugeage || (v.heure_fin && v.heure_fin > instantJaugeage); });\n"],
    ["chargerLivraisonsDocumentaires(client, siteId, dateISO, dateSuivanteISO(dateISO)),\n      ]);", "chargerLivraisonsDocumentaires(client, siteId, dateISO, dateSuivanteISO(dateISO), Object.keys(base.parCarburant).map(function (k) { return base.parCarburant[k].jaugeageOuvertureLe; }).filter(Boolean).sort().pop()),\n      ]);"],
  ];
  ancres.forEach(([a, b]) => { if (s.split(a).length !== 2) throw new Error('ancre p0 introuvable ou non unique : ' + a.slice(0, 70)); s = s.replace(a, b); });
  return s;
}

function client(sc) {
  const rows = (data) => { const q = { select() { return q; }, eq() { return q; }, in() { return q; }, gte() { return q; }, lt() { return q; }, neq() { return q; }, not() { return q; }, order() { return q; }, limit() { return q; }, insert() { return q; },
    async maybeSingle() { return { data: Array.isArray(data) ? null : data, error: null }; }, then(res) { return Promise.resolve({ data, error: null }).then(res); } }; return q; };
  return { from(t) {
    if (t === 'station_config') return rows({ carburant_commande_config: CONFIG, cuves_carburants: CUVES, horaires: HORAIRES });
    if (t === 'carburant_commandes') return rows(sc.commandes || []);
    if (t === 'carburant_reception_visites') return rows(sc.visite ? [{ id: 'v1', date_visite: JOUR, heure_debut: sc.visite.debut, heure_fin: sc.visite.fin, statut: 'terminee' }] : []);
    if (t === 'carburant_reception_visite_lignes') return rows(sc.visite ? [{ id: 'l1', visite_id: 'v1', carburant: 'sp95', quantite_bl_l: sc.visite.bl, statut: 'coherente' }] : []);
    if (t === 'carburant_reception_mesures') return rows([]);
    if (t === 'audits_caisse') { let plage = false, quart = false; const q = { select() { return q; }, eq(k) { if (k === 'quart') quart = true; return q; }, gte() { plage = true; return q; }, lt() { plage = true; return q; }, then(res) { return Promise.resolve({ data: quart ? [] : (plage ? HISTO : [{ date: JOUR, quart: '1', litrage_sp95: 1500, litrage_gazole: null, litrage_gnr: null }]), error: null }).then(res); } }; return q; }
    return rows([]);   // inventaire_calendrier_site, carburant_recommandation_journal : vides
  } };
}

async function evaluer(version, sc) {
  const apres = version === 'apres';
  const sb = { console: { log() {}, error() {}, warn() {}, info() {} }, window: undefined }; vm.createContext(sb); sb.window = sb;
  vm.runInContext(lire('nexus-carburant-moteur.js'), sb);
  sb.NexusCarburantDonnees = { chargerControleJour: async () => ({ aucunReleve: false,
    releveDuJour: { date: JOUR, mesure_le: JOUR + 'T' + sc.jaugeage.heure + ':00.000Z', origine: 'terrain_pompiste' }, dernierReleve: null,
    parCarburant: { sp95: { reelDuJour: sc.jaugeage.litres, dernierReel: sc.jaugeage.litres + 3000, statut: 'Sous contrôle' } } }) };
  vm.runInContext(apres ? C.chargerSource(true) : lire('nexus-carburant-commande-moteur.js'), sb);
  vm.runInContext(lire('nexus-carburant-commande-donnees-core.js'), sb);
  vm.runInContext(apres ? appliquerRegleP0(lire('nexus-carburants-p0-fixes.js')) : lire('nexus-carburants-p0-fixes.js'), sb);
  assert.strictEqual(sb.NexusCarburantsP0 && sb.NexusCarburantsP0.actif, true, 'P0 installé');
  const r = await sb.NexusCarburantCommandeDonnees.evaluerCommandeCarburantSite(client(sc), 'station-a-fictive', { timezone: 'UTC', dateISO: JOUR, heureHHMM: '09:00', maintenant: JOUR + 'T09:00:00.000Z' });
  const e = r.parCarburant && r.parCarburant.sp95;
  return { ok: r.ok, stockAncreL: e ? e.stockAncreCommandeL : null, livraisonDuJourL: e ? e.livraisonDocumentaireAujourdhuiL : null, etat: e ? e.etat : null, motif: e && e.commandeEnCoursComptee ? e.commandeEnCoursComptee.motif : null,
    volumeL: r.commandeRecommandee && r.commandeRecommandee.volumes ? (r.commandeRecommandee.volumes.sp95 || 0) : 0 };
}
const CAS = {
  'P1 réception à 06:10 (BL 9 000 L), jaugeage à 07:50 à 15 000 L (livraison déjà dedans)': { jaugeage: { heure: '07:50', litres: 15000 }, visite: { debut: JOUR + 'T05:40:00.000Z', fin: JOUR + 'T06:10:00.000Z', bl: 9000 } },
  'P2 réception à 09:20 (BL 9 000 L), jaugeage à 07:45 à 6 000 L (livraison après)': { jaugeage: { heure: '07:45', litres: 6000 }, visite: { debut: JOUR + 'T08:50:00.000Z', fin: JOUR + 'T09:20:00.000Z', bl: 9000 } },
  'P4 commande échue de 15 000 L (prévue le 05/01), aucune réception, jaugeage à 6 000 L': { jaugeage: { heure: '07:45', litres: 6000 }, visite: null, commandes: [{ id: 'c1', carburants: { sp95: { volumeL: 15000 } }, livraison_prevue_le: '2027-01-05', statut: 'validee' }] },
  'P5 commande échue de 15 000 L, camion venu avant le jaugeage (21 000 L) mais réception non saisie': { jaugeage: { heure: '07:45', litres: 21000 }, visite: null, commandes: [{ id: 'c1', carburants: { sp95: { volumeL: 15000 } }, livraison_prevue_le: '2027-01-05', statut: 'validee' }] },
  'P3 aucune réception, jaugeage à 6 000 L': { jaugeage: { heure: '07:45', litres: 6000 }, visite: null },
};
module.exports = { evaluer, CAS, appliquerRegleP0 };
if (require.main === module) (async () => {
  const sortie = {};
  for (const k of Object.keys(CAS)) { sortie[k] = { avant: await evaluer('avant', CAS[k]), apres: await evaluer('apres', CAS[k]) }; console.log(k + '\n  avant ' + JSON.stringify(sortie[k].avant) + '\n  après ' + JSON.stringify(sortie[k].apres)); }
  const [p1, p2, p4, p5, p3] = Object.keys(CAS).map(k => sortie[k]);
  assert.strictEqual(p1.avant.stockAncreL, 15000 + 9000, 'P1 avant : la production ajoute le bon au jaugeage sans comparer les heures');
  assert.strictEqual(p1.apres.stockAncreL, 15000, 'P1 après : la livraison est déjà dans le jaugeage');
  assert.strictEqual(p2.avant.stockAncreL, 6000 + 9000); assert.strictEqual(p2.apres.stockAncreL, 6000 + 9000, 'P2 : livraison après le jaugeage, inchangé');
  assert.deepStrictEqual(p3.avant, p3.apres, 'P3 : sans réception, aucune différence');
  assert.strictEqual(p4.avant.motif, 'comptee', 'P4 avant : la production compte la commande échue'); assert.strictEqual(p4.apres.motif, 'reception_a_verifier', 'P4 après : non comptée');
  assert.ok(p4.apres.volumeL > p4.avant.volumeL, 'P4 : sans les 15 000 L, une commande est conseillée');
  assert.strictEqual(p5.avant.motif, 'comptee'); assert.strictEqual(p5.apres.motif, 'reception_a_verifier'); assert.ok(p5.avant.etat !== p5.apres.etat || p5.avant.volumeL !== p5.apres.volumeL, 'P5 : la décision change');
  console.log('OK  couche données réelle (p0-fixes) : P1 compte le bon deux fois en production et plus après la règle ; P2 et P3 inchangés ; P4 et P5 : commande échue comptée en production, non comptée après, à travers la vraie couche');
})().catch(e => { console.error(e); process.exit(1); });
