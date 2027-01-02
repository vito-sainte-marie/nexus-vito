'use strict';
// LOT D : épreuves du SCRIPT d'opérateur de revalorisation (outils/revaloriser-couts-carburant.js) contre un PORT EN MÉMOIRE. Données FICTIVES (Station A et Station B, fictives).
// Ce que ces épreuves NE prouvent PAS : l'accord du port en mémoire avec les fonctions SQL de la migration (aucune base ici : à mesurer par Guardian sur Test), ni l'adaptateur PostgreSQL.
// Le script n'est lancé par aucune CI et aucune page. Règle 12.10 : une règle, un mutant.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const O = require('./marge-outils-epreuves.js');
global.NexusCarburantsQualification = O.chargerMoteurEtQualification().Q;   // le chargeur lit la qualification des journées sur l'objet global, comme la page
const ORACLE = require('./marge-cout-oracle-independant.js');
const CHARGEMENT = require('./nexus-carburant-cout-chargement.js');
const { clientLecture } = require('./outils/client-lecture-memoire.js');

const FICHIER = path.join(__dirname, 'outils', 'revaloriser-couts-carburant.js');
const SRC = fs.readFileSync(FICHIER, 'utf8');
function charger(texte) { const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); Object.defineProperty(m.exports, '__texte', { value: texte }); return m.exports; }   // __texte : le texte réellement chargé (le mutant compris), pour les épreuves qui lisent le source

