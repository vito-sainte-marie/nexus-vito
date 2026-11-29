// RQ-S1a — côté navigateur de la fermeture vérifiée par le serveur.
//  1. Identité du seuil : la migration (risque_seuil_conformes_consecutifs)
//     et le moteur client (SEUIL_CONFORMES_CONSECUTIFS) doivent dire 10.
//     Le moteur vit sur la branche RQ-C1 : tant qu'il n'est pas fusionné ici,
//     la comparaison est signalée en NOTE (jamais passée sous silence) ; elle
//     mord dès que la constante apparaît dans le dépôt.
//  2. Le motif de refus du serveur est exposé, sans changer resoudreSignal.
//  3. Les domaines refusés par conception n'offrent pas « Résoudre ».
global.window = global;
const assert = require('assert');
const fs = require('fs');
const path = require('path');
require(path.join(__dirname, 'nexus-verify-moteur.js'));
require(path.join(__dirname, 'nexus-risques-moteur.js'));
require(path.join(__dirname, 'nexus-risques-donnees.js'));
const D = global.NexusRisquesDonnees;
let n = 0; const ok = (m) => { n++; console.log('OK — ' + m); };

(async () => {
  const mig = fs.readFileSync(path.join(__dirname, 'supabase/migrations/20261129130000_risques_rq_s1a_fermeture_fdj.sql'), 'utf8');
  const m = mig.match(/risque_seuil_conformes_consecutifs\(\)[\s\S]*?as \$\$\s*select\s+(\d+)\s*\$\$/);
  assert.ok(m, 'seuil serveur introuvable dans la migration');
  const seuilServeur = Number(m[1]);
  assert.strictEqual(seuilServeur, 10, 'le seuil serveur vaut 10');
  const clients = fs.readdirSync(__dirname).filter((f) => /^nexus-risque.*\.js$/.test(f));
  const vus = [];
  for (const f of clients) {
    const mm = fs.readFileSync(path.join(__dirname, f), 'utf8').match(/SEUIL_CONFORMES_CONSECUTIFS\s*=\s*(\d+)/);
    if (mm) vus.push([f, Number(mm[1])]);
  }
  if (!vus.length) console.log('NOTE — SEUIL_CONFORMES_CONSECUTIFS absent de ce dépôt (moteur sur RQ-C1) : comparaison client/serveur à armer à la fusion.');
  vus.forEach(([f, v]) => assert.strictEqual(v, seuilServeur, `${f} : seuil client ≠ seuil serveur`));
  ok('seuil serveur = 10' + (vus.length ? ' = seuil client' : ' (client non présent)'));

  const c = (err) => ({
    from() { const q = { select: () => q, eq: () => q, maybeSingle: () => Promise.resolve({ data: { id: 'x' }, error: null }) }; return q; },
    rpc() { return Promise.resolve(err ? { data: null, error: err } : { data: { id: 'x' }, error: null }); },
  });
  const w = console.error; console.error = () => {};
  let r = await D.resoudreSignalDetail(c({ code: '55000', message: 'risque_traiter : 9/10 contrôles FDJ conformes consécutifs pour le quart « soir » ; fermeture non prouvée' }), 's', 'k', 'ok');
  assert.strictEqual(r.signal, null);
  assert.strictEqual(r.refus.code, '55000');
  assert.strictEqual(r.refus.message, '9/10 contrôles FDJ conformes consécutifs pour le quart « soir » ; fermeture non prouvée');
  assert.strictEqual(await D.resoudreSignal(c({ code: '55000', message: 'x' }), 's', 'k', 'ok'), null, 'resoudreSignal reste null');
  r = await D.resoudreSignalDetail(c(null), 's', 'k', 'ok');
  assert.ok(r.signal && r.refus === null);
  r = await D.resoudreSignalDetail(c(null), 's', 'k', '  ');
  assert.strictEqual(r.refus.code, '22023');
  console.error = w;
  ok('le motif de refus du serveur est exposé (55000, 22023), résolution réussie inchangée');

  // Identité de la définition de « conforme » : mêmes jeux que la preuve SQL
  // (outils/preuves/rq_s1a_fermeture_fdj.sql lit outils/preuves/jeux_serie_fdj.json).
  const jeux = JSON.parse(fs.readFileSync(path.join(__dirname, 'outils/preuves/jeux_serie_fdj.json'), 'utf8'));
  jeux.forEach((j) => assert.strictEqual(D.serieFdjConforme(j.controles), j.serie, 'série client : ' + j.nom));
  assert.ok(/not \(c\.resultat_controle = 'a_regulariser' and coalesce\(c\.ecart, 0\) < 0\)/.test(mig), 'règle serveur : manque sous a_regulariser');
  assert.ok(/c\.valide_le is not null/.test(mig) && /'conforme', 'avec_ecart', 'a_regulariser'/.test(mig), 'règle serveur : validé et verdicts retenus');
  ok('série FDJ client = série attendue sur ' + jeux.length + ' jeux partagés (le serveur rejoue les mêmes en preuve SQL)');

  assert.strictEqual(D.fermetureVerifiable({ domaine: 'fdj' }), true);
  for (const d of ['caisse', 'marge', 'carburant', 'inventaire', 'equipe']) assert.strictEqual(D.fermetureVerifiable({ domaine: d }), false, d);
  assert.strictEqual(D.fermetureVerifiable(null), false);
  assert.ok(/pas encore vérifiable/.test(D.LIBELLE_FERMETURE_NON_VERIFIABLE));
  ok('« Résoudre » offert pour fdj seul ; libellé d\'attente pour les autres domaines');
  console.log(`\n${n} test(s) passé(s) — test_risques_rq_s1a_fermeture.js`);
})().catch((e) => { process.stderr.write(String(e.stack||e)+'\n'); process.exit(1); });
