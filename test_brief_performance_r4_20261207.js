// Refonte Brief R4 : composant « Performance » (instruction Guardian 7466945309, fiche validée 7467037830).
// Modèle pur (vm, vrais moteurs), tendance contre un calcul de référence, hauteur constante sur toutes les combinaisons,
// aucun texte hors du graphique, aucune valeur absente rendue en zéro, périodes désactivées selon l'historique, câblage de la page.
// Sans Playwright : les épreuves de navigateur sont SKIP (sortie 0).
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { chromium = null; } }
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
let n = 0; const ok = m => { n++; console.log('  ok   ' + m); };

// ---- Jeu de données : 5 mois pleins, mois en cours partiel, trous, marge avec deux mois non mesurés -------------------------------------
const EXCLU = '2026-12-06';
const decaler = (iso, k) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
function jours(base, pas, trous) { const r = []; for (let i = 1; i <= 170; i++) { const date = decaler(EXCLU, -i); if (date < '2026-07-01') break; if (trous && trous(i, date)) continue; r.push({ date, valeur: base + ((i * 37) % 23) * pas + (170 - i) * pas / 10 }); } return r; }
const trousEpars = (i, date) => date >= '2026-11-26' && date <= '2026-11-28' || i === 12;
function donnees(variante) {
  if (variante === 'vide') return { litres: [], boutique: [], fdj: [], marge: [], erreurs: {} };
  if (variante === 'erreur') return { litres: [], boutique: [], fdj: [], marge: [], erreurs: { audits: true, fdj: true, marge: true } };
  return {
    litres: jours(5200, 40, trousEpars), boutique: jours(3100, 55, trousEpars), fdj: jours(1500, 20, null),
    marge: [{ mois: '2026-07', etat: 'mesure', taux: 0.241, joursCouverts: 31, joursDuMois: 31 }, { mois: '2026-08', etat: 'partiel', taux: 0.248, joursCouverts: 23, joursDuMois: 31 },
      { mois: '2026-11', etat: 'partiel', taux: 0.264, joursCouverts: 21, joursDuMois: 30 }],
    erreurs: {},
  };
}
function contexte() {
  const g = { console: { log() {}, error() {}, warn() {} } }; g.window = g; g.globalThis = g; vm.createContext(g);
  ['nexus-tempo.js', 'nexus-marge-officielle.js', 'nexus-brief-evolution.js', 'nexus-brief-performance.js'].forEach(f => vm.runInContext(lire(f), g));
  return g;
}
const G = contexte(), P = G.NexusPerformance, E = G.NexusBriefEvolution, T = G.NexusTempo;
const MOD = variante => JSON.parse(JSON.stringify(P.modele(donnees(variante), EXCLU, T)));
const M = MOD('plein');

// ---- 1. Séries : aucune valeur nouvelle, aucun zéro pour une valeur absente ----------------------------------------------------------
(function () {
  const men = E.mensuel(T, donnees('plein'), EXCLU, 6);
  const litres = men.series.find(s => s.id === 'litres').mois, marge = men.series.find(s => s.id === 'marge').mois;
  M.secteurs.carb.periodes['6m'].pts.forEach((p, i) => assert.strictEqual(p.v, litres[i].valeur, 'carburants mensuel = moteur, mois ' + i));
  M.secteurs.marge.periodes['6m'].pts.forEach((p, i) => assert.strictEqual(p.v, marge[i].valeur === null ? null : marge[i].valeur * 100, 'marge mensuelle = taux officiel × 100, mois ' + i));
  const q = E.serieQuotidienne('litres', donnees('plein').litres, EXCLU).points;
  M.secteurs.carb.periodes['40j'].pts.forEach((p, i) => assert.strictEqual(p.v, q[i].valeur, 'jour ' + i));
  ok('chaque valeur du modèle vient d\'une série du moteur (litres, FDJ, boutique, marge officielle), sans nouveau calcul');
  Object.values(M.secteurs).forEach(s => Object.values(s.periodes).forEach(per => {
    const lots = per.series ? per.series.map(x => x.pts) : [per.pts];
    lots.forEach(pts => pts.forEach(p => { if (p.etat === 'non_mesure' || p.etat === 'insuffisant') assert.strictEqual(p.v, null, 'une valeur absente reste null, jamais 0'); else assert.ok(p.v === null || Number.isFinite(p.v)); }));
  }));
  assert.ok(M.secteurs.marge.periodes['6m'].pts.some(p => p.etat === 'non_mesure'), 'le jeu contient bien des mois sans résultat');
  assert.ok(M.secteurs.carb.periodes['40j'].pts.some(p => p.etat === 'non_mesure'), 'le jeu contient bien des jours sans mesure');
  ok('mois ou jour sans mesure : v = null et état non_mesure, jamais zéro ni interpolation');
})();

