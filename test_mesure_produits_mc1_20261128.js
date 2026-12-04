// Lot MP-C1 « Mesure Produits » (Guardian 7247918200, 28/11/2026). Test seulement, aucune migration.
// Les vrais modules sont chargés (aucun Proxy, aucun stub) : conseiller, marge, periodes, produits-mesure, indice, cible-marge.
// Données fictives uniquement : aucun chiffre de vente réel dans ce dépôt public.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
let n = 0;
const t = (nom, f) => { f(); n++; console.log('OK ' + nom); };
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

const sb = { console };
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb);
['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-produits-mesure.js', 'nexus-marge-officielle.js', 'nexus-indice.js', 'nexus-cible-marge.js']
  .forEach(f => vm.runInContext(lire(f), sb, { filename: f }));
const PM = sb.NexusProduitsMesure, IDX = sb.NexusIndice, CM = sb.NexusCibleMarge;

const D = '2026-10-05', F = '2026-11-09', D0 = '2026-08-31', F0 = '2026-10-04';
const L = (article, ca, marge, qte, extra) => Object.assign({ site: 'vito', periode_debut: D, periode_fin: F, categorie: 'Rayon A', article, code_barres: null, ca, marge, quantite: qte, prix_achat: null, tva: 20 }, extra || {});

// Jeu commun : 3 lignes commerciales, 1 opération de caisse (ACOMPTE), 1 démarque datée avec coût, 1 démarque sans coût.
const jeu = () => [
  L('Article A', 1000, 300, 100),
  L('Article B', 500, 100, 50),
  L('Article C', 200, 0, 20),                       // marge connue à 0
  L('12-10-2026 ACOMPTE client', 400, 400, 1),      // opération de caisse
  L('10-11-2026 PERIMES YAOURTS', 80, 20, 40, { prix_achat: 1.5 }), // démarque, coût = 40 x 1,5 = 60
  L('10-11-2026 CASSE VERRES', 30, 5, 10),          // démarque sans coût
];

t('E4 : une seule fonction de nature, ACOMPTE jamais classé en démarque', () => {
  const nat = PM.natureDe([], L('12-10-2026 ACOMPTE client', 10, 10, 1), true);
  assert.strictEqual(nat.nature, 'operation_caisse');
  assert.strictEqual(PM.libelleDateDemarque('12-10-2026 ACOMPTE client'), false);
  assert.strictEqual(PM.natureDe([], L('ACOMPTE', 10, 10, 1), true).nature, 'operation_caisse');
  assert.strictEqual(PM.natureDe([], L('10-11-2026 PERIMES YAOURTS', 10, 5, 1), true).nature, 'demarque_perime_casse');
  assert.strictEqual(PM.natureDe([], L('Article A', 10, 5, 1), true), null);
});
t('E4 : la déclaration signée l\'emporte sur la règle de libellé', () => {
  const decl = [{ article: '10-11-2026 PERIMES YAOURTS', nature: 'produit_commercial', declare_le: '2026-11-20', declare_par: 'gérant' }];
  const nat = PM.natureDe(PM.actives(decl, 'declare_le'), L('10-11-2026 PERIMES YAOURTS', 10, 5, 1), true);
  assert.strictEqual(nat.nature, 'produit_commercial');
  assert.ok(!nat.regle);
});
t('E4 : l\'écran Scanner ne porte plus de seconde définition (nature venue du contexte déclaratif)', () => {
  const src = lire('nexus-politique-tarifaire-ecran.js');
  assert.ok(/l\.nature === 'demarque_perime_casse'/.test(src), 'estDemarque lit la nature commune');
  assert.ok(!/\\d\{1,2\}\[-\\\/\.\]\\d\{1,2\}/.test(src), 'aucune expression de date locale dans l\'écran');
});

