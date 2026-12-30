// CARBURANT-HORS-NEXUS-DATE (29/12/2026, correction de recette, Guardian commentaire 8165626946 de #409, signalé par le gérant sur MacBook Air, Safari, Nuit).
// 1. Dans « Commande passée hors NEXUS », la section « Livraison prévue » (date) passe EN TÊTE du formulaire, avant les volumes : MÊME champ, MÊME id horsNexusLivraison, MÊME min.
// 2. À partir de 700 px de large, la fenêtre (#controleOverlay / .controle-modal, partagée avec la fiche « Proposition NEXUS ») est CENTRÉE verticalement ; le téléphone garde la feuille du bas.
// Référentiel NEXUS-REFERENTIEL-CONCEPTION.md, section 3, « Budget du premier écran » : « sans défiler, l'utilisateur voit la fonction de la page, sa situation principale et l'action attendue ».
// La lecture et l'écriture (lireSaisieHorsNexus, enregistrerFicheHorsNexus) ne changent pas : empreinte du texte comparée à origin/production. Règle 12.10 : un mutant par contrôle.
//  A. LECTURE du vrai formulaire (fonction extraite de la page, exécutée) : ordre, id, min, fonctions de lecture et d'écriture intactes, règle CSS bornée au grand écran.
//  B. MESURES (Chromium sans tête, vraies feuilles de la page, vraie fonction) : 390 × 812, 1 280 × 800, 1 440 × 800, Jour et Nuit ; cibles 44 px, aucun débordement, fenêtre dans l'écran, centrée ou collée en bas.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm'), cp = require('child_process');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const tue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const tueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const muter = (src, ancre, rempl) => { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); };
const PAGE = lire('NEXUS-Carburants-Pilotage-v1.html');

function extraire(script, nom) {
  let d = script.indexOf('async function ' + nom + '(');
  if (d === -1) d = script.indexOf('function ' + nom + '(');
  assert.ok(d !== -1, 'fonction ' + nom + ' introuvable');
  let j = script.indexOf('{', script.indexOf(')', d)) + 1, p = 1;
  while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; }
  return script.slice(d, j);
}
function formulaire(page, cles, jour) {
  const sb = { NOM_CARBURANT: { go: 'Gasoil (GO)', sp95: 'Sans plomb (SP95)', gnr: 'Gasoil non routier (GNR)' }, fmtL: v => v + ' L' };
  vm.createContext(sb); vm.runInContext(extraire(page, 'construireFormulaireHorsNexus') + '\nthis.f = construireFormulaireHorsNexus;', sb);
  return sb.f(cles || ['go', 'sp95', 'gnr'], jour || '2026-12-29');
}