// ---- 2. Périodes désactivées selon l'historique et la source -----------------------------------------------------------------------
(function () {
  const dis = (s, p, mod) => (mod || M).secteurs[s].periodes[p].raison;
  ['carb', 'bout', 'marge', 'fdj', 'indice'].forEach(s => assert.ok(/6 mois d'historique/.test(dis(s, '12m')), '12 mois désactivé, raison : ' + s));
  assert.ok(/mensuelle du CA boutique/.test(dis('bout', '3m')) && /mensuelle du CA boutique/.test(dis('bout', '6m')), 'CA boutique : pas de série mensuelle');
  assert.strictEqual(dis('bout', '40j'), null);
  assert.ok(/pas de valeur par jour/.test(dis('marge', '40j')), 'marge : pas de valeur par jour');
  assert.ok(/mois/.test(dis('indice', '40j')));
  ['carb', 'fdj'].forEach(s => ['40j', '3m', '6m'].forEach(p => assert.strictEqual(dis(s, p), null, s + ' ' + p + ' actif')));
  assert.strictEqual(dis('marge', '3m'), null); assert.strictEqual(dis('marge', '6m'), null);
  assert.strictEqual(dis('indice', '3m'), null); assert.strictEqual(dis('indice', '6m'), null);
  const v = MOD('vide');
  ['carb', 'bout', 'fdj'].forEach(s => assert.strictEqual(dis(s, '40j', v), 'Aucune mesure sur cette période.', s + ' sans donnée : désactivé'));
  assert.strictEqual(dis('carb', '6m', v), 'Aucune mesure sur cette période.');
  assert.strictEqual(dis('indice', '6m', v), 'Aucune mesure sur cette période.');
  const er = MOD('erreur');
  ['carb', 'bout', 'fdj', 'marge'].forEach(s => ['40j', '3m', '6m'].forEach(p => { const r = dis(s, p, er); if (r) assert.ok(/non mesuré|Lecture impossible|pas de valeur|Pas de série|mensuelle|Aucune/.test(r)); }));
  assert.ok(/Lecture impossible/.test(dis('carb', '6m', er)) && /Lecture impossible/.test(dis('marge', '6m', er)), 'lecture en échec : dit, jamais zéro');
  ok('périodes désactivées avec leur raison : 12 mois, CA boutique mensuel, marge par jour, indice par jour, historique vide, lecture en échec');
})();

// ---- 3. Tendance : moindres carrés contre un calcul de référence --------------------------------------------------------------------
(function () {
  const reference = pts => { // formule à deux moyennes, indépendante de l'implémentation (pas de sommes croisées)
    const m = pts.filter(p => p.v !== null); const mx = m.reduce((a, p) => a + p.i, 0) / m.length, my = m.reduce((a, p) => a + p.v, 0) / m.length;
    const sxy = m.reduce((a, p) => a + (p.i - mx) * (p.v - my), 0), sxx = m.reduce((a, p) => a + (p.i - mx) ** 2, 0);
    return { pente: sxy / sxx, origine: my - (sxy / sxx) * mx };
  };
  const fixture = [[0, 10], [1, 12], [2, 11], [4, 15], [5, 16], [9, 21]].map(([i, v]) => ({ i, v }));
  const t = P.tendance(fixture), r = reference(fixture);
  assert.ok(t.ok && Math.abs(t.pente - r.pente) < 1e-9 && Math.abs(t.origine - r.origine) < 1e-9, 'pente et origine égales à la référence');
  assert.strictEqual(t.i0, 0); assert.strictEqual(t.i1, 9, 'tracée de la première à la dernière mesure, jamais prolongée');
  assert.ok(Math.abs(t.v1 - (r.origine + r.pente * 9)) < 1e-9);
  // droite exacte : y = 3x + 7 avec trous
  const droite = [0, 1, 3, 4, 8].map(i => ({ i, v: 3 * i + 7 })).concat([{ i: 2, v: null }, { i: 5, v: null }]);
  const td = P.tendance(droite); assert.ok(Math.abs(td.pente - 3) < 1e-9 && Math.abs(td.origine - 7) < 1e-9, 'les trous ne comptent pas');
  assert.strictEqual(P.tendance([{ i: 0, v: 1 }, { i: 1, v: 2 }]).ok, false);
  assert.strictEqual(P.tendance([{ i: 0, v: 1 }, { i: 1, v: null }, { i: 2, v: 2 }]).n, 2, 'une valeur absente n\'est pas une mesure');
  assert.strictEqual(P.tendance([]).ok, false);
  // sur le jeu : la pente affichée pour Carburants 6 mois est celle de la référence sur les points mesurés
  const pts = M.secteurs.carb.periodes['6m'].pts, tt = P.tendance(pts), rr = reference(pts);
  assert.ok(Math.abs(tt.pente - rr.pente) < 1e-9);
  assert.ok(/^tendance [+−]\d/.test(P.phrasePente(M.secteurs.carb, 'mois', tt)) && /par mois$/.test(P.phrasePente(M.secteurs.carb, 'mois', tt)));
  assert.ok(/ L par mois$/.test(P.phrasePente(M.secteurs.carb, 'mois', { pente: 45 }).replace(/ /g, ' ')));
  assert.ok(/ pt par mois$/.test(P.phrasePente(M.secteurs.marge, 'mois', { pente: 0.3 }).replace(/ /g, ' ')));
  assert.ok(/par jour$/.test(P.phrasePente(M.secteurs.fdj, 'jour', { pente: 12 })));
  ok('tendance : pente et origine égales à la référence, trous ignorés, 3 mesures minimum, bornée à la première et à la dernière mesure');
})();

// ---- 4. Synthèse : quatre boîtes, évolution publiée par Brief (aucun calcul local) -----------------------------------------------------
(function () {
  const s = P.synthese(M, 'carb', '6m', null, null);
  assert.strictEqual(s.boites.length, 4);
  assert.strictEqual(JSON.stringify(s.boites.map(b => b.l)), JSON.stringify(['Dernière période mesurée', 'Dernière période complète', 'Évolution comparable', 'Objectif officiel']));
  assert.strictEqual(s.boites[3].v, 'aucun'); assert.strictEqual(s.boites[3].s, 'non posé');
  // Évolution : celle de la carte Z2, telle quelle, quelle que soit la période affichée ; sans lecture publiée : « non publiée ».
  const pub = { carb: { valeur: '+8,2 %', libelle: 'en volume sur 7 jours', periode: '' }, fdj: { valeur: '\u22123,1 %', libelle: 'de chiffre d\'affaires sur 7 jours', periode: '30/11 \u2192 06/12' } };
  ['40j', '3m', '6m'].forEach(per => { const b = P.synthese(M, 'carb', per, null, pub).boites[2]; assert.strictEqual(b.v, '+8,2 %'); assert.strictEqual(b.s, 'en volume sur 7 jours'); });
  const f = P.synthese(M, 'fdj', '6m', null, pub).boites[2]; assert.strictEqual(f.v, '\u22123,1 %'); assert.strictEqual(f.s, 'de chiffre d\'affaires sur 7 jours \u00b7 30/11 \u2192 06/12');
  ['marge', 'bout'].forEach(id => { const b = P.synthese(M, id, id === 'bout' ? '40j' : '6m', null, pub).boites[2]; assert.strictEqual(b.v, 'non publiée', id + ' : aucun moteur ne publie'); assert.strictEqual(b.s, 'aucun moteur ne la publie'); });
  assert.strictEqual(P.synthese(M, 'carb', '6m', null, null).boites[2].v, 'non publiée');
  assert.ok(P.synthese(M, 'indice', '6m', null, pub).indice, 'indice : une seule note');
  const o = P.synthese(M, 'carb', '6m', { carb: { valeur: 6000, libelle: 'objectif 2026' } }, null).boites[3]; assert.ok(/6.000 L\/jour|6\s000 L\/jour/.test(o.v.replace(/\u00a0/g, ' ')) && o.s === 'objectif 2026', 'objectif lu tel quel : ' + o.v);
  const src = lire('nexus-brief-performance.js').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/formaterEvolution|function evolution\(|Non comparable/.test(src), 'aucun rapport de deux moyennes calculé dans le composant');
  // La page lit l'évolution de la carte Z2 (même regex, même libellé, même période) et ne publie rien pour la marge.
  const i0 = PAGE.indexOf('  function evolutionsPubliees('); let d = 0, k = PAGE.indexOf('{', i0); for (let q = k; q < PAGE.length; q++) { if (PAGE[q] === '{') d++; else if (PAGE[q] === '}' && --d === 0) { k = q + 1; break; } }
  const ctx = {}; vm.createContext(ctx); vm.runInContext(PAGE.slice(i0, k) + '\nthis.f = evolutionsPubliees;', ctx);
  const brief = { axes: [
    { id: 'carburants', lecture: { performance: { texte: '+8,2 % en volume sur 7 jours', chiffre: null, total: { periode: '' } } } },
    { id: 'commerce', lecture: { performance: { texte: '\u22123,1 % de chiffre d\'affaires par rapport \u00e0 la p\u00e9riode comparable', chiffre: null, total: { periode: '10/11 \u2192 30/11' } } } },
    { id: 'marge', lecture: { performance: { texte: 'taux', chiffre: '26,4 %', reference: 'objectif 25 %' } } },
    { id: 'fdj', lecture: { performance: { texte: null, chiffre: null } } } ] };
  const r = JSON.parse(JSON.stringify(ctx.f(brief)));
  assert.deepStrictEqual(r, { carb: { valeur: '+8,2 %', libelle: 'en volume sur 7 jours', periode: '' }, bout: { valeur: '\u22123,1 %', libelle: 'de chiffre d\'affaires par rapport \u00e0 la p\u00e9riode comparable', periode: '10/11 \u2192 30/11' } }, 'marge (chiffre) et FDJ (sans lecture) : rien de publié');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.f(null))), {});
  ok('synthèse : évolution reprise de la carte Z2 (libellé et période du moteur), « non publiée » sans lecture, aucun rapport calculé dans le composant');
})();

