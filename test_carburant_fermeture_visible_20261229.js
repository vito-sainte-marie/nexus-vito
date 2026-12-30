// CARBURANT-FERMETURE-VISIBLE (29/12/2026, décidé par le gérant, Guardian commentaire 8165776747 de #409). Une fermeture saisie dans Paramètres station est prise en compte par le moteur, mais la carte
// « Commande » ne le disait que dans le palier « commander ». Désormais, en « à anticiper » et « confortable », une ligne courte par groupe de fermetures à venir (3 au plus), lue dans
// ctx.fermeturesAVenirISO déjà calculé (aucun second calcul, Article 11) : « Fermeture prise en compte : vendredi 1er janvier. » Le palier « commander » ne change pas d'un mot.
// Paramètres station : jours_sans_livraison_pont_min réglable (entier de 1 à 7, vide = annonce éteinte), écrit dans station_config.carburant_commande_config par un update filtré sur le site.
// Données fictives (« Station A (fictive) », dates inventées). Règle 12.10 : un mutant par contrôle.
//  A. CARTE : fonctions extraites de la page et exécutées (render des deux paliers, avant/après contre origin/production).
//  B. RÉGLAGE : l'IIFE de la page, exécutée avec un faux DOM et un faux client (bornes, vide, fusion de la configuration, filtre de site, lecture refusée).
//  C. MESURES (Chromium sans tête, vraies feuilles) : 390 et 1 280 px, Jour et Nuit, la ligne et le champ de réglage.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm'), cp = require('child_process');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const tue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const tueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const muter = (src, ancre, rempl) => { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); };
const PAGE = lire('NEXUS-Carburants-Pilotage-v1.html'), PARAM = lire('NEXUS-Parametres-Station-v1.html');
const PROD = (f) => { const r = cp.spawnSync('git', ['show', 'origin/production:' + f], { cwd: D, encoding: 'utf8', maxBuffer: 1e8 }); return r.status === 0 ? r.stdout : null; };

function extraire(script, nom) {
  let d = script.indexOf('async function ' + nom + '(');
  if (d === -1) d = script.indexOf('function ' + nom + '(');
  assert.ok(d !== -1, 'fonction ' + nom + ' introuvable');
  let j = script.indexOf('{', script.indexOf(')', d)) + 1, p = 1;
  while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; }
  return script.slice(d, j);
}
// Charge la carte : renvoie { rendre(ctx) -> innerHTML de la zone, bloc(ctx[, options]) }
function carte(page) {
  const zone = { innerHTML: '' };
  const sb = { document: { getElementById: id => id === 'commandeCarburantZone' ? zone : null }, ETAT_COMMANDE_STYLE: { confortable: { f: 'F', c: 'C' }, a_anticiper: { f: 'F', c: 'C' } }, htmlEtatCommande: k => '[' + k + ']', iconeModuleCP: () => 'i', COURT_CARBURANT: { go: 'GO', sp95: 'SP95', gnr: 'GNR' }, console };
  vm.createContext(sb);
  const fns = ['formaterDateFrCourt', 'formaterDateFrAvecJour', 'formaterDateFrLongue', 'groupesDatesConsecutives', 'construireBlocPontHTML', 'lectureCommandesDe', 'livraisonsPasseeComptees', 'consigneFiableCP', 'heureCP', 'dateCarteCP', 'livraisonHorsCalendrierCP', 'alerteEchueHTML', 'detailCommandesCalculsHTML', 'blocCommandesEnCoursHTML', 'blocDeuxCasHTML', 'rienAFaireAutoriseCP', 'badgeRienAFaireHTML', 'texteMargeCP', 'renderCommandeCarburant'].filter(f => page.includes('function ' + f + '(') || f !== 'formaterDateFrLongue').map(f => extraire(page, f));
  vm.runInContext("const JOURS_SEMAINE_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];\n" + fns.join('\n') + '\nthis.r = renderCommandeCarburant; this.b = construireBlocPontHTML;', sb);
  return { rendre: ctx => { zone.innerHTML = ''; sb.r(ctx); return zone.innerHTML; }, bloc: (ctx, o) => sb.b(ctx, o) };
}
const PONT = { dernierJourCommandeISO: '2026-12-30', jourConseilleISO: '2026-12-29', livraisonConseilleeISO: '2026-12-30', livraisonDernierISO: '2026-12-31', livraisonApresPontISO: '2027-01-04', anticipation: true };
const ctx = (etat, ferm, pont) => ({ etatGlobal: etat, config: { cutoff_heure: '11:00' }, dateISO: '2026-12-29', fermeturesAVenirISO: ferm || [], parCarburant: { go: { etat: etat === 'a_anticiper' ? 'a_anticiper' : 'confortable', joursAvantBesoin: 3, avantPont: pont || null } } });

