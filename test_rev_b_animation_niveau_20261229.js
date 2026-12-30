// REV-B animation du niveau des cuves : NEXUS-Carburants-Pilotage-v1.html, zone « Situation aujourd'hui » (fiche docs/conception/rev-b-animation-fiche.md, GO code de Guardian 8190296314).
// Règles : à l'ouverture, pourcentage, litres et jauge sont à leur valeur réelle tout de suite ; après un relevé qui change, les trois passent ensemble de l'ancienne valeur
// à la nouvelle en 450 ms au plus ; si les trois ne peuvent pas rester cohérents, résultat direct ; mouvement réduit : aucun mouvement.
// Méthode : les fonctions de la page sont EXTRAITES du vrai source (avec leurs règles CSS) et rejouées dans Chromium avec page.clock (aucune horloge d'exécution, aucune
// dépendance à origin/production). Un mutant par cas : chaque épreuve est rejouée sur une copie MUTILÉE du source et doit rougir. Valeurs fictives (« Station A (fictive) »).
// T1b (apparition douce de la carte) n'est PAS écrite : Q3 est tranchée « non ». T10 (aucun fichier partagé touché) se lit au diff de la PR, pas dans un test (un test ne lit pas les refs git).
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const PAGE = fs.readFileSync(path.join(__dirname, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8');
let nbOk = 0, nbMutants = 0;
const ok = (l) => { nbOk++; console.log('OK : ' + l); };

function muter(src, de, vers) {
  const n = src.split(de).length - 1;
  if (n !== 1) throw new Error('ancre de mutant absente ou non unique (' + n + ') : ' + de.slice(0, 70));
  return src.replace(de, () => vers);
}
function fonction(src, nom) {
  const i = src.indexOf('  function ' + nom + '(');
  if (i < 0) throw new Error('fonction absente : ' + nom);
  return src.slice(i, src.indexOf('\n  }\n', i) + 5);
}
function bloc(src) {
  const a = src.indexOf('  const NIVEAUX_MONTRES');
  const b = src.indexOf('  function renderSituation(');
  if (a < 0 || b < a) throw new Error('bloc animation absent');
  return src.slice(a, b);
}
function css(src) {
  return src.split('\n').filter(l => /^  \.(carb-bar-piste|carb-bar-remplissage|carb-bar-marqueur)\{/.test(l)).join('\n');
}
function page(src) {
  const fmt = src.split('\n').find(l => l.startsWith('  function fmtL('));
  const js = fmt + '\n' + fonction(src, 'htmlNiveauCuve') + bloc(src) + `
    window.rendre = function (liste) {
      var zone = document.getElementById('zone');
      zone.innerHTML = liste.map(function (n) { return '<div class="carte" data-niveau-cle="' + n.cle + '">' + htmlNiveauCuve(n.pct, n.theo == null ? null : n.theo, n.litres, '#09f') + '<span class="ecart">' + (n.ecart || '') + '</span></div>'; }).join('');
      animerNiveaux(zone, liste);
    };
    window.lire = function () {
      return [].map.call(document.querySelectorAll('.carte'), function (c) {
        var b = c.querySelector('.carb-bar-remplissage'), m = c.querySelector('.carb-bar-marqueur'), g = c.querySelector('.carb-bloc-niveau'), box = c.getBoundingClientRect();
        return { cle: c.getAttribute('data-niveau-cle'), pct: (c.querySelector('.carb-pct-num') || {}).textContent, litres: (c.querySelector('.carb-litres') || {}).textContent,
          large: b ? b.style.width : null, trans: b ? getComputedStyle(b).transitionDuration : null, repere: m ? m.style.left : null, ecart: c.querySelector('.ecart').textContent,
          label: g ? g.getAttribute('aria-label') : null, masque: !!c.querySelector('.carb-pct2[aria-hidden="true"]'), texte: c.querySelector('.carb-bloc-niveau').textContent.replace(/\\s+/g, ' '),
          lh: box.height, lw: box.width };
      });
    };`;
  return '<!doctype html><meta charset="utf-8"><style>.carb-bar-piste{height:6px;width:200px;position:relative;overflow:hidden}\n' + css(src) + '\n.carte{width:240px}</style><div id="zone"></div><script>' + js + '</script>';
}

// Une cuve fictive : capacité 20 000 L ; pct est une fraction, litres = pct x capacité (cohérent) sauf cas voulu.
const CAP = 20000;
const cuve = (cle, p, o) => Object.assign({ cle: cle, pct: p, litres: p == null ? null : Math.round(p * CAP), cap: CAP, theo: 0.5, ecart: '+12 L' }, o || {});
const num = (t) => parseInt(String(t).replace(/\D/g, ''), 10);

let browser = null;
async function jouer(src, etapes, opt) {
  opt = opt || {};
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  if (opt.reduit) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.clock.install({ time: 0 });
  await p.setContent(page(src));
  await p.clock.pauseAt(10000); // horloge figée : seules les images que le test déroule existent
  if (opt.reduit) await p.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const traces = [];
  for (const e of etapes) {
    if (e.rendre) { await p.evaluate((l) => window.rendre(l), e.rendre); traces.push({ t: 0, v: await p.evaluate(() => window.lire()) }); }
    if (e.attendre) { let t = 0; const pas = e.pas || 16; while (t < e.attendre) { await p.clock.runFor(pas); t += pas; traces.push({ t: t, v: await p.evaluate(() => window.lire()) }); } }
    if (e.js) await p.evaluate(e.js);
    if (e.reduit) { await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    if (e.un) { await p.clock.runFor(16); traces.push({ t: 16, v: await p.evaluate(() => window.lire()) }); }
  }
  await ctx.close();
  return traces;
}
const APRES = (traces, depuis) => traces.slice(depuis);

async function epreuve(nom, scenario, verif, mutants) {
  const e0 = await scenario(PAGE).then(verif).then(() => null, (e) => e);
  assert.strictEqual(e0, null, nom + ' : rouge sur le vrai source : ' + (e0 && e0.message));
  const rouges = await Promise.all(mutants.map(async ([libelle, mut]) => {
    try { await verif(await scenario(mut(PAGE))); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; return [libelle, true]; }
    return [libelle, false];
  }));
  rouges.forEach(([libelle, rouge]) => { assert(rouge, nom + ' : le mutant « ' + libelle + ' » n\'est PAS détecté'); nbMutants++; });
  ok(nom + ' (' + mutants.length + ' mutant' + (mutants.length > 1 ? 's' : '') + ')');
}

// Mutants communs, ancres uniques dans la page.
const M = {
  depart90: (s) => muter(s, "    const p = Math.round(100 * (c.av.pct + (c.ap.pct - c.av.pct) * e));", "    const p = Math.round(100 * (c.av.pct + (c.ap.pct - c.av.pct) * e)); if (e === 0) { c.av = { pct: c.ap.pct * 0.9, litres: c.ap.litres * 0.9, cap: c.ap.cap }; }"),
  transitionCss: (s) => muter(s, "border-radius:4px;} /* REV-B animation", "border-radius:4px; transition:width 1s cubic-bezier(.22,1,.36,1);} /* REV-B animation"),
  duree1000: (s) => muter(s, "return Math.min(450, d);", "return d === 450 ? 1000 : Math.min(450, d);"),
  sansLitres: (s) => muter(s, "    c.elLitres.textContent = fmtL(l);\n", "    if (e === 1) c.elLitres.textContent = fmtL(l);\n"),
  sansPct: (s) => muter(s, "    c.elPct.textContent = String(p);\n", "    if (e === 1) c.elPct.textContent = String(p);\n"),
  sansJauge: (s) => muter(s, "    c.elBarre.style.width = p + '%';\n", "    if (e === 1) c.elBarre.style.width = p + '%';\n"),
  courbeLineaire: (s) => muter(s, "niveauxEcrire(c, 1 - Math.pow(1 - Math.max(0, t), 3));", "niveauxEcrire(c, Math.max(0, t)); c.elLitres.textContent = fmtL(c.av.litres + (c.ap.litres - c.av.litres) * (1 - Math.pow(1 - Math.max(0, t), 3)));"),
  rebond: (s) => muter(s, "niveauxEcrire(c, 1 - Math.pow(1 - Math.max(0, t), 3));", "niveauxEcrire(c, 1 + 0.3 * Math.sin(Math.min(t, 1) * 6.283) * (1 - t));"),
  finArrondie: (s) => muter(s, "    const p = Math.round(100 * (c.av.pct + (c.ap.pct - c.av.pct) * e));", "    const p = Math.floor(100 * (c.av.pct + (c.ap.pct - c.av.pct) * e)) - (e === 1 ? 1 : 0);"),
  toujoursAnimer: (s) => muter(s, "      if (Math.round(100 * av.pct) === Math.round(100 * ap.pct) && Math.round(av.litres) === Math.round(ap.litres)) return;\n", ""),
  memoireMorte: (s) => muter(s, "      NIVEAUX_MONTRES[ap.cle] = { pct: ap.pct, litres: ap.litres, cap: ap.cap };\n", "      NIVEAUX_MONTRES[ap.cle] = { pct: 0.9 * ap.pct, litres: 0.9 * ap.litres, cap: ap.cap };\n"),
  sansCapacite: (s) => muter(s, " || av.cap !== ap.cap) return;", ") return;"),
  sansAbsent: (s) => muter(s, "if (!anime || !niveauMesure(av) || !niveauMesure(ap)", "if (!anime"),
  absentEnZero: (s) => muter(s, "function niveauMesure(n) { return !!n && n.pct != null && n.litres != null && n.cap > 0; }", "function niveauMesure(n) { return !!n && n.cap > 0; }"),
  sansCoherence: (s) => muter(s, "      if (!niveauCoherent(av) || !niveauCoherent(ap)) return;\n", ""),
  sansReduit: (s) => muter(s, "const anime = !niveauxMouvementReduit() && !document.hidden;", "const anime = !document.hidden;"),
  sansCache: (s) => muter(s, "const anime = !niveauxMouvementReduit() && !document.hidden;", "const anime = !niveauxMouvementReduit();"),
  reduitIgnoreEnCours: (s) => muter(s, "const fin = niveauxMouvementReduit() || document.hidden;", "const fin = false;"),
  repereBouge: (s) => muter(s, "    c.elBarre.style.width = p + '%';\n", "    c.elBarre.style.width = p + '%'; c.elBarre.nextElementSibling.style.left = p + '%';\n"),
  ecartBouge: (s) => muter(s, "    c.elBarre.style.width = p + '%';\n", "    c.elBarre.style.width = p + '%'; c.elBarre.closest('.carte').querySelector('.ecart').textContent = p + ' L';\n"),
  carteDeborde: (s) => muter(s, "    c.elLitres.textContent = fmtL(l);\n", "    c.elLitres.textContent = fmtL(l) + ' ' + 'x '.repeat(40);\n"),
  labelFin: (s) => muter(s, 'aria-label="Niveau : ${pctStock != null ? Math.round(pctStock * 100) + \' %, \' : \'\'}', 'aria-label="Niveau : ${pctStock != null ? 0 + \' %, \' : \'\'}'),
  sansMasque: (s) => muter(s, "      c.elPct.parentNode.setAttribute('aria-hidden', 'true');\n", ""),
  masqueRestant: (s) => muter(s, "    c.elPct.parentNode.removeAttribute('aria-hidden');\n", ""),
  bouclesMultiples: (s) => muter(s, "    NIVEAUX_EN_COURS = [];\n    const anime", "    NIVEAUX_EN_COURS = [];\n    window.__encore = 1;\n    const anime")
};

async function main() {
  let chromium;
  try { chromium = require('playwright').chromium; } catch (e) { try { chromium = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch (e2) { chromium = null; } }

  // ---- T9, T10b, T11 : gardes de source (toujours exécutées) ----
  const garde = (nom, verif, mutants) => {
    verif(PAGE);
    mutants.forEach(([l, m]) => { let r = false; try { verif(m(PAGE)); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; r = true; } assert(r, nom + ' : mutant non détecté : ' + l); nbMutants++; });
    ok(nom + ' (' + mutants.length + ' mutant' + (mutants.length > 1 ? 's' : '') + ')');
  };
  const nbKeyframes = (PAGE.match(/@keyframes/g) || []).length;
  garde('T9 : aucun @keyframes ni animation: ajouté par le lot (la page en compte ' + nbKeyframes + ', comme avant le lot ; aucune règle animation: sur les cartes de niveau)', (s) => {
    assert.strictEqual((s.match(/@keyframes/g) || []).length, nbKeyframes, 'nombre de @keyframes');
    assert(!/\.carb-(bar|pct|litres|carte2)[^{]*\{[^}]*animation\s*:/.test(s), 'animation: sur le niveau');
  }, [
    ['@keyframes ajouté', (s) => s.replace('  .carb-bar-remplissage{', '  @keyframes zz{from{opacity:0}to{opacity:1}}\n  .carb-bar-remplissage{')],
    ['animation sur la jauge', (s) => muter(s, '  .carb-bar-remplissage{height:100%;', '  .carb-bar-remplissage{animation:zz 1s; height:100%;')]
  ]);
  garde('T10b : la page ne charge ni nexus-reveal.js, ni nexus-mouvement.css, ni nexus-skeleton (le mouvement du niveau appartient à la page, un seul mouvement)', (s) => {
    assert(!/nexus-(reveal|mouvement|skeleton)/.test(s.replace(/\/\/[^\n]*/g, '').split('<script>')[0] || ''), 'balise Reveal');
  }, [['balise Reveal ajoutée', (s) => s.replace('<script src="nexus-theme.js', '<script src="nexus-reveal.js?v=x"></script>\n<script src="nexus-theme.js')]]);
  garde('T11 : un seul mouvement : plus de width:0% dans le balisage du niveau, plus de transition:width sur la jauge, plus de requestAnimationFrame qui pose la largeur hors de la boucle du niveau', (s) => {
    assert(!/width:0%/.test(fonction(s, 'htmlNiveauCuve')), 'width:0%');
    assert(!/\.carb-bar-remplissage\{[^}]*transition/.test(s), 'transition:width');
    assert(!/requestAnimationFrame\(\(\) => \{\s*zone\.querySelectorAll\('\.carb-bar-remplissage'\)/.test(s), 'ancien bloc rAF');
    assert(!/dataset\.pct\}%/.test(s), 'largeur posée par data-pct');
    assert((s.match(/requestAnimationFrame\(/g) || []).length >= 1);
  }, [
    ['width:0% rétabli', (s) => muter(s, 'style="width:${pctStock != null ? Math.round(pctStock * 100) : 0}%; background', 'style="width:0%; background')],
    ['transition rétablie', M.transitionCss],
    ['ancien bloc rétabli', (s) => muter(s, '    animerNiveaux(zone, niveauxCartes);\n', "    requestAnimationFrame(() => {\n      zone.querySelectorAll('.carb-bar-remplissage').forEach(el => { el.style.width = `${el.dataset.pct}%`; });\n    });\n    animerNiveaux(zone, niveauxCartes);\n")]
  ]);

  if (!chromium) { console.log('SAUT : Playwright absent, épreuves navigateur non jouées'); console.log(nbOk + ' épreuves OK (gardes de source seulement), ' + nbMutants + ' mutants'); return; }
  browser = await chromium.launch();
  try {
    const OUV = [cuve('go', 0.62), cuve('sp95', 0.4), cuve('gnr', 0)];
    const lectures = (traces) => traces.map(x => x.v);

    await epreuve('T1 : à l\'ouverture, pour chaque cuve, le pourcentage, les litres et la largeur de la jauge sont égaux à leur valeur réelle à la première image, à chaque image échantillonnée jusqu\'à 600 ms, et à la fin ; aucune transition CSS ni animation n\'est active sur la jauge',
      (s) => jouer(s, [{ rendre: OUV }, { attendre: 608, pas: 64 }]),
      (tr) => {
        const reel = [['62', '12 400', '62%'], ['40', '8 000', '40%'], ['0', '0', '0%']];
        assert(tr.length > 8, 'échantillons');
        tr.forEach(x => x.v.forEach((c, i) => {
          assert.strictEqual(c.pct, reel[i][0], 'pourcentage ' + c.cle + ' à ' + x.t);
          assert.strictEqual(num(c.litres), num(reel[i][1]), 'litres ' + c.cle + ' à ' + x.t);
          assert.strictEqual(c.large, reel[i][2], 'jauge ' + c.cle + ' à ' + x.t);
          assert.strictEqual(c.trans, '0s', 'transition CSS ' + c.cle);
          assert(!c.masque, 'élément masqué à l\'ouverture');
        }));
      },
      [['départ à 90 % du pourcentage affiché', (x) => muter(x, '<span class="carb-pct-num">${Math.round(pctStock * 100)}</span>', '<span class="carb-pct-num">${Math.round(pctStock * 90)}</span>')], ['jauge à width:0% à l\'ouverture', (x) => muter(x, 'style="width:${pctStock != null ? Math.round(pctStock * 100) : 0}%; background', 'style="width:0%; background')], ['transition width 1s rétablie', M.transitionCss]]);

    await epreuve('T2 : les trois appels de renderSituation avec les mêmes données : les trois valeurs restent constantes à chaque image, aucun mouvement',
      (s) => jouer(s, [{ rendre: OUV }, { rendre: OUV }, { rendre: OUV }, { attendre: 480, pas: 96 }]),
      (tr) => tr.forEach(x => x.v.forEach((c, i) => { assert.strictEqual(c.pct, ['62', '40', '0'][i], 'pct à ' + x.t); assert.strictEqual(c.large, ['62%', '40%', '0%'][i], 'jauge à ' + x.t); assert(!c.masque, 'masqué à ' + x.t); })),
      [['mémoire faussée : chaque rendu rejoue un mouvement', M.memoireMorte], ['toujours animer, même valeur égale', (s) => M.toujoursAnimer(M.memoireMorte(s))]]);

    const CHG = [{ rendre: [cuve('go', 0.62)] }, { rendre: [cuve('go', 0.48)] }, { attendre: 560 }];
    await epreuve('T3 : nouveau relevé 62 % vers 48 % : image 0 = ancien niveau, dernière image modifiée à 450 ms au plus, valeur finale = nouveau niveau, aucune transition CSS',
      (s) => jouer(s, CHG),
      (tr) => {
        const v = tr.map(x => ({ t: x.t, c: x.v[0] })), a = v[2]; // v[0] = 1er rendu, v[1] = 2e rendu (image 0 du mouvement)
        assert.strictEqual(v[1].c.pct, '62', 'pct image 0'); assert.strictEqual(num(v[1].c.litres), 12400, 'litres image 0'); assert.strictEqual(v[1].c.large, '62%', 'jauge image 0');
        const fin = v[v.length - 1].c; assert.strictEqual(fin.pct, '48'); assert.strictEqual(num(fin.litres), 9600); assert.strictEqual(fin.large, '48%'); assert(!fin.masque, 'masque retiré');
        const derniere = v.filter(x => x.t > 0 && (x.c.pct !== '48' || num(x.c.litres) !== 9600 || x.c.large !== '48%')).pop();
        assert(derniere && derniere.t <= 450, 'dernière image modifiée à ' + (derniere && derniere.t));
        assert(v.some(x => x.t > 0 && x.t < 450 && x.c.pct !== '62' && x.c.pct !== '48'), 'mouvement visible entre les deux');
        v.forEach(x => assert.strictEqual(x.c.trans, '0s', 'transition CSS à ' + x.t));
        assert(a, 'image');
      },
      [['transition CSS de la jauge conservée', M.transitionCss], ['durée remise à 1 000 ms', M.duree1000], ['pourcentage animé sans les litres', M.sansLitres], ['litres animés sans le pourcentage', M.sansPct], ['jauge sans mouvement', M.sansJauge], ['valeur finale arrondie autrement', M.finArrondie]]);

    await epreuve('T3b : cohérence à chaque image : |pourcentage - 100 x litres / capacité| <= 1 et largeur de la jauge = pourcentage affiché',
      (s) => jouer(s, CHG),
      (tr) => tr.forEach(x => { const c = x.v[0]; assert(Math.abs(num(c.pct) - 100 * num(c.litres) / CAP) <= 1, 'cohérence à ' + x.t + ' : ' + c.pct + ' / ' + c.litres); assert.strictEqual(c.large, c.pct + '%', 'jauge à ' + x.t); }),
      [['litres sur une autre courbe que le pourcentage', M.courbeLineaire], ['jauge sans mouvement', M.sansJauge]]);

    await epreuve('T3c : évolution image par image : la suite des pourcentages est monotone de 62 à 48, sans dépassement ni retour',
      (s) => jouer(s, CHG),
      (tr) => { const p = tr.slice(1).map(x => num(x.v[0].pct)); for (let i = 1; i < p.length; i++) assert(p[i] <= p[i - 1], 'remontée à l\'image ' + i + ' : ' + p.join(',')); assert(Math.min.apply(null, p) >= 48 && Math.max.apply(null, p) <= 62, 'dépassement : ' + p.join(',')); },
      [['courbe avec rebond', M.rebond]]);

    await epreuve('T4 : cas directs : capacité changée, niveau absent avant ou après, données incohérentes, mouvement réduit demandé, onglet masqué : valeur finale dès la première image, aucune image intermédiaire',
      async (s) => ({
        cap: await jouer(s, [{ rendre: [cuve('go', 0.62)] }, { rendre: [cuve('go', 0.48, { cap: 30000, litres: 14400 })] }, { attendre: 160, pas: 80 }]),
        absAvant: await jouer(s, [{ rendre: [cuve('go', null)] }, { rendre: [cuve('go', 0.48)] }, { attendre: 160, pas: 80 }]),
        absApres: await jouer(s, [{ rendre: [cuve('go', 0.62)] }, { rendre: [cuve('go', null)] }, { attendre: 160, pas: 80 }]),
        incoh: await jouer(s, [{ rendre: [cuve('go', 0.62)] }, { rendre: [cuve('go', 0.48, { litres: 18000 })] }, { attendre: 160, pas: 80 }]),
        reduit: await jouer(s, [{ rendre: [cuve('go', 0.62)] }, { rendre: [cuve('go', 0.48)] }, { attendre: 160, pas: 80 }], { reduit: true }),
        cache: await jouer(s, [{ rendre: [cuve('go', 0.62)] }, { js: () => Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }) }, { rendre: [cuve('go', 0.48)] }, { attendre: 160, pas: 80 }])
      }),
      (r) => {
        const direct = (tr, pct, nom) => tr.filter(x => x.t === 0).slice(1).forEach(x => assert.strictEqual(x.v[0].pct, pct, nom + ' : image 0'));
        direct(r.cap, '48', 'capacité'); direct(r.absAvant, '48', 'absent avant'); direct(r.incoh, '48', 'incohérent'); direct(r.reduit, '48', 'réduit'); direct(r.cache, '48', 'masqué');
        assert(r.absApres.every(x => x.v[0].texte.includes('Non mesuré') || x.t === 0), 'Non mesuré');
        [r.cap, r.absAvant, r.incoh, r.reduit, r.cache].forEach((tr, i) => tr.slice(1).forEach(x => assert.strictEqual(x.v[0].pct, '48', 'cas ' + i + ' à ' + x.t)));
      },
      [['capacité changée animée', M.sansCapacite], ['absent avant animé', M.sansAbsent], ['incohérence ignorée', M.sansCoherence], ['mouvement réduit ignoré', M.sansReduit], ['onglet masqué ignoré', M.sansCache]]);

    await epreuve('T4b : mouvement réduit demandé PENDANT le mouvement : valeurs finales à l\'image suivante',
      (s) => jouer(s, [{ rendre: [cuve('go', 0.62)] }, { rendre: [cuve('go', 0.48)] }, { attendre: 96 }, { reduit: true }, { un: true }]),
      (tr) => { const d = tr[tr.length - 1].v[0]; assert.strictEqual(d.pct, '48'); assert.strictEqual(d.large, '48%'); assert.strictEqual(num(d.litres), 9600); },
      [['préférence ignorée en cours de route', M.reduitIgnoreEnCours]]);

    await epreuve('T5 : cuve vide (0 %, 0 L) et cuve sans mesure : « 0 % » et « 0 L » d\'un côté, « Non mesuré » de l\'autre ; 40 % vers 0 % anime ; « Non mesuré » vers 40 % s\'affiche directement',
      async (s) => ({
        ouv: await jouer(s, [{ rendre: [cuve('a', 0), cuve('b', null)] }]),
        vers0: await jouer(s, [{ rendre: [cuve('a', 0.4)] }, { rendre: [cuve('a', 0)] }, { attendre: 480 }]),
        depuisAbsent: await jouer(s, [{ rendre: [cuve('a', null)] }, { rendre: [cuve('a', 0.4)] }, { attendre: 64 }])
      }),
      (r) => {
        const o = r.ouv[0].v; assert.strictEqual(o[0].pct, '0'); assert.strictEqual(num(o[0].litres), 0); assert(!o[0].texte.includes('Non mesuré'), 'vide jamais Non mesuré'); assert(o[1].texte.includes('Non mesuré'), 'sans mesure');
        const p = r.vers0.slice(1).map(x => num(x.v[0].pct)); assert.strictEqual(p[0], 40); assert.strictEqual(p[p.length - 1], 0); assert(p.some(v => v > 0 && v < 40), 'descend en passant par des valeurs intermédiaires');
        r.depuisAbsent.slice(1).forEach(x => assert.strictEqual(x.v[0].pct, '40', 'direct à ' + x.t));
      },
      [['mesure absente traitée comme zéro (compteur depuis 0)', M.absentEnZero], ['absent avant animé', M.sansAbsent]]);

    await epreuve('T6 : ne bougent jamais pendant le mouvement : écart, textes voisins et position du repère théorique, identiques à l\'image 0, à mi-mouvement et à la fin',
      (s) => jouer(s, [{ rendre: [cuve('go', 0.62, { theo: 0.55 })] }, { rendre: [cuve('go', 0.48, { theo: 0.55 })] }, { attendre: 480 }]),
      (tr) => tr.slice(1).forEach(x => { assert.strictEqual(x.v[0].repere, '55%', 'repère à ' + x.t); assert.strictEqual(x.v[0].ecart, '+12 L', 'écart à ' + x.t); }),
      [['repère rattaché à la jauge qui bouge', M.repereBouge], ['écart réécrit par la boucle', M.ecartBouge]]);

    await epreuve('T7 : aucune mise en page déplacée : la boîte de la carte (largeur, hauteur) est la même à chaque image du mouvement (limite : polices réelles de la page non chargées dans le banc)',
      (s) => jouer(s, CHG),
      (tr) => { const h = tr[0].v[0]; tr.slice(1).forEach(x => { assert.strictEqual(x.v[0].lw, h.lw, 'largeur à ' + x.t); assert.strictEqual(x.v[0].lh, h.lh, 'hauteur à ' + x.t); }); },
      [['litres qui débordent à chaque image', M.carteDeborde]]);

    await epreuve('T8 : lecteur d\'écran : la valeur réelle du nouveau niveau est dans le DOM (étiquette du bloc) dès la première image du mouvement, les chiffres animés sont masqués pendant le mouvement et plus à la fin',
      (s) => jouer(s, CHG),
      (tr) => { const d = tr[1].v[0]; assert(/48 %/.test(d.label), 'étiquette : ' + d.label); assert(d.masque, 'masqué pendant'); assert(!tr[tr.length - 1].v[0].masque, 'plus masqué à la fin'); tr.slice(1).forEach(x => assert(/48 %/.test(x.v[0].label), 'étiquette à ' + x.t)); },
      [['étiquette écrite avec une valeur fausse', M.labelFin], ['chiffres animés non masqués', M.sansMasque], ['masque jamais retiré', M.masqueRestant]]);
  } finally { await browser.close(); }
  console.log(nbOk + ' épreuves OK, ' + nbMutants + ' mutants détectés, 0 rouge');
}
main().then(() => process.exit(0), (e) => { console.error('ROUGE : ' + (e && e.stack || e)); process.exit(1); });
