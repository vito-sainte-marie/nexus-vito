// Refonte Brief R2-e : aucun badge ne dépasse sa boîte, aucun débordement horizontal, avec un contrôle Carburants/FDJ PÉRIMÉ (le cas qui a débordé en Production).
// Vrai moteur des secteurs, vraies fonctions de la page (extraites), vrai navigateur, 375 / 613 / 1280 px, Jour et Nuit. Sans Playwright : SKIP, sortie 0.
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible'); process.exit(0); } }
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
const styles = (PAGE.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
function fonction(nom) { const i = PAGE.indexOf('  function ' + nom + '('); if (i < 0) throw new Error('fonction introuvable : ' + nom); let d = 0, k = PAGE.indexOf('{', i); for (let j = k; j < PAGE.length; j++) { if (PAGE[j] === '{') d++; else if (PAGE[j] === '}' && --d === 0) return PAGE.slice(i, j + 1); } }
const Z2I = PAGE.match(/  const Z2_INDICATEURS = [^\n]*/)[0];
const code = Z2I + '\n' + ['echapperZ1', 'badgeMaitrise', 'carteZ2', 'renderZ2', 'renderCarburants'].map(fonction).join('\n');
const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js'].forEach(f => vm.runInContext(lire(f), g));
const ENTREES = ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map(id => ({ id, label: id, icone: id, cible: id + '.html' }));
const off = { etat: 'ok', taux: 0.264, marge: 7850, ca: 29735, mois: '2026-11', fin: '2026-11-30', couvertureIncomplete: true, joursCouverts: 14, joursDuMois: 30, lignesSansMarge: 0 };
const perime = { mode: 'perime', dateReference: '2026-11-25', joursEcoules: 11 };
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
  const srv = http.createServer((req, res) => { const u = req.url.split('?')[0].replace(/^\//, ''); if (u === 'p') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(html); } const f = path.join(D, path.basename(u)); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f)); }).listen(0);
  const port = srv.address().port; let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); srv.close(); return; }
  let n = 0, ko = 0;
  for (const th of ['sombre', 'jour']) for (const w of [375, 613, 1280]) {
    const p = await nav.newPage({ viewport: { width: w, height: 900 } }); await p.addInitScript(t => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, th);
    p.on('pageerror', e => console.log('   pageerror: ' + e.message.slice(0, 200)));
    await p.goto(`http://localhost:${port}/p`); await p.waitForTimeout(250);
    const r = await p.evaluate(() => {
      const hors = [...document.querySelectorAll('.nbe-badge')].filter(b => { const bb = b.getBoundingClientRect(), pr = (b.closest('.z2-carte, .section') || document.body).getBoundingClientRect(); return bb.right > pr.right + 1 || bb.left < pr.left - 1; }).map(b => b.textContent.trim().slice(0, 40));
      const textes = [...document.querySelectorAll('.nbe-badge')].map(b => b.textContent.trim());
      return { defil: document.documentElement.scrollWidth - document.documentElement.clientWidth, hors, textes,
        precisions: [...document.querySelectorAll('[data-z2="controle"],[data-carb="controle"]')].map(e => e.textContent.trim()), nbCartes: document.querySelectorAll('.z2-carte').length, blocCarb: !!document.querySelector('[data-carb="controle"]') };
    });
    const longs = r.textes.filter(t => t.length > 40);
    const bon = r.defil <= 0 && r.hors.length === 0 && longs.length === 0 && r.nbCartes === 4 && r.blocCarb && r.precisions.length === 4 && r.precisions.filter(x => /^Dernier contrôle fiable au 25\/11$/.test(x)).length === 3 && r.precisions.some(x => /3 écarts détectés/.test(x)) && r.textes.includes('Contrôle à actualiser');
    n++; if (!bon) { ko++; process.exitCode = 1; console.log('  FAIL ' + th + ' ' + w + ' ' + JSON.stringify(r)); } else console.log('  ok   ' + th + ' ' + w + ' px : pas de débordement, badges dans leur boîte, libellé court, date du contrôle en ligne de texte');
    if (process.env.CAPTURES_DIR && th === 'sombre') await p.screenshot({ path: path.join(process.env.CAPTURES_DIR, 'r2e-perime-' + w + '.png'), fullPage: true });
    await p.close();
  }
  await nav.close(); srv.close(); console.log(`\n${n - ko} réussies, ${ko} en échec`);
})();
