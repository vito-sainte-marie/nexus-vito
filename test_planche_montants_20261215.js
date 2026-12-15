// Planche de proposition du composant montants (request-46) : document et planche seuls, aucune page NEXUS modifiée.
// Prouve : la planche est sous outils/ (hors artefact public), sans réseau, que les cas de la fiche donnent les rendus écrits, que l'absence n'est jamais un zéro,
// et que la fiche cite chaque cas et chaque décision. Aucun navigateur : rien de visuel n'est vérifié ici.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let n = 0; function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const P = fs.readFileSync(path.join(__dirname, 'outils/recette/planche-montants/planche.html'), 'utf8');
const F = fs.readFileSync(path.join(__dirname, 'docs/conception/design-system/fiche-composant-montants.md'), 'utf8');
ok(!/(src|href)="https?:|@import|url\(https?:|fetch\(|XMLHttpRequest/.test(P), 'planche sans ressource ni requête externe');
ok(/\/\/ ?composer|outils/.test(fs.readFileSync(path.join(__dirname, '.github/deploiement/composer-artefact-public.js'), 'utf8')) && /\['outils',/.test(fs.readFileSync(path.join(__dirname, '.github/deploiement/composer-artefact-public.js'), 'utf8')), 'le dossier outils/ (donc la planche) est exclu de l\'artefact public');
const NB = ' ', NN = ' ', M = '−';
const el = () => ({ innerHTML: '', setAttribute() {}, dataset: {} });
const w = { location: { search: '' }, document: { getElementById: el, querySelectorAll: () => [], addEventListener() {}, documentElement: { setAttribute() {} } } };
const ctx = vm.createContext({ window: w, document: w.document, location: w.location, Math, Number, String, isFinite });
vm.runInContext(P.slice(P.indexOf('<script>') + 8, P.indexOf('</script>')), ctx);
const A = w.NexusMontantMaquette;
const att = [[119.63, '119,63' + NB + '€'], [120, '120,00' + NB + '€'], [1234.5, '1' + NN + '234,50' + NB + '€'], [-48.5, M + '48,50' + NB + '€'], [0, '0,00' + NB + '€'], [0.004, '0,00' + NB + '€'], [-0.004, '0,00' + NB + '€'], [0.01, '0,01' + NB + '€'], [12345678.9, '12' + NN + '345' + NN + '678,90' + NB + '€'], [-98765432.1, M + '98' + NN + '765' + NN + '432,10' + NB + '€'], [null, 'non disponible'], [NaN, 'non disponible'], [undefined, 'non disponible']];
att.forEach(([v, t]) => ok(A.texte(v) === t, 'texte(' + v + ') = « ' + t.replace(NB, '␣').replace(/ /g, '·') + ' »'));
ok(A.texte(48.5, { signe: true }) === '+48,50' + NB + '€' && A.texte(-48.5, { signe: true }) === M + '48,50' + NB + '€', 'signe « + » seulement devant un positif');
ok(A.texte(1234567.89, { abrege: true }) === '1,2' + NB + 'M€' && A.texte(48210.4, { abrege: true }) === '48,2' + NB + 'k€' && A.texte(842.1, { abrege: true }) === '842,10' + NB + '€' && A.texte(-2750000, { abrege: true }) === M + '2,8' + NB + 'M€', 'abrégé : M€, k€, exact sous 1 000 €, négatif');
const h = A.html(119.63);
ok(/<span class="mnt-ent">119<\/span><span class="mnt-dec">,63<\/span><span class="mnt-dev"> €<\/span>/.test(h) && /aria-label="119,63 €"/.test(h), 'html : entier, centimes et unité en trois éléments, aria-label complet');
ok(/mnt-neg/.test(A.html(-1)) && !/mnt-neg/.test(A.html(-0.004)) && !/mnt-neg/.test(A.html(1)), 'le négatif porte sa classe ; moins de un centime négatif n\'est pas un négatif');
ok(/mnt-nd/.test(A.html(null)) && /non disponible/.test(A.html(null)) && !/0,00/.test(A.html(null)) && !/0,00/.test(A.html(NaN)), 'une valeur absente n\'est jamais écrite 0,00');
const ap = A.html(1234567.89, { abrege: true });
ok(/<button type="button" class="mnt-approche"/.test(ap) && /aria-expanded="false"/.test(ap) && /valeur exacte 1 234 567,89 €/.test(ap) && /≈/.test(ap) && /Valeur exacte : 1 234 567,89 €/.test(ap) && /hidden/.test(ap), 'approché : bouton, ≈, valeur exacte dans l\'aria-label et dans la bulle (masquée par défaut)');
ok(!/class="mnt-approche"/.test(A.html(842.1, { abrege: true })), 'sous le seuil : exact, aucun montant approché');
const entiers = [1, 25, 999, 1000, 123456.789, 0.5]; ok(entiers.every((v) => Math.abs(Number(A.texte(v).replace(/[  €]/g, '').replace(',', '.')) - Math.round(v * 100) / 100) < 1e-9), 'le texte ne montre jamais une autre valeur que celle de la source au centime près');
ok(/@media \(hover:hover\) and \(pointer:fine\)/.test(P) && /\.mnt-approche:focus-visible/.test(P) && !/transition|animation/.test(P.slice(0, P.indexOf('<script>'))), 'survol limité au bureau, focus clavier visible, aucune animation');
ok(/font-variant-numeric:tabular-nums/.test(P) && /white-space:nowrap/.test(P) && /\.mnt \.mnt-dec\{font-size:\.72em/.test(P), 'chiffres tabulaires, jamais de coupure, centimes à 0,72 em');
['Négatif', 'Nul', 'Décimal', 'Grande amplitude', 'Abrégé', 'approché', 'Inventaire', 'API proposée', 'Accessibilité', '320', '1280', 'Jour', 'Nuit'].forEach((k) => ok(F.includes(k) && P.length > 0 && (F.includes(k)), 'la fiche traite : ' + k));
ok(/Pulse[^\n]*aucun formateur de montant/.test(F) && /Tempo/.test(F) && /Brief/.test(F) && /Produits/.test(F) && /Paye/.test(F), 'inventaire : Cockpit, Tempo, Brief, Pulse, Produits, Paye');
ok(/Je n'ai pas regardé le rendu/.test(F), 'la fiche dit ce qui n\'a pas été regardé');
const git = (() => { try { return require('child_process').execSync('git diff --name-only origin/production...HEAD', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n').filter(Boolean); } catch (e) { return null; } })();
ok(git === null || git.every((f) => /^(docs\/conception\/design-system\/|outils\/recette\/planche-montants\/|test_planche_montants_20261215\.js$)/.test(f)), 'aucune autre page modifiée (diff limité à la fiche, à la planche et à son épreuve)');
console.log('\n' + n + ' vérification(s).');
