// MULTISITE-B1 (18/12/2026) : « Réinitialiser aux valeurs par défaut » ne remet aucune valeur d'un site et n'écrit rien en base.
// Règle : aucune heure n'est neutre. Les treize champs d'horaires sont vides et obligatoires ; « Enregistrer » refuse tant qu'un seul manque ;
// une lecture en échec n'est jamais présentée comme des horaires, et un site sans horaires ne reçoit pas ceux d'un autre (référentiel v1.3, 12.10).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const sans = (s, x, y) => { assert.ok(s.includes(x), 'ancre absente : ' + x.slice(0, 60)); return s.replace(x, y); };
const page = lire('NEXUS-Parametres-Station-v1.html');
function regle(p) {
  assert.ok(/<button class="btn btn-secondary" id="reinitialiser">Réinitialiser aux valeurs par défaut<\/button>/.test(p), 'libellé exact');
  assert.ok(!/HORAIRES_DEFAUT/.test(p), 'plus aucune constante d\'horaires par défaut');
  const scripts = [...p.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\=(])\/\/[^\n]*/g, '$1');
  assert.ok(scripts.length > 1000 && !/\b\d{1,2}:\d{2}\b/.test(scripts), 'aucune heure en dur dans le script de la page');
  const g = /getElementById\('reinitialiserConfirmer'\)\.addEventListener\('click', \(\) => \{([\s\S]*?)\n  \}\);/.exec(p); assert.ok(g, 'gestionnaire de confirmation');
  assert.ok(/remplirFormulaire\(null\)/.test(g[1]) && !/upsert|nexusClient|\.from\(/.test(g[1]), 'la remise à zéro vide le formulaire et n\'écrit rien');
  assert.ok(!/getElementById\('reinitialiser'\)\.addEventListener\('click', async/.test(p), 'le bouton lui-même n\'écrit plus');
  const clic = /getElementById\('reinitialiser'\)\.addEventListener\('click', \(\) => \{([\s\S]*?)\n  \}\);/.exec(p); assert.ok(clic && !/upsert|\.from\(/.test(clic[1]), 'le premier clic n\'ouvre qu\'une confirmation');
  assert.ok(/Les horaires saisis seront effacés de l'écran\. Rien n'est enregistré tant que vous n'avez pas cliqué sur « Enregistrer les horaires »\./.test(p) && /Vider les horaires/.test(p) && />Annuler</.test(p));
  assert.ok(/function remplirFormulaire\(config\) \{\s*const c = config \|\| \{\};/.test(p) && /val = \(o, k\) => \(o && o\[k\] != null \? o\[k\] : ''\)/.test(p), 'config nulle ou partielle : champs vides');
  assert.ok((p.match(/\['(?:q1|q2)_(?:normal|etendu|fin_normal|fin_etendu)'|\['r_(?:debut|pause_debut|pause_fin|fin)'|\['temps_habillage'/g) || []).length === 13, 'treize champs déclarés obligatoires');
  const s = /getElementById\('sauvegarder'\)\.addEventListener\('click', async \(\) => \{([\s\S]*?)const \{ error \} = await nexusClient/.exec(p); assert.ok(s, 'gestionnaire d\'enregistrement');
  assert.ok(/manquants\.length\) \{[\s\S]*return;/.test(s[1]) && /Renseignez les treize champs avant d\\u2019enregistrer : NEXUS ne devine jamais un horaire\./.test(s[1]), 'refus tant qu\'un champ est vide');
  assert.ok(/aria-invalid/.test(s[1]) && /\.focus\(\)/.test(s[1]));
  assert.ok(/const config = \{/.test(s[1]) && s[1].indexOf('manquants.length') < s[1].indexOf('const config = {'), 'la validation précède la construction de l\'écriture');
  assert.ok(/if \(error\) \{ console\.error\('Chargement station_config:', error\); return \{ horaires: null, lecture: 'erreur'/.test(p), 'lecture en échec : jamais des horaires');
  assert.ok(/return \{ horaires: \(data && data\.horaires\) \|\| null, lecture: 'ok'/.test(p), 'ligne absente : null');
  assert.ok(/Horaires non renseignés pour ce site : saisissez les treize champs, puis enregistrez\./.test(p) && /Lecture impossible : réessayez\. Les champs restent verrouillés\./.test(p), 'états écrits');
  assert.ok(/id="horairesErreur" role="alert"/.test(p) && /id="horairesEtat" role="status"/.test(p));
  assert.ok(!/(?:Sainte|SMU|vito-s)/i.test(p.replace(/<!--[\s\S]*?-->/g, '')), 'aucun nom de site dans la page');
}
regle(page); ok(true, 'libellé, aucune heure en dur, remise à zéro sans écriture, treize champs obligatoires, états de lecture');
mutantTue('la constante d\'horaires revient', () => regle(page + '\nconst HORAIRES_DEFAUT = {};'));
mutantTue('une heure revient en dur dans le script', () => regle(sans(page, "  function dirEtatHoraires(", "  const REPLI = '05:45';\n  function dirEtatHoraires(")));
mutantTue('le bouton écrit en base', () => regle(sans(page, "remplirFormulaire(null);\n    document.getElementById('reinitialiserConfirmation').hidden = true;", "remplirFormulaire(null); nexusClient.from('station_config').upsert({});\n    document.getElementById('reinitialiserConfirmation').hidden = true;")));
mutantTue('le libellé nomme de nouveau un site', () => regle(sans(page, 'Réinitialiser aux valeurs par défaut</button>', 'Réinitialiser aux valeurs du site</button>')));
mutantTue('Enregistrer accepte un champ vide', () => regle(sans(page, 'if (manquants.length) {', 'if (false) {')));
mutantTue('une lecture en échec rend des horaires', () => regle(sans(page, "return { horaires: null, lecture: 'erreur'", "return { horaires: {}, lecture: 'erreur'")));
mutantTue('un champ n\'est plus obligatoire', () => regle(sans(page, "['r_fin', 'Renfort, fin'],", '')));
mutantTue('la validation passe après la construction', () => regle(sans(page, "    const manquants = CHAMPS_HORAIRES.filter", "    const config = {};\n    const manquants = CHAMPS_HORAIRES.filter")));
mutantTue('l\'absence de ligne est lue comme des horaires', () => regle(sans(page, "(data && data.horaires) || null, lecture: 'ok'", "(data && data.horaires) || {}, lecture: 'ok'")));
console.log(n + ' épreuves OK');
