'use strict';
// STATUT-RECEPTIONS-LECTEURS : deux lecteurs de carburant_reception_visites excluent désormais les visites `en_cours` et `annulee_doublon`
// (comme #800 pour la marge) : (a) nexus-carburant-jour-ferme.js (jours de réception), (b) nexus-prix-du-mois.js (« réceptions au prix précédent »).
// Client FICTIF qui applique réellement les filtres (aucune base, aucune donnée de station). Un mutant par garde (règle 12.10).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC_JF = lire('nexus-carburant-jour-ferme.js'), SRC_PDM = lire('nexus-prix-du-mois.js'), SRC_MOTEUR = lire('nexus-carburant-moteur.js');

function charger(src, nom, avecMoteur) {
  const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  if (avecMoteur) vm.runInContext(SRC_MOTEUR, ctx);
  vm.runInContext(src, ctx); return ctx[nom];
}
// Faux client : eq, neq, gt, gte, lt, lte, in, order, limit, maybeSingle, filtres réellement appliqués.
function faux(tables, vus) {
  return { from(nom) {
    const f = [];
    const b = {
      select() { return b; }, order() { return b; }, limit() { return b; },
      eq(c, v) { f.push(['eq', c, v]); return b; }, neq(c, v) { f.push(['neq', c, v]); if (vus) vus.push(nom + ':' + c + '!=' + v); return b; },
      gt(c, v) { f.push(['gt', c, v]); return b; }, gte(c, v) { f.push(['gte', c, v]); return b; }, lt(c, v) { f.push(['lt', c, v]); return b; },
      lte(c, v) { f.push(['lte', c, v]); return b; }, in(c, v) { f.push(['in', c, v]); return b; },
      _l() { return (tables[nom] || []).filter((r) => f.every(([k, c, v]) => k === 'eq' ? r[c] === v : k === 'neq' ? r[c] !== v : k === 'gt' ? r[c] > v : k === 'gte' ? r[c] >= v : k === 'lt' ? r[c] < v : k === 'lte' ? r[c] <= v : v.indexOf(r[c]) >= 0)); },
      maybeSingle() { const l = b._l(); return Promise.resolve({ data: l[0] || null, error: null }); },
      then(ok, ko) { return Promise.resolve({ data: b._l(), error: null }).then(ok, ko); },
    };
    return b;
  } };
}
const SITE = 'station-a-fictive';

// ---- (a) jour-ferme : le 01/01/2027 est un jour non travaillé, relevé du 02/01, aucune vente ----
const releve = { site: SITE, date: '2027-01-02', mesure_le: '2027-01-02T10:10:00Z', created_at: '2027-01-02T10:10:00Z', stock_reel_go_cuve1: 10000, stock_reel_go_cuve2: 7120, stock_reel_sp95: 11090, stock_reel_gnr: 9480 };
const tablesJF = (visites) => ({
  station_fermetures: [{ id: 'f1', site: SITE, date_debut: '2027-01-01', date_fin: '2027-01-01', motif: 'ferie', annule_de: null }],
  station_config: [{ site: SITE, jours_fermes: [], fuseau_horaire: 'America/Martinique' }],
  carburant_releves: [releve], audits_caisse: [], carburant_stock_references: [], carburant_reception_visites: visites,
});
const visiteJF = (id, statut) => ({ id, site: SITE, date_visite: '2027-01-01', statut });
async function etatJF(src, visites) { const F = charger(src, 'NexusCarburantJourFerme'); const r = await F.chargerDerivation(faux(tablesJF(visites)), SITE, ['2027-01-01'], '2027-01-03'); return r.resultats['2027-01-01']; }

// ---- (b) prix-du-mois : trois visites de décembre, chacune avec une ligne au prix d'un autre mois ----
const tarifs = [{ id: 't-nov', site: SITE, carburant: 'go', date_effet: '2026-11-01' }, { id: 't-dec', site: SITE, carburant: 'go', date_effet: '2026-12-01' }];
function tablesPDM(statuts) {
  const visites = [], lignes = [];
  statuts.forEach((st, i) => { const id = 'v' + i; visites.push({ id, site: SITE, date_visite: '2026-12-1' + i, statut: st }); lignes.push({ id: 'l' + i, site: SITE, visite_id: id, prix_achat_source_id: 't-nov', prix_achat_override: false }); });
  return { carburant_tarifs_achat: tarifs, carburant_reception_visites: visites, carburant_reception_visite_lignes: lignes };
}
const compter = (src, statuts, vus) => charger(src, 'NexusPrixDuMois', true).compterReceptionsAuPrixPrecedent(faux(tablesPDM(statuts), vus), SITE, '2026-12');

