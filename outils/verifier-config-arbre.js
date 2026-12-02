'use strict';
// Éprouve l'ARBRE CONSTRUIT : toute page qui charge nexus-auth.js (et l'écran
// de connexion) doit charger nexus-config.js AVANT, par une balise synchrone
// (ni defer, ni async). Né de l'incident du 30/11/2026 : les balises `defer`
// de #410 ne correspondaient plus aux ancres du build, qui sautait ces pages
// en silence ; Brief et Accueil sont partis en Production sans configuration.
// Usage : node outils/verifier-config-arbre.js [racine]   (défaut : racine du dépôt)
const fs = require('fs');
const path = require('path');

function verifier(racine) {
  const erreurs = [];
  let pages = 0;
  const balises = h => [...h.matchAll(/<script\b[^>]*>/g)].map(m => ({ b: m[0], i: m.index }));
  const src = b => { const m = /\bsrc="([^"?]+)/.exec(b); return m ? m[1] : null; };
  for (const f of fs.readdirSync(racine).filter(x => x.endsWith('.html'))) {
    const h = fs.readFileSync(path.join(racine, f), 'utf8');
    const bs = balises(h);
    const auth = bs.find(x => src(x.b) === 'nexus-auth.js');
    const login = f === 'NEXUS-Login-v1.html';
    if (!auth && !login) continue;
    pages++;
    const premier = auth || bs.find(x => /supabase-js/.test(x.b));
    if (!premier) { erreurs.push(`${f} : aucun script dépendant de la configuration trouvé`); continue; }
    const cfg = bs.filter(x => src(x.b) === 'nexus-config.js');
    if (cfg.length !== 1) { erreurs.push(`${f} : ${cfg.length} balise(s) nexus-config.js (1 attendue)`); continue; }
    if (/\b(defer|async)\b/.test(cfg[0].b)) erreurs.push(`${f} : nexus-config.js doit être synchrone`);
    if (cfg[0].i > premier.i) erreurs.push(`${f} : nexus-config.js vient APRÈS ${src(premier.b) || 'supabase-js'}`);
  }
  if (pages === 0) erreurs.push('aucune page à éprouver trouvée : racine invalide ?');
  return { erreurs, pages };
}
module.exports = { verifier };
if (require.main === module) {
  const racine = path.resolve(process.argv[2] || path.join(__dirname, '..'));
  const { erreurs, pages } = verifier(racine);
  if (erreurs.length) { console.error('REFUS — configuration absente ou mal placée dans l’arbre construit :\n  ' + erreurs.join('\n  ')); process.exit(1); }
  console.log(`  config : ${pages} page(s) chargent nexus-config.js avant leur premier script dépendant`);
}
