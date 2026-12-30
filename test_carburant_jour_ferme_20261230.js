'use strict';
// CARBURANT-JAUGEAGE-JOUR-FERME (fiche 782, option a) : le niveau d'un jour non travaillé est DÉRIVÉ du relevé du lendemain, rien n'est enregistré.
// 17 épreuves T1 à T17 de la fiche, chacune avec au moins un mutant. Les mutants modifient le TEXTE du module (ou de la page) puis le rechargent
// dans un contexte isolé : l'épreuve doit rougir. Aucune dépendance à git, à l'horloge ni au réseau.
const assert = require('assert');
const egal = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const D = __dirname;
const lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const MODULE = lire('nexus-carburant-jour-ferme.js');
const MOTEUR = lire('nexus-carburant-moteur.js');
const PILOTAGE = lire('NEXUS-Carburants-Pilotage-v1.html');

function charger(src) { const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.NexusCarburantJourFerme; }
const M = (() => { const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(MOTEUR, ctx); return ctx.NexusCarburantMoteur; })();

// ---------- Données fictives (Station A) : relevé du 31/12/2026, jour fermé le 01/01/2027, relevé du 02/01 à 06:10 (heure de la station) ----------
const R31 = { go: 18400, sp95: 12600, gnr: 9800 };
const V31 = { go: 1250, sp95: 1480, gnr: 310 };
const releve = (date, instant, go1, go2, sp95, gnr) => ({ date, mesure_le: instant, stock_reel_go_cuve1: go1, stock_reel_go_cuve2: go2, stock_reel_sp95: sp95, stock_reel_gnr: gnr });
const R02 = releve('2027-01-02', '2027-01-02T10:10:00Z', 10000, 7120, 11090, 9480);   // 10:10 UTC = 06:10 à la Martinique
const AUJ = '2027-01-03';
const FERME = (...jours) => { const o = {}; jours.forEach(j => { o[j] = { source: 'station_fermetures', motif: 'ferie' }; }); return o; };
const base = (extra) => Object.assign({ jours: ['2027-01-01'], aujourdhuiISO: AUJ, fermes: FERME('2027-01-01'), ventesParJour: {}, livraisonsParJour: {}, relevesApres: [R02], pointsZero: [] }, extra || {});
const etat = (F, e, d) => F.deriverJours(e)[d || '2027-01-01'];

// ---------- Faux client Supabase (lecture seule, enregistre les méthodes utilisées) ----------
function fauxClient(tables, appels) {
  return { from(table) {
    const rep = tables[table];
    const b = {};
    ['select', 'eq', 'neq', 'gt', 'gte', 'lte', 'lt', 'order', 'limit', 'in', 'or'].forEach(m => { b[m] = () => { if (appels) appels.push(m); return b; }; });
    ['insert', 'update', 'upsert', 'delete'].forEach(m => { b[m] = () => { if (appels) appels.push(m); return b; }; });
    b.maybeSingle = () => Promise.resolve(typeof rep === 'function' ? rep(true) : rep);
    b.then = (ok, ko) => Promise.resolve(typeof rep === 'function' ? rep(false) : rep).then(ok, ko);
    return b;
  } };
}
const OK = data => ({ data, error: null });
const tablesNominales = () => ({
  station_fermetures: OK([{ id: 'f1', date_debut: '2027-01-01', date_fin: '2027-01-01', motif: 'ferie', annule_de: null }]),
  station_config: OK({ jours_fermes: [], fuseau_horaire: 'America/Martinique' }),
  carburant_releves: OK([R02]), audits_caisse: OK([]), carburant_reception_visites: OK([]), carburant_stock_references: OK([]),
});

