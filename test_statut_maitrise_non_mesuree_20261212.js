// Décision du gérant (12/12/2026, #409, Guardian 7661705048) : « Sous contrôle » seulement si la maîtrise est mesurée.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const g = { console }; g.window = g; new Function('window', 'global', fs.readFileSync(path.join(__dirname, 'nexus-boussole-moteur.js'), 'utf8'))(g, g);
const B = g.NexusBoussole || g.NexusBoussoleMoteur || Object.values(g).find(v => v && typeof v.statutMetier === 'function');
let n = 0; const ok = (m, f) => { f(); n++; console.log('OK ' + m); };
const S = (perfBucket, maitriseBucket) => B.statutMetier({ perfBucket, maitriseBucket });

ok('cas 1 : maîtrise mauvaise = « À corriger », quelle que soit la performance', () => {
  ['positive', 'neutre', 'negative', 'inconnue'].forEach(p => assert.strictEqual(S(p, 'mauvaise'), 'À corriger'));
});
ok('cas 2 : maîtrise mitigée = « À confirmer »', () => {
  ['positive', 'neutre', 'negative', 'inconnue'].forEach(p => assert.strictEqual(S(p, 'mitigee'), 'À confirmer'));
});
ok('cas 3 : maîtrise bonne, la performance décide (À relancer, En progression, Sous contrôle)', () => {
  assert.strictEqual(S('negative', 'bonne'), 'À relancer');
  assert.strictEqual(S('positive', 'bonne'), 'En progression');
  assert.strictEqual(S('neutre', 'bonne'), 'Sous contrôle');
  assert.strictEqual(S('inconnue', 'bonne'), 'Sous contrôle');
});
ok('cas 4 : maîtrise inconnue, « À relancer » et « En progression » ne changent pas ; « Sous contrôle » devient « Maîtrise non mesurée »', () => {
  assert.strictEqual(S('negative', 'inconnue'), 'À relancer');
  assert.strictEqual(S('positive', 'inconnue'), 'En progression');
  assert.strictEqual(S('neutre', 'inconnue'), 'Maîtrise non mesurée');
});
ok('cas 5 : tout inconnu = « Données insuffisantes » (inchangé)', () => {
  assert.strictEqual(S('inconnue', 'inconnue'), 'Données insuffisantes');
  assert.strictEqual(S(null, 'inconnue'), 'Données insuffisantes');
});
ok('la note sur 100 ne change pas : une maîtrise inconnue compte 0', () => {
  assert.strictEqual(B.assemblerScoreSecteur(0, null), 50);
  assert.strictEqual(B.assemblerScoreSecteur(5, null), 55);
  assert.strictEqual(B.assemblerScoreSecteur(0, 15), 65);
});
ok('la couleur du nouveau libellé est neutre (gris), jamais verte', () => {
  assert.strictEqual(B.couleurAxe('Maîtrise non mesurée').hex, '#57626F');
  assert.strictEqual(B.couleurAxe('Sous contrôle').hex, '#34D399');
});
ok('le Brief affiche le nouveau libellé en badge neutre : il n\'est ni dans les statuts « conformes » ni dans les verts', () => {
  const html = fs.readFileSync(path.join(__dirname, 'NEXUS-Brief-v1.html'), 'utf8');
  assert.ok(!/'Maîtrise non mesurée'\s*:\s*'conforme'/.test(html));
  assert.ok(!/'Maîtrise non mesurée'\s*:\s*['"]var\(--green\)/.test(html));
  const bloc = html.slice(html.indexOf('const GRAVITE_STATUT'), html.indexOf('function etatStatut'));
  assert.ok(!/Maîtrise non mesurée/.test(bloc), 'absent de la table des gravités : retombe sur le badge neutre');
  assert.ok(/return \{ badge: NexusBadgeEtat\.neutre\(statut\), couleur: 'var\(--text-dim\)' \};/.test(html), 'repli neutre pour un statut inconnu de la table');
});
console.log(n + ' épreuves passées');

// ---- Revue Guardian 7662335363 : le nouveau libellé dans nexus-secteurs-moteur.js ----------------------------------------------------------
{
  global.window = global;
  require(path.join(__dirname, 'nexus-boussole-moteur.js')); require(path.join(__dirname, 'nexus-carburant-moteur.js')); require(path.join(__dirname, 'nexus-secteurs-moteur.js'));
  const S = global.NexusSecteursMoteur;
  const entree = (id, label) => ({ id, label, icone: id, cible: id + '.html' });
  let m = 0; const t = (msg, f) => { f(); m++; console.log('OK ' + msg); };
  t('FDJ à maîtrise inconnue et performance neutre : « Maîtrise non mesurée », jamais de frein « CA FDJ en recul » inventé', () => {
    const f = S.construireSecteurs([entree('fdj', 'FDJ')], { fdjResume: { nbQuartsControles: 10, caGrattage: 4000, evolutionCa: 0.01, jeuMoteur: null, nbEcarts: null } })[0];
    assert.strictEqual(f.statut, 'Maîtrise non mesurée');
    assert.strictEqual(f.frein, null);
  });
  t('FDJ avec écarts confirmés ou CA en recul et maîtrise connue : les freins existants restent', () => {
    const r = S.construireSecteurs([entree('fdj', 'FDJ')], { fdjResume: { nbQuartsControles: 10, caGrattage: 4000, evolutionCa: -0.2, jeuMoteur: null, nbEcarts: 0 } })[0];
    assert.strictEqual(r.statut, 'À relancer'); assert.ok(r.frein && r.frein.titre === 'CA FDJ en recul');
  });
  const sect = (id, statut, extra) => Object.assign({ id, label: id, statut, risques: [], lecture: null, type: 'reel', confiance: 'RÉEL' }, extra || {});
  t('lecture croisée : un commerce « Maîtrise non mesurée » ne compte pas comme positif (pas de « point stable »)', () => {
    const v = S.construireLectureDirecteur([sect('carburants', 'À relancer'), sect('commerce', 'Maîtrise non mesurée')]);
    assert.ok(!/point stable/.test(v), v);
  });
  t('lecture croisée : « Maîtrise non mesurée » est exclu des secteurs mesurés, « aucun signal croisé » reste possible', () => {
    const v = S.construireLectureDirecteur([sect('carburants', 'Sous contrôle'), sect('commerce', 'Maîtrise non mesurée'), sect('fdj', 'Maîtrise non mesurée')]);
    assert.ok(/Aucun signal croisé/.test(v), v);
  });
  t('lecture croisée : un carburant « Maîtrise non mesurée » ne déclenche pas « le signal à surveiller vient du carburant »', () => {
    const v = S.construireLectureDirecteur([sect('carburants', 'Maîtrise non mesurée'), sect('commerce', 'En progression')]);
    assert.ok(!/vient du carburant/.test(v), v);
  });
  t('STATUTS_POSITIFS ne contient pas le nouveau libellé', () => {
    assert.ok(!/STATUTS_POSITIFS\s*=\s*\[[^\]]*Maîtrise non mesurée/.test(fs.readFileSync(path.join(__dirname, 'nexus-secteurs-moteur.js'), 'utf8')));
  });
  console.log(m + ' épreuves secteurs passées');
}