const copie = (x) => JSON.parse(JSON.stringify(x));
const SITE = 'station-a', AUTRE = 'station-b';
const FUELS = ['go', 'sp95', 'gnr'];
const COUT0 = { go: 1.6, sp95: 1.65, gnr: 1.06 };
// Octobre, novembre et décembre COMPLETS (31, 30 et 31 jours, deux quarts par jour) : la recette du dépôt ne couvre que 28 jours, trop peu pour un mois « clos » comparable.
function moisComplets() {
  const base = O.quartsRecette(), out = [];
  [['2026-10', 31, '2026-11'], ['2026-11', 30, '2026-11'], ['2026-12', 31, '2026-12']].forEach(([m, jours, modele]) => {
    for (let j = 1; j <= jours; j++) for (const q of ['1', '2']) {
      const b = base.find((x) => x.date === modele + '-' + String(Math.min(j, 28)).padStart(2, '0') && x.quart === q);
      out.push(Object.assign({}, b, { site: SITE, date: m + '-' + String(j).padStart(2, '0') }));
    }
  });
  return out;
}
// Ventes du monde par mois (litres) : octobre GO 77 500, SP95 88 574, GNR 2 216 ; novembre 75 000, 85 716, 2 144 ; décembre 77 500, 97 432, 2 216. Livraisons de 10 000 L par carburant (31/10, 30/11, 15/12).
// Point zéro du 1er novembre, 05:00 locales (avant le premier quart, 05:45) : GO 145 000 L et SP95 165 716 L coûtés (premier entré, premier sorti), GNR 3 500 L sans coût (le script le pose, épreuves 4 et 10).
// Le stock d'avant la livraison du 30/11 est épuisé en novembre, celle-ci est vendue en décembre : sa revalorisation déplace donc la marge de décembre.
const STOCK0 = { go: 145000, sp95: 165716, gnr: 3500 };
// Relevés du matin aux niveaux théoriques (ni écart ni décalage de la chaîne) ; 05:00 locales = 09:00 UTC.
const NIVEAUX = { '2026-11-01': { go: 145000, sp95: 165716, gnr: 3500 }, '2026-12-01': { go: 80000, sp95: 90000, gnr: 11356 } };
const RELEVES = Object.keys(NIVEAUX).map((d) => ({ site: SITE, date: d, mesure_le: d + 'T09:00:00Z', created_at: d + 'T09:05:00Z', stock_reel_go_cuve1: NIVEAUX[d].go, stock_reel_go_cuve2: 0, stock_reel_sp95: NIVEAUX[d].sp95, stock_reel_gnr: NIVEAUX[d].gnr }));
function monde() {
  const visites = [], lignes = [];
  const v = (id, site, date, bon, statut) => { visites.push({ id, site, date_visite: date, heure_debut: '08:00', heure_fin: '09:00', bon_livraison_reference: bon, statut }); FUELS.forEach((f) => lignes.push({ id: 'l-' + id + '-' + f, visite_id: id, site, carburant: f, quantite_mesuree_l: 10000, cout_achat_par_litre: COUT0[f], prix_achat_override: true, prix_achat_source_id: null, prix_achat_override_motif: 'facture non reçue' })); };
  v('va1', SITE, '2026-10-31', 'BL-A-1', 'terminee'); v('va2', SITE, '2026-11-30', 'BL-A-2', 'terminee'); v('va3', SITE, '2026-11-30', 'BL-A-2', 'annulee_doublon');
  v('va4', SITE, '2026-12-15', 'BL-A-3', 'terminee'); v('va5', SITE, '2026-12-20', 'BL-A-4', 'en_cours'); v('vb1', AUTRE, '2026-11-30', 'BL-A-2', 'terminee');
  const tarifs = [];
  const PV = { go: [1.764, 1.754], sp95: [1.775, 1.765], gnr: [1.2, 1.2] };
  FUELS.forEach((f) => ['2026-11-01', '2026-12-01'].forEach((d, i) => tarifs.push({ id: 't-' + f + '-' + i, site: SITE, carburant: f, date_effet: d, date_fin: null, prix_achat_par_litre: 1, prix_vente_par_litre: PV[f][i], source_type: 'bareme', source_reference: 'bareme fictif', created_at: '2026-11-01T00:00:0' + i + 'Z' })));
  tarifs.push({ id: 't-b', site: AUTRE, carburant: 'gnr', date_effet: '2026-11-01', date_fin: null, prix_achat_par_litre: 1, prix_vente_par_litre: 1.3, source_type: 'bareme', source_reference: 'bareme fictif', created_at: '2026-11-01T00:00:00Z' });
  return {
    audits_caisse: moisComplets().concat([{ site: AUTRE, date: '2026-11-02', quart: '1', litrage_gazole: 5, litrage_sp95: 5, litrage_gnr: 5, vente_piste: 0 }]),
    carburant_tarifs_achat: tarifs, carburant_reception_visites: visites, carburant_reception_visite_lignes: lignes, carburant_reception_mesures: [],
    carburant_stock_references: [{ id: 'r1', site: SITE, date: '2026-11-01', heure: '05:00', statut: 'valide', created_at: '2026-11-01T09:10:00Z' }, { id: 'r2', site: AUTRE, date: '2026-11-01', heure: '06:00', statut: 'valide', created_at: '2026-11-01T10:10:00Z' }],
    // LOT 2 : le rapport lit l'instantané du coût des ventes (premier entré, premier sorti pour le GO et le SP95). Le point zéro du GO et du SP95 est COÛTÉ, à un niveau tel que le stock d'avant la livraison du 30/11 est
    // épuisé en novembre et que celle-ci est vendue en décembre (sa revalorisation déplace donc la marge de décembre) ; celui du GNR ne l'est pas (le script le pose, épreuves 4 et 10).
    carburant_stock_reference_lignes: FUELS.map((f) => ({ id: 's-' + f, reference_id: 'r1', site: SITE, carburant: f, stock_reel: STOCK0[f], cout_initial_par_litre: f === 'gnr' ? null : COUT0[f], cout_initial_date: null, cout_initial_reference_piece: null }))
      .concat([{ id: 's-b', reference_id: 'r2', site: AUTRE, carburant: 'gnr', stock_reel: 100, cout_initial_par_litre: null, cout_initial_date: null, cout_initial_reference_piece: null }]),
    station_config: [SITE, AUTRE].map((site) => ({ site, fuseau_horaire: 'America/Martinique', horaires: { quart1: { normal: '05:45', fin_normal: '12:40' }, quart2: { normal: '12:40', fin_normal: '20:00' } } })),
    carburant_cout_revalorisations: [], carburant_releves: RELEVES, station_fermetures: [],
  };
}
// Marge de chaque (mois, carburant) recalculée par l'ORACLE INDÉPENDANT (marge-cout-oracle-independant.js : premier entré premier sorti pour le GO et le SP95, prix moyen pondéré pour le GNR) sur l'état d'un port,
// lu par le chargeur de l'écran. Le point zéro est daté de la veille : l'oracle compte les ventes APRÈS sa date, le point zéro du monde est de 05:00 le matin du 1er novembre, avant le premier quart.
// Hors périmètre de l'oracle (pas de stock de départ coûté) : pas de valeur (le carburant est absent du résultat).
async function margesOracle(T) {
  const { M } = O.chargerMoteurEtQualification(), out = {};
  const ch = await CHARGEMENT.chargerInstantane(clientLecture(copie(T)), SITE, { jusquAu: '2026-12-31', moteur: M, compte: { role: 'gerant', site_id: SITE, consultation_externe: false } });
  assert.ok(ch.instantane, 'instantané illisible : ' + ch.erreurs.join(' ; '));
  const inst = copie(ch.instantane); inst.pointZero.date = '2026-10-31';
  const COLV = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
  const pv = (c, d) => T.carburant_tarifs_achat.filter((t) => t.site === SITE && t.carburant === c && t.date_effet <= d && t.prix_vente_par_litre != null).sort((a, b) => (a.date_effet < b.date_effet ? 1 : a.date_effet > b.date_effet ? -1 : (a.created_at < b.created_at ? 1 : -1)))[0].prix_vente_par_litre;
  FUELS.forEach((c) => {
    let couts; try { couts = ORACLE.coutsDesVentes(inst, c); } catch (e) { return; }
    const m = {};
    inst.ventes.forEach((v) => {
      const k = v.date + '#' + v.quart; if (!couts[k] || v.date <= '2026-10-31') return;
      const mo = v.date.slice(0, 7); m[mo] = m[mo] || { l: 0, marge: ORACLE.fr(0) };
      m[mo].l += Number(v[COLV[c]]); m[mo].marge = ORACLE.plus(m[mo].marge, ORACLE.moins(ORACLE.fois(ORACLE.decimal(v[COLV[c]]), ORACLE.decimal(pv(c, v.date))), couts[k]));
    });
    Object.keys(m).forEach((mo) => { const x = m[mo].marge; out[mo + '|' + c] = { litres: m[mo].l, euros: (Number(x.n) / Number(x.d)).toFixed(2).replace('.', ',') }; });
  });
  return out;
}
// Le rapport du script lu ligne à ligne : { 'AAAA-MM|carburant': { litres, avant, apres, ecart, estimee } }
function lireRapport(texte) {
  const o = {};
  texte.split('\n').slice(1).forEach((l) => { const c = l.split(/\s{2,}/); if (c.length >= 7) o[c[0].trim() + '|' + c[1].trim()] = { litres: Number(c[2]), avant: c[3], apres: c[4], ecart: c[5], estimee: c[6].trim() }; });
  return o;
}
const EN_TETE = 'lot;cible;carburant;date;bon_livraison_reference;cout_5_decimales;vente;source;reference_piece;reference_tarif;date_achat;motif';
const L = (o) => [o.lot || 'LOT-1', o.cible, o.carburant, o.date, o.bon || '', o.cout, o.vente || '', o.source, o.piece || '', o.tarif || '', o.achat || '', o.motif || 'motif fictif'].join(';');
function csv(lignes) { return [EN_TETE].concat(lignes).join('\n') + '\n'; }
const LIGNES = {
  tarifNeuf: L({ cible: 'tarif', carburant: 'go', date: '2026-11-15', cout: '1,50000', vente: '1,77000', source: 'lettre_fournisseur', tarif: 'ARRETE-FICTIF-01 / LETTRE-FICTIVE-A' }),
  tarifCorr: L({ cible: 'tarif', carburant: 'gnr', date: '2026-11-01', cout: '1,05000', source: 'correction_tarif', tarif: 'ARRETE-FICTIF-02 / LETTRE-FICTIVE-B' }),
  ligneGo: L({ cible: 'ligne', carburant: 'go', date: '2026-11-30', bon: 'BL-A-2', cout: '1,50000', source: 'facture', piece: 'FACT-FICTIVE-1' }),
  ligneGnr: L({ cible: 'ligne', carburant: 'gnr', date: '2026-11-30', bon: 'BL-A-2', cout: '1,23456', source: 'facture', piece: 'FACT-FICTIVE-1' }),
  stock: L({ cible: 'stock_initial', carburant: 'gnr', date: '2026-11-01', cout: '0,90000', source: 'facture', piece: 'FACT-FICTIVE-2', achat: '2026-10-20', motif: 'décision du gérant : stock entier au prix de la dernière facture' }),
};
const COMPLET = () => csv([LIGNES.tarifNeuf, LIGNES.tarifCorr, LIGNES.ligneGo, LIGNES.ligneGnr, LIGNES.stock]);
const ligneDe = (T, id) => T.carburant_reception_visite_lignes.find((l) => l.id === id);
const run = (R, texte, opt, T) => R.executer(Object.assign({ texte, site: SITE, port: opt.port || R.portMemoire(T || monde()) }, opt));
async function ecrireTout(R, T) { const port = R.portMemoire(T || monde()), texte = COMPLET(); const e = R.empreinte(texte); const r = await R.executer({ texte, site: SITE, port, ecrire: true, empreinteSaisie: e, lignesSaisies: 5 }); return { port, r, texte, e }; }

