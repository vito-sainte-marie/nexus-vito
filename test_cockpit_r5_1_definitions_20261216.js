'use strict';
// Cockpit, lot R5-1 (référentiel de définitions métier et bulles d'aide), GO du gérant relayé par Guardian (409#7781432777), arbitrages 409#7781651531 et 409#7781718962.
// Règle 12.10 : chaque règle ci-dessous a son épreuve ET au moins un mutant (une copie en mémoire, jamais écrite sur disque) que l'épreuve doit refuser.
//   R1 texte d'une définition = texte validé, mot pour mot (empreinte épinglée + fiche #633 section 10) ;
//   R2 un nombre ne figure jamais dans un texte de définition ;
//   R3 le module est pur, rend null pour un identifiant inconnu ou réservé, jamais un texte de repli ; précision FDJ nulle ;
//   R4 chaque entrée cite un fichier et une fonction qui existent ;
//   R5 libellé « Anomalie » identique dans le moteur, le module et les cartes du Cockpit ;
//   R6 motif du moteur (événement grave) sans « non justifié », sans nombre, générique caisse et FDJ ;
//   R7 bulles du Cockpit : posées aux bons endroits, texte lu dans le module, jamais sur une carte FDJ pour « Manques cumulés », déclencheur frère de la carte ;
//   R8 une bulle ne déplace jamais une carte ; R9 son ouverture ne déclenche aucune navigation ; R10 cible tactile d'au moins 44 px.
// Aucune base, aucune donnée réelle : valeurs fictives. NEXUS_ARBRE=<dossier> rejoue l'épreuve sur un autre arbre.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ARBRE = process.env.NEXUS_ARBRE || __dirname;
const lire = (f) => fs.readFileSync(path.join(ARBRE, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const charger = (src) => { const c = vm.createContext({}); vm.runInContext(src, c); return c; };
// Un mutant : la copie modifiée doit différer de la référence ET être refusée par la garde.
function mutants(nom, ref, garde, liste) {
  ok(garde(ref) === true, nom + ' : référence verte');
  for (const [lib, f] of liste) { const m = f(ref); ok(m !== ref, nom + ' : mutant appliqué : ' + lib); ok(garde(m) === false, nom + ' : mutant refusé : ' + lib); }
}

const DEF = lire('nexus-definitions.js');
const CK = lire('NEXUS-Cockpit-v2.html');
const MOT = lire('nexus-risques-moteur.js');

// ---------------------------------------------------------------- R1 : textes mot pour mot
const EMPREINTES = {
  risque_avere: 'f982a23f32923171711154e8c973caa27084080793754b266942ed7027cac9c6',
  anomalie_risques: 'a37c4f4e05970146e6c1a3548a2b3c00a57c31d5ed246b56ce7abffaa5de0d34',
  anomalie_verify: 'ba52c72abbda579447614584a9dfc945884e5222e79cc6f6f6f66814fc52ff21',
  critique: '6542c1d2cb85a72a51e208fc1e54a04dbe9089294259f23de3d11e456dcb3117',
  manques_cumules: '18ec8d2fc895aff6b458e9ad79f7e3156930cec3cee81edb86604c23fdb31a1d',
  rupture_observee: '3a54a07540d95927f530d3b0bbcf92adf8d29c8529699575b2a5c44b35554864',
  occurrence: '69be0d407ba6639d168f962c0631502d444c13d2078a82dbb7798477466193dd',
  signal_faible: '68de56a4830c369cfb629733a0ec0654244f54a1ba0e8dd0461e7d0962b1bbe7',
  exposition: 'ee488fe79e18d1fe99716259e62717f06ce5db5c4718286a33ced36482e34791',
  attribution_non_confirmee: 'f35801e9db7584d0c357d0d71ca76e97260287288ff34e2ce7a59396c59daf08',
};
const empreinte = (e) => crypto.createHash('sha256').update(JSON.stringify({ libelle: e.libelle, definition: e.definition, precisions: e.precisions || null })).digest('hex');
const RESERVEES = ['rupture_observee_reappro', 'rupture_observee_carburant'];
const gardeTextes = (src) => {
  try {
    const M = charger(src).NexusDefinitions, L = M.liste().filter((e) => !e.reserve);
    return L.length === Object.keys(EMPREINTES).length && L.every((e) => EMPREINTES[e.id] === empreinte(e));
  } catch (e) { return false; }
};
mutants('R1 textes épinglés', DEF, gardeTextes, [
  ['un mot d\'une définition change', (s) => s.replace('Risque établi par un impact constaté', 'Risque établi par un impact estimé')],
  ['« non justifiés » réintroduit dans manques_cumules', (s) => s.replace('Total des manques de caisse retenus', 'Total des manques de caisse non justifiés retenus')],
  ['une précision change', (s) => s.replace('Un audit classé Anomalie ou Critique', 'Un audit classé Critique')],
  ['un libellé change', (s) => s.replace("libelle: 'Exposition'", "libelle: 'Exposition au risque'")],
  ['une entrée disparaît', (s) => s.replace(/    exposition: entree\(\{[\s\S]*?valideePar: '409#7752119832'\n    \}\),\n/, '')],
]);
// Mot pour mot contre la fiche #633, section 10 (fusionnée avec ce lot) : la table des dix entrées et celle des précisions.
const FICHE = lire('docs/conception/cockpit/fiche-referentiel-definitions-metier.md');
const s10 = FICHE.slice(FICHE.indexOf('## 10. Les dix entrées'), FICHE.indexOf('## 11.'));
const lignesTable = (t) => t.split('\n').filter((l) => /^\| /.test(l) && !/^\| (Identifiant|Domaine|---)/.test(l)).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
const [tEntrees, tPrec] = s10.split('Précisions de l\'entrée `occurrence`');
const ficheEntrees = lignesTable(tEntrees).map(([id, , libelle, definition]) => [id.replace(/`/g, ''), libelle, definition]);
const fichePrec = lignesTable(tPrec).map(([dom, texte]) => [dom.toLowerCase(), texte]);
const M = charger(DEF).NexusDefinitions;
ok(ficheEntrees.length === 10 && fichePrec.length === 4, 'la fiche #633 section 10 porte dix entrées et quatre précisions');
ficheEntrees.forEach(([id, libelle, definition]) => { const d = M.definition(id); ok(d && d.libelle === libelle && d.definition === definition, 'texte de « ' + id + ' » = fiche #633 section 10, mot pour mot'); });
fichePrec.forEach(([dom, texte]) => {
  const d = M.definition('occurrence', { domaine: dom });
  if (dom === 'fdj') ok(d.precision === null, 'précision FDJ : null (arbitrage 409#7781718962), la fiche porte « ' + texte + ' » qui ne sert pas tant que le lot FDJ n\'est pas fusionné');
  else ok(d.precision === texte, 'précision « ' + dom + ' » = fiche #633 section 10, mot pour mot');
});

// ---------------------------------------------------------------- R2 : aucun nombre dans un texte
// Fiche section 8 : chiffre, euro, pour cent, nombre écrit en lettres (« un » et « une » restent admis : articles).
const NOMBRE = /\d|€|%|(?<![\p{L}])(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|quarante|cinquante|soixante|cent|mille)(?![\p{L}])/iu;
const textesDe = (mod) => mod.liste().filter((e) => !e.reserve).flatMap((e) => [e.libelle, e.definition].concat(Object.values(e.precisions || {}).filter((x) => typeof x === 'string')));
const gardeNombre = (src) => { try { return textesDe(charger(src).NexusDefinitions).every((t) => !NOMBRE.test(t)); } catch (e) { return false; } };
mutants('R2 aucun nombre', DEF, gardeNombre, [
  ['« plus de 20 % » dans une définition', (s) => s.replace('Situation susceptible de provoquer', 'Situation à plus de 20 % susceptible de provoquer')],
  ['« cinq jours » dans une précision', (s) => s.replace('Un jour sous le seuil de vigilance.', 'Un jour sous le seuil de vigilance, soit cinq jours.')],
  ['« 500 € » dans une définition', (s) => s.replace('Total des manques de caisse', 'Total des manques de caisse au-delà de 500 €')],
  ['un chiffre dans un libellé', (s) => s.replace("libelle: 'Signal faible'", "libelle: 'Signal faible 2'")],
]);
ok(!NOMBRE.test('Produit actif dont le stock réel est nul ou négatif, selon le dernier comptage physique récent') && NOMBRE.test('au-delà de cinq jours') && NOMBRE.test('50 %') && NOMBRE.test('500 €'), 'l\'expression refuse « cinq », « 50 % », « 500 € » et accepte « récent » (drapeau u, bornes de lettres)');
// Second filet : aucune constante numérique de seuil du moteur n'apparaît comme nombre dans un texte (le motif du moteur, lui, n'en porte pas non plus : R6).
const MR = charger(MOT).NexusRisques;
[MR.SEUIL_IMPACT_MESURE_MATERIEL_EUR, MR.SEUIL_IMPACT_POTENTIEL_SIGNIFICATIF_EUR, MR.SEUIL_RECURRENCE_SIGNAL_FAIBLE, MR.SEUIL_RECURRENCE_RISQUE_AVERE].forEach((v, i) => {
  ok(typeof v === 'number' && !textesDe(M).some((t) => new RegExp('(^|\\D)' + v + '(\\D|$)').test(t)), 'seuil du moteur n° ' + (i + 1) + ' (' + v + ') absent de tous les textes du référentiel');
});

// ---------------------------------------------------------------- R3 : module pur, null, précision
const gardePur = (src) => { const s = src.replace(/^\s*\/\/.*$/gm, ''); return !/require\(|\bfetch\s*\(|XMLHttpRequest|\bdocument\b|\blocalStorage\b|Math\.|\bsupabase\b/i.test(s) && !/\bNexus(?!Definitions)[A-Z]\w*/.test(s); };
mutants('R3 module pur (aucun calcul, aucun moteur, aucun réseau)', DEF, gardePur, [
  ['un calcul', (s) => s.replace('var precision = null;', 'var precision = null; var x = Math.round(1.5);')],
  ['un moteur appelé', (s) => s.replace('var precision = null;', 'var precision = null; var y = NexusRisques.LABEL_NIVEAU;')],
  ['un réseau', (s) => s.replace('var precision = null;', 'var precision = null; fetch("/x");')],
]);
ok(M.definition('inconnu') === null && M.definition(undefined) === null && M.definition('toString') === null && M.definition('__proto__') === null, 'identifiant inconnu : null, jamais un texte de repli (y compris « toString », « __proto__ »)');
RESERVEES.forEach((id) => ok(M.definition(id) === null && M.liste().some((e) => e.id === id && e.reserve === true && e.definition === null), 'identifiant réservé « ' + id + ' » : présent, sans texte, definition() rend null'));
ok(M.definition('occurrence').precision === null && M.definition('occurrence', {}).precision === null && M.definition('occurrence', { domaine: 'inventaire' }).precision === null && M.definition('occurrence', { domaine: 'fdj' }).precision === null, 'occurrence : sans domaine, domaine sans précision ou FDJ : définition générique seule, precision null');
ok(M.definition('occurrence', { domaine: 'caisse' }).precision === 'Un audit classé Anomalie ou Critique dans la période analysée.' && M.definition('occurrence', { domaine: 'caisse' }).definition === M.definition('occurrence').definition, 'occurrence caisse : précision de la fiche, définition générique inchangée');
ok(M.definition('risque_avere', { domaine: 'caisse' }).precision === null, 'le contexte ne sert qu\'à choisir une précision : une autre entrée n\'en reçoit pas');
const a1 = M.definition('anomalie_risques'), a2 = M.definition('anomalie_verify');
ok(a1.libelle === 'Anomalie' && a2.libelle === 'Anomalie' && a1.definition !== a2.definition, 'les deux « Anomalie » : même libellé, deux entrées, deux définitions (l\'appelant choisit l\'identifiant)');
const d0 = M.definition('signal_faible'); d0.definition = 'x'; ok(M.definition('signal_faible').definition !== 'x' && Object.isFrozen(M.liste()[0]) && Object.isFrozen(M), 'les entrées et le module sont figés, la lecture rend une copie');
ok(/^\d{8}-\d+$/.test(M.VERSION) && M.liste().filter((e) => !e.reserve).every((e) => e.revision >= 1 && /^409#\d+$/.test(e.valideePar)), 'version du référentiel, révision et référence de validation du gérant sur chaque entrée');

// ---------------------------------------------------------------- R4 : référence au moteur
const declare = (src, nom) => new RegExp('(?:function\\s+' + nom + '\\b|(?:const|let|var)\\s+' + nom + '\\b|^\\s*' + nom + '\\s*[:,(])', 'm').test(src.replace(/^\s*\/\/.*$/gm, ''));
const gardeMoteur = (src) => { try { return charger(src).NexusDefinitions.liste().filter((e) => !e.reserve).every((e) => e.moteur.length > 0 && e.moteur.every((r) => fs.existsSync(path.join(ARBRE, r.fichier)) && declare(lire(r.fichier), r.fonction))); } catch (e) { return false; } };
mutants('R4 référence au moteur (fichier et fonction existent)', DEF, gardeMoteur, [
  ['fonction renommée', (s) => s.replace("'classifierEcart', 16, 'classement d\\'un écart par côté'), ref(VERIFY, 'STATUT_LABEL'", "'classifierEcartRenomme', 16, 'classement d\\'un écart par côté'), ref(VERIFY, 'STATUT_LABEL'")],
  ['fichier absent', (s) => s.replace("var ECARTS = 'nexus-ecarts-moteur.js'", "var ECARTS = 'nexus-ecarts-moteur-disparu.js'")],
  ['entrée sans référence', (s) => s.replace(/moteur: \[ref\(ECARTS, 'resoudreEmployeCaisseVerify'[^\]]*\],/, 'moteur: [],')],
]);

// ---------------------------------------------------------------- R5 : libellé unique « Anomalie »
const NIV = (c) => { const m = /const NIVEAU_URGENCE = (\{[^}]*\});/.exec(c); return m ? vm.runInNewContext('(' + m[1] + ')') : {}; };
const IDN = (c) => { const m = /const ID_DEFINITION_NIVEAU = (\{[^}]*\});/.exec(c); return m ? vm.runInNewContext('(' + m[1] + ')') : {}; };
const gardeLibelle = (moteurSrc, ckSrc) => {
  try {
    const L = charger(moteurSrc).NexusRisques.LABEL_NIVEAU, cartes = NIV(ckSrc), ids = IDN(ckSrc);
    return ['anomalie', 'signal_faible', 'exposition', 'risque_avere'].every((k) => L[k] && L[k] === cartes[k] && L[k] === M.definition(ids[k]).libelle) && L.anomalie === 'Anomalie';
  } catch (e) { return false; }
};
ok(gardeLibelle(MOT, CK), 'R5 : « Anomalie » (et les trois autres niveaux) : même libellé dans le moteur, le module et les cartes du Cockpit');
[['le moteur reprend l\'ancien libellé', MOT.replace("anomalie: 'Anomalie',", "anomalie: 'Anomalie à expliquer',"), CK],
 ['la carte du Cockpit reprend l\'ancien libellé', MOT, CK.replace("anomalie: 'Anomalie', signal_faible", "anomalie: 'Anomalie à expliquer', signal_faible")],
 ['un autre niveau diverge', MOT.replace("exposition: 'Exposition',", "exposition: 'Exposition forte',"), CK]].forEach(([nom, m, c]) => {
  ok(m !== MOT || c !== CK, 'R5 mutant appliqué : ' + nom); ok(gardeLibelle(m, c) === false, 'R5 mutant refusé : ' + nom);
});
ok(!/Anomalie à expliquer/.test(MOT) && !/Anomalie à expliquer/.test(CK), 'plus aucune occurrence de « Anomalie à expliquer » dans le moteur ni dans le Cockpit');
const cle = (c, re) => (re.exec(c) || [])[1];
ok(cle(CK, /LIBELLE_MONTANT_SIGNAL = \{ caisse: '([^']*)'/) === M.definition('manques_cumules').libelle, 'libellé « Manques cumulés » du Cockpit = libellé du module');
ok(CK.includes("'" + M.definition('attribution_non_confirmee').libelle + "'"), 'libellé « Attribution individuelle non confirmée » du Cockpit = libellé du module');
// phrases du moteur et Brief héritent du libellé unique
const phr = MR.genererPhraseContexte({ domaineLabel: 'Caisse', sujet: 'Quart fictif', niveau: 'anomalie', motif: 'x' });
ok(/^Anomalie — Caisse/.test(phr), 'la phrase du moteur dit « Anomalie — … » (Brief et Cockpit en héritent)');

// ---------------------------------------------------------------- R6 : motif du moteur (événement grave)
const motifGrave = (src, fdj) => {
  const R = charger(src).NexusRisques;
  const agr = { parStatut: { anomalie: 1, critique: 0 }, total: 5, officiel: { manquesEur: 10, excedentsEur: 0, pireManqueEur: R.SEUIL_IMPACT_MESURE_MATERIEL_EUR + 100 } };
  const q = fdj ? R.qualifierEcartFdj(agr, null) : R.qualifierEcartCaisse(agr);
  return { niveau: q.niveau, motif: q.motif, seuil: R.SEUIL_IMPACT_MESURE_MATERIEL_EUR };
};
const gardeMotif = (src) => {
  try {
    return [false, true].every((fdj) => {
      const r = motifGrave(src, fdj);
      return r.niveau === 'risque_avere' && !/justifi/i.test(r.motif) && !/\d|€|%/.test(r.motif) && /seuil de gravité/.test(r.motif) && /SEUIL_IMPACT_MESURE_MATERIEL_EUR\s*=/.test(src);
    }) && motifGrave(src, true).motif === motifGrave(src, false).motif;
  } catch (e) { return false; }
};
mutants('R6 motif générique sans « non justifié »', MOT, gardeMotif, [
  ['« non justifié » réintroduit', (s) => s.replace('Un seul écart dépasse le seuil de gravité', 'Un seul manque non justifié dépasse le seuil de gravité')],
  ['un nombre dans le motif', (s) => s.replace('Un seul écart dépasse le seuil de gravité', 'Un seul écart de plus de 500 € dépasse le seuil de gravité')],
  ['« seuil de gravité » ne renvoie plus à une règle existante', (s) => s.replace('const SEUIL_IMPACT_MESURE_MATERIEL_EUR = 500;', 'const SEUIL_AUTRE = 500; const SEUIL_IMPACT_MESURE_MATERIEL_EUR_ = 500;').replace('SEUIL_IMPACT_MESURE_MATERIEL_EUR,', 'SEUIL_AUTRE,')],
]);

// ---------------------------------------------------------------- R7 : bulles du Cockpit (carteUrgence réelle, faux document)
const a = CK.indexOf("    const GROUPES = ['agir'"), b = CK.indexOf('    function renderSucces() {');
ok(a > 0 && b > a, 'bloc des cartes du Cockpit trouvé');
function api(ck, avecModule) {
  const g = {
    console, Number, String, Set, Date, Array, Object, Math, RegExp, isFinite, Map,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    NexusBadgeEtat: { classeCarte: () => '', rendu: () => '', esc: (x) => String(x) }, MOTEUR_LABEL: {}, NexusEtatsConseiller: require(path.join(ARBRE, 'nexus-etats-conseiller.js')),
    NexusRisques: { domaineLabelSignal: (s) => s.domaine, sujetSignal: () => 'sujet fictif', genererPhraseContexte: () => 'contexte fictif', occurrencesAffichables: (s) => (s.domaine === 'fdj' ? Number((s.preuve || {}).nbOccurrencesFdj) || 0 : Number(s.recurrence_count) || 0) },
    NexusCycle: { etatSignal: () => null, etatDecision: () => null }, SOURCES_NON_LUES: new Set(), RISQUES_QUALIFIES_SITE: [], PLANS_ACTION: [],
    preuveAffichee: () => '', NexusConseillerDonnees: { dependancesAffichables: () => [] },
  };
  if (avecModule !== false) g.NexusDefinitions = M;
  const c = vm.createContext(g);
  vm.runInContext(lire('nexus-montant.js'), c);
  vm.runInContext(ck.slice(ck.indexOf("    const GROUPES = ['agir'"), ck.indexOf('    function renderSucces() {')) + '\nthis.__API = { carteUrgence, quiHtml, quiNonConfirmee, ligneCaisse, setCaisse(m) { CAISSE_PAR_AUDIT = m; } };', c);
  return c.__API;
}
const sig = (domaine, niveau, impact, preuve) => ({ id: 's-' + domaine, domaine, niveau, impact_mesure_eur: impact, recurrence_count: 2, action_recommandee: '', historique_transitions: [], preuve });
const ids = (html) => (html.match(/<span class="aide-pastille" data-aide="([a-z_]+)"/g) || []).map((x) => x.replace(/.*data-aide="/, '').replace(/"$/, ''));
const decl = (html) => (html.match(/<button type="button" class="aide-decl"[^>]*>/g) || []);
const boutonCarte = (html) => { const i = html.indexOf('<button type="button" class="urg-carte'); const j = html.indexOf('</button>', i); return html.slice(i, j + 9); };
function gardeBulles(ck, avecModule) {
  try {
    const A = api(ck, avecModule);
    const cai = A.carteUrgence({ s: sig('caisse', 'anomalie', 61.09, {}) }, 0).carte;
    const fdjOk = A.carteUrgence({ s: sig('fdj', 'risque_avere', 123.45, { soldeApresCompensationEur: -98.76, nbOccurrencesFdj: 2 }) }, 1).carte;
    const fdjKo = A.carteUrgence({ s: sig('fdj', 'signal_faible', 35.07, { nbOccurrencesFdj: 2 }) }, 2).carte;
    const mar = A.carteUrgence({ s: sig('marge', 'exposition', 7.08, {}) }, 3).carte;
    A.setCaisse(new Map([['A1', { date: '2026-12-14', quart: '1', cote_dominant: 'piste', employee_id: 'e1', employee_nom: 'Employé Test A' }], ['A2', { date: '2026-12-14', quart: '2', cote_dominant: 'boutique', employee_id: null, employee_nom: null }]]));
    const planNC = A.carteUrgence({ p: { moteur: 'caisse', auditId: 'A2', decision: 'Contrôler', etat: 'x', candidate_id: 'c2' }, i: 0 }, 4).carte;
    const planOK = A.carteUrgence({ p: { moteur: 'caisse', auditId: 'A1', decision: 'Contrôler', etat: 'x', candidate_id: 'c1' }, i: 1 }, 5).carte;
    const egal = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    return egal(ids(cai), ['anomalie_risques', 'manques_cumules', 'occurrence'])
      && egal(ids(fdjOk), ['risque_avere', 'occurrence']) && egal(ids(fdjKo), ['signal_faible', 'occurrence']) && egal(ids(mar), ['exposition', 'occurrence'])
      && egal(ids(planNC), ['attribution_non_confirmee']) && ids(planOK).length === 0
      && /data-aide="occurrence" data-aide-domaine="fdj"/.test(fdjOk) && /data-aide="occurrence" data-aide-domaine="caisse"/.test(cai)
      && [cai, fdjOk, fdjKo, mar, planNC].every((h) => decl(h).length === ids(h).length && decl(h).every((d) => /aria-label="Définition : [^"]+"/.test(d) && /aria-expanded="false"/.test(d) && /aria-controls="aidePop"/.test(d)) && /^<div class="urg-cell">/.test(h)
        && !/aide-decl|<button[\s\S]*<button/.test(boutonCarte(h)))   // un déclencheur est un FRÈRE de la carte : aucun bouton dans un bouton
      && [cai, fdjOk, fdjKo, mar, planNC].every((h) => ids(h).every((id) => { const d = M.definition(id); return d && d.definition && !M.liste().find((e) => e.id === id).reserve; }))
      && !/urg-montant-lib">[^<]*<span class="aide-pastille" data-aide="manques_cumules"/.test(fdjOk + fdjKo)
      && !/ aria-hidden="true">[^<]*[A-Za-zÀ-ÿ]/.test((cai.match(/<span class="aide-pastille"[^>]*>[^<]*<\/span>/g) || []).join(''));   // la pastille ne porte aucun texte (le libellé reste lu une fois)
  } catch (e) { console.error(e); return false; }
}
ok(gardeBulles(CK) === true, 'R7 : bulles de niveau, d\'occurrence (domaine transmis), de « Manques cumulés » (caisse seulement) et d\'attribution non confirmée ; déclencheurs frères de la carte');
const MUT7 = [
  ['bulle « Manques cumulés » sur une carte FDJ', (c) => c.replace("aideMontant = s.domaine === 'caisse' ? aidePastille('manques_cumules') : '';", "aideMontant = aidePastille('manques_cumules');")],
  ['déclencheurs rangés DANS le bouton de la carte', (c) => c.replace('carte: `<div class="urg-cell">${carteBouton}${aideDeclencheurs(carteBouton)}</div>`', 'carte: `<div class="urg-cell">${carteBouton.replace(\'<span class="urg-voir">\', aideDeclencheurs(carteBouton) + \'<span class="urg-voir">\')}</div>`')],
  ['le niveau « Anomalie » pointe vers la définition de Verify', (c) => c.replace("anomalie: 'anomalie_risques', signal_faible", "anomalie: 'anomalie_verify', signal_faible")],
  ['bulle d\'occurrence sans le domaine', (c) => c.replace("aideOcc = aidePastille('occurrence', s.domaine);", "aideOcc = aidePastille('occurrence');")],
  ['bulle d\'attribution sur une personne confirmée', (c) => c.replace('${quiNonConfirmee(p) ? aidePastille(', '${true ? aidePastille(')],
  ['bulle sans déclencheur', (c) => c.replace('${carteBouton}${aideDeclencheurs(carteBouton)}', '${carteBouton}')],
  ['déclencheur sans nom accessible', (c) => c.replace('aria-label="Définition : ${lib}" ', '')],
];
for (const [lib, f] of MUT7) { const m = f(CK); ok(m !== CK, 'R7 mutant appliqué : ' + lib); ok(gardeBulles(m) === false, 'R7 mutant refusé : ' + lib); }
const gardeSansModule = (ck) => { try { const A = api(ck, false); const h = A.carteUrgence({ s: sig('caisse', 'anomalie', 61.09, {}) }, 0).carte; return ids(h).length === 0 && decl(h).length === 0 && />Manques cumulés</.test(h); } catch (e) { return false; } };
mutants('R7 sans le module : aucune bulle, jamais de texte de repli, la carte reste lisible', CK, gardeSansModule, [
  ['un texte de repli écrit dans la page quand le module est absent', (c) => c.replace(/\(typeof NexusDefinitions !== 'undefined' && NexusDefinitions && typeof NexusDefinitions\.definition === 'function'\) \? NexusDefinitions\.definition\(id, domaine \? \{ domaine \} : undefined\) : null;/, "(typeof NexusDefinitions !== 'undefined' && NexusDefinitions && typeof NexusDefinitions.definition === 'function') ? NexusDefinitions.definition(id, domaine ? { domaine } : undefined) : { libelle: 'Repli', definition: 'Texte de repli écrit dans la page.' };")],
]);
ok((CK.match(/<script src="nexus-definitions\.js\?v=[^"]+"><\/script>/g) || []).length === 1 && CK.indexOf('nexus-definitions.js') < CK.indexOf('nexus-risques-moteur.js'), 'Cockpit charge nexus-definitions.js avec son estampille ?v=, avant les moteurs');

// ---------------------------------------------------------------- R8, R9 : comportement (faux document, vrais gestionnaires de la page)
const bloc = (ck) => {
  const d = ck.indexOf("    let AIDE_OUVERTE = null"), f = ck.indexOf('    })();\n', ck.indexOf('(function brancherAides()')) + '    })();\n'.length;
  return ck.slice(d, f);
};
function banc(ck) {
  const ecoute = { click: [], keydown: [], mouseover: [], mouseout: [], focusin: [], focusout: [] }, trace = { navigations: [], ecritCarte: [] };
  const mk = (extra) => Object.assign({ hidden: true, style: {}, attrs: {}, children: [], offsetWidth: 200, offsetHeight: 60,
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] === undefined ? null : this.attrs[k]; }, removeAttribute(k) { delete this.attrs[k]; },
    get textContent() { return this._t; }, set textContent(v) { this._t = v; if (v === '') this.children = []; },
    appendChild(x) { this.children.push(x); }, focus() { trace.focus = this; }, getBoundingClientRect() { return { left: 100, top: 100, width: 44, height: 44, bottom: 144 }; } }, extra);
  const carte = new Proxy({ id: 'c0' }, { set(o, k, v) { trace.ecritCarte.push(k); o[k] = v; return true; } });
  const pop = mk({ id: 'aidePop', closest(s) { return /aide-pop/.test(s) ? this : null; } });
  const decl = mk({ closest(s) { return /aide-decl/.test(s) ? this : null; } }); decl.attrs = { 'data-aide': 'manques_cumules', 'aria-expanded': 'false' };
  const decl2 = mk({ closest(s) { return /aide-decl/.test(s) ? this : null; } }); decl2.attrs = { 'data-aide': 'occurrence', 'data-aide-domaine': 'fdj', 'aria-expanded': 'false' };
  const dehors = mk({ closest() { return null; } });
  const doc = { addEventListener(t, f, cap) { ecoute[t].push({ f, cap: cap === true }); }, getElementById: (i) => (i === 'aidePop' && trace.cree ? pop : (i === 'urgencesSection' ? null : null)),
    createElement: () => { trace.cree = true; return mk({ closest: pop.closest }); }, body: { appendChild(x) { trace.cree = true; Object.assign(pop, x); } }, documentElement: { clientWidth: 375 }, fonts: null, querySelectorAll: () => [carte] };
  // `pop` : l'élément créé par la page devient le même objet (le faux document rend toujours `pop` ensuite)
  doc.createElement = () => { if (!trace.cree) { trace.cree = true; return pop; } return mk({ hidden: false, closest() { return null; } }); };
  const win = { addEventListener() {}, matchMedia: () => ({ matches: true }), innerHeight: 800, innerWidth: 375, location: { href: 'https://exemple.test/cockpit', set href(v) { trace.navigations.push(v); } } };
  const g = { document: doc, window: win, NexusDefinitions: M, location: win.location, ResizeObserver: undefined, Math, Number, String, Object, Array, console,
    ouvrirUrgence() { trace.navigations.push('ouvrirUrgence'); }, ouvrirGroupe() { trace.navigations.push('ouvrirGroupe'); }, allerA() { trace.navigations.push('allerA'); }, voirDetail() { trace.navigations.push('voirDetail'); } };
  const c = vm.createContext(g);
  const aide = ck.slice(ck.indexOf('    const aideDefinition ='), ck.indexOf('    const aidePastille ='));
  vm.runInContext(aide + bloc(ck) + '\nthis.__A = { ouvrirAide, fermerAide, etat: () => ({ ouverte: AIDE_OUVERTE, epinglee: AIDE_EPINGLEE }) };', c);
  // Écouteur « navigation » enregistré APRÈS ceux des bulles (comme le gestionnaire de clic de la page) : il ne doit jamais voir un clic sur un déclencheur.
  doc.addEventListener('click', (e) => { if (e.cible === decl || e.cible === decl2) trace.navigations.push('gestionnaire de clic de la page'); }, false);
  const envoyer = (type, cible, extra) => { const e = Object.assign({ type, target: cible, cible, key: null, relatedTarget: null, defaultPrevented: false, stoppee: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() { this.stoppee = true; } }, extra || {});
    const ls = ecoute[type].slice().sort((x, y) => (y.cap ? 1 : 0) - (x.cap ? 1 : 0)); for (const l of ls) { l.f(e); if (e.stoppee) break; } return e; };
  return { A: c.__A, trace, pop, decl, decl2, dehors, carte, envoyer, ecoute };
}
function gardeComportement(ck) {
  try {
    const t = banc(ck);
    // clic sur un déclencheur : la bulle s'ouvre avec le texte du module, rien d'autre ne se passe
    const e = t.envoyer('click', t.decl);
    const def = M.definition('manques_cumules');
    const ouvre = t.pop.hidden === false && t.decl.attrs['aria-expanded'] === 'true' && t.decl.attrs['aria-describedby'] === 'aidePop' && t.pop.children.length >= 2 && t.pop.children[0].textContent === def.libelle && t.pop.children[1].textContent === def.definition;
    const sansNavigation = t.trace.navigations.length === 0 && e.defaultPrevented === true && e.stoppee === true;
    const sansToucherLaCarte = t.trace.ecritCarte.length === 0;
    const epingle = t.A.etat().epinglee === true;
    // deuxième appui : fermeture ; Échap : fermeture et focus rendu ; appui extérieur : fermeture
    t.envoyer('click', t.decl); const ferme1 = t.pop.hidden === true && t.decl.attrs['aria-expanded'] === 'false';
    t.envoyer('click', t.decl2); const prec = t.pop.children.length === 2; // FDJ : définition générique seule, aucune précision
    t.envoyer('keydown', t.decl2, { key: 'Escape' }); const ferme2 = t.pop.hidden === true && t.trace.focus === t.decl2;
    t.envoyer('click', t.decl); t.envoyer('click', t.dehors); const ferme3 = t.pop.hidden === true;
    // survol (souris) : ouvre sans épingler, la sortie ferme ; le survol ne navigue pas
    t.envoyer('mouseover', t.decl); const survol = t.pop.hidden === false && t.A.etat().epinglee === false; t.envoyer('mouseout', t.decl, { relatedTarget: t.dehors }); const survolFerme = t.pop.hidden === true;
    // focus clavier : ouvre ; la perte de focus ferme
    t.envoyer('focusin', t.decl); const focus = t.pop.hidden === false; t.envoyer('focusout', t.decl, { relatedTarget: t.dehors }); const focusFerme = t.pop.hidden === true;
    return ouvre && sansNavigation && sansToucherLaCarte && epingle && ferme1 && prec && ferme2 && ferme3 && survol && survolFerme && focus && focusFerme && t.trace.navigations.length === 0;
  } catch (e) { console.error(e); return false; }
}
ok(gardeComportement(CK) === true, 'R8 et R9 : ouverture, épinglage, fermeture (appui, Échap, extérieur), survol et focus ; aucune navigation, aucune écriture sur la carte, aucune propagation du clic');
const MUT89 = [
  ['le clic de la bulle se propage au gestionnaire de la page (navigation)', (c) => c.replace('e.preventDefault(); e.stopImmediatePropagation(); if (AIDE_OUVERTE === d', 'e.preventDefault(); if (AIDE_OUVERTE === d')],
  ['le clic de la bulle ouvre la carte', (c) => c.replace('e.preventDefault(); e.stopImmediatePropagation(); if (AIDE_OUVERTE === d', "e.preventDefault(); e.stopImmediatePropagation(); ouvrirUrgence(d); if (AIDE_OUVERTE === d")],
  ['l\'ouverture de la bulle navigue', (c) => c.replace("d.setAttribute('aria-expanded', 'true'); d.setAttribute('aria-describedby', 'aidePop');", "d.setAttribute('aria-expanded', 'true'); d.setAttribute('aria-describedby', 'aidePop'); location.href = '/autre-page';")],
  ['l\'ouverture de la bulle écrit sur la carte', (c) => c.replace("p.style.left = Math.round(gauche) + 'px';", "document.querySelectorAll('.urg-carte')[0].style = 'margin-top:40px'; p.style.left = Math.round(gauche) + 'px';")],
  ['le clic ne prévient pas l\'action par défaut', (c) => c.replace('e.preventDefault(); e.stopImmediatePropagation(); if (AIDE_OUVERTE === d', 'e.stopImmediatePropagation(); if (AIDE_OUVERTE === d')],
  ['Échap ne ferme plus', (c) => c.replace("if (e.key === 'Escape' && AIDE_OUVERTE)", "if (e.key === 'Echap' && AIDE_OUVERTE)")],
  ['l\'appui extérieur ne ferme plus', (c) => c.replace("if (AIDE_OUVERTE && !(e.target.closest && e.target.closest('.aide-pop'))) fermerAide();", '')],
  ['le texte de la bulle n\'est pas celui du module', (c) => c.replace("q.textContent = x;", "q.textContent = x + ' (texte ajouté)';")],
  ['le survol épingle la bulle', (c) => c.replace("&& !AIDE_EPINGLEE) ouvrirAide(d, false); });\n      document.addEventListener('mouseout'", "&& !AIDE_EPINGLEE) ouvrirAide(d, true); });\n      document.addEventListener('mouseout'")],
];
for (const [lib, f] of MUT89) { const m = f(CK); ok(m !== CK, 'R8-R9 mutant appliqué : ' + lib); ok(gardeComportement(m) === false, 'R8-R9 mutant refusé : ' + lib); }
// Garde de forme : le corps d'ouvrirAide et des gestionnaires ne touche ni la navigation ni les cartes.
// reposerAides (lecture des positions par offset, écriture sur les seuls déclencheurs) est jugée à part : elle lit les cartes, elle ne les écrit pas.
const corps = (ck) => { const b = bloc(ck), i = b.indexOf('    function reposerAides'), j = b.indexOf('    (function brancherAides()'); return b.slice(0, i) + b.slice(j); };
const gardePose = (ck) => { const b = bloc(ck), i = b.indexOf('    function reposerAides'), j = b.indexOf('    (function brancherAides()'), s = b.slice(i, j); return !/\.style\.(?!left|top)|style\.(?:margin|transform|width|height)|innerHTML|classList|\.carte\.style|carte\.style/.test(s) && /d\.style\.left =/.test(s) && /d\.style\.top =/.test(s) && !/carte\.style|cell\.style/.test(s); };
const gardeForme = (ck) => { const s = corps(ck).replace(/^\s*\/\/.*$/gm, ''); return gardePose(ck) && !/location|history\.|window\.open|\.href|scrollIntoView|ouvrirUrgence|ouvrirGroupe|allerA|voirDetail|\.urg-carte|classList|\.click\(\)/.test(s) && /, true\);\s*\n\s*document\.addEventListener\('keydown'/.test(s); };
mutants('R9 forme du code des bulles (aucune navigation, aucun accès aux cartes, clic capté en capture)', CK, gardeForme, [
  ['un lien de navigation', (c) => c.replace("p.hidden = false;", "window.open('/x'); p.hidden = false;")],
  ['un accès aux cartes', (c) => c.replace("p.hidden = false;", "document.querySelectorAll('.urg-carte'); p.hidden = false;")],
  ['la pose écrit sur la carte', (c) => c.replace("d.style.left = Math.round(Math.min", "carte.style.marginTop = '4px'; d.style.left = Math.round(Math.min")],
  ['le clic n\'est plus capté en phase de capture', (c) => c.replace("fermerAide();\n      }, true);\n      document.addEventListener('keydown'", "fermerAide();\n      }, false);\n      document.addEventListener('keydown'")],
]);

// ---------------------------------------------------------------- R8, R10 : feuille de style (position fixe, cible de 44 px, jetons)
const css = (ck, sel) => Array.from(ck.matchAll(new RegExp('(?:^|\\n|\\} )\\s*' + sel.replace(/[.\\[\]]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))).map((m) => m[1]).join(';');
const px = (decls, p) => { const m = new RegExp('(?:^|[;\\s])' + p + ':\\s*(\\d+(?:\\.\\d+)?)px').exec(decls); return m ? Number(m[1]) : 0; };
const gardeStyle = (ck) => {
  const pop = css(ck, '.aide-pop'), dec = css(ck, '.aide-decl'), cell = css(ck, '.urg-cell'), pas = css(ck, '.aide-pastille');
  const bloc = [pop, dec, cell, pas, css(ck, '.aide-pop-titre'), css(ck, '.aide-decl:focus-visible')].join(';');
  return /position:fixed/.test(pop)                                   // la bulle ne prend aucune place : elle ne déplace jamais une carte
    && /position:absolute/.test(dec) && /position:relative/.test(cell)  // le déclencheur flotte au-dessus de la carte, il ne lui prend rien
    && px(dec, 'width') >= 44 && px(dec, 'height') >= 44 && px(dec, 'min-width') >= 44 && px(dec, 'min-height') >= 44   // cible tactile d'au moins 44 px
    && px(pas, 'width') <= 16 && px(pas, 'height') <= 16               // sans agrandir le pictogramme
    && !/#[0-9a-fA-F]{3,8}\b|rgb\(|rgba\((?!var)/.test(bloc.replace(/rgba\(var\(--shadow-rgb\),[0-9.]+\)/g, '')) && /var\(--t-/.test(pop)   // jetons seulement
    && /\.urg-montant-lib:has\(\.aide-pastille\), \.urg-occ:has\(\.aide-pastille\), \.urg-qui:has\(\.aide-pastille\)\{[^}]*min-height:22px/.test(ck)   // deux déclencheurs voisins ne se recouvrent pas : chaque centre reste sur son propre déclencheur
    && !/transition|animation|transform/.test(bloc);                    // aucun mouvement ajouté (R5-3 est un autre lot)
};
mutants('R8 R10 feuille de style des bulles', CK, gardeStyle, [
  ['la bulle prend de la place dans la carte (position statique)', (c) => c.replace('.aide-pop{position:fixed;', '.aide-pop{position:static;')],
  ['la bulle est dans le flux (relative)', (c) => c.replace('.aide-pop{position:fixed;', '.aide-pop{position:relative;')],
  ['cible tactile de 32 px de large', (c) => c.replace('.aide-decl{position:absolute; z-index:2; left:0; top:0; box-sizing:border-box; width:44px;', '.aide-decl{position:absolute; z-index:2; left:0; top:0; box-sizing:border-box; width:32px;')],
  ['cible tactile de 40 px de haut', (c) => c.replace('height:44px; min-width:44px; min-height:44px;', 'height:40px; min-width:44px; min-height:44px;')],
  ['cible tactile sans minimum', (c) => c.replace('min-width:44px; min-height:44px; margin:0; padding:0; border:0;', 'margin:0; padding:0; border:0;')],
  ['pictogramme agrandi pour atteindre 44 px', (c) => c.replace('.aide-pastille{display:inline-block; position:relative; flex:none; width:14px; height:14px;', '.aide-pastille{display:inline-block; position:relative; flex:none; width:44px; height:44px;')],
  ['couleur en dur dans la bulle', (c) => c.replace('background:var(--t-raised); color:var(--t-text); font:400 12px/1.4', 'background:#ffffff; color:var(--t-text); font:400 12px/1.4')],
  ['une animation ajoutée à la bulle', (c) => c.replace('.aide-pop[hidden]{display:none;}', '.aide-pop[hidden]{display:none;} .aide-pop{transition:opacity .3s;}')],
  ['les lignes à pictogramme perdent leur hauteur minimale (déclencheurs superposés)', (c) => c.replace('.urg-qui:has(.aide-pastille){display:flex; align-items:center; flex-wrap:wrap; min-height:22px;}', '.urg-qui:has(.aide-pastille){display:flex; align-items:center; flex-wrap:wrap;}')],
  ['le déclencheur dans le flux de la cellule', (c) => c.replace('.aide-decl{position:absolute;', '.aide-decl{position:relative;')],
]);
ok(/\.aide-decl:focus-visible\{outline:2px solid var\(--t-cyan\)/.test(CK), 'le déclencheur a un anneau de focus visible (jeton cyan)');

// ---------------------------------------------------------------- estampilles : tout script modifié est rebumpé sur TOUTES les pages qui le chargent
const pages = fs.readdirSync(ARBRE).filter((f) => /^NEXUS-.*\.html$/.test(f));
const chargeurs = pages.filter((p) => /nexus-risques-moteur\.js/.test(lire(p)));
ok(chargeurs.length === 7 && chargeurs.every((p) => /nexus-risques-moteur\.js\?v=[0-9A-Za-z_-]+"/.test(lire(p))), 'nexus-risques-moteur.js : les sept pages qui le chargent portent une estampille ?v= (sa valeur est posée par la construction : la CI teste l\'arbre construit, la source porte 20261216r51)');
// ---------------------------------------------------------------- R11 : garde générale (409#7789208816)
// Tout libellé d'état affiché dans une carte d'urgence qui a une entrée validée dans nexus-definitions.js porte sa bulle. Les libellés lus sont ceux que la page RENDUE affiche
// (vraie carteUrgence, vrai nexus-badge-etat.js, tous les états de nexus-etats-conseiller.js, tous les niveaux et domaines de signal), jamais une liste recopiée.
// Une carte n'est dispensée que lorsque la définition décrirait une AUTRE règle que celle qui produit le libellé ; elle ne doit alors porter AUCUNE bulle pour ce libellé.
const BADGE = lire('nexus-badge-etat.js'), ETATS = require(path.join(ARBRE, 'nexus-etats-conseiller.js'));
function apiReel(ck) {
  const g = {
    console, Number, String, Set, Date, Array, Object, Math, RegExp, isFinite, Map,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, head: { appendChild() {} }, createElement: () => ({ setAttribute() {}, appendChild() {}, style: {} }), createTextNode: () => ({}) },
    MOTEUR_LABEL: {}, NexusEtatsConseiller: ETATS, NexusDefinitions: M,
    NexusRisques: { domaineLabelSignal: (s) => s.domaine, sujetSignal: () => 'sujet fictif', genererPhraseContexte: () => 'contexte fictif', occurrencesAffichables: (s) => (s.domaine === 'fdj' ? Number((s.preuve || {}).nbOccurrencesFdj) || 0 : Number(s.recurrence_count) || 0) },
    NexusCycle: { etatSignal: () => null, etatDecision: () => null }, SOURCES_NON_LUES: new Set(), RISQUES_QUALIFIES_SITE: [], PLANS_ACTION: [],
    preuveAffichee: () => '', NexusConseillerDonnees: { dependancesAffichables: () => [] },
  };
  const c = vm.createContext(g); g.window = c;
  vm.runInContext(BADGE, c); vm.runInContext(lire('nexus-montant.js'), c);
  vm.runInContext(ck.slice(ck.indexOf("    const GROUPES = ['agir'"), ck.indexOf('    function renderSucces() {')) + '\nthis.__API = { carteUrgence, setCaisse(m) { CAISSE_PAR_AUDIT = m; } };', c);
  return c.__API;
}
const MOTEURS = ['caisse', 'stock', 'fdj', 'coach', 'commande_carburant', 'marge', 'advisor', 'rappel', 'dates_courtes'];
const DOMAINES = ['caisse', 'fdj', 'marge', 'carburant', 'inventaire', 'stock', 'equipe'];
const NIVEAUX = Object.keys(charger(MOT).NexusRisques.LABEL_NIVEAU);
function cartesRendues(ck) {
  const A = apiReel(ck), out = []; let k = 0;
  A.setCaisse(new Map([['A2', { date: '2026-12-14', quart: '2', cote_dominant: 'boutique', employee_id: null, employee_nom: null }]]));
  Object.keys(ETATS._ENTREES).forEach((etat) => MOTEURS.forEach((moteur) => {
    const h = A.carteUrgence({ p: { moteur, etat, auditId: 'A2', decision: 'Action fictive', candidate_id: 'c' + k, sources: [] }, i: k }, k++).carte;
    out.push({ moteur, etat, html: h });
  }));
  DOMAINES.forEach((domaine) => NIVEAUX.forEach((niveau) => [undefined, { soldeApresCompensationEur: -10 }].forEach((preuve) => {
    out.push({ domaine, niveau, html: A.carteUrgence({ s: sig(domaine, niveau, 50.5, preuve) }, k++).carte });
  })));
  return out;
}
const LIB = (() => { const m = new Map(); M.liste().filter((e) => !e.reserve).forEach((e) => { const l = e.libelle.toLowerCase(); m.set(l, (m.get(l) || []).concat(e.id)); }); return m; })();
const feuilles = (h) => { const b = boutonCarte(h).replace(/<svg[\s\S]*?<\/svg>/g, ''); return b.split(/<[^>]*>/).map((x) => x.replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean); };
const libelleDe = (t) => { const l = t.toLowerCase(); return (l in DISPENSES_NOMMEES) ? l : LIB.has(l) ? l : (/^\d+ occurrences?$/.test(l) ? 'occurrence' : null); };
// Dispenses nommées : « Manques FDJ cumulés » (409#7789787776) n'a pas de définition validée ; la bulle de caisse « Manques cumulés » y est interdite. La carte FDJ ne doit plus afficher « Manques cumulés ».
const DISPENSES_NOMMEES = { 'manques fdj cumulés': ['manques_cumules'] };
const dispense = (carte, l) => (l in DISPENSES_NOMMEES) || (l === 'critique' && carte.moteur !== undefined && carte.moteur !== 'caisse') || (l === 'rupture observée' && carte.moteur !== undefined && carte.moteur !== 'stock');
function fautesGarde(ck) {
  const fautes = []; let libellesVus = new Set();
  for (const carte of cartesRendues(ck)) {
    const poses = ids(carte.html), vus = new Set();
    for (const t of feuilles(carte.html)) {
      const l = libelleDe(t); if (!l) continue; vus.add(l); libellesVus.add(l);
      const attendus = LIB.get(l) || DISPENSES_NOMMEES[l];
      const portees = poses.filter((id) => attendus.includes(id));
      if (dispense(carte, l)) { if (portees.length) fautes.push('bulle posée sur « ' + t + ' » alors que sa définition décrit une autre règle (' + (carte.moteur || carte.domaine) + ')'); }
      else if (!portees.length) fautes.push('libellé « ' + t + ' » affiché sans sa bulle (' + (carte.moteur || carte.domaine) + ', ' + (carte.etat || carte.niveau) + ')');
    }
    poses.forEach((id) => { const e = M.liste().find((x) => x.id === id); if (!vus.has(e.libelle.toLowerCase()) && !(id === 'occurrence' && vus.has('occurrence'))) fautes.push('bulle « ' + id + ' » sans libellé affiché à côté'); });
  }
  // la garde lit bien des libellés rendus : elle doit en avoir rencontré plusieurs familles
  ['critique', 'rupture observée', 'risque avéré', 'anomalie', 'signal faible', 'exposition', 'manques cumulés', 'attribution individuelle non confirmée', 'occurrence'].forEach((l) => { if (!libellesVus.has(l)) fautes.push('libellé jamais rendu par le banc : ' + l); });
  return fautes;
}
const f0 = fautesGarde(CK);
ok(f0.length === 0, 'R11 : tout libellé affiché qui a une entrée validée porte sa bulle, et aucune bulle ne décrit une autre règle (cartes rendues : états x moteurs, domaines x niveaux)' + (f0.length ? ' : ' + f0.slice(0, 3).join(' ; ') : ''));
{ const A = apiReel(CK); A.setCaisse(new Map([['A2', { date: '2026-12-14', quart: '2', cote_dominant: 'boutique', employee_id: null, employee_nom: null }]]));
  const cr = A.carteUrgence({ p: { moteur: 'caisse', etat: '🔴 CRITIQUE', auditId: 'A2', decision: 'x', candidate_id: 'c', sources: [] }, i: 0 }, 0).carte;
  const st = A.carteUrgence({ p: { moteur: 'stock', etat: '📦 RUPTURE OBSERVÉE', decision: 'x', candidate_id: 'c', sources: [] }, i: 1 }, 1).carte;
  const fd = A.carteUrgence({ p: { moteur: 'fdj', etat: '🔴 CRITIQUE', decision: 'x', candidate_id: 'c', sources: [] }, i: 2 }, 2).carte;
  ok(JSON.stringify(ids(cr)) === JSON.stringify(['critique', 'attribution_non_confirmee']) && JSON.stringify(ids(st)) === JSON.stringify(['rupture_observee']) && ids(fd).length === 0, 'R11 : carte caisse « Critique » (bulle Critique), carte stock « Rupture observée » (bulle Rupture observée), « Critique » de la FDJ sans bulle de caisse'); }
const MUT11 = [
  ['« Critique » de la caisse sans bulle', (c) => c.replace("if (E.est(p.etat, 'critique') && p.moteur === 'caisse') return 'critique';", '')],
  ['« Rupture observée » du stock sans bulle', (c) => c.replace("if (p.moteur === 'stock' && E.cle(p.etat) === 'rupture_observee') return 'rupture_observee';", '')],
  ['« Critique » de tous les moteurs reçoit la bulle de la caisse', (c) => c.replace("E.est(p.etat, 'critique') && p.moteur === 'caisse'", "E.est(p.etat, 'critique')")],
  ['« Rupture observée » de tous les moteurs reçoit la bulle du stock', (c) => c.replace("p.moteur === 'stock' && E.cle(p.etat) === 'rupture_observee'", "E.cle(p.etat) === 'rupture_observee'")],
  ['bulle posée sans libellé (identifiant d état erroné)', (c) => c.replace("      return null;\n    };\n    function carteUrgence", "      if (E.est(p.etat, 'verifier')) return 'exposition';\n      return null;\n    };\n    function carteUrgence")],
  ['un libellé de définition validée affiché sans bulle (« Exposition » en intitulé)', (c) => c.replace("intitule = 'Écart constaté';", "intitule = 'Exposition';")],
  ['bulle du niveau retirée', (c) => c.replace('${aidePastille(ID_DEFINITION_NIVEAU[s.niveau])}', '')],
  ['bulle attribution retirée', (c) => c.replace("${quiNonConfirmee(p) ? aidePastille('attribution_non_confirmee') : ''}", '')],
  ['ancien libellé « Manques cumulés » sur la carte FDJ', (c) => c.replace("libMontant = 'Manques FDJ cumulés'; mentionMontant", "libMontant = 'Manques cumulés'; mentionMontant")],
  ['libellé « Manques FDJ cumulés » sur la carte caisse', (c) => c.replace("caisse: 'Manques cumulés'", "caisse: 'Manques FDJ cumulés'")],
  ['bulle « Manques cumulés » sur la FDJ', (c) => c.replace("aideMontant = s.domaine === 'caisse' ? aidePastille('manques_cumules') : '';", "aideMontant = aidePastille('manques_cumules');")],
];
for (const [lib, f] of MUT11) { const m = f(CK); ok(m !== CK, 'R11 mutant appliqué : ' + lib); ok(fautesGarde(m).length > 0, 'R11 mutant refusé : ' + lib); }

// Périmètre : seul le Cockpit charge le référentiel (Brief, Tempo, Optima : R5-2) ; Pulse garde « Risque avéré » comme libellé de nature de priorité, sans bulle (409#7781718962, 6) ; nexus-risques-donnees.js n'est pas chargé avec une nouvelle estampille ici.
const consommateurs = pages.filter((p) => /<script[^>]*src="nexus-definitions\.js/.test(lire(p)));
ok(consommateurs.length === 1 && consommateurs[0] === 'NEXUS-Cockpit-v2.html', 'seule la page Cockpit charge nexus-definitions.js (R5-1)');
ok(/risque_avere/.test(lire('nexus-pulse-priorites.js')) === /risque_avere/.test(lire('nexus-pulse-priorites.js')) && !/NexusDefinitions|aide-pastille/.test(lire('nexus-pulse-priorites.js')), 'Pulse : aucune bulle ni lecture du référentiel (« Risque avéré » y est une nature de priorité)');
console.log('\n' + n + ' épreuves');
