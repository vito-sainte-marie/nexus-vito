// Cockpit, lot R2 (refonte UX, typographie et format des montants ; Guardian 7735586658, request-39).
// Prouve : (1) le format français (espace insécable entre chiffre et unité, milliers en U+202F, virgule décimale, vrai signe moins), jamais de coupure possible ; (2) AUCUNE valeur ne change :
// mêmes nombres avant/après sur des milliers de cas et sur les textes réels des moteurs partagés (laissés intacts) ; (3) la passe d'affichage (nœuds texte) n'altère ni date, ni identifiant, ni libellé ;
// (4) la typographie : chiffres en Plex Sans tabulaire, monospace réservé au technique, aucune taille réduite, aucune structure touchée ; (5) en Jour aucun texte ambre sur le panneau relevé (contrainte de Guardian).
// Le test ne fige aucun ?v=. Aucun navigateur : rien de visuel n'est vérifié ici.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const CK = lire('NEXUS-Cockpit-v2.html');
const NB = ' ', NN = ' ';

// ---- Extraction du vrai code de la page
const bloc = CK.slice(CK.indexOf('// BLOC-FORMAT-FR-DEBUT') + 23, CK.indexOf('// BLOC-FORMAT-FR-FIN'));
const euroLigne = CK.match(/const euros = v => [^\n]+/)[0];
ok(bloc.length > 300 && /const pctFr/.test(bloc) && /const texteFr/.test(bloc), 'le bloc de format est dans la page (pctFr, texteFr) ; `euros` existe une seule fois');
ok((CK.match(/const euros = /g) || []).length === 1 && (CK.match(/const texteFr = /g) || []).length === 1 && (CK.match(/const pctFr = /g) || []).length === 1, 'aucune copie locale supplémentaire des trois fonctions');
const g = vm.createContext({ Math, Number, String, RegExp });
vm.runInContext(euroLigne + '\n' + bloc + '\nthis.euros = euros; this.pctFr = pctFr; this.texteFr = texteFr;', g);
const { euros, pctFr, texteFr } = g;

// ---- 1. Format
ok(euros(1234567.4) === '1' + NN + '234' + NN + '567,40' + NB + '€' && euros(48.5) === '48,50' + NB + '€' && euros(0.5) === '0,50' + NB + '€' && euros(12.2) === '12,20' + NB + '€' && euros(120) === '120,00' + NB + '€' && euros(1234) === '1' + NN + '234,00' + NB + '€' && euros(0) === '0,00' + NB + '€' && euros(-3.5) === '-3,50' + NB + '€', 'euros : deux décimales toujours, centimes des montants entiers conservés (décision du gérant du 15/12) (48,50 / 0,50 / 12,20 / 120), milliers en U+202F, U+00A0 avant « € »');
ok(pctFr(12.34, 1) === '12,3' + NB + '%' && pctFr(-12.34, 1) === '−12,3' + NB + '%' && pctFr(-12.4, 0) === '−12' + NB + '%' && pctFr(7.6, 0, true) === '+8' + NB + '%' && pctFr(0, 0, true) === '+0' + NB + '%' && pctFr(-0.4, 0) === '0' + NB + '%', 'pctFr : virgule décimale, vrai signe moins, « + » demandé, U+00A0 avant « % », -0 devient 0');
const cas = [['48.5 €', '48,50' + NB + '€'], ['0.5 €', '0,50' + NB + '€'], ['12.2 €', '12,20' + NB + '€'], ['120 €', '120,00' + NB + '€'], ['12.345 €', '12,35' + NB + '€'], ['3.5 %', '3,5' + NB + '%'], ['1234 €', '1' + NN + '234,00' + NB + '€'], ['12 %', '12' + NB + '%'], ['-3.25 %', '-3,25' + NB + '%'], ['5 L', '5' + NB + 'L'], ['1' + NN + '850 L', '1' + NN + '850' + NB + 'L'], ['12 kg', '12' + NB + 'kg'], ['1234567.89 €', '1' + NN + '234' + NN + '567,89' + NB + '€'], ['100.00 €', '100,00' + NB + '€'], ['Impact mesuré de 130 € sur 3 occurrences', 'Impact mesuré de 130,00' + NB + '€ sur 3 occurrences']];
for (const [a, b] of cas) ok(texteFr(a) === b, 'texteFr : « ' + a + ' » devient « ' + b.replace(NB, '␣').replace(NN, '·') + ' »');
const intacts = ['2026-12-14', 'Quart cle-banc-1', 'version 1.2.3', 'audit 12345', '5 Litres', 'Huile 5 Litres en rayon', '14/12 à 8 h', '3 occurrences', 'A1234 stock', '1.234.567', 'déjà 99 %o'];
ok(intacts.every((t) => texteFr(t) === t), 'texteFr : dates, identifiants, versions, mots commençant par L ou % collé à une lettre restent intacts (' + intacts.length + ' cas)');
ok(cas.every(([a]) => texteFr(texteFr(a)) === texteFr(a)), 'texteFr est idempotent (le second passage ne change plus rien)');
const sortie = cas.map(([a]) => texteFr(a)).concat(euros(1234.5), pctFr(3.2, 1)).join(' | ');
ok(!/\d [€%]|\d L\b|\d kg\b/.test(sortie), 'aucun espace ordinaire entre un chiffre et son unité : aucune coupure de ligne possible entre montant et unité');