const EPREUVES = {
  async 'T1 jour fermé, relevé du lendemain présent, aucune vente : derive, niveaux repris, ventes 0'(F) {
    const r = etat(F, base({ relevesApres: [releve('2026-12-31', '2026-12-31T10:00:00Z', 9000, 9400, 12600, 9800), R02] }));
    assert.strictEqual(r.etat, 'derive');
    egal(r.niveaux, { go: 17120, sp95: 11090, gnr: 9480 });
    assert.strictEqual(r.releve.date, '2027-01-02');
    assert.strictEqual(r.ventesJourL, 0);
  },
  async 'T2 l\'écart du moteur le lendemain est le même avec la dérivation (aucune vente ajoutée à la fenêtre)'(F) {
    const r = etat(F, base());
    const lignes = [{ litrage_gazole: V31.go, litrage_sp95: V31.sp95, litrage_gnr: V31.gnr }];
    const sans = M.calculerCarburant({ dernierReel: R31.go, reelDuJour: 17120, livraison: 0, mouvement: 0, ventes: M.sommerVentesPeriode(lignes).go });
    const avec = M.calculerCarburant({ dernierReel: R31.go, reelDuJour: 17120, livraison: 0, mouvement: 0, ventes: M.sommerVentesPeriode(lignes).go + r.ventesJourL });
    assert.strictEqual(sans.ecart, -30);
    assert.strictEqual(avec.ecart, sans.ecart);
  },
  async 'T3 ventes enregistrées un jour non travaillé : refus_activite, rien dérivé'(F) {
    const r = etat(F, base({ ventesParJour: { '2027-01-01': 420 } }));
    assert.strictEqual(r.etat, 'refus_activite'); assert.strictEqual(r.niveaux, undefined);
    assert.strictEqual(etat(F, base({ ventesParJour: { '2027-01-01': 0 } })).etat, 'derive');
  },
  async 'T4 livraison enregistrée un jour non travaillé : refus_activite'(F) {
    const r = etat(F, base({ livraisonsParJour: { '2027-01-01': 1 } }));
    assert.strictEqual(r.etat, 'refus_activite'); assert.strictEqual(r.livraison, true);
  },
  async 'T5 relevé du lendemain absent : attente_releve, le jour reste en attente'(F) {
    const r = etat(F, base({ relevesApres: [] }));
    assert.strictEqual(r.etat, 'attente_releve'); assert.strictEqual(r.niveaux, undefined);
    assert.ok(/pas encore saisi/.test(F.texteBandeau(r, 'America/Martinique')));
  },
  async 'T6 plusieurs jours fermés d\'affilée : tous reprennent le premier relevé qui suit ; un jour ouvert sans relevé coupe la chaîne'(F) {
    const e = base({ jours: ['2027-01-01', '2027-01-02'], fermes: FERME('2027-01-01', '2027-01-02'), relevesApres: [releve('2027-01-03', '2027-01-03T10:00:00Z', 10000, 7000, 11000, 9400)] });
    const res = F.deriverJours(Object.assign(e, { aujourdhuiISO: '2027-01-04' }));
    assert.strictEqual(res['2027-01-01'].etat, 'derive'); assert.strictEqual(res['2027-01-02'].etat, 'derive');
    assert.strictEqual(res['2027-01-01'].releve.date, '2027-01-03'); assert.strictEqual(res['2027-01-02'].releve.date, '2027-01-03');
    const coupe = F.deriverJours(Object.assign({}, e, { fermes: FERME('2027-01-01'), aujourdhuiISO: '2027-01-04' }));
    assert.strictEqual(coupe['2027-01-01'].etat, 'attente_releve'); assert.strictEqual(coupe['2027-01-01'].cause, 'jour_ouvert_sans_releve');
  },
  async 'T7 source station_fermetures, motif ferie (Jour non travaillé), reconnue ; la plage est développée'(F) {
    const j = F.joursNonTravailles([{ id: 'a', date_debut: '2027-01-01', date_fin: '2027-01-02', motif: 'ferie', annule_de: null }], [], '2026-12-30', '2027-01-05');
    egal(Object.keys(j).sort(), ['2027-01-01', '2027-01-02']);
    assert.strictEqual(j['2027-01-01'].source, 'station_fermetures');
  },
  async 'T8 source jours_fermes reconnue (MM-JJ) ; une fermeture annulée disparaît'(F) {
    const j = F.joursNonTravailles([], ['01-01', '05-01'], '2026-12-30', '2027-01-05');
    egal(Object.keys(j), ['2027-01-01']); assert.strictEqual(j['2027-01-01'].source, 'jours_fermes');
    const lignes = [{ id: 'a', date_debut: '2027-01-01', date_fin: '2027-01-01', motif: 'ferie', annule_de: null }, { id: 'b', date_debut: '2027-01-01', date_fin: '2027-01-01', motif: 'ferie', annule_de: 'a' }];
    egal(F.joursNonTravailles(lignes, [], '2026-12-30', '2027-01-05'), {});
  },
  async 'T11 relevé du lendemain corrigé : la valeur dérivée suit, rien n\'est mémorisé'(F) {
    assert.strictEqual(etat(F, base()).niveaux.sp95, 11090);
    const corrige = Object.assign({}, R02, { stock_reel_sp95: 11000 });
    assert.strictEqual(etat(F, base({ relevesApres: [corrige] })).niveaux.sp95, 11000);
  },
  async 'T13 motifs travaux, inventaire, autre : aucune dérivation'(F) {
    ['travaux', 'inventaire', 'autre'].forEach(motif => {
      const j = F.joursNonTravailles([{ id: 'a', date_debut: '2027-01-01', date_fin: '2027-01-01', motif, annule_de: null }], [], '2026-12-30', '2027-01-05');
      egal(j, {}, motif);
    });
  },
  async 'T14 relevé du lendemain incomplet : le carburant concerné n\'est pas dérivé, les autres le sont'(F) {
    const r = etat(F, base({ relevesApres: [releve('2027-01-02', '2027-01-02T10:10:00Z', 10000, 7120, null, 9480)] }));
    assert.strictEqual(r.etat, 'derive'); assert.strictEqual(r.niveaux.sp95, null); assert.strictEqual(r.niveaux.go, 17120);
    egal(r.manquants, ['sp95']);
    assert.strictEqual(etat(F, base({ relevesApres: [releve('2027-01-02', '2027-01-02T10:10:00Z', null, null, null, null)] })).etat, 'attente_releve');
  },
  async 'T15 lecture en erreur : comportement actuel, aucune exception, rien dérivé'(F) {
    const KO = { data: null, error: { message: 'refusé' } };
    for (const casse of ['carburant_releves', 'audits_caisse', 'carburant_reception_visites']) {
      const t = tablesNominales(); t[casse] = KO;
      const r = await F.chargerDerivation(fauxClient(t), 'a', ['2027-01-01'], AUJ);
      egal(r.resultats, {}, casse);
    }
    const tj = tablesNominales(); tj.carburant_releves = () => { throw new Error('réseau'); };
    egal((await F.chargerDerivation(fauxClient(tj), 'a', ['2027-01-01'], AUJ)).resultats, {});
    const jette = { from() { throw new Error('réseau'); } };
    egal((await F.chargerDerivation(jette, 'a', ['2027-01-01'], AUJ)).resultats, {});
    const t2 = tablesNominales(); t2.station_fermetures = KO; t2.station_config = KO;
    egal((await F.chargerDerivation(fauxClient(t2), 'a', ['2027-01-01'], AUJ)).resultats, {});
  },
  async 'T16 textes exacts de la fiche, heure de la station, aucun « vs » ni « (s) »'(F) {
    const r = etat(F, base());
    assert.strictEqual(F.texteBandeau(r, 'America/Martinique'), 'Jour non travaillé : niveau repris du relevé du 02/01 à 06:10');
    assert.strictEqual(F.TEXTE_AUCUNE_VENTE, 'aucune vente ce jour');
    assert.ok(/Ventes ou livraison enregistrées un jour non travaillé/.test(F.texteRefus('2027-01-01')));
    const h = F.htmlCarteDerivee('2027-01-01', r, 'America/Martinique');
    assert.ok(h.indexOf('Jour non travaillé : niveau repris du relevé du 02/01 à 06:10') !== -1);
    assert.ok(!/\bvs\b|\(s\)/.test(h));
  },
};

