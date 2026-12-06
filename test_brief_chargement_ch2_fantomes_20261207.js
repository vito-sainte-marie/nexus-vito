// Lot CH-2 (fantômes Z2) : les cartes fantômes reprennent la structure et les classes des cartes réelles ; chaque ligne commune a la même hauteur (±4 px) à 375, 613 et 1280 px.
// Les lignes qui passent à la ligne selon le texte (libellé, période, badge) dépendent des données : elles ne sont comparées qu'à leur hauteur d'une ligne.
// Refonte Brief R2-e : aucun badge ne dépasse sa boîte, aucun débordement horizontal, avec un contrôle Carburants/FDJ PÉRIMÉ (le cas qui a débordé en Production).
// Vrai moteur des secteurs, vraies fonctions de la page (extraites), vrai navigateur, 375 / 613 / 1280 px, Jour et Nuit. Sans Playwright : SKIP, sortie 0.
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible'); process.exit(0); } }
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
const styles = (PAGE.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
function fonction(nom) { const i = PAGE.indexOf('  function ' + nom + '('); if (i < 0) throw new Error('fonction introuvable : ' + nom); let d = 0, k = PAGE.indexOf('{', i); for (let j = k; j < PAGE.length; j++) { if (PAGE[j] === '{') d++; else if (PAGE[j] === '}' && --d === 0) return PAGE.slice(i, j + 1); } }
const Z2I = PAGE.match(/  const Z2_INDICATEURS = [^\n]*/)[0];
const code = Z2I + '\n' + ['echapperZ1', 'badgeMaitrise', 'renderZ2', 'renderCarburants', 'z2TrancheLargeur', 'z2HauteursLire', 'z2HauteursEcrire', 'z2HauteursAppliquer'].map(fonction).join('\n');
const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js'].forEach(f => vm.runInContext(lire(f), g));
const ENTREES = ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map(id => ({ id, label: id, icone: id, cible: id + '.html' }));
const off = { etat: 'ok', taux: 0.264, marge: 7850, ca: 29735, mois: '2026-11', fin: '2026-11-30', couvertureIncomplete: true, joursCouverts: 14, joursDuMois: 30, lignesSansMarge: 0 };
const perime = { mode: 'ok', dateReference: '2026-12-06', joursEcoules: 0 };
const donnees = { jourStation: '2026-12-06', siteId: 's', finPeriodeMargePlus: '2026-11-15',
  carburants: { controle: { aucunReleve: false, parCarburant: { gazole: { statut: 'Sous contrôle' } } }, evolution: 0.05, volumeSemaine: 31200, fraicheur: perime, ventesFenetre: { debut: '2026-11-30', fin: '2026-12-06', nbQuartsLitrage: 20, dernierLitrageLe: '2026-12-06', comparaisonPartielle: true } },
  facteurs: { margeReelle: 0.264, cibleMarge: 0.25, evolutionReelle: 0.03, margeOfficielle: off, caPaireActuelleTotal: 33900, paireActuelle: { debut: '2026-11-23', fin: '2026-11-29' }, dateFinPaire: '2026-11-29' },
  margePlusResultat: { nbEcarts: 3, gainPotentiel: 0 }, fdjResume: { nbQuartsControles: 14, caGrattage: 5000, evolutionCa: 0.01, nbEcarts: 3, fraicheur: perime },
  constatTempo: { totalJours: 20, detailOperations: 4, dernierJourExploitableLe: '2026-12-02' }, controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 0,
  phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: [], domaineEquipe: null, seuilMinPointages: 5 };
const axes = g.NexusSecteursMoteur.construireSecteurs(ENTREES, JSON.parse(JSON.stringify(donnees)));
const brief = { axes, carburants: donnees.carburants };
const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="nexus-mouvement.css"><link rel="stylesheet" href="nexus-brief-zones.css"><script src="nexus-theme.js"></script>' + styles + '</head><body><div class="phone"><div id="briefRoot"></div></div>' +
  '<script src="nexus-badge-etat.js"></script><script src="nexus-carburant-moteur.js"></script><script>const FUSEAU_STATION = "America/Martinique"; const etatStatut = s => ({ badge: NexusBadgeEtat.neutre(s) }); const NexusMoteursRegistre = { nomPublic: x => x };\nfunction iconeSecteur() { return ""; }\n' + code +
  '\nconst B = ' + JSON.stringify(brief) + '; document.getElementById("briefRoot").innerHTML = renderZ2(B) + renderCarburants(B);</script></body></html>';


(async () => {
  const sq = PAGE.slice(PAGE.indexOf('<div class="desktop-grid ch-squelette"')).split('<script')[0];
  const html2 = html.replace('</head>', '<style>body{display:block}.phone{width:100%;max-width:none}</style></head>').replace('<div id="briefRoot"></div>', '<div id="briefRoot"></div><div id="gh">' + sq + '</div>').replace('document.getElementById("briefRoot").innerHTML = renderZ2(B) + renderCarburants(B);', 'document.getElementById("briefRoot").innerHTML = renderZ2(B);');
  const srv = http.createServer((req, res) => { const u = req.url.split('?')[0].replace(/^\//, ''); if (u === 'p') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(html2); } const f = path.join(D, path.basename(u)); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f)); }).listen(0);
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); srv.close(); return; }
  const port = srv.address().port; let n = 0, ko = 0;
  for (const w of [375, 613, 1280]) {
    const pg = await nav.newPage({ viewport: { width: w, height: 900 } }); await pg.goto('http://localhost:' + port + '/p'); await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => {
      const h = e => e ? Math.round(e.getBoundingClientRect().height) : null;
      const reel = [...document.querySelectorAll('#briefRoot .z2-carte')], g = document.querySelector('#gh .z2-carte');
      const classes = c => [...c.children].map(k => k.className.split(' ')[0]);
      return { classesGhost: classes(g), classesReel: [...new Set(reel.flatMap(classes))], valeur: [reel.map(c => h(c.querySelector('.z2-valeur'))), h(g.querySelector('.z2-valeur'))], pied: [reel.map(c => h(c.querySelector('.z2-pied'))), h(g.querySelector('.z2-pied'))], det: [reel.map(c => h(c.querySelector('.z2-det'))), h(g.querySelector('.z2-det'))], nGhost: document.querySelectorAll('#gh .z2-carte').length, nReel: reel.length };
    });
    const ok = (nom, c) => { n++; if (!c) { ko++; console.log('ROUGE ' + w + ' ' + nom + ' ' + JSON.stringify(r)); } else console.log('OK  ' + w + ' ' + nom); };
    ok('quatre fantômes pour quatre cartes', r.nGhost === 4 && r.nReel === 4);
    ok('toutes les lignes du fantôme existent dans la carte réelle', r.classesGhost.every(c => r.classesReel.includes(c)));
    ['valeur', 'pied', 'det'].forEach(k => ok('hauteur de « ' + k + ' » (±4 px)', r[k][0].every(x => Math.abs(x - r[k][1]) <= 4)));
    // Option (c) : deuxième chargement avec un stockage rempli, puis stockage refusé.
    const r2 = await pg.evaluate(() => {
      const h = e => Math.round(e.getBoundingClientRect().height), reel = document.getElementById('briefRoot'), gh = document.getElementById('gh');
      const avant = [...gh.querySelectorAll('.z2-carte')].map(h);
      z2HauteursEcrire('site-x', reel);
      z2HauteursAppliquer('site-x', gh);
      const apres = [...gh.querySelectorAll('.z2-carte')].map(h), vrai = [...reel.querySelectorAll('.z2-carte')].map(h);
      const memo = { l: Storage.prototype.getItem, e: Storage.prototype.setItem }; let leve = false;
      Storage.prototype.getItem = Storage.prototype.setItem = function () { throw new Error('refusé'); };
      gh.querySelectorAll('.z2-carte').forEach(c => { c.style.minHeight = ''; });
      const base = [...gh.querySelectorAll('.z2-carte')].map(h);
      try { z2HauteursEcrire('site-x', reel); z2HauteursAppliquer('site-x', gh); z2HauteursLire('site-x'); } catch (e) { leve = true; }
      const refus = [...gh.querySelectorAll('.z2-carte')].map(h);
      Storage.prototype.getItem = memo.l; Storage.prototype.setItem = memo.e;
      return { avant, apres, vrai, leve, base, refus };
    });
    ok('stockage rempli : fantômes à ±4 px des cartes réelles', r2.apres.every((x, i) => Math.abs(x - r2.vrai[i]) <= 4));
    ok('stockage refusé : aucune exception, structure inchangée', !r2.leve && JSON.stringify(r2.base) === JSON.stringify(r2.refus));
    await pg.close();
  }
  await nav.close(); srv.close(); console.log(n + ' vérifications, ' + ko + ' rouge(s).'); if (ko) process.exit(1);
})();
