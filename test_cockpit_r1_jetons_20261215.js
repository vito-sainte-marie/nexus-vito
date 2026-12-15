// Cockpit, lot R1 (refonte UX, jetons ; Guardian 7734170193, request-36) : les JETONS de NEXUS-Cockpit-v2.html seulement.
// Prouve : (1) les jetons de Nuit repris de Tempo sont ceux de Tempo, (2) le Jour est celui de nexus-theme.js et déjà celui de Tempo, (3) les couleurs de secteur sont celles de Tempo, distinctes des qualifications,
// (4) les contrastes, calculés ICI à partir des jetons réels, atteignent WCAG 2.2 AA (4,5:1 le texte, 3:1 les composants), (5) seuls les jetons annoncés ont changé (comparé à deux commits d'ancrage nommés, plus à origin/production qui bouge),
// (6) aucune feuille ni script partagé n'a été touché : le Cockpit garde les mêmes balises de feuille et de script. Aucun ?v= figé. Aucun navigateur : rien de visuel n'est vérifié ici.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const T = require('./nexus-theme.js');
const AVANT = JSON.parse(lire('test_cockpit_r1_jetons_20261215.avant.json')); delete AVANT._;

const bloc = (src, jour) => { const o = {}; const re = jour ? /:root\[data-theme="jour"\]\s*\{([^}]*)\}/ : /:root\s*\{([^}]*)\}/; const m = re.exec(src); if (!m) return o; for (const d of m[1].split(';')) { const i = d.indexOf(':'); if (i > 0 && d.trim().startsWith('--')) o[d.slice(0, i).trim()] = d.slice(i + 1).trim(); } return o; };
const CK = lire('NEXUS-Cockpit-v2.html'), TP = lire('NEXUS-Tempo-v2.html');
const N = bloc(CK, false), JC = bloc(CK, true), TN = bloc(TP, false), TJ = bloc(TP, true);
const JOUR = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT, JC);
const maj = (v) => String(v).toUpperCase();
const rgbDe = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const r2 = (x) => Math.round(x * 100) / 100;

// ---- 1. Nuit : mêmes jetons que Tempo là où prévu
const NUIT_TEMPO = { '--bg': '--t-bg', '--panel': '--t-panel', '--panel-raised': '--t-raised', '--hairline': '--t-line', '--text': '--t-text', '--text-mid': '--t-mid', '--cyan': '--t-cyan', '--green': '--t-green', '--amber': '--t-amber', '--piste': '--piste', '--boutique': '--boutique', '--fdj': '--fdj', '--piste-rgb': '--piste-rgb', '--boutique-rgb': '--boutique-rgb', '--fdj-rgb': '--fdj-rgb' };
for (const [k, t] of Object.entries(NUIT_TEMPO)) ok(maj(N[k]) === maj(TN[t]), 'Nuit : ' + k + ' = Tempo ' + t + ' (' + N[k] + ')');
for (const c of ['cyan', 'green', 'amber']) ok(N['--' + c + '-rgb'] === rgbDe(N['--' + c]), 'Nuit : --' + c + '-rgb (' + N['--' + c + '-rgb'] + ') est la décomposition exacte de --' + c);
ok(Object.keys(AVANT).sort().join() === ['--amber', '--amber-rgb', '--bg', '--cyan', '--cyan-rgb', '--green', '--green-rgb', '--hairline', '--panel', '--panel-raised', '--text-dim', '--text-mid'].sort().join(), 'les douze jetons de Nuit changés sont exactement ceux annoncés');
ok(Object.keys(AVANT).every((k) => maj(AVANT[k]) !== maj(N[k])), 'chacun a bien une valeur différente de celle d\'avant R1');
// Tous les autres jetons de Nuit gardent leur valeur d'avant (liste d'avant R1).
const INCHANGES = { '--text': '#EDF1F5', '--green-dim': '#153629', '--amber-dim': '#3A2E14', '--red': '#F0575A', '--red-dim': '#3A1D1F', '--gold': '#D4AF37', '--gold-dim': '#332B12', '--on-green': '#04141a', '--on-amber': '#2a1f05', '--on-gold': '#241d0c', '--red-rgb': '240,87,90', '--gold-rgb': '212,175,55', '--shadow-rgb': '0,0,0', '--ghost-faint': 'rgba(255,255,255,0.02)', '--mono': "'IBM Plex Mono',monospace", '--sans': "'IBM Plex Sans',sans-serif" };
ok(Object.entries(INCHANGES).every(([k, v]) => N[k] === v), 'les autres jetons de Nuit sont inchangés (' + Object.keys(INCHANGES).length + ' jetons)');
const NOUVEAUX = ['--piste', '--boutique', '--fdj', '--piste-rgb', '--boutique-rgb', '--fdj-rgb', '--secteur-caisse'];
ok(Object.keys(N).sort().join() === Object.keys(AVANT).concat(Object.keys(INCHANGES), NOUVEAUX).sort().join(), 'Nuit : l\'ensemble des jetons = anciens (changés ou non) + sept jetons de secteur, rien d\'autre');
ok(['--piste', '--boutique', '--fdj'].every((k) => rgbDe(N[k]) === N[k + '-rgb'] && rgbDe(JC[k]) === JC[k + '-rgb']), 'jetons -rgb de secteur = décomposition exacte de la couleur, en Nuit et en Jour');
ok(N['--secteur-caisse'] === 'var(--hairline)', 'Caisse : secteur neutre (bordure), tant qu\'aucun secteur n\'est établi');

