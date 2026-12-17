'use strict';
// Cockpit, correctif FDJ (décision du gérant via Guardian, commentaire 7752117029, request-56). Présentation seule : moteur non touché, aucun calcul, seuil, qualification ni priorité.
// Règle : sur une carte de signal FDJ, « Solde négatif après compensation » seulement si preuve.soldeApresCompensationEur est un NOMBRE (0 compris : un solde nul est
// une valeur disponible) ; null ou absent : « Manques FDJ cumulés » (409#7789787776 ; la caisse garde « Manques cumulés ») et la mention « Solde officiel indisponible ». Le montant reste le champ structuré impact_mesure_eur.
// La carte est rendue par la fonction carteUrgence de la page, telle qu'écrite, exécutée sur un faux document (même extrait que test_cockpit_1b_groupes_20261214.js).
// NEXUS_ARBRE=<dossier> rejoue l'épreuve sur un autre arbre (arbre construit, mutant sur disque). Données fictives uniquement.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ARBRE = process.env.NEXUS_ARBRE || __dirname;
const lire = (f, d) => fs.readFileSync(path.join(d || ARBRE, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

function charger(CK) {
  const a = CK.indexOf("    const GROUPES = ['agir'"), b = CK.indexOf('    function renderSucces() {');
  if (a < 0 || b < 0) throw new Error('bloc des cartes introuvable');
  const g = {
    console, Number, String, Set, Date, Array, Object, Math, RegExp, isFinite,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    NexusBadgeEtat: { classeCarte: () => '', rendu: () => '' }, MOTEUR_LABEL: {}, NexusEtatsConseiller: require('./nexus-etats-conseiller.js'),
    NexusRisques: { domaineLabelSignal: (s) => s.domaine, sujetSignal: () => 'sujet fictif', genererPhraseContexte: () => 'contexte fictif', occurrencesAffichables: (s) => (s.domaine === 'fdj' ? Number((s.preuve || {}).nbOccurrencesFdj) || 0 : Number(s.recurrence_count) || 0) },
    NexusDefinitions: require(path.join(ARBRE, 'nexus-definitions.js')), // R5-1 : la carte porte désormais ses pictogrammes de bulle ; le texte lu (libellé, mention) doit rester celui d'avant
    NexusCycle: { etatSignal: () => null, etatDecision: () => null }, SOURCES_NON_LUES: new Set(), RISQUES_QUALIFIES_SITE: [], PLANS_ACTION: [],
  };
  const c = vm.createContext(g);
  vm.runInContext(require('fs').readFileSync(require('path').join(__dirname, 'nexus-montant.js'), 'utf8'), c); // PA-1 : montantHtml vit dans nexus-montant.js
  vm.runInContext(CK.slice(a, b) + '\nthis.__API = { carteUrgence, soldeFdjDisponible: typeof soldeFdjDisponible === "function" ? soldeFdjDisponible : null };', c);
  return c.__API;
}
const texte = (html, cls) => { const m = new RegExp('<span class="' + cls + '">([^<]*)(?:<span class="aide-pastille"[^>]*></span>)?</span>').exec(html); return m ? m[1] : null; }; // R5-1 : le pictogramme de bulle ne porte aucun texte
const montantLu = (html) => { const m = /<span class="urg-montant"><span class="mnt[^"]*" data-etat="valeur"[^>]*aria-label="([^"]*)"/.exec(html); return m ? espaces(m[1]) : null; };
// Espaces normalisées (la page pose des espaces insécables) : seuls les chiffres et les centimes sont comparés.
const espaces = (t) => t.replace(/[\s\u00a0\u202f]+/g, ' ');
const euros = (v) => espaces(v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €');
const signal = (domaine, impact, preuve) => Object.assign({ id: 'signal-fictif', domaine, niveau: 'anomalie', impact_mesure_eur: impact, recurrence_count: 2, action_recommandee: '', historique_transitions: [] }, preuve === undefined ? {} : { preuve });

// Montants FICTIFS, centimes non ronds. Le montant affiché est TOUJOURS impact_mesure_eur ; là où le solde diffère volontairement de l'impact (cas 1 et témoin du cas 2),
// c'est pour prouver qu'aucun montant n'est recalculé depuis le solde (le moteur, lui, pose impact = −solde).
const CAS = [
  { nom: 'cas 1, solde négatif', s: signal('fdj', 123.45, { soldeApresCompensationEur: -98.76 }), lib: 'Solde négatif après compensation', mention: null, montant: euros(123.45) },
  { nom: 'cas 2, solde nul (valeur du moteur : impact 0, donc aucun chiffre)', s: signal('fdj', 0, { soldeApresCompensationEur: 0 }), lib: null, mention: null, montant: null, dispo: true },
  { nom: 'cas 2, solde nul, témoin d\'affichage (impact non nul forcé pour rendre le libellé visible)', s: signal('fdj', 12.34, { soldeApresCompensationEur: 0 }), lib: 'Solde négatif après compensation', mention: null, montant: euros(12.34), dispo: true },
  { nom: 'cas 3, solde null', s: signal('fdj', 1234.56, { soldeApresCompensationEur: null }), lib: 'Manques FDJ cumulés', mention: 'Solde officiel indisponible', montant: euros(1234.56), dispo: false },
  { nom: 'cas 3, solde absent de la preuve', s: signal('fdj', 48.07, {}), lib: 'Manques FDJ cumulés', mention: 'Solde officiel indisponible', montant: euros(48.07), dispo: false },
  { nom: 'cas 3, preuve absente', s: signal('fdj', 35.07), lib: 'Manques FDJ cumulés', mention: 'Solde officiel indisponible', montant: euros(35.07), dispo: false },
  { nom: 'solde transmis en texte (pas un nombre)', s: signal('fdj', 20.01, { soldeApresCompensationEur: '-20.01' }), lib: 'Manques FDJ cumulés', mention: 'Solde officiel indisponible', montant: euros(20.01), dispo: false },
  { nom: 'caisse inchangée', s: signal('caisse', 61.09, {}), lib: 'Manques cumulés', mention: null, montant: euros(61.09) },
  { nom: 'marge inchangée', s: signal('marge', 7.08, {}), lib: 'Perte de marge estimée', mention: null, montant: euros(7.08) },
];

function eprouver(CK, dire) {
  const api = charger(CK), fautes = [];
  const verif = (c, m) => { if (dire) ok(c, m); else if (!c) fautes.push(m); };
  verif(typeof api.soldeFdjDisponible === 'function', 'la page définit soldeFdjDisponible');
  for (const k of CAS) {
    const h = api.carteUrgence({ s: k.s }, 0).carte;
    verif(texte(h, 'urg-montant-lib') === k.lib, k.nom + ' : libellé « ' + (k.lib || 'aucun') + ' »');
    verif(texte(h, 'urg-montant-mention') === k.mention, k.nom + ' : mention « ' + (k.mention || 'aucune') + ' »');
    verif(/data-aide="manques_cumules"/.test(h) === (k.s.domaine === 'caisse' && !!k.lib), k.nom + ' : bulle « Manques cumulés » seulement sur une carte de caisse, jamais sur la FDJ (409#7781651531, 5)');
    verif(montantLu(h) === k.montant, k.nom + ' : montant ' + (k.montant || 'aucun') + ' lu dans impact_mesure_eur, centimes exacts');
    if (k.dispo !== undefined && api.soldeFdjDisponible) verif(api.soldeFdjDisponible(k.s) === k.dispo, k.nom + ' : solde ' + (k.dispo ? 'disponible' : 'indisponible'));
  }
  return fautes;
}

const CK = lire('NEXUS-Cockpit-v2.html');
eprouver(CK, true);
// Le moteur reste la définition : solde null ou non fini → preuve null et impact de la base caisse ; solde nombre → preuve Number(solde) (nexus-risques-moteur.js l. 365-377).
const MOT = lire('nexus-risques-moteur.js');
ok(/soldeApresCompensationEur == null \|\| !isFinite\(Number\(soldeApresCompensationEur\)\)\) \{\s*return \{ \.\.\.base, preuve: \{ \.\.\.base\.preuve, soldeApresCompensationEur: null \} \};/.test(MOT) && /soldeApresCompensationEur: Number\(soldeApresCompensationEur\)/.test(MOT), 'moteur : solde indisponible = null avec l\'impact de la caisse ; solde disponible = nombre (définition lue, non modifiée)');
ok(!/#[0-9a-fA-F]{3,8}\b/.test((CK.match(/\.urg-montant-mention\{[^}]*\}/) || ['#000'])[0]), 'la mention n\'utilise que des jetons de couleur (aucun #hex)');

const MUT = [
  ['confond nul et absent (un solde à 0 traité comme indisponible)', (c) => c.replace("typeof s.preuve.soldeApresCompensationEur === 'number' && isFinite(s.preuve.soldeApresCompensationEur)", '!!s.preuve.soldeApresCompensationEur')],
  ['confond « nombre » et « non nul » (un texte passe pour un solde)', (c) => c.replace("typeof s.preuve.soldeApresCompensationEur === 'number' && isFinite(s.preuve.soldeApresCompensationEur)", 's.preuve.soldeApresCompensationEur != null')],
  ['le libellé FDJ ne bascule plus', (c) => c.replace("libMontant = 'Manques FDJ cumulés'; mentionMontant", 'mentionMontant')],
  ['ancien libellé « Manques cumulés » sur la FDJ', (c) => c.replace("libMontant = 'Manques FDJ cumulés'; mentionMontant", "libMontant = 'Manques cumulés'; mentionMontant")],
  ['nouveau libellé « Manques FDJ cumulés » sur la caisse', (c) => c.replace("caisse: 'Manques cumulés'", "caisse: 'Manques FDJ cumulés'")],
  ['la mention n\'est plus rendue', (c) => c.replace('${montant && mentionMontant ? `<span class="urg-montant-mention">${mentionMontant}</span>` : \'\'}', '')],
  ['la bulle « Manques cumulés » apparaît aussi sur la FDJ', (c) => c.replace("aideMontant = s.domaine === 'caisse' ? aidePastille('manques_cumules') : '';", "aideMontant = aidePastille('manques_cumules');")],
  ['la bascule touche tous les domaines', (c) => c.replace("if (s.domaine === 'fdj' && !soldeFdjDisponible(s))", 'if (!soldeFdjDisponible(s))')],
  ['montant recalculé depuis le solde', (c) => c.replace("valeur = montantStructure(s.impact_mesure_eur);", "valeur = montantStructure(s.preuve && typeof s.preuve.soldeApresCompensationEur === 'number' ? -s.preuve.soldeApresCompensationEur : s.impact_mesure_eur);")],
];
for (const [nom, f] of MUT) {
  const c2 = f(CK);
  ok(c2 !== CK, 'mutant appliqué : ' + nom);
  const fautes = eprouver(c2, false);
  ok(fautes.length > 0, 'mutant détecté : ' + nom + ' (' + fautes.length + ' épreuve(s) en échec, dont « ' + fautes[0] + ' »)');
}
console.log('\n' + n + ' épreuves');
