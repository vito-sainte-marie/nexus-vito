// Refonte Brief R2-f : en vue bureau à deux colonnes (menu ouvert ou replié), les cartes Z2 suivent la largeur de leur conteneur : aucun chiffre tronqué, aucun badge hors de sa boîte.
// Vrai moteur des secteurs, vraies fonctions de la page (extraites), vrai navigateur, 375 / 613 / 1280 px, Jour et Nuit. Sans Playwright : SKIP, sortie 0.
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible'); process.exit(0); } }
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
const styles = (PAGE.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
function fonction(nom) { const i = PAGE.indexOf('  function ' + nom + '('); if (i < 0) throw new Error('fonction introuvable : ' + nom); let d = 0, k = PAGE.indexOf('{', i); for (let j = k; j < PAGE.length; j++) { if (PAGE[j] === '{') d++; else if (PAGE[j] === '}' && --d === 0) return PAGE.slice(i, j + 1); } }
const Z2I = PAGE.match(/  const Z2_INDICATEURS = [^\n]*/)[0];
const code = Z2I + '\n' + ['echapperZ1', 'badgeMaitrise', 'renderZ2', 'renderCarburants'].map(fonction).join('\n');
const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js'].forEach(f => vm.runInContext(lire(f), g));
const ENTREES = ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map(id => ({ id, label: id, icone: id, cible: id + '.html' }));
const off = { etat: 'ok', taux: 0.264, marge: 7850, ca: 29735, mois: '2026-11', fin: '2026-11-30', couvertureIncomplete: true, joursCouverts: 14, joursDuMois: 30, lignesSansMarge: 0 };
const perime = { mode: 'perime', dateReference: '2026-11-25', joursEcoules: 11 };
const donnees = { jourStation: '2026-12-06', siteId: 's', finPeriodeMargePlus: '2026-11-15',
  carburants: { controle: { aucunReleve: false, parCarburant: { gazole: { statut: 'Sous contrôle' } } }, evolution: 0.05, volumeSemaine: 41456, fraicheur: perime, ventesFenetre: { debut: '2026-11-30', fin: '2026-12-06', nbQuartsLitrage: 20, dernierLitrageLe: '2026-12-06', comparaisonPartielle: true } },
  facteurs: { margeReelle: 0.264, cibleMarge: 0.25, evolutionReelle: 0.03, margeOfficielle: off, caPaireActuelleTotal: 95432, paireActuelle: { debut: '2026-11-23', fin: '2026-11-29' }, dateFinPaire: '2026-11-29' },
  margePlusResultat: { nbEcarts: 3, gainPotentiel: 0 }, fdjResume: { nbQuartsControles: 14, caGrattage: 9652, evolutionCa: 0.01, nbEcarts: 3, fraicheur: perime },
  constatTempo: { totalJours: 20, detailOperations: 4, dernierJourExploitableLe: '2026-12-02' }, controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 0,
  phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: [], domaineEquipe: null, seuilMinPointages: 5 };
const axes = g.NexusSecteursMoteur.construireSecteurs(ENTREES, JSON.parse(JSON.stringify(donnees)));
const brief = { axes, carburants: donnees.carburants };
const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="nexus-mouvement.css"><link rel="stylesheet" href="nexus-brief-zones.css"><script src="nexus-theme.js"></script>' + styles + '</head><body><div class="phone"><div id="briefRoot"></div></div>' +
  '<script src="nexus-badge-etat.js"></script><script src="nexus-carburant-moteur.js"></script><script>const FUSEAU_STATION = "America/Martinique"; const etatStatut = s => ({ badge: NexusBadgeEtat.neutre(s) }); const NexusMoteursRegistre = { nomPublic: x => x };\nfunction iconeSecteur() { return ""; }\n' + code +
  '\nconst B = ' + JSON.stringify(brief) + '; document.getElementById("briefRoot").innerHTML = "<div class=\\"desktop-grid\\">" + renderZ2(B) + "<div style=\\"height:900px\\">suite</div></div>";</script></body></html>';

const SHELL = 'body{display:flex;justify-content:flex-start;align-items:stretch} body.nexus-desktop>.phone{max-width:none!important;flex:1;min-width:0} body.nexus-desktop .desktop-grid{column-count:2;column-gap:20px;column-fill:balance} body.nexus-desktop .desktop-grid>*{break-inside:avoid} .nexus-sidebar{width:230px;flex-shrink:0;min-height:100vh} body.nexus-desktop.nexus-menu-cache>.phone{margin-left:16px}';
const html2 = (mode) => html.replace('</head>', '<style>' + (mode === 'mobile' ? '' : SHELL) + '</style></head>').replace('<body>', mode === 'mobile' ? '<body>' : '<body class="nexus-desktop' + (mode === 'replie' ? ' nexus-menu-cache' : '') + '">' + (mode === 'replie' ? '' : '<div class="nexus-sidebar"></div>'));
(async () => {
  let mode = 'mobile';
  const srv = http.createServer((req, res) => { const u = req.url.split('?')[0].replace(/^\//, ''); if (u === 'p') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(html2(mode)); } const f = path.join(D, path.basename(u)); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f)); }).listen(0);
  const port = srv.address().port; let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); srv.close(); return; }
  let n = 0, ko = 0;
  const cas = [['mobile', 375], ['mobile', 613], ['ouvert', 1024], ['ouvert', 1210], ['ouvert', 1280], ['ouvert', 1440], ['replie', 1024], ['replie', 1210], ['replie', 1440]];
  for (const th of ['sombre', 'jour']) for (const [m, w] of cas) {
    mode = m;
    const p = await nav.newPage({ viewport: { width: w, height: 900 } }); await p.addInitScript(t => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, th);
    p.on('pageerror', e => console.log('   pageerror: ' + e.message.slice(0, 200)));
    await p.goto(`http://localhost:${port}/p`); await p.waitForTimeout(250);
    const r = await p.evaluate(() => {
      const cartes = [...document.querySelectorAll('.z2-carte')];
      const tronque = cartes.filter(c => { const v = c.querySelector('.z2-valeur'); return v.scrollWidth > v.clientWidth + 1 || getComputedStyle(v).textOverflow === 'ellipsis' || getComputedStyle(v).overflow === 'hidden'; }).map(c => c.querySelector('.z2-valeur').textContent);
      const horsCarte = cartes.filter(c => c.scrollWidth > c.clientWidth + 1).length;
      const badgesHors = [...document.querySelectorAll('.z2-carte .nbe-badge')].filter(b => { const bb = b.getBoundingClientRect(), pr = b.closest('.z2-carte').getBoundingClientRect(); return bb.right > pr.right + 1 || bb.left < pr.left - 1; }).map(b => b.textContent.trim());
      const lignes = new Set(cartes.map(c => Math.round(c.getBoundingClientRect().top))).size;
      return { n: cartes.length, largeur: Math.round(cartes[0].getBoundingClientRect().width), lignes, tronque, horsCarte, badgesHors, defil: document.documentElement.scrollWidth - document.documentElement.clientWidth, valeurs: cartes.map(c => c.querySelector('.z2-valeur').textContent), piedCarb: (document.querySelector('[data-indicateur="carburants"] [data-z2="donnees"]') || {}).textContent };
    });
    const bon = r.n === 4 && r.tronque.length === 0 && r.horsCarte === 0 && r.badgesHors.length === 0 && r.defil <= 0 && r.largeur >= 130 && r.piedCarb === 'Données au 06/12'; // contrôle périmé au 25/11, dernier litrage le 06/12 : « Données au » = date du litrage (R2-c)
    n++; if (!bon) { ko++; process.exitCode = 1; console.log('  FAIL ' + th + ' ' + m + ' ' + w + ' ' + JSON.stringify(r)); } else console.log('  ok   ' + th + ' ' + m + ' ' + w + ' px : cartes de ' + r.largeur + ' px sur ' + r.lignes + ' rangée(s), aucun chiffre tronqué');
    if (process.env.CAPTURES_DIR && th === 'sombre') await p.screenshot({ path: path.join(process.env.CAPTURES_DIR, 'r2f-' + m + '-' + w + '.png'), fullPage: false });
    await p.close();
  }
  await nav.close(); srv.close(); console.log(`\n${n - ko} réussies, ${ko} en échec`);
})();
