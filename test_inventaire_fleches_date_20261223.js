'use strict';
// CONTRE-AUDIT-P1 point 5 (CONTROLE-INVENTAIRE-FLECHES) : sur NEXUS-Inventaire-Manager-v1.html, les flèches ‹ › et le champ date tiennent sur UNE ligne à 320 et 390 px.
// Règle : les trois éléments sont dans un conteneur qui ne se replie pas (flex-wrap:nowrap), les flèches gardent 44 px et ne rétrécissent pas, le champ prend le reste ;
// le conteneur lui-même occupe toute la ligne sur téléphone (le segment de quart passe dessous). Rien d'autre n'est jugé ici.
// Ce que ce test NE prouve PAS : le rendu réel (aucun navigateur), ni le champ date natif d'iOS Safari, dont la largeur propre n'est pas mesurable ici.
// Règle 12.10 : chaque règle est gardée par au moins un mutant.
const fs = require('fs'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, 'NEXUS-Inventaire-Manager-v1.html'), 'utf8');
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };

function epreuve(h) {
  const r = []; const ko = m => r.push(m);
  const bloc = /<div class="date-ligne">([\s\S]*?)<\/div>/.exec(h);
  if (!bloc) { ko('conteneur date-ligne absent'); return r; }
  const c = bloc[1];
  const iP = c.indexOf('id="btnJourPrec"'), iD = c.indexOf('id="selDate"'), iS = c.indexOf('id="btnJourSuiv"');
  if (!(iP >= 0 && iD > iP && iS > iD)) ko('flèche précédente, champ date, flèche suivante : dans cet ordre, dans le même conteneur');
  if ((h.match(/id="btnJourPrec"/g) || []).length !== 1 || (h.match(/id="selDate"/g) || []).length !== 1 || (h.match(/id="btnJourSuiv"/g) || []).length !== 1) ko('un seul de chaque');
  if (!/\.date-ligne\{[^}]*display:flex[^}]*flex-wrap:nowrap/.test(h)) ko('la ligne ne se replie pas');
  if (!/\.date-ligne \.btn-jour\{flex:none\}/.test(h)) ko('les flèches ne rétrécissent pas');
  if (!/\.btn-jour\{min-width:44px;min-height:44px/.test(h)) ko('flèches de 44 px');
  if (!/\.date-ligne \.date-input\{flex:1 1 0;min-width:130px\}/.test(h)) ko('le champ prend le reste, sans passer sous 130 px');
  // Correction de la recette de Guardian 7998420609 : sur téléphone le champ se contracte (plus de plancher à 130 px) et « › » reste dans l'écran.
  if (!/body:not\(\.nexus-desktop\) \.entete-selecteur \.date-ligne \.date-input\{[^}]*flex:1 1 0;min-width:0;width:100%;max-width:100%;box-sizing:border-box;-webkit-appearance:none;appearance:none\}/.test(h)) ko('téléphone : le champ se contracte (flex:1 1 0, min-width:0, width:100%, border-box, appearance:none)');
  if (!/body:not\(\.nexus-desktop\) \.entete-texte,body:not\(\.nexus-desktop\) \.entete-selecteur\{min-width:0;max-width:100%\}/.test(h)) ko('téléphone : les ancêtres du champ peuvent rétrécir');
  if (!/body:not\(\.nexus-desktop\) \.entete-selecteur \.date-ligne\{max-width:100%\}/.test(h)) ko('téléphone : la ligne ne dépasse pas son parent');
  { // CALCUL (aucun navigateur) : bord droit de « › » à 320 px = marge + flèche + espace + champ minimal lisible + espace + flèche ; doit tenir dans 320 moins la marge de droite.
    const marge = 16, fleche = 44, espace = 6, champMin = 10 * 9.6 + 2 * 10 + 2; // « jj/mm/aaaa » en mono 16 px (9,6 px par caractère), padding 10, bordure 1
    const droite = marge + fleche + espace + champMin + espace + fleche;
    if (!(droite <= 320 - marge)) ko('bord droit de « › » calculé à ' + droite + ' px : dépasse 320 - ' + marge);
    if (/min-width:130px/.test((/body:not\(\.nexus-desktop\) \.entete-selecteur \.date-ligne \.date-input\{[^}]*\}/.exec(h) || [''])[0])) ko('téléphone : plus de plancher à 130 px'); }
  if (!/body:not\(\.nexus-desktop\) \.date-ligne\{flex:1 1 100%\}/.test(h)) ko('sur téléphone, la ligne occupe toute la largeur');
  if (h.indexOf('.entete-selecteur .date-input{') > h.indexOf('.date-ligne .date-input{')) ko('la règle du champ dans la ligne vient après la règle générale (même poids)');
  if (!/body:not\(\.nexus-desktop\) \.segment-quart\{flex:1 0 100%/.test(h)) ko('le segment de quart passe dessous sur téléphone');
  for (const id of ['btnJourPrec', 'btnJourSuiv']) if (!new RegExp('id="' + id + '" aria-label="Jour (précédent|suivant)"').test(h)) ko('nom accessible de ' + id);
  return r;
}
const rep = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.replace(a, b); };
const MUTANTS = [
  ['téléphone : retour à min-width:130px', s => rep(s, 'flex:1 1 0;min-width:0;width:100%;max-width:100%;box-sizing:border-box;-webkit-appearance:none;appearance:none}', 'flex:1 1 0;min-width:130px;width:100%;max-width:100%;box-sizing:border-box;-webkit-appearance:none;appearance:none}')],
  ['téléphone : champ sans width:100% ni appearance:none', s => rep(s, 'min-width:0;width:100%;max-width:100%;box-sizing:border-box;-webkit-appearance:none;appearance:none}', 'min-width:0}')],
  ['téléphone : ancêtres qui ne rétrécissent pas', s => rep(s, '.entete-selecteur{min-width:0;max-width:100%}', '.entete-selecteur{max-width:100%}')],
  ['téléphone : ligne qui peut dépasser son parent', s => rep(s, '.entete-selecteur .date-ligne{max-width:100%}', '.entete-selecteur .date-ligne{}')],
  ['flèches hors du conteneur', s => rep(s, '<div class="date-ligne">\n          <button type="button" class="btn-jour" id="btnJourPrec"', '<button type="button" class="btn-jour" id="btnJourPrec"')],
  ['ordre inversé', s => rep(s, 'id="btnJourSuiv" aria-label="Jour suivant">›</button>\n        </div>', 'id="btnJourSuiv" aria-label="Jour suivant">›</button>\n        </div>').replace('id="btnJourPrec"', 'id="btnJourXX"').replace('id="btnJourSuiv"', 'id="btnJourPrec"').replace('id="btnJourXX"', 'id="btnJourSuiv"')],
  ['ligne repliable', s => rep(s, 'gap:6px;flex-wrap:nowrap;min-width:0}\n  .date-ligne .btn-jour', 'gap:6px;flex-wrap:wrap;min-width:0}\n  .date-ligne .btn-jour')],
  ['flèches compressibles', s => rep(s, '.date-ligne .btn-jour{flex:none}', '.date-ligne .btn-jour{flex:0 1 auto}')],
  ['champ sans plancher', s => rep(s, '.date-ligne .date-input{flex:1 1 0;min-width:130px}', '.date-ligne .date-input{flex:1 1 0;min-width:0}')],
  ['flèches sous 44 px', s => rep(s, '.btn-jour{min-width:44px;min-height:44px', '.btn-jour{min-width:36px;min-height:36px')],
  ['ligne non pleine largeur sur téléphone', s => rep(s, 'body:not(.nexus-desktop) .date-ligne{flex:1 1 100%}', '')],
  ['règle du champ avant la règle générale', s => rep(rep(s, '  .date-ligne .date-input{flex:1 1 0;min-width:130px}\n', ''), '  .entete-selecteur .date-input{', '  .date-ligne .date-input{flex:1 1 0;min-width:130px}\n  .entete-selecteur .date-input{')],
  ['flèche sans nom accessible', s => rep(s, 'id="btnJourSuiv" aria-label="Jour suivant"', 'id="btnJourSuiv"')],
  ['segment de quart sur la ligne des flèches', s => rep(s, 'body:not(.nexus-desktop) .segment-quart{flex:1 0 100%', 'body:not(.nexus-desktop) .segment-quart{flex:0 0 auto')],
];
const base = epreuve(SRC); ok(base.length === 0, 'flèches et champ date sur une ligne : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
for (const [nom, mut] of MUTANTS) { let t; try { const m = mut(SRC); ok(m !== SRC, 'ancre du mutant « ' + nom + ' » présente'); t = epreuve(m).length > 0; } catch (e) { t = false; ok(false, e.message); } ok(t, 'mutant tué : ' + nom); }
console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
