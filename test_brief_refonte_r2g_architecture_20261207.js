// Refonte Brief R2-g : Performance en pleine largeur, grille par conteneur (4 / 2 / 1 cartes), six zones alignées par subgrid.
// Vrai moteur des secteurs, vraies fonctions de la page (extraites), vrai navigateur, coquille bureau reproduite (menu ouvert ou replié). Sans Playwright : SKIP, sortie 0.
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible'); process.exit(0); } }
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
const styles = (PAGE.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
function fonction(nom) { const i = PAGE.indexOf('  function ' + nom + '('); if (i < 0) throw new Error('fonction introuvable : ' + nom); let d = 0, k = PAGE.indexOf('{', i); for (let j = k; j < PAGE.length; j++) { if (PAGE[j] === '{') d++; else if (PAGE[j] === '}' && --d === 0) return PAGE.slice(i, j + 1); } }
const ligne = re => PAGE.match(re)[0];
const code = [ligne(/  const Z2_INDICATEURS = [^\n]*/), ligne(/  const ICONE_SECTEUR = [^\n]*/), ligne(/  const PICTO_SECTEUR_NEUTRE = [^\n]*/)].join('\n') + '\n' + ['echapperZ1', 'badgeMaitrise', 'iconeSecteur', 'carteZ2', 'renderZ2'].map(fonction).join('\n');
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
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="nexus-mouvement.css"><link rel="stylesheet" href="nexus-brief-zones.css"><script src="nexus-theme.js"></script><script src="nexus-icones.js"></script>' + styles + '<style>' + (mode === 'mobile' ? '' : SHELL) + '</style></head>' + corps + '<div class="phone"><div id="briefRoot"></div></div>' +
    '<script src="nexus-badge-etat.js"></script><script src="nexus-carburant-moteur.js"></script><script>const FUSEAU_STATION = "America/Martinique"; const etatStatut = s => ({ badge: NexusBadgeEtat.neutre(s) }); const NexusMoteursRegistre = { nomPublic: x => x };\n' + code +
    '\nconst B = ' + JSON.stringify(BRIEFS[jeuNom]) + '; document.getElementById("briefRoot").innerHTML = renderZ2(B) + "<div class=\\"desktop-grid\\"><div style=\\"height:900px\\">suite</div></div>";</script></body></html>';
}
// Ordre de la page et absence de colonnes (fiche validée par Guardian, 7465998705) : lecture statique du gabarit de renderBrief.
(function () {
  const assert = require('assert');
  const a = PAGE.indexOf('const rubrique = (titre, badge)'), b = PAGE.indexOf('renderRapportBrief()}', a) + 30, gab = PAGE.slice(a, b);
  const ordre = ['renderAlerteConnexion()', 'renderSondeAlertes()', 'renderZ2(BRIEF)', "rubrique('LECTURE NEXUS ET FAITS'", 'renderHeroEtSynthese(BRIEF)', 'renderCeQuiAChange(BRIEF)', 'renderForces(BRIEF)', 'renderLectureDirecteur(BRIEF)',
    "rubrique('ÉVOLUTION COMMERCIALE'", 'renderEvolution()', "rubrique('OBJECTIFS ET POTENTIEL'", 'renderObjectifsPotentiel()', "rubrique('MAÎTRISE ET VIGILANCE'", 'renderBoussole(BRIEF)', 'renderFreins(BRIEF)', 'renderDecisions(BRIEF)',
    'renderWatchlist(BRIEF)', 'renderRisques(BRIEF)', 'renderImpact(BRIEF)', 'renderCarburants(BRIEF)', "rubrique('RAPPORT'", 'renderRapportBrief()'].map(x => gab.indexOf(x));
  assert.ok(ordre.every((x, i) => x >= 0 && (i === 0 || x > ordre[i - 1])), 'ordre des groupes de la page : ' + ordre.join(','));
  assert.ok(!/desktop-grid/.test(PAGE), 'Brief n\'utilise plus la structure à deux colonnes de la vue bureau');
  console.log('  ok   ordre de la page (Performance, Lecture NEXUS et faits, Évolution, Objectifs, Maîtrise et vigilance, Rapport) et aucune colonne');
})();
(async () => {
  let cible = { mode: 'mobile', jeu: 'normal' };
  const srv = http.createServer((req, res) => { const u = req.url.split('?')[0].replace(/^\//, ''); if (u === 'p') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(page(cible.mode, cible.jeu)); } const f = path.join(D, path.basename(u)); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f)); }).listen(0);
  const port = srv.address().port; let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); srv.close(); return; }
  let n = 0, ko = 0;
  const largeurs = [375, 390, 768, 1024, 1210, 1280, 1440, 1920];
  for (const th of ['sombre', 'jour']) for (const w of largeurs) for (const menu of (w < 1000 ? ['mobile'] : ['ouvert', 'replie'])) for (const j of JEUX) {
    cible = { mode: menu, jeu: j };
    const h = w >= 1024 ? 760 : (w >= 768 ? 1000 : 740);
    const p = await nav.newPage({ viewport: { width: w, height: h } }); await p.addInitScript(t => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, th);
    p.on('pageerror', e => console.log('   pageerror: ' + e.message.slice(0, 200)));
    await p.goto(`http://localhost:${port}/p`); await p.waitForTimeout(150);
    const r = await p.evaluate(() => {
      const sec = document.querySelector('.z2'), cartes = [...document.querySelectorAll('.z2-carte')], pw = Math.round(sec.getBoundingClientRect().width);
      const tops = [...new Set(cartes.map(c => Math.round(c.getBoundingClientRect().top)))];
      const rangees = tops.map(t => cartes.filter(c => Math.round(c.getBoundingClientRect().top) === t));
      const attendu = pw >= 890 ? 4 : (pw >= 326 ? 2 : 1);
      const parRangee = rangees[0].length;
      const zone = (sel) => rangees.every(rg => { const b = rg.map(c => Math.round(c.querySelector(sel).getBoundingClientRect().bottom)); return Math.max(...b) - Math.min(...b) <= 1; });
      const tronque = cartes.filter(c => { const v = c.querySelector('.z2-valeur'); return v.scrollWidth > v.clientWidth + 1; }).map(c => c.querySelector('.z2-valeur').textContent);
      const badgesHors = [...document.querySelectorAll('.z2-carte .nbe-badge')].filter(b => { const bb = b.getBoundingClientRect(), pr = b.closest('.z2-carte').getBoundingClientRect(); return bb.right > pr.right + 1 || bb.left < pr.left - 1; }).map(b => b.textContent.trim().slice(0, 30));
      const enfants = cartes.every(c => c.children.length === 6);
      const pleine = Math.abs(sec.getBoundingClientRect().width - (document.querySelector('.phone').getBoundingClientRect().width - 40)) <= 2;
      return { pw, n: cartes.length, parRangee, attendu, aligne: zone('.z2-valeur') && zone('.z2-lib') && zone('.z2-maitrise') && zone('.z2-pied'), tronque, badgesHors, enfants, pleine, defil: document.documentElement.scrollWidth - document.documentElement.clientWidth, bas: Math.round(Math.max(...rangees[0].map(c => c.getBoundingClientRect().bottom))), vh: innerHeight };
    });
    const bon = r.n === 4 && r.parRangee === r.attendu && r.aligne && r.tronque.length === 0 && r.badgesHors.length === 0 && r.enfants && r.pleine && r.defil <= 0 && (w < 1024 || r.bas + 180 <= r.vh); // bureau, 760 px de haut : la première rangée tient dans le premier écran, avec 180 px de réserve pour l'en-tête
    n++; if (!bon) { ko++; process.exitCode = 1; console.log('  FAIL ' + th + ' ' + menu + ' ' + w + ' ' + j + ' ' + JSON.stringify(r)); }
    if (bon && j === 'normal' && menu !== 'replie') console.log('  ok   ' + th + ' ' + menu + ' ' + w + ' px : section ' + r.pw + ' px, ' + r.parRangee + ' carte(s) par rangée, valeurs alignées, rien de tronqué, bas de la première rangée à ' + r.bas + ' / ' + r.vh + ' px');
    if (process.env.CAPTURES_DIR && th === 'sombre' && j === 'normal' && menu !== 'replie') await p.screenshot({ path: path.join(process.env.CAPTURES_DIR, 'r2g-' + w + '.png') });
    await p.close();
  }
  await nav.close(); srv.close(); console.log(`\n${n - ko} réussies sur ${n}, ${ko} en échec`);
})();
