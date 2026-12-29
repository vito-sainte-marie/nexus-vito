'use strict';
// Carte des fermetures de Paramètres station : « Fermetures exceptionnelles de la station », « Motif de fermeture »,
// motif « Jour non travaillé ». La valeur enregistrée reste `ferie` (aucune migration) ; le calendrier d'inventaire
// (NEXUS-Parametres-Inventaire-v1.html) et nexus-vocabulaire.js (fériés du calendrier) ne sont pas concernés.
const fs = require('fs'), assert = require('assert');
const lire = f => fs.readFileSync(f, 'utf8');
function verifier(src) {
  const bloc = src.slice(src.indexOf('<div class="card" id="cardFermetures">'), src.indexOf('<div class="toggle-etat" id="frEtat"'));
  assert.ok(bloc.length > 200, 'carte introuvable');
  assert.ok(bloc.includes('<div class="section-label">Fermetures exceptionnelles de la station</div>'), 'titre de carte');
  assert.ok(/Motif de fermeture\s*<select id="frMotif"/.test(bloc), 'champ Motif de fermeture');
  assert.ok(bloc.includes('<option value="ferie">Jour non travaillé</option>'), 'option ferie libellée Jour non travaillé');
  assert.ok(/MOTIFS = \{ ferie: 'Jour non travaillé'/.test(src), 'liste des fermetures : même libellé');
  assert.ok(!/ferie: 'Jour férié'|<option value="ferie">Jour férié/.test(src), 'plus de Jour férié sur cette carte');
  assert.ok(/<option value="ferie">/.test(bloc) && /\.rpc\('carburant_fermeture_poser'/.test(src), 'valeur ferie et RPC inchangées');
}
const page = lire('NEXUS-Parametres-Station-v1.html');
verifier(page);
const muts = [
  ['titre ancien', s => s.replace('Fermetures exceptionnelles de la station</div>', () => 'Fermetures de la station</div>')],
  ['champ ancien', s => s.replace('Motif de fermeture\n', () => 'Motif\n')],
  ['option ancienne', s => s.replace('<option value="ferie">Jour non travaillé', () => '<option value="ferie">Jour férié')],
  ['liste ancienne', s => s.replace("ferie: 'Jour non travaillé'", () => "ferie: 'Jour férié'")],
  ['valeur changée', s => s.replace('<option value="ferie">', () => '<option value="jour_non_travaille">')],
];
for (const [nom, m] of muts) { let rouge = false; try { verifier(m(page)); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant vivant : ' + nom); console.log('OK mutant tué : ' + nom); }
const inv = lire('NEXUS-Parametres-Inventaire-v1.html');
assert.ok(inv.includes('<option value="ferie" ${f.type === \'ferie\' ? \'selected\' : \'\'}>Jour férié</option>'), 'calendrier d\'inventaire inchangé');
console.log('OK calendrier d\'inventaire inchangé\n6 vérifications');
