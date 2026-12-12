// Lot CH-2a (option c, Guardian 7465297330) : la hauteur des cartes fantômes de Performance vient de la dernière carte réelle (pixels seuls, par site et tranche de largeur).
// Vrai moteur des secteurs, vraies fonctions de la page (extraites), vrai navigateur, coquille bureau reproduite (menu ouvert ou replié). Sans Playwright : SKIP, sortie 0.
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible'); process.exit(0); } }
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
const styles = (PAGE.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
function fonction(nom) { const i = PAGE.indexOf('  function ' + nom + '('); if (i < 0) throw new Error('fonction introuvable : ' + nom); let d = 0, k = PAGE.indexOf('{', i); for (let j = k; j < PAGE.length; j++) { if (PAGE[j] === '{') d++; else if (PAGE[j] === '}' && --d === 0) return PAGE.slice(i, j + 1); } }
const ligne = re => PAGE.match(re)[0];
const SQ = PAGE.slice(PAGE.indexOf('<div class="ch-squelette"')).split('<script')[0];
const code = [ligne(/  const Z2_INDICATEURS = [^\n]*/), ligne(/  const ICONE_SECTEUR = [^\n]*/), ligne(/  const PICTO_SECTEUR_NEUTRE = [^\n]*/)].join('\n') + '\n' + ['echapperZ1', 'badgeMaitrise', 'iconeSecteur', 'carteZ2', 'renderZ2', 'z2TrancheLargeur', 'z2HauteursLire', 'z2HauteursEcrire', 'z2HauteursAppliquer'].map(fonction).join('\n');
const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js'].forEach(f => vm.runInContext(lire(f), g));
const ENTREES = ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map(id => ({ id, label: id, icone: id, cible: id + '.html' }));
const perime = { mode: 'perime', dateReference: '2026-12-01', joursEcoules: 5 };
function jeu(nom) {
  const gros = nom === 'long', vide = nom === 'manque', alertes = nom === 'alertes';
  const off = vide ? { etat: 'indisponible' } : { etat: 'ok', taux: 0.264, marge: gros ? 1123320 : 23320, ca: gros ? 4254000 : 88340, mois: '2026-11', fin: '2026-11-30', couvertureIncomplete: true, joursCouverts: 21, joursDuMois: 30, lignesSansMarge: 0 };
  const d = { jourStation: '2026-12-06', siteId: 's', finPeriodeMargePlus: '2026-11-30',
    carburants: vide ? null : { controle: { aucunReleve: false, parCarburant: alertes ? { gazole: { statut: 'À corriger' }, sp95: { statut: 'À corriger' }, gnr: { statut: 'À surveiller' } } : { gazole: { statut: 'Sous contrôle' } } }, evolution: 0.082, volumeSemaine: gros ? 1238210 : 38210, fraicheur: perime, ventesFenetre: { debut: '2026-11-30', fin: '2026-12-06', nbQuartsLitrage: 13, dernierLitrageLe: '2026-12-06', comparaisonPartielle: false } },
    facteurs: { margeReelle: vide ? null : 0.264, cibleMarge: 0.25, evolutionReelle: -0.031, margeOfficielle: off, caPaireActuelleTotal: gros ? 1088340 : 88340, paireActuelle: { debut: '2026-11-10', fin: '2026-11-30' }, dateFinPaire: '2026-11-30' },
    margePlusResultat: { nbEcarts: alertes ? 18 : 3, gainPotentiel: 0 }, fdjResume: vide ? null : { nbQuartsControles: 14, caGrattage: gros ? 308940 : 8940, evolutionCa: gros ? 1.146 : 0.146, nbEcarts: alertes ? 5 : 3, fraicheur: perime },
    constatTempo: { totalJours: 20, detailOperations: 4, dernierJourExploitableLe: '2026-12-02' }, controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 0,
    phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: alertes ? Array.from({ length: 18 }, (_, i) => ({ categorie: 'c' + i, niveau: 'confirme' })) : [], domaineEquipe: null, seuilMinPointages: 5 };
  return d;
}
const JEUX = ['normal', 'long', 'manque', 'alertes'];
const BRIEFS = {}; JEUX.forEach(j => { const axes = g.NexusSecteursMoteur.construireSecteurs(ENTREES, JSON.parse(JSON.stringify(jeu(j)))); BRIEFS[j] = { axes, carburants: jeu(j).carburants }; });
const SHELL = 'body{display:flex;justify-content:flex-start;align-items:stretch;margin:0} body.nexus-desktop>.phone{max-width:none!important;flex:1;min-width:0} body.nexus-desktop .desktop-grid{column-count:2;column-gap:20px;column-fill:balance} body.nexus-desktop .desktop-grid>*{break-inside:avoid} .nexus-sidebar{width:230px;flex-shrink:0;min-height:100vh} body.nexus-desktop.nexus-menu-cache>.phone{margin-left:16px}';
function page(mode, jeuNom) {
  const corps = mode === 'mobile' ? '<body>' : '<body class="nexus-desktop' + (mode === 'replie' ? ' nexus-menu-cache' : '') + '">' + (mode === 'replie' ? '' : '<div class="nexus-sidebar"></div>');
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="nexus-mouvement.css"><link rel="stylesheet" href="nexus-brief-zones.css"><script src="nexus-theme.js"></script><script src="nexus-icones.js"></script>' + styles + '<style>' + (mode === 'mobile' ? '' : SHELL) + '</style></head>' + corps + '<div class="phone"><div id="briefRoot"></div><div id="gh">' + SQ + '</div></div>' +
    '<script src="nexus-badge-etat.js"></script><script src="nexus-carburant-moteur.js"></script><script>const FUSEAU_STATION = "America/Martinique"; const etatStatut = s => ({ badge: NexusBadgeEtat.neutre(s) }); const NexusMoteursRegistre = { nomPublic: x => x };\n' + code +
    '\nconst B = ' + JSON.stringify(BRIEFS[jeuNom]) + '; document.getElementById("briefRoot").innerHTML = renderZ2(B);</script></body></html>';
}

(async () => {
  let cible = { mode: 'mobile', jeu: 'normal' };
  const srv = http.createServer((req, res) => { const u = req.url.split('?')[0].replace(/^\//, ''); if (u === 'p') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(page(cible.mode, cible.jeu)); } const f = path.join(D, path.basename(u)); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f)); }).listen(0);
  const port = srv.address().port; let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); srv.close(); return; }
  let n = 0, ko = 0; const ok = (nom, c, d) => { n++; if (!c) { ko++; process.exitCode = 1; console.log('  FAIL ' + nom + ' ' + (d || '')); } else console.log('  ok   ' + nom); };
  for (const [menu, w] of [['mobile', 375], ['mobile', 613], ['ouvert', 1024], ['ouvert', 1280], ['ouvert', 1440]]) for (const j of ['normal', 'long', 'alertes']) {
    cible = { mode: menu, jeu: j };
    const p = await nav.newPage({ viewport: { width: w, height: 900 } });
    p.on('pageerror', e => console.log('   pageerror: ' + e.message.slice(0, 200)));
    await p.goto(`http://localhost:${port}/p`); await p.waitForTimeout(150);
    const r = await p.evaluate(() => {
      const h = e => Math.round(e.getBoundingClientRect().height), reel = document.getElementById('briefRoot'), gh = document.getElementById('gh');
      const base = [...gh.querySelectorAll('.z2-carte')].map(h);
      z2HauteursEcrire('site-x', reel);
      z2HauteursAppliquer('site-x', gh);
      const apres = [...gh.querySelectorAll('.z2-carte')].map(h), vrai = [...reel.querySelectorAll('.z2-carte')].map(h);
      const memo = { l: Storage.prototype.getItem, e: Storage.prototype.setItem }; let leve = false;
      Storage.prototype.getItem = Storage.prototype.setItem = function () { throw new Error('refusé'); };
      gh.querySelectorAll('.z2-carte').forEach(c => { c.lastElementChild.style.minHeight = ''; });
      const sans = [...gh.querySelectorAll('.z2-carte')].map(h);
      try { z2HauteursEcrire('site-x', reel); z2HauteursAppliquer('site-x', gh); z2HauteursLire('site-x'); } catch (e) { leve = true; }
      const refus = [...gh.querySelectorAll('.z2-carte')].map(h);
      Storage.prototype.getItem = memo.l; Storage.prototype.setItem = memo.e;
      return { base, apres, vrai, leve, sans, refus, defil: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const tag = menu + ' ' + w + ' ' + j;
    ok(tag + ' : stockage rempli, fantômes à ±4 px des cartes réelles', r.apres.every((x, i) => Math.abs(x - r.vrai[i]) <= 4), JSON.stringify(r));
    ok(tag + ' : stockage refusé, aucune exception, structure inchangée', !r.leve && JSON.stringify(r.sans) === JSON.stringify(r.refus), JSON.stringify(r));
    ok(tag + ' : aucun défilement horizontal', r.defil <= 0);
    await p.close();
  }
  await nav.close(); srv.close(); console.log(`\n${n - ko} réussies sur ${n}, ${ko} en échec`);
})();
