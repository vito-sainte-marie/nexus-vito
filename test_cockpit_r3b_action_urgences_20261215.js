// Cockpit, lot R3b (action prioritaire en carte structurée, urgences selon leur contenu, composant unique des chiffres principaux) : refonte UX, V3 validée, décisions du gérant du 15/12.
// Prouve : (1) le composant `montantHtml` (centimes conservés, sens explicite jamais déduit du signe, précision explicite, non nul sous le centime, M€ abrégé avec valeur exacte, absent distinct d'invalide) ;
// (2) il n'est JAMAIS appliqué dans un conteneur data-texte-moteur (mutants) ; (3) une seule fonction et une seule classe, aucun k€/M€ dans Cockpit ; (4) cartes d'urgence sans hauteur fixe ni troncature ;
// (5) carte d'action structurée, justification repliée « Pourquoi cette priorité ? » ; (6) la fraîcheur la plus ancienne est GLOBALE, dans la ligne d'actualité. Aucun navigateur : rien de visuel n'est vérifié ici.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const CK = fs.readFileSync(path.join(__dirname, 'NEXUS-Cockpit-v2.html'), 'utf8');
// Lot PA-1 (commit d'extraction) : le composant vit dans nexus-montant.js (une seule définition) et sa mise en forme dans nexus-montant.css ; Cockpit les charge.
const MJ = fs.readFileSync(path.join(__dirname, 'nexus-montant.js'), 'utf8'), CSSM = fs.readFileSync(path.join(__dirname, 'nexus-montant.css'), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const NB = ' ', NN = ' ';

// ---- 1. Le composant
ok((MJ.match(/const montantHtml = \(v, o\) => \{/g) || []).length === 1 && !/const montantHtml\b/.test(CK), 'le composant montantHtml est défini une fois, dans nexus-montant.js (plus dans Cockpit)');
const g = vm.createContext({});
vm.runInContext(MJ, g);
const M = (v, o) => g.montantHtml(v, o);
const lisible = (h) => h.replace(/<span class="mnt-bulle"[\s\S]*$/, '').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<');
ok(lisible(M(120, { decimales: 2 })) === '120,00' + NB + '€', 'un montant entier garde ses centimes : 120,00 €');
ok(lisible(M(0, { decimales: 2 })) === '0,00' + NB + '€' && /data-etat="valeur"/.test(M(0, { decimales: 2 })), 'zéro est une valeur : 0,00 € (distinct de « non disponible »)');
ok(lisible(M(12.345, { decimales: 2 })) === '12,35' + NB + '€' && lisible(M('48,5', { decimales: 2 })) === '48,50' + NB + '€', 'décimales : 12,35 € et chaîne « 48,5 » lue sans changer de valeur');
ok(lisible(M(1234567890.12, { decimales: 2 })) === '1' + NN + '234' + NN + '567' + NN + '890,12' + NB + '€' && !/k€|M€/.test(M(1234567890.12, { decimales: 2 })), 'grande amplitude : milliers en espace fine insécable, jamais abrégée sans demande');
ok(lisible(M(-3.5, { decimales: 2 })) === '−3,50' + NB + '€' && /data-sens="neutre"/.test(M(-3.5, { decimales: 2 })) && /data-sens="neutre"/.test(M(3.5, { decimales: 2 })), 'négatif : vrai signe moins, texte NEUTRE (la couleur ne vient jamais du signe)');
ok(/data-sens="defavorable"/.test(M(3.5, { decimales: 2, sens: 'defavorable' })) && /data-sens="favorable"/.test(M(-3.5, { decimales: 2, sens: 'favorable' })) && /data-sens="neutre"/.test(M(5, { decimales: 2, sens: 'rouge' })), 'la couleur vient du paramètre explicite `sens` (un positif peut être défavorable, un négatif favorable) ; une valeur inconnue reste neutre');
ok(!/\.mnt[^{]*\{[^}]*color:var\(--(?:t-)?red\)[^}]*\}/.test((CSSM + CK).replace(/\.mnt\[data-sens="defavorable"\] \.mnt-ent\{[^}]*\}/, '')) && !/mnt-neg\{[^}]*color/.test(CSSM + CK), 'aucune règle de couleur ne dépend du signe (seul data-sens colore)');
ok(lisible(M(1.234, { decimales: 3 })) === '1,234' + NB + '€' && lisible(M(1.5, { decimales: 3 })) === '1,500' + NB + '€', 'précision configurable : prix au litre à trois décimales');
let leve = false; try { M(1, {}); } catch (e) { leve = true; } let leve2 = false; try { M(1); } catch (e) { leve2 = true; }
ok(leve && leve2, 'aucune précision par défaut cachée : sans `decimales` le composant refuse');
const pet = M(0.004, { decimales: 2, infraCentime: true });
ok(lisible(pet) === '<' + NB + '0,01' + NB + '€' && /data-etat="infra-centime"/.test(pet) && /data-valeur-exacte="0,004 €"/.test(pet) && lisible(M(0.004, { decimales: 2 })) === '0,00' + NB + '€' && lisible(M(0, { decimales: 2, infraCentime: true })) === '0,00' + NB + '€', 'non nul sous le centime : « < 0,01 € » avec valeur exacte, seulement si le paramètre est activé ; zéro reste 0,00 €');
const gros = M(1234567.89, { decimales: 2, abrege: true });
ok(lisible(gros) === '≈' + NB + '1,23' + NB + 'M€' && /data-valeur-exacte="1 234 567,89 €"/.test(gros) && lisible(M(999999.99, { decimales: 2, abrege: true })) === '999' + NN + '999,99' + NB + '€', 'abrégé M€ à deux décimales (≈ 1,23 M€) avec valeur exacte, seulement à partir du million');
ok(/tabindex="0"/.test(gros) && /<span class="mnt-bulle" role="status" hidden>/.test(gros) && /role="text" aria-label="environ 1,23 million d'euros"/.test(gros), 'valeur exacte accessible au clavier (focus), au toucher et au clic (bulle) et en lecture d\'écran');
ok(/\.mnt\[data-valeur-exacte\]:focus-visible/.test(CSSM) && /const exact = e\.target\.closest && e\.target\.closest\('\.mnt\[data-valeur-exacte\]'\)/.test(CK), 'la bulle de valeur exacte s\'ouvre au clic et au toucher (gestionnaire du document) et le focus clavier est visible');
const ab = M(null, { decimales: 2 }), inv = M('abc', { decimales: 2 }), inv2 = M(NaN, { decimales: 2 });
ok(/data-etat="absent"/.test(ab) && /data-etat="invalide"/.test(inv) && /data-etat="invalide"/.test(inv2) && lisible(ab) === lisible(inv) && M(undefined, { decimales: 2 }).includes('absent') && M('', { decimales: 2 }).includes('absent'), 'absent et invalide : deux états distincts (data-etat), même rendu visuel « — »');
// La valeur affichée est la valeur reçue, à l'arrondi du centime près.
let graine = 7; const alea = () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648; };
let nv = 0;
for (let i = 0; i < 2000; i++) { const v = (alea() - 0.5) * Math.pow(10, Math.floor(alea() * 9)); const t = lisible(M(v, { decimales: 2 })).replace(/[  €]/g, '').replace('−', '-').replace(',', '.'); if (Math.abs(Number(t) - v) <= 0.005 + 1e-9) nv++; else throw new Error('valeur différente : ' + v + ' ' + t); }
ok(nv === 2000, 'la valeur affichée est celle de la source, au centime près (2 000 valeurs)');

