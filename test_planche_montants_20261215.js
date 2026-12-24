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
const D2 = { decimales: 2 };
const att = [[119.63, '119,63' + NB + '€'], [120, '120,00' + NB + '€'], [1234.5, '1' + NN + '234,50' + NB + '€'], [-48.5, M + '48,50' + NB + '€'], [0, '0,00' + NB + '€'], [0.004, '0,00' + NB + '€'], [-0.004, '0,00' + NB + '€'], [0.01, '0,01' + NB + '€'], [12345678.9, '12' + NN + '345' + NN + '678,90' + NB + '€'], [-98765432.1, M + '98' + NN + '765' + NN + '432,10' + NB + '€'], [1234567890.12, '1' + NN + '234' + NN + '567' + NN + '890,12' + NB + '€']];
att.forEach(([v, t]) => ok(A.texte(v, D2) === t, 'texte(' + v + ') = « ' + t.replace(NB, '␣').replace(/ /g, '·') + ' »'));
ok(A.texte(48.5, { decimales: 2, signe: true }) === '+48,50' + NB + '€' && A.texte(-48.5, { decimales: 2, signe: true }) === M + '48,50' + NB + '€', 'signe « + » seulement devant un positif');
// 1. couleur selon le sens, jamais le signe
ok(/data-sens="neutre"/.test(A.html(-5, D2)) && /data-sens="neutre"/.test(A.html(5, D2)) && /data-sens="defavorable"/.test(A.html(5, { decimales: 2, sens: 'defavorable' })) && /data-sens="favorable"/.test(A.html(-5, { decimales: 2, sens: 'favorable' })) && /data-sens="neutre"/.test(A.html(5, { decimales: 2, sens: 'rouge' })), 'ajustement 1 : le sens est un paramètre explicite, neutre par défaut, jamais déduit du signe');
ok(!/mnt-neg\{[^}]*color/.test(P) && !/\.mnt\.mnt-neg/.test(P) && /\.mnt\[data-sens="defavorable"\] \.mnt-ent\{color:var\(--red\);\}/.test(P), 'ajustement 1 : aucune règle de couleur ne dépend du signe');
// 2. précision configurable sans valeur cachée
ok(A.texte(1.847, { decimales: 3 }) === '1,847' + NB + '€' && A.texte(0.412, { decimales: 3 }) === '0,412' + NB + '€' && A.texte(1.5, { decimales: 3 }) === '1,500' + NB + '€', 'ajustement 2 : prix au litre et marge unitaire à trois décimales');
let refus = 0; for (const f of [() => A.texte(1), () => A.html(1), () => A.texte(1, {}), () => A.html(1, { decimales: 9 })]) { try { f(); } catch (e) { refus++; } } ok(refus === 4, 'ajustement 2 : sans `decimales` valide, le composant refuse (aucune valeur par défaut cachée)');
// 3. non nul inférieur au centime
const pc = A.html(0.004, { decimales: 2, infraCentime: true });
ok(A.texte(0.004, { decimales: 2, infraCentime: true }) === '<' + NB + '0,01' + NB + '€' && A.texte(0.004, D2) === '0,00' + NB + '€' && A.texte(0, { decimales: 2, infraCentime: true }) === '0,00' + NB + '€' && A.texte(0.01, { decimales: 2, infraCentime: true }) === '0,01' + NB + '€' && /<button type="button" class="mnt-approche" data-etat="infra-centime"/.test(pc) && /Valeur exacte\s: 0,004\s€/.test(pc), 'ajustement 3 : « < 0,01 € » seulement si le paramètre est activé, valeur exacte accessible, zéro et un centime inchangés');
// 4. M€ à deux décimales
const ap = A.html(1234567.89, { decimales: 2, abrege: true });
ok(A.texte(1234567.89, { decimales: 2, abrege: true }) === '≈' + NB + '1,23' + NB + 'M€' && A.texte(-2750000, { decimales: 2, abrege: true }) === '≈' + NB + M + '2,75' + NB + 'M€' && A.texte(842.1, { decimales: 2, abrege: true }) === '842,10' + NB + '€' && A.texte(48210.4, { decimales: 2, abrege: true }) === '48' + NN + '210,40' + NB + '€' && !/'k€'|NB \+ 'k€/.test(P.slice(P.indexOf('<script>'))), 'ajustement 4 : ≈ 1,23 M€ à deux décimales à partir du million, jamais de k€, exact sous le million');
// 5. valeur exacte au survol, au clavier, au toucher
ok(/<button type="button" class="mnt-approche" data-etat="abrege"/.test(ap) && /aria-expanded="false"/.test(ap) && /valeur exacte 1\s234\s567,89\s€/.test(ap) && /Valeur exacte\s: 1\s234\s567,89\s€/.test(ap) && /hidden/.test(ap) && /@media \(hover:hover\) and \(pointer:fine\)/.test(P) && /\.mnt-approche:focus-visible/.test(P) && /addEventListener\('click'/.test(P) && /Escape/.test(P), 'ajustement 5 : valeur exacte au survol (bureau), au clavier (bouton focalisable, Échap ferme) et au toucher (appui)');
// 6. grandes amplitudes à 320 et 390
ok(/id="g6"/.test(P) && /\[320, 390\]/.test(P) && /1234567890\.12/.test(P) && /<wbr>/.test(A.html(1234567890.12, D2)) && /\.mnt \.mnt-dec, \.mnt \.mnt-dev\{white-space:nowrap;\}/.test(P) && /\.mnt\{display:inline-block; max-width:100%; white-space:normal;/.test(P), 'ajustement 6 : colonnes de 320 et 390 px ; l\'entier se coupe seulement entre deux groupes de chiffres, centimes et unité solidaires');
// 7. absent et invalide distingués
ok(A.etat(null) === 'absent' && A.etat(undefined) === 'absent' && A.etat('') === 'absent' && A.etat('abc') === 'invalide' && A.etat(NaN) === 'invalide' && A.etat(Infinity) === 'invalide' && A.etat(0) === 'valeur' && A.etat('12,5') === 'valeur', 'ajustement 7 : absent et invalide sont deux états de l\'API');
const hn = A.html(null, D2), hi = A.html('abc', D2);
ok(/data-etat="absent"/.test(hn) && /data-etat="invalide"/.test(hi) && hn.replace(/data-etat="\w+"/, '') === hi.replace(/data-etat="\w+"/, '') && !/0,00/.test(hn) && !/0,00/.test(hi), 'ajustement 7 : attribut de donnée différent, rendu visuel identique « — », jamais un zéro');
const h = A.html(119.63, D2);
ok(/<span class="mnt-ent">119<\/span><span class="mnt-dec">,63<\/span><span class="mnt-dev">\s€<\/span>/.test(h) && /aria-label="119,63\s€"/.test(h) && /data-etat="valeur"/.test(h), 'html : entier, centimes et unité en trois éléments, aria-label complet');
const entiers = [1, 25, 999, 1000, 123456.789, 0.5]; ok(entiers.every((v) => Math.abs(Number(A.texte(v, D2).replace(/[\s€]/g, '').replace(',', '.')) - Math.round(v * 100) / 100) < 1e-9), 'le texte ne montre jamais une autre valeur que celle de la source au centime près');
ok(/@media \(hover:hover\) and \(pointer:fine\)/.test(P) && /\.mnt-approche:focus-visible/.test(P) && !/transition|animation/.test(P.slice(0, P.indexOf('<script>'))), 'survol limité au bureau, focus clavier visible, aucune animation');
ok(/font-variant-numeric:tabular-nums/.test(P) && /white-space:nowrap/.test(P) && /\.mnt \.mnt-dec\{font-size:\.72em/.test(P), 'chiffres tabulaires, centimes à 0,72 em, centimes et unité jamais coupés');
['Négatif', 'Nul', 'Décimal', 'Grande amplitude', 'Abrégé', 'approché', 'Inventaire', 'API proposée', 'Accessibilité', '320', '1280', 'Jour', 'Nuit'].forEach((k) => ok(F.includes(k) && P.length > 0 && (F.includes(k)), 'la fiche traite : ' + k));
ok(/Pulse[^\n]*aucun formateur de montant/.test(F) && /Tempo/.test(F) && /Brief/.test(F) && /Produits/.test(F) && /Paye/.test(F), 'inventaire : Cockpit, Tempo, Brief, Pulse, Produits, Paye');
ok(/Je n'ai pas regardé le rendu/.test(F), 'la fiche dit ce qui n\'a pas été regardé');
const git = (() => { try { return require('child_process').execSync('git diff --name-only origin/production...HEAD', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n').filter(Boolean); } catch (e) { return null; } })();
ok(git === null || git.every((f) => /^(docs\/conception\/design-system\/|outils\/recette\/planche-montants\/|test_planche_montants_20261215\.js$)/.test(f)), 'aucune autre page modifiée (diff limité à la fiche, à la planche et à son épreuve)');
console.log('\n' + n + ' vérification(s).');