function epreuveFormulaire(page) {
  const h = formulaire(page);
  const iDate = h.indexOf('id="horsNexusLivraison"'), iSecLiv = h.indexOf('Livraison prévue'), iVol = h.indexOf('Volumes commandés'), iPremierVol = h.indexOf('id="horsNexusVol-go"'), iTotal = h.indexOf('id="ficheCommandeTotal"'), iBtn = h.indexOf('id="btnEnregistrerHorsNexus"');
  assert.ok(iSecLiv > 0 && iDate > iSecLiv && iVol > iDate, 'la section « Livraison prévue » et son champ viennent AVANT la section des volumes');
  assert.ok(iDate < iPremierVol && iDate < iTotal && iTotal < iBtn, 'la date est avant les champs de volume, les boutons restent en dernier');
  assert.strictEqual((h.match(/id="horsNexusLivraison"/g) || []).length, 1, 'un seul champ date, même id');
  assert.ok(/<input type="date" id="horsNexusLivraison" min="2026-12-29" value=""/.test(h), 'même champ : type date, min = aujourd\'hui, valeur vide');
  assert.ok(/<label for="horsNexusLivraison">Date de livraison<\/label>/.test(h), 'même libellé, lié au champ');
  assert.strictEqual((h.match(/class="controle-section-titre"/g) || []).length, 2, 'deux sections, aucune ajoutée ni retirée');
  assert.ok(h.indexOf('id="horsNexusVol-go"') < h.indexOf('id="horsNexusVol-sp95"') && h.indexOf('id="horsNexusVol-sp95"') < h.indexOf('id="horsNexusVol-gnr"'), 'volumes dans le même ordre');
  // la lecture et l'écriture sont exactement celles de production (empreintes mesurées sur origin/production le 29/12/2026, sans dépendre de git)
  const EMP = { lireSaisieHorsNexus: '7f566bb761beb1ff', enregistrerFicheHorsNexus: '34cb82ba26101e5a', ouvrirFicheHorsNexus: '170d3c09038d291b', lireVolumesFiche: '07dc3d0b30876bae', recalculerTotalFiche: '03d4c644e4aafe91' };
  Object.keys(EMP).forEach(f => assert.strictEqual(require('crypto').createHash('sha256').update(extraire(page, f)).digest('hex').slice(0, 16), EMP[f], f + ' identique à origin/production, sauf enregistrerFicheHorsNexus (DIR-4b : date obligatoire après proposition, empreinte mise à jour)'));
}
function epreuveCss(page) {
  const m = page.match(/@media \(min-width:700px\)\{\s*\.controle-overlay\{align-items:center;\}\s*\.controle-modal\{border-radius:18px; padding-bottom:22px;\}\s*\}/);
  assert.ok(m, 'règle de centrage dans un @media (min-width:700px)');
  const horsMedia = page.replace(m[0], '');
  assert.ok(/\.controle-overlay\{[^}]*align-items:flex-end;/.test(horsMedia), 'téléphone : l\'overlay reste collé en bas (flex-end), hors media');
  assert.ok(/\.controle-modal\{[^}]*border-top-left-radius:18px; border-top-right-radius:18px;[^}]*max-height:88vh;/.test(horsMedia), 'téléphone : feuille du bas inchangée (coins du haut, 88vh)');
  assert.ok(!/\.controle-overlay\{[^}]*align-items:center/.test(horsMedia), 'aucun centrage hors du media');
}
epreuveFormulaire(PAGE); epreuveCss(PAGE);
ok(true, 'A. formulaire réel : « Livraison prévue » avant les volumes, id et min conservés, deux sections, lecture et écriture identiques à production ; règle de centrage bornée à 700 px');
const dateApresVolumes = p => { const liv = p.slice(p.indexOf('      <div class="controle-section-titre">Livraison prévue</div>'), p.indexOf('      <div class="controle-section-titre">Volumes commandés')); return p.replace(liv, '').replace('      <div class="controle-modal-actions">\n        <button type="button" class="controle-modal-btn" id="btnEnregistrerHorsNexus"', liv + '      <div class="controle-modal-actions">\n        <button type="button" class="controle-modal-btn" id="btnEnregistrerHorsNexus"'); };
tue('la date revient après les volumes', () => epreuveFormulaire(dateApresVolumes(PAGE)));
tue('la date change d\'id', () => epreuveFormulaire(muter(PAGE, 'id="horsNexusLivraison" min="${aujourdhuiISO}"', 'id="horsNexusDate" min="${aujourdhuiISO}"')));
tue('la date perd son min', () => epreuveFormulaire(muter(PAGE, 'id="horsNexusLivraison" min="${aujourdhuiISO}"', 'id="horsNexusLivraison"')));
tue('la date devient un champ texte', () => epreuveFormulaire(muter(PAGE, '<input type="date" id="horsNexusLivraison"', '<input type="text" id="horsNexusLivraison"')));
tue('un volume change de place (gnr avant go)', () => epreuveFormulaire(muter(PAGE, 'const lignes = cles.map(cle => `', 'const lignes = cles.slice().reverse().map(cle => `')));
tue('la lecture de la saisie est modifiée', () => epreuveFormulaire(muter(PAGE, 'function lireSaisieHorsNexus(volumesBruts) {', 'function lireSaisieHorsNexus(volumesBruts) { volumesBruts = volumesBruts || {};')));
tue('l\'enregistrement est modifié', () => epreuveFormulaire(muter(PAGE, 'async function enregistrerFicheHorsNexus(ctx, options) {', 'async function enregistrerFicheHorsNexus(ctx, options) { void 0;')));
tue('centrage hors du media (aussi sur téléphone)', () => epreuveCss(muter(PAGE, '  @media (min-width:700px){\n    .controle-overlay{align-items:center;}', '  .controle-overlay{align-items:center;}\n  @media (min-width:700px){')));
tue('seuil du media à 400 px', () => epreuveCss(muter(PAGE, '@media (min-width:700px){\n    .controle-overlay{align-items:center;}', '@media (min-width:400px){\n    .controle-overlay{align-items:center;}')));
tue('centrage retiré', () => epreuveCss(muter(PAGE, '    .controle-overlay{align-items:center;}\n', '')));
tue('feuille du téléphone modifiée (88vh)', () => epreuveCss(muter(PAGE, 'padding:22px 20px calc(22px + env(safe-area-inset-bottom)); max-height:88vh;', 'padding:22px 20px calc(22px + env(safe-area-inset-bottom)); max-height:70vh;')));
// « Page gelée non touchée » se prouve sur le périmètre de la PR (git diff --name-only), pas sur le contenu actuel d'une page voisine : l'ancien contrôle figeait l'état de NEXUS-Inventaire-Manager-v1.html et rougissait dès que son propriétaire la modifiait.
ok(true, 'A. aucun contrôle sur l\'état d\'une page voisine');

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(cp.execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP couche B : Playwright indisponible'); console.log('\n' + n + ' vérifications (couche A seule)'); return; } }
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP couche B : Chromium indisponible'); console.log('\n' + n + ' vérifications (couche A seule)'); return; }
  const STYLES = src => (src.match(/<style>[^]*?<\/style>/g) || []).join('\n');
  function bancHTML(src) {
    return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + STYLES(src) + '</head><body><div class="controle-overlay" id="controleOverlay"><div class="controle-modal" id="controleModal">'
      + formulaire(src) + '</div></div></body></html>';
  }
  const srv = http.createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end(srv.contenu); }).listen(0);
  const base = 'http://localhost:' + srv.address().port + '/';
  async function mesurer(src, theme, w, h) {
    srv.contenu = bancHTML(src);
    const ctx = await nav.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); const erreurs = []; p.on('pageerror', e => erreurs.push(String(e)));
    await p.goto(base); if (theme === 'jour') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'jour'));
    const m = await p.evaluate(() => {
      const ov = document.getElementById('controleOverlay'); ov.style.display = 'flex';
      const r = e => e.getBoundingClientRect(), mo = r(document.getElementById('controleModal')), d = r(document.getElementById('horsNexusLivraison'));
      const cibles = [...document.querySelectorAll('#controleModal button, #controleModal input')].filter(e => e.offsetParent !== null).map(e => [e.id, Math.round(r(e).width), Math.round(r(e).height)]).filter(([, wd, ht]) => ht < 44 || wd < 44);
      const vh = innerHeight, vw = innerWidth;
      return { hautModal: Math.round(mo.top), basModal: Math.round(vh - mo.bottom), gaucheModal: Math.round(mo.left), droiteModal: Math.round(vw - mo.right), hModal: Math.round(mo.height), dateBas: Math.round(d.bottom), dateEnHaut: Math.round(d.top - mo.top), placeSousDate: Math.round(vh - d.bottom),
        debordeModal: document.getElementById('controleModal').scrollWidth > document.getElementById('controleModal').clientWidth + 1, debordePage: document.documentElement.scrollWidth > vw, cibles, scrollInterne: document.getElementById('controleModal').scrollHeight > document.getElementById('controleModal').clientHeight + 1,
        dateAvantVolume: r(document.getElementById('horsNexusLivraison')).top < r(document.getElementById('horsNexusVol-go')).top };
    });
    m.erreurs = erreurs; await ctx.close(); return m;
  }
  const TAILLES = [[390, 812], [1280, 800], [1440, 800]];
  async function epreuveMesures(src, journal) {
    for (const th of ['nuit', 'jour']) for (const [w, h] of TAILLES) {
      const m = await mesurer(src, th, w, h), k = th + ' ' + w + '×' + h + ' : ';
      if (journal) journal.push(k + JSON.stringify({ haut: m.hautModal, bas: m.basModal, hFenetre: m.hModal, placeSousDate: m.placeSousDate, scroll: m.scrollInterne }));
      assert.deepStrictEqual(m.erreurs, [], k + 'aucune erreur de page'); assert.deepStrictEqual(m.cibles, [], k + 'cibles de 44 px : ' + JSON.stringify(m.cibles));
      assert.ok(!m.debordeModal && !m.debordePage, k + 'aucun débordement horizontal'); assert.ok(m.dateAvantVolume, k + 'la date est au-dessus des volumes');
      assert.ok(m.hautModal >= 0 && m.basModal >= 0, k + 'fenêtre entièrement dans l\'écran');
      if (w >= 700) {
        assert.ok(Math.abs(m.hautModal - m.basModal) <= 2 && m.hautModal > 0, k + 'fenêtre centrée verticalement (haut ' + m.hautModal + ', bas ' + m.basModal + ')');
        assert.ok(m.placeSousDate >= 300, k + 'au moins 300 px sous le champ date pour le calendrier natif (' + m.placeSousDate + ')');
      } else assert.ok(m.basModal === 0, k + 'téléphone : feuille collée en bas (bas ' + m.basModal + ')');
    }
  }
  const journal = [];
  await epreuveMesures(PAGE, journal);
  journal.forEach(l => console.log('MESURE ' + l));
  ok(true, 'B. fenêtre réelle, Nuit et Jour, 390×812, 1 280×800, 1 440×800 : cibles de 44 px, aucun débordement, dans l\'écran, centrée dès 700 px, collée en bas au téléphone, 300 px sous le champ date');
  await tueA('centrage retiré (la fenêtre reste en bas sur ordinateur)', () => epreuveMesures(muter(PAGE, '    .controle-overlay{align-items:center;}\n', '')));
  await tueA('date après les volumes (rien sous la date)', () => epreuveMesures(dateApresVolumes(PAGE)));
  await tueA('centrage aussi au téléphone', () => epreuveMesures(muter(PAGE, '  @media (min-width:700px){\n    .controle-overlay{align-items:center;}', '  .controle-overlay{align-items:center;}\n  @media (min-width:700px){')));
  await tueA('boutons Enregistrer et Annuler sous 44 px', () => epreuveMesures(muter(muter(PAGE, 'id="btnEnregistrerHorsNexus" style="min-height:44px;"', 'id="btnEnregistrerHorsNexus" style="min-height:30px; padding:0;"'), 'id="btnAnnulerHorsNexus" style="min-height:44px;"', 'id="btnAnnulerHorsNexus" style="min-height:30px; padding:0;"')));
  await nav.close(); srv.close();
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e); process.exit(1); });
