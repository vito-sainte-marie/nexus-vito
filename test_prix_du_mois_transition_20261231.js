'use strict';
// PRIX-DU-MOIS-TRANSITION (GO code du gérant, 30/12, 22:52) : la carte « Prix du mois » de Pulse pendant la transition.
// Le vrai flux de Pulse (verifierPrixEtMettreAJourRappel, tranché dans NEXUS-App-v1.html) est joué avec les VRAIS modules (nexus-prix-du-mois.js, la carte,
// la lecture partagée de station_config) et un client SIMULÉ en mémoire : aucune base, aucun réseau. Valeurs fictives (Station A).
// Règle appliquée (référentiel NEXUS-REFERENTIEL-CONCEPTION.md) : « Un élément du niveau 3 ne monte au niveau 1 que s'il change la décision » : une information
// sans décision à prendre reste discrète (une ligne, ton secondaire) ; la demande de saisie n'apparaît que si une décision est à prendre.
// Épreuves : 1 historique vide + station_config du mois : pas de saisie, ligne discrète ; 2 deux sources vides : saisie et texte « 0 € » ; 3 historique rempli : comportement
// d'avant (carte vidée, station_config non lue) ; 4 station_config d'un autre mois ou incomplète ou illisible : saisie ; 5 en-tête « Prix du mois », « Rappel du 1er » le 1er seulement ;
// 6 le mois de datation est affiché au-dessus du bouton (Pulse et Paramètres) ; 7 drapeau de transition à faux : saisie ; 8 mesures à 375 et 1 280 px, Jour et Nuit.
// UN MUTANT CHACUNE. Sans Playwright : les mesures de Chromium sautent à voix haute, le reste tourne.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const D = __dirname;
const lire = (f) => fs.readFileSync(path.join(D, f), 'utf8');
let pw = null;
for (const cible of ['playwright', path.join(process.env.PLAYWRIGHT_DIR || '', 'node_modules', 'playwright')]) { try { pw = require(cible); break; } catch (e) { /* suivant */ } }
if (!pw) { try { pw = require(require('child_process').execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() + '/playwright'); } catch (e) { /* absent */ } }

const SRC = { module: lire('nexus-prix-du-mois.js'), carte: lire('nexus-prix-du-mois-carte.js'), moteur: lire('nexus-carburant-moteur.js'), config: lire('nexus-station-config-lecture.js'), auth: lire('nexus-auth.js'), page: lire('NEXUS-App-v1.html'), param: lire('NEXUS-Parametres-Station-v1.html') };
const FN_JOUR = /function nexusJourDansFuseau\(instant, fuseau\)\{[\s\S]*?\n\}\n/.exec(SRC.auth)[0];
const JOUR_CSS = require('./nexus-theme.js').cssJour();

// Tranche du flux de Pulse : de « const siteId = employee.site_id; » jusqu'à l'appel de verifierPrixEtMettreAJourRappel().
function tranche(page) {
  const a = page.indexOf("      const siteId = employee.site_id;\n      const cleRappel"), b = page.indexOf('      verifierPrixEtMettreAJourRappel();\n      setInterval');
  assert.ok(a > 0 && b > a, 'tranche du flux de Pulse introuvable');
  return page.slice(a, b);
}

const TARIFS = (mois) => ['sp95', 'go', 'gnr'].map((c) => ({ id: 't-' + c, site: 'site-a', carburant: c, date_effet: mois + '-01', created_at: mois + '-01T10:00:00Z', prix_vente_par_litre: 1.6, prix_achat_par_litre: 1.3, source_type: 'saisie_manager', source_reference: 'prix-du-mois:' + mois }));
const CONFIG_OK = (mois) => ({ mois, sp: 1.7, go: 1.5, gnr: 1.2, maj_le: '2026-12-01T10:00:00Z' });

