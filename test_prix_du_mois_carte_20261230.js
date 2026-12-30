'use strict';
// PRIX-DU-MOIS-HISTORISES, lot A (#788) : la carte de saisie (nexus-prix-du-mois-carte.js) jouée dans Chromium, avec la feuille de
// style de la vraie page (Pulse, puis Paramètres Station) et les jetons Nuit et Jour de nexus-theme.js ; le câblage des deux pages ;
// la garde « aucun lecteur de prix_carburants de plus » (épreuves 15 et 16 de la fiche). Un mutant par règle.
// Client SIMULÉ en mémoire : aucune base réelle, aucun réseau. Valeurs fictives (Station A). Les mesures n'affirment que ce qui est lu.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
const CACHE_LECTURE = new Map(); // les mutants relisent tout l'arbre : une lecture par fichier suffit (l'arbre ne change pas pendant l'épreuve)
const lire = (f) => { if (!CACHE_LECTURE.has(f)) CACHE_LECTURE.set(f, fs.readFileSync(path.join(D, f), 'utf8')); return CACHE_LECTURE.get(f); };
// Sans navigateur (CI de non-régression : pas de Playwright), les épreuves de Chromium s'ignorent à voix haute ; les gardes statiques et leurs mutants tournent toujours.
let pw = null;
for (const cible of ['playwright', path.join(process.env.PLAYWRIGHT_DIR || '', 'node_modules', 'playwright')]) { try { pw = require(cible); break; } catch (e) { /* suivant */ } }
if (!pw) { try { pw = require(require('child_process').execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() + '/playwright'); } catch (e) { /* absent */ } }

const SRC = { carte: lire('nexus-prix-du-mois-carte.js'), module: lire('nexus-prix-du-mois.js'), moteur: lire('nexus-carburant-moteur.js'), auth: lire('nexus-auth.js'), theme: lire('nexus-theme.js') };
const PULSE = lire('NEXUS-App-v1.html');
const PARAM = lire('NEXUS-Parametres-Station-v1.html');
const JOUR_CSS = require('./nexus-theme.js').cssJour();
const FN_JOUR = /function nexusJourDansFuseau\(instant, fuseau\)\{[\s\S]*?\n\}\n/.exec(SRC.auth)[0];

const LECTEURS_PRIX_CARBURANTS = ['NEXUS-App-v1.html', 'NEXUS-Parametres-Station-v1.html', 'NEXUS-Verify-v1.html', 'nexus-carburant-donnees.js', 'nexus-carburant-moteur.js', 'nexus-prix-du-mois.js', 'nexus-station-config-lecture.js', 'nexus-tempo.js', 'nexus-verify-moteur.js'];
const PAGES_MOTEUR = ['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'NEXUS-Carburant-Reception-v1.html', 'NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Carburants-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Parametres-Station-v1.html', 'NEXUS-Rapport-v1.html', 'NEXUS-Releves-Piste-v1.html'];
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'nexus-lecture-code.js'];

