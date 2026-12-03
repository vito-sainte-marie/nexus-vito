// Lot BANC-GERANT-TEMPO-V1 (guardian #409, 7392305972) : le suivi de requêtes du banc de fumée est un diagnostic.
// Chaque contrôle doit MORDRE : une requête restée en attente est nommée avec son ancienneté, une requête finie ne l'est
// pas, et ni paramètre d'URL, ni en-tête, ni corps n'atteint la sortie.
'use strict';
const assert = require('assert'), { EventEmitter } = require('events');
const { suivre, ligneVisite, cleRequete } = require('./outils/banc-fumee/suivi-requetes.js');

let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok —', nom); };
const req = (url, methode = 'GET', type = 'fetch') => ({ url: () => url, method: () => methode, resourceType: () => type });
function banc() {
  const page = new EventEmitter(); let t = 1000; const h = () => t;
  return { page, avancer: ms => { t += ms; }, s: suivre(page, h) };
}

ok('cleRequete retire les paramètres (filtre de station, jeton éventuel)', () => {
  const k = cleRequete('https://x.supabase.co/rest/v1/products?select=a&site_id=eq.SECRET&apikey=JETON');
  assert.strictEqual(k, 'x.supabase.co/rest/v1/products');
  assert.ok(!/SECRET|JETON|select/.test(k));
});
ok('requête restée en attente : nommée, avec son ancienneté et son absence de réponse', () => {
  const { page, avancer, s } = banc(); const r = req('https://x.supabase.co/rest/v1/products?site_id=eq.SECRET');
  s.commencer('NEXUS-Tempo-v1.html'); page.emit('request', r); avancer(30000); s.terminer(true);
  const v = s.visites[0].resume;
  assert.strictEqual(v.enAttente, 1); assert.strictEqual(v.abandonnee, true); assert.strictEqual(v.dureeMs, 30000);
  const txt = ligneVisite('Gérant Test (gérant)', v).join('\n');
  assert.ok(/en attente : GET x\.supabase\.co\/rest\/v1\/products \(fetch\) depuis 30000 ms, aucune réponse/.test(txt), txt);
  assert.ok(!/SECRET/.test(txt));
});
ok('requête terminée : plus en attente, comptée terminée', () => {
  const { page, s } = banc(); const r = req('https://x.supabase.co/rest/v1/employees');
  s.commencer('p.html'); page.emit('request', r); page.emit('requestfinished', r); s.terminer(false);
  const v = s.visites[0].resume; assert.strictEqual(v.enAttente, 0); assert.strictEqual(v.terminees, 1); assert.strictEqual(v.lancees, 1);
});
ok('requête en échec : comptée en échec, pas en attente', () => {
  const { page, s } = banc(); const r = req('https://x.supabase.co/rest/v1/fdj_alertes');
  s.commencer('p.html'); page.emit('request', r); page.emit('requestfailed', r); s.terminer(false);
  const v = s.visites[0].resume; assert.strictEqual(v.echecs, 1); assert.strictEqual(v.enAttente, 0);
});
ok('réponse reçue mais corps non fini : statut nommé', () => {
  const { page, s } = banc(); const r = req('https://x.supabase.co/rest/v1/products');
  s.commencer('p.html'); page.emit('request', r); page.emit('response', { request: () => r, status: () => 200 }); s.terminer(true);
  assert.strictEqual(s.visites[0].resume.attente[0].statut, '200');
});
ok('chaque visite compte ses propres requêtes (Gérant et Manager comparables)', () => {
  const { page, s } = banc(); const a = req('https://x/a'), b = req('https://x/b'), c = req('https://x/c');
  s.commencer('A.html'); page.emit('request', a); page.emit('requestfinished', a); s.terminer(false);
  s.commencer('B.html'); page.emit('request', b); page.emit('request', c); page.emit('requestfinished', b); s.terminer(false);
  assert.deepStrictEqual(s.visites.map(v => [v.page, v.resume.lancees, v.resume.enAttente]), [['A.html', 1, 0], ['B.html', 2, 1]]);
});
ok('la plus ancienne requête en attente est listée en premier', () => {
  const { page, avancer, s } = banc(); const a = req('https://x/a'), b = req('https://x/b');
  s.commencer('p.html'); page.emit('request', a); avancer(5000); page.emit('request', b); avancer(1000); s.terminer(true);
  assert.deepStrictEqual(s.visites[0].resume.attente.map(x => x.cible), ['x/a', 'x/b']);
});
ok('hors visite, aucune requête n\'est comptée', () => {
  const { page, s } = banc(); page.emit('request', req('https://x/a')); s.commencer('p.html'); s.terminer(false);
  assert.strictEqual(s.visites[0].resume.lancees, 0);
});
console.log(n + ' contrôles, 0 KO');