const crypto = require('crypto');
const sha = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
function empreintesCarte(page) {
  const C = carte(page), o = {};
  ['confortable', 'a_anticiper'].forEach(et => { o['rendu sans fermeture, ' + et] = sha(C.rendre(ctx(et, []))); });
  [ctx('moment_ideal', ['2027-01-01']), ctx('moment_ideal', [], PONT), ctx('moment_ideal', ['2027-01-01', '2027-01-02'], PONT), ctx('moment_ideal', [])].forEach((c, i) => { o['bloc du palier commander, cas ' + i] = sha(C.bloc(c)); });
  return o;
}
const EMP = {
  'rendu sans fermeture, confortable': 'bd493236ca8a61ee', 'rendu sans fermeture, a_anticiper': '85389fa5fa80f9a0',
  'bloc du palier commander, cas 0': '5dd745c9f3cda5c2', 'bloc du palier commander, cas 1': '1955226534ed3435', 'bloc du palier commander, cas 2': '3c79d07783f0ba7a', 'bloc du palier commander, cas 3': 'e3b0c44298fc1c14',
};
if (process.env.MESURER_EMPREINTES) { console.log(JSON.stringify(empreintesCarte(PROD('NEXUS-Carburants-Pilotage-v1.html')))); process.exit(0); }