t('E1 : marge directrice = marge Decenium des lignes commerciales, hors caisse et démarques', () => {
  const d = PM.margeDirectrice(jeu(), []);
  assert.strictEqual(d.etat, 'calculable');
  assert.strictEqual(d.ca_commercial, 1700);
  assert.strictEqual(d.marge, 400);
  assert.ok(Math.abs(d.taux - 400 / 1700) < 1e-9);
  assert.ok(/PMP Decenium/.test(d.libelle) && !/certifi/i.test(d.libelle));
  assert.deepStrictEqual({ r: d.operations_caisse.references, c: d.operations_caisse.ca_retire }, { r: 1, c: 400 });
});
t('E1 : Produits, Indice, objectif station et Brief lisent la même marge officielle', () => {
  const rows = jeu();
  const d = PM.margeDirectrice(rows, []);
  // Produits : synthèse de mesurer()
  const m = PM.mesurer({ products: rows, periodeDebut: D, periodeFin: F, natures: [], site: 'vito' });
  const margeProduits = m.mesures.filter(x => !x.exclue_indicateurs).reduce((s, x) => s + ((x.marge_totale && x.marge_totale.valeur) || 0), 0);
  assert.ok(Math.abs(margeProduits - d.marge) < 0.01, 'Produits ' + margeProduits + ' = ' + d.marge);
  assert.strictEqual(m.resume.synthese.ca_analytique, d.ca_commercial);
  // Indice (et donc Brief) : depuis le lot A0, le taux de la station est le résultat officiel (voir test_brief_marge_officielle_a0_20261204.js).
  const f = IDX.calculerFacteurs(rows, { margeOfficielle: { etat: 'ok', taux: d.taux } });
  assert.ok(Math.abs(f.margeReelle - d.taux) < 1e-9, 'Indice = ' + d.taux);
  // Objectif station : lignes du Scanner portant margeDecenium ; la nature (ici absente = commerciale) filtre les démarques
  const nat = (r) => PM.natureDe([], r, true);
  const lignes = rows.map(r => ({ rayon: 'a', famille: 'f', ca_ht: r.ca, margeDecenium: r.marge, nature: nat(r) ? nat(r).nature : null }));
  const o = CM.objectifStation(lignes, { cibles: { f: 0.2 } });
  assert.strictEqual(o.etat, 'evalue');
  assert.ok(Math.abs(o.marge - d.taux) < 1e-9, 'objectif = ' + d.taux);
});
t('E1 : la marge estimée du Scanner n\'entre plus dans aucun total de pilotage', () => {
  const lignes = [{ rayon: 'a', famille: 'f', ca_ht: 100, margeEstimee: { margeHt: 90 } }];
  const o = CM.objectifStation(lignes, { cibles: { f: 0.2 } });
  assert.notStrictEqual(o.etat, 'evalue', 'sans marge Decenium, la ligne est comptée sans marge');
  assert.strictEqual(o.sansMarge.lignes, 1);
  assert.ok(!/margeEstimee/.test(lire('nexus-cible-marge.js').replace(/\/\/.*$/gm, '')), 'plus de lecture de margeEstimee dans le code');
});

t('E2 : une démarque sort du CA commercial, du classement et de l\'objectif', () => {
  const rows = jeu();
  const m = PM.mesurer({ products: rows, periodeDebut: D, periodeFin: F, natures: [], site: 'vito' });
  const dem = m.mesures.filter(x => x.demarque);
  assert.strictEqual(dem.length, 2);
  dem.forEach(x => { assert.strictEqual(x.exclue_indicateurs, true); assert.strictEqual(x.rang.valeur, null); });
  assert.strictEqual(m.resume.synthese.ca_analytique, 1700);
  assert.strictEqual(m.resume.synthese.demarques.references, 2);
  assert.strictEqual(m.resume.synthese.demarques.ca_retire, 110);
});
t('E2 : perte de démarque au coût d\'achat de la ligne', () => {
  const c = PM.coutDemarque(L('10-11-2026 PERIMES YAOURTS', 80, 20, 40, { prix_achat: 1.5 }));
  assert.strictEqual(c.cout, 60);
  assert.strictEqual(c.periode.debut, D);
  assert.strictEqual(PM.coutDemarque(L('x', 1, 1, -4, { prix_achat: 2.5 })).cout, 10, 'quantité négative = valeur absolue');
});
t('E2 : démarque sans coût = « coût indisponible », aucune valorisation de repli', () => {
  const c = PM.coutDemarque(L('10-11-2026 CASSE VERRES', 30, 5, 10));
  assert.strictEqual(c.cout, null);
  assert.strictEqual(c.libelle, 'coût indisponible');
  const d = PM.margeDirectrice(jeu(), []);
  assert.strictEqual(d.demarques.perte_cout.total, 60, 'seule la ligne valorisée est totalisée');
  assert.strictEqual(d.demarques.perte_cout.lignes_sans_cout, 1);
  const seul = PM.margeDirectrice([L('10-11-2026 CASSE VERRES', 30, 5, 10)], []);
  assert.strictEqual(seul.demarques.perte_cout.total, null);
  assert.strictEqual(seul.demarques.perte_cout.libelle, 'coût indisponible');
});

