'use strict';
// DC5 : les compteurs « À traiter / À vérifier » égalent la liste filtrée (règle du serveur, par code).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const html = fs.readFileSync(path.join(__dirname, 'NEXUS-Dates-Courtes-v1.html'), 'utf8');
const m = html.match(/function correspond\(it, f\)\{[\s\S]*?\n  \}/);
assert.ok(m, 'correspond() introuvable');
const correspond = new Function(m[0] + '; return correspond;')();
const cat = { retirer: 'traiter', promo: 'traiter', presence: 'verifier', recontroler: 'verifier', releve: 'verifier', comparer: 'verifier' };
const action = { retirer: 'À retirer', promo: 'Promotion à envisager', presence: 'Vérifier la présence', recontroler: 'À recontrôler', releve: 'Relevé à vérifier', comparer: 'Comparer les tournées' };
// priorite arrive en texte, comme le serveur
const items = Object.keys(cat).map((code, i) => ({ code, categorie: cat[code], action: action[code], priorite: ['haute', 'moyenne', 'basse'][i % 3], etat_age: i % 2 ? 'a_verifier' : 'recent' }));

t('chaque code tombe dans le compteur annoncé par le serveur', () => {
  Object.keys(cat).forEach(code => {
    const it = items.find(x => x.code === code);
    assert.strictEqual(correspond(it, 'traiter'), cat[code] === 'traiter', code + ' traiter');
    assert.strictEqual(correspond(it, 'verifier'), cat[code] === 'verifier', code + ' verifier');
  });
});
t('compteur = longueur de la liste filtrée, pour traiter et vérifier', () => {
  const srv = { traiter: items.filter(i => ['retirer', 'promo'].includes(i.code)).length, verifier: items.filter(i => ['presence', 'recontroler', 'releve', 'comparer'].includes(i.code)).length };
  assert.strictEqual(items.filter(i => correspond(i, 'traiter')).length, srv.traiter);
  assert.strictEqual(items.filter(i => correspond(i, 'verifier')).length, srv.verifier);
});
t('« À recontrôler » est compté à vérifier, une promotion à traiter, etat_age ne compte plus', () => {
  assert.ok(correspond({ code: 'recontroler' }, 'verifier'));
  assert.ok(correspond({ code: 'promo', priorite: 'moyenne' }, 'traiter'));
  assert.ok(!correspond({ code: 'retirer', etat_age: 'a_verifier' }, 'verifier'));
});
t('« À certifier » ouvre le suivi filtré : tournées affichées = compteur', () => {
  // le filtre articles « certifier » n'existe plus
  assert.ok(!/if \(f === 'certifier'\)/.test(m[0]));
  assert.ok(correspond({}, 'tous'));
  // le clic fixe le filtre d'état du suivi et ouvre la vue suivi
  assert.ok(/f\.dataset\.f === 'certifier'\) \{ SV\.fe = 'TERMINEE_A_CERTIFIER'; SV\.rech = ''; SV\.plus = false; afficherVue\('suivi'\); return; \}/.test(html));
  assert.ok(/SV\.fe === 'tous' \|\| t\.etat === SV\.fe/.test(html));
  const tournees = [{ etat: 'TERMINEE_A_CERTIFIER' }, { etat: 'EN_COURS' }, { etat: 'TERMINEE_A_CERTIFIER' }, { etat: 'CERTIFIEE' }];
  const compteur = tournees.filter(x => x.etat === 'TERMINEE_A_CERTIFIER').length;
  const fe = 'TERMINEE_A_CERTIFIER';
  assert.strictEqual(tournees.filter(x => fe === 'tous' || x.etat === fe).length, compteur);
});
t('titre de la carte A et compteurs à zéro neutres', () => {
  assert.ok(html.includes("'A · Stock à risque · provisoire'"));
  assert.ok(/\.prio\.zero \.n\{color:var\(--text-dim\)\}/.test(html));
  assert.ok(/\(n > 0 \? '' : ' zero'\)/.test(html));
});
console.log(n + ' épreuves OK');
