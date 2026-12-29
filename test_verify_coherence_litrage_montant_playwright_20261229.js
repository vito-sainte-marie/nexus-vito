// VERIFY-COHERENCE-LITRAGE-MONTANT : mesures au navigateur (Chromium, Playwright). Tests 26 et 29 de la fiche.
// RÉEL : les vrais blocs <style> de NEXUS-Verify-v1.html, la vraie carte « Ventes théoriques » du formulaire, le vrai nexus-verify-moteur.js
// (rendu et bascule). SIMULÉ : rien d'autre, la page entière n'est pas chargée (authentification et base). Aucune base, aucun réseau, aucune horloge.
// On MESURE (hauteur des cibles, débordement, taille de police, contrastes, aria) ; on ne juge pas l'apparence.
// Usage : node test_verify_coherence_litrage_montant_playwright_20261229.js [--captures <dossier>]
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
const PHONE = (themeAttr) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}</head><body ${themeAttr || ''}><div class="phone"><div class="content">${carte}</div></div><script>${moteur}</script></body></html>`;

const T = { go: { prixVente: 1.7, dateEffet: '2026-12-01' }, sp95: { prixVente: 1.95, dateEffet: '2026-12-01' }, gnr: { prixVente: 1.35, dateEffet: '2026-11-15' } };
const pm = (t) => ({ mois: '2026-12', sp: t.sp95.prixVente, go: t.go.prixVente, gnr: t.gnr.prixVente, maj_par: 'Employe Fictif', maj_le: '2026-12-18T09:00:00Z' });
const ETATS = {
  alerte: { litres: { go: 1200, sp95: 1800, gnr: 0 }, montantPiste: 4005, prixMois: pm(T), dateQuart: '2026-12-28' },
  coherent: { litres: { go: 100, sp95: 0, gnr: 0 }, montantPiste: 170, prixMois: pm(T), dateQuart: '2026-12-28' },
  impossible: { litres: { go: 100, sp95: 100, gnr: 0 }, montantPiste: 500, prixMois: null, dateQuart: '2026-12-28' },
};

let n = 0; const ok = (l) => { n++; console.log('OK : ' + l); };
(async () => {
  const nav = await chromium.launch();
  try {
    for (const [largeur, haut] of [[390, 844], [1280, 800]]) {
      const p = await nav.newPage({ viewport: { width: largeur, height: haut } });
      await p.route('**/*', (r) => (/^(data|about|file):/.test(r.request().url()) || r.request().url().startsWith('http://verify.test/')) ? r.continue() : r.abort());
      await p.setContent(PHONE(), { waitUntil: 'domcontentloaded' });
      for (const [nom, entree] of Object.entries(ETATS)) {
        const res = await p.evaluate(({ entree, nom }) => {
          const M = window.NexusVerifyMoteur;
          const bloc = document.getElementById('coherenceLitrageMontant');
          const r = M.controlerCoherenceLitrageMontant(entree);
          bloc.setAttribute('data-etat', r.etat);
          bloc.innerHTML = M.rendreBlocCoherenceHtml(r, 'coherenceDetailForm');
          const rect = (el) => { const b = el.getBoundingClientRect(); return { h: Math.round(b.height * 100) / 100, w: Math.round(b.width * 100) / 100, left: b.left, right: b.right }; };
          const lien = bloc.querySelector('[data-coh-lien]');
          const out = { etat: r.etat, blocRect: rect(bloc), debordeX: document.documentElement.scrollWidth > window.innerWidth, minPolice: 99, contrastes: [] };
          const luminance = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
          const fondEffectif = (el) => { let e = el; while (e) { const c = getComputedStyle(e).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || Number(m[3]) > 0.99)) return c; e = e.parentElement; } return 'rgb(0,0,0)'; };
          bloc.querySelectorAll('*').forEach((el) => {
            const cs = getComputedStyle(el);
            if (el.textContent && el.children.length === 0 && cs.display !== 'none') {
              out.minPolice = Math.min(out.minPolice, parseFloat(cs.fontSize));
              if (el.offsetParent !== null || el === lien) {
                const L1 = luminance(cs.color), L2 = luminance(fondEffectif(el));
                out.contrastes.push(Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100);
              }
            }
          });
          if (lien) {
            out.lienRect = rect(lien);
            out.ariaAvant = lien.getAttribute('aria-expanded');
            const detail = document.getElementById(lien.getAttribute('aria-controls'));
            out.detailMasqueAvant = detail.hasAttribute('hidden') && getComputedStyle(detail).display === 'none';
            out.hauteurReplie = rect(bloc).h;
            M.basculerDetailCoherence(lien);
            out.ariaApres = lien.getAttribute('aria-expanded');
            out.detailVisibleApres = !detail.hasAttribute('hidden') && getComputedStyle(detail).display !== 'none';
            out.hauteurDeplie = rect(bloc).h;
            out.debordeXDeplie = document.documentElement.scrollWidth > window.innerWidth;
            out.contrastesDeplie = [...detail.querySelectorAll('li')].map((el) => { const cs = getComputedStyle(el); const L1 = luminance(cs.color), L2 = luminance(fondEffectif(el)); return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100; });
            out.minPoliceDeplie = Math.min(...[...detail.querySelectorAll('li')].map((el) => parseFloat(getComputedStyle(el).fontSize)));
            M.basculerDetailCoherence(lien);
            out.ariaRefermé = lien.getAttribute('aria-expanded');
          }
          const champ = document.getElementById('v_montant_piste'); out.champH = champ ? rect(champ).h : null;
          return out;
        }, { entree, nom });
        const etiquette = `${largeur} px, ${nom}`;
        assert.strictEqual(res.debordeX, false, etiquette + ' : défilement horizontal');
        assert.ok(res.minPolice >= 11, etiquette + ' : police ' + res.minPolice);
        res.contrastes.forEach((c) => assert.ok(c >= 4.5, etiquette + ' : contraste ' + c));
        if (res.lienRect) {
          assert.ok(res.lienRect.h >= 44 && res.lienRect.w >= 44, etiquette + ' : lien ' + res.lienRect.h + ' x ' + res.lienRect.w);
          assert.strictEqual(res.ariaAvant, 'false'); assert.strictEqual(res.detailMasqueAvant, true);
          assert.strictEqual(res.ariaApres, 'true'); assert.strictEqual(res.detailVisibleApres, true);
          assert.strictEqual(res['ariaRefermé'], 'false');
          assert.strictEqual(res.debordeXDeplie, false, etiquette + ' : débordement détail déplié');
          assert.ok(res.minPoliceDeplie >= 11); res.contrastesDeplie.forEach((c) => assert.ok(c >= 4.5, etiquette + ' : contraste détail ' + c));
          assert.ok(res.hauteurDeplie > res.hauteurReplie);
        }
        console.log('   mesure ' + etiquette + ' : ' + JSON.stringify({ hBloc: res.blocRect.h, lien: res.lienRect ? [res.lienRect.h, res.lienRect.w] : null, replie: res.hauteurReplie, deplie: res.hauteurDeplie, policeMin: res.minPolice, contrasteMin: res.contrastes.length ? Math.min(...res.contrastes) : null, contrasteDetailMin: res.contrastesDeplie ? Math.min(...res.contrastesDeplie) : null }));
        ok(etiquette + ' : aucune barre horizontale, police >= 11 px, contrastes >= 4,5' + (res.lienRect ? ', lien >= 44 px, replié puis déplié puis replié' : ''));
        if (dossierCap && nom === 'alerte') await p.screenshot({ path: path.join(dossierCap, 'verify-coherence-' + largeur + '.png'), fullPage: true });
      }
      await p.close();
    }
  } finally { await nav.close(); }
  console.log('\nMesures navigateur : ' + n + ' vérifications.');
})().catch((e) => { console.error(e); process.exit(1); });
