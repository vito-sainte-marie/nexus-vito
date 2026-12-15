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

// ---- 2. Compteurs
const g = vm.createContext({});
vm.runInContext(corps(CK, 'function phraseTotal') + '\n' + corps(CK, 'function titreCompteurs') + '\nthis.phraseTotal = phraseTotal; this.titreCompteurs = titreCompteurs;', g);
const sansBalises = (h) => h.replace(/<[^>]+>/g, '');
let cas = 0;
for (const u of [0, 1, 2, 5, 12]) for (const a of [0, 1, 3, 9]) for (const o of [0, 1, 4]) {
  const pt = g.phraseTotal(u, a, o), h = g.titreCompteurs(pt);
  const boutons = [...h.matchAll(/<button type="button" class="compteur-lien" data-cible="(\w+)">([^<]+)<\/button>/g)];
  const attendu = [u && ['urgences', u], a && ['agir', a], o && ['organiser', o]].filter(Boolean);
  ok(pt.n === u + a + o && sansBalises(h) === pt.texte && boutons.length === attendu.length && boutons.every((b, i) => b[1] === attendu[i][0] && parseInt(b[2], 10) === attendu[i][1]), 'u=' + u + ' a=' + a + ' o=' + o + ' : le texte est celui d\'avant, chaque bouton porte exactement son nombre et sa cible'); cas++;
}
ok(cas === 60, '60 combinaisons : même total, même texte, un bouton par compteur non nul');
const brief = corps(CK, 'function renderBriefMini');
ok(/const r = repartition\(\)/.test(brief) && /phraseTotal\(nbUrgent, r\.comptes\.agir, r\.comptes\.organiser\)/.test(brief) && /nbUrgent = r\.urgences\.plans\.length \+ r\.urgences\.signaux\.length/.test(brief) && /majTuiles\(r\)/.test(brief), 'la synthèse lit la même répartition que les tuiles (r.comptes, urgences) et les passe à majTuiles : aucun calcul parallèle');
ok(!/filter|reduce|\.length/.test(corps(CK, 'function titreCompteurs')) || !/(?<!pt\.cibles)\.length\s*[+\-]/.test(corps(CK, 'function titreCompteurs')), 'titreCompteurs ne compte rien lui-même (il met en forme les parties de phraseTotal)');
ok(/STOCK_EN_COURS \? \{ n: pt0\.n, cibles: \[\], texte:/.test(CK), 'tant que le stock se lit, le titre « en cours, N pour l\'instant » reste du texte (aucun compteur cliquable présenté comme final)');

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
ok(/#urgencesSection, \.groupe-panneau\{scroll-margin-top:\d+px; scroll-margin-bottom:\d+px;\}/.test(CK) && /scroll-margin-bottom:(6[4-9]|[7-9]\d)px/.test(CK), 'marges de défilement : haut et bas (barre fixe de 64 px au moins)');
ok(/\.compteur-lien:focus-visible\{outline:2px solid var\(--cyan\)/.test(CK) && /\.compteur-lien\{[^}]*font:inherit/.test(CK), 'le compteur garde la taille du titre et un contour de focus visible (aucune taille réduite)');

// ---- 4. « Pourquoi » : le tri réel
const prem = corps(CK, 'function premiereAction');
const raisons = [...prem.matchAll(/raison: "([^"]+)"|(?:agir|organiser|developper): "([^"]+)"/g)].map((m) => m[1] || m[2]);
ok(raisons.length === 5 && raisons.every((t) => /palier/.test(t) && /impact en euros décroissant|impact décroissant/.test(t) && /identifiant/.test(t)), 'les cinq justifications citent le tri réel : palier, rang du tableau, impact en euros décroissant, identifiant');
ok(/détection la plus récente/.test(raisons[1]) && !/fraîcheur/.test(raisons[1]) && /Aucune fraîcheur n'intervient dans le tri des plans/.test(raisons[0]), 'les signaux citent la détection la plus récente ; les plans disent qu\'aucune fraîcheur n\'intervient');
ok(!/plus grave d'abord|plus proche de son échéance|montant le plus élevé/.test(prem), 'plus aucune règle de tri inventée dans les justifications');
const cls = fs.readFileSync(path.join(__dirname, 'nexus-conseiller-classement.js'), 'utf8');
ok(/rangPalier\(a\.c\) - rangPalier\(b\.c\) \|\| a\.c\.rang - b\.c\.rang\s*\|\| impactPlan\(b\.x\) - impactPlan\(a\.x\) \|\| cmpTexte\(String\(a\.x\.candidate_id\)/.test(cls) && /derniere_detection_le/.test(cls.slice(cls.indexOf('function comparerSignaux'), cls.indexOf('function comparerSignaux') + 400)), 'le tri décrit est bien celui du moteur (palier, rang, impact, identifiant ; signaux : détection avant impact), moteur non modifié');
ok(/<details class="synthese-pourquoi"><summary>Pourquoi cette action en premier \?<\/summary>/.test(CK) && !/<details class="synthese-pourquoi" open/.test(CK), 'la justification reste repliée par défaut');
console.log('\n' + n + ' vérification(s).');
