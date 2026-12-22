// Cockpit, lot 1, incrément 1b : synthèse d'une phrase, urgences qualifiées, quatre groupes (Agir, Organiser, Développer, Suivre).
// Fiche docs/conception/cockpit/fiche-lot-1.md ; réponses de Guardian 7704857700 (urgence qualifiée) et ordre 7704660846.
// Présentation seule : aucun calcul déplacé, aucune écriture à l'ouverture (test_cockpit_lot0bis_20261214.js reste la garde).
// Aucune épreuve ne fige un ?v= (le build les réécrit).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const ETATS = require('./nexus-etats-conseiller.js');
// Lot R3a : les compteurs Urgences, Interventions (Agir) et À organiser sont écrits sur les trois cartes-compteurs ET (Agir, Organiser) dans leur tuile, depuis la MÊME variable r.comptes ; ni le titre des urgences ni la phrase ne répètent les chiffres.
const carteCompteur = (html, cible) => { const m = String(html).match(new RegExp('data-cible="' + cible + '"[^>]*>(?:(?!</button>).)*?<span class="nb">(\\d+)</span>')); return m ? Number(m[1]) : null; };
// Recette V3 : le titre est « Urgences N » ; N est lu dans la MÊME variable que la carte-compteur (nombreUrgences) : on compare, jamais de calcul parallèle.
const titreUrgencesNb = (html) => { const m = /role="heading" aria-level="2">Urgences <span class="urgences-nb">(\d+)<\/span>/.exec(html); return m ? Number(m[1]) : null; };
const titreUrgencesSansNombre = (html) => titreUrgencesNb(html) !== null;

// ---- Faux DOM minimal -------------------------------------------------------------------------------------
function monde() {
  const noeuds = {}; const ecouteurs = {};
  const el = (id) => noeuds[id] || (noeuds[id] = { id, innerHTML: '', textContent: '', hidden: false, attrs: {}, classes: new Set(), dataset: {},
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] === undefined ? null : this.attrs[k]; },
    classList: { toggle(c, f) { const s = noeuds[id].classes; if (f === undefined ? !s.has(c) : f) s.add(c); else s.delete(c); } } });
  const document = { querySelector: (sel) => (monde.barre && sel.includes('nexus-barre-mobile') ? monde.barre : null), getElementById: el, querySelectorAll: () => [], addEventListener: (t, f) => { (ecouteurs[t] = ecouteurs[t] || []).push(f); } };
  return { noeuds, ecouteurs, document, el };
}

// Extrait de la page : du bloc « groupes » (lot 1b) jusqu'à renderSucces, tel qu'écrit, exécuté sur un faux document.
function charger(CK, ctx = {}) {
  const [PAGE, MODULE] = CK.split(MARQUE);
  const a = PAGE.indexOf("    const GROUPES = ['agir'"), b = PAGE.indexOf('    function renderSucces() {');
  if (a < 0 || b < 0) throw new Error('bloc 1b introuvable');
  const bloc = PAGE.slice(a, b);
  const w = monde();
  const base = {
    document: w.document, console, Number, String, Set, Date, Array, Object, Math, RegExp,
    PLANS_ACTION: [], RISQUES_QUALIFIES_SITE: [], SERVICES_OBSOLETES: [], RAPPELS_A_VENIR: [], TRAITES_DU_JOUR: null, SIGNAUX_RESOLUS: [], traitesHtml: () => '', NexusCycle: Object.assign({}, require('./nexus-conseiller-cycle.js'), { etatSignal: () => null, etatDecision: () => null }), JOURNAL_DECISIONS: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {}, pastilleEtat: () => '', echapperAVenir: (t) => t, aVenirHtml: () => "", MEILLEUR_SUCCES: null, PERIODE_AFFICHEE_FIN: null,
    STOCK_EN_COURS: false, HEURE_LECTURE: null, NexusConseillerDonnees: { dependancesAffichables: () => [] }, SOURCES_NON_LUES: new Set(), NOM_SOURCE_NON_LUE: { ventes: 'Ventes non lues', caisse: 'Caisse non lue', stock: 'Stock non lu', rappels: 'Rappels non lus', risques: 'Signaux de risque non lus' },
    actionNotee: () => false, classeEtat: () => 'etat-x', NexusBadgeEtat: { classeCarte: () => '', rendu: () => '<span class="badge">b</span>' },
    MOTEUR_LABEL: { produits: 'Produits', marge: 'Marge+', tempo: 'Tempo', advisor: 'Signal', caisse: 'Caisse', stock: 'Stock', rappel: 'Rappel' },
    preuveAffichee: (p) => p.preuve || null, dernierAffichage: [], BOUCLAGE_N: 0,
    NexusEtatsConseiller: ETATS,
    NexusRisques: { domaineLabelSignal: (s) => s.domaine || 'Caisse', sujetSignal: (s) => s.sujet || 's', genererPhraseContexte: (o) => 'SIG-' + o.sujet + ' (' + o.niveau + ')\n' + (o.motif || 'motif'), occurrencesAffichables: (s) => (s.domaine === 'fdj' ? Number((s.preuve || {}).nbOccurrencesFdj) || 0 : Number(s.recurrence_count) || 0) },
    phraseChargementDuJour: () => 'x', nexusClient: { rpc: async () => ({ data: null }) },
  };
  const g = Object.assign(base, ctx); g.texteSourcesNonLues = () => Array.from(g.SOURCES_NON_LUES).map(k => g.NOM_SOURCE_NON_LUE[k]).join(' · '); const c = vm.createContext(g);
  // `let` du bloc visibles de l'extérieur : on les relit par des accesseurs.
  vm.runInContext(require('fs').readFileSync(require('path').join(__dirname, 'nexus-montant.js'), 'utf8'), c); // PA-1 : montantHtml vit dans nexus-montant.js
  vm.runInContext(MODULE, c);
  vm.runInContext(bloc + '\nthis.__API = { GROUPES, repartition, renderGroupes, renderBriefMini, ouvrirGroupe, majTuiles, listeBornee, carteAction, ligneSignal, groupePlan, ouvrirMenuDepuisEntete, planUrgent, signalUrgent, groupeSignal, setOuvert: (v) => { GROUPE_OUVERT = v.o; GROUPE_CHOISI = v.c; }, getOuvert: () => ({ o: GROUPE_OUVERT, c: GROUPE_CHOISI }), setImport: (v) => { IMPORT_CADENCE = v; }, setDateStock: (v) => { DATE_STOCK = v; }, setDateCaisse: (v) => { DATE_CAISSE = v; }, setBouclage: (v) => { BOUCLAGE_N = v; } };', c);
  return { api: c.__API, w, g, ctx: c };
}

// ---- Jeu d'essai : un plan ou un signal de chaque sorte --------------------------------------------------------
const P = (id, moteur, ruleId, etat, extra = {}) => Object.assign({ candidate_id: id, moteur, ruleId, etat, decision: 'Décision ' + id, pourquoi: 'Pourquoi ' + id, urgence: 'Aujourd\'hui', nature: 'Traiter', validable: moteur === 'produits', cible: 'X.html' }, extra);
const PLANS = [
  P('CAISSE-CRIT', 'caisse', 'R-CAISSE-ECART', '🔴 CRITIQUE', { auditId: 'a1' }),
  P('CAISSE-VERIF', 'caisse', 'R-CAISSE-ECART', '🟡 À VÉRIFIER', { auditId: 'a2' }),
  P('STOCK-RUPT', 'stock', 'R-STOCK-REEL-RUPTURE', '📦 RUPTURE OBSERVÉE', { stock_date: new Date(Date.now() - 86400000).toISOString() }),
  P('STOCK-RAYON', 'stock', 'R-STOCK-RAYON', '📦 À COMPTER'),
  P('RAPPEL-1', 'rappel', 'RAPPEL-MANUEL', '⚠️ RAPPEL EN RETARD', { rappelId: 'r1' }),
  P('R4', 'produits', 'R4-RENFORT-A', '🔥 À AGIR'),
  P('R3', 'produits', 'R3-HAUSSE', '📈 OPPORTUNITÉ'),
  P('R2', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 300 }),
];
// Dates relatives à l'horloge (jamais figées) : age = nombre de jours avant aujourd'hui, midi UTC pour ne pas changer de jour selon le fuseau.
const jourIlYA = (age) => { const n = new Date(); const d = new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate() - age, 12)); return d.toISOString(); };
const S = (id, niveau, conf, age = 2, impact = 0) => ({ id, niveau, niveau_confiance: conf, sujet: id, domaine: 'Marge', derniere_detection_le: age === null ? null : jourIlYA(age),
  // impact_mesure_eur est volontairement différent du montant de la phrase de justification (cas réel : 20 € contre 64 €) ; la carte doit suivre la phrase.
  impact_mesure_eur: impact ? Math.round(impact / 3) : 0, recurrence_count: impact ? 7 : 0, // GO 7746809779 : montant et occurrences se lisent dans les champs structurés (retouche déclarée)
   historique_transitions: impact ? [{ motif: 'Impact mesuré (' + impact + ' €) sur 7 occurrences — la répétition démontre le risque.' }] : [] });