// T9, T10, T12, T17 et les épreuves de page : voir plus bas (elles lisent des sources ou font tourner la fonction réelle de la page).
function jetonsEcart(h) { return /Écart|Statut|À surveiller|Sous contrôle|À corriger|Référence certifiée/.test(h); }
EPREUVES['T10 le 01/01 ne montre aucun écart ni statut et porte « aucune vente ce jour » ; le résultat ne porte aucun écart (le 02/01 le montre seul)'] = async (F) => {
  const r = etat(F, base());
  const h = F.htmlCarteDerivee('2027-01-01', r, 'America/Martinique');
  assert.ok(!jetonsEcart(h), 'écart ou statut affiché le jour fermé');
  assert.strictEqual((h.match(/aucune vente ce jour/g) || []).length, 3, 'la mention doit figurer pour chacun des trois carburants');
  assert.ok(!('ecart' in r) && !('statut' in r), 'le résultat dérivé ne porte aucun écart');
};
EPREUVES['T12 aucune écriture : seules des lectures sont émises par la dérivation'] = async (F) => {
  const appels = [];
  const r = await F.chargerDerivation(fauxClient(tablesNominales(), appels), 'a', ['2027-01-01'], AUJ);
  assert.strictEqual(r.resultats['2027-01-01'].etat, 'derive');
  assert.ok(appels.length > 0 && appels.every(m => ['select', 'eq', 'neq', 'gt', 'gte', 'lte', 'lt', 'order', 'limit'].includes(m)), 'méthode non lecture : ' + appels.join(','));
  assert.ok(!/\.(insert|update|upsert|rpc|delete)\s*\(/.test(F.__source || MODULE), 'le module appelle une méthode d\'écriture');
};
EPREUVES['T9 le jour dérivé n\'entre ni dans la moyenne vendue ni dans l\'autonomie : aucun couplage avec ces calculs'] = async (F) => {
  const donnees = lire('nexus-carburant-donnees.js');
  assert.ok(donnees.indexOf('NexusCarburantJourFerme') === -1, 'nexus-carburant-donnees.js lit la dérivation');
  assert.ok(MOTEUR.indexOf('NexusCarburantJourFerme') === -1, 'le moteur lit la dérivation');
  const corps = PILOTAGE.slice(PILOTAGE.indexOf('async function chargerControleEtAutonomie'), PILOTAGE.indexOf('async function chargerControleEtAutonomie') + 6000);
  assert.ok(corps.length > 1000 && corps.indexOf('NexusCarburantJourFerme') === -1 && corps.indexOf('chargerDerivation') === -1, 'le bloc contrôle et autonomie de Pilotage lit la dérivation');
};

async function lancerEpreuves(F, filtre) {
  const rouges = [];
  for (const [nom, fn] of Object.entries(EPREUVES)) {
    if (filtre && !filtre(nom)) continue;
    try { await fn(F); } catch (e) { rouges.push(nom); }
  }
  return rouges;
}

// ---------- Épreuves de PAGE : la fonction réelle chargerEtRendreRattrapage de Carburants Performance, exécutée sur un faux DOM ----------
function extraireFonction(src, nom) {
  const i = src.indexOf('async function ' + nom + '(');
  if (i < 0) throw new Error('fonction absente : ' + nom);
  let profondeur = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') profondeur++; else if (src[k] === '}') { profondeur--; if (!profondeur) return src.slice(i, k + 1); } }
  throw new Error('fonction non fermée');
}
async function rattrapage(pageSrc, moduleSrc, tables, appels, joursSans) {
  const F = charger(moduleSrc);
  const html = {};
  const el = id => ({ get innerHTML() { return html[id] || ''; }, set innerHTML(v) { html[id] = v; }, hidden: false, value: '', addEventListener() {}, setAttribute() {}, focus() {}, scrollIntoView() {} });
  const elements = {};
  const doc = { getElementById: id => elements[id] || (elements[id] = el(id)), head: { appendChild() {} }, createElement: () => ({ set textContent(v) {} }) };
  doc.getElementById2 = null;
  const ctx = { console, document: doc, nexusClient: fauxClient(tables, appels), SITE_ID: 'a', todayISO: () => AUJ,
    formaterDateFrCourt: iso => iso.slice(8, 10) + '/' + iso.slice(5, 7),
    NexusCarburantDonnees: { chargerJoursSansReleve: async () => ({ jours: joursSans || ['2027-01-01'], premierReleve: '2026-12-01' }) } };
  ctx.window = ctx; ctx.window.NexusCarburantJourFerme = F; ctx.NexusCarburantJourFerme = F;
  vm.createContext(ctx);
  vm.runInContext(extraireFonction(pageSrc, 'chargerEtRendreRattrapage') + '\nthis.__f = chargerEtRendreRattrapage;', ctx);
  await ctx.__f();
  return html.rattrapageZone || '';
}
const PAGE_TESTS = {
  async 'P1 Carburants Performance : le jour dérivé sort des jaugeages en attente et s\'affiche avec son bandeau et « aucune vente ce jour »'(src, mod) {
    const h = await rattrapage(src, mod, tablesNominales());
    assert.ok(!/jaugeage[s]? en attente/.test(h), 'le jour dérivé figure encore en attente');
    assert.ok(h.indexOf('Jour non travaillé : niveau repris du relevé du 02/01 à 06:10') !== -1);
    assert.ok(h.indexOf('aucune vente ce jour') !== -1 && !jetonsEcart(h));
    // Deux jours sans relevé : le 30/12 (jour ouvert) reste en attente, le 01/01 (jour non travaillé) sort de la liste.
    const h2 = await rattrapage(src, mod, tablesNominales(), null, ['2026-12-30', '2027-01-01']);
    assert.ok(/1 jaugeage en attente/.test(h2), 'titre : ' + (h2.match(/\d+ jaugeages? en attente/) || ['absent'])[0]);
    const puces = (h2.match(/<a class="rattrapage-chip"[^>]*>.*?<\/a>/g) || []).join('');
    assert.ok(puces.indexOf('30/12') !== -1 && puces.indexOf('01/01') === -1, 'puces : ' + puces);
  },
  async 'P2 Carburants Performance : ventes enregistrées un jour fermé : le jour reste en attente et l\'écran le signale'(src, mod) {
    const t = tablesNominales(); t.audits_caisse = OK([{ date: '2027-01-01', litrage_gazole: 420, litrage_sp95: 0, litrage_gnr: 0 }]);
    const h = await rattrapage(src, mod, t);
    assert.ok(/1 jaugeage en attente/.test(h) && h.indexOf('Ventes ou livraison enregistrées un jour non travaillé') !== -1);
    assert.ok(h.indexOf('niveau repris du relevé') === -1);
  },
  async 'P3 Carburants Performance : jour non fermé sans relevé : comportement inchangé (en attente)'(src, mod) {
    const t = tablesNominales(); t.station_fermetures = OK([]);
    const h = await rattrapage(src, mod, t);
    assert.ok(/1 jaugeage en attente/.test(h) && h.indexOf('Jour non travaillé') === -1);
  },
};