function epreuveCarte(page) {
  const C = carte(page);
  const nu = { confortable: C.rendre(ctx('confortable', [])), a_anticiper: C.rendre(ctx('a_anticiper', [])) };
  ['confortable', 'a_anticiper'].forEach(et => {
    // 1 jour : la ligne exacte, sous le bandeau
    const h1 = C.rendre(ctx(et, ['2027-01-01']));
    assert.ok(h1.startsWith(nu[et].replace(/$/, '')) && h1.slice(nu[et].length) === '<div class="cp-pont cp-fermeture-courte">Fermeture prise en compte : vendredi 1er janvier.</div>', et + ' : une ligne courte sous le bandeau, texte exact : ' + h1.slice(nu[et].length));
    // plusieurs jours consécutifs : une seule ligne, du … au …
    const h3 = C.rendre(ctx(et, ['2027-01-01', '2027-01-02', '2027-01-03']));
    assert.ok(h3.endsWith('Fermeture prise en compte : du vendredi 1er janvier au dimanche 3 janvier.</div>') && (h3.match(/cp-fermeture-courte/g) || []).length === 1, et + ' : un groupe de jours consécutifs = une ligne');
    // 3 au plus
    const h5 = C.rendre(ctx(et, ['2027-01-01', '2027-01-05', '2027-01-09', '2027-01-13', '2027-01-17']));
    assert.strictEqual((h5.match(/cp-fermeture-courte/g) || []).length, 3, et + ' : trois groupes au plus');
    assert.ok(h5.includes('samedi 9 janvier') && !h5.includes('13 janvier'), et + ' : les trois premiers groupes, dans l\'ordre');
    // passé : ignoré ; aucune fermeture : la carte ne change pas d'un mot (identique à production)
    assert.strictEqual(C.rendre(ctx(et, ['2026-12-20'])), nu[et], et + ' : une fermeture passée n\'ajoute rien');
    assert.ok(!/Fermeture saisie|Ventes prévues|0 L/.test(h1), et + ' : pas le texte long du palier « commander » (ni ventes ni livraison)');
    // le bloc pont du moteur est affiché aussi, sans second calcul
    const hp = C.rendre(ctx(et, ['2027-01-01'], PONT));
    assert.ok(/Dernier créneau avant/.test(hp) && /id="cpPontBloc"/.test(hp) && /Fermeture prise en compte : vendredi 1er janvier\./.test(hp), et + ' : bloc pont du moteur + ligne de fermeture');
    const hpSeul = C.rendre(ctx(et, [], PONT));
    assert.ok(/Dernier créneau avant/.test(hpSeul) && !/Fermeture prise/.test(hpSeul), et + ' : pont sans fermeture : bloc pont seul');
    // bandeau intact
    assert.ok(h1.startsWith('<div class="commande-bandeau"'), et + ' : le bandeau reste en premier');
  });
  // « 1er » seulement le premier du mois ; autre jour : nombre
  assert.ok(C.rendre(ctx('confortable', ['2027-01-02'])).includes('samedi 2 janvier.'), '2 janvier sans « er »');
  // DIR-4 : les deux bandeaux (confortable, à anticiper) ont perdu leur tiret long, leurs empreintes sont celles de cette PR ; les autres empreintes restent celles de production. Empreintes de production : sans fermeture à venir la carte est identique à origin/production (mesuré le 29/12/2026) ; le palier « commander » aussi.
  const E = empreintesCarte(page);
  Object.keys(EMP).forEach(k => assert.strictEqual(E[k], EMP[k], 'identique à production : ' + k));
  assert.ok(page.includes("        ${ctx.__dir4BlocAffiche ? '' : construireBlocPontHTML(ctx)}\n        ${blocDeuxCasHTML(ctx)}") && page.includes('alerteEchue + decisionHTML + construireBlocPontHTML(ctx) + blocCmdHTML'), 'palier commander : même appel, sans option');
}
epreuveCarte(PAGE);
ok(true, 'A. carte : ligne exacte dans « à anticiper » et « confortable », groupes consécutifs, trois au plus, passé ignoré, bloc pont du moteur conservé, sans fermeture identique à production, palier « commander » identique');
const MUT_CARTE = [
  ['ligne absente en confortable', "</span></div>${blocCommandesEnCoursHTML(ctx)}${construireBlocPontHTML(ctx, { courtFermeture: true })}`;", "</span></div>${blocCommandesEnCoursHTML(ctx)}`;"],
  ['ligne absente en à anticiper', '${blocDeuxCasHTML(ctx)}${construireBlocPontHTML(ctx, { courtFermeture: true })}`;\n      return;\n    }\n\n    // Palier 3', '${blocDeuxCasHTML(ctx)}`;\n      return;\n    }\n\n    // Palier 3'],
  ['texte long au lieu de la ligne courte', 'if (options && options.courtFermeture) {', 'if (false) {'],
  ['plus de trois groupes', '.slice(0, 3).forEach(g => {\n      if (options', '.slice(0, 5).forEach(g => {\n      if (options'],
  ['« 1er » perdu', "jour === 1 ? '1er' : jour", 'jour'],
  ['phrase différente', 'Fermeture prise en compte : ${quiCourt}.', 'Fermeture : ${quiCourt}.'],
  ['fermetures passées affichées', "(ctx.fermeturesAVenirISO || []).filter(d => d >= (ctx.dateISO || '') )", '(ctx.fermeturesAVenirISO || [])'],
  ['groupes consécutifs non regroupés', "const quiCourt = g.length === 1 ? longue(g[0]) : `du ${longue(g[0])} au ${longue(g[g.length - 1])}`;", 'const quiCourt = longue(g[0]);'],
  ['palier commander modifié', "html += `<div class=\"cp-pont cp-fermeture\">Fermeture saisie : ${qui}. Ventes prévues", "html += `<div class=\"cp-pont cp-fermeture\">Fermeture saisie : ${qui}. Ventes attendues"],
  ['palier commander appelé avec l\'option courte', '        ${construireBlocPontHTML(ctx)}\n        ${recoTxt ?', '        ${construireBlocPontHTML(ctx, { courtFermeture: true })}\n        ${recoTxt ?'],
];
MUT_CARTE.forEach(([nom, a, r]) => tue(nom, () => epreuveCarte(muter(PAGE, a, r))));