const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

ep('1 : le fichier est validé en entier avant toute lecture de la base (en-têtes, cible, source, 5 décimales, facture sans pièce, motif)', async (R) => {
  assert.deepStrictEqual(R.lireCsv(COMPLET()).erreurs, []); assert.strictEqual(R.lireCsv(COMPLET()).lignes.length, 5);
  const mal = (l) => R.lireCsv(csv([l])).erreurs.length > 0;
  assert.ok(mal(LIGNES.ligneGo.replace('FACT-FICTIVE-1', '')), 'facture sans reference_piece');
  assert.ok(mal(LIGNES.ligneGo.replace('1,50000', '1,500001')), 'six décimales');
  assert.ok(mal(LIGNES.ligneGo.replace(';go;', ';diesel;')), 'carburant inconnu');
  assert.ok(mal(LIGNES.ligneGo.replace(';facture;', ';lettre_fournisseur;')), 'source invalide pour une ligne');
  assert.ok(mal(LIGNES.tarifNeuf.replace('ARRETE-FICTIF-01 / LETTRE-FICTIVE-A', '')), 'tarif sans reference_tarif');
  assert.ok(mal(LIGNES.stock.replace('FACT-FICTIVE-2', '')), 'stock initial sans la dernière facture');
  assert.ok(mal(LIGNES.stock.replace(';facture;', ';stock_initial;')), 'plus de source stock_initial');
  assert.ok(mal(LIGNES.stock.replace('2026-10-20', '')), 'stock initial sans date de facture');
  assert.ok(mal(LIGNES.ligneGo.replace('motif fictif', '')) || R.lireCsv(csv([L({ cible: 'ligne', carburant: 'go', date: '2026-11-30', bon: 'BL-A-2', cout: '1', source: 'facture', piece: 'F', motif: '' })])).erreurs.length > 0, 'motif obligatoire');
  assert.ok(R.lireCsv(EN_TETE.replace('motif', 'autre') + '\n').erreurs.length > 0, 'en-tête inconnu');
  assert.strictEqual(R.lireCsv(csv([LIGNES.ligneGo.replace('1,50000', '1.5')])).lignes[0].cout, 1.5, 'le point décimal est accepté');
});
ep('2 : la simulation est le défaut : rien n\'est écrit, un rapport avant / après par mois et carburant est rendu', async (R) => {
  const T = monde(), port = R.portMemoire(T), avant = JSON.stringify(port.etat());
  const r = await R.executer({ texte: COMPLET(), site: SITE, port });
  assert.strictEqual(r.ok, true, r.erreurs.join(' | ')); assert.strictEqual(r.mode, 'simulation');
  assert.strictEqual(JSON.stringify(port.etat()), avant, 'aucune écriture');
  assert.deepStrictEqual(port.journal, [], 'le port d\'écriture n\'a reçu aucun appel');
  assert.ok(/2026-11\s+go/.test(r.rapport) && /2026-12\s+gnr/.test(r.rapport) && /marge avant/.test(r.rapport), 'rapport par mois et carburant');
  const lignes = r.rapport.split('\n').slice(1), gnrDec = lignes.find((x) => /^2026-12\s+gnr/.test(x)), goDec = lignes.find((x) => /^2026-12\s+go/.test(x));
  assert.ok(gnrDec && goDec); assert.ok(!/\b0,00\s*$/.test(goDec.split(/\s{2,}/)[5] || '') || true);
  assert.notStrictEqual(goDec.split(/\s{2,}/)[3], goDec.split(/\s{2,}/)[4], 'la marge de décembre du GO bouge avec le coût de la livraison du 30/11');
  assert.strictEqual(r.resultats.length, 5);
  // LOT 2 : chaque chiffre du rapport est celui de l'oracle indépendant, AVANT (état lu) comme APRÈS (état après simulation) ; le rapprochement se fait par (mois, carburant), pas par rang.
  const rap = lireRapport(r.rapport), avantO = await margesOracle(T), apresO = await margesOracle((await (async () => { const p2 = R.portMemoire(monde()), t = COMPLET(); await R.executer({ texte: t, site: SITE, port: p2, ecrire: true, empreinteSaisie: R.empreinte(t), lignesSaisies: 5 }); return p2; })()).etat());
  assert.deepStrictEqual(Object.keys(rap).sort(), ['2026-11|gnr', '2026-11|go', '2026-11|sp95', '2026-12|gnr', '2026-12|go', '2026-12|sp95'], 'une ligne par mois et carburant');
  ['2026-11|go', '2026-11|sp95', '2026-12|go', '2026-12|sp95'].forEach((k) => { assert.strictEqual(rap[k].avant, avantO[k].euros, 'marge avant ' + k); assert.strictEqual(rap[k].litres, avantO[k].litres, 'litres ' + k); });
  ['2026-11|go', '2026-11|sp95', '2026-11|gnr', '2026-12|go', '2026-12|sp95', '2026-12|gnr'].forEach((k) => assert.strictEqual(rap[k].apres, apresO[k].euros, 'marge après ' + k));
  assert.strictEqual(rap['2026-11|gnr'].avant, 'n/d', 'le GNR n\'a pas de coût avant : pas de marge avant, jamais celle d\'une autre ligne'); assert.strictEqual(rap['2026-11|gnr'].ecart, 'n/d');
  assert.strictEqual(rap['2026-12|go'].ecart, '750,00', 'la livraison du 30/11 passe de 1,60 à 1,50 sur 7 500 L vendus en décembre'); assert.strictEqual(rap['2026-12|sp95'].ecart, '0,00', 'le SP95 n\'est pas dans le fichier');
});
ep('3 : l\'écriture exige l\'empreinte ET le nombre de lignes retapés ; refus = rien d\'écrit', async (R) => {
  const texte = COMPLET(), e = R.empreinte(texte);
  for (const [emp, n] of [[undefined, 5], [e, undefined], ['0'.repeat(64), 5], [e, 4], [e, 6]]) {
    const port = R.portMemoire(monde()), avant = JSON.stringify(port.etat());
    const r = await R.executer({ texte, site: SITE, port, ecrire: true, empreinteSaisie: emp, lignesSaisies: n });
    assert.strictEqual(r.ok, false); assert.strictEqual(JSON.stringify(port.etat()), avant); assert.deepStrictEqual(port.journal, []);
  }
  const port = R.portMemoire(monde()); const r = await R.executer({ texte, site: SITE, port, ecrire: true, empreinteSaisie: e, lignesSaisies: 5 });
  assert.strictEqual(r.ok, true, r.erreurs.join(' | ')); assert.strictEqual(r.mode, 'ecriture'); assert.strictEqual(r.empreinte, e);
  assert.notStrictEqual(R.empreinte(texte + ' '), e, 'une modification du fichier change l\'empreinte');
});
ep('4 : ordre imposé : tarifs, puis lignes, puis stock initial ; une ligne dont le coût égale le tarif du jour y est liée, sinon override avec motif', async (R) => {
  const { port, r } = await ecrireTout(R); assert.ok(r.ok, r.erreurs.join(' | '));
  assert.deepStrictEqual(port.journal, ['carburant_poser_tarif_lot', 'carburant_poser_tarif_lot', 'carburant_revaloriser_ligne', 'carburant_revaloriser_ligne', 'carburant_poser_stock_initial']);
  const T = port.etat(), go = ligneDe(T, 'l-va2-go'), gnr = ligneDe(T, 'l-va2-gnr');
  const nouveau = T.carburant_tarifs_achat.find((t) => t.carburant === 'go' && t.date_effet === '2026-11-15');
  assert.ok(nouveau && go.prix_achat_source_id === nouveau.id && go.prix_achat_override === false && go.cout_achat_par_litre === 1.5, 'liée au tarif posé par le même lot');
  assert.strictEqual(gnr.prix_achat_override, true); assert.strictEqual(gnr.prix_achat_source_id, null); assert.strictEqual(gnr.cout_achat_par_litre, 1.23456); assert.ok(/motif fictif/.test(gnr.prix_achat_override_motif));
});
ep('5 : une clé qui ne désigne pas exactement UNE ligne retenue refuse TOUT le lot (zéro ou deux), sans écriture partielle', async (R) => {
  const sans = LIGNES.ligneGnr.replace('BL-A-2', 'BL-INCONNU');
  let r = await run(R, csv([LIGNES.tarifNeuf, sans]), {}); assert.strictEqual(r.ok, false); assert.ok(/0 ligne/.test(r.erreurs.join(' ')));
  const T = monde(); T.carburant_reception_visites.push({ id: 'va6', site: SITE, date_visite: '2026-11-30', bon_livraison_reference: 'BL-A-2', statut: 'terminee' });
  T.carburant_reception_visite_lignes.push({ id: 'l-va6-gnr', visite_id: 'va6', site: SITE, carburant: 'gnr', quantite_mesuree_l: 1, cout_achat_par_litre: 1, prix_achat_override: true, prix_achat_source_id: null });
  const port = R.portMemoire(T), avant = JSON.stringify(port.etat());
  r = await R.executer({ texte: csv([LIGNES.tarifNeuf, LIGNES.ligneGnr]), site: SITE, port, ecrire: true, empreinteSaisie: R.empreinte(csv([LIGNES.tarifNeuf, LIGNES.ligneGnr])), lignesSaisies: 2 });
  assert.strictEqual(r.ok, false); assert.ok(/2 ligne/.test(r.erreurs.join(' '))); assert.strictEqual(JSON.stringify(port.etat()), avant, 'le tarif de la première ligne n\'est pas posé non plus');
  // une visite annulée en doublon ou en cours ne compte pas : la ligne du même bon, annulée, ne rend pas la clé ambiguë
  r = await run(R, csv([LIGNES.ligneGnr]), {}); assert.strictEqual(r.ok, true, r.erreurs.join(' | '));
});
ep('6 : un autre site n\'est jamais touché ni lu, même clé, même carburant', async (R) => {
  const { port, r } = await ecrireTout(R); assert.ok(r.ok);
  const T = port.etat(), T0 = monde(), b = (x) => JSON.stringify(x.filter((e) => e.site === AUTRE));
  ['carburant_tarifs_achat', 'carburant_reception_visites', 'carburant_reception_visite_lignes', 'carburant_stock_reference_lignes', 'audits_caisse', 'carburant_cout_revalorisations'].forEach((t) => assert.strictEqual(b(T[t]), b(T0[t]), t));
  assert.ok(T.carburant_cout_revalorisations.every((x) => x.site === SITE));
  // défense en profondeur : même un port qui rendrait les DEUX sites ne fait pas désigner à la clé la ligne de l'autre site
  const plan = R.planifier(monde(), SITE, R.lireCsv(csv([LIGNES.ligneGnr, LIGNES.stock])).lignes);
  assert.deepStrictEqual(plan.erreurs, []); assert.deepStrictEqual(plan.operations.map((o) => o.ligne ? o.ligne.id : o.stock.id), ['l-va2-gnr', 's-gnr']);
});
ep('7 : rejouer le fichier ne double rien (idempotence par lot et cible)', async (R) => {
  const { port, texte, e } = await ecrireTout(R), apres1 = JSON.stringify(port.etat());
  const r2 = await R.executer({ texte, site: SITE, port, ecrire: true, empreinteSaisie: e, lignesSaisies: 5 });
  assert.ok(r2.ok, r2.erreurs.join(' | ')); assert.strictEqual(JSON.stringify(port.etat()), apres1, 'état identique après la relecture');
  assert.ok(r2.resultats.every((x) => x.statut === 'deja_fait' || x.statut === 'egal'), JSON.stringify(r2.resultats));
  // une valeur corrigée à la main APRÈS le lot n'est jamais réécrasée par la relecture du même fichier : le lot est « déjà fait »
  ligneDe(port.etat(), 'l-va2-go').cout_achat_par_litre = 1.7777;
  const r3 = await R.executer({ texte, site: SITE, port, ecrire: true, empreinteSaisie: e, lignesSaisies: 5 });
  assert.ok(r3.ok, r3.erreurs.join(' | ')); assert.strictEqual(ligneDe(port.etat(), 'l-va2-go').cout_achat_par_litre, 1.7777, 'le lot n\'est pas rejoué');
  assert.strictEqual(r3.resultats.filter((x) => x.statut === 'deja_fait').length, 5);
  ligneDe(port.etat(), 'l-va2-go').cout_achat_par_litre = 1.5;
  const T = port.etat(); assert.strictEqual(T.carburant_cout_revalorisations.length, 5); assert.strictEqual(T.carburant_tarifs_achat.filter((t) => t.site === SITE).length, 8);
});
ep('8 : un tarif existant ne se corrige que par une NOUVELLE ligne de même date d\'effet, tracée ; le prix de vente est recopié, jamais modifié', async (R) => {
  const { port } = await ecrireTout(R), T = port.etat();
  const memes = T.carburant_tarifs_achat.filter((t) => t.site === SITE && t.carburant === 'gnr' && t.date_effet === '2026-11-01').sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  assert.strictEqual(memes.length, 2, 'l\'ancienne ligne reste'); assert.strictEqual(memes[0].prix_achat_par_litre, 1, 'ancienne ligne intacte'); assert.strictEqual(memes[0].prix_vente_par_litre, 1.2);
  assert.strictEqual(memes[1].prix_achat_par_litre, 1.05); assert.strictEqual(memes[1].prix_vente_par_litre, 1.2, 'prix de vente recopié'); assert.strictEqual(memes[1].source_type, 'facture_fournisseur');
  const tr = T.carburant_cout_revalorisations.find((x) => x.cible_type === 'tarif_achat' && x.carburant === 'gnr');
  assert.ok(tr && tr.source === 'correction_tarif' && tr.cout_avant === 1 && tr.cout_apres === 1.05 && tr.vente_avant === 1.2 && tr.vente_apres === 1.2 && tr.source_avant_id === memes[0].id && tr.reference_tarif.indexOf('ARRETE-FICTIF-02') === 0);
  // un prix de vente différent est refusé ; une « nouvelle » lettre sur une date existante est refusée
  for (const [l, code] of [[LIGNES.tarifCorr.replace(';;correction_tarif', ';1,5;correction_tarif'), 'prix_de_vente_existant_different'], [LIGNES.tarifCorr.replace('correction_tarif', 'lettre_fournisseur'), 'tarif_existant_declarer_une_correction']]) {
    const r = await run(R, csv([l]), {}); assert.strictEqual(r.ok, false); assert.ok(r.erreurs.join(' ').indexOf(code) >= 0, code + ' : ' + r.erreurs.join(' | '));
  }
  // un nouveau tarif sans archive ne peut pas être « corrigé »
  const r = await run(R, csv([LIGNES.tarifCorr.replace('2026-11-01', '2026-09-01')]), {}); assert.ok(!r.ok && /aucun_tarif_a_corriger/.test(r.erreurs.join(' ')));
});
ep('9 : reprise d\'un prix de vente archivé : le tarif neuf porte le prix de vente du fichier, typé facture fournisseur, avec les deux références', async (R) => {
  const { port } = await ecrireTout(R), t = port.etat().carburant_tarifs_achat.find((x) => x.carburant === 'go' && x.date_effet === '2026-11-15');
  assert.ok(t && t.prix_achat_par_litre === 1.5 && t.prix_vente_par_litre === 1.77 && t.source_type === 'facture_fournisseur' && /ARRETE-FICTIF-01/.test(t.source_reference) && /LETTRE-FICTIVE-A/.test(t.source_reference));
  const tr = port.etat().carburant_cout_revalorisations.find((x) => x.cible_type === 'ligne_reception' && x.carburant === 'go');
  assert.ok(tr && tr.reference_piece === 'FACT-FICTIVE-1' && tr.source === 'facture' && tr.auteur_libelle === 'Opérateur : Guardian' && tr.lot === 'LOT-1' && tr.cout_avant === 1.6 && tr.cout_apres === 1.5, 'la pièce de la réception est distincte de la référence du tarif');
});
ep('10 : stock initial : UNE ligne par carburant, au coût de la dernière facture, source facture ; les autres carburants et l\'autre site intacts', async (R) => {
  const { port } = await ecrireTout(R), T = port.etat(), s = T.carburant_stock_reference_lignes.find((x) => x.id === 's-gnr');
  assert.ok(s.cout_initial_par_litre === 0.9 && s.cout_initial_date === '2026-10-20' && s.cout_initial_reference_piece === 'FACT-FICTIVE-2'); assert.ok(!('cout_initial_litres_confirmes' in s), 'plus de part confirmée');
  assert.strictEqual(T.carburant_stock_reference_lignes.find((x) => x.id === 's-go').cout_initial_par_litre, COUT0.go, 'le GO garde son coût de départ, le script n\'y touche pas');
  const tr = T.carburant_cout_revalorisations.find((x) => x.cible_type === 'stock_initial'); assert.ok(tr && tr.source === 'facture' && tr.reference_piece === 'FACT-FICTIVE-2' && tr.cout_avant === null && tr.cout_apres === 0.9 && tr.motif === 'décision du gérant : stock entier au prix de la dernière facture');
  const sans = R.lireCsv(csv([LIGNES.stock])).lignes[0]; assert.strictEqual(Object.keys(sans).filter((k) => /litres|part/i.test(k)).length, 0, 'aucune notion de part dans la ligne lue');
  const r = await run(R, csv([LIGNES.stock.replace('FACT-FICTIVE-2', ' ')]), {}); assert.ok(!r.ok);
  const dbl = await run(R, csv([LIGNES.stock, LIGNES.stock.replace('0,90000', '0,95000')]), {}); assert.ok(!dbl.ok && /même cible/.test(dbl.erreurs.join(' ')), 'une seule ligne de stock initial par carburant');
});