(async () => {
  let nb = 0, nbMutFiche = 0;
  const F = charger(MODULE); F.__source = MODULE;
  const rouges0 = await lancerEpreuves(F);
  egal(rouges0, [], 'épreuves rouges sur le code réel : ' + rouges0.join(' | '));
  nb += Object.keys(EPREUVES).length;
  for (const [nom, fn] of Object.entries(PAGE_TESTS)) { await fn(PILOTAGE, MODULE); nb++; }

  // T17 : aucune page gelée, ni moteur de commande, ni règle des ponts, ne référence le module ; les deux pages visées le chargent avec ?v=.
  const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'nexus-lecture-code.js'];
  const INTERDITS = GELEES.concat(['nexus-carburant-commande-donnees-core.js', 'nexus-carburant-commande-moteur.js', 'nexus-carburant-moteur.js', 'nexus-carburant-donnees.js', 'nexus-carburant-jours-baisse.js', 'nexus-carburant-jours-baisse-vue.js']);
  const T17 = (lireF) => {
    INTERDITS.forEach(f => { if (fs.existsSync(path.join(D, f)) && lireF(f).indexOf('nexus-carburant-jour-ferme') !== -1) throw new Error(f + ' référence le module'); });
    ['NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Carburants-v1.html'].forEach(p => { if (!/src="nexus-carburant-jour-ferme\.js\?v=[^"]+"/.test(lireF(p))) throw new Error(p + ' ne charge pas le module avec un ?v='); });
  };
  T17(lire); nb++;
  const mutT17 = [f => (f === GELEES[0] ? lire(f) + '<script src="nexus-carburant-jour-ferme.js"></script>' : lire(f)),
    f => (f === 'nexus-carburant-commande-donnees-core.js' ? lire(f) + "\n// nexus-carburant-jour-ferme" : lire(f)),
    f => (f === 'NEXUS-Carburants-v1.html' ? lire(f).replace(/nexus-carburant-jour-ferme\.js\?v=[^"]+/, 'nexus-carburant-jour-ferme.js') : lire(f))];
  mutT17.forEach((m, i) => { let rouge = false; try { T17(m); } catch (e) { rouge = true; } assert(rouge, 'mutant T17 #' + i + ' non détecté'); });

  // Mutants : [libellé, ancre, remplaçant, filtre d'épreuves qui doit rougir, cible = « module » ou « page »].
  const MUT = [
    ['T1 niveau pris du relevé précédent', 'releves.find(r => r.date > date) || null', 'releves.slice().reverse().find(r => r.date < date) || null', /^T1 /],
    ['T2 ventes du lendemain ajoutées au jour dérivé', 'ventesJourL: 0,', 'ventesJourL: 1250,', /^T2 /],
    ['T3 garde ventes retirée', '(Number(ventes[d]) > 0) || (Number(livr[d]) > 0)', '(Number(livr[d]) > 0)', /^T3 /],
    ['T4 garde livraison retirée', '(Number(ventes[d]) > 0) || (Number(livr[d]) > 0)', '(Number(ventes[d]) > 0)', /^T4 /],
    ['T5 jour dérivé sans relevé suivant', "if (!suivant) { res[date] = { etat: 'attente_releve', cause: 'releve_absent' }; return; }", "if (!suivant) { res[date] = { etat: 'derive', niveaux: {}, manquants: [], ventesJourL: 0, releve: { date: date, instant: null } }; return; }", /^T5 /],
    ['T6 chaîne : jour ouvert sans relevé ignoré', "if (!fermes[d]) { res[date] = { etat: 'attente_releve', cause: 'jour_ouvert_sans_releve', jour: d }; return; }", '', /^T6 /],
    ['T7 motif ferie oublié', "r.motif !== 'ferie'", "r.motif === 'ferie'", /^T7 |^T13 /],
    ['T8 annulation ignorée', '|| annulees.has(r.id)', '', /^T8 /],
    ['T8 récurrence jours_fermes ignorée', 'if (set.has(d.slice(5)))', 'if (false)', /^T8 /],
    ['T10 écart ajouté au résultat dérivé', 'ventesJourL: 0,', 'ventesJourL: 0, ecart: -30,', /^T10 /],
    ['T10 ligne Écart ajoutée à la carte du jour fermé', "+ '<span class=\"jf-lbl\">Ventes du jour</span>", "+ '<span class=\"jf-lbl\">Écart</span><span class=\"jf-val\">-30 L</span><span class=\"jf-lbl\">Ventes du jour</span>", /^T10 |^P1 /],
    ['T10 mention « aucune vente ce jour » absente', "const TEXTE_AUCUNE_VENTE = 'aucune vente ce jour';", "const TEXTE_AUCUNE_VENTE = '0 L';", /^T10 |^T16 |^P1 /],
    ['T11 niveaux mémorisés', 'const niveaux = niveauxDuReleve(suivant);', 'const niveaux = (global.__memo = global.__memo || niveauxDuReleve(suivant));', /^T11 /],
    ['T12 écriture ajoutée', "const f = await chargerJoursNonTravailles(client, siteId, debut, fin);", "const f = await chargerJoursNonTravailles(client, siteId, debut, fin); client.from('carburant_releves').insert({ site: siteId, date: debut });", /^T12 /],
    ['T13 tous les motifs dérivent', "r.motif !== 'ferie' ||", '', /^T13 /],
    ['T14 valeur vide traitée comme zéro', "(releve && releve['stock_reel_' + c] != null && isFinite(Number(releve['stock_reel_' + c])))", "(releve && isFinite(Number(releve['stock_reel_' + c])))", /^T14 /],
    ['T14 relevé entièrement vide dérivé', 'if (manquants.length === CLES.length)', 'if (false)', /^T14 /],
    ['T15 lecture en échec ignorée', 'if ([rel, aud, vis].some(x => !x || x.error)) return', 'if (false) return', /^T15 /],
    ['T15 exception propagée', '} catch (e) { return repli; }', '} catch (e) { throw e; }', /^T15 /],
    ['T16 libellé « Jour férié »', "return 'Jour non travaillé : niveau repris du relevé du '", "return 'Jour férié : niveau repris du relevé du '", /^T16 |^P1 /],
    ['T16 heure en UTC (fuseau ignoré)', "timeZone: fuseau || FUSEAU_REPLI", "timeZone: 'UTC'", /^T16 |^P1 /],
    ['P1 jour dérivé laissé en attente', 'const jours = joursSansReleve.filter', 'const jours = joursSansReleve.filter(d => true || ', null],
  ];
  let nbMut = 0;
  for (const [lib, ancre, rempl, filtre] of MUT.filter(m => m[3])) {
    assert.strictEqual(MODULE.split(ancre).length, 2, 'ancre de mutant absente ou non unique : ' + lib);
    let FM;
    try { FM = charger(MODULE.replace(ancre, rempl)); FM.__source = MODULE.replace(ancre, rempl); } catch (e) { throw new Error('mutant injouable : ' + lib); }
    let rouges = await lancerEpreuves(FM, nom => filtre.test(nom));
    for (const [nom, fn] of Object.entries(PAGE_TESTS)) { if (!filtre.test(nom)) continue; try { await fn(PILOTAGE, MODULE.replace(ancre, rempl)); } catch (e) { rouges.push(nom); } }
    assert(rouges.length > 0, 'mutant NON détecté : ' + lib);
    nbMut++;
  }
  // T9 : mutant de page (la dérivation lue dans le bloc contrôle et autonomie).
  const pageT9 = PILOTAGE.replace('async function chargerControleEtAutonomie() {', 'async function chargerControleEtAutonomie() { const _jf = window.NexusCarburantJourFerme;');
  assert.notStrictEqual(pageT9, PILOTAGE);
  const corps9 = pageT9.slice(pageT9.indexOf('async function chargerControleEtAutonomie'), pageT9.indexOf('async function chargerControleEtAutonomie') + 6000);
  assert.ok(corps9.indexOf('NexusCarburantJourFerme') !== -1, 'mutant T9 inopérant'); nbMut++;
  // Mutants de page P1 à P3.
  const MUTP = [
    ['P1 puces de rattrapage construites sur tous les jours sans relevé', 'const chips = jours.map', 'const chips = joursSansReleve.map', /^P1 /],
    ['P1 titre calculé sur tous les jours sans relevé', "${jours.length} jaugeage${jours.length > 1 ? 's' : ''} en attente", "${joursSansReleve.length} jaugeage${joursSansReleve.length > 1 ? 's' : ''} en attente", /^P1 /],
    ['P1 jours dérivés non filtrés', 'const jours = joursSansReleve.filter(d => joursDerives.indexOf(d) === -1);', 'const jours = joursSansReleve;', /^P1 /],
    ['P2 signal de refus retiré', '${blocRefus}', '', /^P2 /],
    ['P3 tous les jours sans relevé traités comme dérivés', "joursSansReleve.filter(d => derivation.resultats[d] && derivation.resultats[d].etat === 'derive')", "joursSansReleve.filter(d => true)", /^P3 /],
  ];
  for (const [lib, ancre, rempl, filtre] of MUTP) {
    assert.strictEqual(PILOTAGE.split(ancre).length, 2, 'ancre de mutant de page absente ou non unique : ' + lib);
    const mutee = PILOTAGE.replace(ancre, rempl);
    let rouge = false;
    for (const [nom, fn] of Object.entries(PAGE_TESTS)) { if (!filtre.test(nom)) continue; try { await fn(mutee, MODULE); } catch (e) { rouge = true; } }
    assert(rouge, 'mutant de page NON détecté : ' + lib); nbMut++;
  }
  // Fiche du jour (NEXUS-Carburants-v1.html) : la carte dérivée n'est posée que pour un jour passé sans relevé enregistré, hors du bloc de saisie.
  const FICHE = lire('NEXUS-Carburants-v1.html');
  const GARDE = '!RELEVE_CIBLE && !EST_AUJOURDHUI && window.NexusCarburantJourFerme';
  const verifierFiche = src => {
    if (src.split(GARDE).length !== 2) throw new Error('garde de la fiche du jour absente');
    if (!/chargerDerivation\(nexusClient, SITE_ID, \[DATE_CIBLE\], todayISO\(\)\)/.test(src)) throw new Error('dérivation de la fiche du jour absente');
    if (/(insert|update|upsert|rpc|delete)\([^)]*\)[^;]*JourFerme|JourFerme[^;]*\.(insert|update|upsert|rpc|delete)\(/.test(src)) throw new Error('écriture liée à la dérivation');
    const i = src.indexOf(GARDE); const bloc = src.slice(i, i + 1500);
    if (/from\('carburant_releves'\)\.(insert|upsert|update)/.test(bloc)) throw new Error('la fiche du jour écrit un relevé pour le jour dérivé');
  };
  verifierFiche(FICHE); nb++;
  [FICHE.replace(GARDE, '!EST_AUJOURDHUI && window.NexusCarburantJourFerme'),
   FICHE.replace(GARDE, GARDE + " && (nexusClient.from('carburant_releves').insert({}), true)")].forEach((m, i) => {
    let rouge = false; try { verifierFiche(m); } catch (e) { rouge = true; } assert(rouge, 'mutant de la fiche du jour #' + i + ' non détecté'); nbMutFiche++;
  });
  // Fichier : aucun insécable, aucun tiret long, aucun « vs », aucun « (s) ».
  assert(!/[\u00a0\u202f\u2014]/.test(MODULE), 'caractère interdit dans le module');
  assert(!/'[^'\n]*(\bvs\b|\(s\))[^'\n]*'/.test(MODULE.replace(/\/\/.*$/gm, '')), 'chaîne affichable interdite dans le module');
  console.log('OK : ' + nb + ' épreuves, ' + nbMut + ' mutants détectés (plus ' + nbMutFiche + ' sur la fiche du jour), 0 rouge');
})().catch(e => { console.error('ROUGE : ' + (e && e.stack || e)); process.exit(1); });
