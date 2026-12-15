// Cockpit, lot R3a (ordre mobile, compteurs cliquables, « Pourquoi » du tri réel) : refonte UX, V3 validée (Guardian 7734170193, request-43).
// Prouve : (1) l'ordre de la page (bandeau, synthèse, Pilotage opérationnel, urgences, actions du pilier) sans urgence retirée ; (2) chaque compteur de la synthèse est un bouton qui mène à sa section et
// ne porte QUE les nombres de la synthèse (aucun calcul parallèle : mêmes sources que les tuiles et le titre des urgences) ; (3) défilement doux, sans mouvement si l'utilisateur le demande,
// marges des barres fixes ; (4) la justification repliée décrit le tri réel. Aucun navigateur : rien de visuel n'est vérifié ici.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const CK = fs.readFileSync(path.join(__dirname, 'NEXUS-Cockpit-v2.html'), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
function corps(src, debut) { const i = src.indexOf(debut); if (i < 0) throw new Error('introuvable : ' + debut); let d = src.indexOf('{', src.indexOf(')', i)); let p = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') p++; else if (src[j] === '}' && --p === 0) break; } return src.slice(i, j + 1); }

// ---- 1. Ordre
const pos = (id) => CK.indexOf('id="' + id + '"');
const ordre = ['briefMini', 'cockpitLongue', 'groupesTuiles', 'urgencesReserve', 'urgencesSection', 'groupe-agir', 'groupe-organiser', 'groupe-developper', 'groupe-suivre'].map(pos);
ok(ordre.every((x) => x > 0) && ordre.every((x, i) => i === 0 || x > ordre[i - 1]), 'ordre de la page : synthèse, bandeau, Pilotage opérationnel (tuiles), réserve puis section des urgences, panneau du pilier, autres piliers');
ok(/<div class="urg-reserve" id="urgencesReserve"[^>]*><\/div>\s*<script>[\s\S]*?<\/script>\s*<div class="urgences" id="urgencesSection"/.test(CK), 'la réserve de place des urgences précède toujours la région (aucun saut au chargement)');
ok(!/id="urgencesSection"[^>]*display:none/.test(CK) && /rendu des urgences|renderUrgences|function renderGroupes/.test(CK) && (CK.match(/id="urgencesSection"/g) || []).length === 1, 'une seule région d\'urgences, déplacée sans être masquée ni dupliquée');
// Les urgences sont rendues toutes (aucun filtre ajouté par ce lot) : le rendu des urgences est celui d'avant.
const rg = corps(CK, 'function renderGroupes');
ok(/urgences\.plans/.test(rg) && /urgences\.signaux/.test(rg) && !/\.slice\(0,\s*\d/.test(rg), 'toutes les urgences restent rendues (aucune coupure ajoutée par le lot)');

// ---- 2. Compteurs : trois cartes (pictogramme, chiffre, libellé), seul endroit où les nombres sont écrits
const g = vm.createContext({ STOCK_EN_COURS: false, NexusIcones: { img: (id) => '<img data-id="' + id + '">' } });
vm.runInContext('const ICONE_COMPTEUR = { urgences: \'mod-cockpit\', agir: \'mod-missions\', organiser: \'mod-planning\' };\n' + corps(CK, 'function phraseTotal') + '\n' + corps(CK, 'function cartesCompteurs') + '\nthis.phraseTotal = phraseTotal; this.cartesCompteurs = cartesCompteurs;', g);
let cas = 0;
for (const u of [0, 1, 2, 5, 12]) for (const a of [0, 1, 3, 9]) for (const o of [0, 1, 4]) {
  const pt = g.phraseTotal(u, a, o), h = g.cartesCompteurs(u, a, o);
  const cartes = [...h.matchAll(/<button type="button" class="kpi compteur-lien( urgent)?" data-cible="(\w+)" role="listitem" aria-label="([^"]+)"><span class="kpi-ico" aria-hidden="true"><img data-id="([\w-]+)"><\/span><span class="nb">(\d+)<\/span><span class="lib">([^<]+)<\/span><\/button>/g)];
  const attendu = [['urgences', u, 'Urgences', 'mod-cockpit'], ['agir', a, 'Interventions', 'mod-missions'], ['organiser', o, 'À organiser', 'mod-planning']];
  ok(pt.n === u + a + o && !/\d/.test(pt.texte) && cartes.length === 3 && cartes.every((c, i) => c[2] === attendu[i][0] && Number(c[5]) === attendu[i][1] && c[6] === attendu[i][2] && c[4] === attendu[i][3] && c[3] === attendu[i][2] + ' : ' + attendu[i][1]) && (cartes[0][1] === ' urgent') === (u > 0) && !cartes[1][1] && !cartes[2][1], 'u=' + u + ' a=' + a + ' o=' + o + ' : phrase sans chiffre, trois cartes avec pictogramme, chiffre exact, libellé, cible') ; cas++;
}
ok(cas === 60, '60 combinaisons : le total reste calculé comme avant (n), la phrase n\'écrit aucun chiffre, chaque carte porte exactement son nombre');
const brief = corps(CK, 'function renderBriefMini');
ok(/const r = repartition\(\)/.test(brief) && /phraseTotal\(nbUrgent, r\.comptes\.agir, r\.comptes\.organiser\)/.test(brief) && /nbUrgent = nombreUrgences\(r\)/.test(brief) && /const nombreUrgences = \(r\) => r\.urgences\.plans\.length \+ r\.urgences\.signaux\.length;/.test(CK) && /const nUrg = nombreUrgences\(r\);/.test(CK) && /cartesCompteurs\(nbUrgent, r\.comptes\.agir, r\.comptes\.organiser\)/.test(brief) && /majTuiles\(r\)/.test(brief), 'les cartes lisent la même répartition que le total et les tuiles (r.comptes, urgences) : aucun calcul parallèle');
ok(!/filter|reduce|\.length|Math\./.test(corps(CK, 'function cartesCompteurs')), 'cartesCompteurs ne compte rien lui-même : il met en forme les trois nombres reçus');
ok(/id="compte-agir">–<\/span>/.test(CK) && /id="compte-organiser">–<\/span>/.test(CK) && /if \(c\) c\.textContent = String\(r\.comptes\[g\]\);/.test(CK) && /tn\.textContent = String\(r\.comptes\[g\]\)/.test(CK) && /cartesCompteurs\(nbUrgent, r\.comptes\.agir, r\.comptes\.organiser\)/.test(CK) && !/urgences-nb/.test(corps(CK, 'function phraseTotal')), 'la tuile Agir et la carte Interventions (idem Organiser) lisent la même variable r.comptes ; les titres « Urgences N » et « Agir N » lisent les mêmes variables ; la phrase n\'écrit aucun chiffre');
ok(/STOCK_EN_COURS \? \{ n: pt0\.n, texte: pt0\.n \? 'Vos priorités opérationnelles : en cours, comptes provisoires/.test(CK) && /\$\{STOCK_EN_COURS \? ' \(provisoire, stock en lecture\)' : ''\}/.test(CK), 'tant que le stock se lit, le titre dit « en cours, comptes provisoires » et chaque carte se dit provisoire');
// Forme : zone d'appui, 320 px, aucune couleur inventée
const regle = (sel) => { const m = CK.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : ''; };
const m359 = CK.match(/@media \(max-width:359px\)\{ \.kpis\{[^\n]*\}/)[0];
ok(/min-height:72px/.test(regle('.kpi')) && !/grid-template-columns/.test(m359) && /min-height:64px/.test(m359) && /\.kpi \.lib\{white-space:normal/.test(m359) && !/\.lib\{[^}]*font-size/.test(m359) && /\.kpis\{display:grid; grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(CK), 'à 320 px : toujours UNE rangée de trois cartes (aucun passage en colonne), 64 px de haut, libellé entier sans réduction de sa police, pictogramme de 20 px');
ok(/@media \(max-width:359px\)\{ \.groupe-tuile\{gap:8px; padding:10px 24px 10px 8px;\} \.groupe-picto\{width:36px/.test(CK), 'à 320 px : la tuile réserve 24 px à droite pour son chevron (et réduit son pictogramme) : « aujourd\'hui » ne passe plus dessous');
const cssCartes = CK.slice(CK.indexOf('  .kpis{display:grid'), CK.indexOf('#urgencesSection, .groupe-panneau{scroll-margin-top'));
ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(cssCartes) && /var\(--nbe-critique, var\(--red\)\)/.test(cssCartes) && !/amber/.test(cssCartes) && /background:var\(--panel\)/.test(cssCartes) && !/raised/.test(cssCartes), 'cartes : uniquement des jetons existants, fond --panel (jamais --panel-raised), aucun ambre : lisible en Jour comme en Nuit');
ok(/<div class="kpis" aria-hidden="true"><span class="kpi"><\/span><span class="kpi"><\/span><span class="kpi"><\/span><\/div>/.test(CK), 'trois cartes de même forme déjà dans le HTML (aucun décalage quand les nombres arrivent)');

// ---- 3. Défilement
const apl = corps(CK, 'function allerA');
const el = (id, hidden) => ({ id, hidden: !!hidden, attrs: {}, appels: [], hasAttribute(k) { return k in this.attrs; }, setAttribute(k, v) { this.attrs[k] = v; }, scrollIntoView(o) { this.appels.push(['scroll', o]); }, focus(o) { this.appels.push(['focus', o]); } });
function essai(cible, reduit, cachee) {
  const E = { urgencesSection: el('urgencesSection', cachee), 'groupe-agir': el('groupe-agir'), 'groupe-organiser': el('groupe-organiser') }; const ouverts = [];
  const w = vm.createContext({ document: { getElementById: (i) => E[i] || null }, window: { matchMedia: () => ({ matches: reduit }) }, ouvrirGroupe: (nom, user) => ouverts.push([nom, user]) });
  vm.runInContext(apl + '\nthis.allerA = allerA;', w); w.allerA(cible);
  return { E, ouverts };
}
let r1 = essai('urgences', false, false);
ok(r1.E.urgencesSection.appels[0][1].behavior === 'smooth' && r1.E.urgencesSection.appels[0][1].block === 'start' && r1.ouverts.length === 0, 'Urgences : défilement doux jusqu\'à la région des urgences, aucun pilier ouvert ou fermé');
r1 = essai('agir', false, false);
ok(r1.ouverts.length === 1 && r1.ouverts[0][0] === 'agir' && r1.ouverts[0][1] === true && r1.E['groupe-agir'].appels[0][0] === 'scroll', 'Interventions : ouvre Agir (choix de l\'utilisateur) puis y mène');
r1 = essai('organiser', false, false);
ok(r1.ouverts[0][0] === 'organiser' && r1.E['groupe-organiser'].appels[0][1].behavior === 'smooth', 'À organiser : ouvre Organiser puis y mène');
r1 = essai('agir', true, false);
ok(r1.E['groupe-agir'].appels[0][1].behavior === 'auto', 'prefers-reduced-motion : défilement sans animation');
r1 = essai('urgences', false, true);
ok(r1.E.urgencesSection.appels.length === 0, 'région des urgences masquée (aucune urgence) : aucun défilement vers le vide');
ok(r1.E.urgencesSection.attrs.tabindex === undefined, 'aucun focus ni tabindex posé sur une région masquée');
r1 = essai('agir', false, false); ok(r1.E['groupe-agir'].attrs.tabindex === '-1' && r1.E['groupe-agir'].appels[1][0] === 'focus' && r1.E['groupe-agir'].appels[1][1].preventScroll === true, 'le focus suit la cible sans second défilement (preventScroll)');
ok(/\.compteur-lien\)\s*\{\s*allerA|const compteur = e\.target\.closest && e\.target\.closest\('\.compteur-lien'\);\s*if \(compteur\) \{ allerA\(compteur\.dataset\.cible\); return; \}/.test(CK), 'un clic sur un compteur appelle allerA avec sa cible (écouteur unique du document)');
ok(/#urgencesSection, \.groupe-panneau\{scroll-margin-top:\d+px; scroll-margin-bottom:calc\((6[4-9]|[7-9]\d)px \+ env\(safe-area-inset-bottom\)\);\}/.test(CK), 'marges de défilement : haut et bas (barre fixe de 64 px au moins)');
ok(/\.kpi:focus-visible\{outline:2px solid var\(--cyan\)/.test(CK), 'contour de focus visible sur chaque carte');

// ---- 4. « Pourquoi » : le tri réel
const prem = corps(CK, 'function premiereAction');
const raisons = [...prem.matchAll(/raison: "([^"]+)"|(?:agir|organiser|developper): "([^"]+)"/g)].map((m) => m[1] || m[2]);
ok(raisons.length === 5 && raisons.every((t) => /palier/.test(t) && /impact en euros décroissant|impact décroissant/.test(t) && /identifiant/.test(t)), 'les cinq justifications citent le tri réel : palier, rang du tableau, impact en euros décroissant, identifiant');
ok(/détection la plus récente/.test(raisons[1]) && !/fraîcheur/.test(raisons[1]) && /Aucune fraîcheur n'intervient dans le tri des plans/.test(raisons[0]), 'les signaux citent la détection la plus récente ; les plans disent qu\'aucune fraîcheur n\'intervient');
ok(!/plus grave d'abord|plus proche de son échéance|montant le plus élevé/.test(prem), 'plus aucune règle de tri inventée dans les justifications');
const cls = fs.readFileSync(path.join(__dirname, 'nexus-conseiller-classement.js'), 'utf8');
ok(/rangPalier\(a\.c\) - rangPalier\(b\.c\) \|\| a\.c\.rang - b\.c\.rang\s*\|\| impactPlan\(b\.x\) - impactPlan\(a\.x\) \|\| cmpTexte\(String\(a\.x\.candidate_id\)/.test(cls) && /derniere_detection_le/.test(cls.slice(cls.indexOf('function comparerSignaux'), cls.indexOf('function comparerSignaux') + 400)), 'le tri décrit est bien celui du moteur (palier, rang, impact, identifiant ; signaux : détection avant impact), moteur non modifié');
ok(/<details class="synthese-pourquoi"><summary>Pourquoi cette priorité \?<\/summary>/.test(CK) && !/<details class="synthese-pourquoi" open/.test(CK), 'la justification reste repliée par défaut');
// ---- 5. V3 : en-tête, équilibre des piliers, marges de sécurité mobiles (recette 15/12)
ok(/#nexus-header\.cockpit-bandeau \.logo-frame\{border:1px solid var\(--t-line\); background:color-mix\(in srgb, var\(--t-panel\) 70%, transparent\); overflow:hidden;\}/.test(CK) && /#nexus-header\.cockpit-bandeau \.role-badge\{margin-left:8px; font-size:11px; font-weight:600;[^}]*background:var\(--t-panel\); color:var\(--t-text\)/.test(CK) && /<div class="station">\$\{STATION_CONFIG\.station_nom\}\$\{STATION_CONFIG\.manager_role/.test(CK), 'en-tête V3 : logo dans sa pastille (bordure fine, fond du panneau) et badge de rôle lisible, dans la ligne de la station (11 px, panneau, texte plein)');
ok(/\.groupe-tuile\{[^}]*align-items:flex-start;/.test(CK) && /\.groupe-texte\{[^}]*align-self:stretch; justify-content:flex-start;/.test(CK) && /\.groupe-picto\{align-self:center;\}/.test(CK), 'piliers : intitulé, chiffre et sous-libellé alignés en haut de chaque tuile (chiffres à la même hauteur)');
ok(/scroll-margin-bottom:calc\(72px \+ env\(safe-area-inset-bottom\)\)/.test(CK) && /html\{scroll-padding-bottom:calc\(72px \+ env\(safe-area-inset-bottom\)\);\}/.test(CK), 'marges de sécurité mobiles : la cible atteinte reste au-dessus de la barre fixe, zone de sécurité du bas comprise');
const MUT5 = [['pilier recentré verticalement', (c) => c.replace('min-height:76px; padding:12px 28px 12px 12px; text-align:left; cursor:pointer; font-family:var(--sans); color:var(--t-text);', 'min-height:76px; padding:12px 28px 12px 12px; text-align:left; cursor:pointer; font-family:var(--sans); color:var(--t-text);').replace('flex-direction:row; align-items:flex-start;', 'flex-direction:row; align-items:center;')], ['zone de sécurité retirée', (c) => c.replace('scroll-margin-bottom:calc(72px + env(safe-area-inset-bottom))', 'scroll-margin-bottom:72px')], ['badge de rôle redevenu illisible', (c) => c.replace('.role-badge{margin-left:8px; font-size:11px;', '.role-badge{margin-left:8px; font-size:9.5px;')]];
for (const [nom, f] of MUT5) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); const rouge = !(/\.groupe-tuile\{[^}]*align-items:flex-start;/.test(c2) && /scroll-margin-bottom:calc\(72px \+ env\(safe-area-inset-bottom\)\)/.test(c2) && /\.role-badge\{margin-left:8px; font-size:11px;/.test(c2)); ok(rouge, 'mutant détecté : ' + nom); }
console.log('\n' + n + ' vérification(s).');