// ---- 2. Jour : celui de nexus-theme.js, déjà celui de Tempo
const JOUR_TEMPO = { '--bg': '--t-bg', '--panel': '--t-panel', '--panel-raised': '--t-raised', '--hairline': '--t-line', '--text': '--t-text', '--text-mid': '--t-mid', '--cyan': '--t-cyan', '--green': '--t-green', '--amber': '--t-amber' };
for (const [k, t] of Object.entries(JOUR_TEMPO)) ok(maj(T.JOUR[k]) === maj(TJ[t]), 'Jour : ' + k + ' (nexus-theme.js) = Tempo ' + t + ' : aucun changement nécessaire');
ok(['--piste', '--boutique', '--fdj', '--piste-rgb', '--boutique-rgb', '--fdj-rgb'].every((k) => maj(JC[k]) === maj(TJ[k])) && Object.keys(JC).length === 6, 'Jour : bloc propre au Cockpit de six jetons de secteur, égaux à ceux de Tempo');
ok(!/data-theme="jour"\][^{}]*\{[^}]*--(bg|panel|text|cyan|green|amber|red|hairline)\s*:/.test(CK), 'Jour : le Cockpit ne redéfinit aucun jeton de surface ni de texte (nexus-theme.js reste la source)');

// ---- 3. Secteurs distincts des qualifications
for (const [nom, S, Q] of [['Nuit', N, ['--red', '--amber', '--green', '--cyan', '--gold']], ['Jour', Object.assign({}, JOUR), ['--red', '--amber', '--green', '--cyan', '--gold']]]) {
  const vals = Q.map((k) => maj(nom === 'Nuit' ? N[k] : T.JOUR[k]));
  ok(['--piste', '--boutique', '--fdj'].every((k) => !vals.includes(maj(S[k]))), nom + ' : aucune couleur de secteur n\'égale une couleur de qualification (rouge, ambre, vert, cyan, or)');
  const s3 = ['--piste', '--boutique', '--fdj'].map((k) => maj(S[k])); ok(new Set(s3).size === 3, nom + ' : piste, boutique et FDJ sont trois couleurs distinctes');
}
ok(Math.abs(lum(N['--piste']) - lum(N['--cyan'])) > 0 && maj(N['--piste']) !== maj(N['--cyan']), 'le turquoise de la piste n\'est pas le cyan d\'accent');

