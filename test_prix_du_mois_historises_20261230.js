'use strict';
// PRIX-DU-MOIS-HISTORISES, lot A (#788, fiche a33cdcae) : écrivain et lecteur du prix du mois, épreuves de la fiche
// (section 7) avec UN MUTANT CHACUNE (12.10). Tout ce qui ÉCRIT est joué sur un client SIMULÉ en mémoire : aucune base
// réelle, aucun réseau, aucune horloge (les instants sont fournis), aucun appel à git. Valeurs fictives (Station A).
// Les mutants modifient le TEXTE du module (ou du moteur) puis le rechargent dans un contexte isolé.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const D = __dirname;
const lire = (f) => fs.readFileSync(path.join(D, f), 'utf8');
const SRC = { module: lire('nexus-prix-du-mois.js'), moteur: lire('nexus-carburant-moteur.js'), auth: lire('nexus-auth.js') };

// La vraie fonction de jour de station, extraite de nexus-auth.js (une seule règle, jamais recopiée ici).
const JOUR = (() => {
  const m = /function nexusJourDansFuseau\(instant, fuseau\)\{[\s\S]*?\n\}\n/.exec(SRC.auth);
  assert.ok(m, 'nexusJourDansFuseau introuvable dans nexus-auth.js');
  return new Function(m[0] + '; return nexusJourDansFuseau;')();
})();

function charger(srcModule, srcMoteur) {
  const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(srcMoteur, ctx); vm.runInContext(srcModule, ctx);
  return ctx.NexusPrixDuMois;
}

// ---------- Client simulé en mémoire : enregistre chaque appel, applique les filtres lus ----------
function fauxClient(init, pannes) {
  const T = { carburant_tarifs_achat: (init.tarifs || []).slice(), carburant_reception_visites: init.visites || [], carburant_reception_visite_lignes: init.lignes || [], station_config: [] };
  const journal = []; let n = 0;
  const p = pannes || {};
  function from(table) {
    const e = { table, op: 'select', filtres: [], ordres: [], limite: null, charge: null, options: null };
    const b = {
      select() { return b; },
      eq(c, v) { e.filtres.push(['eq', c, v]); return b; },
      in(c, v) { e.filtres.push(['in', c, v]); return b; },
      lte(c, v) { e.filtres.push(['lte', c, v]); return b; },
      gte(c, v) { e.filtres.push(['gte', c, v]); return b; },
      lt(c, v) { e.filtres.push(['lt', c, v]); return b; },
      neq(c, v) { e.filtres.push(['neq', c, v]); return b; },
      order(c, o) { e.ordres.push([c, o && o.ascending === false ? -1 : 1]); return b; },
      limit(x) { e.limite = x; return b; },
      insert(x) { e.op = 'insert'; e.charge = x; return b; },
      upsert(x, o) { e.op = 'upsert'; e.charge = x; e.options = o; return b; },
      update(x) { e.op = 'update'; e.charge = x; return b; },
      delete() { e.op = 'delete'; return b; },
      then(ok, ko) { return Promise.resolve(exec()).then(ok, ko); },
    };
    function exec() {
      journal.push({ op: e.op, table, charge: e.charge, options: e.options, filtres: e.filtres.slice() });
      if (e.op === 'select') {
        if (p['select:' + table]) return { data: null, error: { message: 'panne simulée' } };
        let lignes = (T[table] || []).slice();
        e.filtres.forEach(([k, c, v]) => {
          lignes = lignes.filter((l) => k === 'eq' ? l[c] === v : k === 'in' ? v.includes(l[c]) : k === 'lte' ? l[c] <= v : k === 'gte' ? l[c] >= v : k === 'neq' ? l[c] !== v : l[c] < v);
        });
        e.ordres.slice().reverse().forEach(([c, s]) => { lignes.sort((a, z) => (a[c] > z[c] ? 1 : a[c] < z[c] ? -1 : 0) * s); });
        if (e.limite != null) lignes = lignes.slice(0, e.limite);
        return { data: lignes, error: null };
      }
      if (p[e.op + ':' + table]) return { data: null, error: { message: 'panne simulée' } };
      if (e.op === 'insert') {
        const rows = (Array.isArray(e.charge) ? e.charge : [e.charge]).map((r) => Object.assign({ id: 'id-' + (++n), created_at: '2026-12-10T10:00:' + String(n).padStart(2, '0') + 'Z' }, r));
        (T[table] = T[table] || []).push(...rows);
        return { data: rows, error: null };
      }
      if (e.op === 'upsert') { T.station_config = [e.charge]; return { data: [e.charge], error: null }; }
      return { data: null, error: null };
    }
    return b;
  }
  return { from, journal, T, ecritures: () => journal.filter((j) => j.op !== 'select') };
}

const TEXTES = { sp: { vente: '1,712', achat: '1,350' }, go: { vente: '1,505', achat: '1,175' }, gnr: { vente: '1,165', achat: '0,950' } };
const COPIE = (o) => JSON.parse(JSON.stringify(o));
const SITE = 'site-a';
const EMP = '3f1c0d0e-0000-4000-8000-000000000001';
const MARTINIQUE = 'America/Martinique';
const I_10_DEC = new Date('2026-12-10T15:00:00Z');
const ligne = (id, carburant, date_effet, achat, vente, created, extra) => Object.assign({ id, site: SITE, carburant, date_effet, created_at: created || '2026-08-01T10:00:00Z', prix_achat_par_litre: achat, prix_vente_par_litre: vente, source_type: 'saisie_manager' }, extra || {});
const AOUT = [ligne('t-sp-aout', 'sp95', '2026-08-01', 1.30, 1.65), ligne('t-go-aout', 'go', '2026-08-01', 1.18, 1.50), ligne('t-gnr-aout', 'gnr', '2026-08-01', 0.95, 1.16)];