// Rejoue le flux. sc : { jour, tarifs, config, configErreur }. Rend { html, lecturesConfig, lecturesTarifs, nettoye }.
async function jouer(srcPage, srcModule, srcCarte, sc) {
  const journal = { config: 0, tarifs: 0 };
  const client = { from(table) {
    const e = { f: [] };
    const b = { select() { return b; }, eq(c, v) { e.f.push([c, v]); return b; }, lte(c, v) { e.f.push([c, '<=', v]); return b; }, gte() { return b; }, lt() { return b; }, in() { return b; }, order() { return b; }, limit() { return b; },
      maybeSingle() { return Promise.resolve(run(true)); }, then(ok, ko) { return Promise.resolve(run(false)).then(ok, ko); } };
    function run(unique) {
      if (table === 'station_config') { journal.config++; if (sc.configErreur) return { data: null, error: new Error('lecture refusée') }; return { data: { prix_carburants: sc.config || null }, error: null }; }
      if (table === 'carburant_tarifs_achat') { journal.tarifs++; return { data: (sc.tarifs || []).slice(), error: null }; }
      return { data: unique ? null : [], error: null };
    }
    return b; } };
  const html = { banniere: '', formulaire: '' };
  const elements = { banniereCarburants: { set innerHTML(v) { html.banniere = v; }, get innerHTML() { return html.banniere; } }, rappelPrixFormulaire: { set innerHTML(v) { html.formulaire = v; }, get innerHTML() { return html.formulaire; } } };
  const nav = { getElementById: (id) => elements[id] || null };
  const stockage = {}; let nettoye = 0;
  const localStorage = { getItem: (k) => stockage[k] || null, setItem: (k, v) => { stockage[k] = v; }, removeItem: (k) => { nettoye++; delete stockage[k]; } };
  const gl = { document: nav, localStorage };
  const base = Object.assign({}, gl);
  const sandbox = Object.assign({ console }, base); sandbox.window = sandbox; sandbox.globalThis = sandbox; vm.createContext(sandbox);
  [SRC.moteur, srcModule, SRC.config].forEach((s) => vm.runInContext(s, sandbox));
  vm.runInContext(srcCarte, sandbox);
  vm.runInContext(FN_JOUR + '\nglobalThis.nexusJourDansFuseau = nexusJourDansFuseau;', sandbox);
  // la carte réelle, sauf l'accrochage au DOM (brancher) et la feuille de style, qui exigent un navigateur
  const carteReelle = sandbox.NexusPrixDuMoisCarte;
  sandbox.NexusPrixDuMoisCarte = Object.assign({}, carteReelle, { brancher: () => ({}), injecterStyle: () => {} });
  sandbox.nexusClient = client; sandbox.employee = { site_id: 'site-a', id: 'emp-1' };
  sandbox.nexusFuseauSite = async () => 'America/Martinique';
  const [a, m, j] = sc.jour.split('-');
  const instant = new Date(Date.UTC(Number(a), Number(m) - 1, Number(j), 15, 0, 0));
  sandbox.Date = class extends Date { constructor(...x) { if (x.length) super(...x); else super(instant.getTime()); } static now() { return instant.getTime(); } };
  const corps = tranche(srcPage) + '\nreturn verifierPrixEtMettreAJourRappel;';
  const f = vm.runInContext('(function(){ const NexusPrixDuMois = globalThis.NexusPrixDuMois, NexusPrixDuMoisCarte = globalThis.NexusPrixDuMoisCarte, NexusStationConfig = globalThis.NexusStationConfig, document = globalThis.document, localStorage = globalThis.localStorage, nexusClient = globalThis.nexusClient, employee = globalThis.employee, nexusFuseauSite = globalThis.nexusFuseauSite, nexusJourDansFuseau = globalThis.nexusJourDansFuseau;\n' + corps + '\n})', sandbox);
  await f()();
  return { html, journal, nettoye };
}

const sansTexte = (h, t) => assert.ok(h.indexOf(t) < 0, 'ne doit pas contenir « ' + t + ' » : ' + h.slice(0, 200));
const avec = (h, t) => assert.ok(h.indexOf(t) >= 0, 'doit contenir « ' + t + ' » : ' + h.slice(0, 300));

