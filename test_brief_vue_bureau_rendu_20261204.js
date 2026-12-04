// Brief v4, lot B : rendu réel en vue bureau (recette Guardian, mise en ligne du lot B).
// La vue bureau met le Brief en deux colonnes CSS (`.desktop-grid`, nexus-desktop.js) : les trois lectures tombaient dans une colonne
// d'environ 370 px et s'écrasaient en trois colonnes de 110 px (titres coupés, badge tronqué). Les colonnes doivent suivre la place
// réellement disponible, pas la largeur de l'écran. Vrais modules, vrai CSS de la page, vrai Chromium ; données fictives, aucun réseau.
// CAPTURES=1 écrit les images dans docs/conception/captures-brief-lot-c/.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let echecs = 0, ok = 0;
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const t = async (nom, fn) => { try { await fn(); ok++; console.log('  ok   ' + nom); } catch (e) { echecs++; process.exitCode = 1; console.log('  FAIL ' + nom + '\n       ' + e.message); } };

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { chromium = null; }
}

const MOTEURS = ['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-lectures-brief.js'];
const page = lire('NEXUS-Brief-v1.html');

// Contrôles de source (sans navigateur) : la règle est dans le CSS, pas dans une largeur d'écran.
function extraireRendu() {
  const main = /<script type="text\/plain" id="nexus-script-principal">([\s\S]*?)<\/script>\s*<script defer src="nexus-demarrer/.exec(page)[1];
  const a = main.indexOf('  const ICONE_SECTEUR ='), c = main.indexOf('  function etatStatut'), d = main.indexOf('\n  }\n', c) + 4;
  const h = main.indexOf('  function renderHeroEtSynthese'), e = main.indexOf('  // Bloc C — "Ce qui a changé"');
  assert.ok(a > 0 && c > a && d > c && h > 0 && e > h, 'repères du Brief introuvables');
  return main.slice(a, d) + '\n' + main.slice(h, e);
}

function styleBrief() {
  return [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
}
function regleBureau() {
  const src = lire('nexus-desktop.js');
  const m = /body\.nexus-desktop \.desktop-grid\{[^}]*\}\s*body\.nexus-desktop \.desktop-grid > \*\{[^}]*\}/.exec(src);
  assert.ok(m, 'la mise en colonnes de la vue bureau (nexus-desktop.js) est introuvable');
  return m[0];
}

const ENT = [['carburants', 'Carburants', 'NEXUS-Carburants-Pilotage-v1.html'], ['commerce', 'Commerce', 'NEXUS-Produits-v1.html'], ['marge', 'Marge', 'NEXUS-Marge-v1.html'], ['fdj', 'FDJ', 'NEXUS-FDJ-v1.html'], ['operations', 'Opérations', 'NEXUS-Verify-v1.html']];
const FICTIF = {
  jourStation: '2026-12-03',
  carburants: { controle: { aucunReleve: false, parCarburant: { gazole: { statut: 'Sous contrôle' }, sp95: { statut: 'Sous contrôle' } } }, evolution: 0.01, fraicheur: { mode: 'jour' } },
  facteurs: { margeReelle: 0.457, cibleMarge: 0.28, evolutionReelle: 0.01, dateFinPaire: '2026-11-22', margeOfficielle: { etat: 'ok', taux: 0.457, mois: '2026-11', fin: '2026-11-30', joursCouverts: 30, joursDuMois: 30 } },
  margePlusResultat: { nbEcarts: 5, gainPotentiel: 900 }, finPeriodeMargePlus: '2026-11-30',
  fdjResume: { nbQuartsControles: 14, caGrattage: 5000, evolutionCa: 0.01, nbEcarts: 2, fraicheur: { mode: 'jour' } },
  constatTempo: { totalJours: 20, detailOperations: 30, dernierJourExploitableLe: '2026-12-02' },
  controlesVerifyRestants: 0, nbCritiquesCaisse: 2, alertesInvOuvertes: 25, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 800,
  phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: [{ categorie: 'A', niveau: 'fort' }, { categorie: 'B', niveau: 'fort' }, { categorie: 'C', niveau: 'fort' }, { categorie: 'D', niveau: 'fort' }, { categorie: 'E', niveau: 'fort' }], domaineEquipe: null, seuilMinPointages: 5,
};

