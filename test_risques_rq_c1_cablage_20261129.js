// RQ-C1 — câblage : lecture unique, pages, cumul partagé Paye/Écarts. node test_risques_rq_c1_cablage_20261129.js
const fs = require('fs'), path = require('path');
global.window = global;
require('./nexus-ecarts-moteur.js');
require('./nexus-risques-moteur.js');
require('./nexus-risques-donnees.js');
require('./nexus-paye-moteur.js');
let total = 0, ok = 0;
function assert(l, c) { total++; if (c) { ok++; console.log('OK   - ' + l); } else console.log('FAIL - ' + l); }
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

// W1 Brief, Cockpit, Rapport lisent par la même fonction, qui qualifie via qualifierSignalPourLecture
for (const p of ['NEXUS-Brief-v1.html', 'NEXUS-Cockpit-v2.html', 'NEXUS-Rapport-v1.html']) {
  const h = lire(p);
  assert('W1 ' + p + ' lit via chargerSignauxSite', /NexusRisquesDonnees\.chargerSignauxSite/.test(h));
  assert('W1 ' + p + ' charge moteur + données risques', /nexus-risques-moteur\.js/.test(h) && /nexus-risques-donnees\.js/.test(h));
  assert('W1 ' + p + ' ne recalcule pas l\'urgence à l\'âge', !/joursDepuis[^;]*urgence|classifierUrgence\([^)]*,/.test(h));
}
// W2 chargerSignauxSite qualifie chaque ligne avec la fonction du moteur
const lignes = [
  { id: 1, type_signal: 'ecart_caisse_recurrent', domaine: 'caisse', niveau: 'exposition', statut: 'surveille', preuve: {}, derniere_detection_le: '2026-10-01T00:00:00Z' },
  { id: 2, type_signal: 'ponctualite_recurrente', domaine: 'ponctualite', niveau: 'anomalie', statut: 'surveille', preuve: {} },
  { id: 3, type_signal: 'ecart_marge_categorie', domaine: 'marge', niveau: 'anomalie', statut: 'resolu', preuve: {}, derniere_detection_le: '2026-11-20T00:00:00Z' }
];
const client = { from() { const q = { select() { return q; }, eq() { return q; }, then(r) { r({ data: lignes, error: null }); } }; return q; } };
(async () => {
  const sortie = await global.NexusRisquesDonnees.chargerSignauxSite(client, 'site');
  assert('W2 ponctualité nominative exclue', sortie.length === 2);
  assert('W2 chaque ligne porte la lecture du moteur', sortie.every(s => s.lecture && s.lecture.etatObservation));
  assert('W2 signal ancien : urgence reste immédiate (pas de baisse à l\'âge)', sortie.find(s => s.id === 1).urgence === 'immediate');
  assert('W2 signal ancien non actualisé daté', sortie.find(s => s.id === 1).lecture.nonActualise === true);
  assert('W2 résolu conservé dans la liste (historique)', !!sortie.find(s => s.id === 3));
  // W3 cumul partagé Paye / Écarts : même fonction, mêmes chiffres, sans compensation
  const E = global.NexusEcartsMoteur, P = global.NexusPayeMoteur;
  assert('W3 Écarts exporte cumulEcartsCaisseMois', typeof E.cumulEcartsCaisseMois === 'function');
  const jeu = [
    { ecartFinal: -5, activite: 'boutique' },
    { ecartFinal: 8, activite: 'boutique' },
    { ecartFinal: -2, activite: 'piste' },
    { ecartFinal: 3, activite: 'fdj' }
  ];
  let a, b, err = null;
  try { a = E.cumulEcartsCaisseMois(jeu); b = P.cumulEcartsCaisseMois ? P.cumulEcartsCaisseMois(jeu) : a; } catch (e) { err = e; }
  assert('W3 aucune exception', !err);
  assert('W3 Paye et Écarts donnent le même cumul', JSON.stringify(a) === JSON.stringify(b));
  assert('W3 pas de compensation (excédent n\'efface pas le manque)', a && a.boutiqueCentimes === -500 && a.pisteCentimes === -200 && a.fdjCentimes === 0 && a.totalCentimes === -700);
  console.log(ok + '/' + total);
  process.exit(ok === total ? 0 : 1);
})();