function epreuves(srcPage, srcModule, srcCarte, srcParam) {
  const E = []; const t = (nom, f) => E.push([nom, f]);
  const J = '2026-12-30';
  t('1 : historique vide pour le mois et station_config du mois en cours : aucune demande de saisie, une ligne discrète de niveau 2', async () => {
    const r = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: TARIFS('2026-08'), config: CONFIG_OK('2026-12') });
    avec(r.html.banniere, "Prix de décembre 2026 enregistrés avant l'historique : ils seront archivés par la reprise des mois passés.");
    ['data-pdm-champ', 'rappelPrixFormulaire', '0 €', 'remise en cuve', 'Nexus Verify', 'Enregistrer'].forEach((x) => sansTexte(r.html.banniere + r.html.formulaire, x));
    avec(r.html.banniere, 'class="pdm-note"');
    assert.strictEqual(r.html.formulaire, '', 'aucun formulaire');
  });
  t('2 : les deux sources vides : demande de saisie, avec le texte « remise en cuve reste à 0 € »', async () => {
    const r = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: TARIFS('2026-08'), config: null });
    avec(r.html.banniere, 'la remise en cuve reste à 0 €'); sansTexte(r.html.banniere, 'enregistrés avant l\'historique');
    avec(r.html.formulaire, 'data-pdm-champ="sp:vente"');
  });
  t('3 : historique rempli : la carte est vidée, comme avant, et station_config n\'est même pas lue', async () => {
    const r = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: TARIFS('2026-12'), config: CONFIG_OK('2026-12') });
    assert.strictEqual(r.html.banniere, ''); assert.strictEqual(r.journal.config, 0); assert.ok(r.nettoye >= 1);
  });
  t('4 : station_config d\'un AUTRE mois : saisie demandée, texte « 0 € »', async () => {
    const r = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: TARIFS('2026-08'), config: CONFIG_OK('2026-11') });
    avec(r.html.banniere, 'la remise en cuve reste à 0 €'); avec(r.html.formulaire, 'data-pdm-champ');
  });
  t('4 bis : station_config du mois mais INCOMPLÈTE (un prix manque) : saisie demandée', async () => {
    const r = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: [], config: { mois: '2026-12', sp: 1.7, go: 1.5 } });
    avec(r.html.formulaire, 'data-pdm-champ');
  });
  t('4 ter : station_config illisible : on retombe sur la demande de saisie (comportement d\'avant)', async () => {
    const r = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: [], configErreur: true });
    avec(r.html.formulaire, 'data-pdm-champ'); avec(r.html.banniere, 'la remise en cuve reste à 0 €');
  });
  t('5 : en-tête « Prix du mois » ; « Rappel du 1ᵉʳ du mois » seulement le 1er du mois de la station', async () => {
    const autre = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: [], config: null });
    avec(autre.html.banniere, '>Prix du mois</div>'); avec(autre.html.banniere, 'class="conseiller-avatar" src="assets/avatar/nexus-avatar-96.png" srcset='); sansTexte(autre.html.banniere, 'Rappel du 1');
    const premier = await jouer(srcPage, srcModule, srcCarte, { jour: '2026-12-01', tarifs: [], config: null });
    avec(premier.html.banniere, 'Prix du mois \u00b7 Rappel du 1\u1d49\u02b3 du mois');
    const infoPremier = await jouer(srcPage, srcModule, srcCarte, { jour: '2026-12-01', tarifs: [], config: CONFIG_OK('2026-12') });
    avec(infoPremier.html.banniere, 'Rappel du 1\u1d49\u02b3 du mois');
  });
  t('6 : le mois de datation est écrit au-dessus du bouton (Pulse), y compris un jour de fin de mois', async () => {
    const r = await jouer(srcPage, srcModule, srcCarte, { jour: J, tarifs: [], config: null });
    avec(r.html.formulaire, 'Ces prix seront enregistrés pour <b>décembre 2026</b>.');
    assert.ok(r.html.formulaire.indexOf('data-pdm="mois-saisie"') < r.html.formulaire.indexOf('data-pdm="enregistrer"'), 'la ligne est avant le bouton');
    const fin = await jouer(srcPage, srcModule, srcCarte, { jour: '2026-12-31', tarifs: [], config: null });
    avec(fin.html.formulaire, 'pour <b>décembre 2026</b>');
  });
  t('6 bis : Paramètres Station passe aussi le mois de datation à la carte', () => { assert.ok(/rendre\(\{ actifs, transition: NexusPrixDuMois\.TRANSITION\.venteSeule, moisSaisie: jour \? jour\.slice\(0, 7\) : '' \}\)/.test(srcParam)); });
  t('7 : drapeau TRANSITION.ecrireStationConfig à faux : station_config n\'est plus une source, saisie demandée', async () => {
    const m = srcModule.replace('TRANSITION = { venteSeule: true, ecrireStationConfig: true }', 'TRANSITION = { venteSeule: true, ecrireStationConfig: false }');
    assert.notStrictEqual(m, srcModule);
    const r = await jouer(srcPage, m, srcCarte, { jour: J, tarifs: TARIFS('2026-08'), config: CONFIG_OK('2026-12') });
    avec(r.html.formulaire, 'data-pdm-champ'); assert.strictEqual(r.journal.config, 0);
  });
  t('8 : aucune écriture : le flux ne fait que des lectures (aucun insert, upsert, update, delete, rpc)', () => {
    const tr = tranche(srcPage); assert.ok(!/\.(insert|upsert|update|delete|rpc)\s*\(/.test(tr));
    assert.ok(!/\.(insert|upsert|update|delete|rpc)\s*\(/.test(srcCarte.slice(srcCarte.indexOf('function rendreRappel'), srcCarte.indexOf('function brancher'))));
  });
  return E;
}

async function jouerToutes(srcPage, srcModule, srcCarte, srcParam) {
  const echecs = [];
  for (const [nom, f] of epreuves(srcPage, srcModule, srcCarte, srcParam)) { try { await f(); } catch (e) { echecs.push(nom + ' : ' + String(e.message).split('\n')[0].slice(0, 200)); } }
  return echecs;
}

// ---------------------------------------------------------------- mesures Chromium (vraie feuille de style de Pulse)
function styles(h) { return (h.match(/<style[^>]*>[\s\S]*?<\/style>/g) || []).join('\n'); }
async function mesures(b, srcCarte) {
  const E = [];
  for (const theme of ['sombre', 'jour']) for (const w of [375, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    try {
      await p.setContent('<!doctype html><html lang="fr" data-theme="' + (theme === 'jour' ? 'jour' : 'sombre') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + styles(SRC.page) + '<style>' + JOUR_CSS + '</style></head><body><div class="phone"><div id="hote" style="padding:16px 20px"></div></div></body></html>');
      await p.addScriptTag({ content: SRC.moteur }); await p.addScriptTag({ content: SRC.module }); await p.addScriptTag({ content: srcCarte });
      const m = await p.evaluate(() => {
        NexusPrixDuMoisCarte.injecterStyle(document);
        const hote = document.getElementById('hote');
        const mesure = (avant) => {
          hote.innerHTML = NexusPrixDuMoisCarte.rendreRappel({ mois: '2026-12', premier: false, avantHistorique: avant });
          if (!avant) document.getElementById('rappelPrixFormulaire').innerHTML = NexusPrixDuMoisCarte.rendre({ actifs: {}, transition: true, moisSaisie: '2026-12' });
          const W = window.innerWidth; const n = (s) => hote.querySelector(s);
          const r = { scroll: document.documentElement.scrollWidth, W, debord: Array.from(hote.querySelectorAll('*')).filter((e) => e.getBoundingClientRect().right > W + 0.5).length };
          if (avant) { const l = n('[data-pdm="avant-historique"]'); const cs = getComputedStyle(l); r.taille = parseFloat(cs.fontSize); r.champs = hote.querySelectorAll('input').length; r.boutons = hote.querySelectorAll('button').length; r.texte = l.textContent; r.visible = l.getBoundingClientRect().height > 0; }
          else { const d = n('[data-pdm="mois-saisie"]').getBoundingClientRect(), bt = n('[data-pdm="enregistrer"]').getBoundingClientRect(); r.dateAvantBouton = d.bottom <= bt.top + 0.5; r.hauteurBouton = bt.height; r.texteDate = n('[data-pdm="mois-saisie"]').textContent; r.entete = n('[data-pdm="entete"]').textContent; }
          return r;
        };
        return { info: mesure(true), saisie: mesure(false) };
      });
      const nom = theme + ' · ' + w + ' px';
      E.push([nom, () => {
        assert.ok(m.info.scroll <= m.info.W && m.saisie.scroll <= m.saisie.W && m.info.debord === 0 && m.saisie.debord === 0, 'débordement');
        assert.ok(m.info.visible && m.info.taille <= 12 && m.info.champs === 0 && m.info.boutons === 0, 'ligne discrète : ' + JSON.stringify(m.info));
        assert.ok(m.saisie.dateAvantBouton && m.saisie.hauteurBouton >= 44, 'mois de datation avant le bouton, bouton de 44 px : ' + JSON.stringify(m.saisie));
        assert.strictEqual(m.saisie.texteDate, 'Ces prix seront enregistrés pour décembre 2026.'); assert.strictEqual(m.saisie.entete, 'Prix du mois');
      }]);
    } finally { await p.close(); }
  }
  return E;
}

const MUT = [
  ['M1 le mois de station_config n\'est plus comparé', 'module', "prixConfig.mois !== jour.slice(0, 7)", "false"],
  ['M2 un prix manquant ne gêne plus', 'module', "return v != null && v !== '' && isFinite(Number(v)) && Number(v) > 0;", "return true;"],
  ['M3 la page lit station_config même quand le drapeau de transition est à faux', 'page', "if (NexusPrixDuMois.TRANSITION.ecrireStationConfig && window.NexusStationConfig) {", "if (window.NexusStationConfig) {"],
  ['M4 « 1er du mois » vrai tous les jours', 'module', "/^\\d{4}-\\d{2}-01$/.test(jour)", "/^\\d{4}-\\d{2}-\\d{2}$/.test(jour)"],
  ['M5 la branche « prix avant l\'historique » est coupée', 'page', "if (NexusPrixDuMois.prixEnregistresAvantHistorique(configPrix, jour)) {", "if (false) {"],
  ['M6 la ligne discrète est remplacée par la demande de saisie', 'carte', "const corps = v.avantHistorique\n", "const corps = false\n"],
  ['M7 le rappel du 1er est toujours écrit', 'carte', "(v.premier ? ' \\u00b7 Rappel", "(true ? ' \\u00b7 Rappel"],
  ['M8 le rappel du 1er n\'est jamais écrit', 'carte', "(v.premier ? ' \\u00b7 Rappel", "(false ? ' \\u00b7 Rappel"],
  ['M9 l\'en-tête redevient « Rappel du 1er du mois »', 'carte', "const sous = 'Prix du mois' + (", "const sous = 'Rappel du 1\\u1d49\\u02b3 du mois' + ("],
  ['M10 le mois de datation n\'est plus écrit', 'carte', "(vue && vue.moisSaisie ?", "(false ?"],
  ['M11 le texte « 0 € » disparaît de la demande de saisie', 'carte', "<b>la remise en cuve reste à 0 €</b> dans Nexus Verify", "<b>la remise en cuve est suspendue</b> dans Nexus Verify"],
  ['M12 le mois n\'est pas transmis au rappel', 'page', "afficherRappelConseillerCarburants(actifs, jour);", "afficherRappelConseillerCarburants(actifs, null);"],
  ['M13 l\'historique rempli ne vide plus la carte (le flux continue vers station_config)', 'page', "            localStorage.removeItem(cleRappel);\n            return;\n          }\n          // PRIX-DU-MOIS-TRANSITION", "            localStorage.removeItem(cleRappel);\n          }\n          // PRIX-DU-MOIS-TRANSITION"],
  ['M14 l\'avatar du Conseiller n\'est plus rendu', 'carte', "(v.avatarHtml || '')", "('')"],
];

(async () => {
  const e0 = await jouerToutes(SRC.page, SRC.module, SRC.carte, SRC.param);
  assert.deepStrictEqual(e0, [], e0.join('\n'));
  console.log('OK ' + epreuves(SRC.page, SRC.module, SRC.carte, SRC.param).length + ' épreuves du flux de la carte (vrais modules, client simulé)');
  const b = pw ? await pw.chromium.launch() : null;
  try {
    if (b) {
      const ms = await mesures(b, SRC.carte); const ech = [];
      for (const [nom, f] of ms) { try { f(); } catch (e) { ech.push(nom + ' : ' + e.message.split('\n')[0]); } }
      assert.deepStrictEqual(ech, [], ech.join('\n')); console.log('OK mesures de la carte à 375 et 1 280 px, Jour et Nuit (' + ms.length + ' scènes)');
    } else { console.log('IGNORÉ : Playwright absent, mesures de Chromium non jouées (flux joué)'); console.log('::warning::test_prix_du_mois_transition_20261231.js : mesures Chromium ignorées, Playwright absent'); }
    const surv = [];
    for (const [nom, cible, avant, apres] of MUT) {
      const base = SRC[cible]; const n = base.split(avant).length - 1;
      assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
      const mu = base.replace(avant, apres);
      const echecs = await jouerToutes(cible === 'page' ? mu : SRC.page, cible === 'module' ? mu : SRC.module, cible === 'carte' ? mu : SRC.carte, SRC.param);
      let tue = echecs.length > 0;
      if (!tue && b && cible === 'carte') { const ms = await mesures(b, mu); for (const [, f] of ms) { try { f(); } catch (e) { tue = true; } } }
      if (!tue) surv.push(nom);
    }
    assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
    console.log('OK ' + MUT.length + ' mutants tués');
  } finally { if (b) await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