const J = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));
const deep = (a, b, m) => assert.deepStrictEqual(J(a), J(b), m);
function jeu(srcModule, srcMoteur) {
  const P = charger(srcModule, srcMoteur);
  const E = [];
  const t = (nom, f) => E.push([nom, f]);
  const ctx = (c, o) => Object.assign({ client: c, siteId: SITE, employeId: EMP, instant: I_10_DEC, fuseau: MARTINIQUE, jourDansFuseau: JOUR, textes: COPIE(TEXTES), mode: 'complet', confirme: false }, o || {});
  const sur = (j, table, op) => j.filter((x) => x.table === table && x.op === op);

  t('1 : une ligne par carburant, au 1er du mois, dans UN seul insert de l\'historique, avec sp traduit en sp95', async () => {
    const c = fauxClient({ tarifs: AOUT }); const r = await P.enregistrerPrixDuMois(ctx(c));
    assert.strictEqual(r.statut, 'ok'); const ins = sur(c.journal, 'carburant_tarifs_achat', 'insert');
    assert.strictEqual(ins.length, 1, 'un seul insert'); assert.ok(Array.isArray(ins[0].charge) && ins[0].charge.length === 3);
    deep(ins[0].charge.map((l) => l.carburant).sort(), ['gnr', 'go', 'sp95']);
    ins[0].charge.forEach((l) => { assert.strictEqual(l.date_effet, '2026-12-01'); assert.strictEqual(l.date_fin, null); assert.strictEqual(l.site, SITE); });
    const sp = ins[0].charge.find((l) => l.carburant === 'sp95'); deep([sp.prix_vente_par_litre, sp.prix_achat_par_litre], [1.712, 1.35]);
  });
  t('8 : source_type saisie_manager, source_reference prix-du-mois:AAAA-MM', async () => {
    const c = fauxClient({ tarifs: AOUT }); await P.enregistrerPrixDuMois(ctx(c));
    sur(c.journal, 'carburant_tarifs_achat', 'insert')[0].charge.forEach((l) => { assert.strictEqual(l.source_type, 'saisie_manager'); assert.strictEqual(l.source_reference, 'prix-du-mois:2026-12'); });
  });
  t('9 : created_by est l\'identifiant uuid, aucun nom de personne dans les lignes ni dans station_config', async () => {
    const c = fauxClient({ tarifs: AOUT }); await P.enregistrerPrixDuMois(ctx(c, { employeNom: 'Prenom Nom' }));
    const ins = sur(c.journal, 'carburant_tarifs_achat', 'insert')[0].charge;
    ins.forEach((l) => { assert.strictEqual(l.created_by, EMP); deep(Object.keys(l).sort(), ['carburant', 'created_by', 'date_effet', 'date_fin', 'prix_achat_par_litre', 'prix_vente_par_litre', 'site', 'source_reference', 'source_type']); });
    const cfg = sur(c.journal, 'station_config', 'upsert')[0].charge; deep(Object.keys(cfg.prix_carburants).sort(), ['gnr', 'go', 'maj_le', 'mois', 'sp']);
    assert.ok(!/Prenom|Nom/.test(JSON.stringify(c.journal)));
  });
  t('Q3 : station_config.prix_carburants écrite en parallèle, APRÈS l\'historique, même mois et mêmes prix de vente', async () => {
    const c = fauxClient({ tarifs: AOUT }); await P.enregistrerPrixDuMois(ctx(c));
    const w = c.ecritures(); deep(w.map((x) => x.table + ':' + x.op), ['carburant_tarifs_achat:insert', 'station_config:upsert']);
    const u = w[1]; deep(u.options, { onConflict: 'site' }); assert.strictEqual(u.charge.site, SITE);
    deep([u.charge.prix_carburants.mois, u.charge.prix_carburants.sp, u.charge.prix_carburants.go, u.charge.prix_carburants.gnr], ['2026-12', 1.712, 1.505, 1.165]);
  });
  t('Q3 : historique en échec, station_config n\'est pas écrite et le statut le dit', async () => {
    const c = fauxClient({ tarifs: AOUT }, { 'insert:carburant_tarifs_achat': true }); const r = await P.enregistrerPrixDuMois(ctx(c));
    assert.strictEqual(r.statut, 'echec_historique'); assert.strictEqual(sur(c.journal, 'station_config', 'upsert').length, 0); assert.ok(/historique/i.test(r.message));
  });
  t('Q3 : station_config en échec après l\'historique : message explicite, la ressaisie termine sans doublon', async () => {
    const c = fauxClient({ tarifs: AOUT }, { 'upsert:station_config': true }); const r = await P.enregistrerPrixDuMois(ctx(c));
    assert.strictEqual(r.statut, 'echec_config'); assert.ok(/historique/i.test(r.message) && /configuration/i.test(r.message));
    // la panne disparaît : on rejoue sur la mémoire telle que l'historique l'a laissée
    const c3 = fauxClient({ tarifs: c.T.carburant_tarifs_achat }); const r2 = await P.enregistrerPrixDuMois(ctx(c3));
    assert.strictEqual(r2.statut, 'ok'); assert.strictEqual(sur(c3.journal, 'carburant_tarifs_achat', 'insert').length, 0, 'aucune ligne en double'); assert.strictEqual(sur(c3.journal, 'station_config', 'upsert').length, 1);
  });
  t('4, 12 : aucune mise à jour ni suppression ; une correction du mois AJOUTE une ligne et la nouvelle gagne', async () => {
    const c = fauxClient({ tarifs: AOUT }); await P.enregistrerPrixDuMois(ctx(c));
    const corr = COPIE(TEXTES); corr.go.vente = '1,520';
    const r = await P.enregistrerPrixDuMois(ctx(c, { textes: corr, instant: new Date('2026-12-12T15:00:00Z') }));
    assert.strictEqual(r.statut, 'ok');
    assert.strictEqual(c.ecritures().filter((x) => x.table === 'carburant_tarifs_achat' && x.op !== 'insert').length, 0, 'aucun update, delete ni upsert sur l\'historique');
    assert.strictEqual(c.T.carburant_tarifs_achat.filter((l) => l.carburant === 'go' && l.date_effet === '2026-12-01').length, 2, 'deux lignes GO au 1er décembre');
    const a = await P.chargerPrixALaDate(c, SITE, '2026-12-12'); assert.strictEqual(a.go.vente, 1.52);
  });
  t('16 bis : une correction n\'écrit que les carburants modifiés ; le mois reste saisi pour les trois', async () => {
    const c = fauxClient({ tarifs: AOUT }); await P.enregistrerPrixDuMois(ctx(c));
    const corr = COPIE(TEXTES); corr.go.vente = '1,520';
    await P.enregistrerPrixDuMois(ctx(c, { textes: corr })); const ins = sur(c.journal, 'carburant_tarifs_achat', 'insert');
    assert.strictEqual(ins.length, 2); deep(ins[1].charge.map((l) => l.carburant), ['go']);
    const a = await P.chargerPrixALaDate(c, SITE, '2026-12-20'); deep(['sp95', 'go', 'gnr'].map((k) => a[k].duMois), [true, true, true]);
  });
  t('16 bis : la première saisie écrit les trois même si un prix n\'a pas bougé depuis août', async () => {
    const c = fauxClient({ tarifs: AOUT }); const idem = { sp: { vente: '1,650', achat: '1,300' }, go: { vente: '1,505', achat: '1,175' }, gnr: { vente: '1,165', achat: '0,950' } };
    await P.enregistrerPrixDuMois(ctx(c, { textes: idem })); assert.strictEqual(sur(c.journal, 'carburant_tarifs_achat', 'insert')[0].charge.length, 3);
    const a = await P.chargerPrixALaDate(c, SITE, '2026-12-10'); assert.ok(a.sp95.duMois);
  });
  t('16 bis : un carburant sans ligne du mois n\'est pas « du mois » (la carte reste affichée)', async () => {
    const c = fauxClient({ tarifs: AOUT.concat([ligne('t-go-dec', 'go', '2026-12-01', 1.175, 1.505, '2026-12-01T09:00:00Z'), ligne('t-gnr-dec', 'gnr', '2026-12-01', 0.95, 1.165, '2026-12-01T09:00:00Z')]) });
    const a = await P.chargerPrixALaDate(c, SITE, '2026-12-10'); deep(['sp95', 'go', 'gnr'].map((k) => a[k].duMois), [false, true, true]);
  });
  t('14 : un mois non saisi ne donne jamais un repli silencieux : duMois faux, la date du dernier mois enregistré est rendue', async () => {
    const c = fauxClient({ tarifs: AOUT }); const a = await P.chargerPrixALaDate(c, SITE, '2026-12-20');
    ['sp95', 'go', 'gnr'].forEach((k) => { assert.strictEqual(a[k].duMois, false); assert.strictEqual(a[k].dateEffet, '2026-08-01'); });
    const vide = await P.chargerPrixALaDate(fauxClient({}), SITE, '2026-12-20'); deep(vide, { sp95: null, go: null, gnr: null });
  });
  t('13 : le lecteur lit l\'historique des tarifs, jamais station_config ; une panne de lecture est une erreur, pas une absence', async () => {
    const c = fauxClient({ tarifs: AOUT }); await P.chargerPrixALaDate(c, SITE, '2026-12-20');
    deep(Array.from(new Set(c.journal.map((j) => j.table))), ['carburant_tarifs_achat']);
    await assert.rejects(() => P.chargerPrixALaDate(fauxClient({ tarifs: AOUT }, { 'select:carburant_tarifs_achat': true }), SITE, '2026-12-20'));
    const r = await P.enregistrerPrixDuMois(ctx(fauxClient({ tarifs: AOUT }, { 'select:carburant_tarifs_achat': true }))); assert.strictEqual(r.statut, 'echec_lecture');
  });
  t('13 : un tarif postérieur à la date demandée n\'est jamais appliqué', async () => {
    const c = fauxClient({ tarifs: AOUT.concat([ligne('t-go-jan', 'go', '2027-01-01', 1.2, 1.6, '2026-12-30T00:00:00Z')]) });
    const a = await P.chargerPrixALaDate(c, SITE, '2026-12-20'); assert.strictEqual(a.go.dateEffet, '2026-08-01');
  });
  t('11 : à date d\'effet égale, la ligne la plus récente gagne quel que soit l\'ordre du tableau', () => {
    const M = charger(srcModule, srcMoteur) && (() => { const cx = { console }; cx.globalThis = cx; cx.window = cx; vm.createContext(cx); vm.runInContext(srcMoteur, cx); return cx.NexusCarburantMoteur; })();
    const a = { id: 'a', date_effet: '2026-12-01', created_at: '2026-12-01T09:00:00Z' }, b = { id: 'b', date_effet: '2026-12-01', created_at: '2026-12-10T09:00:00Z' }, c0 = { id: 'c', date_effet: '2026-08-01', created_at: '2026-12-20T09:00:00Z' };
    const futur = { id: 'f', date_effet: '2027-01-01', created_at: '2026-12-30T00:00:00Z' };
    [[a, b, c0], [b, a, c0], [c0, a, b], [c0, b, a], [futur, a, b], [a, b, futur]].forEach((tab) => assert.strictEqual(M.resoudreTarifActifParmi(tab, '2026-12-15').id, 'b'));
    const x = { id: 'x1', date_effet: '2026-12-01', created_at: '2026-12-01T09:00:00Z' }, y = { id: 'x2', date_effet: '2026-12-01', created_at: '2026-12-01T09:00:00Z' };
    assert.strictEqual(M.resoudreTarifActifParmi([x, y], '2026-12-15').id, 'x2'); assert.strictEqual(M.resoudreTarifActifParmi([y, x], '2026-12-15').id, 'x2');
    assert.strictEqual(M.resoudreTarifActifParmi([{ id: 'p', date_effet: '2026-12-01' }, { id: 'q', date_effet: '2026-12-01' }], '2026-12-15').id, 'q', 'sans created_at, l\'identifiant départage');
  });
  t('5 : achat manquant : refus, rien n\'est écrit, message sous le champ concerné', async () => {
    const c = fauxClient({ tarifs: AOUT }); const tx = COPIE(TEXTES); tx.go.achat = '';
    const r = await P.enregistrerPrixDuMois(ctx(c, { textes: tx })); assert.strictEqual(r.statut, 'erreurs');
    deep(r.erreurs.map((e) => [e.carburant, e.champ]), [['go', 'achat']]); assert.ok(r.erreurs[0].message.length > 0); assert.strictEqual(c.ecritures().length, 0);
  });
  t('6 : saisies refusées (1,45abc, 0, plus de 3 décimales, au-dessus de 5, texte, vide) ; saisies acceptées (virgule et point)', () => {
    ['1,45abc', 'abc', '', '  ', '1,7123', '0', '0,000', '5,001', '100', '-1,5', '1,2,3', '1.'].forEach((x) => assert.strictEqual(P.lirePrix(x, 'vente').ok, false, 'refusé : ' + x));
    assert.strictEqual(P.lirePrix('1,7123', 'vente').motif, 'decimales'); assert.strictEqual(P.lirePrix('0').motif, 'zero'); assert.strictEqual(P.lirePrix('5,001').motif, 'trop_grand'); assert.strictEqual(P.lirePrix('1,45abc').motif, 'format');
    [['1,712', 1.712], ['1.712', 1.712], ['5', 5], ['4', 4], ['0,001', 0.001], [' 1,5 ', 1.5]].forEach(([x, v]) => { const r = P.lirePrix(x, 'vente'); assert.ok(r.ok && r.valeur === v, 'accepté : ' + x); });
  });
  t('19 : achat à cinq décimales (1,92108) accepté et ENVOYÉ tel quel, sans arrondi ; vente à trois décimales (2,075) acceptée', async () => {
    const tx = COPIE(TEXTES); tx.go = { vente: '2,075', achat: '1,92108' };
    const c = fauxClient({ tarifs: AOUT }); const r = await P.enregistrerPrixDuMois(ctx(c, { textes: tx, confirme: true }));
    assert.strictEqual(r.statut, 'ok', JSON.stringify(r).slice(0, 200));
    const go = c.T.carburant_tarifs_achat.find((l) => l.carburant === 'go' && l.date_effet === '2026-12-01');
    assert.strictEqual(JSON.stringify(go.prix_achat_par_litre), '1.92108'); assert.strictEqual(go.prix_vente_par_litre, 2.075);
  });
  t('19 : achat à six décimales refusé (message cinq décimales) ; vente à quatre décimales refusée (message trois)', async () => {
    const a = P.lirePrix('1,921081', 'achat'); assert.ok(!a.ok && a.motif === 'decimales' && /Cinq décimales au plus, par exemple 1,92108/.test(a.message), a.message);
    const v = P.lirePrix('2,0751', 'vente'); assert.ok(!v.ok && v.motif === 'decimales' && /Trois décimales au plus, par exemple 1,712/.test(v.message), v.message);
    assert.ok(P.lirePrix('1,92108', 'achat').ok && P.lirePrix('2,075', 'vente').ok);
    const tx = COPIE(TEXTES); tx.go.achat = '1,921081'; const c = fauxClient({ tarifs: AOUT });
    const r = await P.enregistrerPrixDuMois(ctx(c, { textes: tx })); assert.strictEqual(r.statut, 'erreurs'); assert.ok(/Cinq décimales/i.test(r.message), r.message); deep(c.ecritures(), []);
    const tx2 = COPIE(TEXTES); tx2.go.vente = '2,0751'; const r2 = await P.enregistrerPrixDuMois(ctx(fauxClient({ tarifs: AOUT }), { textes: tx2 })); assert.strictEqual(r2.statut, 'erreurs'); assert.ok(/Trois décimales/i.test(r2.message), r2.message);
  });
  t('19 : avertissements sur les valeurs EXACTES : vente 1,921 sous achat 1,92108 ; 15 % au cent-millième ; affichage', () => {
    const tx = COPIE(TEXTES); tx.go = { vente: '1,921', achat: '1,92108' };
    const ev = P.evaluerSaisie(tx, null, 'complet'); assert.ok(ev.avertissements.some((a) => a.type === 'vente_sous_achat' && a.carburant === 'go'), 'vente sous achat de 0,00008');
    const actifs = { sp95: null, go: { vente: 1.5, achat: 1, duMois: true }, gnr: null };
    const sur = (achat) => { const t2 = COPIE(TEXTES); t2.go = { vente: '1,505', achat }; return P.evaluerSaisie(t2, actifs, 'complet').avertissements.some((a) => a.type === 'variation' && a.champ === 'achat'); };
    assert.strictEqual(sur('1,15000'), false, 'exactement 15 %'); assert.strictEqual(sur('1,15001'), true, 'un cent-millième de plus');
    assert.strictEqual(P.formaterPrix(1.92108, 'achat'), '1,92108'); assert.strictEqual(P.formaterPrix(1.712, 'achat'), '1,712'); assert.strictEqual(P.formaterPrix(1.7, 'vente'), '1,700');
  });
  t('7 : variation de plus de 15 % : avertissement non écrit ; le second appui (confirme) enregistre', async () => {
    const c = fauxClient({ tarifs: AOUT }); const tx = COPIE(TEXTES); tx.go.vente = '1,900';
    const r1 = await P.enregistrerPrixDuMois(ctx(c, { textes: tx })); assert.strictEqual(r1.statut, 'confirmation'); assert.strictEqual(c.ecritures().length, 0);
    assert.ok(r1.avertissements.some((a) => a.carburant === 'go' && a.champ === 'vente' && a.type === 'variation'));
    const r2 = await P.enregistrerPrixDuMois(ctx(c, { textes: tx, confirme: true })); assert.strictEqual(r2.statut, 'ok'); assert.strictEqual(sur(c.journal, 'carburant_tarifs_achat', 'insert').length, 1);
  });
  t('7 : exactement 15 % ne déclenche rien ; 15,1 % oui (sur l\'achat aussi)', async () => {
    const tx = COPIE(TEXTES); tx.sp.vente = '1,897'; tx.sp.achat = '1,300';    // 1,65 vers 1,897 : +14,97 %
    assert.strictEqual((await P.enregistrerPrixDuMois(ctx(fauxClient({ tarifs: AOUT }), { textes: tx }))).statut, 'ok');
    const ty = COPIE(TEXTES); ty.sp.vente = '1,899'; ty.sp.achat = '1,300'; assert.strictEqual((await P.enregistrerPrixDuMois(ctx(fauxClient({ tarifs: AOUT }), { textes: ty }))).statut, 'confirmation');
    const tz = COPIE(TEXTES); tz.sp.vente = '1,650'; tz.sp.achat = '1,500'; assert.strictEqual((await P.enregistrerPrixDuMois(ctx(fauxClient({ tarifs: AOUT }), { textes: tz }))).statut, 'confirmation', 'achat +15,4 %');
  });
  t('7 : exactement 15 % (1,500 vers 1,725 et vers 1,275) ne déclenche rien, 1 millième de plus oui', async () => {
    for (const v of ['1,725', '1,275']) { const tx = COPIE(TEXTES); tx.go.vente = v; assert.strictEqual((await P.enregistrerPrixDuMois(ctx(fauxClient({ tarifs: AOUT }), { textes: tx }))).statut, 'ok', v); }
    for (const v of ['1,726', '1,274']) { const tx = COPIE(TEXTES); tx.go.vente = v; assert.strictEqual((await P.enregistrerPrixDuMois(ctx(fauxClient({ tarifs: AOUT }), { textes: tx }))).statut, 'confirmation', v); }
  });
  t('7 : vente inférieure à l\'achat : avertissement, confirmation requise, pas de blocage', async () => {
    const c = fauxClient({ tarifs: AOUT }); const tx = COPIE(TEXTES); tx.gnr.vente = '0,940'; tx.gnr.achat = '0,950';
    const r = await P.enregistrerPrixDuMois(ctx(c, { textes: tx })); assert.strictEqual(r.statut, 'confirmation'); assert.ok(r.avertissements.some((a) => a.type === 'vente_sous_achat' && a.carburant === 'gnr'));
    assert.strictEqual((await P.enregistrerPrixDuMois(ctx(c, { textes: tx, confirme: true }))).statut, 'ok');
  });
  t('Q1 : « vente seulement » (transition) n\'écrit que station_config, l\'achat n\'est pas exigé, le message le dit', async () => {
    const c = fauxClient({ tarifs: AOUT }); const tx = { sp: { vente: '1,712' }, go: { vente: '1,505' }, gnr: { vente: '1,165' } };
    const r = await P.enregistrerPrixDuMois(ctx(c, { textes: tx, mode: 'vente_seule' })); assert.strictEqual(r.statut, 'ok'); assert.strictEqual(r.historiqueMisAJour, false);
    deep(c.ecritures().map((x) => x.table + ':' + x.op), ['station_config:upsert']); assert.ok(/historique n'est pas mis à jour/.test(r.message));
  });
  t('Q1 : le retrait du bouton se fait par un indicateur : à faux, « vente seulement » redevient un enregistrement complet (achat exigé)', async () => {
    const P2 = charger(srcModule.replace(/TRANSITION = \{ venteSeule: true,/, 'TRANSITION = { venteSeule: false,'), srcMoteur);
    const c = fauxClient({ tarifs: AOUT }); const tx = { sp: { vente: '1,712' }, go: { vente: '1,505' }, gnr: { vente: '1,165' } };
    const r = await P2.enregistrerPrixDuMois(ctx(c, { textes: tx, mode: 'vente_seule' })); assert.strictEqual(r.statut, 'erreurs'); assert.strictEqual(c.ecritures().length, 0);
  });
  t('Q3 : l\'arrêt du parallèle se fait par un indicateur : à faux, station_config n\'est plus écrite', async () => {
    const P2 = charger(srcModule.replace(/ecrireStationConfig: true \}/, 'ecrireStationConfig: false }'), srcMoteur);
    const c = fauxClient({ tarifs: AOUT }); const r = await P2.enregistrerPrixDuMois(ctx(c)); assert.strictEqual(r.statut, 'ok');
    deep(c.ecritures().map((x) => x.table + ':' + x.op), ['carburant_tarifs_achat:insert']);
  });
  t('10 : le mois est celui de la STATION : 31/12 à 21 h à la Martinique (01/01 01 h UTC) donne 2026-12 et le 1er décembre', async () => {
    const c = fauxClient({ tarifs: AOUT }); const r = await P.enregistrerPrixDuMois(ctx(c, { instant: new Date('2027-01-01T01:00:00Z') }));
    assert.strictEqual(r.mois, '2026-12'); sur(c.journal, 'carburant_tarifs_achat', 'insert')[0].charge.forEach((l) => { assert.strictEqual(l.date_effet, '2026-12-01'); assert.strictEqual(l.source_reference, 'prix-du-mois:2026-12'); });
    assert.strictEqual(sur(c.journal, 'station_config', 'upsert')[0].charge.prix_carburants.mois, '2026-12');
  });
  t('10 : passage du 31/12 au 01/01 selon la station : en retard sur UTC, en avance sur UTC, et à la minute près', async () => {
    const cas = [
      ['2027-01-01T03:59:00Z', MARTINIQUE, '2026-12'], ['2027-01-01T04:00:00Z', MARTINIQUE, '2027-01'],
      ['2027-01-01T06:00:00Z', 'America/Los_Angeles', '2026-12'], ['2027-01-01T08:00:00Z', 'America/Los_Angeles', '2027-01'],
      ['2026-12-31T10:59:00Z', 'Pacific/Auckland', '2026-12'], ['2026-12-31T11:00:00Z', 'Pacific/Auckland', '2027-01'],
      ['2026-12-31T12:00:00Z', 'UTC', '2026-12'],
    ];
    for (const [inst, fus, attendu] of cas) {
      const c = fauxClient({ tarifs: AOUT }); const r = await P.enregistrerPrixDuMois(ctx(c, { instant: new Date(inst), fuseau: fus }));
      assert.strictEqual(r.mois, attendu, fus + ' ' + inst); assert.strictEqual(sur(c.journal, 'carburant_tarifs_achat', 'insert')[0].charge[0].date_effet, attendu + '-01');
    }
  });
  t('10 : le mois ne dépend pas de l\'appareil : même résultat sous le fuseau de l\'appareil Auckland, Los Angeles ou UTC', async () => {
    const avant = process.env.TZ;
    try {
      for (const tz of ['Pacific/Auckland', 'America/Los_Angeles', 'UTC']) {
        process.env.TZ = tz; const c = fauxClient({ tarifs: AOUT });
        const r = await P.enregistrerPrixDuMois(ctx(c, { instant: new Date('2027-01-01T01:00:00Z') })); assert.strictEqual(r.mois, '2026-12', 'appareil ' + tz);
      }
    } finally { if (avant == null) delete process.env.TZ; else process.env.TZ = avant; }
  });
  t('10 bis : fuseau absent ou inconnu : enregistrement REFUSÉ, message visible, rien n\'est lu ni écrit', async () => {
    for (const fuseau of [null, undefined, '', 'Zone/Inconnue']) {
      const c = fauxClient({ tarifs: AOUT }); const r = await P.enregistrerPrixDuMois(ctx(c, { fuseau }));
      assert.strictEqual(r.statut, 'refus_fuseau'); assert.ok(/fuseau horaire de la station/.test(r.message)); assert.strictEqual(c.journal.length, 0);
    }
    assert.strictEqual((await P.enregistrerPrixDuMois(ctx(fauxClient({}), { instant: 'hier' }))).statut, 'refus_instant');
  });
  t('Q8 : après l\'enregistrement, N réceptions du mois gardent le prix précédent : lecture seule, rien n\'est réécrit', async () => {
    const lignes = [
      { id: 'l1', site: SITE, visite_id: 'v1', prix_achat_source_id: 't-go-aout', prix_achat_override: false },
      { id: 'l2', site: SITE, visite_id: 'v1', prix_achat_source_id: 't-sp-aout', prix_achat_override: false },
      { id: 'l3', site: SITE, visite_id: 'v1', prix_achat_source_id: 't-go-aout', prix_achat_override: true },
      { id: 'l4', site: SITE, visite_id: 'v2', prix_achat_source_id: null, prix_achat_override: false },
      { id: 'l5', site: SITE, visite_id: 'v3', prix_achat_source_id: 't-go-aout', prix_achat_override: false },
    ];
    const visites = [{ id: 'v1', site: SITE, date_visite: '2026-12-05' }, { id: 'v2', site: SITE, date_visite: '2026-12-06' }, { id: 'v3', site: SITE, date_visite: '2026-11-28' }];
    const c = fauxClient({ tarifs: AOUT, visites, lignes }); const r = await P.enregistrerPrixDuMois(ctx(c));
    assert.strictEqual(r.receptionsPrixPrecedent, 2, 'l1 et l2 seulement : ni dépassement manuel, ni sans source, ni autre mois');
    assert.strictEqual(c.ecritures().filter((x) => /reception/.test(x.table)).length, 0);
  });
  t('17 : la saisie ne réécrit jamais une réception déjà posée', async () => {
    const lignes = [{ id: 'l1', site: SITE, visite_id: 'v1', prix_achat_source_id: 't-go-aout', prix_achat_override: false }];
    const c = fauxClient({ tarifs: AOUT, visites: [{ id: 'v1', site: SITE, date_visite: '2026-12-05' }], lignes });
    await P.enregistrerPrixDuMois(ctx(c)); await P.enregistrerPrixDuMois(ctx(c, { textes: Object.assign(COPIE(TEXTES), { go: { vente: '1,520', achat: '1,175' } }) }));
    deep(c.ecritures().filter((x) => !/^(carburant_tarifs_achat|station_config)$/.test(x.table)), []);
    deep(c.T.carburant_reception_visite_lignes, lignes);
  });
  t('18 : après l\'écriture de station_config, la lecture partagée de la page est invalidée (sinon l\'ancien prix resservirait)', async () => {
    const stub = "var NexusStationConfig = { invalider: function (s) { globalThis.__inv = (globalThis.__inv || []).concat([s]); } };\n";
    const cx = { console }; cx.globalThis = cx; cx.window = cx; vm.createContext(cx); vm.runInContext(srcMoteur, cx); vm.runInContext(stub + srcModule, cx);
    const c = fauxClient({ tarifs: AOUT });
    const r = await cx.NexusPrixDuMois.enregistrerPrixDuMois(ctx(c)); assert.strictEqual(r.statut, 'ok');
    deep(JSON.parse(JSON.stringify(cx.__inv || [])), [SITE]);
  });
  return E;
}

async function executer(srcModule, srcMoteur) {
  const echecs = [];
  for (const [nom, f] of jeu(srcModule, srcMoteur)) { try { await f(); } catch (e) { echecs.push(nom + ' : ' + String(e.message).split("\n").slice(0,12).join(" | ").slice(0, 600)); } }
  return echecs;
}

const MUTANTS = [
  ['18 la lecture partagée n\'est pas invalidée', 'module', 'NexusStationConfig.invalider(ctx.siteId);', 'void 0;'],
  ['1 date d\'effet au jour de saisie', 'module', "date_effet: mois + '-01',", "date_effet: mois + '-10',"],
  ['2 clé sp laissée telle quelle', 'module', "const CLE_BASE = { sp: 'sp95',", "const CLE_BASE = { sp: 'sp',"],
  ['3 trois insert séparés', 'module', ".insert(lignes).select();", ".insert(lignes[0]).select(); for (const l of lignes.slice(1)) await ctx.client.from('carburant_tarifs_achat').insert(l).select();"],
  ['4 la correction passe par update', 'module', ".insert(lignes).select();", ".update(lignes[0]).select();"],
  ['12 la correction réécrit en place (upsert)', 'module', ".insert(lignes).select();", ".upsert(lignes).select();"],
  ['5 achat non exigé', 'module', "const champs = venteSeule ? ['vente'] : ['vente', 'achat'];", "const champs = ['vente'];"],
  ['6 lecture souple (parseFloat)', 'module', "if (!/^\\d{1,2}([.,]\\d+)?$/.test(t)) return { ok: false, motif: 'format', message: MOTIFS.format };", "if (isNaN(parseFloat(t.replace(',', '.')))) return { ok: false, motif: 'format', message: MOTIFS.format };"],
  ['6 bis décimales non contrôlées', 'module', "if (!new RegExp('^\\\\d{1,2}([.,]\\\\d{1,' + max + '})?$').test(t)) return { ok: false, motif: 'decimales', message: champ === 'achat' ? MOTIFS.decimales_achat : MOTIFS.decimales_vente };", ""],
  ['19 achat limité à trois décimales (ancien plafond)', 'module', "const DECIMALES = { vente: 3, achat: 5 };", "const DECIMALES = { vente: 3, achat: 3 };"],
  ['19 vente portée à cinq décimales', 'module', "const DECIMALES = { vente: 3, achat: 5 };", "const DECIMALES = { vente: 5, achat: 5 };"],
  ['19 achat arrondi au millième à l\'écriture', 'module', "const v = Number(t.replace(',', '.'));", "const v = Math.round(Number(t.replace(',', '.')) * 1000) / 1000;"],
  ['19 comparaison vente et achat au millième', 'module', "entier8(v.vente) < entier8(v.achat)", "Math.round(v.vente * 1000) < Math.round(v.achat * 1000)"],
  ['19 variation de 15 % au millième', 'module', "const n = entier8(v[champ]), o = entier8(ancien);", "const n = Math.round(v[champ] * 1000) * 1e5, o = Math.round(ancien * 1000) * 1e5;"],
  ['19 affichage de l\'achat sans les cinq décimales', 'module', "let t = Number(x).toFixed(champ === 'achat' ? 5 : 3);", "let t = Number(x).toFixed(3);"],
  ['6 ter zéro accepté', 'module', "if (!(v > 0)) return", "if (!(v >= 0)) return"],
  ['6 quater plafond retiré', 'module', "if (v > PRIX_MAX) return", "if (v > 1e9) return"],
  ['7 avertissement de variation jamais affiché', 'module', "if (Math.abs(n - o) * 100 > SEUIL_VARIATION_PCT * o) {", "if (false) {"],
  ['7 seuil de variation porté à 50 %', 'module', "const SEUIL_VARIATION_PCT = 15;", "const SEUIL_VARIATION_PCT = 50;"],
  ['7 avertissement bloquant (le second appui ne suffit pas)', 'module', "if (ev.avertissements.length && !ctx.confirme)", "if (ev.avertissements.length)"],
  ['7 vente sous achat ignorée', 'module', "if (v.achat != null && entier8(v.vente) < entier8(v.achat)) {", "if (false) {"],
  ['7 seuil exclusif remplacé par inclusif', 'module', "if (Math.abs(n - o) * 100 > SEUIL_VARIATION_PCT * o) {", "if (Math.abs(n - o) * 100 >= SEUIL_VARIATION_PCT * o) {"],
  ['8 source_type bareme', 'module', "const SOURCE_TYPE = 'saisie_manager';", "const SOURCE_TYPE = 'bareme';"],
  ['8 bis référence sans le mois', 'module', "source_reference: 'prix-du-mois:' + mois,", "source_reference: 'prix-du-mois',"],
  ['9 nom de personne dans l\'insert', 'module', "created_by: employeId || null,", "created_by: employeId || null, saisi_par: 'Prenom Nom',"],
  ['9 bis nom de personne dans station_config', 'module', "maj_le: ctx.instant.toISOString() };", "maj_le: ctx.instant.toISOString(), maj_par: 'Prenom Nom' };"],
  ['10 mois calculé en UTC', 'module', "const jour = jourDeLaStation(ctx.instant, ctx.fuseau, ctx.jourDansFuseau);", "const jour = ctx.fuseau ? ctx.instant.toISOString().slice(0, 10) : null;"],
  ['10 bis mois de l\'appareil', 'module', "const jour = jourDeLaStation(ctx.instant, ctx.fuseau, ctx.jourDansFuseau);", "const jour = ctx.fuseau ? ctx.instant.getFullYear() + '-' + String(ctx.instant.getMonth() + 1).padStart(2, '0') + '-' + String(ctx.instant.getDate()).padStart(2, '0') : null;"],
  ['10 ter repli sur l\'heure quand le fuseau manque', 'module', "const jour = jourDeLaStation(ctx.instant, ctx.fuseau, ctx.jourDansFuseau);", "const jour = jourDeLaStation(ctx.instant, ctx.fuseau, ctx.jourDansFuseau) || ctx.instant.toISOString().slice(0, 10);"],
  ['10 quater refus sans message', 'module', "return { statut: 'refus_fuseau', message: MSG_FUSEAU };", "return { statut: 'refus_fuseau' };"],
  ['11 départage dépendant de l\'ordre du tableau', 'moteur', "if (!trouve || tarifPlusRecent(t, trouve)) trouve = t;", "if (!trouve || t.date_effet > trouve.date_effet) trouve = t;"],
  ['11 bis départage inversé (le plus ancien)', 'moteur', "if (a !== b) return a > b;", "if (a !== b) return a < b;"],
  ['13 le lecteur relit station_config', 'module', "const moteur = moteurDe(deps);", "const moteur = moteurDe(deps); await client.from('station_config').select('prix_carburants');"],
  ['13 bis tarif futur résolu par anticipation', 'moteur', "if (t.date_effet > dateCibleISO) return;\n      if (!trouve || tarifPlusRecent", "if (!trouve || tarifPlusRecent"],
  ['14 repli silencieux (duMois toujours vrai)', 'module', "duMois: String(t.date_effet).slice(0, 7) === dateISO.slice(0, 7),", "duMois: true,"],
  ['16 bis mois « saisi » déduit sans le mois', 'module', "const inchange = actif && actif.duMois && actif.vente != null", "const inchange = actif && actif.vente != null"],
  ['16 ter une correction écrit les trois', 'module', "if (inchange) return;", ""],
  ['17 la saisie met à jour les réceptions', 'module', "let receptions = null;", "let receptions = null; await ctx.client.from('carburant_reception_visite_lignes').update({ cout_achat_par_litre: 0 }).eq('site', ctx.siteId);"],
  ['Q1 vente seulement toujours ouverte', 'module', "ctx.mode === 'vente_seule' && TRANSITION.venteSeule", "ctx.mode === 'vente_seule'"],
  ['Q1 bis vente seulement écrit aussi l\'historique', 'module', "if (mode === 'complet') {\n      const lignes", "if (true) {\n      const lignes"],
  ['Q3 station_config jamais écrite', 'module', "if (TRANSITION.ecrireStationConfig) {", "if (false) {"],
  ['Q3 bis indicateur de fin de parallèle ignoré', 'module', "if (TRANSITION.ecrireStationConfig) {", "if (true) {"],
  ['Q3 ter station_config écrite malgré l\'échec de l\'historique', 'module', "if (r.error) return { statut: 'echec_historique', mois,", "if (false) return { statut: 'echec_historique', mois,"],
  ['Q8 dépassements manuels comptés', 'module', "if (!x.prix_achat_override && x.prix_achat_source_id &&", "if (x.prix_achat_source_id &&"],
  ['Q8 réceptions sans source comptées', 'module', "if (!x.prix_achat_override && x.prix_achat_source_id && !duMois.has(x.prix_achat_source_id)) compte++;", "if (!x.prix_achat_override && !duMois.has(x.prix_achat_source_id)) compte++;"],
];

(async () => {
  const e0 = await executer(SRC.module, SRC.moteur);
  assert.deepStrictEqual(e0, [], e0.join('\n'));
  jeu(SRC.module, SRC.moteur).forEach(([nom]) => console.log('OK ' + nom));
  const survivants = [];
  for (const [nom, cible, avant, apres] of MUTANTS) {
    const base = SRC[cible]; const n = base.split(avant).length - 1;
    assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
    const m = base.replace(avant, apres);
    let tue; try { tue = (await executer(cible === 'module' ? m : SRC.module, cible === 'moteur' ? m : SRC.moteur)).length > 0; } catch (e) { tue = true; }
    if (!tue) survivants.push(nom);
  }
  assert.deepStrictEqual(survivants, [], 'mutants survivants : ' + survivants.join(' | '));
  console.log('OK ' + jeu(SRC.module, SRC.moteur).length + ' épreuves, ' + MUTANTS.length + ' mutants tués');
})().catch((e) => { console.error(e); process.exit(1); });