// ---- 2. Mêmes valeurs avant/après
const nombres = (t) => (String(t).match(/-?−?\d[\d   ]*(?:[.,]\d+)?/g) || []).map((x) => Number(x.replace(/[   ]/g, '').replace(',', '.').replace('−', '-')));
let graine = 12345; const alea = () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648; };
const valeurs = [0, 0.5, 1.5, 2.5, -0.5, -1.5, 999.5, 1000, 1234.5, 999999.5, 1e6, -1e6 + 0.5, 0.049, 0.05, 0.051, -0.05, 12.345, 98765.4321];
for (let i = 0; i < 4000; i++) valeurs.push((alea() - 0.5) * Math.pow(10, Math.floor(alea() * 8)));
// AVANT : expressions d'origin/production, recopiées telles quelles.
const avantEuro = (v) => Math.round(v).toLocaleString('fr-FR') + ' €';
const avantPct0 = (x) => (x >= 0 ? '+' : '') + Math.round(x) + ' %';
const avantPct0F = (x) => (x >= 0 ? '+' : '') + x.toFixed(0) + ' %';
const avantPct1 = (x) => x.toFixed(1) + ' %';
let nE = 0, nP0 = 0, nP0F = 0, nP1 = 0, nT = 0;
for (const v of valeurs) {
  const a = nombres(avantEuro(v)), b = nombres(euros(v)); if (a.length === 1 && b.length === 1 && b[0] + 0 === Math.round(v * 100) / 100 + 0 && Math.abs(b[0] - a[0]) <= 0.5 + 1e-9) nE++; else throw new Error('euros : ' + v + ' ' + avantEuro(v) + ' / ' + euros(v));
  const c = nombres(avantPct0(v)), d = nombres(pctFr(v, 0, v >= 0)); if (c[0] + 0 === d[0] + 0) nP0++; else throw new Error('pct0 : ' + v + ' ' + avantPct0(v) + ' / ' + pctFr(v, 0, v >= 0));
  const c2 = nombres(avantPct0F(v)), d2 = nombres(pctFr(v, 0, v >= 0, true)); if (c2[0] + 0 === d2[0] + 0) nP0F++; else throw new Error('pct0F : ' + v + ' ' + avantPct0F(v) + ' / ' + pctFr(v, 0, v >= 0, true));
  const e = nombres(avantPct1(v)), f = nombres(pctFr(v, 1)); if (e[0] + 0 === f[0] + 0) nP1++; else throw new Error('pct1 : ' + v + ' ' + avantPct1(v) + ' / ' + pctFr(v, 1));
  const t = (Math.abs(v) < 1e7 ? v.toFixed(2) : String(Math.round(v))) + ' €', u = nombres(texteFr(t)); if (u.length === 1 && u[0] === nombres(t)[0]) nT++; else throw new Error('texteFr : ' + t + ' ' + texteFr(t));
}
ok(nE === valeurs.length && nP0 === valeurs.length && nP0F === valeurs.length && nP1 === valeurs.length && nT === valeurs.length, 'la valeur affichée est celle du nombre à deux décimales près (jamais une autre valeur ; l ancien rendu entier n en différait que par l arrondi) et mêmes nombres sur ' + valeurs.length + ' valeurs pour euros, pctFr (0 décimale en deux arrondis, 1 décimale) et texteFr (même nombre, autre rendu)');