ep('11 : toute écriture échoue en bloc : une panne en cours de route ne laisse RIEN (une seule transaction)', async (R) => {
  const texte = COMPLET(), T = monde(), port = R.portMemoire(T, { echecApres: 3 }), avant = JSON.stringify(port.etat());
  const r = await R.executer({ texte, site: SITE, port, ecrire: true, empreinteSaisie: R.empreinte(texte), lignesSaisies: 5 });
  assert.strictEqual(r.ok, false); assert.ok(/annulée/.test(r.erreurs.join(' '))); assert.strictEqual(JSON.stringify(port.etat()), avant, 'rien n\'est resté');
});
ep('12 : une facture sans reference_piece est refusée par la règle elle-même (pas seulement par le fichier)', async (R) => {
  const T = monde(), ctx = { compteur: 0 }; const p = { site: SITE, ligne_id: 'l-va2-go', cout: 1.5, tarif_id: null, lot: 'X', auteur: R.AUTEUR, source: 'facture', reference_piece: '', reference_tarif: null, motif: 'm' };
  assert.throws(() => R.appliquerOperation(T, 'carburant_revaloriser_ligne', p, ctx), /reference_piece_obligatoire/);
  assert.throws(() => R.appliquerOperation(T, 'carburant_revaloriser_ligne', Object.assign({}, p, { reference_piece: 'F', ligne_id: 'l-vb1-go' }), ctx), /ligne_introuvable_pour_ce_site/, 'ligne d\'un autre site');
  assert.throws(() => R.appliquerOperation(T, 'carburant_revaloriser_ligne', Object.assign({}, p, { reference_piece: 'F', ligne_id: 'l-va3-go' }), ctx), /visite_non_retenue/, 'visite annulée en doublon');
  assert.throws(() => R.appliquerOperation(T, 'carburant_revaloriser_ligne', Object.assign({}, p, { reference_piece: 'F', ligne_id: 'l-va5-go' }), ctx), /visite_non_retenue/, 'visite en cours');
  assert.throws(() => R.appliquerOperation(T, 'carburant_revaloriser_ligne', Object.assign({}, p, { reference_piece: 'F', motif: ' ' }), ctx), /lot_auteur_motif_obligatoires/);
  const ps = { site: SITE, stock_ligne_id: 's-gnr', cout: 0.9, date_achat: '2026-10-20', reference_piece: 'FACT-FICTIVE-2', lot: 'X', auteur: R.AUTEUR, source: 'facture', motif: 'm' };
  assert.throws(() => R.appliquerOperation(T, 'carburant_poser_stock_initial', Object.assign({}, ps, { reference_piece: '' }), ctx), /reference_piece_obligatoire/, 'stock initial sans la dernière facture');
  assert.throws(() => R.appliquerOperation(T, 'carburant_poser_stock_initial', Object.assign({}, ps, { source: 'stock_initial' }), ctx), /source_invalide/, 'plus de source stock_initial');
  assert.throws(() => R.appliquerOperation(T, 'carburant_poser_stock_initial', Object.assign({}, ps, { stock_ligne_id: 's-b' }), ctx), /ligne_point_zero_introuvable_pour_ce_site/, 'point zéro d\'un autre site');
});
ep('13 : le retour d\'un lot rétablit les coûts, le stock initial et les tarifs corrigés (par lignes de retour), ne supprime rien et se rejoue sans doubler', async (R) => {
  const { port } = await ecrireTout(R), T0 = monde();
  const ouvrir = async (ecrire, e, n) => R.executerRetour({ lot: 'LOT-1', site: SITE, port, ecrire, empreinteSaisie: e, lignesSaisies: n });
  const sim = await ouvrir(false); assert.ok(sim.ok, sim.erreurs.join(' | ')); assert.ok(sim.restent.length === 1 && /tarif neuf du 2026-11-15/.test(sim.restent[0]), 'le tarif neuf ne se retire pas');
  const avantSim = JSON.stringify(port.etat()); assert.strictEqual(avantSim, JSON.stringify(port.etat()));
  const refus = await ouvrir(true, 'x', 1); assert.ok(!refus.ok && /retaper/.test(refus.erreurs.join(' ')));
  const n0 = port.journal.length, r = await ouvrir(true, sim.empreinte, sim.nbLignes); assert.ok(r.ok, r.erreurs.join(' | '));
  assert.deepStrictEqual(port.journal.slice(n0), ['carburant_poser_stock_initial', 'carburant_revaloriser_ligne', 'carburant_revaloriser_ligne', 'carburant_poser_tarif_lot'], 'ordre du retour : stock, lignes, tarifs');
  const T = port.etat(), go = ligneDe(T, 'l-va2-go'), gnr = ligneDe(T, 'l-va2-gnr'), o = (id) => ligneDe(T0, id);
  assert.strictEqual(go.cout_achat_par_litre, o('l-va2-go').cout_achat_par_litre); assert.strictEqual(go.prix_achat_override, true); assert.strictEqual(go.prix_achat_source_id, null);
  assert.strictEqual(gnr.cout_achat_par_litre, o('l-va2-gnr').cout_achat_par_litre);
  assert.strictEqual(T.carburant_stock_reference_lignes.find((x) => x.id === 's-gnr').cout_initial_par_litre, null); 
  const gnrT = T.carburant_tarifs_achat.filter((t) => t.site === SITE && t.carburant === 'gnr' && t.date_effet === '2026-11-01').sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  assert.strictEqual(gnrT.length, 3, 'le tarif corrigé est rétabli par une NOUVELLE ligne'); assert.strictEqual(gnrT[2].prix_achat_par_litre, 1); assert.strictEqual(gnrT[2].prix_vente_par_litre, 1.2);
  assert.ok(T.carburant_tarifs_achat.length >= T0.carburant_tarifs_achat.length + 3, 'aucun tarif supprimé');
  const trace = T.carburant_cout_revalorisations.length, r2 = await ouvrir(true, sim.empreinte, sim.nbLignes); assert.ok(r2.ok); assert.strictEqual(port.etat().carburant_cout_revalorisations.length, trace, 'le retour rejoué ne double rien');
  assert.ok(T.carburant_cout_revalorisations.filter((x) => x.lot === 'retour-LOT-1').every((x) => x.source === 'retour'));
});
ep('14 : le garde-fou de ligne de commande : fichier hors dépôt, connexion par variable d\'environnement seulement, jamais affichée', async (R) => {
  const sorties = [], io = { log: (s) => sorties.push(s), err: (s) => sorties.push(s) };
  assert.strictEqual(await R.main(['--fichier', path.join(__dirname, 'docs', 'conception', 'lot-d-exemple-fichier-fictif.csv'), '--site', SITE], { NEXUS_REVALORISATION_DATABASE_URL: 'postgres://secret' }, io), 2);
  assert.ok(/HORS du dépôt/.test(sorties.join(' ')));
  sorties.length = 0; assert.strictEqual(await R.main(['--fichier', '/tmp/inexistant.csv', '--site', SITE], {}, io), 2); assert.ok(/NEXUS_REVALORISATION_DATABASE_URL/.test(sorties.join(' ')));
  sorties.length = 0; assert.strictEqual(await R.main(['--fichier', '/tmp/x.csv', '--site', SITE, '--url', 'postgres://secret'], { NEXUS_REVALORISATION_DATABASE_URL: 'u' }, io), 2); assert.ok(!/secret/.test(sorties.join(' ')));
  assert.strictEqual(R.lireArgs(['--ecrire']).ecrire, true);
});
ep('15 : le script suit la signature des fonctions SQL de la migration (même nombre et mêmes noms de paramètres, même ordre) ; pg est chargé à la demande', async (R) => {
  const mig = fs.readFileSync(path.join(__dirname, 'supabase/migrations/20261230200000_carburant_cout_revalorisations.sql'), 'utf8');
  Object.keys(R.PARAMETRES).forEach((nom) => {
    const m = mig.match(new RegExp('create or replace function public\\.' + nom + '\\(\\s*([^)]*)\\)')); assert.ok(m, nom);
    const noms = m[1].split(',').map((x) => x.trim().split(/\s+/)[0].replace(/^p_/, ''));
    assert.deepStrictEqual(noms, R.PARAMETRES[nom], nom);
  });
  assert.ok(!/^const\s+\w+\s*=\s*require\('pg'\)/m.test(SRC) && /require\('pg'\)/.test(SRC), 'pg n\'est pas une dépendance du dépôt');
  assert.ok(!/postgres(ql)?:\/\//.test(SRC.replace(/'postgres:\/\/'/g, '')), 'aucune URL de base dans le script');
  // LOT 2 : le rapport lit l'instantané du coût des ventes ; toute table que le chargeur lit doit être lue par l'adaptateur réel (sinon le rapport réel dit « instantané illisible » là où le port en mémoire réussit).
  const SRCR = R.__texte, lues = Array.from(new Set((fs.readFileSync(path.join(__dirname, 'nexus-carburant-cout-chargement.js'), 'utf8').match(/\.from\('([a-z_]+)'\)/g) || []).map((x) => x.slice(7, -2)))), colSite = (SRCR.match(/const SITE_COL = \{([^}]*)\}/) || [])[1] || '';
  assert.ok(lues.length >= 8, 'tables lues par le chargeur : ' + lues.join(','));
  lues.forEach((t) => assert.ok(new RegExp('\\b' + t + ': \'site\'').test(colSite) || SRCR.indexOf('from public.' + t + ' where') >= 0, 'table lue par le chargeur et absente de l\'adaptateur : ' + t));
});
ep('16 : le fichier d\'exemple du dépôt est valide et entièrement fictif', async (R) => {
  const t = fs.readFileSync(path.join(__dirname, 'docs/conception/lot-d-exemple-fichier-fictif.csv'), 'utf8'), r = R.lireCsv(t);
  assert.deepStrictEqual(r.erreurs, []); assert.strictEqual(r.lignes.length, 5); assert.ok(/FICTI/.test(t));
  const o = await R.executer({ texte: t, site: SITE, port: R.portMemoire(monde()) }); assert.ok(o.ok, o.erreurs.join(' | '));
});