// ---- 5. Câblage de la page et feuille ----------------------------------------------------------------------------------------------
(function () {
  const css = lire('nexus-brief-performance.css');
  assert.ok(PAGE.indexOf('nexus-brief-performance.css') > 0 && PAGE.indexOf('nexus-brief-performance.js') > PAGE.indexOf('nexus-brief-evolution.js'), 'feuille liée, script après nexus-brief-evolution.js');
  const re = PAGE.slice(PAGE.indexOf('  function renderEvolution()'), PAGE.indexOf('  // Objectifs et potentiel (lot E)'));
  assert.ok(/NexusPerformance\.modele\(/.test(re) && /NexusPerformance\.monter\(/.test(re), 'la page monte le composant');
  assert.ok(!/NexusBriefEvolution\.rendre\(/.test(re), 'plus de trois courbes ni de « Direction sur 6 mois »');
  assert.strictEqual((re.match(/NexusBriefEvolution\.charger\(/g) || []).length, 1, 'une seule lecture, inchangée : aucune requête de plus');
  assert.ok(!/nexusClient|\.from\(|\.rpc\(|fetch\(/.test(lire('nexus-brief-performance.js').replace(/^\s*\/\/.*$/gm, '')), 'le composant n\'a aucun accès réseau');
  ['--t-carb', '--t-bout', '--t-marge', '--t-fdj', '--t-tendance'].forEach(t => assert.ok(css.includes(t + ':'), t + ' défini dans la feuille du composant'));
  const attendu = { nuit: ['#2ea3bd', '#9a86f5', '#c09030', '#2fae7a', '#f5d90a'], jour: ['#0a84a3', '#4f46e5', '#b7861f', '#10805a', '#c2410c'] };
  const bloc = (css.match(/:root\{[^}]*\}/) || [''])[0], blocJ = (css.match(/:root\[data-theme="jour"\]\{[^}]*\}/) || [''])[0];
  attendu.nuit.forEach(c => assert.ok(bloc.includes(c), 'Nuit ' + c)); attendu.jour.forEach(c => assert.ok(blocJ.includes(c), 'Jour ' + c));
  const horsJetons = css.replace(/:root\{[^}]*\}/, '').replace(/:root\[data-theme="jour"\]\{[^}]*\}/, '');
  ['#2ea3bd', '#9a86f5', '#c09030', '#2fae7a', '#f5d90a', '#0a84a3', '#4f46e5', '#b7861f', '#10805a', '#c2410c'].forEach(c => assert.ok(!horsJetons.includes(c), 'teinte de secteur écrite en dur hors des jetons : ' + c));
  const js = lire('nexus-brief-performance.js').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/#[0-9a-f]{6}\b/i.test(js), 'aucune couleur en dur dans le script');
  ok('page : feuille et script liés dans l\'ordre, une seule lecture, aucun réseau dans le composant, jetons --t-* aux teintes validées, aucune teinte en dur');
})();

// ---- 5b. R4-b : un seul titre de rubrique, légende de la courbe ---------------------------------------------------------------------
(function () {
  const titres = [...PAGE.matchAll(/rubrique\('([^']+)'/g)].map(m => m[1].toLowerCase());
  assert.ok(titres.length >= 5 && titres.includes('objectifs et potentiel'), 'rubriques lues dans le gabarit');
  const dups = [...PAGE.matchAll(/<h2 class="section-title"[^>]*><span>([^<]+)<\/span>/g)].map(m => m[1].toLowerCase()).filter(t => titres.includes(t));
  assert.deepStrictEqual(dups, [], 'aucun en-tête de section ne répète le titre de sa rubrique : ' + dups.join(', '));
  const f = PAGE.slice(PAGE.indexOf('  function renderObjectifsPotentiel()'), PAGE.indexOf('  // Ajoute « Sert l'));
  assert.ok(/id="objectifsBrief"/.test(f) && !/section-title/.test(f), 'section Objectifs sans second titre');
  const js = lire('nexus-brief-performance.js');
  assert.ok(js.includes("'pas de point : non mesuré'") && js.includes("'pas de barre : non mesuré'"), 'légende : « pas de point » en courbe, « pas de barre » en histogramme');
  ok('un seul titre « Objectifs et potentiel » ; légende de la courbe « pas de point : non mesuré »');
})();

// ---- 6. Navigateur ----------------------------------------------------------------------------------------------------------------------
const styles = (PAGE.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
function harnais() {
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="nexus-theme.js"></script>' + styles +
    '<link rel="stylesheet" href="nexus-brief-performance.css"><style>body{display:block}.phone{width:100%;max-width:none}</style></head><body><div class="phone"><div id="c"></div></div>' +
    ['nexus-tempo.js', 'nexus-marge-officielle.js', 'nexus-brief-evolution.js', 'nexus-brief-performance.js'].map(f => '<script src="' + f + '"></script>').join('') +
    '<script>window.MODELE = ' + JSON.stringify(P.modele(donnees('plein'), EXCLU, T)) + '; window.inst = NexusPerformance.monter(document.getElementById("c"), window.MODELE, { evolutions: { carb: { valeur: \'+8,2 %\', libelle: \'en volume sur 7 jours\', periode: \'\' }, fdj: { valeur: \'+14,6 %\', libelle: \'de chiffre d\\\'affaires sur 7 jours\', periode: \'\' } } });</script></body></html>';
}
(async () => {
  if (!chromium) { console.log('SKIP — Playwright indisponible : épreuves de navigateur non jouées'); console.log(`\n${n} vérifications passées (navigateur non joué)`); return; }
  const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0].replace(/^\//, '')); if (u === 'p') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(harnais()); }
    const f = path.join(D, u); if (!f.startsWith(D) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript'); res.end(fs.readFileSync(f)); }).listen(0);
  await new Promise(r => srv.once('listening', r)); const port = srv.address().port;
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); srv.close(); return; }
  const CAPT = process.env.CAPTURES_R4 || '';
  for (const th of ['sombre', 'jour']) for (const w of [375, 1210, 1920]) {
    const p = await nav.newPage({ viewport: { width: w, height: w < 600 ? 900 : 1000 } });
    await p.addInitScript(t => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, th);
    const erreurs = []; p.on('pageerror', e => erreurs.push(e.message)); await p.goto(`http://localhost:${port}/p`); await p.waitForTimeout(450);
    const r = await p.evaluate(() => {
      const el = document.getElementById('c'), cadre = () => el.querySelector('.perf-cadre'), sorties = [], hauteurs = new Set(), larg = new Set();
      const secteurs = ['carb', 'bout', 'marge', 'fdj', 'indice'], periodes = ['40j', '3m', '6m', '12m'];
      let combos = 0;
      for (const s of secteurs) for (const per of periodes) for (const mode of ['barres', 'courbe']) for (const tendance of [true, false]) for (const detail of [false, true]) {
        window.inst.choisir({ secteur: s, periode: per, mode, tendance, detail });
        const c = cadre(), svg = el.querySelector('.perf-svg'); combos++;
        hauteurs.add(c.offsetHeight); larg.add(c.offsetWidth);
        const box = svg.getBoundingClientRect(), vb = svg.viewBox && svg.viewBox.baseVal;
        // aucun texte du graphique hors du cadre du graphique
        el.querySelectorAll('.perf-svg text').forEach(t => { const b = t.getBoundingClientRect(); if (b.width && (b.left < box.left - 0.5 || b.right > box.right + 0.5 || b.top < box.top - 0.5 || b.bottom > box.bottom + 0.5)) sorties.push([s, per, mode, t.textContent, Math.round(b.left - box.left), Math.round(box.right - b.right), Math.round(b.top - box.top), Math.round(box.bottom - b.bottom)].join('|')); });
        // aucun texte tronqué ni rogné dans le cadre
        c.querySelectorAll('.perf-v,.perf-s,.perf-l,.perf-legende,.perf-titre').forEach(t => { if (t.scrollWidth > t.clientWidth + 1) sorties.push(['rogné', s, per, mode, t.className, t.textContent.slice(0, 40), t.scrollWidth, t.clientWidth].join('|')); });
        c.querySelectorAll('.perf-legende,.perf-synth,.perf-boite,.perf-tete,.perf-commandes').forEach(t => { if (t.scrollHeight > t.clientHeight + 1) sorties.push(['rogné en hauteur', s, per, mode, t.className, t.scrollHeight, t.clientHeight].join('|')); });
        if (c.scrollWidth > c.clientWidth + 1) sorties.push(['cadre déborde', s, per, mode, c.scrollWidth, c.clientWidth].join('|'));
        if (document.documentElement.scrollWidth > innerWidth + 1) sorties.push(['page déborde', s, per, mode].join('|'));
      }
      window.inst.choisir({ secteur: 'carb', periode: '6m', mode: 'barres', tendance: true, detail: false });
      return { combos, hauteurs: [...hauteurs], largeurs: [...larg], sorties };
    });
    assert.strictEqual(r.hauteurs.length, 1, `${th} ${w} : hauteur du cadre constante sur ${r.combos} combinaisons : ${r.hauteurs}`);
    assert.deepStrictEqual(r.sorties, [], `${th} ${w} : texte hors du graphique ou rogné : ${r.sorties.slice(0, 6).join(' ; ')}`);
    assert.deepStrictEqual(erreurs, [], 'erreurs de page : ' + erreurs.join(' ; '));
    if (w >= 1210) assert.strictEqual(r.hauteurs[0], 380, 'hauteur du bureau : 380 px');
    ok(`${th} ${w} px : ${r.combos} combinaisons secteur × période × mode × tendance × détail, cadre ${r.hauteurs[0]} px constant, aucun texte hors graphique`);
    // Aucun zéro rendu pour une valeur absente : barres comptées = valeurs mesurées ; trou ou « non mesuré » sinon
    const z = await p.evaluate(() => {
      const res = [];
      for (const s of ['carb', 'bout', 'marge', 'fdj']) for (const per of ['40j', '3m', '6m']) {
        const pr = window.MODELE.secteurs[s].periodes[per]; if (pr.raison) continue;
        window.inst.choisir({ secteur: s, periode: per, mode: 'barres', tendance: false });
        const mesures = pr.pts.filter(x => x.v !== null).length, barres = document.querySelectorAll('#c .perf-barre').length;
        const absents = pr.pts.filter(x => x.v === null).length, mots = [...document.querySelectorAll('#c .perf-svg text')].filter(t => /non mesuré|insuffisant/.test(t.textContent)).length;
        window.inst.choisir({ mode: 'courbe' });
        const traits = document.querySelectorAll('#c .perf-ligne').length, points = document.querySelectorAll('#c .perf-pt').length;
        res.push({ s, per, mesures, barres, absents, mots, traits, points, d: (document.querySelector('#c .perf-ligne') || {}).getAttribute ? document.querySelector('#c .perf-ligne').getAttribute('d') : '' });
      }
      return res;
    });
    z.forEach(x => {
      assert.strictEqual(x.barres, x.mesures, `${th} ${w} ${x.s} ${x.per} : une barre par valeur mesurée, aucune pour un absent`);
      if (x.per !== '40j') assert.strictEqual(x.mots, x.absents, `${th} ${w} ${x.s} ${x.per} : « non mesuré » dit pour chaque absent`);
      if (x.per !== '40j') assert.strictEqual(x.points, x.mesures, `${th} ${w} ${x.s} ${x.per} : un point par valeur mesurée en courbe`);
      assert.ok(!/NaN/.test(x.d));
    });
    ok(`${th} ${w} px : barres = valeurs mesurées, « non mesuré » pour chaque mois absent, aucun zéro, aucun NaN`);
    // Mois partiels hachurés, mois complets pleins (barres) ; point creux pour un mois partiel (courbe) ; deux montages sans collision d'identifiant
    const h = await p.evaluate(() => {
      const res = [], dbl = [];
      for (const s of ['carb', 'marge', 'fdj']) for (const per of ['3m', '6m']) {
        const pr = window.MODELE.secteurs[s].periodes[per]; if (pr.raison) continue;
        window.inst.choisir({ secteur: s, periode: per, mode: 'barres', tendance: false });
        const bars = [...document.querySelectorAll('#c .perf-barre')], fills = bars.map(b => getComputedStyle(b).fill);
        const part = pr.pts.filter(x => x.etat === 'partiel').length, comp = pr.pts.filter(x => x.etat === 'mesure').length;
        const ids = [...document.querySelectorAll('#c .perf-svg pattern')].map(x => x.id), refs = fills.filter(f => /^url\(/.test(f));
        const resolu = refs.every(f => { const m = /#([^")]+)/.exec(f); return m && ids.includes(m[1]); });
        window.inst.choisir({ mode: 'courbe' });
        const creux = document.querySelectorAll('#c .perf-pt-creux').length;
        res.push({ s, per, part, comp, hach: refs.length, pleins: fills.length - refs.length, resolu, creux, haché: bars.filter(b => b.classList.contains('perf-partiel')).length });
      }
      return res;
    });
    h.forEach(x => {
      assert.strictEqual(x.hach, x.part, `${th} ${w} ${x.s} ${x.per} : chaque mois partiel est hachuré (${x.hach} sur ${x.part})`);
      assert.strictEqual(x.pleins, x.comp, `${th} ${w} ${x.s} ${x.per} : chaque mois complet est plein`);
      assert.ok(x.resolu, `${th} ${w} ${x.s} ${x.per} : la référence url(#…) pointe un motif existant`);
      assert.strictEqual(x.creux, x.part, `${th} ${w} ${x.s} ${x.per} : un point creux par mois partiel en courbe`);
    });
    assert.ok(h.some(x => x.part > 0 && x.comp > 0), 'le jeu contient des mois partiels et des mois complets');
    ok(`${th} ${w} px : mois partiels hachurés, mois complets pleins, point creux en courbe, motifs résolus`);

    // Couleurs de la charte
    const coul = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); return ['--t-carb', '--t-bout', '--t-marge', '--t-fdj', '--t-tendance'].map(k => cs.getPropertyValue(k).trim()); });
    assert.deepStrictEqual(coul, th === 'jour' ? ['#0a84a3', '#4f46e5', '#b7861f', '#10805a', '#c2410c'] : ['#2ea3bd', '#9a86f5', '#c09030', '#2fae7a', '#f5d90a'], 'teintes ' + th);
    // Interactions : méthode, plein écran + Échap, valeurs détaillées, période désactivée avec sa raison
    await p.evaluate(() => window.inst.choisir({ secteur: 'carb', periode: '6m', mode: 'barres', tendance: true, detail: false }));
    const inter = await p.evaluate(async () => {
      const q = s => document.querySelector(s), out = {};
      out.raison12 = q('[data-p="12m"]').title; out.dis12 = q('[data-p="12m"]').disabled;
      q('[data-act="info"]').click(); out.info = !q('.perf-info').hidden; q('[data-act="info"]').click();
      const h0 = q('.perf-cadre').offsetHeight; q('[data-act="detail"]').click(); out.detail = !q('.perf-detail').hidden; out.hDetail = q('.perf-cadre').offsetHeight === h0; out.lignes = q('.perf-detail').querySelectorAll('tbody tr').length; q('[data-act="detail"]').click();
      q('[data-act="plein"]').click(); await new Promise(r => setTimeout(r, 80)); out.plein = q('.perf').classList.contains('perf-plein');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await new Promise(r => setTimeout(r, 80)); out.ferme = !q('.perf').classList.contains('perf-plein') && !document.querySelector('.perf-voile');
      window.inst.choisir({ secteur: 'bout', periode: '6m' }); out.bascule = q('[data-p="40j"]').getAttribute('aria-pressed'); out.periodeApres = window.inst.etat.periode;
      window.inst.choisir({ secteur: 'indice', periode: '6m', mode: 'barres' }); out.indiceCourbe = !document.querySelector('#c .perf-barre') && !!document.querySelector('#c .perf-ligne'); out.indiceTend = document.querySelector('#c .perf-tend');
      window.inst.choisir({ secteur: 'carb', periode: '6m', mode: 'barres', tendance: true });
      out.obj = q('.perf-objectifs-b').getAttribute('aria-disabled') + '|' + q('.perf-objectifs-etat').textContent;
      return out;
    });
    assert.ok(inter.dis12 && /6 mois d'historique/.test(inter.raison12), '12 mois grisé avec sa raison en infobulle');
    assert.ok(inter.info && inter.detail && inter.hDetail && inter.lignes === 6, 'méthode, valeurs détaillées (hors cadre mesuré : hauteur inchangée)');
    assert.ok(inter.plein && inter.ferme, 'plein écran puis Échap');
    assert.strictEqual(inter.periodeApres, '40j', 'CA boutique : la période se replie sur 40 jours, seule disponible'); assert.strictEqual(inter.bascule, 'true');
    assert.ok(inter.indiceCourbe && inter.indiceTend === null, 'indice : toujours une courbe, sans tendance');
    assert.strictEqual(inter.obj, 'true| · aucun posé', 'objectifs : grisé « aucun posé »');
    ok(`${th} ${w} px : méthode, valeurs détaillées sans changer la hauteur, plein écran fermé par Échap, repli de période, indice en courbe sans tendance, objectifs « aucun posé »`);
    // Tendance : droite pointillée entre première et dernière mesure, légende avec la pente
    const td = await p.evaluate(() => { window.inst.choisir({ secteur: 'carb', periode: '6m', mode: 'barres', tendance: true }); const l = document.querySelector('#c .perf-svg .perf-tend'), dash0 = getComputedStyle(l).strokeDasharray, coul0 = getComputedStyle(l).stroke, g = document.querySelector('#c .perf-legende').textContent;
      window.inst.choisir({ secteur: 'bout', periode: '40j', tendance: true }); const l2 = !!document.querySelector('#c .perf-svg .perf-tend');
      window.inst.choisir({ secteur: 'marge', periode: '3m', tendance: true }); const g3 = document.querySelector('#c .perf-legende').textContent, l3 = !!document.querySelector('#c .perf-svg .perf-tend');
      return { trait: !!l, dash: dash0, couleur: coul0, g, l2, g3, l3 }; });
    assert.ok(td.trait && /7/.test(td.dash) && /tendance [+−]/.test(td.g) && /par mois/.test(td.g), 'tendance dessinée, pointillée, pente dans la légende : ' + td.g);
    assert.ok(td.l2, 'CA boutique sur 40 jours : tendance tracée'); assert.ok(!td.l3 && /il en faut 3/.test(td.g3), 'marge sur 3 mois : moins de 3 mesures, dit tel quel : ' + td.g3);
    ok(`${th} ${w} px : tendance pointillée avec sa pente, « il en faut 3 » sous 3 mesures`);
    // R4-b : la tendance ne barre aucune valeur écrite (boîte réelle de l'étiquette contre le segment tracé)
    for (const lg of (w === 375 ? [375, 652, 1210] : [w])) {
      await p.setViewportSize({ width: lg, height: 1000 }); await p.waitForTimeout(120);
      const cx = await p.evaluate(() => {
        const sorties = []; let verifies = 0, deplaces = 0;
        for (const s of ['carb', 'marge', 'fdj']) for (const per of ['3m', '6m']) for (const mode of ['barres', 'courbe']) {
          if (window.MODELE.secteurs[s].periodes[per].raison) continue;
          window.inst.choisir({ secteur: s, periode: per, mode, tendance: true, detail: false });
          const l = document.querySelector('#c .perf-svg .perf-tend'); if (!l) continue;
          const x1 = +l.getAttribute('x1'), y1 = +l.getAttribute('y1'), x2 = +l.getAttribute('x2'), y2 = +l.getAttribute('y2');
          document.querySelectorAll('#c .perf-svg .perf-etq').forEach(t => {
            const b = t.getBBox(); verifies++;
            for (let k = 0; k <= 400; k++) { const px = x1 + (x2 - x1) * k / 400, py = y1 + (y2 - y1) * k / 400;
              if (px >= b.x - 1 && px <= b.x + b.width + 1 && py >= b.y - 1 && py <= b.y + b.height + 1) { sorties.push([s, per, mode, t.textContent, Math.round(px), Math.round(py)].join('|')); break; } }
            if (b.y < 0 || b.y + b.height > document.querySelector('#c .perf-svg').viewBox.baseVal.height) sorties.push(['hors cadre', s, per, mode, t.textContent].join('|'));
          });
        }
        return { sorties, verifies };
      });
      assert.deepStrictEqual(cx.sorties, [], `${th} ${lg} : tendance sur une valeur écrite : ${cx.sorties.slice(0, 4).join(' ; ')}`);
      assert.ok(cx.verifies > 30, 'étiquettes vérifiées : ' + cx.verifies);
      ok(`${th} ${lg} px : ${cx.verifies} étiquettes, aucune barrée par la tendance, aucune hors du cadre`);
    }
    await p.setViewportSize({ width: w, height: w < 600 ? 900 : 1000 }); await p.waitForTimeout(120);
    if (CAPT) {
      fs.mkdirSync(CAPT, { recursive: true });
      for (const [s, per, mode, nom] of [['carb', '6m', 'barres', 'carburants-6m-barres'], ['carb', '40j', 'barres', 'carburants-40j'], ['marge', '6m', 'courbe', 'marge-6m-courbe'], ['indice', '6m', 'courbe', 'indice-6m']]) {
        await p.evaluate(a => window.inst.choisir({ secteur: a[0], periode: a[1], mode: a[2], tendance: true, detail: false }), [s, per, mode]); await p.waitForTimeout(450);
        await (await p.$('.perf')).screenshot({ path: path.join(CAPT, `${nom}-${th}-${w}.png`) });
      }
    }
    await p.close();
  }
  await nav.close(); srv.close();
  console.log(`\n${n} vérifications passées`);
})().catch(e => { console.error('ÉCHEC : ' + (e && e.message || e)); process.exit(1); });