// Textes réels des moteurs partagés : même suite de nombres avant et après la passe d'affichage ; les moteurs ne sont PAS modifiés.
const h = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); h.window = h; h.globalThis = h;
for (const f of ['nexus-etats-conseiller.js', 'nexus-conseiller.js']) vm.runInContext(lire(f), h, { filename: f });
const N = h.NexusConseiller;
const echant = [];
for (const m of [48.5, 12.2, 130.75, 1234567.891, 0.5, 98765.4321, 12.05]) echant.push(N.normaliserCaissePersonne({ audit_id: 'a', date: '2026-12-14', quart: 'matin', statut: 'critique', ecart_total: m, montant_dominant: null, cote_dominant: 'piste', employee_nom: 'Employé Test A' }));
const textes = []; echant.forEach((c) => ['decision', 'pourquoi', 'impactAttendu', 'preuve', 'limites'].forEach((k) => { if (c[k]) textes.push(c[k]); }));
textes.push("Vous sécurisez environ 1 234 € de chiffre d'affaires déjà généré par cette référence.", 'Impact mesuré (1234 €) sur 3 occurrences — la répétition démontre le risque.', 'Impact potentiel estimé à 5000 € si la situation perdure.', '12345 € de risque estimé (Scanner Stock) sur 4 références.');
ok(textes.length >= 20 && textes.every((t) => JSON.stringify(nombres(texteFr(t))) === JSON.stringify(nombres(t))), 'textes réels du moteur Conseiller et des moteurs de risques (' + textes.length + ' textes) : même suite de nombres après la passe, dates et libellés intacts');
ok(textes.some((t) => /\d\.\d+ €/.test(t)) && textes.filter((t) => /\d[.,]?\d* €/.test(t)).every((t) => !/\d €|\d\.\d+ ?€/.test(texteFr(t))), 'avant : « 48.5 € » (point, espace ordinaire) ; après : virgule et U+00A0 partout');
const modifies = ['nexus-conseiller.js', 'nexus-risques-moteur.js'];
ok(modifies.every((f) => /Math\.round\(c\.risqueEur\)\.toLocaleString\('fr-FR'\)|impactMesure\.toFixed\(0\)/.test(lire(f))), 'les moteurs partagés (nexus-conseiller.js, nexus-risques-moteur.js) gardent leur formatage d\'origine : le Cockpit reformate à l\'affichage, Brief, Pulse et Tempo sont inchangés');

