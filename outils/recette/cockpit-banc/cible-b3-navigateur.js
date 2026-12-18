// Lot B3-1 : épreuves CIBLES de la VRAIE page, dans un navigateur (Playwright), sur les jeux b3-* du banc. À lancer à la main, jamais par la suite automatique :
//   bash outils/build-isole.sh /tmp/banc-b3 && B3_CIBLE=1 node /tmp/banc-b3/outils/recette/cockpit-banc/cible-b3-navigateur.js
// Elles décrivent la page APRÈS le lot B3 : sur la page d'aujourd'hui, elles sont rouges (la PR du lot B3-1 en donne la sortie). Aucune requête hors du serveur local.
// L'horloge de la page est figée à l'instant du jeu (jour de la station connu, résultat reproductible).
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const D = require('./donnees.js'), S = require('./serveur.js');
const RACINE = path.join(__dirname, '..', '..', '..');
const MENTION = 'Mesure ancienne, à recontrôler';
async function main() {
  let pw = null;
  for (const t of [() => require('playwright'), () => require(path.join(cp.execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright'))]) { try { pw = t(); break; } catch (e) { /* suivant */ } }
  if (!pw) { console.log('SAUTÉ : Playwright introuvable'); return; }
  if (!fs.existsSync(path.join(RACINE, 'nexus-build.js'))) { console.log('SAUTÉ : arbre non construit (outils/build-isole.sh)'); return; }
  const nav = await pw.chromium.launch(), srv = await S.demarrer({ dir: RACINE, horsLigne: true });
  const base = 'http://127.0.0.1:' + srv.port + '/NEXUS-Cockpit-v2.html';
  const sorties = [];
  const ep = (nom, regle, titre, ok, msg) => sorties.push({ nom, regle, titre, ok, msg: ok ? '' : msg });
  try {
    for (const nom of D.NOMS_B3) {
      const jeu = D.construire(nom, D.MAINTENANT_B3), c = jeu.b3.cibles;
      const ctx = await nav.newContext({ viewport: { width: 1280, height: 900 } }), p = await ctx.newPage();
      await p.addInitScript((t) => { const R = Date; class F extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } } window.Date = F; }, jeu.b3.maintenant);
      const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
      await p.goto(base + '?jeu=' + nom + '&role=manager&marque=0', { waitUntil: 'load' });
      await p.waitForFunction(() => /Vos priorités opérationnelles|Rien à faire|Données/.test(document.body.innerText), null, { timeout: 25000 }).catch(() => {});
      await p.waitForTimeout(2500);
      const v = await p.evaluate((MENT) => {
        const t = document.body.innerText, tc = document.body.textContent, m = /Vos priorités opérationnelles : (\d+)(?: \(([^)]*)\))?/.exec(t);
        const lignes = Array.from(document.querySelectorAll('.risque-item')).map((e) => e.textContent.replace(/\s+/g, ' ').trim());
        return { total: m ? Number(m[1]) : 0, urg: m && /(\d+) urgence/.exec(m[2] || '') ? Number(/(\d+) urgence/.exec(m[2])[1]) : 0, mentions: tc.split(MENT).length - 1, arec: (tc.match(/À recontrôler/g) || []).length, lignes, erreurs: 0 };
      }, MENTION);
      await ctx.close();
      if (nom === 'b3-caisse-piste') continue;   // en attente de l'arbitrage du dédoublonnage (D5)
      ep(nom, 'D1', 'total des priorités = ' + c.total + ' et urgences = ' + c.urgences, v.total === c.total && v.urg === c.urgences, 'page : total ' + v.total + ', urgences ' + v.urg);
      ep(nom, 'D1', 'mention « ' + MENTION + ' » affichée ' + c.mentions + ' fois', v.mentions === c.mentions, 'page : ' + v.mentions);
      ep(nom, 'D1', 'statut « À recontrôler » affiché ' + c.arecontroler + ' fois', v.arec === c.arecontroler, 'page : ' + v.arec);
      if (nom === 'b3-domaines-sans-delai') {
        ['eq40', 'st40', 'eq60'].forEach((k) => { const l = v.lignes.find((x) => x.includes('b3-' + k)) || ''; ep(nom, 'D2', 'signal ' + k + ' : première observation, dernière observation et durée non résolue affichées', /suivi depuis/.test(l) && /dernière détection/.test(l) && /\d+ jours?/.test(l.replace(/\d{2}\/\d{2}/g, '')), l ? 'ligne : « ' + l.slice(0, 160) + ' »' : 'signal absent de la page'); });
      }
      if (erreurs.length) ep(nom, 'garde', 'aucune erreur de script', false, erreurs[0]);
    }
  } finally { await nav.close(); await srv.fermer(); }
  let rouges = 0;
  sorties.forEach((e) => { if (!e.ok) rouges++; console.log((e.ok ? 'vert  ' : 'ROUGE ') + e.nom + ' [' + e.regle + '] ' + e.titre + (e.msg ? '\n      → ' + e.msg : '')); });
  console.log('\n' + sorties.length + ' vérifications, ' + rouges + ' rouge(s).');
  if (process.env.B3_CIBLE === '1' && rouges) process.exitCode = 1;
}
main().catch((e) => { console.error(e && e.stack || e); process.exitCode = 2; });