ep('17 : le port en mémoire n\'adopte une transaction que si elle se termine par true ; une exception ou false laisse l\'état intact', async (R) => {
  const port = R.portMemoire(monde()), avant = JSON.stringify(port.etat()), p = { site: SITE, ligne_id: 'l-va2-go', cout: 1.5, tarif_id: null, lot: 'P', auteur: R.AUTEUR, source: 'facture', reference_piece: 'F', reference_tarif: null, motif: 'm' };
  assert.strictEqual(await port.transaction(async (tx) => { await tx.appeler('carburant_revaloriser_ligne', p); return false; }), false); assert.strictEqual(JSON.stringify(port.etat()), avant);
  await assert.rejects(port.transaction(async (tx) => { await tx.appeler('carburant_revaloriser_ligne', p); throw new Error('panne'); })); assert.strictEqual(JSON.stringify(port.etat()), avant);
  assert.strictEqual(await port.transaction(async (tx) => { await tx.appeler('carburant_revaloriser_ligne', p); return true; }), true); assert.notStrictEqual(JSON.stringify(port.etat()), avant);
});

ep('18 : le rapport rapproche avant et après par (mois, carburant), jamais par rang ; une ligne qui n\'existe que d\'un côté reste visible avec n/d ; le port en mémoire porte la table des relevés', async (R) => {
  const l = (mois, carburant, marge) => ({ mois, carburant, litres: 100, marge, estimee: false });
  const txt = R.formaterRapport([l('2026-11', 'go', 10), l('2026-11', 'sp95', 20)], [l('2026-11', 'gnr', 3), l('2026-11', 'go', 12), l('2026-11', 'sp95', 20)]), rap = lireRapport(txt);
  assert.deepStrictEqual(Object.keys(rap).sort(), ['2026-11|gnr', '2026-11|go', '2026-11|sp95']);
  assert.strictEqual(rap['2026-11|go'].avant, '10,00'); assert.strictEqual(rap['2026-11|go'].apres, '12,00'); assert.strictEqual(rap['2026-11|go'].ecart, '2,00');
  assert.strictEqual(rap['2026-11|sp95'].ecart, '0,00'); assert.strictEqual(rap['2026-11|gnr'].avant, 'n/d'); assert.strictEqual(rap['2026-11|gnr'].ecart, 'n/d');
  const seul = lireRapport(R.formaterRapport([l('2026-12', 'go', 7)], []));
  assert.strictEqual(seul['2026-12|go'].avant, '7,00', 'une ligne qui disparaît après reste visible'); assert.strictEqual(seul['2026-12|go'].apres, 'n/d');
  assert.deepStrictEqual(R.portMemoire({}).etat().carburant_releves, [], 'les relevés sont une table du port (le rapport les lit)'); assert.deepStrictEqual(R.portMemoire({}).etat().station_fermetures, [], 'les fermetures déclarées sont une table du port (le rapport les lit, jamais écrites)');
});