// ------------------------------------------------------------------ garde statique
function statique(src, pulse, param, lireFichier) {
  const E = [];
  const t = (nom, f) => E.push([nom, f]);
  t('15 : aucun lecteur de station_config.prix_carburants de plus que la liste blanche (les lecteurs migrent au lot B)', () => {
    const trouves = fs.readdirSync(D).filter((f) => /\.(js|html)$/.test(f) && !/^test_/.test(f)).filter((f) => /prix_carburants/.test(f === 'NEXUS-App-v1.html' ? pulse : f === 'NEXUS-Parametres-Station-v1.html' ? param : lireFichier(f)));
    assert.deepStrictEqual(trouves.sort(), LECTEURS_PRIX_CARBURANTS.slice().sort());
    // Et le NOMBRE de lectures par fichier : un lecteur ajouté dans un fichier déjà listé est aussi refusé.
    const LECTURES = { 'NEXUS-Verify-v1.html': 1, 'nexus-carburant-donnees.js': 1, 'nexus-station-config-lecture.js': 1, 'nexus-tempo.js': 1 };
    LECTEURS_PRIX_CARBURANTS.forEach((f) => { const h = f === 'NEXUS-App-v1.html' ? pulse : f === 'NEXUS-Parametres-Station-v1.html' ? param : lireFichier(f); const n = (h.match(/select\([^)]*prix_carburants|\[[^\]]*'prix_carburants'[^\]]*\]/g) || []).length; assert.strictEqual(n, LECTURES[f] || 0, f + ' : ' + n + ' lecture(s) de prix_carburants'); });
  });
  t('16 : charte : ni alert( ni confirm( dans la carte, le module, ni dans le flux de prix des deux pages', () => {
    assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(src.carte) && !/\b(alert|confirm|prompt)\s*\(/.test(src.module));
    const bloc = (h, a, b) => h.slice(h.indexOf(a), h.indexOf(b));
    assert.ok(!/\balert\s*\(/.test(bloc(pulse, 'async function jourDeLaStationRappel', 'verifierPrixEtMettreAJourRappel();\n      setInterval')));
    assert.ok(!/\balert\s*\(/.test(bloc(param, 'async function initPrixCarburants', 'initPrixCarburants();')));
  });
  t('16 : le refus est un role="alert", le champ porte aria-invalid, le focus va au premier champ en défaut', () => {
    assert.ok(/class="pdm-err"[^>]*role="alert"/.test(src.carte)); assert.ok(src.carte.includes("setAttribute('aria-invalid', 'true')")); assert.ok(src.carte.includes('premier.focus()'));
    assert.ok(/min-height:44px/.test(src.carte));
  });
  t('10 : Pulse et Paramètres Station ne calculent plus le mois par l\'appareil ou UTC, et n\'écrivent plus station_config eux-mêmes', () => {
    [pulse, param].forEach((h) => { assert.ok(!/new Date\(\)\.toISOString\(\)\.slice\(0, 7\)/.test(h), 'mois UTC'); });
    assert.ok(!/function moisCourantISO/.test(param)); assert.ok(!/from\('station_config'\)\.upsert\(\s*\{ site: (siteId|employee\.site_id), prix_carburants/.test(pulse + param));
    assert.ok(!/prix_carburants = \{ mois/.test(pulse + param));
    assert.ok(pulse.includes('nexusFuseauSite(siteId)') && pulse.includes('NexusPrixDuMois.jourDeLaStation(new Date(), fuseau, nexusJourDansFuseau)'));
    assert.ok(param.includes('nexusFuseauSite(employee.site_id)') && param.includes('NexusPrixDuMois.jourDeLaStation(new Date(), fuseau, nexusJourDansFuseau)'));
  });
  t('Q4 : le rappel de Pulse se décide carburant par carburant sur l\'historique (duMois), pas sur station_config', () => {
    assert.ok(pulse.includes('NexusPrixDuMois.CLES.every(c => actifs[c] && actifs[c].duMois)'));
    assert.ok(!/prix\.mois === moisCourant/.test(pulse));
  });
  t('9 : aucun nom de personne écrit ou affiché par le flux de prix des deux pages', () => {
    assert.ok(!/maj_par/.test(src.module) && !/maj_par/.test(src.carte)); assert.ok(!/employee\.nom/.test(pulse.slice(pulse.indexOf('async function jourDeLaStationRappel'), pulse.indexOf('verifierPrixEtMettreAJourRappel();\n      setInterval'))));
    assert.ok(!/employee\.nom/.test(param.slice(param.indexOf('async function initPrixCarburants'), param.indexOf('initPrixCarburants();'))));
  });
  t('?v= : trois scripts nouveaux sur Pulse et Paramètres Station, après le moteur ; moteur au même suffixe sur les neuf pages', () => {
    [pulse, param].forEach((h) => {
      ['nexus-prix-du-mois.js', 'nexus-prix-du-mois-carte.js'].forEach((f) => assert.ok(new RegExp('<script defer src="' + f.replace(/\./g, '\\.') + '\\?v=[^"]+"></script>').test(h), f));
      assert.ok(h.indexOf('nexus-carburant-moteur.js?v=') < h.indexOf('nexus-prix-du-mois.js?v=') && h.indexOf('nexus-prix-du-mois.js?v=') < h.indexOf('nexus-prix-du-mois-carte.js?v='));
    });
    const suffixes = new Set(); PAGES_MOTEUR.forEach((f) => { const m = /src="nexus-carburant-moteur\.js\?v=([^"]+)"/.exec(f === 'NEXUS-App-v1.html' ? pulse : f === 'NEXUS-Parametres-Station-v1.html' ? param : lireFichier(f)); assert.ok(m, f); suffixes.add(m[1]); });
    assert.strictEqual(suffixes.size, 1, 'un seul suffixe pour le moteur : ' + Array.from(suffixes).join(', '));
  });
  t('gel : aucune page gelée ne charge ni ne cite les nouveaux modules', () => { GELEES.forEach((f) => { try { assert.ok(!/nexus-prix-du-mois|NexusPrixDuMois/.test(lireFichier(f)), f); } catch (e) { if (e.code !== 'ENOENT') throw e; } }); });
  t('lecture seule des réceptions et pas de migration : le module n\'écrit que carburant_tarifs_achat et station_config', () => {
    const ecrit = Array.from(src.module.matchAll(/from\('([a-z_]+)'\)\s*\.(insert|upsert|update|delete)/g)).map((m) => m[1] + ':' + m[2]);
    assert.deepStrictEqual(ecrit.sort(), ['carburant_tarifs_achat:insert', 'station_config:upsert']);
    assert.ok(!/\.rpc\s*\(/.test(src.module));
  });
  return E;
}

// ------------------------------------------------------------------ jeu navigateur
const CLIENT_PAGE = `
window.__journal = []; window.__charges = [];
window.fauxClient = function (tarifs, visites, lignes) {
  const T = { carburant_tarifs_achat: tarifs.slice(), carburant_reception_visites: visites || [], carburant_reception_visite_lignes: lignes || [] }; let n = 0;
  return { from(table) { const e = { op: 'select', f: [], o: [] };
    const b = { select(){return b}, eq(c,v){e.f.push(['eq',c,v]);return b}, in(c,v){e.f.push(['in',c,v]);return b}, lte(c,v){e.f.push(['lte',c,v]);return b}, gte(c,v){e.f.push(['gte',c,v]);return b}, lt(c,v){e.f.push(['lt',c,v]);return b}, neq(c,v){e.f.push(['neq',c,v]);return b},
      order(c,o){e.o.push([c,o&&o.ascending===false?-1:1]);return b}, limit(){return b}, insert(x){e.op='insert';e.x=x;return b}, upsert(x,o){e.op='upsert';e.x=x;return b}, update(x){e.op='update';return b},
      then(ok,ko){ return Promise.resolve(run()).then(ok,ko); } };
    function run(){ window.__journal.push(e.op + ':' + table); if (e.x) window.__charges.push(JSON.parse(JSON.stringify(e.x)));
      if (e.op === 'select') { let l = (T[table] || []).slice(); e.f.forEach(([k,c,v]) => { l = l.filter(r => k==='eq'? r[c]===v : k==='in'? v.includes(r[c]) : k==='lte'? r[c]<=v : k==='gte'? r[c]>=v : k==='neq'? r[c]!==v : r[c]<v); }); e.o.slice().reverse().forEach(([c,s]) => l.sort((a,z)=>(a[c]>z[c]?1:a[c]<z[c]?-1:0)*s)); return { data: l, error: null }; }
      if (e.op === 'insert') { const rows = (Array.isArray(e.x)?e.x:[e.x]).map(r => Object.assign({ id: 'n' + (++n), created_at: '2026-12-10T10:00:0' + n + 'Z' }, r)); T[table].push(...rows); return { data: rows, error: null }; }
      return { data: null, error: null }; }
    return b; } };
};`;
const AOUT = [['sp95', 1.30, 1.65], ['go', 1.18, 1.50], ['gnr', 0.95, 1.16]].map(([c, a, v]) => ({ id: 't-' + c, site: 'site-a', carburant: c, date_effet: '2026-08-01', created_at: '2026-08-01T10:00:00Z', prix_achat_par_litre: a, prix_vente_par_litre: v, source_type: 'saisie_manager' }));

function styles(h) { return (h.match(/<style[^>]*>[\s\S]*?<\/style>/g) || []).join('\n'); }
function documentDe(pageHtml, theme, corpsClasse) {
  return '<!doctype html><html lang="fr" data-theme="' + (theme === 'jour' ? 'jour' : 'sombre') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + styles(pageHtml)
    + '<style>' + JOUR_CSS + '</style></head><body><div class="phone"><div class="' + corpsClasse + '" id="hote" style="padding:16px 20px"></div></div></body></html>';
}

async function scenes(b, src, mesures) {
  const E = [];
  const ouvrir = async (pageHtml, theme, largeur, classeHote) => {
    const page = await b.newPage({ viewport: { width: largeur, height: 900 } });
    await page.setContent(documentDe(pageHtml, theme, classeHote));
    await page.addScriptTag({ content: SRC.moteur }); await page.addScriptTag({ content: src.module }); await page.addScriptTag({ content: src.carte });
    await page.addScriptTag({ content: CLIENT_PAGE + '\n' + FN_JOUR + '\nwindow.nexusJourDansFuseau = nexusJourDansFuseau;' });
    return page;
  };
  const monter = async (page, opts) => page.evaluate(async (o) => {
    const client = window.fauxClient(o.tarifs, o.visites, o.lignes);
    const actifs = await NexusPrixDuMois.chargerPrixALaDate(client, 'site-a', '2026-12-10');
    NexusPrixDuMoisCarte.injecterStyle(document);
    const hote = document.getElementById('hote'); hote.innerHTML = NexusPrixDuMoisCarte.rendre({ actifs, transition: o.transition !== false });
    window.__resultats = [];
    NexusPrixDuMoisCarte.brancher(hote, { module: NexusPrixDuMois, client, siteId: 'site-a', employeId: 'emp-1', obtenirFuseau: async () => o.fuseau === undefined ? 'America/Martinique' : o.fuseau,
      jourDansFuseau: window.nexusJourDansFuseau, maintenant: () => new Date(o.instant || '2026-12-10T15:00:00Z'), apres: (r) => window.__resultats.push(r.statut) });
    window.__journal.length = 0; window.__charges.length = 0;
  }, opts);
  const remplir = async (page, valeurs) => { for (const [id, v] of Object.entries(valeurs)) { await page.fill('#pdm-' + id, v); } };
  const PLEIN = { 'sp-vente': '1,712', 'sp-achat': '1,350', 'go-vente': '1,505', 'go-achat': '1,175', 'gnr-vente': '1,165', 'gnr-achat': '0,950' };
  const sans = (o, k) => { const c = Object.assign({}, o); delete c[k]; return c; };
  const attendreEtat = (page, texte) => page.waitForFunction((t) => (document.querySelector('[data-pdm="etat"]').textContent || '').includes(t), texte, { timeout: 1500 });

  const page = await ouvrir(PULSE, 'sombre', 390, 'conseiller-card');
  const dialogues = []; page.on('dialog', (d) => { dialogues.push(d.message()); d.dismiss(); });
  await monter(page, { tarifs: AOUT });
  E.push(['rendu : trois carburants, six champs étiquetés, mois précédent écrit en ambre sous chaque ligne, bouton « vente seulement » en transition', async () => {
    const r = await page.evaluate(() => ({ champs: document.querySelectorAll('[data-pdm-champ]').length, etiquettes: Array.from(document.querySelectorAll('[data-pdm-champ]')).every((i) => document.querySelector('label[for="' + i.id + '"]')), ambre: document.querySelectorAll('.pdm-prec.pdm-ambre').length, vs: !!document.querySelector('[data-pdm="vente-seule"]'), prec: document.querySelector('.pdm-prec').textContent }));
    assert.deepStrictEqual([r.champs, r.etiquettes, r.ambre, r.vs], [6, true, 3, true]); assert.ok(/Dernier mois enregistré : août 2026, vente 1,650, achat 1,300/.test(r.prec), r.prec);
  }]);
  E.push(['19 : le mois précédent sous le champ d\'achat montre les cinq décimales (1,92108), la vente trois ; champ d\'achat à cinq décimales, champ de vente à trois', async () => {
    const T5 = AOUT.map((l) => (l.carburant === 'sp95' ? Object.assign({}, l, { prix_achat_par_litre: 1.92108, prix_vente_par_litre: 2.075 }) : l));
    await monter(page, { tarifs: T5 });
    const r = await page.evaluate(() => ({ prec: document.querySelector('[data-carburant="sp"] .pdm-prec').textContent, pa: document.getElementById('pdm-sp-achat').placeholder, pv: document.getElementById('pdm-sp-vente').placeholder }));
    assert.ok(/vente 2,075, achat 1,92108/.test(r.prec), r.prec); assert.deepStrictEqual([r.pa, r.pv], ['0,00000', '0,000']);
    await monter(page, { tarifs: AOUT });
  }]);
  E.push(['5 : achat manquant : message visible SOUS le champ, role=alert, aria-invalid, focus sur le champ, rien n\'est écrit', async () => {
    await remplir(page, sans(PLEIN, 'go-achat')); await page.click('[data-pdm="enregistrer"]');
    await attendreEtat(page, 'Gasoil (GO)');
    const r = await page.evaluate(() => { const i = document.getElementById('pdm-go-achat'), e = document.getElementById('pdm-go-achat-err'); const ri = i.getBoundingClientRect(), re = e.getBoundingClientRect();
      return { invalide: i.getAttribute('aria-invalid'), role: e.getAttribute('role'), visible: !e.hidden && re.height > 0, texte: e.textContent, dessous: re.top >= ri.bottom - 1, focus: document.activeElement === i, ecrit: window.__journal.filter((x) => !x.startsWith('select')) }; });
    assert.deepStrictEqual([r.invalide, r.role, r.visible, r.dessous, r.focus, r.ecrit.length], ['true', 'alert', true, true, true, 0]); assert.ok(/prix/i.test(r.texte), r.texte);
  }]);
  E.push(['7 : variation de plus de 15 % : avertissement, bouton « Confirmer… », le second appui écrit (historique puis configuration)', async () => {
    await remplir(page, Object.assign({}, PLEIN, { 'go-vente': '1,900' })); await page.click('[data-pdm="enregistrer"]'); await attendreEtat(page, 'Appuyez de nouveau');
    let r = await page.evaluate(() => ({ bouton: document.querySelector('[data-pdm="enregistrer"]').textContent, avert: !document.querySelector('[data-pdm="avertissements"]').hidden, texte: document.querySelector('[data-pdm="avertissements"]').textContent, ecrit: window.__journal.filter((x) => !x.startsWith('select')).length }));
    assert.deepStrictEqual([r.bouton, r.avert, r.ecrit], ['Confirmer et enregistrer les prix du mois', true, 0]); assert.ok(/plus de 15 %/.test(r.texte));
    await page.click('[data-pdm="enregistrer"]'); await attendreEtat(page, 'Prix enregistrés');
    r = await page.evaluate(() => ({ ecrit: window.__journal.filter((x) => !x.startsWith('select')), res: window.__resultats })); assert.deepStrictEqual(r.ecrit, ['insert:carburant_tarifs_achat', 'upsert:station_config']); assert.deepStrictEqual(r.res, ['ok']);
  }]);
  E.push(['7 : modifier un champ après l\'avertissement annule la confirmation (le bouton redevient « Enregistrer »)', async () => {
    await monter(page, { tarifs: AOUT }); await remplir(page, Object.assign({}, PLEIN, { 'go-vente': '1,900' })); await page.click('[data-pdm="enregistrer"]'); await attendreEtat(page, 'Appuyez de nouveau');
    await page.fill('#pdm-go-vente', '1,550'); const t = await page.textContent('[data-pdm="enregistrer"]'); assert.strictEqual(t, 'Enregistrer les prix du mois'); assert.ok(await page.evaluate(() => document.querySelector('[data-pdm="avertissements"]').hidden));
  }]);
  E.push(['10 bis : fuseau absent : message visible dans la carte, rien n\'est lu ni écrit', async () => {
    await monter(page, { tarifs: AOUT, fuseau: null }); await remplir(page, PLEIN); await page.click('[data-pdm="enregistrer"]'); await attendreEtat(page, 'fuseau horaire');
    const r = await page.evaluate(() => ({ visible: document.querySelector('[data-pdm="etat"]').getBoundingClientRect().height > 0, ton: document.querySelector('[data-pdm="etat"]').getAttribute('data-ton'), j: window.__journal.length })); assert.deepStrictEqual([r.visible, r.ton, r.j], [true, 'erreur', 0]);
  }]);
  E.push(['10 : au 31/12 à 21 h heure de la station (01/01 01 h UTC), la ligne écrite porte le 1er décembre', async () => {
    await monter(page, { tarifs: AOUT, instant: '2027-01-01T01:00:00Z' }); await remplir(page, PLEIN); await page.click('[data-pdm="enregistrer"]'); await attendreEtat(page, 'Prix enregistrés');
    const r = await page.evaluate(() => window.__journal.filter((x) => !x.startsWith('select'))); assert.deepStrictEqual(r, ['insert:carburant_tarifs_achat', 'upsert:station_config']);
    const ch = await page.evaluate(() => window.__charges); assert.ok(ch[0].every((l) => l.date_effet === '2026-12-01' && l.source_reference === 'prix-du-mois:2026-12')); assert.strictEqual(ch[1].prix_carburants.mois, '2026-12');
  }]);
  E.push(['Q1 : « vente seulement » : l\'achat n\'est pas exigé, seule la configuration est écrite, le message dit que l\'historique n\'est pas mis à jour', async () => {
    await monter(page, { tarifs: AOUT }); await remplir(page, { 'sp-vente': '1,712', 'go-vente': '1,505', 'gnr-vente': '1,165' }); await page.click('[data-pdm="vente-seule"]'); await attendreEtat(page, 'Prix de vente enregistrés');
    const r = await page.evaluate(() => ({ ecrit: window.__journal.filter((x) => !x.startsWith('select')), etat: document.querySelector('[data-pdm="etat"]').textContent })); assert.deepStrictEqual(r.ecrit, ['upsert:station_config']); assert.ok(/historique n'est pas mis à jour/.test(r.etat));
  }]);
  E.push(['Q1 : hors transition, le bouton « vente seulement » n\'est pas rendu', async () => {
    await monter(page, { tarifs: AOUT, transition: false }); assert.strictEqual(await page.locator('[data-pdm="vente-seule"]').count(), 0);
  }]);
  E.push(['Q8 : « N réceptions de ce mois gardent le prix précédent » écrit après l\'enregistrement, en lecture seule', async () => {
    const visites = [{ id: 'v1', site: 'site-a', date_visite: '2026-12-05' }];
    const lignes = [{ id: 'l1', site: 'site-a', visite_id: 'v1', prix_achat_source_id: 't-go', prix_achat_override: false }, { id: 'l2', site: 'site-a', visite_id: 'v1', prix_achat_source_id: 't-sp95', prix_achat_override: false }];
    await monter(page, { tarifs: AOUT, visites, lignes }); await remplir(page, PLEIN); await page.click('[data-pdm="enregistrer"]'); await attendreEtat(page, 'Prix enregistrés');
    const r = await page.evaluate(() => ({ etat: document.querySelector('[data-pdm="etat"]').textContent, ecrit: window.__journal.filter((x) => !x.startsWith('select')) }));
    assert.ok(r.etat.includes('2 réceptions de ce mois gardent le prix précédent.'), r.etat); assert.deepStrictEqual(r.ecrit, ['insert:carburant_tarifs_achat', 'upsert:station_config']);
  }]);
  E.push(['16 : champs et boutons de 44 px au moins à 390 px', async () => {
    await monter(page, { tarifs: AOUT }); const h = await page.evaluate(() => Array.from(document.querySelectorAll('#hote input, #hote button')).map((e) => Math.round(e.getBoundingClientRect().height)));
    assert.ok(h.length >= 8 && Math.min(...h) >= 44, 'hauteurs : ' + h.join(','));
  }]);
  E.push(['16 : aucune boîte de dialogue native n\'a été ouverte pendant tous les scénarios', async () => { assert.deepStrictEqual(dialogues, []); }]);
  E.fermer = () => page.close();
  // Mesures de rendu : Pulse puis Paramètres Station, Nuit et Jour, 390 et 1 280 px (faits lus, aucun jugement).
  if (mesures) {
    for (const [nomPage, html, classe] of [['Pulse', PULSE, 'conseiller-card'], ['Paramètres Station', PARAM, 'card']]) for (const theme of ['sombre', 'jour']) for (const largeur of [390, 1280]) {
      E.push(['mesure ' + nomPage + ' ' + theme + ' ' + largeur + ' px : aucun débordement horizontal, champs et boutons de 44 px au moins, erreur et avertissement visibles', async () => {
        const p = await ouvrir(html, theme, largeur, classe); await monter(p, { tarifs: AOUT }); await remplir(p, Object.assign({}, PLEIN, { 'go-achat': '', 'gnr-vente': '0,500' })); await p.click('[data-pdm="enregistrer"]'); await p.waitForTimeout(150);
        const m = await p.evaluate(() => { const h = document.getElementById('hote').getBoundingClientRect(); const els = Array.from(document.querySelectorAll('#hote input, #hote button')).map((e) => e.getBoundingClientRect());
          const debord = Array.from(document.querySelectorAll('#hote *')).filter((e) => e.getBoundingClientRect().right > h.right + 0.5 && e.getBoundingClientRect().width > 0).length;
          return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, debord, minH: Math.min(...els.map((r) => r.height)), minW: Math.min(...Array.from(document.querySelectorAll('#hote button')).map((e) => e.getBoundingClientRect().width)), erreur: !document.getElementById('pdm-go-achat-err').hidden, couleurTexte: getComputedStyle(document.querySelector('.pdm-nom')).color, fond: getComputedStyle(document.body).backgroundColor }; });
        assert.ok(m.scrollW <= m.innerW, 'défilement horizontal : ' + m.scrollW + ' > ' + m.innerW); assert.strictEqual(m.debord, 0); assert.ok(m.minH >= 44, 'hauteur minimale ' + m.minH); assert.ok(m.erreur);
        mesures.push({ page: nomPage, theme, largeur, hauteurMin: Math.round(m.minH), largeurBoutonMin: Math.round(m.minW), scrollW: m.scrollW, innerW: m.innerW, debord: m.debord, texte: m.couleurTexte, fond: m.fond });
        await p.close();
      }]);
    }
  }
  return E;
}

async function jouer(b, src, mesures) {
  const echecs = []; const E = await scenes(b, src, mesures);
  for (const [nom, f] of E) { try { await f(); } catch (e) { echecs.push(nom + ' : ' + String(e.message).split('\n')[0].slice(0, 200)); } }
  await E.fermer();
  return echecs;
}

const MUTANTS = [
  ['16 le refus perd role="alert"', 'carte', '<div class="pdm-err" id="pdm-\' + c + \'-\' + nom + \'-err" role="alert" hidden></div>', '<div class="pdm-err" id="pdm-\' + c + \'-\' + nom + \'-err" hidden></div>'],
  ['16 aria-invalid retiré', 'carte', "if (el) { el.setAttribute('aria-invalid', 'true'); premier = premier || el; }", "if (el) { premier = premier || el; }"],
  ['16 focus non déplacé', 'carte', "if (premier) premier.focus();", ""],
  ['16 message sous le champ retiré', 'carte', "if (err) { err.textContent = er.message; err.hidden = false; }", ""],
  ['16 champ de 44 px ramené à 30', 'carte', "min-height:44px; padding:8px 10px;", "min-height:30px; padding:2px 4px;"],
  ['16 bouton de 44 px ramené à 30', 'carte', ".pdm-bouton{min-height:44px;", ".pdm-bouton{min-height:30px;"],
  ['16 alert( natif réintroduit', 'carte', "etat(r.message, 'erreur'); return r;\n      }\n      if (r.statut === 'confirmation')", "alert(r.message); etat(r.message, 'erreur'); return r;\n      }\n      if (r.statut === 'confirmation')"],
  ['7 le bouton ne devient pas « Confirmer »', 'carte', "confirmation = true; bEnreg.textContent = LIBELLE_CONFIRMER;", "confirmation = true;"],
  ['7 la confirmation survit à la modification', 'carte', "champs.forEach((el) => el.addEventListener('input', () => { reinitialiserConfirmation(); }));", ""],
  ['7 la confirmation n\'est pas transmise', 'carte', "textes: lireTextes(), mode, confirme: confirmation,", "textes: lireTextes(), mode, confirme: false,"],
  ['Q1 le bouton « vente seulement » est toujours rendu', 'carte', "(vue && vue.transition ? '<button type=\"button\" class=\"pdm-bouton\" data-pdm=\"vente-seule\">'", "(true ? '<button type=\"button\" class=\"pdm-bouton\" data-pdm=\"vente-seule\">'"],
  ['Q8 l\'avertissement des réceptions n\'est pas écrit', 'carte', "if (r.receptionsPrixPrecedent > 0) txt +=", "if (false) txt +="],
  ['10 bis le fuseau n\'est pas demandé à la page', 'carte', "const fuseau = await deps.obtenirFuseau();", "const fuseau = 'America/Martinique';"],
  ['10 le mois est celui de la page (appareil)', 'carte', "instant: deps.maintenant(), fuseau,", "instant: deps.maintenant(), fuseau: null,"],
  ['19 achat précédent affiché au millième', 'carte', "(champ === 'achat' ? Number(x).toFixed(5).replace(/0{1,2}$/, '') : Number(x).toFixed(3))", "Number(x).toFixed(3)"],
  ['rendu : le mois précédent n\'est plus écrit en ambre', 'carte', "'<div class=\"pdm-prec pdm-ambre\">Dernier mois enregistré : '", "'<div class=\"pdm-prec\">Dernier mois enregistré : '"],
];
const MUTANTS_STATIQUES = [
  ['15 un lecteur de plus de station_config.prix_carburants', 'param', "async function initPrixCarburants() {", "async function initPrixCarburants() {\n    await nexusClient.from('station_config').select('prix_carburants');"],
  ['16 alert( natif dans le flux de Paramètres Station', 'param', "async function initPrixCarburants() {", "async function initPrixCarburants() {\n    alert('x');"],
  ['10 mois UTC dans Pulse', 'pulse', "return NexusPrixDuMois.jourDeLaStation(new Date(), fuseau, nexusJourDansFuseau);", "return new Date().toISOString().slice(0, 7);"],
  ['10 mois de l\'appareil dans Paramètres Station', 'param', "const jour = NexusPrixDuMois.jourDeLaStation(new Date(), fuseau, nexusJourDansFuseau);", "const jour = new Date().toISOString().slice(0, 7) + '-01';"],
  ['Q4 rappel décidé sur station_config', 'pulse', "if (NexusPrixDuMois.CLES.every(c => actifs[c] && actifs[c].duMois)) {", "if (actifs.sp95 && actifs.sp95.vente) {"],
  ['9 nom de personne dans la saisie de Pulse', 'pulse', "employeId: employee.id,", "employeId: employee.nom,"],
  // Les suffixes sont lus dans l'arbre testé : la CI les réécrit à la construction.
  ['?v= du module retiré sur Pulse', 'pulse', 'nexus-prix-du-mois.js?v=' + /nexus-prix-du-mois\.js\?v=([^"]+)"/.exec(PULSE)[1], 'nexus-prix-du-mois.js'],
  ['?v= du moteur différent sur Paramètres Station', 'param', 'nexus-carburant-moteur.js?v=' + /nexus-carburant-moteur\.js\?v=([^"]+)"/.exec(PARAM)[1], 'nexus-carburant-moteur.js?v=zz-different'],
  ['module qui écrit les réceptions', 'module', "let receptions = null;", "let receptions = null; await ctx.client.from('carburant_reception_visite_lignes').update({}).eq('site', ctx.siteId);"],
];

(async () => {
  const b = pw ? await pw.chromium.launch() : null;
  const mesures = [];
  try {
    const lireFichier = lire;
    const st = statique(SRC, PULSE, PARAM, lireFichier);
    for (const [nom, f] of st) { f(); console.log('OK ' + nom); }
    if (!b) console.log('IGNORÉ : Playwright absent, épreuves de Chromium non jouées (gardes statiques jouées)');
    else { const e0 = await jouer(b, SRC, mesures); assert.deepStrictEqual(e0, [], e0.join('\n'));
    console.log('OK ' + (await scenes(b, SRC, null)).length + ' épreuves de la carte dans Chromium (+ ' + mesures.length + ' mesures)');
    mesures.forEach((m) => console.log('MESURE ' + JSON.stringify(m))); }
    const survivants = [];
    // Mutants en mémoire, indépendants : joués par lots de treize pour tenir sous le délai de 30 s du lanceur de la suite.
    const liste = b ? MUTANTS : [];
    for (let i = 0; i < liste.length; i += 13) {
      await Promise.all(liste.slice(i, i + 13).map(async ([nom, cible, avant, apres]) => {
        const base = SRC[cible]; const n = base.split(avant).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
        const src2 = Object.assign({}, SRC, { [cible]: base.replace(avant, apres) });
        const tue = (await jouer(b, src2, null)).length > 0; if (!tue) survivants.push(nom);
      }));
    }
    for (const [nom, cible, avant, apres] of MUTANTS_STATIQUES) {
      const base = cible === 'pulse' ? PULSE : cible === 'param' ? PARAM : SRC[cible]; const n = base.split(avant).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
      const m = base.replace(avant, apres);
      let tue = false; try { statique(cible === 'module' ? Object.assign({}, SRC, { module: m }) : SRC, cible === 'pulse' ? m : PULSE, cible === 'param' ? m : PARAM, lireFichier).forEach(([, f]) => { try { f(); } catch (e) { tue = true; } }); } catch (e) { tue = true; }
      if (!tue) survivants.push(nom);
    }
    assert.deepStrictEqual(survivants, [], 'mutants survivants : ' + survivants.join(' | '));
    console.log('OK ' + ((b ? MUTANTS.length : 0) + MUTANTS_STATIQUES.length) + ' mutants tués');
  } finally { if (b) await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