ok(/<wbr>/.test(M(1234567890.12, { decimales: 2 })) && lisible(M(1234567890.12, { decimales: 2 })) === '1' + NN + '234' + NN + '567' + NN + '890,12' + NB + '€' && /\.mnt \.mnt-dec, \.mnt \.mnt-dev\{white-space:nowrap;\}/.test(CSSM) && /\.mnt\{display:inline-block; max-width:100%; white-space:normal;/.test(CSSM), 'grandes amplitudes à 320 px : l\'entier se coupe seulement entre deux groupes de chiffres, les centimes et l\'unité restent solidaires (texte lu inchangé)');

// ---- 2. Jamais dans un conteneur data-texte-moteur
const fonctionDe = (src, idx) => { const m = [...src.slice(0, idx).matchAll(/function (\w+)\(/g)]; return m.length ? m[m.length - 1][1] : null; };
const appels = [...CK.matchAll(/montantHtml\(/g)].map((m) => m.index).filter((i) => !/const montantHtml/.test(CK.slice(i - 6, i + 12)));
const fonctions = [...new Set(appels.map((i) => fonctionDe(CK, i)))].sort();
ok(JSON.stringify(fonctions) === JSON.stringify(['blocActionPrioritaire', 'carteAction', 'carteUrgence']), 'le composant n\'est appelé que par l\'action prioritaire, la carte de la liste des interventions et la carte d\'urgence (recette 15/12) : ' + fonctions.join(', '));
ok(!/id="urgencesSection"[^>]*data-texte-moteur/.test(CK) && !/id="briefMini"[^>]*data-texte-moteur/.test(CK) && /id="urgencesSection"/.test(CK) && /id="briefMini"/.test(CK), 'les deux conteneurs qui reçoivent le composant ne sont pas des conteneurs data-texte-moteur');
const marques = [...CK.matchAll(/id="(\w+)"[^>]*data-texte-moteur/g)].map((m) => m[1]);
ok(marques.length >= 11 && !marques.includes('urgencesSection') && !marques.includes('briefMini'), 'les conteneurs de textes de moteurs (' + marques.length + ') ne contiennent aucune sortie du composant');
const corpsPlanSrc = (() => { const i = CK.indexOf('function corpsPlan'); return CK.slice(i, CK.indexOf('\n    }\n', i)); })();
ok(!/montantHtml/.test(corpsPlanSrc) && /impactAttendu/.test(corpsPlanSrc), 'le corps d\'un plan (texte du moteur, rendu dans les conteneurs marqués) reste en une seule taille');
const MUT = [
  ['le composant revient dans un conteneur marqué (urgences)', (c) => c.replace('id="urgencesSection" role="region"', 'id="urgencesSection" data-texte-moteur role="region"')],
  ['le composant revient dans un conteneur marqué (synthèse)', (c) => c.replace('id="briefMini" aria-live="polite"', 'id="briefMini" data-texte-moteur aria-live="polite"')],
  ['le composant est appliqué à un texte de moteur (corps de plan)', (c) => c.replace('<div class="plan-impact">📊 Impact attendu — <b>${p.impactAttendu}</b></div>', '<div class="plan-impact">📊 Impact attendu — <b>${montantHtml(1, { decimales: 2 })}</b></div>')],
];
function verifier(c) {
  const ap = [...c.matchAll(/montantHtml\(/g)].map((m) => m.index).filter((i) => !/const montantHtml/.test(c.slice(i - 6, i + 12)));
  const f = [...new Set(ap.map((i) => fonctionDe(c, i)))].sort();
  return JSON.stringify(f) === JSON.stringify(['blocActionPrioritaire', 'carteAction', 'carteUrgence']) && !/id="urgencesSection"[^>]*data-texte-moteur/.test(c) && !/id="briefMini"[^>]*data-texte-moteur/.test(c);
}
ok(verifier(CK), 'référence : la garde est verte sur la page réelle');
for (const [nom, f] of MUT) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!verifier(c2), 'mutant détecté : ' + nom); }

// ---- 3. Une seule fonction, une seule classe, aucun k€ / M€ dans Cockpit
// Lot PA-1 : « une seule définition, dans nexus-montant.js, chargée par Cockpit et Achats » (remplace « aucune copie dans Cockpit »).
const REPO = fs.readdirSync(__dirname).filter((f) => /\.(html|js)$/.test(f) && !/^test_/.test(f) && f !== 'run-tests.js');
const definitions = (src) => (src.match(/(?:const|let|var)\s+montantHtml\s*=\s*(?:async\s*)?(?:\(|function|[A-Za-z_$]+\s*=>)|function\s+montantHtml\s*\(/g) || []).length;
const chargeMontant = (html) => /<script src="nexus-montant\.js[^"]*"><\/script>/.test(html) && /<link rel="stylesheet" href="nexus-montant\.css[^"]*">/.test(html);
const PAGES_QUI_APPELLENT = REPO.filter((f) => /\.html$/.test(f) && /montantHtml\(/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
ok(REPO.reduce((t, f) => t + definitions(fs.readFileSync(path.join(__dirname, f), 'utf8')), 0) === 1 && definitions(MJ) === 1, 'UNE seule définition de la fonction montantHtml dans tout le dépôt, dans nexus-montant.js (les variables locales de même nom, dans Mon Évolution et Progression, sont des chaînes de rendu et non le composant)');
ok(PAGES_QUI_APPELLENT.includes('NEXUS-Cockpit-v2.html') && PAGES_QUI_APPELLENT.every((f) => chargeMontant(fs.readFileSync(path.join(__dirname, f), 'utf8'))), 'toute page qui appelle montantHtml charge nexus-montant.js et nexus-montant.css (' + PAGES_QUI_APPELLENT.join(', ') + ')');
ok([...CK.matchAll(/class="mnt[ "]/g), ...CK.matchAll(/'<span class="mnt/g)].length === 0 && (CSSM.match(/\n\.mnt\{/g) || []).length === 1 && !/\n  \.mnt\{/.test(CK), 'une seule règle `.mnt`, dans nexus-montant.css ; aucun balisage `.mnt` écrit dans Cockpit : aucune copie du composant');
ok(!/abrege\s*:\s*true/.test(CK.replace(/\/\/[^\n]*/g, '')) && !/k€|\bM€\b(?!['"]\))/.test(CK.replace(/\/\/[^\n]*/g, '').replace(/<span class="mnt-dev">[^<]*M[^<]*<\/span>/g, '').replace(/'\\u00a0M\\u20ac'/g, '')) , 'aucun appel du composant en mode abrégé et aucun « k€ » écrit en dur : jamais de k€ ni de M€ dans Cockpit');
const MUT3 = [['un appel abrégé apparaît', (c) => c.replace('montantHtml(valeur, { decimales: 2 })', 'montantHtml(valeur, { decimales: 2, abrege: true })'), (c) => /abrege\s*:\s*true/.test(c)],
  ['copie locale du composant dans Cockpit', (c) => c.replace('const texteFrHtml =', 'const montantHtml = (v) => \'<span class="mnt">\' + v + \'</span>\';\n    const texteFrHtml ='), (c) => REPO.reduce((t, f) => t + definitions(f === 'NEXUS-Cockpit-v2.html' ? c : fs.readFileSync(path.join(__dirname, f), 'utf8')), 0) !== 1],
  ['Cockpit ne charge plus nexus-montant.js', (c) => c.replace(/<script src="nexus-montant\.js[^"]*"><\/script>\n/, ''), (c) => !chargeMontant(c)],
  ['Cockpit ne charge plus nexus-montant.css', (c) => c.replace(/<link rel="stylesheet" href="nexus-montant\.css[^"]*">\n/, ''), (c) => !chargeMontant(c)]];
for (const [nom, f, detecte] of MUT3) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(detecte(c2), 'mutant détecté : ' + nom); }
// Texte de moteur : une taille, format R2 (centimes conservés).
ok(/const texteFrHtml = \(h\) => String\(h\)\.replace\(\/\(<\[\^>\]\*>\)\|\(\[\^<\]\+\)\/g/.test(CK), 'les textes de moteurs rendus hors conteneur marqué passent par texteFr texte par texte, jamais sur le balisage');

// ---- 4. Cartes d'urgence : hauteur selon le contenu, aucune troncature
const cssUrg = (CK.match(/\.urg-carte\{[^}]*\}/) || [''])[0];
ok(/align-self:stretch/.test(cssUrg) && /height:auto/.test(cssUrg) && !/overflow:hidden/.test(cssUrg) && !/\bheight:\d+px|min-height:\d+px/.test(cssUrg), 'carte d\'urgence : hauteur automatique, alignée en haut, aucun espace mort ni hauteur fixe');
const blocUrg = CK.slice(CK.indexOf('.urg-tete{'), CK.indexOf('.urg-detail{'));
ok(!/line-clamp|text-overflow|white-space:nowrap/.test(blocUrg), 'aucune troncature dans une carte d\'urgence (ni ellipse, ni lignes limitées, ni ligne forcée)');
ok(/\.urg-intitule\{display:block; overflow-wrap:anywhere;/.test(CK) && /\.urg-action\{padding-right:18px; display:block; overflow-wrap:anywhere;/.test(CK), 'l\'intitulé et l\'intervention passent à la ligne');
ok(/<span class="urg-ctx">\$\{texteFrHtml\(contexte\)\}<\/span>/.test(CK) && /\$\{u\.p \? '' : `<span class="urg-intitule">\$\{texteFrHtml\(intitule\)\}<\/span>`\}/.test(CK) && /\$\{u\.p \? `<div class="urg-detail-titre">\$\{texteFrHtml\(intitule\)\}/.test(CK) && /<span class="urg-voir">Voir le détail<\/span>/.test(CK), 'carte V3 : le contexte court est sur la carte, la phrase longue du moteur est dans le détail ; « Voir le détail »');
const MUT4 = [['ellipse revenue sur l\'intitulé', (c) => c.replace('.urg-intitule{display:block; overflow-wrap:anywhere;', '.urg-intitule{display:-webkit-box; -webkit-line-clamp:1; overflow:hidden;')], ['carte à hauteur imposée', (c) => c.replace('align-self:stretch; gap:4px; width:100%; height:auto;', 'align-self:stretch; gap:4px; width:100%; height:100%;')]];
for (const [nom, f] of MUT4) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); const css2 = (c2.match(/\.urg-carte\{[^}]*\}/) || [''])[0]; const b2 = c2.slice(c2.indexOf('.urg-tete{'), c2.indexOf('.urg-detail{')); ok(!( /align-self:stretch/.test(css2) && /height:auto/.test(css2) && !/line-clamp/.test(b2)), 'mutant détecté : ' + nom); }

// ---- 5. Action prioritaire en carte structurée
const brief = (() => { const i = CK.indexOf('function renderBriefMini'); return CK.slice(i, CK.indexOf('async function lireImportCadence')); })();
ok(/\$\{carte\}/.test(brief) && /carte = blocActionPrioritaire\(prem\)/.test(brief) && /<article class="action-carte" aria-label="Action prioritaire">/.test(CK), 'la première action est une carte V3 (action brève, contexte, indicateur, échéance, liens), plus une phrase longue');
const bloc = (() => { const i = CK.indexOf('function blocActionPrioritaire'); return CK.slice(i, CK.indexOf('function voirDetail')); })();
ok(/class="ap-decision">\$\{titre\}/.test(bloc) && /class="ap-contexte"/.test(bloc) && /class="ap-chiffre action-prio-ind">\$\{montantHtml\(valeur, \{ decimales: 2 \}\)\}/.test(bloc) && /class="ap-echeance"/.test(bloc) && />Voir le détail</.test(bloc) && /<div class="synthese-phrase">\$\{texteFrHtml\(prem\.texte\)\}\.<\/div>/.test(bloc) && /valeur = valeurPlan\(p\)/.test(bloc) && !/montantEtOccurrences\(p\./.test(bloc), 'titre bref par règle, contexte, indicateur à droite (champ structuré impact_eur), échéance, « Voir le détail » (phrase du moteur dedans) ; aucun montant relu dans un texte de plan');
ok(!/\.sort\(|\.reduce\(|Math\./.test(bloc), 'l\'action prioritaire ne trie, ne compte et n\'arrondit rien : elle lit la carte déjà choisie');
ok(/<summary>Pourquoi cette priorité \?<\/summary>/.test(bloc) && !/Pourquoi cette action en premier/.test(CK) && !/<details class="synthese-pourquoi" open/.test(CK), '« Pourquoi cette priorité ? » replié par défaut');
ok(/ref: \{ plan: u\.p, id: 'plan-' \+ u\.i \}/.test(CK) && /function voirDetail\(id\)/.test(CK) && /ouvrirUrgence\(el\)/.test(corps2('function voirDetail')), '« Voir le détail » mène à la carte de l\'action et l\'ouvre');
function corps2(d) { const i = CK.indexOf(d); return CK.slice(i, CK.indexOf('\n    }\n', i)); }
// ---- 6. Fraîcheur globale
ok(/Données : \$\{NOM_SOURCE_DATE\[connues\[0\]\]\} au \$\{fmtJourMois\(dates\[connues\[0\]\]\)\} \(la plus ancienne lue\)\./.test(CK) && !/Donnée la plus ancienne/.test(CK), 'la mention est explicitement globale : « Données : stock au 13/12 (la plus ancienne lue) »');
const iMeta = brief.indexOf('class="synthese-meta"'), iCarte = brief.indexOf('${carte}');
ok(iMeta > 0 && iCarte > iMeta && !/synthese-meta/.test(brief.slice(iCarte)) && !/dates\[|datesSources/.test(bloc), 'elle est dans la ligne d\'actualité, avant la carte d\'action, et plus dans le contexte de l\'action');
const MUT6 = [['la mention redescend sous l\'action', (c) => c.replace("        ${meta.length ? `<div class=\"synthese-meta\" title=\"${meta.join(' ')}\">${meta.join(' ')}</div>` : ''}\n        <div class=\"synthese-entete\">", '        <div class="synthese-entete">').replace('        ${carte}\n', '        ${carte}\n        ${meta.length ? `<div class="synthese-meta">${meta.join(\' \')}</div>` : \'\'}\n')]];
for (const [nom, f] of MUT6) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); const b2 = c2.slice(c2.indexOf('function renderBriefMini'), c2.indexOf('async function lireImportCadence')); ok(!(b2.indexOf('class="synthese-meta"') < b2.indexOf('${carte}')), 'mutant détecté : ' + nom); }

// ---- 7. Secteur des urgences : jetons de R1, Caisse et le reste neutres
ok(/const SECTEUR_URGENCE = \{ carburant: 'piste', stock: 'boutique', inventaire: 'boutique', fdj: 'fdj' \};/.test(CK) && !/SECTEUR_URGENCE\[[^\]]*\] \|\| '(?!neutre)/.test(CK), 'secteurs : carburant piste, stock et inventaire boutique, FDJ ; tout le reste (Caisse, y compris l\'origine Piste) neutre');
// Décision du gérant du 15/12 (convention des cartes opérationnelles) : plus aucune bordure latérale colorée, ni secteur ni état ; l'attribut data-secteur reste sans effet visuel.
const sansLateral = (c) => !/\.urg-carte\[data-secteur[^{]*\{[^}]*border-left:[^}]*\}/.test(c) && /\.plan-card\.carte-op\{border-left:1px solid var\(--carte-op-contour\);\}/.test(c) && /\.carte-op\{background:var\(--carte-op-fond\); border:1px solid var\(--carte-op-contour\);/.test(c);
ok(sansLateral(CK) && !/#[0-9a-fA-F]{3,8}\b/.test(CK.slice(CK.indexOf('CONVENTION DES CARTES OPÉRATIONNELLES'), CK.indexOf('.groupe-panneau{padding'))), 'convention des cartes : contour uniforme de 1 px en jetons, aucune bordure latérale, aucune couleur en dur dans le bloc de la convention');
const MUT7 = [['bordure de secteur rétablie', (c) => c.replace('  .urg-carte:focus-visible', '  .urg-carte[data-secteur="fdj"]{border-left:4px solid var(--fdj);}\n  .urg-carte:focus-visible')], ['bordure latérale d\'état rétablie', (c) => c.replace('.plan-card.carte-op{border-left:1px solid var(--carte-op-contour);}', '.plan-card.carte-op{border-left:3px solid var(--t-amber);}')], ['couleur en dur dans la convention', (c) => c.replace('--carte-op-fond:var(--t-panel);', '--carte-op-fond:#ffffff;')]];
for (const [nom, f] of MUT7) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!(sansLateral(c2) && !/#[0-9a-fA-F]{3,8}\b/.test(c2.slice(c2.indexOf('CONVENTION DES CARTES OPÉRATIONNELLES'), c2.indexOf('.groupe-panneau{padding')))), 'mutant détecté : ' + nom); }
// ---- 9. Contre-audit du gérant (15/12) : cartes Agir structurées, heure de lecture, informations techniques, aucune lecture de chiffre supplémentaire dans un texte de moteur
const ligneConst = (nom) => { const i = CK.indexOf('const ' + nom + ' ='); return CK.slice(i, CK.indexOf('\n', i)); };
const srcAction = corps2('function carteAction'), srcInfos = corps2('function infosTechniques');
ok(/class="plan-titre">\$\{actionBrevePlan\(p\)\}/.test(srcAction) && /valeurPlan\(p\) !== null \? `<span class="plan-montant">\$\{montantHtml\(valeurPlan\(p\), \{ decimales: 2 \}\)\}/.test(srcAction) && /class="plan-ctx">\$\{texteFrHtml\(contextePlan\(p\)\)\}/.test(srcAction) && /'Action attendue : ' \+ p\.libelleAction/.test(CK) && /metaPlan\(p, ech, !!\(ech\.urgence && p\.nature\)\)/.test(srcAction) && /'Échéance : ' \+ ech\.meta, 'Source : ' \+ ech\.source/.test(CK), 'carte Agir : titre bref, montant (composant, champ impact_eur), contexte, action attendue, échéance, source (champs structurés)');
ok(/<p class="plan-phrase">\$\{p\.decision\}<\/p>\$\{corpsPlan\(p\)\}\$\{infosTechniques\(p\)\}/.test(srcAction) && !/texteFr|replace\(|slice\(/.test(srcAction.slice(srcAction.indexOf('plan-body'))), 'la phrase du moteur est écrite en entier et inchangée dans le détail (aucun traitement avant elle)');
ok(!/montantEtOccurrences|\.match\(|\.test\(|RegExp/.test(srcAction + srcInfos + ligneConst('contextePlan') + ligneConst('valeurPlan')), 'aucune information reconstruite en analysant une phrase du moteur : seulement des champs structurés');
const srcEtat = ligneConst('valeurPlan');
ok(/impact_eur/.test(srcEtat) && !/impactAttendu|decision|pourquoi/.test(srcEtat), 'le montant d\'une carte Agir vient de impact_eur seulement');
// lectures de chiffres dans un texte de moteur : liste fermée (la liste est dans la PR)
const lectures = (CK.match(/montantEtOccurrences\(/g) || []).length;
ok(lectures === 0 && !/function montantEtOccurrences/.test(CK) && /valeur = montantStructure\(s\.impact_mesure_eur\)/.test(CK) && /valeur = montantStructure\(sg\.impact_mesure_eur\)/.test(CK) && /occ = NexusRisques\.occurrencesAffichables\(s\);/.test(CK), 'lectures du montant dans un texte de moteur : 0 (GO du gérant 7746809779) ; carte d\'urgence et action prioritaire lisent impact_mesure_eur, les occurrences passent par occurrencesAffichables du moteur (recurrence_count hors FDJ, vrai compte de la preuve pour la FDJ)');
const MUT_LECT = [['une lecture de phrase réintroduite', (c) => c.replace('valeur = montantStructure(s.impact_mesure_eur);', 'valeur = Number(String(s.historique_transitions[0].motif).match(/\\d+/)[0]);')], ['la fonction de lecture revient', (c) => c.replace('const montantStructure =', 'function montantEtOccurrences(t){ return t.match(/\\d+/); }\n    const montantStructure =')]];
const gardeLect = (c) => (c.match(/montantEtOccurrences\(/g) || []).length === 0 && !/function montantEtOccurrences/.test(c) && /valeur = montantStructure\(s\.impact_mesure_eur\)/.test(c);
for (const [nom, f] of MUT_LECT) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!gardeLect(c2), 'mutant détecté : ' + nom); }
// informations techniques et dépendances propres à l'action
const gI = vm.createContext({ NexusConseillerDonnees: { dependancesAffichables: (x) => (x || []).map((y) => ({ source: y.source, nature: y.nature, jourDonnee: y.jour, lueLe: y.lue, fraicheur: y.fraicheur, disponibilite: y.dispo })) } });
vm.runInContext(srcInfos.replace('function infosTechniques', 'var infosTechniques = function') + '\n}', gI);
const avecSources = vm.runInContext("infosTechniques({ candidate_id: 'C1', ruleId: 'R-X', moteur: 'stock', sources: [{ source: 'nexus_stock_lire_etat', nature: 'determinante', jour: '2026-12-13', lue: '2026-12-15T08:12:00Z', fraicheur: 'ancienne', dispo: 'lue' }] })", gI);
const sansSources = vm.runInContext("infosTechniques({ candidate_id: 'CAISSE-1', ruleId: 'R-CAISSE-ECART', moteur: 'caisse' })", gI);
ok(/<details class="info-tech"><summary>Informations techniques<\/summary>/.test(avecSources) && /Dépendances de cette action/.test(avecSources) && /donnée du 13\/12/.test(avecSources) && /ancienne/.test(avecSources), 'informations techniques repliées : identifiant, règle, moteur et dépendances exposées (source, jour de la donnée, heure de lecture, fraîcheur)');
ok(/<dt>Identifiant<\/dt><dd>CAISSE-1/.test(sansSources) && !/Dépendances/.test(sansSources), 'une action sans `sources` (la caisse, incrément 4) n\'affiche AUCUNE dépendance');
ok(/function dependancesAffichables\(sources\)/.test(fs.readFileSync(path.join(__dirname, 'nexus-conseiller-donnees.js'), 'utf8')) && !/date_lecture|dates_lecture/.test(CK), 'la date de lecture n\'est nommée que dans le chargeur (épreuve du lot moteur) : la page passe par dependancesAffichables');
// heure de lecture : capturée côté page à la fin réelle des lectures
ok(/HEURE_LECTURE = new Date\(\);/.test(CK) && (CK.match(/HEURE_LECTURE = new Date\(\)/g) || []).length === 2 && /HEURE_LECTURE && !STOCK_EN_COURS \? ' · données lues à ' \+ HEURE_LECTURE\.toLocaleTimeString\('fr-FR', \{ hour: '2-digit', minute: '2-digit' \}\)/.test(CK), 'heure de lecture : posée à la fin réelle des lectures (deux endroits), affichée seulement quand le stock est lu');
const MUT10 = [['heure affichée pendant la lecture du stock', (c) => c.replace("HEURE_LECTURE && !STOCK_EN_COURS ?", "HEURE_LECTURE ?")], ['heure prise à l\'affichage', (c) => c.replace("${HEURE_LECTURE && !STOCK_EN_COURS ? ' · données lues à ' + HEURE_LECTURE.toLocaleTimeString", "${!STOCK_EN_COURS ? ' · données lues à ' + new Date().toLocaleTimeString")], ['montant Agir relu dans le texte', (c) => c.replace("valeurPlan(p) !== null ? `<span class=\"plan-montant\">", "montantEtOccurrences(p.impactAttendu).valeur ? `<span class=\"plan-montant\">")], ['dépendance inventée pour la caisse', (c) => c.replace("${dep ? `<dt>Dépendances de cette action</dt>", "${true ? `<dt>Dépendances de cette action</dt>")]];
const gardes10 = (c) => { const sA = (() => { const i = c.indexOf('function carteAction'); return c.slice(i, c.indexOf('\n    }\n', i)); })(); const sI = (() => { const i = c.indexOf('function infosTechniques'); return c.slice(i, c.indexOf('\n    }\n', i)); })(); const g = vm.createContext({ NexusConseillerDonnees: { dependancesAffichables: () => [] } }); vm.runInContext(sI.replace('function infosTechniques', 'var infosTechniques = function') + '\n}', g); return /HEURE_LECTURE && !STOCK_EN_COURS \? ' · données lues à '/.test(c) && !/montantEtOccurrences/.test(sA) && !/Dépendances/.test(vm.runInContext("infosTechniques({ candidate_id: 'C' })", g)) && /HEURE_LECTURE\.toLocaleTimeString/.test(c); };
ok(gardes10(CK), 'référence : les gardes du contre-audit sont vertes sur la page réelle');
for (const [nom, f] of MUT10) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!gardes10(c2), 'mutant détecté : ' + nom); }

console.log('\n' + n + ' vérification(s).');

// ---- 8. Recette V3 du 15/12 : action brève par règle, indicateur structuré, carte d'urgence, tuiles, en-tête, actualité, ordre au bureau
const fonc = (nom) => { const i = CK.indexOf('const ' + nom + ' ='); return CK.slice(i, CK.indexOf('\n', i)); };
const g8 = vm.createContext({ MOTEUR_LABEL: { caisse: 'Caisse', stock: 'Stock' }, NexusBadgeEtat: { esc: (x) => String(x).replace(/</g, '&lt;') } });
vm.runInContext(CK.slice(CK.indexOf('    let CAISSE_PAR_AUDIT'), CK.indexOf('    const contextePlan =')).replace('let CAISSE_PAR_AUDIT', 'var CAISSE_PAR_AUDIT').replace(/const (\w+) =/g, 'var $1 ='), g8);
vm.runInContext(['quiPlan', 'quiHtml'].map((n2) => CK.slice(CK.indexOf('    const ' + n2 + ' ='), CK.indexOf('\n', CK.indexOf('    const ' + n2 + ' ='))).replace(/^\s*const (\w+) =/, 'var $1 =')).join('\n'), g8);
vm.runInContext(['LIBELLE_ACTION_BREVE', 'actionBrevePlan', 'contextePlan', 'valeurPlan'].map((n2) => CK.slice(CK.indexOf('const ' + n2 + ' ='), CK.indexOf('\n', CK.indexOf('const ' + n2 + ' ='))).replace(/^const (\w+) =/, 'var $1 =')).join('\n'), g8);
ok(vm.runInContext("actionBrevePlan({ ruleId: 'R-CAISSE-ECART', libelleAction: 'Contrôler cet écart' })", g8) === 'Recompter la caisse' && vm.runInContext("actionBrevePlan({ ruleId: 'X', libelleAction: 'Lancer ce comptage' })", g8) === 'Lancer ce comptage' && vm.runInContext("actionBrevePlan({ ruleId: 'X' })", g8) === 'Traiter cette action', 'titre bref : libellé par règle, sinon le libellé d\'action du plan, jamais une troncature de la phrase');
ok(vm.runInContext("valeurPlan({ impact_eur: 120 })", g8) === 120 && vm.runInContext("valeurPlan({ impact_eur: 0 })", g8) === null && vm.runInContext("valeurPlan({})", g8) === null && vm.runInContext("valeurPlan({ impact_eur: 'x' })", g8) === null && vm.runInContext("valeurPlan({ impact_eur: -48.5 })", g8) === -48.5, 'indicateur : champ structuré impact_eur seulement (écart de caisse = montant_dominant déjà lu par le normaliseur) ; zéro, absent ou non numérique : aucun indicateur');
ok(vm.runInContext("contextePlan({ moteur: 'caisse', preuve: 'Audit de caisse du lundi 14 décembre · quart matin.' })", g8) === 'Audit de caisse du lundi 14 décembre · quart matin' && vm.runInContext("contextePlan({ moteur: 'stock', categorie: 'Boissons' })", g8) === 'Stock · Boissons', 'contexte court : preuve structurée de l\'écart de caisse, sinon moteur et catégorie');
ok(/\$\{valeur !== null && valeur !== undefined \? `<div class="ap-chiffre/.test(bloc), 'sans champ chiffré : aucun indicateur ni espace vide');
// carte d'urgence : domaine, qualification, chiffre, contexte, action, « Voir le détail »
const carteSrc = CK.slice(CK.indexOf('function carteUrgence'), CK.indexOf('function ouvrirUrgence'));
const ordreCarte = ['urg-tete', 'urg-qualif', 'urg-chiffres', 'urg-ctx', 'urg-action', 'urg-voir'].map((k) => carteSrc.indexOf('<span class="' + k + '"'));
ok(ordreCarte.every((x, i2) => x > 0 && (i2 === 0 || x > ordreCarte[i2 - 1])), 'carte d\'urgence V3 dans l\'ordre : domaine, qualification, chiffre principal, contexte, action, « Voir le détail »');
ok(/valeur = valeurPlan\(p\); montant = valeur === null \? '' : 'structure'/.test(carteSrc), 'le chiffre d\'un plan vient du champ structuré (impact_eur), pas du texte');
// tuiles
ok(/\.groupe-tuile \.groupe-nom, [^{]*\{font-family:var\(--sans\); font-size:14px; font-weight:600; letter-spacing:0; text-transform:none; color:var\(--t-text\);\}/.test(CK) && /\.groupe-tuile \.groupe-compte\{font-family:var\(--sans\); font-size:28px; font-weight:600;/.test(CK) && /\.groupe-tuile \.groupe-aide\{font-size:12px;/.test(CK), 'tuiles V3 : intitulé en blanc gras (14 px), chiffre en grand (28 px), sous-libellé (12 px) : même hiérarchie dans les quatre');
// en-tête
ok(/<div class="station">\$\{STATION_CONFIG\.station_nom\}\$\{STATION_CONFIG\.manager_role \? ` <span class="role-badge">/.test(CK) && /#nexus-header\.cockpit-bandeau \.nexus-retour-btn\{position:absolute;[^}]*font:600 13px var\(--sans\); letter-spacing:0; text-transform:none;/.test(CK), 'en-tête V3 : badge de rôle dans la ligne de la station ; bouton Précédent au traitement V3 (sans, pas de capitales, 44 px)');
// ligne d'actualité
ok(/const dateTexte = \(d => d\.charAt\(0\)\.toUpperCase\(\) \+ d\.slice\(1\)\)\(/.test(CK) && !/toLocaleDateString\('fr-FR', \{ weekday: 'long', day: 'numeric', month: 'long' \}\)\.toUpperCase\(\)/.test(CK) && /#briefMini \.brief-date\{font-family:var\(--sans\); font-size:12\.5px; letter-spacing:0; text-transform:none;/.test(CK) && /\.synthese-meta\{white-space:normal; overflow:visible; text-overflow:clip;\}/.test(CK), 'ligne d\'actualité : « Mardi 15 décembre » en casse normale, sans lettres espacées, et qui passe à la ligne');
// ordre au bureau : les nœuds sont DÉPLACÉS (tabulation = ordre visuel, WCAG 2.4.3), plus de CSS order
const scriptOrdre = (CK.match(/<script>\s*\/\* Ordre du corps[\s\S]*?<\/script>/) || [''])[0];
ok(/<div class="ck-corps">\s*<div class="groupes-wrap">[\s\S]*?id="groupe-suivre"[\s\S]*?<\/section>\s*<\/div>\s*<script>\s*\/\* Ordre du corps/.test(CK) && !/\.ck-corps\s*>[^{]*\{[^}]*order:/.test(CK) && !/body\.nexus-desktop \.ck-corps\{display:flex/.test(CK), 'le DOM garde l\'ordre mobile à la source ; aucun CSS order : l\'ordre est porté par les nœuds');
function corpsFictif() { const c = { kids: [], querySelector(sel) { return this.kids.find((k) => '.' + k.cls === sel) || null; }, get firstChild() { return this.kids[0]; }, get firstElementChild() { return this.kids[0]; }, insertBefore(n, ref) { if (n === ref) return; c.deplacements++; this.kids = this.kids.filter((k) => k !== n); this.kids.splice(this.kids.indexOf(ref), 0, n); }, deplacements: 0 }; const nd = (cls) => ({ cls, get nextElementSibling() { return c.kids[c.kids.indexOf(this) + 1] || null; } }); c.kids = ['groupes-wrap', 'urg', 'sq', 'groupe-panneau'].map(nd); return c; }
const fnOrdre = (src) => { const m = {}; vm.runInNewContext((src.match(/function ordreCorps[\s\S]*?\n      \}/) || [''])[0] + '; this.f = ordreCorps;', m); return m.f; };
const ordreDe = (c) => c.kids.map((k) => k.cls).join(',');
{ const f = fnOrdre(scriptOrdre), c = corpsFictif();
  f(c, true); ok(ordreDe(c) === 'urg,sq,groupes-wrap,groupe-panneau', 'au bureau : ordre DOM = Urgences, puis compteurs de Pilotage, puis panneaux (= ordre visuel)');
  f(c, true); ok(ordreDe(c) === 'urg,sq,groupes-wrap,groupe-panneau', 'rejouer au bureau ne change rien (idempotent)');
  f(c, false); ok(ordreDe(c) === 'groupes-wrap,urg,sq,groupe-panneau', 'retour en mobile : Pilotage (compteurs) avant Urgences, ordre mobile rétabli');
  const m0 = corpsFictif(); f(m0, false); f(m0, false); ok(m0.deplacements === 0, 'en vue mobile, ordreCorps ne déplace AUCUN nœud (ordre déjà en place) : rien ne bouge pendant le chargement'); }
ok(/new MutationObserver\(applique\)\.observe\(document\.body, \{ attributes: true, attributeFilter: \['class'\] \}\)/.test(scriptOrdre) && /classList\.contains\('nexus-desktop'\)/.test(scriptOrdre), 'l\'ordre est rejoué quand la classe de vue du body change');
ok(/b\.setAttribute\('aria-label', 'Précédent'\)/.test(scriptOrdre), 'nom accessible « Précédent » posé sur le bouton, aussi réduit au chevron sous 400 px');
const MUT9 = [['pas de déplacement au bureau', (c) => c.replace('if (bureau) { if (g.nextElementSibling !== p) corps.insertBefore(g, p); } else', 'if (false) { if (g.nextElementSibling !== p) corps.insertBefore(g, p); } else')], ['pas de retour en mobile', (c) => c.replace('else if (corps.firstElementChild !== g) corps.insertBefore(g, corps.firstChild);', ';')], ['plus de rejeu à la bascule', (c) => c.replace("attributeFilter: ['class']", "attributeFilter: ['id']")], ['nom accessible retiré', (c) => c.replace("b.setAttribute('aria-label', 'Précédent')", "void 0")]];
const rouge9 = (c) => { const sc = (c.match(/<script>\s*\/\* Ordre du corps[\s\S]*?<\/script>/) || [''])[0]; const f = fnOrdre(sc), x = corpsFictif(); f(x, true); const bureau = ordreDe(x); f(x, false); return bureau === 'urg,sq,groupes-wrap,groupe-panneau' && ordreDe(x) === 'groupes-wrap,urg,sq,groupe-panneau' && /attributeFilter: \['class'\]/.test(sc) && /setAttribute\('aria-label', 'Précédent'\)/.test(sc); };
ok(rouge9(CK), 'référence : ordre, retour, rejeu et nom accessible sont verts sur la page réelle');
for (const [nom, f] of MUT9) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!rouge9(c2), 'mutant détecté : ' + nom); }
const MUT8 = [['titre bref tronqué', (c) => c.replace("LIBELLE_ACTION_BREVE[p.ruleId] || p.libelleAction ||", "String(p.decision).slice(0, 30) ||")], ['indicateur relu dans le texte', (c) => c.replace("valeur = valeurPlan(p);\n        echeance", "valeur = montantEtOccurrences(p.impactAttendu).valeur;\n        echeance")], ['tuile redevenue petite et colorée', (c) => c.replace('.groupe-tuile .groupe-nom, .groupe-tuile[data-groupe="agir"] .groupe-nom,', '.groupe-tuile .groupe-nomX,')]];
const gardes8 = (c) => /titre = actionBrevePlan\(p\)/.test(c) && /LIBELLE_ACTION_BREVE\[p\.ruleId\] \|\| p\.libelleAction/.test(c) && /titre = actionBrevePlan\(p\); contexte = contextePlan\(p\); valeur = valeurPlan\(p\);/.test(c) && /\.groupe-tuile \.groupe-nom, \.groupe-tuile\[data-groupe="agir"\] \.groupe-nom/.test(c);
ok(gardes8(CK), 'référence : les gardes V3 sont vertes sur la page réelle');
for (const [nom, f] of MUT8) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!gardes8(c2), 'mutant détecté : ' + nom); }

// ---- 10. Recette du 15/12 (Guardian 7746442423) : « Précédent », une seule position de « Voir le détail », contexte pleine largeur, cartes Agir
ok(/#nexus-header\.cockpit-bandeau \.nexus-retour-btn\{position:absolute; top:70px; right:18px;/.test(CK), '« Précédent » sous le bouton Menu (à droite, hors de la ligne du surtitre et du titre) : le libellé complet ne peut recouvrir le titre, quelle que soit la largeur');
ok(/\.urg-intitule, \.urg-chiffres, \.urg-ctx, \.urg-qui, \.urg-action, \.urg-voir\{grid-column:1 \/ -1;\}/.test(CK) && /\.urg-voir\{display:block;/.test(CK), 'carte d\'urgence : contexte et « Voir le détail » sur toute la largeur, une seule position dans toutes les cartes');
ok(/\.plan-ctx\{display:block; margin-top:2px; font-weight:400;/.test(CK) && /body\.nexus-desktop \.plan-head\{display:grid; align-items:start;\}/.test(CK) && !/body\.nexus-desktop \.plan-head\{display:flex/.test(CK), 'carte Agir : contexte en graisse normale ; au bureau la pastille reste au-dessus du titre');
const MUT10b = [['Précédent de nouveau sur la ligne du titre', (c) => c.replace('position:absolute; top:70px; right:18px;', 'position:absolute; top:18px; right:calc(18px + 104px);')], ['contexte replié sur la colonne de la pastille', (c) => c.replace('.urg-intitule, .urg-chiffres, .urg-ctx, .urg-qui, .urg-action, .urg-voir{', '.urg-intitule, .urg-chiffres, .urg-action{')], ['contexte Agir en gras', (c) => c.replace('.plan-ctx{display:block; margin-top:2px; font-weight:400;', '.plan-ctx{display:block; margin-top:2px;')], ['pastille Agir de nouveau en colonne au bureau', (c) => c.replace('body.nexus-desktop .plan-head{display:grid; align-items:start;}', 'body.nexus-desktop .plan-head{display:flex; align-items:center; gap:12px;}')]];
const gardes10b = (c) => /top:70px; right:18px;/.test(c) && /\.urg-intitule, \.urg-chiffres, \.urg-ctx, \.urg-qui, \.urg-action, \.urg-voir\{grid-column/.test(c) && /\.plan-ctx\{display:block; margin-top:2px; font-weight:400;/.test(c) && /body\.nexus-desktop \.plan-head\{display:grid;/.test(c);
ok(gardes10b(CK), 'référence : gardes de la recette du 15/12 vertes');
for (const [nom, f] of MUT10b) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!gardes10b(c2), 'mutant détecté : ' + nom); }
// ---- 11. Premier niveau structuré (décision du gérant 7746698523) : la ligne de v_caisse_ecart_a_traiter jointe par auditId ; aucun nom sans certitude de la vue
const caisseP = { moteur: 'caisse', auditId: 'A1', preuve: 'Audit de caisse du lundi 14 décembre · quart 1 · côté piste.' };
vm.runInContext("CAISSE_PAR_AUDIT = new Map([['A1', { audit_id: 'A1', date: '2026-12-14', quart: '1', cote_dominant: 'piste', employee_id: 'e1', employee_nom: 'Employé Test A' }], ['A2', { audit_id: 'A2', date: '2026-12-14', quart: '2', cote_dominant: 'boutique', employee_id: null, employee_nom: null }], ['A3', { audit_id: 'A3', date: '2026-12-13', quart: '1', cote_dominant: 'boutique', employee_id: null, employee_nom: 'Nom sans identifiant' }]])", g8);
ok(vm.runInContext("contextePlan(" + JSON.stringify(caisseP) + ")", g8) === 'Quart 1 · lundi 14 décembre · côté piste', 'caisse : date, quart et côté viennent des champs de la vue, pas de la phrase du moteur');
ok(vm.runInContext("quiPlan(" + JSON.stringify(caisseP) + ")", g8) === 'Seule personne de ce côté du quart : Employé Test A', 'personne identifiée avec certitude (employee_id non nul) : nommée, et qualifiée (jamais un écart « individuel » simple)');
ok(vm.runInContext("quiPlan({ moteur: 'caisse', auditId: 'A2' })", g8) === 'Attribution individuelle non confirmée' && vm.runInContext("quiPlan({ moteur: 'caisse', auditId: 'A3' })", g8) === 'Attribution individuelle non confirmée', 'sans employee_id : « Attribution individuelle non confirmée », aucun nom (même si un nom traîne)');
ok(vm.runInContext("quiPlan({ moteur: 'caisse', auditId: 'inconnu', preuve: 'x' })", g8) === '' && vm.runInContext("contextePlan({ moteur: 'caisse', auditId: 'inconnu', preuve: 'Audit de caisse du lundi 14 décembre · quart 1.' })", g8) === 'Audit de caisse du lundi 14 décembre · quart 1', 'sans ligne de la vue : aucune mention de personne, repli sur la preuve déjà affichée avant');
ok(vm.runInContext("contextePlan({ moteur: 'stock', categorie: 'Boissons', references: 3 })", g8) === 'Stock · Boissons · 3 références concernées' && vm.runInContext("contextePlan({ moteur: 'stock', references: 1 })", g8) === 'Stock · 1 référence concernée' && vm.runInContext("contextePlan({ moteur: 'stock', categorie: 'Boissons' })", g8) === 'Stock · Boissons', 'quantité de références : champ structuré `references` seulement ; absent, rien');
ok(!/employee_nom[^;]*\.(match|replace|split)\(|decision\.(match|replace)|preuve\.(match|split)/.test(CK.slice(CK.indexOf('    let CAISSE_PAR_AUDIT'), CK.indexOf('    const normTxt'))), 'aucune analyse de phrase du moteur dans la lecture structurée');
const MUT11 = [['nom affiché sans certitude', (c) => c.replace("nom: c.employee_id != null && c.employee_nom ?", "nom: c.employee_nom ?")], ['mention de non-confirmation retirée', (c) => c.replace("'Attribution individuelle non confirmée'", "''")], ['l\'écart de quart redevient « individuel »', (c) => c.replace("'Seule personne de ce côté du quart : '", "'Écart individuel de '")]];
const garde11 = (c) => /nom: c\.employee_id != null && c\.employee_nom \?/.test(c) && /'Attribution individuelle non confirmée'/.test(c) && /'Seule personne de ce côté du quart : '/.test(c);
ok(garde11(CK), 'référence : gardes de la personne concernée vertes');
for (const [nom, f] of MUT11) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!garde11(c2), 'mutant détecté : ' + nom); }
// répétitions de la carte Agir
const gM = vm.createContext({ MOTEUR_LABEL: {} }); vm.runInContext("var actionBrevePlan = (p) => 'Recompter la caisse'; " + CK.slice(CK.indexOf('    const normTxt'), CK.indexOf('    function blocActionPrioritaire') > 0 ? CK.indexOf('    function metaPlan') : 0).replace(/const (\w+) =/, 'var $1 ='), gM);
vm.runInContext(CK.slice(CK.indexOf('    function metaPlan'), CK.indexOf('\n    }\n', CK.indexOf('    function metaPlan')) + 7), gM);
ok(vm.runInContext("metaPlan({ libelleAction: 'Contrôler cet écart', nature: 'Contrôler' }, { meta: \"Aujourd'hui\", source: 'Caisse' }, true)", gM) === 'Source : Caisse', 'pastille « Aujourd\'hui · Contrôler » : ni « Action attendue : Contrôler cet écart » ni « Échéance : Aujourd\'hui » répétés');
ok(vm.runInContext("metaPlan({ libelleAction: 'Lancer ce comptage', nature: 'Compter' }, { meta: 'cette semaine', source: 'Stock' }, true)", gM) === 'Action attendue : Lancer ce comptage · Source : Stock' && vm.runInContext("metaPlan({}, { meta: 'non précisée', source: 'Signal' }, false)", gM) === 'Échéance : non précisée · Source : Signal', 'une action attendue qui apporte autre chose reste dite ; sans pastille d\'échéance, l\'échéance reste dite');
