'use strict';
/* Bannière IMPORT-CADENCE de Produits : jamais visible vide, aucune place gagnée après le premier rendu. Défaut signalé en #409 (7264799060). */
const fs = require('fs'), assert = require('assert');
const h = fs.readFileSync(__dirname + '/NEXUS-Produits-v1.html', 'utf8');
let n = 0; const t = (nom, f) => { try { f(); n++; console.log('ok  ' + nom); } catch (e) { console.log('KO  ' + nom + ' : ' + e.message); process.exitCode = 1; } };

t('[hidden] l’emporte sur display:flex', () => assert(/\.imp-ban\[hidden\]\s*\{\s*display:\s*none/.test(h)));
t('la place est réservée dès le premier rendu (imp-att, hauteur minimale, contenu invisible)', () => {
  assert(/<div class="imp-ban imp-att" id="impBanniere"[^>]*aria-busy="true"/.test(h));
  assert(/\.imp-ban\.imp-att\{[^}]*min-height:\s*\d+px/.test(h) && /\.imp-ban\.imp-att>\*\{visibility:hidden/.test(h));
  assert(!/id="impBanniere"[^>]*\shidden/.test(h), 'plus de hidden au départ : la place est tenue par imp-att');
});
const bloc = h.slice(h.indexOf("const ban = document.getElementById('impBanniere')"), h.indexOf("console.error('import_cadence_etat:'"));
t('la place est libérée sur chaque sortie sans bannière', () => {
  assert(/const liberer = \(\) => \{ ban\.hidden = true; ban\.classList\.remove\('imp-att'\)/.test(bloc));
  assert(/APERCU \|\| typeof nexusClient\.rpc !== 'function'\) \{ liberer\(\); return; \}/.test(bloc), 'aperçu / sans rpc');
  assert(/error \|\| !data \|\| data\.evaluable === false \|\| data\.etat === 'non_suivi'\) \{ liberer\(\); return; \}/.test(bloc), 'erreur, non évaluable, non suivie');
  assert(/catch \(e\) \{ clearTimeout\(garde\); liberer\(\);/.test(bloc), 'exception');
  assert(/setTimeout\(liberer, 5000\)/.test(bloc), 'garde : jamais une place vide durable');
});
t('la bannière n’est montrée qu’une fois remplie, sur la place réservée', () => {
  const i = bloc.indexOf("impBanTitre').textContent"), j = bloc.indexOf('ban.hidden = false'), k = bloc.indexOf("ban.className = 'imp-ban ' + classe");
  assert(i > 0 && j > i && k > i, 'titre posé avant la levée de imp-att');
  assert(/ban\.className = 'imp-ban ' \+ classe;/.test(bloc) && !/imp-att/.test(bloc.slice(k, k + 40)), 'la classe imp-att part avec le remplissage');
});
console.log(n + ' vérifications réussies');