(async () => {
  await t('source : les colonnes suivent la place disponible, plus de seuil de largeur d\'écran pour les lectures ni pour les secteurs', () => {
    const css = styleBrief();
    assert.ok(/\.brief-lectures-zone\{container-type:inline-size/.test(css) && /@container \(min-width:720px\)\{ \.brief-lectures\{grid-template-columns:repeat\(3/.test(css), 'lectures : requête de conteneur à 720 px');
    assert.ok(/\.secteurs-grille\{[^}]*repeat\(auto-fit, minmax\(min\(100%, \d+px\), 1fr\)\)/.test(css), 'secteurs : grille auto-fit');
    assert.ok(!/@media[^{]*\{[^@]*\.brief-lectures\{grid-template-columns:repeat\(3/.test(css), 'aucune règle « trois colonnes » liée à la largeur d\'écran');
    assert.ok(/\.lecture-badge \.nbe-badge[^}]*height:auto[^}]*white-space:normal/.test(css), 'badge de lecture : jamais tronqué');
  });
  await t('source : « À confirmer » est sur sa propre ligne, jamais collé à « aucune anomalie confirmée »', () => {
    assert.ok(/<\/span>\$\{aConfirmer \? `<span class="secteur-texte secteur-reference secteur-a-confirmer">/.test(page));
    assert.ok(!/echapper\(maitTxt\)\}\$\{aConfirmer \? ' '/.test(page), 'plus de concaténation par une simple espace');
  });

  if (!chromium) { console.log('  (Chromium indisponible ici : l\'épreuve de rendu est ignorée, elle tourne là où Playwright est installé)'); return; }
  let browser;
  try { browser = await chromium.launch(); } catch (e) { console.log('  (lancement de Chromium impossible : ' + e.message.split('\n')[0] + ')'); return; }
  const captures = process.env.CAPTURES === '1';
  const dossier = path.join(__dirname, 'docs', 'conception', 'captures-brief-lot-c');
  if (captures) fs.mkdirSync(dossier, { recursive: true });
  try {
    const fonds = {};
    for (const [largeur, bureau] of [[1280, true], [1440, true], [375, false]]) for (const theme of ['jour', 'sombre']) {
      await t(`rendu ${bureau ? 'vue bureau' : 'vue simple'} ${largeur} px, ${theme} : lectures lisibles, badges entiers, évolution sans débordement`, async () => {
        const ctx = await browser.newContext({ viewport: { width: largeur, height: largeur < 500 ? 812 : 1000 } });
        const p = await ctx.newPage();
        const erreurs = []; p.on('pageerror', e => erreurs.push(e.message));
        await p.setContent(`<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><style>${styleBrief()}\n${regleBureau()}\nbody{margin:0}.cote{position:fixed;left:0;top:0;bottom:0;width:300px;background:#10161c}.contenu{margin-left:300px}</style></head><body class="${bureau ? 'nexus-desktop' : ''}">${bureau ? '<div class="cote"></div>' : ''}<div class="${bureau ? 'contenu' : ''}"><div class="phone"><div id="briefRoot"></div></div></div></body></html>`);
        for (const f of ['nexus-theme.js', 'nexus-icones.js', 'nexus-badge-etat.js', 'nexus-tempo.js']) await p.addScriptTag({ content: lire(f) });
        for (const f of MOTEURS.concat(['nexus-brief-evolution.js'])) await p.addScriptTag({ content: lire(f) });
        await p.evaluate(({ src, ent, donnees }) => {
          window.NOM_ECRAN = {};
          // eslint-disable-next-line no-new-func
          new Function(src + '\nwindow.renderHeroEtSynthese = renderHeroEtSynthese; window.renderBoussole = renderBoussole;')();
          const E = ent.map(([id, label, cible]) => ({ id, label, icone: id, cible }));
          const secteurs = window.NexusSecteursMoteur.construireSecteurs(E, donnees);
          const brief = { axes: secteurs.map(s => ({ ...s, nom: s.label })), decisions: [], ceQuiAChange: [], lectures: window.NexusLecturesBrief.construire(secteurs), periodeLabel: 'Période analysée : 1 nov. – 30 nov.', synthese: 'Synthèse.' };
          const colonneDroite = '<section class="section"><h2 class="section-title"><span>Décisions de direction</span></h2><div class="card" style="height:900px">Décisions</div></section>';
          const jours = (base) => { const r = []; for (let i = 1; i <= 200; i++) if (i % 9 !== 0) r.push({ date: window.NexusBriefEvolution.decaler('2026-12-04', -i), valeur: base + ((i * 37) % 400) }); return r; };
          const mesures = [['2026-12', 'partiel', 0.4, 3, 31], ['2026-11', 'mesure', 0.457, 30, 30], ['2026-09', 'mesure', 0.44, 30, 30]].map(([mois, etat, taux, jc, jm]) => ({ mois, etat, taux, joursCouverts: jc, joursDuMois: jm }));
          const evo = window.NexusBriefEvolution.rendre({ litres: jours(3000), boutique: jours(1200), fdj: jours(800), marge: mesures }, '2026-12-04', window.NexusTempo);
          const sectionEvo = '<section class="section" id="evolutionBrief"><h2 class="section-title"><span>Évolution</span></h2><div id="evolutionCorps">' + evo + '</div></section>';
          document.getElementById('briefRoot').innerHTML = '<div class="desktop-grid">' + window.renderHeroEtSynthese(brief) + colonneDroite + window.renderBoussole(brief) + sectionEvo + '</div>';
        }, { src: extraireRendu(), ent: ENT, donnees: FICTIF });
        // Le thème est posé APRÈS le chargement du script de thème (recette Guardian : captures Jour et Sombre identiques) et relu.
        await p.evaluate(r => window.NexusTheme.definirReglage(r), theme);
        const themeLu = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
        assert.strictEqual(themeLu, theme, 'le réglage de thème demandé est celui qui est appliqué');
        fonds[largeur + theme] = await p.evaluate(() => getComputedStyle(document.querySelector('.lecture-carte')).backgroundColor + '|' + getComputedStyle(document.querySelector('.evo-carte')).backgroundColor + '|' + getComputedStyle(document.body).color);
        const m = await p.evaluate(() => {
          const rect = el => el.getBoundingClientRect();
          const cartes = [...document.querySelectorAll('.lecture-carte')];
          const grille = document.querySelector('.brief-lectures-zone');
          const tops = new Set(cartes.map(c => Math.round(rect(c).top)));
          return {
            colonne: Math.round(rect(grille).width),
            rangees: tops.size, nbCartes: cartes.length,
            debordeX: document.documentElement.scrollWidth > window.innerWidth,
            coupable: [...document.querySelectorAll('.desktop-grid > *')].map(e => e.tagName + '.' + e.className + ' w' + Math.round(e.getBoundingClientRect().width) + ' sw' + e.scrollWidth).join(' | '),
            carteLarge: Math.min(...cartes.map(c => Math.round(rect(c).width))),
            badgesCoupes: [...document.querySelectorAll('.lecture-badge .nbe-badge')].filter(b => { const r = rect(b), c = rect(b.closest('.lecture-carte')); return r.right > c.right + 0.5 || b.scrollWidth > b.clientWidth + 1; }).map(b => b.textContent.trim()),
            titresLongs: [...document.querySelectorAll('.lecture-titre')].filter(h => rect(h).height > parseFloat(getComputedStyle(h).lineHeight) * 2 + 1).map(h => h.textContent),
            secteursCoupes: [...document.querySelectorAll('.secteur-carte')].filter(c => c.scrollWidth > c.clientWidth + 1).length,
            carteMin: Math.min(...[...document.querySelectorAll('.secteur-carte')].map(c => Math.round(rect(c).width))),
            evoDebordeCartes: [...document.querySelectorAll('.evo-carte')].filter(c => c.scrollWidth > c.clientWidth + 1).length,
            evoSvgLarge: Math.min(...[...document.querySelectorAll('.evo-svg')].map(x => Math.round(rect(x).width))),
            evoNb: document.querySelectorAll('.evo-carte').length, evoTraits: document.querySelectorAll('.evo-trait').length, evoBarres: document.querySelectorAll('.evo-barre').length,
            aConfirmer: [...document.querySelectorAll('.secteur-a-confirmer')].map(x => ({ bloc: getComputedStyle(x).display, top: Math.round(rect(x).top), frereTop: Math.round(rect(x.previousElementSibling).bottom) })),
          };
        });
        if (captures) await p.screenshot({ path: path.join(dossier, `brief-${largeur}-${theme}.png`), fullPage: true });
        await ctx.close();
        assert.deepStrictEqual(erreurs, [], 'erreurs de page : ' + erreurs.join(' | '));
        assert.strictEqual(m.nbCartes, 3);
        assert.ok(!m.debordeX, 'aucun débordement horizontal : ' + m.coupable);
        assert.ok(m.carteLarge >= (bureau ? 200 : 300), `chaque lecture garde au moins ${bureau ? 200 : 300} px (colonne ${m.colonne} px, carte ${m.carteLarge} px)`);
        assert.deepStrictEqual(m.badgesCoupes, [], 'badges tronqués : ' + m.badgesCoupes.join(' | '));
        assert.deepStrictEqual(m.titresLongs, [], 'titres sur plus de deux lignes : ' + m.titresLongs.join(' | '));
        assert.strictEqual(m.secteursCoupes, 0, 'cartes secteur sans contenu rogné');
        assert.ok(m.carteMin >= 280, `cartes secteur assez larges (${m.carteMin} px)`);
        assert.strictEqual(m.evoNb, 4, 'trois courbes sur 40 jours et la direction sur 6 mois');
        assert.ok(m.evoTraits >= 3 && m.evoBarres >= 6, 'les graphiques sont dessinés');
        assert.strictEqual(m.evoDebordeCartes, 0, 'aucune carte d\'évolution ne déborde');
        assert.ok(m.evoSvgLarge >= (bureau ? 200 : 250), `chaque graphique occupe la largeur disponible (${m.evoSvgLarge} px)`);
        m.aConfirmer.forEach(x => assert.ok(x.top >= x.frereTop - 1, '« À confirmer » sous la ligne de maîtrise, pas sur la même ligne'));
        assert.ok(m.colonne < 720 ? m.rangees === 3 : m.rangees === 1, `empilées sous 720 px (${m.colonne} px : ${m.rangees} rangée(s)), côte à côte au-dessus`);
        if (theme === 'sombre') assert.notStrictEqual(fonds[largeur + 'sombre'], fonds[largeur + 'jour'], 'Jour et Sombre sont deux rendus différents (fonds, texte)');
      });
    }
  } finally { await browser.close(); }
})().then(() => { console.log(echecs ? echecs + ' échec(s)' : 'Tout est vert (' + ok + ' épreuves)'); });