t('E3 : CA pilotable = CA commercial puis exclusions validées ; seuil de 50 % inchangé, « non évalué » dessous', () => {
  assert.strictEqual(CM.SEUIL_COUVERTURE, 0.5);
  const o = CM.objectifStation([
    { rayon: 'a', famille: 'f1', ca_ht: 100, margeDecenium: 30 },
    { rayon: 'b', famille: 'f2', ca_ht: 400, margeDecenium: 40 },
    { rayon: 'a', famille: 'f1', ca_ht: 900, margeDecenium: 0, nature: 'demarque_perime_casse' },
  ], { cibles: { f1: 0.3 } });
  assert.strictEqual(o.etat, 'non_evalue', '100 / 500 = 20 % < 50 %');
  assert.ok(Math.abs(o.couverture - 0.2) < 1e-9, 'la démarque ne gonfle pas le dénominateur');
});

t('E5 : sans paire admissible, « comparaison indisponible », ni confirmation ni tendance', () => {
  const rows = jeu();
  const chevauche = { rows: jeu(), debut: '2026-09-20', fin: '2026-10-20' };
  const c1 = PM.comparaisonDisponible({ debut: D, fin: F }, chevauche);
  assert.strictEqual(c1.disponible, false); assert.strictEqual(c1.libelle, 'comparaison indisponible');
  const court = { rows: jeu(), debut: '2026-09-25', fin: '2026-10-04' };
  assert.strictEqual(PM.comparaisonDisponible({ debut: D, fin: F }, court).disponible, false, 'durées trop différentes');
  assert.strictEqual(PM.comparaisonDisponible({ debut: D, fin: F }, null).disponible, false);
  const m = PM.mesurer({ products: rows, periodeDebut: D, periodeFin: F, natures: [], site: 'vito', precedent: chevauche });
  assert.strictEqual(m.comparaison.disponible, false);
  m.mesures.forEach(x => { assert.strictEqual(x.confirmation.disponible, false); assert.ok(!x.confirmation.qualification_confirmee); });
});
t('E5 : une paire admissible (sans chevauchement, durées proches) donne la comparaison', () => {
  const prec = { rows: jeu().map(r => Object.assign({}, r, { periode_debut: D0, periode_fin: F0 })), debut: '2026-09-01', fin: '2026-10-04' };
  const c = PM.comparaisonDisponible({ debut: D, fin: F }, prec);
  assert.strictEqual(c.disponible, true);
  assert.strictEqual(c.actuelle.duree, 36);
});

t('E6 : marge inconnue = « non calculable », jamais 0 ; une marge connue à 0 reste 0 €', () => {
  const inconnue = PM.margeDirectrice([L('A', 100, null, 5), L('B', 50, undefined, 5)], []);
  assert.strictEqual(inconnue.etat, 'non_calculable');
  assert.strictEqual(inconnue.marge, null); assert.strictEqual(inconnue.taux, null);
  assert.strictEqual(inconnue.libelle, 'non calculable');
  const zero = PM.margeDirectrice([L('A', 100, 0, 5)], []);
  assert.strictEqual(zero.etat, 'calculable'); assert.strictEqual(zero.marge, 0); assert.strictEqual(zero.taux, 0);
  const f = IDX.calculerFacteurs([L('A', 100, null, 5)], { margeOfficielle: { etat: 'non_mesure' } });
  assert.strictEqual(f.margeReelle, null, 'l\'Indice ne reçoit pas 0 pour une marge inconnue');
});
t('E6 : une ligne sans marge réduit la couverture sans fausser le taux', () => {
  const d = PM.margeDirectrice([L('A', 100, 30, 5), L('B', 100, null, 5)], []);
  assert.strictEqual(d.lignes_sans_marge, 1);
  assert.ok(Math.abs(d.taux - 0.3) < 1e-9, 'taux sur le CA qui a une marge');
  assert.ok(Math.abs(d.couverture_marge - 0.5) < 1e-9);
});

t('E7 : une ligne négative sans nature identifiée est signalée à qualifier, jamais exclue en silence', () => {
  const rows = [L('Article A', 1000, 300, 100), L('Avoir fournisseur X', -50, -10, -2)];
  const d = PM.margeDirectrice(rows, []);
  assert.strictEqual(d.anomalies_a_qualifier.length, 1);
  assert.strictEqual(d.anomalies_a_qualifier[0].libelle, 'ligne négative à qualifier');
  assert.strictEqual(d.ca_commercial, 950, 'la ligne reste dans le total tant qu\'elle n\'est pas qualifiée');
});
t('E7 : une ligne négative de nature identifiée est traitée selon cette nature', () => {
  const decl = [{ article: 'Avoir fournisseur X', nature: 'operation_caisse', declare_le: '2026-11-20', declare_par: 'gérant' }];
  const d = PM.margeDirectrice([L('Article A', 1000, 300, 100), L('Avoir fournisseur X', -50, -10, -2)], decl);
  assert.strictEqual(d.anomalies_a_qualifier.length, 0);
  assert.strictEqual(d.ca_commercial, 1000);
  assert.strictEqual(d.operations_caisse.ca_retire, -50);
});