function epreuves(sJF, sPDM) {
  const L = []; const t = (n, f) => L.push([n, f]);
  t('jour-ferme : une visite terminée un jour non travaillé crée un jour de réception (refus_activite), comme avant', async () => { assert.strictEqual((await etatJF(sJF, [visiteJF('a', 'terminee')])).etat, 'refus_activite'); });
  t('jour-ferme : aucune visite : le jour est dérivé, comme avant', async () => { assert.strictEqual((await etatJF(sJF, [])).etat, 'derive'); });
  t('jour-ferme : une visite annulee_doublon SEULE dans la journée ne crée PAS de jour de réception', async () => { assert.strictEqual((await etatJF(sJF, [visiteJF('a', 'annulee_doublon')])).etat, 'derive'); });
  t('jour-ferme : une visite en_cours SEULE ne crée PAS de jour de réception', async () => { assert.strictEqual((await etatJF(sJF, [visiteJF('a', 'en_cours')])).etat, 'derive'); });
  t('jour-ferme : une visite annulée plus une visite terminée : le jour de réception reste (une seule compte)', async () => { assert.strictEqual((await etatJF(sJF, [visiteJF('a', 'annulee_doublon'), visiteJF('b', 'terminee')])).etat, 'refus_activite'); });
  t('jour-ferme : les deux filtres de statut sont posés sur carburant_reception_visites et sur elle seule', async () => {
    const vus = []; const F = charger(sJF, 'NexusCarburantJourFerme'); await F.chargerDerivation(faux(tablesJF([]), vus), SITE, ['2027-01-01'], '2027-01-03');
    assert.deepStrictEqual(vus.sort(), ['carburant_reception_visites:statut!=annulee_doublon', 'carburant_reception_visites:statut!=en_cours']);
  });
  t('prix-du-mois : trois visites terminées au prix précédent : 3 (résultat inchangé)', async () => { assert.strictEqual(await compter(sPDM, ['terminee', 'terminee', 'terminee']), 3); });
  t('prix-du-mois : une visite annulee_doublon n\'entre PAS dans « réceptions au prix précédent »', async () => { assert.strictEqual(await compter(sPDM, ['terminee', 'annulee_doublon']), 1); });
  t('prix-du-mois : une visite en_cours n\'entre PAS dans « réceptions au prix précédent »', async () => { assert.strictEqual(await compter(sPDM, ['terminee', 'en_cours']), 1); });
  t('prix-du-mois : seules des visites annulées ou en cours : 0', async () => { assert.strictEqual(await compter(sPDM, ['annulee_doublon', 'en_cours']), 0); });
  t('prix-du-mois : les deux filtres de statut sont posés sur carburant_reception_visites et sur elle seule', async () => {
    const vus = []; await compter(sPDM, ['terminee'], vus);
    assert.deepStrictEqual(vus.sort(), ['carburant_reception_visites:statut!=annulee_doublon', 'carburant_reception_visites:statut!=en_cours']);
  });
  t('lecture seule : aucune écriture ajoutée, liste de statuts identique à celle de la marge (#800)', () => {
    const marge = lire('nexus-carburant-marge-donnees.js');
    [sJF, sPDM].forEach((s) => assert.ok(/STATUTS_VISITE_EXCLUS = \['en_cours', 'annulee_doublon'\]/.test(s)));
    assert.ok(/STATUTS_VISITE_EXCLUS = \['en_cours', 'annulee_doublon'\]/.test(marge));
    assert.ok(!/\.(insert|update|upsert|delete|rpc)\s*\(/.test(sJF));
  });
  return L;
}
async function jouer(sJF, sPDM) { const E = []; for (const [n, f] of epreuves(sJF, sPDM)) { try { await f(); } catch (e) { E.push(n + ' : ' + String(e.message).split('\n')[0].slice(0, 160)); } } return E; }

const FILTRE_JF = "STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), client.from('carburant_reception_visites')";
const FILTRE_PDM = "await STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), client.from('carburant_reception_visites')";
const MUTANTS = [
  ['jour-ferme : filtre retiré', 'jf', FILTRE_JF, "((q) => q)(client.from('carburant_reception_visites')"],
  ['jour-ferme : seul en_cours exclu', 'jf', "const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon']", "const STATUTS_VISITE_EXCLUS = ['en_cours']"],
  ['jour-ferme : seul annulee_doublon exclu', 'jf', "const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon']", "const STATUTS_VISITE_EXCLUS = ['annulee_doublon']"],
  ['prix-du-mois : filtre retiré', 'pdm', FILTRE_PDM, "await ((q) => q)(client.from('carburant_reception_visites')"],
  ['prix-du-mois : seul en_cours exclu', 'pdm', "const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon']", "const STATUTS_VISITE_EXCLUS = ['en_cours']"],
  ['prix-du-mois : seul annulee_doublon exclu', 'pdm', "const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon']", "const STATUTS_VISITE_EXCLUS = ['annulee_doublon']"],
];
(async () => {
  const e0 = await jouer(SRC_JF, SRC_PDM); assert.deepStrictEqual(e0, [], e0.join('\n'));
  console.log('OK ' + epreuves(SRC_JF, SRC_PDM).length + ' épreuves de statut des réceptions (jour-ferme, prix-du-mois)');
  const surv = [];
  for (const [nom, qui, a, b] of MUTANTS) {
    const src = qui === 'jf' ? SRC_JF : SRC_PDM; const n = src.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
    const e = qui === 'jf' ? await jouer(src.replace(a, b), SRC_PDM) : await jouer(SRC_JF, src.replace(a, b));
    if (!e.length) surv.push(nom);
  }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK ' + MUTANTS.length + ' mutants tués');
})().catch((e) => { console.error(e); process.exit(1); });