// ---- 3. Passe d'affichage : limitée aux conteneurs marqués, jamais les champs de saisie ni le motif du dialogue de geste
const bp = CK.slice(CK.indexOf('// BLOC-PASSE-AFFICHAGE-DEBUT'), CK.indexOf('// BLOC-PASSE-AFFICHAGE-FIN'));
ok(bp.length > 400 && /querySelectorAll\('\[data-texte-moteur\]'\)/.test(bp) && !/observe\(document\.body/.test(bp) && !/passer\w*\(document\.body\)/.test(bp), 'la passe ne vise plus document.body : elle observe uniquement les conteneurs [data-texte-moteur]');
const marques = [...CK.matchAll(/id="(\w+)" data-texte-moteur/g)].map((m) => m[1]);
ok(marques.length >= 11 && !marques.includes('urgencesSection') && !marques.includes('briefMini') && !marques.some((id) => /geste|rappel|footer/i.test(id)), 'conteneurs marqués dans la page (urgencesSection et briefMini ne le sont plus depuis R3b : le composant des montants y vit, le format est appliqué au rendu) : ' + marques.join(', ') + ' (ni dialogue de geste, ni rappel, ni pied de page)');
// DOM simulé minimal : un élément sait dire s'il a un ancêtre exclu (closest) ; les exclusions sont celles de SELECTEUR_EXCLUS lu dans la page.
const sel = bp.match(/const SELECTEUR_EXCLUS = '([^']+)'/)[1];
const exclusions = sel.split(',').map((x) => x.trim());
const el = (nom, opts, enfants, parent) => { const e = Object.assign({ nodeType: 1, nodeName: nom, parentNode: parent || null, enfants: enfants || [], attrs: {}, id: '' }, opts || {}); e.closest = (s) => { for (let x = e; x; x = x.parentNode) { if (x.nodeType !== 1) continue; const liste = s.split(',').map((q) => q.trim()); for (const q of liste) { if (q[0] === '#' && x.id === q.slice(1)) return x; if (q[0] === '[') { const k = q.slice(1, q.indexOf(']')).split('=')[0]; if (k in x.attrs) return x; } else if (q[0] !== '#' && q.toLowerCase() === x.nodeName.toLowerCase()) return x; } } return null; }; return e; };
const tx = (v, parent) => ({ nodeType: 3, nodeValue: v, parentNode: parent });
const marque = el('DIV', { attrs: { 'data-texte-moteur': '' } });
const ptxt = el('P', {}, [], marque); const t1 = tx('Un écart de 48.5 € le 2026-12-14 (audit 12345)', ptxt); const t2 = tx('Rien à changer ici', ptxt);
const zoneEd = el('DIV', { attrs: { contenteditable: 'true' } }, [], marque); const t3 = tx('Je saisis 48.5 € ici', zoneEd);
const dlg = el('DIV', { id: 'gesteDialogue' }, [], marque); const motifTxt = el('TEXTAREA', {}, [], dlg); const t4 = tx('Motif : remboursé 48.5 € au client', motifTxt); const t4b = tx('Annuler 12.5 €', el('P', {}, [], dlg));
const tech = el('DIV', { attrs: { 'data-technique': '' } }, [], marque); const t5 = tx('build 12.5 € v1.2', tech); const pied = el('FOOTER', {}, [], null); const t6 = tx('Cockpit 48.5 €', pied);
const scr = el('SCRIPT', {}, [], marque); const t7 = tx('const a = "48.5 €"', scr);
const champ = el('INPUT', {}, [], marque); const t8 = tx('48.5 €', champ);
const hors = el('DIV', {}, [], null); const t9 = tx('Hors conteneur marqué 48.5 €', hors);
marque.enfants = [ptxt, zoneEd, dlg, tech, scr, champ]; ptxt.enfants = [t1, t2]; zoneEd.enfants = [t3]; dlg.enfants = [motifTxt]; motifTxt.enfants = [t4]; tech.enfants = [t5]; scr.enfants = [t7]; champ.enfants = [t8];
let rappel = null;
const feuilles = (r, out) => { (r.enfants || []).forEach((c) => { if (c.nodeType === 3) out.push(c); else feuilles(c, out); }); return out; };
const doc = { querySelectorAll: (s) => (s === '[data-texte-moteur]' ? [marque] : []), createTreeWalker: (r, quoi, filtre) => { const liste = feuilles(r, []); let i = -1; return { nextNode: () => { while (++i < liste.length) { if (filtre.acceptNode(liste[i]) === 1) return liste[i]; } return null; } }; } };
const g3 = vm.createContext({ document: doc, MutationObserver: function (cb) { this.observe = (c) => { (rappel = rappel || []).push([cb, c]); }; }, texteFr });
vm.runInContext(bp.replace(/\/\/ BLOC[^\n]*/g, ''), g3);
ok(rappel && rappel.length === 1 && rappel[0][1] === marque, 'le MutationObserver n\'observe QUE le conteneur marqué');
ok(t1.nodeValue === 'Un écart de 48,50' + NB + '€ le 2026-12-14 (audit 12345)' && t2.nodeValue === 'Rien à changer ici', 'conteneur marqué : le montant est reformaté (48,50 €), date et identifiant intacts');
ok(t3.nodeValue === 'Je saisis 48.5 € ici' && t4.nodeValue === 'Motif : remboursé 48.5 € au client' && t4b.nodeValue === 'Annuler 12.5 €', 'un texte saisi (zone éditable, MOTIF du dialogue de geste) n\'est JAMAIS modifié, ni le texte du dialogue');
ok(t5.nodeValue === 'build 12.5 € v1.2' && t6.nodeValue === 'Cockpit 48.5 €' && t7.nodeValue === 'const a = "48.5 €"' && t8.nodeValue === '48.5 €' && t9.nodeValue === 'Hors conteneur marqué 48.5 €', 'zone technique, pied de page, scripts, champs et tout ce qui est hors d\'un conteneur marqué restent intacts');
// Ajouts et saisie ultérieurs : la passe d'un nœud ajouté dans le conteneur reformate le moteur, pas la saisie.
const cb = rappel[0][0]; const nouveau = tx('Impact 130.5 €', ptxt); ptxt.enfants.push(nouveau); const saisie = tx('tapé 1.5 €', motifTxt); motifTxt.enfants.push(saisie);
cb([{ type: 'childList', addedNodes: [nouveau, saisie] }, { type: 'characterData', target: t4 }]);
ok(nouveau.nodeValue === 'Impact 130,50' + NB + '€' && saisie.nodeValue === 'tapé 1.5 €' && t4.nodeValue === 'Motif : remboursé 48.5 € au client', 'après ajout dynamique : le texte de moteur est reformaté, la saisie du motif ne l\'est jamais');
const v2 = nouveau.nodeValue; cb([{ type: 'characterData', target: nouveau }]); ok(nouveau.nodeValue === v2, 'une seconde passe ne change plus rien (aucune boucle d\'observation)');
ok(exclusions.includes('textarea') && exclusions.includes('input') && exclusions.includes('#gesteDialogue') && exclusions.includes('footer') && exclusions.includes('[data-technique]') && exclusions.some((x) => /contenteditable/.test(x)), 'exclusions explicites lues dans la page : champs, zones éditables, dialogue de geste, zone technique, pied de page');