// --- Corrections Guardian 7248209577 ---
const decl = (article, nature) => [{ article, nature, declare_le: '2026-11-20', declare_par: 'gérant' }];
['produit_commercial', 'service_commercial'].forEach(nat => {
  t('R2 : une ligne déclarée ' + nat + ' reste comptée dans Produits, Scanner et objectif', () => {
    const rows = [L('Article A', 1000, 300, 100), L('Recharge mobile', 200, 40, 20)];
    const natures = decl('Recharge mobile', nat);
    assert.strictEqual(PM.horsCommerce(PM.natureDe(natures, rows[1], true)), false);
    const d = PM.margeDirectrice(rows, natures);
    assert.strictEqual(d.ca_commercial, 1200);
    assert.strictEqual(d.marge, 340);
    const m = PM.mesurer({ products: rows, periodeDebut: D, periodeFin: F, natures, site: 'vito' });
    assert.strictEqual(m.resume.synthese.ca_analytique, 1200);
    const lignes = rows.map(r => { const n = PM.natureDe(natures, r, true); return { rayon: 'a', famille: 'f', ca_ht: r.ca, margeDecenium: r.marge, nature: n ? n.nature : null }; });
    const o = CM.objectifStation(lignes, { cibles: { f: 0.2 } });
    assert.strictEqual(o.etat, 'evalue');
    assert.ok(Math.abs(o.marge - 340 / 1200) < 1e-9, 'objectif ' + o.marge);
  });
});
t('R2 : caisse et démarque restent hors de l\'objectif', () => {
  const o = CM.objectifStation([
    { rayon: 'a', famille: 'f', ca_ht: 1000, margeDecenium: 300, nature: null },
    { rayon: 'a', famille: 'f', ca_ht: 400, margeDecenium: 400, nature: 'operation_caisse' }], { cibles: { f: 0.2 } });
  assert.ok(Math.abs(o.marge - 0.3) < 1e-9);
});
t('R3 : la même déclaration donne la même marge dans Produits et dans l\'Indice', () => {
  const rows = [L('Article A', 1000, 300, 100), L('Article B', 500, 100, 50), L('12-10-2026 ACOMPTE client', 400, 400, 1)];
  const natures = decl('Article A', 'operation_caisse');   // le gérant déclare A hors commerce
  const d = PM.margeDirectrice(rows, natures);
  const sans = PM.margeDirectrice(rows, []);
  assert.strictEqual(d.etat, 'calculable');
  assert.notStrictEqual(d.taux, sans.taux, 'la déclaration change bien le résultat de Produits');
  // Lot A0 : l'Indice ne recalcule plus la marge de la station ; la déclaration agit sur le résultat officiel côté serveur.
  assert.strictEqual(IDX.calculerFacteurs(rows, { natures }).margeReelle, null);
});
t('R3 : chargerNatures filtre par site et tolère un refus ou une table absente', async () => {
  let vu = null;
  const client = { from: tb => ({ select: () => ({ eq: (c, v) => { vu = [tb, c, v]; return Promise.resolve({ data: [{ article: 'X' }], error: null }); } }) }) };
  const r = await PM.chargerNatures(client, 'vito');
  assert.strictEqual(vu.join('|'), 'produits_nature_reference|site|vito');
  assert.strictEqual(r.length, 1);
  const ko = { from: () => ({ select: () => ({ eq: () => Promise.resolve({ data: null, error: { message: 'refus' } }) }) }) };
  assert.strictEqual(await PM.chargerNatures(ko, 'vito'), null); // MP-C2 : erreur = null (non calculable), pas []
});
t('R3 : sans le moteur de mesure, l\'Indice est non calculable (null), jamais une somme brute', () => {
  const sb2 = { console }; sb2.window = sb2; sb2.globalThis = sb2; vm.createContext(sb2);
  ['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-indice.js'].forEach(f => vm.runInContext(lire(f), sb2, { filename: f }));
  const f = sb2.NexusIndice.calculerFacteurs(jeu());
  assert.strictEqual(f.margeReelle, null);
  assert.strictEqual(f.evolutionReelle, null);
});

console.log(n + ' tests OK');
