'use strict';
// MARGE-STOCK-CARBURANT (lot 2) : MESURE du rendu réel de la rubrique dans Chromium. Le HTML est celui que produit nexus-carburant-marge-affichage.js (jamais écrit à la main),
// posé dans la feuille de style de la vraie page NEXUS-Carburants-Pilotage-v1.html (ses blocs <style>, Nuit et Jour). Valeurs fictives (Station A).
// Usage : node docs/conception/maquettes/marge-stock-carburant-mesure-rendu.js [dossier de sortie des captures]
// Mesure : débordement horizontal, cibles tactiles de 44 px, mention « estimée » visible à côté du chiffre, aide au clic et au clavier. Rien d'autre n'est affirmé.
const fs = require('fs');
const path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const RACINE = path.join(__dirname, '..', '..', '..');
const O = require(path.join(RACINE, 'marge-outils-epreuves.js'));
const { M, Q } = O.chargerMoteurEtQualification();
const fen = {}; const MG = O.chargerModule(O.SRC.noyau, fen); fen.NexusCarburantMarge = MG; fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
const A = O.chargerModule(O.SRC.affichage, fen);

const page = O.lire('NEXUS-Carburants-Pilotage-v1.html');
const styles = (page.match(/<style[^>]*>[\s\S]*?<\/style>/g) || []).join('\n');
const run = (s) => MG.analyserMarge(O.entreesRecette(M, Q, s));
const l = O.livraisonsRecette(); l.go.push(O.livraison('2026-12-10', 1.61));
const SCENES = {
  'recette confirmée': A.rendre({ type: 'mois', resultat: run() }),
  'coût estimé (livraison dans le quart)': A.rendre({ type: 'mois', resultat: run({ livraisons: l }) }),
  'comparaison indisponible': A.rendre({ type: 'mois', resultat: run({ quarts: O.quartsRecette().filter(x => !(x.date === '2026-11-10' && x.quart === '2')) }) }),
  'marge indisponible': A.rendre({ type: 'mois', resultat: run({ livraisons: { go: [], sp95: [], gnr: [] } }) }),
};
// Coquille : mobile = .phone de la page (largeur 100 %, 460 px au plus) ; bureau = les règles de nexus-desktop.js reprises ici (menu de 230 px, .phone sans max-width, flex:1).
const doc = (corps, theme, bureau) => '<!doctype html><html lang="fr"' + (theme === 'jour' ? ' data-theme="jour"' : '') + '><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + styles
  + (bureau ? '<style>body.nexus-desktop{justify-content:flex-start !important; align-items:stretch;} body.nexus-desktop > .phone{max-width:none !important; flex:1; min-width:0; border-left:none !important;} .menu-fictif{width:230px; flex-shrink:0;}</style>' : '')
  + '</head><body' + (bureau ? ' class="nexus-desktop"' : '') + '>' + (bureau ? '<div class="menu-fictif"></div>' : '') + '<div class="phone"><section class="sec"><div class="accordion-card"><div class="accordion-body" style="padding-top:14px"><div id="margeZone" class="marge-rubrique">' + corps + '</div></div></div></section></div></body></html>';

(async () => {
  const sortie = process.argv[2] || '/tmp/marge-mesure'; fs.mkdirSync(sortie, { recursive: true });
  const b = await pw.chromium.launch(); const res = []; const aides = [];
  for (const theme of ['nuit', 'jour']) for (const largeur of [320, 390, 1280]) {
    const p = await b.newPage({ viewport: { width: largeur, height: 900 } });
    for (const nom of Object.keys(SCENES)) {
      await p.setContent(doc(SCENES[nom], theme, largeur > 820)); await p.waitForTimeout(50);
      const m = await p.evaluate(() => {
        const z = document.querySelector('#margeZone'), r = z.getBoundingClientRect();
        const debords = [...z.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > r.right + 0.5 && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).length;
        const cibles = [...z.querySelectorAll('button')].filter(e => e.getBoundingClientRect().width > 0).map(e => { const x = e.getBoundingClientRect(); return [Math.round(x.width), Math.round(x.height)]; });
        const mentions = [...z.querySelectorAll('.marge-mention')].map(e => ({ texte: e.textContent, voisin: (e.previousSibling && e.previousSibling.textContent || '').trim().slice(-14), vu: e.getBoundingClientRect().width > 0 }));
        return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, zoneW: Math.round(r.width), debords, cibles, nbMentions: mentions.length, mentionsVisibles: mentions.every(x => x.vu), dispo: getComputedStyle(z.querySelector('.marge-cartes') || z).display, colonnes: z.querySelector('.marge-cartes') ? getComputedStyle(z.querySelector('.marge-cartes')).gridTemplateColumns.split(' ').length : null };
      });
      res.push({ theme, largeur, scene: nom, ...m });
      if (nom === 'coût estimé (livraison dans le quart)') await p.screenshot({ path: path.join(sortie, 'marge-' + theme + '-' + largeur + '.png'), fullPage: true });
    }
    // aide au clavier (focus puis Échap) sur la scène confirmée
    // aide des colonnes : clic (toucher), focus clavier, Échap ; les modules de production sont chargés dans la page de mesure
    if (largeur === 390) {
      await p.setContent(doc(SCENES['recette confirmée'], theme, false));
      await p.addScriptTag({ content: O.lire('nexus-formats-fr.js') }); await p.addScriptTag({ content: O.SRC.noyau }); await p.addScriptTag({ content: O.SRC.affichage });
      await p.evaluate(() => window.NexusCarburantMargeAffichage.brancher(document.querySelector('#margeZone')));
      const etat = () => p.evaluate(() => { const b = document.querySelector('[data-marge-aide="vente"]'); const t = document.getElementById('marge-bulle-vente'); return { expanded: b.getAttribute('aria-expanded'), visible: !t.hidden && t.getBoundingClientRect().width > 0 }; });
      await p.click('[data-marge-aide="vente"]'); const apresClic = await etat();
      await p.keyboard.press('Escape'); const apresEchap = await etat();
      await p.focus('[data-marge-aide="achat"]'); const apresFocus = await p.evaluate(() => !document.getElementById('marge-bulle-achat').hidden);
      aides.push({ theme, apresClic, apresEchap, apresFocus });
    }
    await p.close();
  }
  await b.close();
  const pb = res.filter(r => r.scrollW > r.innerW || r.debords > 0 || r.cibles.some(c => c[1] < 44 || c[0] < 44));
  console.log(JSON.stringify(res.map(r => ({ theme: r.theme, l: r.largeur, scene: r.scene, scrollW: r.scrollW, innerW: r.innerW, debords: r.debords, cibles: r.cibles.length ? 'min ' + Math.min.apply(null, r.cibles.map(c => Math.min(c[0], c[1]))) + ' px' : 'aucune', mentions: r.nbMentions + (r.mentionsVisibles ? ' visibles' : ' NON visibles'), colonnes: r.colonnes })), null, 1));
  console.log('AIDE : ' + JSON.stringify(aides));
  const aideOk = aides.every(a => a.apresClic.expanded === 'true' && a.apresClic.visible && a.apresEchap.expanded === 'false' && !a.apresEchap.visible && a.apresFocus);
  if (!aideOk) pb.push('aide');
  console.log(pb.length ? 'ÉCARTS : ' + pb.length : 'OK : aucun débordement horizontal, toutes les cibles à 44 px au moins');
  process.exit(pb.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
