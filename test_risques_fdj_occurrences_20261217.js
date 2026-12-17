'use strict';
// Lot RISQUES-FDJ-OCCURRENCES. Règle du gérant (409#7781718962), arbitrages de Guardian (409#7781902572, variante B).
// Une occurrence FDJ = un contrôle `fdj_cash_controls.statut = 'a_regulariser'`, quel que soit le montant et le sens de l'écart.
// La caisse garde `anomalie + critique`. La fermeture d'un quart FDJ et la série de conformité ne changent pas.
// Règle 12.10 : chaque règle a son épreuve ET au moins un mutant (copie en mémoire, jamais écrite) que l'une des gardes doit refuser.
//   comptage : un contrôle à régulariser compte 1, deux comptent 2 (« Signal faible »), cinq avec solde négatif (« Risque avéré »),
//              conforme, valide_avec_ecart et chaque autre statut comptent 0, le montant et le sens n'interviennent pas, les quatre clés d'origine restent ;
//   caisse   : `qualifierEcartCaisse` inchangée (anomalie 1 + critique 1 = 2 occurrences) ;
//   affichage: jamais « 1 occurrence » inventé pour la FDJ quand le vrai compte vaut zéro ;
//   fermeture: le parcours de fermeture d'un quart FDJ reste celui d'avant (« Signal faible » sans impact reste conforme) ;
//   effet    : un quart à deux occurrences est « Signal faible » et le Brief le retient (filtre niveau !== 'anomalie') ;
//   fait     : fait garant `occurrence_fdj` pour la future précision FDJ de la bulle (fiche #633 section 4), précision toujours nulle ici.
// Aucune base, aucune donnée réelle : valeurs fictives.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ARBRE = process.env.NEXUS_ARBRE || __dirname;
const lire = (f) => fs.readFileSync(path.join(ARBRE, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const MOT = lire('nexus-risques-moteur.js'), DON = lire('nexus-risques-donnees.js'), CK = lire('NEXUS-Cockpit-v2.html'), BRIEF = lire('NEXUS-Brief-v1.html'), DEF = lire('nexus-definitions.js');

function monde(mot, don) {
  const ctx = vm.createContext({ console: { error() {}, log() {}, warn() {} } });
  ctx.nexusAujourdhuiStation = async () => '2026-12-16';
  ctx.nexusDecalerJour = (j, k) => { const d = new Date(j + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
  vm.runInContext(mot, ctx); vm.runInContext(don, ctx);
  return ctx;
}
function faux(tables, ecrits) {
  return {
    from(t) {
      const q = { select() { return q; }, eq() { return q; }, neq() { return q; }, gte() { return q; }, in() { return q; }, order() { return q; }, limit() { return q; },
        maybeSingle() { return Promise.resolve({ data: null, error: null }); }, then(r) { r({ data: tables[t] || [], error: null }); } };
      return q;
    },
    rpc(nom, args) { ecrits.push({ nom, args }); return Promise.resolve({ data: { enregistres: [], rejetes: [] }, error: null }); },
  };
}
const J = (x) => JSON.parse(JSON.stringify(x));
const ctrl = (statut, ecart, versement) => ({ shift_id: 'sh1', statut, ecart, versements_regularisation: versement || 0 });
async function agreger(w, controles) {
  const client = faux({ fdj_shifts: [{ id: 'sh1', quart: 'soir', site: 'S', date: '2026-12-10' }], fdj_cash_controls: controles }, []);
  return J(await w.NexusRisquesDonnees.chargerAgregationCaisseFdjTousQuarts(client, 'S', 30)).soir;
}
const repeter = (k, f) => Array.from({ length: k }, (_, i) => f(i));
const AUTRES_STATUTS = ['conforme', 'valide_avec_ecart', 'provisoire', 'en_attente', 'a_controler', 'brouillon', 'confirmee', 'expliquee', 'regularise', 'surveiller', 'anomalie', 'critique'];

// Garde « comptage » : la règle du gérant sur l'agrégat et sur le moteur.
async function gardeComptage(w) {
  try {
    const R = w.NexusRisques;
    let a = await agreger(w, [ctrl('a_regulariser', -12.5)]);
    if (!a || a.parStatut.a_regulariser !== 1 || R.compterOccurrencesFdj(a) !== 1) return false;
    if (J(R.qualifierEcartFdj(a, 0)).recurrenceCount !== 1 || R.qualifierEcartFdj(a, 0).niveau !== 'anomalie') return false;
    a = await agreger(w, [ctrl('a_regulariser', -12.5), ctrl('a_regulariser', 3)]);
    if (a.parStatut.a_regulariser !== 2 || R.compterOccurrencesFdj(a) !== 2 || R.qualifierEcartFdj(a, 0).niveau !== 'signal_faible') return false;
    a = await agreger(w, repeter(5, () => ctrl('a_regulariser', -10)));
    if (a.parStatut.a_regulariser !== 5 || R.qualifierEcartFdj(a, -50).niveau !== 'risque_avere') return false;
    // Le montant et le sens n'interviennent pas : écart nul, minuscule, manque, excédent, absent.
    for (const e of [0, 0.01, -250, 250, null]) { a = await agreger(w, [ctrl('a_regulariser', e)]); if (a.parStatut.a_regulariser !== 1) return false; }
    // Un contrôle versé continue de compter (409#7781902572, 1).
    a = await agreger(w, [ctrl('a_regulariser', -40, 40)]); if (a.parStatut.a_regulariser !== 1) return false;
    // Chaque autre statut compte zéro, y compris seul, y compris avec un gros écart.
    for (const s of AUTRES_STATUTS) { a = await agreger(w, [ctrl(s, -300), ctrl(s, 0)]); if (a.parStatut.a_regulariser !== 0 || R.compterOccurrencesFdj(a) !== 0) return false; }
    // Un mélange ne compte que les contrôles à régulariser.
    a = await agreger(w, [ctrl('conforme', 0), ctrl('valide_avec_ecart', -9), ctrl('a_regulariser', -9), ctrl('anomalie', -9), ctrl('critique', -90)]);
    if (a.parStatut.a_regulariser !== 1 || R.compterOccurrencesFdj(a) !== 1) return false;
    // Les quatre clés d'origine restent, la clé `anomalie` garde son sens (statut anomalie seul).
    const cles = Object.keys(a.parStatut);
    if (!['conforme', 'surveiller', 'anomalie', 'critique', 'a_regulariser'].every((k) => cles.includes(k)) || a.parStatut.anomalie !== 1 || a.parStatut.critique !== 1 || a.parStatut.conforme !== 1) return false;
    a = await agreger(w, [ctrl('a_regulariser', -9)]); if (a.parStatut.anomalie !== 0) return false;
    return true;
  } catch (e) { console.error(e); return false; }
}
// Garde « caisse » : la caisse ne change pas.
function gardeCaisse(w) {
  try {
    const R = w.NexusRisques;
    const q = R.qualifierEcartCaisse({ total: 10, ecartCumule: 0, parStatut: { anomalie: 1, critique: 1 } });
    const q2 = R.qualifierEcartCaisse({ total: 10, ecartCumule: 0, parStatut: { anomalie: 1, critique: 1, a_regulariser: 7 } });
    return q.recurrenceCount === 2 && q.preuve.nbNonConformes === 2 && q.niveau === 'signal_faible' && q2.recurrenceCount === 2
      && R.qualifierEcartCaisse({ total: 10, ecartCumule: 0, parStatut: { a_regulariser: 7 } }).recurrenceCount === 0;
  } catch (e) { console.error(e); return false; }
}
// Garde « affichage » : aucun « 1 occurrence » inventé côté FDJ ; carte réelle du Cockpit sur faux document.
const M = vm.runInContext(DEF + '\nthis.NexusDefinitions', vm.createContext({}));
function apiCockpit(w, ck) {
  const g = {
    console, Number, String, Set, Date, Array, Object, Math, RegExp, isFinite, Map,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    NexusBadgeEtat: { classeCarte: () => '', rendu: () => '', esc: (x) => String(x) }, MOTEUR_LABEL: {}, NexusEtatsConseiller: require(path.join(ARBRE, 'nexus-etats-conseiller.js')),
    NexusRisques: { domaineLabelSignal: (s) => s.domaine, sujetSignal: () => 'sujet fictif', genererPhraseContexte: () => 'contexte fictif', occurrencesAffichables: (s) => w.NexusRisques.occurrencesAffichables(s) },
    NexusCycle: { etatSignal: () => null, etatDecision: () => null }, SOURCES_NON_LUES: new Set(), RISQUES_QUALIFIES_SITE: [], PLANS_ACTION: [],
    preuveAffichee: () => '', NexusConseillerDonnees: { dependancesAffichables: () => [] }, NexusDefinitions: M,
  };
  const c = vm.createContext(g);
  vm.runInContext(lire('nexus-montant.js'), c);
  vm.runInContext(ck.slice(ck.indexOf("    const GROUPES = ['agir'"), ck.indexOf('    function renderSucces() {')) + '\nthis.__API = { carteUrgence };', c);
  return c.__API;
}
// Ligne de signal telle que le serveur la rend : `recurrence_count` plancher à un (la base fait `|| 1`), preuve conservée.
const ligneSignal = (cand) => ({ id: 's-fdj', domaine: 'fdj', niveau: cand.niveau, impact_mesure_eur: cand.impact_mesure_eur, recurrence_count: cand.recurrence_count || 1, action_recommandee: '', historique_transitions: [], preuve: cand.preuve });
const NF = { total: 10, ecartCumule: 0, solde: 0 };
const parStatut = (ar) => ({ conforme: 10 - ar, surveiller: 0, anomalie: 0, critique: 0, a_regulariser: ar });
async function candidatFdj(w, ar, soldeEur, serie) {
  const ecrits = [];
  await w.NexusRisquesDonnees.qualifierEtEnregistrerRisquesPilote(faux({}, ecrits), 'S', {
    agregationCaisseFdjParQuart: { soir: Object.assign({}, NF, { parStatut: parStatut(ar) }) },
    ecartsOfficiels: { caisse: {}, fdj: { soir: { soldeEur } } }, seriesConformite: { caisse: {}, fdj: { soir: serie } },
  });
  const e = ecrits.find((x) => x.nom === 'risque_enregistrer_observations');
  return e ? J(e.args.p_candidats.find((c) => c.cle_signal === 'fdj:quart:soir')) : null;
}
async function gardeAffichage(w, ck) {
  try {
    const R = w.NexusRisques;
    if (R.occurrencesAffichables({ domaine: 'fdj', recurrence_count: 1, preuve: { nbOccurrencesFdj: 0 } }) !== 0) return false;
    if (R.occurrencesAffichables({ domaine: 'fdj', recurrence_count: 1, preuve: {} }) !== 0 || R.occurrencesAffichables({ domaine: 'fdj', recurrence_count: 1 }) !== 0) return false;
    if (R.occurrencesAffichables({ domaine: 'fdj', recurrence_count: 1, preuve: { nbOccurrencesFdj: 2 } }) !== 2) return false;
    if (R.occurrencesAffichables({ domaine: 'caisse', recurrence_count: 3, preuve: {} }) !== 3) return false;
    const A = apiCockpit(w, ck);
    const zero = A.carteUrgence({ s: ligneSignal(await candidatFdj(w, 0, 0, 3)) }, 0).carte;   // vrai compte zéro, la base ramène à un
    const deux = A.carteUrgence({ s: ligneSignal(await candidatFdj(w, 2, 0, 3)) }, 1).carte;
    const cai = A.carteUrgence({ s: { id: 's-c', domaine: 'caisse', niveau: 'anomalie', impact_mesure_eur: 10, recurrence_count: 1, action_recommandee: '', historique_transitions: [], preuve: {} } }, 2).carte;
    return !/urg-occ|occurrence/.test(zero) && /<span class="urg-occ">2 occurrences/.test(deux) && /<span class="urg-occ">1 occurrence</.test(cai);
  } catch (e) { console.error(e); return false; }
}
// Garde « fermeture » : le parcours de fermeture d'un quart FDJ est celui d'avant le lot.
async function gardeFermeture(w) {
  try {
    const sansOcc = await candidatFdj(w, 0, 0, 4);      // comportement d'avant : anomalie, sans impact, conforme
    const deuxOcc = await candidatFdj(w, 2, 0, 4);      // « Signal faible » sans impact : doit rester conforme
    const manque = await candidatFdj(w, 2, -10, 4);     // impact mesuré : non conforme avant comme après
    const manqueAvant = await candidatFdj(w, 0, -10, 4);
    const f = (c) => ({ n: c.preuve.fermeture.conformesConsecutifs, ferme: c.preuve.fermeture.ferme, motifs: c.preuve.fermeture.motifs, p: c.preuve.fermeture.progression });
    return sansOcc.niveau === 'anomalie' && f(sansOcc).n === 4 && deuxOcc.niveau === 'signal_faible'
      && JSON.stringify(f(deuxOcc)) === JSON.stringify(f(sansOcc))
      && f(manque).n === 0 && JSON.stringify(f(manque)) === JSON.stringify(f(manqueAvant));
  } catch (e) { console.error(e); return false; }
}
// Garde « effet » : deux occurrences = « Signal faible », retenu par le Brief (filtre niveau !== 'anomalie').
const FILTRE_BRIEF = ".filter(s => s.niveau !== 'anomalie')";
async function gardeEffet(w) {
  try {
    if (!BRIEF.includes(FILTRE_BRIEF)) return false;
    const retenu = (c) => [c].filter((s) => s.niveau !== 'anomalie').length === 1;
    const un = await candidatFdj(w, 1, 0, 3), deux = await candidatFdj(w, 2, 0, 3), cinq = await candidatFdj(w, 5, -50, 3), zero = await candidatFdj(w, 0, 0, 3);
    return un.niveau === 'anomalie' && !retenu(un) && zero.niveau === 'anomalie' && !retenu(zero)
      && deux.niveau === 'signal_faible' && retenu(deux) && cinq.niveau === 'risque_avere' && retenu(cinq)
      && deux.preuve.nbOccurrencesFdj === 2 && zero.preuve.nbOccurrencesFdj === 0;
  } catch (e) { console.error(e); return false; }
}
// Fait garant `occurrence_fdj` (fiche #633 section 4) : exécuté sur le vrai moteur, jeu fictif.
async function gardeFait(w) {
  try {
    const R = w.NexusRisques;
    const a = await agreger(w, [ctrl('a_regulariser', 0), ctrl('a_regulariser', 40, 40), ctrl('valide_avec_ecart', -30), ctrl('conforme', 0)]);
    return R.compterOccurrencesFdj(a) === 2 && R.qualifierEcartFdj(a, 0).recurrenceCount === 2 && R.qualifierEcartFdj(a, 0).preuve.nbOccurrencesFdj === 2;
  } catch (e) { console.error(e); return false; }
}
const GARDES = {
  comptage: (w) => gardeComptage(w), caisse: (w) => gardeCaisse(w), affichage: (w, ck) => gardeAffichage(w, ck),
  fermeture: (w) => gardeFermeture(w), effet: (w) => gardeEffet(w), fait_occurrence_fdj: (w) => gardeFait(w),
};
async function verdicts(mot, don, ck) { const w = monde(mot, don); const r = {}; for (const [k, g] of Object.entries(GARDES)) r[k] = (await g(w, ck)) === true; return r; }

const BLOC_DON = `      if (c.statut === 'a_regulariser') agg.parStatut.a_regulariser++;
      else if (agg.parStatut[c.statut] != null) agg.parStatut[c.statut]++;`;
const MUTANTS = [
  ['compter selon le montant', (m, d, c) => [m, d.replace(BLOC_DON, `      if (c.statut === 'a_regulariser' && Math.abs(Number(c.ecart) || 0) >= 1) agg.parStatut.a_regulariser++;`), c]],
  ['compter selon le sens de l\'écart (manque seulement)', (m, d, c) => [m, d.replace(BLOC_DON, `      if (c.statut === 'a_regulariser' && Number(c.ecart) < 0) agg.parStatut.a_regulariser++;`), c]],
  ['retirer la condition === \'a_regulariser\'', (m, d, c) => [m, d.replace(BLOC_DON, `      agg.parStatut.a_regulariser++;`), c]],
  ['compter aussi valide_avec_ecart', (m, d, c) => [m, d.replace(BLOC_DON, `      if (c.statut === 'a_regulariser' || c.statut === 'valide_avec_ecart') agg.parStatut.a_regulariser++;\n      else if (agg.parStatut[c.statut] != null) agg.parStatut[c.statut]++;`), c]],
  ['garder l\'ancienne clé anomalie', (m, d, c) => [m, d.replace(BLOC_DON, `      if (c.statut === 'a_regulariser') agg.parStatut.anomalie++;\n      else if (agg.parStatut[c.statut] != null) agg.parStatut[c.statut]++;`), c]],
  ['retirer la clé a_regulariser de l\'initialisation (quatre clés seules, ancien incrément)', (m, d, c) => [m, d.replace(BLOC_DON, `      if (agg.parStatut[c.statut] != null) agg.parStatut[c.statut]++;`).replace(', a_regulariser: 0 } };', ' } };'), c]],
  ['appliquer la règle FDJ à la caisse', (m, d, c) => [m.replace('const nbNonConformes = (agregation.parStatut.anomalie || 0) + (agregation.parStatut.critique || 0);', 'const nbNonConformes = (agregation.parStatut.a_regulariser || 0);'), d, c]],
  ['la FDJ reprend le nombre de la caisse', (m, d, c) => [m.replace('const nb = compterOccurrencesFdj(agregation);\n    const b = qualifierEcartCaisse({ ...agregation, parStatut: { anomalie: nb, critique: 0 } });', 'const nb = 0;\n    const b = qualifierEcartCaisse(agregation);'), d, c]],
  ['afficher « 1 occurrence » (plancher dans l\'affichage du moteur)', (m, d, c) => [m.replace('return isFinite(n) && n > 0 ? n : 0;', 'return isFinite(n) && n > 0 ? n : 1;'), d, c]],
  ['afficher « 1 occurrence » (la carte relit recurrence_count)', (m, d, c) => [m, d, c.replace('occ = NexusRisques.occurrencesAffichables(s);', 'occ = Number(s.recurrence_count) || 0;')]],
  ['casser la fermeture (« Signal faible » FDJ sans impact non conforme)', (m, d, c) => [m, d.replace("const niveauOk = cl.niveau === 'anomalie' || (c.domaine === 'fdj' && cl.niveau === 'signal_faible');", "const niveauOk = cl.niveau === 'anomalie';"), c]],
  ['le fait garant lit le montant (occurrence si l\'écart dépasse un euro)', (m, d, c) => [m.replace('return Number(ps.a_regulariser) || 0;', 'return Number(ps.a_regulariser) > 1 ? Number(ps.a_regulariser) : 0;'), d, c]],
];

(async () => {
  const ref = await verdicts(MOT, DON, CK);
  for (const [k, v] of Object.entries(ref)) ok(v === true, 'référence verte : garde « ' + k + ' »');
  ok(MOT.includes('compterOccurrencesFdj, occurrencesAffichables') && /compterOccurrencesFdj\(agregation\)/.test(MOT), 'le moteur expose le comptage et l\'affichage FDJ');
  // Aucun calcul dans la page (règle 12.4) : le Cockpit lit l'affichage au moteur.
  ok(CK.includes('occ = NexusRisques.occurrencesAffichables(s);'), 'la carte du Cockpit lit le nombre d\'occurrences au moteur');
  // Les stamps : les deux scripts sont rebumpés sur TOUTES les pages qui les chargent, avec la même estampille nouvelle.
  const pages = fs.readdirSync(ARBRE).filter((f) => /^NEXUS-.*\.html$/.test(f));
  for (const [script, nb] of [['nexus-risques-moteur.js', 7], ['nexus-risques-donnees.js', 7]]) {
    const ch = pages.filter((p) => lire(p).includes(script));
    const valeurs = new Set(ch.map((p) => (lire(p).match(new RegExp(script.replace('.', '\\.') + '\\?v=([0-9A-Za-z_-]+)"')) || [])[1]));
    ok(ch.length === nb && valeurs.size === 1 && !valeurs.has(undefined), script + ' : les ' + nb + ' pages portent une estampille unique (la valeur est posée par la construction)');
  }
  // La précision FDJ de la bulle n'est pas renseignée dans ce lot.
  ok(/fdj: null,/.test(DEF) && M.definition('occurrence', { domaine: 'fdj' }).precision == null, 'bulle d\'occurrence FDJ : precision null (texte soumis au gérant après fusion)');
  const MUT_PREC = DEF.replace('fdj: null,', "fdj: 'Un contrôle à régulariser.',");
  ok(MUT_PREC !== DEF && vm.runInContext(MUT_PREC + '\nthis.NexusDefinitions', vm.createContext({})).definition('occurrence', { domaine: 'fdj' }).precision != null, 'mutant : précision FDJ renseignée, détectée par la garde de précision nulle');
  for (const [lib, f] of MUTANTS) {
    const [m, d, c] = f(MOT, DON, CK);
    ok(m !== MOT || d !== DON || c !== CK, 'mutant appliqué : ' + lib);
    const v = await verdicts(m, d, c);
    const rouges = Object.keys(v).filter((k) => !v[k]);
    ok(rouges.length > 0, 'mutant refusé : ' + lib + ' (garde(s) rouge(s) : ' + rouges.join(', ') + ')');
  }
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e); process.exit(1); });
