// Cockpit, lot 4b-bis : synthèse sur une ligne, cartes sans doublon, tuiles à la manière de Tempo, vie au survol (request-23).
// Aucune règle de comptage de groupe, aucune requête, aucune écriture. Limite assumée : aucun navigateur ici ; rendu, hauteurs et CLS se mesurent dans un vrai navigateur (Guardian).
const fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert'), vm = require('vm');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('  ok  ' + m); };
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const bloc = (s, debut) => { const i = s.indexOf(debut); if (i < 0) return ''; let k = s.indexOf('{', i), d = 0; for (let j = k; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (!d) return s.slice(i, j + 1); } } return ''; };

function epreuves(dir) {
  const CK = lire('NEXUS-Cockpit-v2.html', dir), ic = lire('nexus-icones.js', dir), T = lire('NEXUS-Tempo-v2.html', dir);
  // 1. synthèse : un total = urgences + interventions + actions à organiser, une phrase courte
  const fn = bloc(CK, 'function phraseTotal');
  ok(fn.length > 50, 'phraseTotal existe');
  const ctx = {}; vm.runInNewContext(fn + ';this.f=phraseTotal;', ctx); const f = ctx.f;
  ok(f(4, 2, 3).n === 9 && f(4, 2, 3).texte === 'Vos priorités opérationnelles', 'le total est 9 = 4 urgences + 2 interventions + 3 actions à organiser (Développer et Suivre exclus, pas 15)');
  ok(f(1, 1, 1).n === 3 && f(1, 1, 1).texte === 'Vos priorités opérationnelles', 'le total 1 + 1 + 1 = 3 reste calculé ; la phrase ne répète plus les chiffres (les cartes-compteurs les portent)');
  ok(f(0, 2, 0).n === 2 && f(0, 0, 0).texte === 'Vos priorités opérationnelles' && f(0, 0, 0).n === 0, 'tout à zéro : total nul, phrase sans nombre');
  ok(/const pt0 = phraseTotal\(nbUrgent, r\.comptes\.agir, r\.comptes\.organiser\)/.test(CK) && /<h2 class="synthese-titre" title="\$\{pt\.texte\}">\$\{pt\.texte\}<\/h2>/.test(CK), 'le titre de la synthèse ne porte plus de chiffre (les cartes-compteurs les portent)');
  ok(!/Elles regroupent|synthese-types|sortesDePriorites|synthese-total/.test(CK), 'plus de paragraphe « Elles regroupent… », plus de second total');
  ok(/class="ap-decision"/.test(CK) && /Pourquoi cette priorité \?/.test(CK), 'première action et justification dépliable conservées');
  // 2. carte sans doublon
  ok(/contexte = NexusRisques\.sujetSignal\(s\) \|\| domaine/.test(CK) && /intitule = 'Écart constaté';/.test(CK) && !/intitule = lg\.entete/.test(CK), 'carte d\'un signal : titre = phrase courte du signal (« Écart constaté », le nombre d\'occurrences n\'étant dit qu\'une fois), l\'identifiant (« Quart 1 ») passe en contexte ; le domaine et la qualification ne sont pas répétés dans le titre');
  ok(/\$\{u\.p \? `<div class="urg-detail-titre">\$\{texteFrHtml\(intitule\)\}<\/div>` : ''\}\$\{texteFrHtml\(detail\)\}/.test(CK), 'volet : le titre n\'est écrit qu\'une fois (celui d\'un signal vient de sa ligne)');
  ok(/<span class="urg-chiffres">/.test(CK) && /\.urg-montant\{[^}]*font-size:22px/.test(CK), 'montant à 22 px au moins, avec les occurrences');
  // hauteurs de carte (la réserve doit suivre : voir test 1c)
  ok(/grid-auto-rows:auto; align-items:stretch; gap:8px/.test(CK) && !/grid-auto-rows:\d+px/.test(CK) && !/px\(1, 150\)|px\(3, 136\)|, 136\)/.test(CK) && /px\(1\)/.test(CK) && /px\(3\)/.test(CK) && /px\(Math\.min\(n, 4\)\)/.test(CK) && /ch = h && Number\(h\.h\)/.test(CK), 'hauteurs de carte naturelles (lignes automatiques) ; réserve tirée de la hauteur de carte MESURÉE au dernier chargement (R4), plus aucune estimation à 150 ou 136 px');
  // 3. tuiles : pictogramme 48 px, aide, fond teinté ouvert
  ['agir', 'organiser', 'developper', 'suivre'].forEach((g) => {
    ok(new RegExp('id="tuile-' + g + '"[^>]*><span class="groupe-picto" data-picto="' + g + '"').test(CK) && new RegExp('id="aide-' + g + '"').test(CK), 'tuile ' + g + ' : pictogramme, nom, compteur et ligne d\'aide');
    ok(new RegExp('\\.groupe-tuile\\[data-groupe="' + g + '"\\]\\[aria-expanded="true"\\]\\{border-color:[^;]+; background:color-mix').test(CK), 'tuile ' + g + ' ouverte : fond légèrement teinté et bordure de sa couleur');
  });
  ok(/\.groupe-picto\{display:block; flex:none; width:48px; height:48px;\}/.test(CK), 'pictogramme de 48 px, place réservée (CLS 0)');
  ok(/var P = \{ agir: \['img', 'mod-missions'\], organiser: \['img', 'mod-planning'\], developper: \['img', 'mod-evolution'\], suivre: \['img', 'mod-radar'\] \}/.test(CK), 'association pictogrammes : mod-missions, mod-planning, mod-evolution, mod-radar (4b-ter)');
  ok(/'mod-missions':/.test(ic) && /'mod-planning':/.test(ic) && /'mod-evolution':/.test(ic) && /'mod-radar':/.test(ic), 'les quatre pictogrammes existent dans nexus-icones.js');
  ok(/function aideTuile/.test(CK) && /à traiter aujourd\\'hui/.test(CK) && /cette semaine/.test(CK) && /à réexaminer/.test(CK) && /ventes du \$\{jm/.test(CK), 'lignes d\'aide : aujourd\'hui, cette semaine, ventes du JJ/MM au JJ/MM, à réexaminer');
  // 4. vie au survol : référence exacte de Tempo
  const surv = bloc(CK, '@media (hover: hover) and (pointer: fine)');
  ok(/\.tuile\.disponible:hover\{[^}]*transform:translateY\(-3px\) scale\(1\.015\)/.test(T.replace(/\s+/g, ' ').replace(/\.tuile\.disponible:hover/g, '.tuile.disponible:hover')) || /translateY\(-3px\) scale\(1\.015\)/.test(T), 'référence : Tempo porte bien le survol repris');
  ok(/\.urg-carte:hover, \.groupe-tuile:hover, \.plan-card:hover\{transform:translateY\(-3px\) scale\(1\.015\); box-shadow:0 6px 14px rgba\(var\(--shadow-rgb\),0\.18\); border-color:var\(--t-cyan\);\}/.test(surv), 'survol : translateY(-3px) scale(1.015), ombre légère, bordure cyan, dans @media (hover: hover) and (pointer: fine)');
  ok(/\.urg-carte:hover\{border-color:var\(--t-red\);\}/.test(surv) && /\.groupe-tuile\[data-groupe="agir"\]:hover\{border-color:var\(--t-amber\)/.test(surv) && /\.groupe-tuile\[data-groupe="developper"\]:hover\{border-color:var\(--green\)/.test(surv), 'bordure de survol à la couleur de l\'élément (urgence critique, couleur du groupe)');
  ok(/\.urg-carte:hover::after, \.groupe-tuile:hover::after\{opacity:1;/.test(surv) && /\.plan-card:not\(\.open\):hover \.plan-chevron\{transform:translateX\(2px\);\}/.test(surv), 'le chevron s\'allume ; celui des lignes d\'action avance de 2 px');
  ok(/transition:transform \.2s ease, box-shadow \.2s ease, border-color \.2s ease/.test(surv), 'transition de 0,2 s, seulement dans le media de survol');
  ok(!/:hover[^{]*\{[^}]*transform:(?!none)/.test(CK.replace(surv, '').replace(/\/\* CONVENTION DES CARTES OPÉRATIONNELLES[\s\S]*?\.carte-op:hover\{[^}]*\} \}/, '')), 'aucun survol hors du media (souris seulement)');
  ok(/\.urg-carte:active, \.groupe-tuile:active, \.plan-card:active\{transform:scale\(\.99\);\}/.test(CK) && /\.groupe-tuile:focus-visible[^{]*\{outline:2px solid var\(--t-cyan\); outline-offset:2px;\}/.test(CK), ':active à .99, focus visible cerclé');
  const rm = bloc(CK.slice(CK.indexOf('Lot 4b-bis (référence exacte')), '@media (prefers-reduced-motion: reduce)');
  ok(/transition:none/.test(rm) && /\.urg-carte:hover[^{]*\{[^}]*transform:none/.test(rm) && /\.urg-carte:active/.test(rm), 'mouvement réduit : ni transition ni transformation (survol et :active)');
  // aucun effet de survol ne change la taille dans le flux
  ok(!/:hover[^{]*\{[^}]*(width|height|padding|margin|font-size|border-width|top|left)\s*:/.test(surv), 'aucun effet de survol ne change la taille dans le flux (transform seulement, CLS 0)');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test((CK.match(/Lot 4b-bis[\s\S]*?prefers-reduced-motion[\s\S]*?\n  \}\n/) || [''])[0]), 'aucun #hex dans les ajouts de 4b-bis, commentaires compris');
}
epreuves(__dirname);

const tables = (s) => (s.match(/\.from\('[a-z_]+'\)|\.rpc\('[a-z_]+'/g) || []).sort().join();
let avant = null; try { avant = require('child_process').execSync('git show origin/production:NEXUS-Cockpit-v2.html', { cwd: __dirname, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { /* arbre construit */ }
ok(avant === null || tables(avant) === tables(lire('NEXUS-Cockpit-v2.html')), 'mêmes tables et RPC qu\'avant (aucune requête de plus)');

// ---- Mutants
const rep = (a, b) => ({ a, b });
const MUT = [
  ['total faux (15 : tout compté)', rep("return { n: nbUrgent + agir + organiser, texte:", "return { n: nbUrgent + agir + organiser + 6, texte:")],
  ['Développer compté dans le total', rep("phraseTotal(nbUrgent, r.comptes.agir, r.comptes.organiser)", "phraseTotal(nbUrgent, r.comptes.agir + r.comptes.developper, r.comptes.organiser)")],
  ['la phrase longue revient', rep("<div class=\"synthese-phrase\">${phrase}</div>", "<div class=\"synthese-phrase\">${phrase}</div><div class=\"synthese-types\">Elles regroupent des urgences</div>")],
  ['le titre doublon revient (entête du signal)', rep("intitule = 'Écart constaté';", "intitule = lg.entete;")],
  ['le titre est doublé dans le volet', rep("${u.p ? `<div class=\"urg-detail-titre\">", "${true ? `<div class=\"urg-detail-titre\">")],
  ['survol hors du media', rep("@media (hover: hover) and (pointer: fine){", "@media all{")],
  ['survol actif sous mouvement réduit', rep(".urg-carte:hover, .urg-carte:active, .groupe-tuile:hover, .groupe-tuile:active, .plan-card:hover, .plan-card:active, .plan-card:not(.open):hover .plan-chevron{transform:none;}", ".urg-carte:active{transform:none;}")],
  ['transition maintenue sous mouvement réduit', rep(".urg-carte, .groupe-tuile, .plan-card{transition:none;}", "")],
  ['le survol change la taille', rep("border-color:var(--t-cyan);}\n    .urg-carte:hover{border-color:var(--t-red);}", "border-color:var(--t-cyan); padding:14px;}\n    .urg-carte:hover{border-color:var(--t-red);}")],
  ['le pictogramme disparaît', rep("var P = { agir: ['img', 'mod-missions']", "var P = { agir: ['img', 'absent-icone']")],
  ['le pictogramme n\'a plus de place réservée', rep(".groupe-picto{display:block; flex:none; width:48px; height:48px;}", ".groupe-picto{display:block;}")],
  ['la ligne d\'aide disparaît d\'une tuile', rep('id="aide-suivre"', 'id="aide-x"')],
  ['la tuile ouverte n\'est plus teintée', rep('.groupe-tuile[data-groupe="agir"][aria-expanded="true"]{border-color:var(--t-amber); background:color-mix(in srgb, var(--t-amber) 10%, var(--t-panel));}', '.groupe-tuile[data-groupe="agir"][aria-expanded="true"]{border-color:var(--t-amber);}')],
  ['le montant redevient petit', rep('.urg-montant{display:block; font-family:var(--mono); font-size:22px;', '.urg-montant{display:block; font-family:var(--mono); font-size:16px;')],
  ['un #hex se glisse', rep('.urg-carte:active, .groupe-tuile:active', '.urg-carte{color:#ff0000;} .urg-carte:active, .groupe-tuile:active')],
];
let tue = 0;
for (const [nom, { a, b }] of MUT) {
  const src = lire('NEXUS-Cockpit-v2.html');
  if (!src.includes(a)) throw new Error('motif absent : ' + nom);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut4bb-'));
  ['NEXUS-Cockpit-v2.html', 'nexus-icones.js', 'NEXUS-Tempo-v2.html'].forEach((f) => fs.writeFileSync(path.join(tmp, f), f === 'NEXUS-Cockpit-v2.html' ? src.replace(a, b) : lire(f)));
  let rouge = false; const log = console.log; console.log = () => {}; try { epreuves(tmp); } catch (e) { rouge = true; } console.log = log;
  fs.rmSync(tmp, { recursive: true, force: true });
  ok(rouge, 'mutant « ' + nom + ' » : détecté'); tue++;
}
console.log('\n' + n + ' épreuves, ' + tue + ' mutants détectés');