// ---- 4. Contrastes calculés sur les jetons réels
const VALEUR = (theme, k) => (theme === 'nuit' ? (N[k] || JOUR[k]) : (JC[k] || T.JOUR[k] || JOUR[k]));
const SURF = ['--bg', '--panel', '--panel-raised'];
const verifier = (theme, textes, surfaces, seuil) => { const bas = []; for (const t of textes) for (const s of surfaces) { const r = ratio(VALEUR(theme, t), VALEUR(theme, s)); if (r < seuil) bas.push(t + ' sur ' + s + ' = ' + r2(r)); } return bas; };
const tableau = [];
for (const theme of ['nuit', 'jour']) {
  const textes = ['--text', '--text-mid', '--text-dim'];
  const basT = verifier(theme, textes, SURF, 4.5); ok(basT.length === 0, theme + ' : texte, texte secondaire et --text-dim ≥ 4,5:1 sur fond, panneau et panneau relevé' + (basT.length ? ' — ' + basT.join(' ; ') : ''));
  const acc = ['--cyan', '--green', '--red', '--gold', '--piste', '--boutique', '--fdj'].concat(theme === 'nuit' ? ['--amber'] : []);
  const basA = verifier(theme, acc, ['--panel', '--panel-raised'], 4.5); ok(basA.length === 0, theme + ' : accents et couleurs de secteur ≥ 4,5:1 sur panneau et panneau relevé' + (basA.length ? ' — ' + basA.join(' ; ') : ''));
  for (const [fg, bg] of [['--red', '--red-dim'], ['--green', '--green-dim'], ['--amber', '--amber-dim'], ['--gold', '--gold-dim']]) { const r = ratio(VALEUR(theme, fg), VALEUR(theme, bg)); ok(r >= (theme === 'nuit' && fg === '--red' ? 4.5 : 4.5), theme + ' : pastille ' + fg + ' sur ' + bg + ' = ' + r2(r) + ' ≥ 4,5:1'); }
  for (const [fg, bg] of [['--on-green', '--green'], ['--on-amber', '--amber'], ['--on-gold', '--gold']]) { const r = ratio(VALEUR(theme, fg), VALEUR(theme, bg)); ok(r >= 4.5, theme + ' : ' + fg + ' sur ' + bg + ' = ' + r2(r) + ' ≥ 4,5:1'); }
  for (const t of ['--text', '--text-mid', '--text-dim']) for (const s of SURF) tableau.push(theme + ' ' + t + '/' + s + ' ' + r2(ratio(VALEUR(theme, t), VALEUR(theme, s))));
}
// Ambre de Jour sur panneau relevé : 4,46:1, hors périmètre du Cockpit (jeton partagé de nexus-theme.js), à arbitrer. Consigné, jamais corrigé ici.
ok(ratio(T.JOUR['--amber'], T.JOUR['--panel']) >= 4.5, 'Jour : ambre sur panneau ≥ 4,5:1');
const ambreRelevé = ratio(T.JOUR['--amber'], T.JOUR['--panel-raised']);
ok(ambreRelevé > 4.4 && ambreRelevé < 4.5, 'Jour : ambre sur panneau relevé = ' + r2(ambreRelevé) + ' : anomalie connue d\'un jeton PARTAGÉ (nexus-theme.js), non corrigée dans R1 (arbitrage demandé)');
// --text-dim : avant R1, sous le seuil sur chaque surface de Nuit ; maintenant au-dessus.
const anciennesSurf = { '--bg': '#0B0F14', '--panel': '#141B22', '--panel-raised': '#1A222C' };
ok(SURF.every((s) => ratio(AVANT['--text-dim'], anciennesSurf[s]) < 4.5) && SURF.every((s) => ratio(N['--text-dim'], N[s]) >= 4.5), 'Nuit : --text-dim passe de ' + SURF.map((s) => r2(ratio(AVANT['--text-dim'], anciennesSurf[s]))).join(' / ') + ' à ' + SURF.map((s) => r2(ratio(N['--text-dim'], N[s]))).join(' / ') + ' (fond / panneau / relevé)');
ok(ratio(N['--text-dim'], N['--text-mid']) > 1.2 && maj(N['--text-dim']) !== maj(N['--text-mid']), 'Nuit : --text-dim reste distinct de --text-mid (hiérarchie conservée)');
// Bordures : décoratives (1,5:1 environ), identiques à Tempo ; le sens ne repose jamais sur elles (référentiel § 6, règle 11).
console.log('  info  contrastes (texte) : ' + tableau.join(' | '));