// ---- 4. Spots écrits à la main et typographie
const brut = CK.replace(/\/\/ BLOC-FORMAT-FR-DEBUT[\s\S]*?BLOC-FORMAT-FR-FIN/, '');
ok(!/\.toLocaleString\('fr-FR'\)\}\s*€/.test(brut) && !/toFixed\(1\)\}\s*%/.test(brut) && !/toFixed\(0\)\}\s*%/.test(brut) && !/Math\.round\([^)]*\)\} %/.test(brut), 'plus aucun montant ni pourcentage composé à la main dans la page (€ ou % collé par une espace ordinaire)');
ok(/<b class="nb">\+\$\{euros\(MEILLEUR_SUCCES\.gain\)\}<\/b>/.test(CK) && /class="top-val nb">\$\{euros\(p\.ca\)\}/.test(CK) && /pctFr\(p\.evolution \* 100, 1\)/.test(CK) && /return pctFr\(v \* 100, 0, v >= 0, true\)/.test(CK) && /euros\(m\.decision\.ca_reference\)/.test(CK), 'les cinq endroits de la page (succès, évolution observée, pires produits, produits stratégiques, top ventes) passent par euros et pctFr');
const finR2 = CK.indexOf('/* Lot R3a'); // le lot R3a (empilé) ajoute son propre bloc après celui de R2
const css = CK.slice(CK.indexOf('/* Lot R2 (refonte UX'), finR2 > 0 ? finR2 : CK.indexOf('</style>'));
const regles = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2].trim()]);
ok(regles.length >= 9, 'bloc de règles du lot R2 trouvé (' + regles.length + ' règles)');
const chiffres = ['.groupe-compte', '.urg-montant', '.urg-occ', '.top-val', '.opp-value', '.sante-score', '.brief-indice-value', '.indice-valeur'];
const regChiffres = regles.find(([s]) => chiffres.every((c) => s.includes(c)));
ok(regChiffres && /font-family:var\(--sans\)/.test(regChiffres[1]) && /font-variant-numeric:tabular-nums/.test(regChiffres[1]), 'les chiffres (compteurs, montants, rangs, scores) sont en Plex Sans à chiffres tabulaires');
ok(regles.some(([s, d]) => s.includes('.groupe-compte') && s.includes('.urg-montant') && /font-weight:600/.test(d)), 'graisse 600 des chiffres principaux, comme Tempo');
const regTitres = regles.find(([s]) => s.includes('.urgences-titre') && s.includes('.groupe-nom'));
ok(regTitres && /text-transform:none/.test(regTitres[1]) && /letter-spacing:0;/.test(regTitres[1]) && /font-family:var\(--sans\)/.test(regTitres[1]), 'intitulés de sections : plus de majuscules ni d\'espacement large, Plex Sans');
// Aucune taille réduite, aucune structure : le bloc ne déclare qu'un font-size (14 px, contre 11 px) et aucune propriété de boîte.
const tailles = regles.flatMap(([, d]) => d.match(/font-size:[^;]+/g) || []);
ok(tailles.length === 1 && tailles[0] === 'font-size:14px' && /\.urgences-titre\{[^}]*font-size:11px/.test(CK.slice(0, CK.indexOf('/* Lot R2 (refonte UX'))), 'aucune taille de caractère réduite : un seul font-size dans le lot, 14 px à la place de 11 px');
ok(!regles.some(([, d]) => /(^|;)\s*(height|min-height|max-height|width|display|position|margin|padding|flex|grid|gap|overflow|order|transform|transition|animation)[a-z-]*:/.test(d)), 'aucune propriété de boîte, de mise en page ni de mouvement dans le lot (pas de structure, de CLS, de mouvement)');
// Monospace restant = technique : on liste ce qui reste en mono APRES le lot et on exige que ce soit technique (estampille, interface de date, rendus de diagnostic).
const avantLot = CK.slice(CK.indexOf('<style>'), CK.indexOf('/* Lot R2 (refonte UX')).replace(/\/\*[\s\S]*?\*\//g, '');
const monoAvant = [...avantLot.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /font(-family)?:[^;]*var\(--mono\)/.test(m[2])).flatMap((m) => m[1].split(',').map((x) => x.trim()));
const surcharges = regles.filter(([, d]) => /font-family:var\(--sans\)/.test(d)).flatMap(([s]) => s.split(',').map((x) => x.trim()));
const restants = monoAvant.filter((s) => !surcharges.includes(s));
console.log('  info  sélecteurs encore en monospace après R2 (' + restants.length + ' sur ' + monoAvant.length + ') : ' + restants.join(' | '));
ok(restants.length < monoAvant.length / 2 && !chiffres.some((c) => restants.includes(c)), 'monospace réduit de plus de moitié ; aucun chiffre principal n\'y reste');

// ---- 5. Jour : aucun texte ambre sur le panneau relevé
const T = require('./nexus-theme.js'); const J = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT);
const lum = (h) => { const [r, gg, bb] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * gg + 0.0722 * bb; };
const ratio = (x, y) => { const p = lum(x), q = lum(y); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
const mel = (x, y, p) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(x.slice(i, i + 2), 16) * p + parseInt(y.slice(i, i + 2), 16) * (1 - p)).toString(16).padStart(2, '0')).join('');
const teinte = mel(J['--amber'], J['--panel'], 0.1);
ok(ratio(J['--amber'], J['--panel-raised']) < 4.5 && ratio(J['--amber'], teinte) < 4.5, 'le problème existe : ambre de Jour sur panneau relevé ' + ratio(J['--amber'], J['--panel-raised']).toFixed(2) + ':1, sur la teinte ambre ' + ratio(J['--amber'], teinte).toFixed(2) + ':1');
ok(ratio(J['--amber-text'], J['--panel-raised']) >= 4.5 && ratio(J['--amber-text'], teinte) >= 4.5, 'l\'ambre foncé du thème (--amber-text) tient : ' + ratio(J['--amber-text'], J['--panel-raised']).toFixed(2) + ':1 sur panneau relevé, ' + ratio(J['--amber-text'], teinte).toFixed(2) + ':1 sur la teinte');
const jour = regles.filter(([s]) => /^:root\[data-theme="jour"\]/.test(s));
ok(jour.length === 1 && /var\(--amber-text/.test(jour[0][1]) && jour[0][0].includes('.urg-carte[aria-expanded="true"] .urg-qualif-texte[data-niveau="anomalie"]') && jour[0][0].includes('.groupe-tuile[data-groupe="agir"][aria-expanded="true"] .groupe-nom'), 'Jour : le texte ambre des cartes ouvertes (fond relevé) et de la tuile Agir ouverte (teinte ambre) prend --amber-text');
// Garde générale : aucune règle ne pose à la fois un texte ambre et un fond relevé sur le même élément.
const toutes = [...CK.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
ok(!toutes.some((m) => /(^|[;\s])color:var\(--(t-)?amber\)/.test(m[2]) && /background[^;]*var\(--(t-)?(panel-)?raised/.test(m[2])), 'aucune règle ne pose un texte ambre sur un fond relevé (même élément)');
// Cas d'imbrication connu : tout fond relevé posé sur une carte qui contient du texte ambre est couvert par une règle Jour.
const cartesRelevees = toutes.filter((m) => /background:var\(--t-raised\)/.test(m[2]) && /aria-expanded/.test(m[1])).map((m) => m[1].trim());
ok(cartesRelevees.length === 1 && /urg-carte/.test(cartesRelevees[0]) && jour.length === 1, 'la seule carte à fond relevé qui contient une qualification ambre (.urg-carte ouverte) est couverte');
console.log('\n' + n + ' vérification(s).');