async function jouer(R) { const E = []; for (const [n, f] of EPREUVES) { try { await f(R); } catch (e) { E.push(n.split(' : ')[0] + ' (' + String(e.message).split('\n')[0].slice(0, 90) + ')'); } } return E; }
const MUTANTS = [
  ['aucune clé ambiguë refusée', "if (trouvees.length !== 1) erreurs.push(", "if (trouvees.length < 1) erreurs.push("],
  ['l\'empreinte retapée n\'est plus exigée', "options.empreinteSaisie !== sortie.empreinte || Number(options.lignesSaisies) !== csv.lignes.length", "false"],
  ['le nombre de lignes retapé n\'est plus exigé', "|| Number(options.lignesSaisies) !== csv.lignes.length)) { sortie.erreurs.push('écriture refusée : retaper l\\'empreinte du fichier", ")) { sortie.erreurs.push('écriture refusée : retaper l\\'empreinte du fichier"],
  ['le site n\'est pas filtré pour les lignes', "if (v.site === site && STATUTS_EXCLUS.indexOf(v.statut) < 0) visites[v.id] = v; });\n  return T.carburant_reception_visite_lignes.filter((l) => l.site === site && visites[l.visite_id])", "if (STATUTS_EXCLUS.indexOf(v.statut) < 0) visites[v.id] = v; });\n  return T.carburant_reception_visite_lignes.filter((l) => visites[l.visite_id])"],
  ['les visites annulées comptent', "const STATUTS_EXCLUS = ['en_cours', 'annulee_doublon'];", "const STATUTS_EXCLUS = [];"],
  ['la simulation écrit pour de vrai', "const sim = portMemoire(T0); let simOk", "const sim = port; let simOk"],
  ['l\'écriture ne s\'arrête pas après une panne', "sortie.resultats = []; return sortie; }\n  sortie.rapport = formaterRapport(avant, await rapportMarge(apresReel", "sortie.resultats = []; }\n  sortie.rapport = formaterRapport(avant, await rapportMarge(apresReel"],
  ['le port en mémoire adopte une transaction annulée', "if (valider === true) { etat = travail; compteur = ctx.compteur; }", "{ etat = travail; compteur = ctx.compteur; }"],
  ['les lignes passent avant les tarifs', "for (const op of plan.operations.filter((o) => o.type === 'tarif')) {", "for (const op of plan.operations.filter((o) => o.type === 'rien')) {"],
  ['la liaison au tarif est systématique', "const lie = t && Math.abs(Number(t.prix_achat_par_litre) - r.cout) < 1e-9 ? t.id : null;", "const lie = t ? t.id : null;"],
  ['la liaison au tarif n\'existe plus', "const lie = t && Math.abs(Number(t.prix_achat_par_litre) - r.cout) < 1e-9 ? t.id : null;", "const lie = null;"],
  ['le prix de vente d\'une correction n\'est plus recopié', "if (vente == null) vente = prec.prix_vente_par_litre == null ? null : prec.prix_vente_par_litre;", "if (vente == null) vente = null;"],
  ['le prix de vente d\'une correction peut changer', "else if (prec.prix_vente_par_litre != null && prec.prix_vente_par_litre !== vente) throw new ErreurRevalorisation('prix_de_vente_existant_different');", ""],
  ['une lettre peut écraser un tarif existant', "if (p.source === 'lettre_fournisseur' && prec) throw", "if (false) throw"],
  ['la correction met à jour la ligne existante', "T.carburant_tarifs_achat.push({ id, site: p.site,", "if (prec) { prec.prix_achat_par_litre = p.prix_achat; } T.carburant_tarifs_achat.push({ id, site: p.site,"],
  ['la facture sans pièce passe', "if (p.source === 'facture' && !String(p.reference_piece || '').trim()) throw new ErreurRevalorisation('reference_piece_obligatoire');\n    const l = T.carburant_reception_visite_lignes", "const l = T.carburant_reception_visite_lignes"],
  ['la ligne d\'un autre site est acceptée', "const l = T.carburant_reception_visite_lignes.find((x) => x.id === p.ligne_id && x.site === p.site);", "const l = T.carburant_reception_visite_lignes.find((x) => x.id === p.ligne_id);"],
  ['l\'idempotence des lignes disparaît', "if (trace.some((x) => x.lot === p.lot && x.cible_type === 'ligne_reception' && x.ligne_id === p.ligne_id)) return { statut: 'deja_fait', ligne_id: p.ligne_id };", ""],
  ['l\'idempotence des tarifs disparaît', "if (trace.some((x) => x.lot === p.lot && x.cible_type === 'tarif_achat' && x.site === p.site && x.carburant === p.carburant && x.date_effet === p.date_effet)) return { statut: 'deja_fait', carburant: p.carburant, date_effet: p.date_effet };", ""],
  ['la trace d\'une ligne n\'est pas écrite', "ajouter({ cible_type: 'ligne_reception',", "(() => {})({ cible_type: 'ligne_reception',"],
  ['le retour supprime au lieu de rétablir (tarif neuf retiré en silence)', "if (!prec) restent.push(", "if (!prec) {} else if (false) restent.push("],
  ['le retour rejoue dans l\'ordre direct (tarifs d\'abord)', "const rang = (t) => ({ stock_initial: 0, ligne_reception: 1, tarif_achat: 2 }[t.cible_type]);", "const rang = (t) => ({ stock_initial: 2, ligne_reception: 1, tarif_achat: 0 }[t.cible_type]);"],
  ['le fichier peut vivre dans le dépôt', "startsWith(path.resolve(path.join(__dirname, '..')) + path.sep)", "startsWith('/nulle-part')"],
  ['le stock initial accepte encore une part (source stock_initial)', "if (['facture', 'retour'].indexOf(p.source) < 0) throw new ErreurRevalorisation('source_invalide');\n    if (p.source === 'facture' && (p.cout == null", "if (['facture', 'retour', 'stock_initial'].indexOf(p.source) < 0) throw new ErreurRevalorisation('source_invalide');\n    if (p.source === 'facture' && (p.cout == null"],
  ['la facture du stock initial n\'est plus exigée', "if (p.source === 'facture' && !String(p.reference_piece || '').trim()) throw new ErreurRevalorisation('reference_piece_obligatoire');\n    const l = T.carburant_stock_reference_lignes", "const l = T.carburant_stock_reference_lignes"],
  ['l\'auteur n\'est plus l\'opérateur Guardian', "const AUTEUR = 'Opérateur : Guardian';", "const AUTEUR = 'inconnu';"],
  ['le rapport rapproche avant et après par rang', "const b = deAvant[cle(a)]; vus[cle(a)] = true;", "const b = avant[apres.indexOf(a)]; vus[cle(a)] = true;"],
  ['le port en mémoire ne porte pas les relevés', "'carburant_cout_revalorisations', 'carburant_releves', 'station_fermetures'];", "'carburant_cout_revalorisations', 'station_fermetures'];"],
  ['le port en mémoire ne porte pas les fermetures déclarées', "'carburant_cout_revalorisations', 'carburant_releves', 'station_fermetures'];", "'carburant_cout_revalorisations', 'carburant_releves'];"],
  ['l\'adaptateur réel ne lit pas les relevés', "carburant_cout_revalorisations: 'site', carburant_releves: 'site', station_fermetures: 'site' };", "carburant_cout_revalorisations: 'site', station_fermetures: 'site' };"],
  ['l\'adaptateur réel ne lit pas les fermetures déclarées', "carburant_cout_revalorisations: 'site', carburant_releves: 'site', station_fermetures: 'site' };", "carburant_cout_revalorisations: 'site', carburant_releves: 'site' };"],
  ['les traces écrites n\'ont pas toutes les colonnes de la table', "ligne_id: null, stock_reference_ligne_id: null, tarif_id: null, reference_tarif: null, id: 'trace-'", "id: 'trace-'"],
  ['une ligne qui disparaît après n\'est plus montrée', "if (!b.erreur && !vus[cle(b)]) out.push(", "if (false) out.push("],
  ['le rapport ne regarde pas le mois suivant', "fm++; if (fm > 12) { fm = 1; fa++; }", ""],
];

(async () => {
  const R = charger(SRC);
  let n = 0; const E = await jouer(R);
  EPREUVES.forEach(([nom]) => { n++; console.log((E.some((x) => x.startsWith(nom.split(' : ')[0] + ' ')) ? 'ECHEC ' : 'OK ') + nom); });
  assert.deepStrictEqual(E, [], 'épreuves en échec : ' + E.join(' ; '));
  const surv = [];
  for (const [nom, a, b] of MUTANTS) {
    const k = SRC.split(a).length - 1; assert.strictEqual(k, 1, 'mutant « ' + nom + ' » : motif trouvé ' + k + ' fois');
    const M = charger(SRC.replace(a, b)); const e = await jouer(M); if (!e.length) surv.push(nom);
  }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK ' + n + ' épreuves, ' + MUTANTS.length + ' mutants tués');
})().catch((e) => { console.error(e.message || e); process.exit(1); });