const SIGNAUX = [S('SA-ANO-A', 'anomalie', 'A'), S('SB-AVERE-B', 'risque_avere', 'B'), S('SC-FAIBLE-A', 'signal_faible', 'A'), S('SD-EXPO-C', 'exposition', 'C'), S('SE-ANO-D', 'anomalie', 'D'), S('SF-AVERE-C', 'risque_avere', 'C')];
const occ = (txt, re) => (txt.match(re) || []).length;
const tout = (w) => Object.keys(w.noeuds).map((k) => w.noeuds[k].innerHTML).join('\n');

function verifier(CK) {
  const res = []; const v = (m, c) => res.push([m, !!c]);
  let X;
  try {
    // 1. répartition : sans perte ni doublon, urgences selon Guardian
    X = charger(CK, { PLANS_ACTION: PLANS, RISQUES_QUALIFIES_SITE: SIGNAUX }); X.api.renderGroupes();
    const html = tout(X.w);
    PLANS.forEach((p, i) => v('plan ' + p.candidate_id + (['R4', 'R3'].includes(p.candidate_id) ? ' n\'est plus dans Cockpit (lot 4a, A3 et A4)' : ' affiché une seule fois'), occ(html, new RegExp('id="plan-' + i + '"', 'g')) === (['R4', 'R3'].includes(p.candidate_id) ? 0 : 1)));
    const sansVolets = html.replace(/<section class="urg-detail"[\s\S]*?<\/section>/g, '');
    SIGNAUX.forEach((s) => v('signal ' + s.id + ' affiché une seule fois (hors volet de détail de l\'urgence)', occ(sansVolets, new RegExp('SIG-' + s.id + ' ', 'g')) + occ(sansVolets, new RegExp('class="urg-ctx">' + s.id + '<', 'g')) === 1));
    const urg = X.w.el('urgencesSection');
    const dansUrg = (re) => re.test(urg.innerHTML);
    v('urgences : écart de caisse critique', dansUrg(/id="plan-0"/));
    v('urgences : rupture Stock Engine', dansUrg(/id="plan-2"/));
    v('urgences : anomalie confiance A et risque avéré confiance B', dansUrg(/SIG-SA-ANO-A /) && dansUrg(/SIG-SB-AVERE-B /));
    v('urgences : rien d\'autre (ni caisse à vérifier, ni comptage, ni rappel en retard, ni R4, ni signal faible, ni confiance C ou D)',
      !dansUrg(/id="plan-1"/) && !dansUrg(/id="plan-3"/) && !dansUrg(/id="plan-4"/) && !dansUrg(/id="plan-5"/) && !dansUrg(/id="plan-6"/) && !dansUrg(/id="plan-7"/) && !dansUrg(/SIG-SC-FAIBLE-A |SIG-SD-EXPO-C |SIG-SE-ANO-D |SIG-SF-AVERE-C /));
    X.api.renderBriefMini();
    v('urgences visibles (non masquées) et comptées', urg.hidden === false && titreUrgencesNb(urg.innerHTML) === 4 && carteCompteur(X.w.el('briefMini').innerHTML, 'urgences') === 4);
    // répartition par groupe
    const rep = X.api.repartition();
    v('Agir = ce qui n\'est PAS une urgence : caisse à vérifier (1) + signal faible A (1) = 2 ; les 4 urgences ne sont comptées que dans leur bloc (lot 4a, A1)', rep.comptes.agir === 2 && rep.urgences.plans.length + rep.urgences.signaux.length === 4);
    v('Organiser = comptage de rayon + rappel (+ services ouverts s\'il y en a)', rep.comptes.organiser === 2);
    v('Développer = la seule R2 de 300 € (R3 et R4 ne sont plus dans Cockpit)', rep.comptes.developper === 1);
    v('Suivre = décisions à réexaminer : 0 ici ; les signaux C et D (3) sont en observation, hors compte (lot 4a, A5)', rep.comptes.suivre === 0);
    const dans = (id, re) => re.test(X.w.el(id).innerHTML);
    v('Agir contient la caisse à vérifier et le signal faible A ; ni les urgences (déjà en tête), ni R4', dans('listeAgir', /id="plan-1"/) && dans('listeAgir', /SIG-SC-FAIBLE-A /) && !dans('listeAgir', /id="plan-0"/) && !dans('listeAgir', /id="plan-5"/));
    v('Agir : l\'écart critique et la rupture ne sont plus comptés dans Agir mais restent dans les urgences', !dans('listeAgir', /id="plan-2"/));
    v('Organiser contient le comptage de rayon et le rappel', dans('listeOrganiser', /id="plan-3"/) && dans('listeOrganiser', /id="plan-4"/));
    v('Développer contient R2 seulement', !dans('listeDevelopper', /id="plan-5"/) && !dans('listeDevelopper', /id="plan-6"/) && dans('listeDevelopper', /id="plan-7"/));
    v('Suivre : les signaux C et D sont dans un espace replié, par domaine, hors compte', /<details class="a-venir obs-signaux"><summary>Signaux en observation \(3\), hors compte<\/summary>/.test(X.w.el('listeSuivre').innerHTML) && /<summary>Marge \(3\)<\/summary>/.test(X.w.el('listeSuivre').innerHTML));
    v('Suivre contient les signaux C et D', dans('listeSuivre', /SIG-SD-EXPO-C /) && dans('listeSuivre', /SIG-SE-ANO-D /) && dans('listeSuivre', /SIG-SF-AVERE-C /));
    // services ouverts, évolution observée, succès comptés
    const X2 = charger(CK, { PLANS_ACTION: PLANS, RISQUES_QUALIFIES_SITE: SIGNAUX, SERVICES_OBSOLETES: [{}], MEILLEUR_SUCCES: { article: 'a' } }); X2.api.setBouclage(2);
    const r2 = X2.api.repartition(); v('services ouverts comptés dans Organiser ; succès et signaux en observation jamais comptés dans Suivre (lot 4a)', r2.comptes.organiser === 3 && r2.comptes.suivre === 0);
    // 2. 5 visibles puis « Voir les N autres »
    const huit = Array.from({ length: 8 }, (_, i) => P('PROD-' + i, 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 200 - i }));
    const X3 = charger(CK, { PLANS_ACTION: huit }); X3.api.renderGroupes();
    const dev = X3.w.el('listeDevelopper').innerHTML;
    v('Développer : huit baisses, CINQ cartes au plus (plafond provisoire, lot 4a), les plus fortes d\'abord, sans bouton « Voir les autres »', occ(dev, /class="plan-card/g) === 5 && !/voir-autres/.test(dev) && X3.api.repartition().comptes.developper === 5 && /id="plan-0"/.test(dev) && !/id="plan-5"/.test(dev));
    const huitStock = Array.from({ length: 8 }, (_, i) => P('RAY-' + i, 'stock', 'R-STOCK-RAYON', '📦 À COMPTER'));
    const X5 = charger(CK, { PLANS_ACTION: huitStock }); X5.api.renderGroupes(); const org = X5.w.el('listeOrganiser').innerHTML;
    v('Organiser : 5 cartes visibles puis « Voir les 3 autres » (la limite d\'affichage reste celle de la page)', occ(org.split('class="groupe-reste"')[0], /class="plan-card/g) === 5 && /data-n="3">Voir les 3 autres</.test(org) && occ(org.split('class="groupe-reste"')[1] || '', /class="plan-card/g) === 3);
    const cinq = Array.from({ length: 5 }, (_, i) => P('PROD-' + i, 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 150 }));
    const X4 = charger(CK, { PLANS_ACTION: cinq }); X4.api.renderGroupes(); v('cinq actions : aucun bouton « Voir les autres »', !/voir-autres/.test(X4.w.el('listeDevelopper').innerHTML));
    // 2 bis (lot 4b-quater). Stock en cours de lecture : le total n'est pas présenté comme final, des places tiennent les urgences attendues, le repère n'est pas écrit.
    const ecrit = []; const memoire = { 'nexus.cockpit.urgences': JSON.stringify({ n: 5 }) };
    const stockage = { getItem: (k) => memoire[k] || null, setItem: (k, x) => { ecrit.push([k, x]); memoire[k] = x; } };
    const XE = charger(CK, { PLANS_ACTION: PLANS, RISQUES_QUALIFIES_SITE: SIGNAUX, STOCK_EN_COURS: true, localStorage: stockage }); XE.api.renderGroupes(); XE.api.renderBriefMini();
    const uE = XE.w.el('urgencesSection').innerHTML, sE = XE.w.el('briefMini').innerHTML;
    v('stock en cours : le titre de la synthèse dit « Provisoire : stock en lecture » (une seule ligne, R4), jamais un total présenté comme final (les cartes-compteurs se disent provisoires)', /Provisoire : stock en lecture/.test(sE) && !/Vos priorités opérationnelles : \d+ \(/.test(sE) && /aria-label="Urgences : \d+ \(provisoire, stock en lecture\)"/.test(sE));
    v('stock en cours : les places des urgences attendues sont tenues (cases « Lecture du stock en cours »), la grille a déjà son nombre de colonnes final', /class="urg-attente"/.test(uE) && occ(uE, /class="urg-attente"/g) === 5 - occ(uE, /<button type="button" class="urg-carte carte-op"/g) && new RegExp('data-n="5"').test(uE) && /stock en cours de lecture/.test(uE));
    v('stock en cours : le repère de hauteur n\'est pas réécrit avec un compte partiel', ecrit.length === 0);
    const XF = charger(CK, { PLANS_ACTION: PLANS, RISQUES_QUALIFIES_SITE: SIGNAUX, STOCK_EN_COURS: false, localStorage: stockage }); XF.api.renderGroupes(); XF.api.renderBriefMini();
    const sF = XF.w.el('briefMini').innerHTML, uF = XF.w.el('urgencesSection').innerHTML;
    v('stock lu : plus de case d\'attente, le titre ne porte plus de chiffre et les trois cartes font le total (8), le repère de hauteur est écrit', !/urg-attente/.test(uF) && /<h2 class="synthese-titre" title="Vos priorités opérationnelles">Vos priorités opérationnelles<\/h2>/.test(sF) && carteCompteur(sF, 'urgences') + carteCompteur(sF, 'agir') + carteCompteur(sF, 'organiser') === 8 && ecrit.length === 1 && JSON.parse(ecrit[0][1]).n === 4);
    // 3. un seul groupe ouvert
    X.api.GROUPES.forEach((g) => { X.api.ouvrirGroupe(g, true); const ouverts = X.api.GROUPES.filter((h) => X.w.el('groupe-' + h).hidden === false); v('un seul groupe ouvert : ' + g, ouverts.length === 1 && ouverts[0] === g && X.w.el('tuile-' + g).getAttribute('aria-expanded') === 'true' && X.api.GROUPES.filter((h) => X.w.el('tuile-' + h).getAttribute('aria-expanded') === 'true').length === 1); v('urgences toujours visibles quand ' + g + ' est ouvert', X.w.el('urgencesSection').hidden === false); });
    // 4. groupe par défaut
    const defaut = (plans, signaux) => { const Y = charger(CK, { PLANS_ACTION: plans, RISQUES_QUALIFIES_SITE: signaux }); Y.api.renderGroupes(); Y.api.majTuiles(Y.api.repartition()); return Y.api.getOuvert().o; };
    v('par défaut : Agir s\'il n\'est pas vide', defaut(PLANS, SIGNAUX) === 'agir');
    v('par défaut : sinon le premier groupe non vide (Organiser)', defaut([PLANS[3]], []) === 'organiser');
    v('par défaut : sinon Développer, puis Suivre', defaut([PLANS[7]], []) === 'developper' && defaut([], [SIGNAUX[3]]) !== 'developper');
    const Z = charger(CK, { PLANS_ACTION: PLANS, RISQUES_QUALIFIES_SITE: SIGNAUX }); Z.api.renderGroupes(); Z.api.majTuiles(Z.api.repartition()); Z.api.ouvrirGroupe('suivre', true); Z.api.majTuiles(Z.api.repartition());
    v('le choix du manager n\'est pas écrasé par un rendu suivant', Z.api.getOuvert().o === 'suivre');
    X.api.majTuiles(X.api.repartition());
    v('tuiles : compte et libellé accessible', carteCompteur(X.w.el('briefMini').innerHTML, 'agir') === 2 && X.w.el('compte-agir').textContent === String(carteCompteur(X.w.el('briefMini').innerHTML, 'agir')) && X.w.el('compte-organiser').textContent === String(carteCompteur(X.w.el('briefMini').innerHTML, 'organiser')) && X.w.el('compte-suivre').textContent !== '' && /Agir : 2 actions/.test(X.w.el('tuile-agir').getAttribute('aria-label')));
    // 5. clic : « Voir les N autres » et tuile
    const clic = X3.w.ecouteurs.click ? X3.w.ecouteurs.click[0] : null;
    v('un écouteur de clic gère les tuiles et « Voir les autres »', typeof clic === 'function');
    if (clic) { const reste = { hidden: true }; const bouton = { previousElementSibling: reste, dataset: { n: '3' }, attrs: {}, setAttribute(k, x) { this.attrs[k] = x; }, textContent: '' };
      clic({ target: { closest: (s) => (s === '.voir-autres' ? bouton : null) } }); v('« Voir les 3 autres » déplie le reste', reste.hidden === false && bouton.textContent === 'Voir moins');
      clic({ target: { closest: (s) => (s === '.voir-autres' ? bouton : null) } }); v('puis le replie', reste.hidden === true && bouton.textContent === 'Voir les 3 autres'); }
    // 6. synthèse
    const Q = charger(CK, { PLANS_ACTION: PLANS, RISQUES_QUALIFIES_SITE: SIGNAUX, PERIODE_AFFICHEE_FIN: '2026-12-10' });
    Q.api.setDateCaisse('2026-12-08'); Q.api.renderBriefMini(); const s1 = Q.w.el('briefMini').innerHTML;
    v('synthèse : « Vos priorités opérationnelles », action prioritaire en carte (action brève de l\'urgence qualifiée, sa phrase dans le détail), justification dépliable de son rang', /Vos priorités opérationnelles/.test(s1) && /<article class="action-carte" aria-label="Action prioritaire">/.test(s1) && /<p class="ap-decision">Recompter la caisse<\/p>/.test(s1) && /<details class="ap-det"><summary>Voir le détail<\/summary><div class="synthese-phrase">Décision CAISSE-CRIT\.<\/div>/.test(s1) && /<details class="synthese-pourquoi"><summary>Pourquoi cette priorité \?<\/summary><p>C'est une urgence qualifiée/.test(s1));
    v('synthèse : le total une fois, urgences + interventions + actions à organiser (4 + 2 + 2 = 8, lot 4b-bis ; Développer et Suivre exclus) sur les trois cartes seulement, aucun compteur répété dans le titre', carteCompteur(s1, 'urgences') === 4 && carteCompteur(s1, 'agir') === 2 && carteCompteur(s1, 'organiser') === 2 && /<h2 class="synthese-titre" title="Vos priorités opérationnelles">Vos priorités opérationnelles<\/h2>/.test(s1) && !/synthese-total|Elles regroupent/.test(s1) && !/Agir <b>|Organiser <b>|Développer <b>|Suivre <b>/.test(s1) && (s1.match(/\b4 urgences/g) || []).length === 0 /* la phrase ne répète plus les chiffres (R3a) */);
    v('le nombre d\'urgences : une seule variable ; écrit sur la carte-compteur et dans le titre « Urgences N » (égaux), jamais dans la phrase', carteCompteur(s1, 'urgences') === 4 && (s1.match(/>4</g) || []).length === 1 && (Q.api.renderGroupes(), titreUrgencesNb(Q.w.el('urgencesSection').innerHTML) === carteCompteur(s1, 'urgences')));
    v('synthèse : la donnée la plus ancienne, avec sa source, dans la ligne d\'actualité et nommée comme globale', /Données : caisse au 08\/12 \(la plus ancienne lue\)\./.test(s1));
    v('synthèse : une source sans date est dite « date non établie » avec son motif, jamais ignorée ni présentée comme inexistante', /Date non établie : [^.]*stock \(date non renseignée\)/.test(s1));
    Q.api.setDateStock('2026-12-05'); Q.api.renderBriefMini(); v('synthèse : la date du stock, une fois connue, devient la plus ancienne', /Données : stock au 05\/12 \(la plus ancienne lue\)\./.test(Q.w.el('briefMini').innerHTML) && !/Date inconnue/.test(Q.w.el('briefMini').innerHTML));
    // RETOUCHE DÉCLARÉE (recette du 15/12, point 1) : la date des ventes n'est plus répétée dans la phrase du retard ; elle dit à partir de quoi le retard est compté (référence de la RPC), ou rien de plus si la RPC ne l'expose pas.
    Q.api.setImport({ etat: 'en_retard', retard_jours: 3, premiere_echeance_manquee: '2026-12-08' }); Q.api.renderBriefMini(); v('synthèse : import Decenium en retard, compté depuis l\'échéance de la RPC', /Import en retard de 3 jours, compté depuis l'échéance du 08\/12\./.test(Q.w.el('briefMini').innerHTML) && !/Ventes au 10\/12/.test(Q.w.el('briefMini').innerHTML));
    Q.api.setImport({ etat: 'en_retard', retard_jours: 3 }); Q.api.renderBriefMini(); v('synthèse : sans référence exposée par la RPC, aucune référence inventée', /Import en retard de 3 jours\./.test(Q.w.el('briefMini').innerHTML) && !/compté depuis/.test(Q.w.el('briefMini').innerHTML));
    Q.api.setImport({ etat: 'a_jour', retard_jours: 0 }); Q.api.renderBriefMini(); v('synthèse : import à jour, rien n\'est dit', !/[Ii]mport en retard/.test(Q.w.el('briefMini').innerHTML));
    Q.api.setImport({ etat: 'en_retard', retard_jours: 1 }); Q.api.renderBriefMini(); v('synthèse : « 1 jour » au singulier', /Import en retard de 1 jour\./.test(Q.w.el('briefMini').innerHTML));
    const R4seul = charger(CK, { PLANS_ACTION: [PLANS[7]], RISQUES_QUALIFIES_SITE: [] }); R4seul.api.renderBriefMini();
    v('une baisse R2 n\'est jamais une urgence', !/des urgences qualifiées/.test(R4seul.w.el('briefMini').innerHTML) && /class="synthese-phrase">Décision R2\./.test(R4seul.w.el('briefMini').innerHTML) && R4seul.api.repartition().urgences.plans.length === 0);
    const N0 = charger(CK, { SOURCES_NON_LUES: new Set(['caisse']) }); N0.api.renderBriefMini(); v('aucune action et une source non lue : elle est nommée, jamais « rien à signaler »', /Caisse non lue : l'état du jour ne peut pas être établi\./.test(N0.w.el('briefMini').innerHTML));
    const V0 = charger(CK, {}); V0.api.renderBriefMini(); v('aucune action : « Aucune priorité à traiter sur les lectures disponibles. »', /Aucune priorité à traiter sur les lectures disponibles\./.test(V0.w.el('briefMini').innerHTML));
    v('une source non lue est nommée sur la tuile de son groupe', (() => { const T = charger(CK, { PLANS_ACTION: PLANS, SOURCES_NON_LUES: new Set(['caisse']) }); T.api.renderGroupes(); T.api.majTuiles(T.api.repartition()); return /Caisse non lue/.test(T.w.el('alerte-agir').textContent) && !/Caisse non lue/.test(T.w.el('alerte-developper').textContent); })());
    v('groupe vide : « Rien à faire ici. »', /Rien à faire ici\./.test(V0.w.el('listeOrganiser').innerHTML || (V0.api.renderGroupes(), V0.w.el('listeOrganiser').innerHTML)));
    // 6 bis. « ☰ Menu » de l'en-tête : ouvre le menu de la barre du bas, repli sur le lien sans barre
    { let clics = 0, bloque = 0; monde.barre = { click() { clics++; } };
      const M = charger(CK); const evt = { preventDefault() { bloque++; } };
      v('« ☰ Menu » : avec la barre du bas, active son bouton Menu et ne suit pas le lien', M.api.ouvrirMenuDepuisEntete(evt) === true && clics === 1 && bloque === 1);
      monde.barre = null; clics = 0; bloque = 0;
      v('« ☰ Menu » : sans barre, le lien vers l\'accueil reste le repli (rien d\'empêché)', M.api.ouvrirMenuDepuisEntete(evt) === false && clics === 0 && bloque === 0);
      const clicEntete = M.w.ecouteurs.click[0]; monde.barre = { click() { clics++; } };
      clicEntete({ preventDefault() { bloque++; }, target: { closest: (sel) => (sel === '.menu-btn' ? {} : null) } });
      v('« ☰ Menu » : le clic sur a.menu-btn ouvre le menu de la barre', clics === 1 && bloque === 1); monde.barre = null; }
    // 7. valeurs identiques : le contenu d'une carte est celui d'avant
    const carte = X.api.carteAction(PLANS[7], 7);
    v('carte : mêmes champs que l\'ancienne liste (décision, pourquoi, bouton, lien)', /Décision R2/.test(carte) && /Pourquoi R2/.test(carte) && /Noter cette décision/.test(carte) && /class="plan-meta">Source : ventes</.test(carte) && /Cette semaine · Traiter/.test(carte) && !/Aujourd'hui/.test(carte));
    // 4a-bis : la période des ventes réellement lues par la carte, jamais celle de la cadence
    const R2P = P('R2P', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 300, periode_reference_debut: '2026-11-10', periode_reference_fin: '2026-11-30' });
    v('carte R2 : « Source : ventes du 10/11 au 30/11 » (l\'échéance n\'est plus répétée : elle est dans la pastille « Cette semaine · Traiter »)', (() => { const c = X.api.carteAction(R2P, 3); return /class="plan-meta">Source : ventes du 10\/11 au 30\/11/.test(c) && !/Échéance : cette semaine/.test(c) && /Cette semaine · Traiter/.test(c); })());
    v('carte d\'un autre moteur : échéance et source inchangées', /class="plan-meta">Source : Caisse</.test(X.api.carteAction(PLANS[1], 1)) && /Aujourd'hui/.test(X.api.carteAction(PLANS[1], 1)));
    // 4a-bis, A6 : forme RÉELLE de import_cadence_etat (migration 20261129160000), les ventes en retard, la période attendue de la cadence différente de celle des cartes
    const REEL = (ventes, stock, global) => ({ evaluable: true, jour: 1, heure: '08:00', fuseau: 'Indian/Reunion', exports: 'ventes_stock', echeance: '2026-12-02', premiere_echeance_manquee: '2026-12-02', retard_jours: 13, etat: global, ventes: { etat: ventes, suivi: true, dernier_import: '2026-12-01', periode_debut: '2026-12-02', periode_fin: '2026-12-13' }, stock: { etat: stock, suivi: true, dernier_import: '2026-12-10' } });
    const bandeau = (imp, plans) => { const A = charger(CK, { PLANS_ACTION: plans || [R2P] }); A.api.setImport(imp); A.api.renderGroupes(); return A.w.el('listeDevelopper').innerHTML; };
    v('A6 (forme réelle de Guardian, mêmes champs) : ventes en retard, le bandeau dit les ventes lues par les cartes (10/11 au 30/11), pas la période attendue de la cadence', /Recommandations issues des ventes du 10\/11 au 30\/11, à vérifier sur la situation actuelle\./.test(bandeau(REEL('en_retard', 'a_jour', 'en_retard'))) && !/02\/12/.test(bandeau(REEL('en_retard', 'a_jour', 'en_retard'))));
    v('A6 : seul le stock en retard (état global en retard, ventes à jour) : aucun bandeau', !/Recommandations issues/.test(bandeau(REEL('a_jour', 'en_retard', 'en_retard'))));
    v('A6 : tout à jour, ou import jamais lu : aucun bandeau', !/Recommandations issues/.test(bandeau(REEL('a_jour', 'a_jour', 'a_jour'))) && !/Recommandations issues/.test(bandeau(null)));
    v('A6 : ventes jamais importées : le bandeau est écrit ; sans bloc `ventes` (aucune forme tolérée) : aucun bandeau', /Recommandations issues des ventes du 10\/11 au 30\/11/.test(bandeau(REEL('jamais', 'a_jour', 'jamais'))) && !/Recommandations issues/.test(bandeau({ etat: 'en_retard', retard_jours: 3 })));
    v('A6 : sans période lisible, le bandeau le dit sans inventer de dates', /ventes dont la période est inconnue/.test(bandeau(REEL('en_retard', 'a_jour', 'en_retard'), [P('R2Q', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 300 })])));
    v('carte caisse : case « Justifié »', /Justifié — ne plus me signaler cet écart/.test(X.api.carteAction(PLANS[1], 1)));
    v('carte rappel : « Marquer comme fait »', /✓ Marquer comme fait/.test(X.api.carteAction(PLANS[4], 4)));
    v('ligne de signal : source et dernière détection', /Source : Marge/.test(X.api.ligneSignal(SIGNAUX[0]).html) && new RegExp('dernière détection le ' + new Date(jourIlYA(2)).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }).replace('/', '\\/')).test(X.api.ligneSignal(SIGNAUX[0]).html));
  } catch (e) { v('exécution du bloc 1b : ' + (e && e.message), false); }
  // ---- Structure de la page : chaque composant dans son groupe ---------------------------------------------
  const corpsHtml = CK.slice(CK.indexOf('<body>'), CK.indexOf('<footer>', CK.indexOf('<body>')));  // jusqu'au pied de page : le script de réserve des urgences (1c) est dans le corps
  const panneau = (g) => { const i = corpsHtml.indexOf('id="groupe-' + g + '"'); if (i < 0) return ''; const j = corpsHtml.indexOf('</section>', i); return corpsHtml.slice(i, j); };
  const ATTENDU = {
    agir: ['listeAgir'],
    organiser: ['servicesOuvertsSection', 'listeOrganiser', 'rappelOuvrirBtn', 'rappelForm', 'rappelTexteInput', 'rappelDateInput', 'rappelAjouterBtn', 'NEXUS-Assignations-v1.html'],
    developper: ['listeDevelopper', 'risqueSection', 'baisseSection', 'topVentesSection'],
    suivre: ['listeSuivre', 'nouvellesWrap', 'nouvellesTitle', 'nouvellesPeriode', 'succesSection', 'bouclageSection', 'nouvellesVide', 'stockSuivre'],
  };
  Object.keys(ATTENDU).forEach((g) => ATTENDU[g].forEach((id) => v('composant « ' + id + ' » dans le groupe ' + g + ', une seule fois', occ(panneau(g), new RegExp(id.replace(/\./g, '\\.'), 'g')) >= 1 && occ(corpsHtml, new RegExp('id="' + id + '"', 'g')) <= 1)));
  const ids = [...corpsHtml.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  v('aucun identifiant en double dans la page', new Set(ids).size === ids.length);
  const ATTENDU_IDS = ['nexus-header', 'cockpitGroupes', 'briefMini', 'urgencesReserve', 'urgencesSection', 'groupesTuiles', 'cockpitLongue', 'titrePilotage', 'titreAgir', 'titreAgirNb', 'titreAgirMot'].concat(['agir', 'organiser', 'developper', 'suivre'].flatMap((g) => ['tuile-' + g, 'compte-' + g, 'aide-' + g, 'alerte-' + g, 'groupe-' + g]), Object.keys(ATTENDU).flatMap((g) => ATTENDU[g].filter((x) => !/\./.test(x))));
  const manquants = ATTENDU_IDS.filter((x) => !ids.includes(x)); v('chaque identifiant attendu existe (manquants : ' + manquants.join(', ') + ')', manquants.length === 0);
  const inattendus = ids.filter((x) => !ATTENDU_IDS.includes(x) && x !== 'toastOr' && !/^geste/.test(x)); v('aucun composant sans groupe (inattendus : ' + inattendus.join(', ') + ')', inattendus.length === 0);
  v('anciens conteneurs retirés : plansAction et risquesQualifiesSection', !/id="plansAction"|id="risquesQualifiesSection"/.test(corpsHtml));
  const iU = corpsHtml.indexOf('id="urgencesSection"'), iT = corpsHtml.indexOf('id="groupesTuiles"'), iA = corpsHtml.indexOf('id="groupe-agir"');
  v('urgences hors accordéon : après le Pilotage opérationnel (les tuiles, ordre mobile de la V3 validée) et avant tout panneau', iT > 0 && iT < iU && iU < iA && !panneau('agir').includes('urgencesSection') && /id="urgencesSection"(?: data-texte-moteur)? role="region" aria-label="Urgences qualifiées" hidden>/.test(corpsHtml));
  const CKsansSurvol = CK.replace(/@media \(hover: hover\) and \(pointer: fine\)\{[\s\S]*?\n  \}\n/, '').replace(/@media \(prefers-reduced-motion: reduce\)\{[\s\S]*?\n  \}\n/, '');
  v('urgences sans animation (la seule transition permise est le survol à la souris, lot 4b-bis)', !/\.urgences[^{]*\{[^}]*(animation|transition:(?!none))/.test(CKsansSurvol) && !/\.urg-carte[^{]*\{[^}]*(animation|transition)/.test(CKsansSurvol) && /#urgencesSection, #urgencesSection \*\{animation:none !important;\}/.test(CK));
  v('formulaire de rappel fermé par défaut, bouton « Ajouter un rappel »', /<button type="button" class="rappel-ouvrir" id="rappelOuvrirBtn" aria-expanded="false" aria-controls="rappelForm">Ajouter un rappel<\/button>/.test(corpsHtml) && /<div class="rappel-form" id="rappelForm" hidden>/.test(corpsHtml));
  v('quatre tuiles : deux par deux, quatre en ligne par requête de conteneur', /\.groupes-tuiles\{display:grid; grid-template-columns:repeat\(2,/.test(CK) && /@container \(min-width:560px\)\{ \.groupes-tuiles\{grid-template-columns:repeat\(4,/.test(CK));
  v('tuiles : boutons de 44 px au moins, focus visible', /\.groupe-tuile\{[^}]*min-height:76px/.test(CK) && /\.groupe-tuile:focus-visible/.test(CK));
  // Menu : le sélecteur vise bien le bouton Menu construit par nexus-desktop.js (aucune copie du menu).
  const DESK = lire('nexus-desktop.js');
  v('« ☰ Menu » : le sélecteur vise le bouton Menu de la barre (nexus-desktop.js), aucune copie de la feuille', /nav\.id = 'nexus-barre-mobile'/.test(DESK) && /menu\.setAttribute\('aria-haspopup', 'dialog'\)/.test(DESK) && /document\.querySelector\('#nexus-barre-mobile button\[aria-haspopup="dialog"\]'\)/.test(CK) && !/nexus-menu-mobile|nexusOuvrirMenuMobile/.test(CK) && /<a href="NEXUS-App-v1\.html" class="menu-btn">/.test(CK));
  // Période : un écart entre libellé et période, et la période sous le libellé sous 480 px.
  v('période de ventes : écart entre le libellé et la période', /#nouvellesTitle\{[^}]*flex-wrap:wrap; gap:2px 10px;\}/.test(CK));
  v('période de ventes : sous 480 px, la période passe sous le libellé', /@media \(max-width:480px\)\{ #nouvellesTitle\{flex-direction:column; align-items:flex-start;/.test(CK));
  v('la ligne d\'état « N priorités identifiées » n\'existe plus', !/priorités? identifiées?, aucune urgente|priorités? urgentes? sur/.test(CK));
  // Le lot 1c (Reveal) est venu après 1b : il pose lui-même Reveal, squelettes et data-racine (test_cockpit_1c_reveal_20261214.js).
  // ---- 1b-bis : fraîcheur des urgences, présentation compacte, cartes à 375 px (Guardian 7706969848) ----
  try {
    const sujets = (html) => [...html.matchAll(/class="urg-ctx">([A-Z0-9-]+)</g)].map((m) => m[1]).concat([...html.matchAll(/SIG-([A-Z0-9-]+) /g)].map((m) => m[1])); // lot 4b-bis : la carte porte le sujet court
    // fraîcheur : J-29 urgence ; J-30, J-31 et sans date : Suivre avec « dernière détection le JJ/MM »
    const F = [S('F29', 'anomalie', 'A', 29), S('F30', 'anomalie', 'A', 30), S('F31', 'anomalie', 'A', 31), S('FSANS', 'risque_avere', 'B', null), S('F31C', 'anomalie', 'C', 31)];
    const XF = charger(CK, { RISQUES_QUALIFIES_SITE: F }); XF.api.renderGroupes();
    const uF = XF.w.el('urgencesSection').innerHTML, sF = XF.w.el('listeSuivre').innerHTML, aF = XF.w.el('listeAgir').innerHTML;
    v('fraîcheur : signal A à J-29 dans les urgences', /SIG-F29 /.test(uF) && !/SIG-F29 /.test(sF) && !/SIG-F29 /.test(aF));
    v('fraîcheur : signal A à J-31 hors urgences et dans Suivre', !/SIG-F31 /.test(uF) && /SIG-F31 /.test(sF) && !/SIG-F31 /.test(aF));
    v('fraîcheur : à J-30 déjà hors urgences (moins de 30 jours)', !/SIG-F30 /.test(uF) && /SIG-F30 /.test(sF));
    v('fraîcheur : sans date de détection, jamais une urgence', !/SIG-FSANS /.test(uF) && /SIG-FSANS /.test(sF));
    const j31 = new Date(jourIlYA(31)).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
    v('fraîcheur : Suivre dit « dernière détection le JJ/MM »', new RegExp('SIG-F31 [\\s\\S]*?dernière détection le ' + j31.replace('/', '\\/')).test(sF));
    v('fraîcheur : une seule urgence comptée', titreUrgencesSansNombre(uF) && (XF.api.renderBriefMini(), carteCompteur(XF.w.el('briefMini').innerHTML, 'urgences')) === 1 && XF.api.repartition().urgences.signaux.length === 1);
    v('fraîcheur : les comptes suivent (lot 4a : Suivre 0, les signaux anciens ou C sont en observation hors compte ; Agir 0, l\'urgence n\'est comptée que dans son bloc)', XF.api.repartition().comptes.suivre === 0 && XF.api.repartition().comptes.agir === 0);
    // synthèse et compte
    XF.api.renderBriefMini(); const sy = XF.w.el('briefMini').innerHTML;
    v('synthèse : 1 urgence qualifiée (le signal périmé n\'est plus compté)', carteCompteur(XF.w.el('briefMini').innerHTML, 'urgences') === 1 && titreUrgencesSansNombre(XF.w.el('urgencesSection').innerHTML) && /class="synthese-phrase">SIG-F29 /.test(sy));
    const XS = charger(CK, { RISQUES_QUALIFIES_SITE: [S('P31', 'anomalie', 'A', 31)] }); XS.api.renderGroupes(); XS.api.renderBriefMini();
    v('synthèse : sans urgence fraîche, aucune urgence annoncée ni affichée', !/des urgences qualifiées/.test(XS.w.el('briefMini').innerHTML) && XS.w.el('urgencesSection').hidden === true);
    // Lot 4b : TOUTES les urgences visibles, une carte entière cliquable par urgence, détail secondaire
    const Q = [S('Q1', 'anomalie', 'A', 5, 10), S('Q2', 'anomalie', 'A', 1, 10), S('Q3', 'risque_avere', 'B', 3, 10), S('Q4', 'anomalie', 'B', 1, 500)];
    const XQ = charger(CK, { RISQUES_QUALIFIES_SITE: Q }); XQ.api.renderGroupes();
    const uQ = XQ.w.el('urgencesSection').innerHTML, grilleQ = uQ.split('<div class="urg-details">')[0], voletsQ = uQ.split('<div class="urg-details">')[1] || '';
    v('quatre urgences : les QUATRE cartes sont visibles, aucun « Voir les autres », aucun repli, aucun carrousel', (grilleQ.match(/<button type="button" class="urg-carte carte-op"/g) || []).length === 4 && !/voir-autres|groupe-reste/.test(uQ) && !/carrousel|scroll-snap|overflow-x/.test(CK) && /<div class="urg-grille" data-n="4">/.test(uQ) && titreUrgencesSansNombre(uQ) && (XQ.api.renderBriefMini(), carteCompteur(XQ.w.el('briefMini').innerHTML, 'urgences')) === 4);
    v('urgences triées par dernière détection puis impact : Q4 (J-1, 500 €), Q2 (J-1), Q3 (J-3), Q1 (J-5)', sujets(grilleQ).join(',') === 'Q4,Q2,Q3,Q1');
    const X9 = charger(CK, { RISQUES_QUALIFIES_SITE: Q.concat([S('Q5', 'anomalie', 'A', 7), S('Q6', 'anomalie', 'A', 8)]) }); X9.api.renderGroupes();
    v('six urgences : six cartes visibles (plus de plafond de trois)', (X9.w.el('urgencesSection').innerHTML.match(/<button type="button" class="urg-carte carte-op"/g) || []).length === 6);
    v('carte entière cliquable : un seul bouton, qualification écrite (« Anomalie », « Risque avéré »), domaine en texte, intitulé, montant mesuré, occurrences, intervention', /<button type="button" class="urg-carte carte-op" id="sig-0"(?: data-source-id="[^"]*")?(?: data-secteur="\w+")? aria-expanded="false" aria-controls="urg-det-0">/.test(grilleQ) && /class="urg-qualif-texte" data-niveau="anomalie">Anomalie</.test(grilleQ) && /data-niveau="risque_avere">Risque avéré</.test(grilleQ) && /class="urg-domaine">Marge</.test(grilleQ) && /class="urg-montant"><span class="mnt"[^>]*aria-label="167,00 €"/.test(grilleQ) && /class="urg-occ">7 occurrences</.test(grilleQ));
    // RETOUCHE DÉCLARÉE (GO du gérant 7746809779, ce point seul) : la carte exigeait la lecture du motif (500) ; elle exige désormais le CHAMP STRUCTURÉ impact_mesure_eur (167). Le volet garde la phrase du moteur, inchangée (500).
    v('le montant de la carte est le champ structuré impact_mesure_eur (167), jamais le nombre de la phrase du volet (500)', /class="urg-montant"><span class="mnt"[^>]*aria-label="167,00 €"/.test(grilleQ) && !/aria-label="500,00 €"/.test(grilleQ) && /Impact mesuré \(500,00 €\) sur 7 occurrences/.test(voletsQ) && Q[3].impact_mesure_eur === 167);
    v('volet de détail secondaire : replié, un par urgence, avec la justification ; les gestes de 3c y sont (jamais dans la carte, jamais un bouton dans un bouton)', (voletsQ.match(/<section class="urg-detail"[^>]*hidden>/g) || []).length === 4 && !/signal-geste|<button[^>]*signal-geste/.test(grilleQ));
    const XI = charger(CK, { RISQUES_QUALIFIES_SITE: [S('IA', 'anomalie', 'A', 2, 0), Object.assign(S('IB', 'anomalie', 'A', 2, 0), { impact_mesure_eur: 20, historique_transitions: [{ motif: 'Impact mesuré de 12 € — suffisamment matériel.' }] })] }); XI.api.renderGroupes();
    const uI = XI.w.el('urgencesSection').innerHTML.split('<div class="urg-details">')[0];
    // RETOUCHE DÉCLARÉE (GO 7746809779) : la carte affiche le champ structuré (20), jamais le « 12 € » de la phrase ; un signal sans champ (IA, 0) n'affiche aucun montant.
    v('montant : le champ impact_mesure_eur (20) est affiché ; le « 12 € » de la phrase n\'est pas lu ; sans champ, aucun montant sur la carte', /class="urg-montant"><span class="mnt"[^>]*aria-label="20,00 €"/.test(uI) && !/aria-label="12,00 €"/.test(uI) && (uI.match(/class="urg-montant"/g) || []).length === 1);
    const uP0 = (() => { const Y = charger(CK, { PLANS_ACTION: [P('CAISSE-CRIT', 'caisse', 'R-CAISSE-ECART', '🔴 CRITIQUE', { auditId: 'a1' })] }); Y.api.renderGroupes(); return Y.w.el('urgencesSection').innerHTML; })();
    v('un plan urgent : icône NEXUS de la caisse (mod-verify), domaine écrit, qualification du composant, identifiant de plan conservé, corps dans le volet', /id="plan-0"/.test(uP0) && /class="urg-domaine">Caisse</.test(uP0) && /<span class="badge">b<\/span>/.test(uP0) && /class="urg-detail"/.test(uP0) && /Pourquoi CAISSE-CRIT/.test(uP0));
    XQ.api.renderBriefMini();
    v('synthèse : 4 urgences, la première action est la plus récente (Q4)', carteCompteur(XQ.w.el('briefMini').innerHTML, 'urgences') === 4 && titreUrgencesSansNombre(XQ.w.el('urgencesSection').innerHTML) && /class="synthese-phrase">SIG-Q4 /.test(XQ.w.el('briefMini').innerHTML));
    v('clic sur une carte : ouvre son volet (aria-expanded, hidden) et referme les autres, un seul volet à la fois', /const urg = e\.target\.closest && e\.target\.closest\('\.urg-carte'\);\s*if \(urg\) \{ ouvrirUrgence\(urg\); return; \}/.test(CK) && /function ouvrirUrgence\(carte\) \{[\s\S]*?c\.setAttribute\('aria-expanded', 'false'\)[\s\S]*?d\.hidden = true;[\s\S]*?carte\.setAttribute\('aria-expanded', 'true'\)[\s\S]*?d\.hidden = false;/.test(CK));
    // cartes à 375 px : le badge sur sa propre ligne, le texte pleine largeur, le bureau inchangé
    v('cartes d\'action : badge au-dessus du texte, sur sa propre ligne', /\.plan-head\{display:grid; grid-template-columns:minmax\(0,1fr\) auto; grid-template-areas:"badge badge" "texte chevron";/.test(CK) && /\.plan-head > :first-child\{grid-area:badge; justify-self:start;\}/.test(CK));
    v('cartes d\'action : le texte prend toute la largeur (aucune largeur maximale ni colonne étroite)', /\.plan-head > \.plan-action-teaser\{grid-area:texte;\}/.test(CK) && !/\.plan-head > \.plan-action-teaser\{[^}]*(max-width|width:\d)/.test(CK));
    v('cartes d\'action : chevron à droite du texte ; sur le bureau aussi la pastille est au-dessus du titre (recette du 15/12 : plus de ligne unique avec colonne de pastille)', /\.plan-head > \.plan-chevron\{grid-area:chevron;/.test(CK) && /body\.nexus-desktop \.plan-head\{display:grid; align-items:start;\}/.test(CK));
    v('toutes les cartes des quatre groupes passent par .plan-head (pire produit, baisse, conseiller, stock compris)', (CK.match(/class="plan-head"/g) || []).length === 4 && /class="plan-head"/.test(lire('nexus-cockpit-stock-v3.js')));
    v('bouton « Voir les autres » : libellé propre à chaque liste', /plus\.dataset\.libelle \|\| `Voir les \$\{plus\.dataset\.n\} autres`/.test(CK) && /e\.target\.closest && e\.target\.closest\('\.urg-carte'\)/.test(CK));
    v('4b : aucune couleur ni durée en dur dans les ajouts, rouge réservé à la qualification écrite (jamais le fond ou la bordure de la carte), aucune animation', (() => { const css = (CK.match(/\/\* Lot 4b \(référentiel v1\.2\) : plus de grand conteneur rouge[\s\S]*?\.urg-detail-titre\{[^}]*\}/) || [''])[0]; return css.length > 500 && !/#[0-9a-fA-F]{3,6}\b|rgba?\(\s*\d/.test(css) && !/\d+m?s\b/.test(css.replace(/\d+px/g, '')) && !/\.urg-carte\{[^}]*(--t-red|--red)/.test(css) && /\.urg-qualif-texte\[data-niveau="risque_avere"\]\{[^}]*--t-red/.test(css) && !/\.urg-carte[^{]*\{[^}]*(animation|transition)/.test(css); })());
  } catch (e) { v('1b-bis : épreuves exécutables (' + String(e.message).slice(0, 120) + ')', false); }
  v('lecture seule de l\'import Decenium : la seule RPC de la page est import_cadence_etat', [...CK.matchAll(/\.rpc\('([^']+)'/g)].every((m) => m[1] === 'import_cadence_etat') && /async function lireImportCadence/.test(CK));
  return res;
}

console.log('Cockpit 1b : synthèse, urgences, quatre groupes');
// Lot 2a : la règle de classement vit dans nexus-conseiller-classement.js ; la page et le module voyagent ensemble pour que les mutants atteignent l'un et l'autre.
const MARQUE = '\n/*@@MODULE@@*/\n';
const CK = lire('NEXUS-Cockpit-v2.html') + MARQUE + lire('nexus-conseiller-classement.js');
const ref = verifier(CK);
ref.forEach(([m, c]) => ok(c, m));

// ---- Mutants : chacun doit faire échouer au moins une épreuve ------------------------------------------
const rep = (a, b) => (s) => { if (!s.includes(a)) throw new Error('motif absent : ' + a); return s.replace(a, b); };
const MUT = [
  ['une caisse à vérifier devient urgente', rep("ruleId: 'R-CAISSE-ECART', quand: 'urgent', palier", "ruleId: 'R-CAISSE-ECART', palier")],
  ['R2 devient urgente', rep("const planUrgent = p => NexusClassement.classerPlan(p, jourDuClassement()).palier === 'P1';", "const planUrgent = p => NexusClassement.classerPlan(p, jourDuClassement()).palier === 'P1' || /^R2-/.test(String(p.ruleId));")],
  ['un signal de confiance C devient urgent', rep("const confianceAB = s => /^[AB]$/i.test(", "const confianceAB = s => /^[ABC]$/i.test(")],
  ['un signal faible devient urgent', rep("(s.niveau === 'anomalie' || s.niveau === 'risque_avere')", "(s.niveau === 'anomalie' || s.niveau === 'risque_avere' || s.niveau === 'signal_faible')")],
  ['deux groupes ouverts à la fois', rep("if (panneau) panneau.hidden = g !== nom;", "if (panneau && g === nom) panneau.hidden = false;")],
  ['plus de limite à cinq lignes', rep('const visibles = lignes.slice(0, MAX_VISIBLES).join(\'\');', 'const visibles = lignes.join(\'\');')],
  ['le reste est perdu', rep("const reste = lignes.slice(MAX_VISIBLES);\n      if (!reste.length) return visibles;", "const reste = [];\n      if (!reste.length) return visibles;")],
  ['les rappels passent dans Agir', rep("quand: 'retard',   palier: 'P3', groupe: 'organiser'", "quand: 'retard',   palier: 'P3', groupe: 'agir'")],
  ['les cartes Produits passent dans Suivre', (s) => s.replace(/groupe: 'developper'/g, "groupe: 'suivre'")],
  ['les signaux A et B passent dans Suivre', rep("agir:     { palier: 'P2', groupe: 'agir'", "agir:     { palier: 'P2', groupe: 'suivre'")],
  ['la fraîcheur est ignorée (un signal ancien reste une urgence)', rep("signalGraveAB(s) && signalFrais(s, aujourdhui) ?", "signalGraveAB(s) ?")],
  ['la fraîcheur passe à 31 jours', rep('const FRAICHEUR_JOURS = 30;', 'const FRAICHEUR_JOURS = 32;')],
  ['la fraîcheur tombe à 28 jours', rep('const FRAICHEUR_JOURS = 30;', 'const FRAICHEUR_JOURS = 28;')],
  ['un signal sans date reste une urgence', rep('return a !== null && a < FRAICHEUR_JOURS;', 'return a === null || a < FRAICHEUR_JOURS;')],
  ['un signal périmé reste dans Agir', rep(": (confianceAB(s) && !signalGraveAB(s)) ? REGLES_SIGNAL.agir", ": confianceAB(s) ? REGLES_SIGNAL.agir")],
  ['un plafond de trois urgences revient', rep("items.map(x => x.carte).join('')", "items.slice(0, 3).map(x => x.carte).join('')")],
  ['la carte perd sa qualification écrite', rep('<span class="urg-qualif">${qualif}</span>', '')],
  ['la carte d\'urgence devient rouge', rep('color:var(--t-text); background:var(--t-panel); border:1px solid var(--t-line); border-radius:12px;}\n  .urg-carte[aria', 'color:var(--t-text); background:var(--t-panel); border:1px solid var(--t-red); border-radius:12px;}\n  .urg-carte[aria')],
  ['le volet de détail est ouvert d\'office', rep('aria-label="Détail de l\'urgence" hidden>', 'aria-label="Détail de l\'urgence">')],
  ['plusieurs volets restent ouverts', rep("c.setAttribute('aria-expanded', 'false'); const d =", "c.setAttribute('data-x', 'false'); const d =")],
  ['la carte perd son domaine écrit', rep('<span class="urg-domaine">${domaine}</span>', '')],
  ['la carte perd son montant', rep('${montant ? `<span class="urg-montant">${montantHtml(valeur, { decimales: 2 })}</span>${libMontant ? `<span class="urg-montant-lib">${libMontant}${aideMontant}</span>` : \'\'}` : \'\'}', '')],
  ['badge de carte de nouveau sur la ligne du texte', rep('grid-template-areas:"badge badge" "texte chevron";', 'grid-template-areas:"badge texte chevron";')],
  ['texte de carte qui ne prend pas toute la largeur', rep('.plan-head > .plan-action-teaser{grid-area:texte;}', '.plan-head > .plan-action-teaser{grid-area:texte; max-width:50%;}')],
  ['carte du bureau empilée aussi', rep('body.nexus-desktop .plan-head{display:grid; align-items:start;}', '')],
  ['le bouton « Voir les autres » oublie son libellé', rep("(plus.dataset.libelle || `Voir les ${plus.dataset.n} autres`)", '`Voir les ${plus.dataset.n} autres`')],
  ['Agir n\'est plus le groupe par défaut', rep("GROUPES.find(g => comptes[g] > 0) || 'agir'", "[...GROUPES].reverse().find(g => comptes[g] > 0) || 'agir'")],
  ['le formulaire de rappel s\'ouvre tout seul', rep('<div class="rappel-form" id="rappelForm" hidden>', '<div class="rappel-form" id="rappelForm">')],
  ['les urgences passent dans l\'accordéon', (s) => s.replace('<div class="urgences" id="urgencesSection" role="region" aria-label="Urgences qualifiées" hidden></div>\n', '').replace('<div id="listeAgir" data-texte-moteur></div>', '<div class="urgences" id="urgencesSection" role="region" aria-label="Urgences qualifiées" hidden></div><div id="listeAgir"></div>')],
  ['une urgence apparaît aussi dans son groupe (doublon)', rep(".filter(({ p }) => !planUrgent(p))", "")],
  ['la date inconnue est ignorée', rep("if (sansDate.length) meta.push(`Date non établie : ${sansDate.join(', ')}.`);", "")],
  ['A6 : le bandeau lit la période de la cadence au lieu de celle des cartes', rep("const periodes = (plans || []).map(x => x.p).filter(p => p.periode_reference_debut && p.periode_reference_fin);", "const periodes = [{ periode_reference_debut: IMPORT_CADENCE.ventes && IMPORT_CADENCE.ventes.periode_debut, periode_reference_fin: IMPORT_CADENCE.ventes && IMPORT_CADENCE.ventes.periode_fin }].filter(p => p.periode_reference_debut);")],
  ['A6 : l\'état global remplace celui des ventes', rep("return !!v && ['en_retard', 'jamais'].includes(v.etat);", "return String(IMPORT_CADENCE.etat) === 'en_retard';")],
  ['A6 : le bandeau disparaît', rep("if (g === 'developper') corps = noteVentesAnciennes(r.groupes.developper.plans) + corps;", "")],
  ['la carte R2 redit « Aujourd\'hui »', rep("return { urgence: 'Cette semaine', meta: 'cette semaine',", "return { urgence: p.urgence, meta: 'aujourd\'hui',")],
  ['la source de la carte oublie la période', rep("source: p.periode_reference_debut && p.periode_reference_fin ?", "source: false ?")],
  ['l\'import en retard n\'est plus dit', rep("if (etatImport === 'en_retard' &&", "if (false &&")],
  ['les services ouverts ne sont plus comptés', rep("((typeof SERVICES_OBSOLETES !== 'undefined' && SERVICES_OBSOLETES.length) ? 1 : 0)", '0')],
  ['la source non lue n\'est plus nommée sur la tuile', rep("a.textContent = (SOURCES_PAR_GROUPE[g] || []).filter(k => SOURCES_NON_LUES.has(k))", "a.textContent = (SOURCES_PAR_GROUPE[g] || []).filter(k => false)")],
  ['un composant perd son groupe (stock hors Suivre)', rep('<div class="groupe-secondaire" id="stockSuivre" data-texte-moteur></div>', '')],
  ['« ☰ Menu » suit de nouveau le lien', rep('e.preventDefault();\n      barre.click();', 'barre.click();')],
  ['« ☰ Menu » copie la feuille au lieu de réutiliser la barre', rep("'#nexus-barre-mobile button[aria-haspopup=\"dialog\"]'", "'#nexus-menu-mobile'")],
  ['« ☰ Menu » ne branche plus rien', rep("if (lienMenu) { ouvrirMenuDepuisEntete(e); return; }", "if (lienMenu) { return; }")],
  ['période collée au libellé', rep('#nouvellesTitle{justify-content:flex-start; flex-wrap:wrap; gap:2px 10px;}', '#nouvellesTitle{justify-content:flex-start;}')],
  ['période non repliée sous 480 px', rep('@media (max-width:480px){ #nouvellesTitle{flex-direction:column;', '@media (max-width:480px){ #nouvellesTitleX{flex-direction:column;')],
  ['compteur réécrit dans la phrase de synthèse', rep("return { n: nbUrgent + agir + organiser, texte: 'Vos priorités opérationnelles' };", "return { n: nbUrgent + agir + organiser, texte: 'Vos priorités opérationnelles : ' + (nbUrgent + agir + organiser) + ' (' + nbUrgent + ' urgences)' };")],
  ['le titre « Urgences N » calcule son nombre à part de la carte-compteur', rep('Urgences <span class="urgences-nb">${nUrg}</span>${STOCK', 'Urgences <span class="urgences-nb">${nUrg + 1}</span>${STOCK')],
  ['la tuile Agir calcule son nombre autrement que la carte Interventions', rep("if (c) c.textContent = String(r.comptes[g]);", "if (c) c.textContent = String(r.comptes[g] + (g === 'agir' ? 1 : 0));")],
  ['la tuile Organiser calcule son nombre autrement que la carte À organiser', rep("if (c) c.textContent = String(r.comptes[g]);", "if (c) c.textContent = String(r.comptes[g] - (g === 'organiser' ? 1 : 0));")],
  ['la carte Interventions ne lit plus la même répartition', rep("${carte('agir', agir, 'Interventions')}", "${carte('agir', agir + 1, 'Interventions')}")],
  ['montant lu dans le motif (phrase du moteur)', rep("valeur = montantStructure(s.impact_mesure_eur);", "valeur = Number(((s.historique_transitions || [{}])[0].motif || '').replace(/[^0-9]/g, '').slice(0, 2)) || null;")],
  ['animation sur les cartes d\'urgence', rep('.urg-carte:focus-visible{outline:2px solid var(--t-cyan); outline-offset:2px;}', '.urg-carte:focus-visible{outline:2px solid var(--t-cyan); outline-offset:2px;} .urg-carte{transition:0.15s;}')],
];
MUT.forEach(([nom, f]) => { const s2 = f(CK); ok(s2 !== CK && (() => { try { return verifier(s2).some(([, c]) => !c); } catch (e) { return true; } })(), 'mutant « ' + nom + ' » : détecté'); });
console.log('\n' + n + ' épreuves');
