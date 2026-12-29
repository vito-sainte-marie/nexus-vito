// VERIFY-COHERENCE-DETAIL-CARTES : mesures au navigateur (Chromium, Playwright), CSS réel de NEXUS-Verify-v1.html, vrai moteur, vraie carte « Ventes théoriques ».
// On MESURE (cartes sur une ligne, bords, cibles tactiles, débordement, bascule du ⓘ au clavier, montant à six chiffres) ; on ne juge pas l'apparence.
// Aucune base, aucun réseau, aucune horloge. Usage : node test_verify_coherence_detail_cartes_playwright_20261229.js [--captures <dossier>]
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
  catch (e2) { console.log('SAUTÉ : Playwright indisponible : ' + e2.message.split('\n')[0]); process.exit(0); }
}
const DIR = __dirname;
const page = fs.readFileSync(path.join(DIR, 'NEXUS-Verify-v1.html'), 'utf8');
const moteur = fs.readFileSync(path.join(DIR, 'nexus-verify-moteur.js'), 'utf8');
const iCap = process.argv.indexOf('--captures');
const dossierCap = iCap > 0 ? process.argv[iCap + 1] : null;
if (dossierCap) fs.mkdirSync(dossierCap, { recursive: true });
const styles = (page.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
const d = page.indexOf('<div class="section-label">Ventes théoriques</div>');
const debutCarte = page.lastIndexOf('<div class="card">', d);
const finCarte = page.indexOf('<div class="card', d + 10);
assert.ok(debutCarte > 0 && finCarte > d, 'carte Ventes théoriques introuvable');
const carte = page.slice(debutCarte, finCarte);
const PHONE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}</head><body><div class="phone"><div class="content">${carte}</div></div><script>${moteur}</script></body></html>`;
const tarifs = (d) => ({ go: { prixVente: 1.7, dateEffet: d[0] }, sp95: { prixVente: 1.95, dateEffet: d[1] }, gnr: { prixVente: 1.35, dateEffet: d[2] } });
const pm = (t) => ({ mois: '2026-12', sp: t.sp95.prixVente, go: t.go.prixVente, gnr: t.gnr.prixVente, maj_par: 'Employe Fictif', maj_le: '2026-12-18T09:00:00Z' });
const MEME = ['2026-12-01', '2026-12-01', '2026-12-01'], DIFF = ['2026-12-01', '2026-12-05', '2026-11-01'];
const ETATS = {
  'deux carburants': { litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: 4005, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' },
  'trois carburants (cas du gérant)': { litres: { go: 1200, sp95: 1800, gnr: 600 }, montantPiste: 5800, prixMois: pm(tarifs(DIFF)), dateQuart: '2026-12-20' },
  // Montant à six chiffres : attendu 340 000,00 € contre 100 000,00 € saisis, écart −240 000,00 €.
  'six chiffres (écart −240 000,00 €)': { litres: { go: 200000, sp95: 0, gnr: 0 }, montantPiste: 100000, prixMois: pm(tarifs(MEME)), dateQuart: '2026-12-20' },
  'six chiffres, trois carburants': { litres: { go: 120000, sp95: 80000, gnr: 60000 }, montantPiste: 999999.99, prixMois: pm(tarifs(DIFF)), dateQuart: '2026-12-20' },
};
// Une valeur (« ≈ 871 L », « saisi 1 200 L ») ne doit jamais être coupée entre le nombre et « L » : on compte les lignes visuelles occupées par chaque valeur.
const COUPURES = `function coupures(bloc) { return [...bloc.querySelectorAll('.lit-val, .lit-saisi')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); const tops = new Set([...r.getClientRects()].map(b => Math.round(b.top))); return tops.size > 1; }).map(e => e.textContent); }`;
let n = 0; const ok = (l) => { n++; console.log('OK : ' + l); };
(async () => {
  const nav = await chromium.launch();
  try {
    for (const [largeur, haut] of [[320, 700], [390, 844], [1280, 800]]) {
      const p = await nav.newPage({ viewport: { width: largeur, height: haut } });
      await p.route('**/*', (r) => (/^(data|about|file):/.test(r.request().url()) || r.request().url().startsWith('http://verify.test/')) ? r.continue() : r.abort());
      await p.setContent(PHONE, { waitUntil: 'domcontentloaded' });
      await p.addScriptTag({ content: COUPURES });
      for (const [nom, entree] of Object.entries(ETATS)) {
        const res = await p.evaluate((entree) => {
          const M = window.NexusVerifyMoteur;
          const bloc = document.getElementById('coherenceLitrageMontant');
          const r = M.controlerCoherenceLitrageMontant(entree);
          bloc.setAttribute('data-etat', r.etat);
          bloc.innerHTML = M.rendreBlocCoherenceHtml(r, 'coherenceDetailForm');
          M.basculerDetailCoherence(bloc.querySelector('[data-coh-lien]'));
          const rect = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, left: b.left, right: b.right, h: b.height, w: b.width }; };
          const out = { etat: r.etat, bloc: rect(bloc), debordePage: document.documentElement.scrollWidth > window.innerWidth };
          const cartes = [...bloc.querySelectorAll('.coh-cartes > .coh-carte')];
          out.cartes = cartes.map(rect);
          out.cartesTexteDebordant = cartes.map(c => [...c.querySelectorAll('.coh-nb, .coh-pct, .coh-lib')].some(e => e.scrollWidth > e.clientWidth + 0.5 || e.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.5));
          out.cartesHorsBloc = cartes.some(c => c.getBoundingClientRect().right > bloc.getBoundingClientRect().right + 0.5 || c.getBoundingClientRect().left < bloc.getBoundingClientRect().left - 0.5);
          out.blocDebordeX = bloc.scrollWidth > bloc.clientWidth + 0.5;
          const info = bloc.querySelector('[data-coh-info]'); out.info = rect(info);
          const lit = bloc.querySelector('.coh-carte-lit'); out.lit = rect(lit);
          out.litDebordeX = lit.scrollWidth > lit.clientWidth + 0.5;
          out.noms = [...bloc.querySelectorAll('.lit-nom')].map(e => e.textContent);
          out.lignesLit = [...bloc.querySelectorAll('.lit-ligne')].map(e => { const b = rect(e); return { w: b.w, deborde: e.scrollWidth > e.clientWidth + 0.5 }; });
          out.valeursCoupees = coupures(bloc);
          out.ecartTexte = bloc.querySelector('.coh-nb-ecart').textContent;
          out.hauteur = rect(bloc).h;
          // cible du ⓘ : le centre du bouton rend bien le bouton
          info.scrollIntoView({ block: 'center' }); const c = rect(info); const el = document.elementFromPoint(c.left + c.w / 2, c.top + c.h / 2);
          out.infoAtteint = el === info || info.contains(el);
          return out;
        }, entree);
        const e = `${largeur} px, ${nom}`;
        assert.strictEqual(res.debordePage, false, e + ' : défilement horizontal de la page');
        assert.strictEqual(res.cartes.length, 3, e);
        const tops = res.cartes.map(c => Math.round(c.top));
        // Une ligne tant que les trois montants tiennent (390 et 1 280 px, montants courants) ; au-delà (320 px, six chiffres) les cartes passent à la ligne sans rien couper.
        const uneLigneAttendue = largeur >= 390 && !/six chiffres/.test(nom);
        if (uneLigneAttendue) assert.ok(tops.every(t => Math.abs(t - tops[0]) <= 1), e + ' : les trois cartes ne sont pas sur une ligne : ' + tops.join(','));
        assert.ok(!res.cartesHorsBloc, e + ' : une carte sort du bloc');
        assert.ok(!res.blocDebordeX, e + ' : le bloc déborde horizontalement');
        assert.ok(res.cartesTexteDebordant.every(x => !x), e + ' : un montant déborde de sa carte : ' + JSON.stringify(res.cartesTexteDebordant) + ' (écart ' + res.ecartTexte + ')');
        assert.ok(!res.litDebordeX && res.lignesLit.every(l => !l.deborde), e + ' : la carte Litrages possibles déborde');
        assert.deepStrictEqual(res.valeursCoupees, [], e + ' : une valeur de litrage est coupée au milieu : ' + JSON.stringify(res.valeursCoupees));
        assert.ok(res.info.h >= 44 && res.info.w >= 44, e + ' : ⓘ ' + res.info.w + ' x ' + res.info.h);
        assert.ok(res.infoAtteint, e + ' : le ⓘ est recouvert');
        assert.strictEqual(JSON.stringify(res.noms.filter(x => ['Gasoil', 'SP95', 'GNR'].includes(x))), JSON.stringify(['Gasoil', 'SP95', 'GNR'].filter(x => res.noms.includes(x))), e + ' : ordre des litrages ' + res.noms.join(','));
        console.log('   mesure ' + e + ' : ' + JSON.stringify({ hauteurBloc: Math.round(res.hauteur), cartesL: res.cartes.map(c => Math.round(c.w)), info: [Math.round(res.info.w), Math.round(res.info.h)], ecart: res.ecartTexte }));
        ok(e + ' : cartes dans le bloc (une ligne si elles tiennent), aucun montant ne déborde, ⓘ 44 px atteignable, litrages dans l\'ordre du catalogue');
        if (dossierCap && (largeur === 390 || largeur === 1280)) { await p.screenshot({ path: path.join(dossierCap, `cartes-${largeur}-${nom.replace(/[^a-z0-9]+/gi, '-')}.png`), fullPage: true }); }
      }
      // clavier : Entrée ouvre la phrase du seuil, Échap la referme (vrai DOM)
      const kb = await p.evaluate(async (entree) => {
        const M = window.NexusVerifyMoteur, bloc = document.getElementById('coherenceLitrageMontant');
        bloc.innerHTML = M.rendreBlocCoherenceHtml(M.controlerCoherenceLitrageMontant(entree), 'coherenceDetailForm');
        M.basculerDetailCoherence(bloc.querySelector('[data-coh-lien]'));
        document.addEventListener('click', (e) => { const i = e.target.closest && e.target.closest('[data-coh-info]'); if (i) M.basculerSeuilCoherence(i); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') M.fermerSeuilsCoherence(document); });
        return true;
      }, ETATS['trois carburants (cas du gérant)']);
      await p.focus('[data-coh-info]'); await p.keyboard.press('Enter');
      const ouvert = await p.evaluate(() => ({ exp: document.querySelector('[data-coh-info]').getAttribute('aria-expanded'), visible: getComputedStyle(document.getElementById('coherenceDetailForm-seuil')).display !== 'none', texte: document.getElementById('coherenceDetailForm-seuil').textContent, deborde: document.documentElement.scrollWidth > window.innerWidth }));
      assert.strictEqual(ouvert.exp, 'true'); assert.ok(ouvert.visible); assert.ok(ouvert.texte.startsWith('Alerte au-delà de 290,00 €')); assert.strictEqual(ouvert.deborde, false);
      await p.keyboard.press('Escape');
      const ferme = await p.evaluate(() => ({ exp: document.querySelector('[data-coh-info]').getAttribute('aria-expanded'), visible: getComputedStyle(document.getElementById('coherenceDetailForm-seuil')).display !== 'none' }));
      assert.strictEqual(ferme.exp, 'false'); assert.strictEqual(ferme.visible, false);
      ok(`${largeur} px : Entrée ouvre la phrase du seuil (« Alerte au-delà de 290,00 € … »), Échap la referme`);
      await p.close();
    }
    // Recette de Guardian (320 px) : aucune valeur (« ≈ 871 L », « saisi 1 200 L ») ne se coupe entre le nombre et « L », avec trois carburants et des montants à six chiffres, y compris à des litrages extrêmes.
    // Le mutant (nowrap et retour à la ligne retirés, soit le CSS de e296c3ce) doit en couper au moins une dans une ligne forcée à 150 px (plus étroite que toute largeur réelle) : la mesure mord ; le vrai CSS n'en coupe aucune dans la même ligne.
    const EXTREMES = Object.values(ETATS).concat([{ litres: { go: 1234567, sp95: 2345678, gnr: 3456789 }, montantPiste: 999999.99, prixMois: pm(tarifs(DIFF)), dateQuart: '2026-12-20' }]);
    const MUTANTS = [['vrai CSS', (x) => x, false], ['le nowrap et le flex-wrap retirés (CSS de e296c3ce)', (x) => x.replace(/ white-space:nowrap;\}/g, '}').replace('.lit-ligne{display:flex; flex-wrap:wrap; ', '.lit-ligne{display:flex; '), true]];
    for (const [nomM, muter, doitCouper] of MUTANTS) {
      const css = muter(styles);
      assert.strictEqual(css !== styles, doitCouper, 'le mutant « ' + nomM + ' » ne change rien');
      const p = await nav.newPage({ viewport: { width: 320, height: 700 } });
      await p.route('**/*', (r) => (/^(data|about|file):/.test(r.request().url()) || r.request().url().startsWith('http://verify.test/')) ? r.continue() : r.abort());
      // ligne forcée à 150 px : plus étroite que n'importe quelle largeur réelle, pour que la mesure ait de quoi mordre
      await p.setContent(PHONE.replace(styles, () => css + '<style>.coherence .lit-ligne{width:150px}</' + 'style>'), { waitUntil: 'domcontentloaded' });
      await p.addScriptTag({ content: COUPURES });
      let coupees = 0;
      for (const entree of EXTREMES) {
        coupees += await p.evaluate((entree) => { const M = window.NexusVerifyMoteur, bloc = document.getElementById('coherenceLitrageMontant'); bloc.innerHTML = M.rendreBlocCoherenceHtml(M.controlerCoherenceLitrageMontant(entree), 'coherenceDetailForm'); M.basculerDetailCoherence(bloc.querySelector('[data-coh-lien]')); return coupures(bloc).length; }, entree);
      }
      if (doitCouper) assert.ok(coupees > 0, 'mutant « ' + nomM + ' » : aucune valeur coupée à 320 px, la mesure ne mord pas');
      else assert.strictEqual(coupees, 0, nomM + ' : ' + coupees + ' valeur(s) coupée(s) à 320 px');
      ok(nomM + ' : ' + coupees + ' valeur(s) coupée(s) à 320 px sur ' + EXTREMES.length + ' cas (' + (doitCouper ? 'la mesure rougit' : 'aucune coupure') + ')');
      await p.close();
    }
  } finally { await nav.close(); }
  console.log('\nMesures navigateur : ' + n + ' vérifications.');
})().catch((e) => { console.error(e); process.exit(1); });