// ---- 5. Rien d'autre n'a changé
const balises = (s) => (s.match(/<(?:script|link)\b[^>]*>/g) || []).join('\n');
const sansJetons = (s) => s.replace(/\/\* Lot R1[\s\S]*?\*\/\s*:root\s*\{[^}]*\}\s*\/\* Jour : valeurs de secteur[\s\S]*?\*\/\s*:root\[data-theme="jour"\]\s*\{[^}]*\}/, '__JETONS__');
// Depuis la mise en Production de R1 (24790a78), « origin/production » n'est plus l'état d'avant R1 : la comparaison est ANCRÉE sur deux commits nommés et immuables, jamais sur une branche mouvante.
//   ANCRE_AVANT = dbd88a3b (origine de production juste avant R1, aussi nommée dans le fichier .avant.json) ; ANCRE_R1 = a9784f5e (tête de #614, le lot R1 terminé).
// Épreuve 5a : entre ces deux ancres, seuls les blocs de jetons ont changé (page identique octet pour octet ailleurs, mêmes balises, seul le Cockpit modifié hors tests et documentation).
// Épreuve 5b : les blocs de jetons de la page courante sont EUX-MÊMES ceux de l'ancre R1 (aucune dérive des jetons depuis, ce que l'ancien test ne pouvait plus dire).
const ANCRE_AVANT = 'dbd88a3b96715552ad51d8546cfb004b67461497', ANCRE_R1 = 'a9784f5eb7ac617b370d28151395df5a66203cb2';
const git = (args) => { try { return cp.execFileSync('git', args, { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }); } catch (e) { return null; } };
const avant = git(['show', ANCRE_AVANT + ':NEXUS-Cockpit-v2.html']), r1 = git(['show', ANCRE_R1 + ':NEXUS-Cockpit-v2.html']);
const BLOCS = /\/\* Lot R1[\s\S]*?\*\/\s*:root\s*\{[^}]*\}\s*\/\* Jour : valeurs de secteur[\s\S]*?\*\/\s*:root\[data-theme="jour"\]\s*\{[^}]*\}/;
function comparerAuxAncres(CKx, avantx, r1x) {
  const avantSans = avantx.replace(/:root\{\s*--bg:#0B0F14;[\s\S]*?--sans:'IBM Plex Sans',sans-serif;\s*\}/, '__JETONS__');
  const r1Sans = sansJetons(r1x);
  return { reperes: avantSans.indexOf('__JETONS__') > 0 && r1Sans.indexOf('__JETONS__') > 0, identiqueHorsJetons: avantSans === r1Sans, balises: balises(avantx) === balises(r1x),
    jetonsInchanges: (CKx.match(BLOCS) || [null])[0] !== null && (CKx.match(BLOCS) || [null])[0] === (r1x.match(BLOCS) || [undefined])[0] };
}
if (avant === null || r1 === null) {
  console.log('  SAUTÉ  comparaison aux commits d\'ancrage (' + ANCRE_AVANT.slice(0, 8) + ', ' + ANCRE_R1.slice(0, 8) + ') : git ou l\'historique est absent de cet arbre (arbre construit). Elle est jouée dans le dépôt de travail et en CI (historique complet) ; ici seules les épreuves 1 à 4 et l\'empreinte des règles de test_cockpit_1a_charte_20261214.js tiennent.');
} else {
  const c = comparerAuxAncres(CK, avant, r1);
  ok(c.reperes, 'repères : le bloc :root d\'avant R1 (ancre dbd88a3b) et les deux blocs de jetons de R1 (ancre a9784f5e) sont retrouvés');
  ok(c.identiqueHorsJetons, 'entre les deux ancres, hors des blocs de jetons, la page est identique octet pour octet (structure, ordre, comptage, moteurs, seuils, requêtes, ?v=)');
  ok(c.balises, 'entre les deux ancres, mêmes balises <script> et <link> (aucune feuille ni aucun script ajouté, retiré ou re-versionné)');
  const diff = (git(['diff', '--name-only', ANCRE_AVANT, ANCRE_R1, '--', '.', ':(exclude)test_*']) || '').split('\n').filter(Boolean);
  const hors = diff.filter((f) => f !== 'NEXUS-Cockpit-v2.html' && !/^docs\//.test(f));
  ok(hors.length === 0, 'entre les deux ancres, seul NEXUS-Cockpit-v2.html est modifié hors tests et documentation (écarts : ' + (hors.join(', ') || 'aucun') + ')');
  ok(c.jetonsInchanges, 'les deux blocs de jetons de la page courante sont identiques à ceux de l\'ancre R1 (aucun jeton retiré, ajouté ou altéré depuis)');
  // Mutants de l'épreuve elle-même : un jeton altéré dans la page courante, ou un écart hors jetons entre les ancres, doit rougir la comparaison.
  const alt = CK.replace('--piste:#22C7B8;', '--piste:#22C7B9;'); ok(alt !== CK && !comparerAuxAncres(alt, avant, r1).jetonsInchanges, 'mutant « jeton altéré dans la page courante » : la dérive est vue');
  const ret = CK.replace('--cyan-rgb:36,216,227;', ''); ok(ret !== CK && !comparerAuxAncres(ret, avant, r1).jetonsInchanges, 'mutant « jeton retiré de la page courante » : la dérive est vue');
  const horsJ = r1.replace('<title>', '<title> '); ok(horsJ !== r1 && !comparerAuxAncres(CK, avant, horsJ).identiqueHorsJetons, 'mutant « écart hors jetons entre les ancres » : il est vu');
}
// Mutants : le test rougit si un jeton diverge de Tempo, si un contraste passe sous le seuil, si un secteur prend une couleur de qualification.
const mut = (nom, f) => { const c = f(CK); if (c === CK) throw new Error('mutant sans effet : ' + nom); return c; };
const lecture = (c) => ({ N: bloc(c, false), JC: bloc(c, true) });
{ const m = lecture(mut('bg', (c) => c.replace('--bg:#07131E;', '--bg:#07131F;'))); ok(maj(m.N['--bg']) !== maj(TN['--t-bg']), 'mutant « fond de Nuit modifié » : l\'écart à Tempo est vu'); }
{ const m = lecture(mut('dim', (c) => c.replace('--text-dim:#7F90A1;', '--text-dim:#57626F;'))); ok(ratio(m.N['--text-dim'], m.N['--panel-raised']) < 4.5, 'mutant « --text-dim d\'avant R1 » : le contraste sous 4,5:1 est vu'); }
{ const m = lecture(mut('piste', (c) => c.replace('--piste:#22C7B8;', '--piste:#24D8E3;'))); ok(maj(m.N['--piste']) === maj(m.N['--cyan']), 'mutant « piste = cyan d\'accent » : la confusion secteur / qualification est vue'); }
{ const m = lecture(mut('rgb', (c) => c.replace('--cyan-rgb:36,216,227;', '--cyan-rgb:79,195,217;'))); ok(m.N['--cyan-rgb'] !== rgbDe(m.N['--cyan']), 'mutant « --cyan-rgb non recalculé » : l\'incohérence est vue'); }
console.log('\n' + n + ' vérification(s).');