// ---------------- B. Réglage dans Paramètres station ----------------
function iife() { const i = PARAM.indexOf('(function initPontMin()'); return i; }
function reglage(param, { cfg, lectureErreur, ecritureErreur, refusRLS } = {}) {
  const els = {}; const ecritures = [], lectures = []; const ecouteurs = {};
  const mk = (id, extra) => els[id] = Object.assign({ id, value: '', disabled: true, textContent: '', addEventListener(t, f) { (ecouteurs[id] = ecouteurs[id] || {})[t] = f; } }, extra || {});
  ['pmValeur', 'pmEnregistrer', 'pmEtat'].forEach(id => mk(id));
  let base = cfg === undefined ? { autre: 5, jours_sans_livraison_pont_min: 3 } : cfg;
  const client = { from(t) { assert.strictEqual(t, 'station_config'); const q = { filtres: [] }; q.select = c => { q.cols = c; return q; }; q.eq = (k, v) => { q.filtres.push([k, v]); return q; };
    q.maybeSingle = async () => { lectures.push({ cols: q.cols, filtres: q.filtres.slice() }); return lectureErreur ? { data: { carburant_commande_config: {} }, error: { message: 'refusé' } } : { data: { carburant_commande_config: JSON.parse(JSON.stringify(base)) }, error: null }; };
    q.update = v => { q.maj = v; return q; };
    q.then = (res, rej) => { ecritures.push({ valeurs: q.maj, filtres: q.filtres.slice(), cols: q.cols }); if (!ecritureErreur && !refusRLS && q.maj && q.maj.carburant_commande_config) base = q.maj.carburant_commande_config; const data = q.cols === 'site' ? (refusRLS ? [] : [{ site: 'station-a-fictive' }]) : null; return Promise.resolve({ data, error: ecritureErreur ? { message: 'x' } : null }).then(res, rej); }; return q; } };
  const code = param.slice(param.indexOf('(function initPontMin()'), param.indexOf('// Fermetures de la station (COMMANDE-CARBURANT-PONTS). Lecture directe'));
  const sb = { document: { getElementById: id => els[id] || null }, nexusClient: client, employee: { site_id: 'station-a-fictive' }, console: { error() {} }, Number, Object, JSON, Date, String };
  vm.createContext(sb); vm.runInContext(code.replace(/\/\/ -{10,}\s*$/m, ''), sb);
  return { els, ecritures, lectures, ecouteurs, base: () => base, tapez: async v => { els.pmValeur.value = v; ecouteurs.pmValeur.input(); }, clic: async () => { await ecouteurs.pmEnregistrer.click(); } };
}
const attendre = () => new Promise(r => setImmediate(r));
async function epreuveReglage(param) {
  // lecture : la valeur affichée est celle de la base, jamais inventée
  let R = reglage(param); await attendre(); await attendre();
  assert.strictEqual(R.els.pmValeur.value, '3', 'valeur affichée = base (3)'); assert.strictEqual(R.els.pmValeur.disabled, false);
  assert.ok(R.lectures[0].filtres.some(f => f[0] === 'site' && f[1] === 'station-a-fictive') && R.lectures[0].cols === 'carburant_commande_config', 'lecture filtrée par site');
  assert.strictEqual(R.els.pmEnregistrer.disabled, true, 'rien à enregistrer tant que la valeur ne change pas');
  R = reglage(param, { cfg: {} }); await attendre(); await attendre();
  assert.strictEqual(R.els.pmValeur.value, '', 'rien en base : champ vide (annonce éteinte), aucune valeur inventée'); assert.ok(/éteinte/.test(R.els.pmEtat.textContent));
  // bornes
  for (const v of ['0', '8', '-1', '1.5', 'abc', '12']) { await R.tapez(v); assert.strictEqual(R.els.pmEnregistrer.disabled, true, 'refusé : ' + v); assert.ok(/invalide/.test(R.els.pmEtat.textContent), 'message : ' + v); }
  for (const v of ['1', '7', '3']) { await R.tapez(v); assert.strictEqual(R.els.pmEnregistrer.disabled, false, 'accepté : ' + v); }
  // écriture : relue, fusionnée, une seule clé change, filtre de site
  R = reglage(param, { cfg: { autre: 5, jours_sans_livraison_pont_min: 3, cutoff_heure: '11:00' } }); await attendre(); await attendre();
  await R.tapez('5'); await R.clic(); await attendre();
  assert.strictEqual(R.ecritures.length, 1, 'une seule écriture'); const e = R.ecritures[0];
  assert.strictEqual(JSON.stringify(e.valeurs.carburant_commande_config), JSON.stringify({ autre: 5, jours_sans_livraison_pont_min: 5, cutoff_heure: '11:00' }), 'fusion : une seule clé change');
  assert.ok(e.filtres.some(f => f[0] === 'site' && f[1] === 'station-a-fictive'), 'update filtré par site'); assert.ok(R.lectures.length >= 2, 'configuration relue juste avant l\'écriture');
  assert.deepStrictEqual(Object.keys(e.valeurs).sort(), ['carburant_commande_config', 'updated_at'], 'aucune autre colonne écrite');
  assert.strictEqual(e.cols, 'site', 'l\'écriture demande la ligne écrite (.select(\'site\')) : une confirmation doit être prouvée');
  assert.ok(/^Enregistré/.test(R.els.pmEtat.textContent), 'une ligne renvoyée : confirmation affichée');
  // mise à jour refusée par la RLS : 0 ligne, aucune erreur -> échec, jamais de confirmation, le champ revient à la valeur enregistrée
  { const Z = reglage(param, { cfg: { jours_sans_livraison_pont_min: 3 }, refusRLS: true }); await attendre(); await attendre();
    await Z.tapez('6'); await Z.clic(); await attendre();
    assert.ok(Z.ecritures.length === 1 && Z.ecritures[0].cols === 'site', 'écriture tentée');
    assert.strictEqual(Z.els.pmEtat.textContent, 'Enregistrement impossible, réessayez. Le réglage enregistré n\'a pas changé.', 'RLS refusée (0 ligne, pas d\'erreur) : message exact');
    assert.ok(!/Enregistré/.test(Z.els.pmEtat.textContent), 'aucune confirmation sans ligne écrite');
    assert.strictEqual(Z.els.pmValeur.value, '3', 'le champ revient à la valeur enregistrée'); assert.strictEqual(Z.els.pmEnregistrer.disabled, false, 'le bouton se réactive'); }
  // vide = annonce éteinte : la clé disparaît (le moteur lit absent comme éteint), le reste est conservé
  await R.tapez(''); await R.clic(); await attendre();
  assert.strictEqual(JSON.stringify(R.ecritures[1].valeurs.carburant_commande_config), JSON.stringify({ autre: 5, cutoff_heure: '11:00' }), 'vide : clé retirée, reste intact');
  // échec d'écriture : message, rien ne bouge
  R = reglage(param, { ecritureErreur: true }); await attendre(); await attendre(); await R.tapez('2'); await R.clic(); await attendre();
  assert.ok(/Enregistrement impossible/.test(R.els.pmEtat.textContent) && R.els.pmEnregistrer.disabled === false, 'échec : message clair, bouton relancé'); assert.strictEqual(R.els.pmValeur.value, '3', 'échec : le champ revient à la valeur enregistrée');
  // lecture refusée : champ fermé
  R = reglage(param, { lectureErreur: true }); await attendre(); await attendre();
  assert.strictEqual(R.els.pmValeur.disabled, true, 'lecture refusée : champ fermé'); assert.ok(/indisponible/.test(R.els.pmEtat.textContent));
  // balisage
  assert.ok(/Jours sans livraison à partir desquels NEXUS annonce un pont<\/label>/.test(param) && /id="pmValeur"[^>]*min="1" max="7" step="1"/.test(param) && /id="pmValeur"[^>]*min-height:44px/.test(param) && /id="pmEnregistrer" style="min-height:44px;"/.test(param), 'libellé exact, bornes 1 à 7 sur le champ, cibles de 44 px');
  assert.ok(!/station-a|sainte|vito/i.test(param.slice(param.indexOf('(function initPontMin()'), param.indexOf('// Fermetures de la station (COMMANDE-CARBURANT-PONTS). Lecture directe'))), 'rien de codé en dur pour une station');
}
(async () => {
  await epreuveReglage(PARAM);
  ok(true, 'B. réglage : valeur de la base affichée, vide = éteinte, bornes 1 à 7, relecture et fusion, une clé change, filtre de site, échec et lecture refusée, libellé exact, 44 px');
  const MUT_REGLAGE = [
    ['borne haute à 30', 'MIN = 1, MAX = 7', 'MIN = 1, MAX = 30'], ['borne basse à 0', 'MIN = 1, MAX = 7', 'MIN = 0, MAX = 7'],
    ['valeur par défaut inventée quand la base est vide', 'champ.value = enBase === null ? \'\' : String(enBase)', 'champ.value = enBase === null ? \'3\' : String(enBase)'],
    ['vide refusé', "if (t === '') return { ok: true, v: null };", "if (t === '') return { ok: false, v: null };"],
    ['vide écrit comme zéro au lieu de retirer la clé', 'if (c.v === null) delete cfg[CLE]; else cfg[CLE] = c.v;', 'cfg[CLE] = c.v === null ? 0 : c.v;'],
    ['écriture sans relire la configuration', "const rel = await nexusClient.from('station_config').select('carburant_commande_config').eq('site', employee.site_id).maybeSingle();\n      if (rel.error", "const rel = { data: { carburant_commande_config: {} } };\n      if (rel.error"],
    ['écriture sans filtre de site', ".update({ carburant_commande_config: cfg, updated_at: new Date().toISOString() }).eq('site', employee.site_id);", ".update({ carburant_commande_config: cfg, updated_at: new Date().toISOString() });"],
    ['lecture sans filtre de site', "const { data, error } = await nexusClient.from('station_config').select('carburant_commande_config').eq('site', employee.site_id).maybeSingle();\n      if (error || !data)", "const { data, error } = await nexusClient.from('station_config').select('carburant_commande_config').maybeSingle();\n      if (error || !data)"],
    ['lecture refusée : champ ouvert quand même', "if (error || !data) { if (error) console.error('Lecture ' + CLE + ':', error); etat.textContent = 'Réglage indisponible pour le moment.'; return; }", "if (!data) { etat.textContent = 'Réglage indisponible pour le moment.'; return; }"],
    ['écriture sans .select(\'site\')', ".eq('site', employee.site_id).select('site');\n      if (error)", ".eq('site', employee.site_id);\n      if (error)"],
    ['contrôle de longueur retiré', "if (!maj || !maj.length) { console.error", "if (!maj) { console.error"],
    ['confirmation affichée malgré 0 ligne', "console.error('Enregistrement ' + CLE + ' : aucune ligne mise à jour (droit refusé ou site absent)'); echec(relue); return; }", "console.error('x'); }"],
    ['champ qui ne revient pas à la valeur enregistrée', "champ.value = enBase === null ? '' : String(enBase); dessiner(); etat.textContent = MSG_ECHEC;", "dessiner(); etat.textContent = MSG_ECHEC;"],
    ['message d\'échec modifié', "'Enregistrement impossible, réessayez. Le réglage enregistré n\\'a pas changé.';\n      // Échec", "'Échec.';\n      // Échec"],
    ['libellé modifié', 'Jours sans livraison à partir desquels NEXUS annonce un pont</label>', 'Jours sans livraison avant pont</label>'],
    ['champ sous 44 px', 'placeholder="Éteinte" style="max-width:110px;min-height:44px;margin:0;"', 'placeholder="Éteinte" style="max-width:110px;min-height:30px;margin:0;"'],
  ];
  for (const [nom, a, r] of MUT_REGLAGE) await tueA(nom, () => epreuveReglage(muter(PARAM, a, r)));

  // ---------------- C. Mesures ----------------
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(cp.execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP couche C : Playwright indisponible'); console.log('\n' + n + ' vérifications (sans la couche C)'); return; } }
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP couche C : Chromium indisponible'); console.log('\n' + n + ' vérifications (sans la couche C)'); return; }
  const styles = src => (src.match(/<style>[^]*?<\/style>/g) || []).join('\n');
  const C = carte(PAGE);
  const carteHTML = C.rendre(ctx('a_anticiper', ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-09', '2027-01-16'], PONT));
  let PARAM_SERVI = PARAM, PAGE_SERVIE = PAGE;
  const blocDe = P => P.slice(P.indexOf('<div class="card" id="cardFermetures">'), P.indexOf('<div class="toggle-etat" id="frEtat"'));
  const srv = http.createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end(req.url.startsWith('/param') ? '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + styles(PARAM_SERVI) + '</head><body><div class="page">' + blocDe(PARAM_SERVI) + '</div></div></body></html>'
    : '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + styles(PAGE_SERVIE) + '</head><body><div class="phone"><div id="commandeCarburantZone">' + carteHTML + '</div></div></body></html>'); }).listen(0);
  const base = 'http://localhost:' + srv.address().port;
  const MES = () => {
    const nums = s => s.match(/[\d.]+/g).map(Number), lum = c => { const v = c.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const ratio = (f, g) => { const a = lum(f), b = lum(g); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    function fond(el) { const pile = []; for (let e = el; e; e = e.parentElement) pile.push(e); let b = [255, 255, 255]; for (let i = pile.length - 1; i >= 0; i--) { const m = nums(getComputedStyle(pile[i]).backgroundColor); const a = m.length > 3 ? m[3] : 1; if (a > 0) b = [0, 1, 2].map(k => m[k] * a + b[k] * (1 - a)); } return b; }
    const racine = document.getElementById('commandeCarburantZone') || document.getElementById('pmBloc'), faibles = [];
    racine.querySelectorAll('*').forEach(e => { if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
      const cs = getComputedStyle(e), rp = ratio(nums(cs.color).slice(0, 3), fond(e)); if (rp < 4.5) faibles.push([e.className || e.tagName, e.textContent.trim().slice(0, 30), +rp.toFixed(2)]); });
    const cibles = [...racine.querySelectorAll('input:not([type=hidden]), button, select')].filter(e => e.offsetParent !== null).map(e => [e.id, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]).filter(([, w, h]) => h < 44);
    const lignes = [...racine.querySelectorAll('.cp-fermeture-courte')].map(e => e.textContent);
    return { faibles, cibles, lignes, debordeRacine: racine.scrollWidth > racine.clientWidth + 1, debordePage: document.documentElement.scrollWidth > innerWidth };
  };
  async function mesurer(chemin, theme, w) {
    const ctx2 = await nav.newContext({ viewport: { width: w, height: 800 } }), p = await ctx2.newPage(); const erreurs = []; p.on('pageerror', e => erreurs.push(String(e)));
    await p.goto(base + chemin); if (theme === 'jour') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'jour'));
    const m = await p.evaluate(MES); m.erreurs = erreurs; await ctx2.close(); return m;
  }
  const journal = [];
  async function epreuveMesures() {
    for (const th of ['nuit', 'jour']) for (const w of [390, 1280]) {
      const a = await mesurer('/carte', th, w), b = await mesurer('/param', th, w), k = th + ' ' + w + ' px : ';
      journal.push(k + 'carte ' + JSON.stringify({ lignes: a.lignes.length, faibles: a.faibles.length, debord: a.debordePage }) + ' réglage ' + JSON.stringify({ cibles: b.cibles.length, faibles: b.faibles.length, debord: b.debordePage }));
      assert.deepStrictEqual(a.erreurs.concat(b.erreurs), [], k + 'aucune erreur de page');
      assert.strictEqual(a.lignes.length, 3, k + 'trois lignes de fermeture (3 au plus)'); assert.deepStrictEqual(a.faibles, [], k + 'contraste 4,5:1 de la carte : ' + JSON.stringify(a.faibles));
      assert.ok(!a.debordePage && !a.debordeRacine, k + 'la carte ne déborde pas'); assert.deepStrictEqual(b.cibles, [], k + 'cibles de 44 px du réglage : ' + JSON.stringify(b.cibles));
      assert.deepStrictEqual(b.faibles, [], k + 'contraste du réglage : ' + JSON.stringify(b.faibles)); assert.ok(!b.debordePage && !b.debordeRacine, k + 'le réglage ne déborde pas');
    }
  }
  await epreuveMesures(); journal.forEach(l => console.log('MESURE ' + l));
  ok(true, 'C. mesures, Nuit et Jour, 390 et 1 280 px : trois lignes de fermeture, contrastes 4,5:1, aucun débordement, cibles de 44 px du réglage');
  await tueA('texte d\'aide du réglage trop pâle', async () => { PARAM_SERVI = muter(PARAM, 'color:var(--text-mid);margin-top:6px;">Entier de 1 à 7.', 'color:var(--text-dim);margin-top:6px;">Entier de 1 à 7.'); try { await epreuveMesures(); } finally { PARAM_SERVI = PARAM; } });
  await tueA('bouton Enregistrer du réglage sous 44 px', async () => { PARAM_SERVI = muter(PARAM, 'id="pmEnregistrer" style="min-height:44px;"', 'id="pmEnregistrer" style="min-height:30px;padding:0;"'); try { await epreuveMesures(); } finally { PARAM_SERVI = PARAM; } });
  await nav.close(); srv.close();
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e); process.exit(1); });
