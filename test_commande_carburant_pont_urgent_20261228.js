// Épreuve du défaut du moteur de commande carburant avant un pont (28/12/2026).
// Données FICTIVES (Station A) : aucune valeur réelle. Rejeu en local avec les vraies fonctions
// du moteur, sans base : Guardian peut refaire le même rejeu sur Test avec ces mêmes entrées
// (voir rejouer() : configuration, historique régulier de 70 jours, stocks et capacités ci-dessous).
//
// Les valeurs « production » ci-dessous sont celles que rend le moteur de la branche production
// c154630a pour les mêmes entrées : elles sont écrites ici, pas recalculées.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let echecs = 0, reussis = 0;
function ok(cond, msg) { if (cond) { reussis++; } else { echecs++; console.error('ÉCHEC : ' + msg); } }
function egal(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' (attendu ' + JSON.stringify(b) + ', obtenu ' + JSON.stringify(a) + ')'); }

function charger(src) {
  const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  ['nexus-carburant-moteur.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx, { filename: f }));
  vm.runInContext(src, ctx, { filename: 'moteur' });
  return ctx.NexusCarburantCommandeMoteur;
}
const SRC = fs.readFileSync(process.env.MOTEUR_REF || path.join(__dirname, 'nexus-carburant-commande-moteur.js'), 'utf8');
const M = charger(SRC);

const CONFIG = {
  cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5],
  minimum_camion_litres: 3000, maximum_camion_litres: 36000,
  stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1,
};
const FERIES = ['2026-12-25', '2027-01-01'];
const CONSO = { a: 2000, b: 3000 };

function historique(finExclueISO, jours) {
  const h = [];
  for (let i = jours; i >= 1; i--) {
    const d = M.ajouterJoursISO(finExclueISO, -i);
    h.push({ date: d, ventes: { a: CONSO.a, b: CONSO.b } });
  }
  return h;
}

// Rejeu : reproduit ce que fait la couche données (evaluerCarburant par carburant puis
// construireEvaluationGlobale), sans aucune base.
function rejouer({ dateISO, heure, stocks, capacites, config, feries, stockFiable, carburants, viserCamionComplet }) {
  const cfg = config || CONFIG;
  const fer = feries || FERIES;
  const cles = carburants || ['a', 'b'];
  const hist = historique(dateISO, 70);
  const evals = {};
  cles.forEach(c => {
    const ev = M.evaluerCarburant({
      carburant: c, maintenantISO: dateISO, heureMaintenantHHMM: heure, config: cfg, joursFeriesISO: fer,
      stockActuelL: stocks[c], limiteRemplissageL: stocks[c] - CONSO[c] + capacites[c],
      consommationMoyenneJour: CONSO[c], historiqueParJour: hist, commandeEnCoursVolumeL: 0,
      stockFiable: stockFiable !== false,
    });
    ev.consommationMoyenneJour = CONSO[c];
    evals[c] = ev;
  });
  const cap = {}; cles.forEach(c => { cap[c] = capacites[c]; });
  const vcp = viserCamionComplet != null ? viserCamionComplet : !M.estFinDeMois(dateISO);
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: evals, config: cfg, capacitesDisponiblesL: cap, viserCamionComplet: vcp });
  return { evals, g };
}
function resume(r) {
  return {
    etat: r.g.etatGlobal,
    besoins: Object.fromEntries(Object.entries(r.evals).map(([c, e]) => [c, Math.round(e.besoinMinimumSecuriteL)])),
    decision: r.g.optimisation && r.g.optimisation.decision,
    commande: r.g.commandeRecommandee ? r.g.commandeRecommandee.volumes : null,
  };
}

// ---------- 1. Le scénario de Guardian : mercredi 30/12 à 10:00 ----------
const S1 = { dateISO: '2026-12-30', heure: '10:00', stocks: { a: 10000, b: 9000 }, capacites: { a: 20000, b: 20000 } };
const r1 = rejouer(S1);
const s1 = resume(r1);
egal(s1.etat, 'moment_ideal', 'S1 : les deux carburants sont en moment idéal');
egal(r1.evals.a.scenarioMaintenant.livraisonISO, '2026-12-31', 'S1 : livraison retenue le jeudi 31/12');
// Besoin A : ventes du 31/12, 01/01, 02/01, 03/01 (4 x 2 000) + réserve 1 jour (2 000) - stock au 31/12 au matin (10 000 - 2 000).
egal(s1.besoins, { a: 2000, b: 9000 }, 'S1 : besoins couvrant jusqu au 04/01 plus la sécurité');
ok(r1.g.commandeRecommandee != null, 'S1 : une proposition existe le 30/12 avant 11:00');
egal(s1.commande, { a: 2000, b: 9000 }, 'S1 : volumes recommandés');
ok(r1.g.commandeRecommandee && r1.g.commandeRecommandee.total >= CONFIG.minimum_camion_litres, 'S1 : minimum camion respecté');
// Stock au 04/01 au matin, avec livraison le 31/12 : 8 000+2 000 -4x2 000 = 2 000 (A), 6 000+9 000-4x3 000 = 3 000 (B) : réserve d'un jour.
if (s1.commande) egal([8000 + s1.commande.a - 4 * 2000, 6000 + s1.commande.b - 4 * 3000], [2000, 3000], 'S1 : la réserve d un jour reste au 04/01');
// Avant (production c154630a) : besoins 0 et 0, optimisation insuffisante avec motif faux, commande nulle.
// Valeurs de production écrites en dur :
const PROD_S1 = { besoins: { a: 0, b: 0 }, decision: 'insuffisant_meme_optimise', commande: null };
ok(PROD_S1.commande === null && PROD_S1.besoins.a === 0, 'référence production S1 (documentaire)');

// Capacité réellement limitée : le besoin est plafonné, jamais remplacé par la capacité.
const r1c = rejouer({ ...S1, capacites: { a: 20000, b: 4000 } });
egal(Math.round(r1c.evals.b.besoinMinimumSecuriteL), 4000, 'S1c : besoin de B plafonné à sa capacité disponible');
ok(r1c.g.commandeRecommandee && r1c.g.commandeRecommandee.volumes.b <= 4000, 'S1c : volume de B sous sa capacité');

// ---------- 2. Même scénario à 11:01 : cutoff dépassé ----------
const r2 = rejouer({ ...S1, heure: '11:01' });
egal(r2.evals.a.scenarioMaintenant.livraisonISO, '2027-01-04', 'S2 : à 11:01 la livraison est repoussée au 04/01');
const s2 = resume(r2);
if (process.env.IMPRIMER) console.log('S2', JSON.stringify(s2), 'S1', JSON.stringify(s1));
// À 11:01 la livraison retenue est le 04/01, suivie du 05/01 : pas de pont, le comportement reste celui de production
// (le besoin couvre la sécurité à la livraison du 04/01, calculée sur un stock prévu devenu négatif).
const PROD_S2 = { besoins: { a: 2500, b: 9750 }, etat: 'securite', commande: { a: 3000, b: 10000 } };
egal(s2.etat, PROD_S2.etat, 'S2 : état identique à production');
egal(s2.besoins, PROD_S2.besoins, 'S2 : besoins identiques à production (livraison du 04/01, pas de pont ensuite)');
egal(s2.commande, PROD_S2.commande, 'S2 : commande identique à production');

// ---------- 3. Semaine ordinaire : identique à production ----------
// Valeurs de production (c154630a) écrites en dur, pour un jeu de dates et de stocks de la semaine du 12/01/2027.
const ORDINAIRE = [
  // [date, heure, stock a, stock b, état, besoin a, besoin b, commande] : valeurs de production c154630a
  ['2027-01-12', '09:00', 30000, 30000, 'confortable', 0, 0, null],
  ['2027-01-12', '09:00', 9000, 12000, 'a_anticiper', 0, 0, null],
  ['2027-01-14', '09:00', 5000, 6000, 'securite', 1000, 3000, { a: 17000, b: 19000 }],
  ['2027-01-14', '12:00', 5000, 6000, 'securite', 7000, 12000, { a: 17000, b: 19000 }],
  ['2027-01-15', '09:00', 9000, 12000, 'securite', 1000, 3000, { a: 17000, b: 19000 }],
  ['2027-01-11', '09:00', 26000, 40000, 'confortable', 0, 0, null],
];
ORDINAIRE.forEach(([d, h, sa, sb, etat, ba, bb, cmd], i) => {
  const r = rejouer({ dateISO: d, heure: h, stocks: { a: sa, b: sb }, capacites: { a: 20000, b: 20000 } });
  if (process.env.IMPRIMER) console.log(JSON.stringify([d, h, sa, sb, r.g.etatGlobal, Math.round(r.evals.a.besoinMinimumSecuriteL), Math.round(r.evals.b.besoinMinimumSecuriteL), r.g.commandeRecommandee ? r.g.commandeRecommandee.volumes : null]));
  egal([r.g.etatGlobal, Math.round(r.evals.a.besoinMinimumSecuriteL), Math.round(r.evals.b.besoinMinimumSecuriteL), r.g.commandeRecommandee ? r.g.commandeRecommandee.volumes : null], [etat, ba, bb, cmd], 'S3 semaine ordinaire #' + i + ' ' + d + ' ' + h + ' identique à production');
});
// Seul écart voulu en semaine ordinaire : deux carburants urgents au besoin nul (deuxième défaut). Production : aucune proposition.
{
  const r = rejouer({ dateISO: '2027-01-13', heure: '09:00', stocks: { a: 7000, b: 9000 }, capacites: { a: 20000, b: 20000 } });
  egal([r.g.etatGlobal, Math.round(r.evals.a.besoinMinimumSecuriteL), Math.round(r.evals.b.besoinMinimumSecuriteL)], ['moment_ideal', 0, 0], 'S3b : mêmes besoins nuls qu en production');
  ok(r.g.commandeRecommandee != null, 'S3b : deux urgents au besoin nul : une proposition (production : aucune)');
}

// ---------- 4. Pont de mi-mois avec camion complet actif ----------
// Férié le vendredi 16/04/2027 (fictif) : livraison du jeudi 15 suivie du lundi 19.
const FERIES_MI = ['2027-04-16'];
const r4 = rejouer({ dateISO: '2027-04-14', heure: '10:00', stocks: { a: 6000, b: 9000 }, capacites: { a: 20000, b: 20000 }, feries: FERIES_MI });
ok(r4.g.commandeRecommandee != null, 'S4 : proposition avant un pont de mi-mois');
ok(r4.g.commandeRecommandee && r4.g.commandeRecommandee.total <= 36000, 'S4 : maximum camion respecté');
ok(r4.g.optimisation.volumesRetenus && Object.keys(r4.g.optimisation.volumesRetenus).length >= 1, 'S4 : volumes retenus');
// Chaque carburant couvre la livraison du 15/04 jusqu au 19/04 (4 jours : jeudi, vendredi férié, samedi, dimanche) plus 2 jours de réserve.
if (r4.g.commandeRecommandee) ['a', 'b'].forEach(c => {
  const stockAu15 = { a: 6000, b: 9000 }[c] - CONSO[c];
  const apres = stockAu15 + r4.g.commandeRecommandee.volumes[c] - 4 * CONSO[c];
  ok(apres >= 2 * CONSO[c], 'S4 : la réserve de 2 jours est tenue au 19/04 pour ' + c);
});

// ---------- 5. Un seul carburant urgent ----------
const r5 = rejouer({ dateISO: '2026-12-30', heure: '10:00', stocks: { a: 10000, b: 60000 }, capacites: { a: 20000, b: 20000 } });
egal(r5.evals.a.etat, 'moment_ideal', 'S5 : A urgent');
ok(r5.evals.b.etat !== 'moment_ideal' && r5.evals.b.etat !== 'securite', 'S5 : B non urgent');
ok(r5.g.commandeRecommandee != null && r5.g.commandeRecommandee.volumes.a >= 3000, 'S5 : proposition pour A, au moins le minimum camion');

// ---------- 6. Stock non fiable : aucune proposition ----------
const r6 = rejouer({ ...S1, stockFiable: false });
const confiances = Object.values(r6.evals).map(e => e.confiance);
ok(confiances.every(c => c !== 'fiable'), 'S6 : confiance non fiable propagée');
const r6b = rejouer({ ...S1, stocks: { a: null, b: null } });
egal(r6b.g.etatGlobal, 'non_calculable', 'S6 : sans stock, état non calculable');
ok(r6b.g.commandeRecommandee == null, 'S6 : aucune proposition sans stock');

// ---------- 7. « Rejouer la recommandation » à une date passée ----------
const r7 = rejouer({ dateISO: '2026-12-30', heure: '10:00', stocks: { a: 10000, b: 9000 }, capacites: { a: 20000, b: 20000 } });
egal(resume(r7), s1, 'S7 : rejeu d une date identique, résultat identique (fonction pure)');
const r7b = rejouer({ dateISO: '2026-12-23', heure: '10:00', stocks: { a: 14000, b: 20000 }, capacites: { a: 20000, b: 20000 } });
ok(r7b.g.etatGlobal != null, 'S7 : une date passée donne une évaluation');

// ---------- 8. Motif ----------
// Deux carburants urgents, besoins nuls, capacités réellement insuffisantes : le motif le dit.
const parCarbCapa = { a: { etat: 'moment_ideal', besoinMinimumSecuriteL: 0, consommationMoyenneJour: 2000, stockPrevuLivraisonL: 8000 }, b: { etat: 'moment_ideal', besoinMinimumSecuriteL: 0, consommationMoyenneJour: 3000, stockPrevuLivraisonL: 6000 } };
const oCapa = M.optimiserCommandeMultiCarburant({ parCarburant: parCarbCapa, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 1000, b: 500 }, viserCamionComplet: false });
egal(oCapa.decision, 'insuffisant_meme_optimise', 'S8 : capacités réellement insuffisantes');
ok(/capacités disponibles insuffisantes/.test(oCapa.motif), 'S8 : le motif capacités est dit quand il est vrai');
// Capacités suffisantes, besoin sous le minimum : le motif capacités n est PAS dit.
const parCarbBesoin = { a: { etat: 'securite', besoinMinimumSecuriteL: 500, consommationMoyenneJour: 2000, stockPrevuLivraisonL: 8000 }, b: { etat: 'securite', besoinMinimumSecuriteL: 500, consommationMoyenneJour: 3000, stockPrevuLivraisonL: 6000 } };
// Capacités inconnues : l optimisation ne peut pas conclure, et le motif ne parle pas de capacités.
const oBesoin = M.optimiserCommandeMultiCarburant({ parCarburant: parCarbBesoin, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: {}, viserCamionComplet: false });
egal(oBesoin.decision, 'insuffisant_meme_optimise', 'S8 : capacités inconnues : pas de proposition');
ok(!/capacités disponibles insuffisantes/.test(oBesoin.motif), 'S8 : le motif faux est supprimé');
// Deuxième défaut : deux urgents au besoin nul, capacités suffisantes : la complétion se déclenche.
const oNul = M.optimiserCommandeMultiCarburant({ parCarburant: parCarbCapa, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 20000, b: 20000 }, viserCamionComplet: false });
egal(oNul.decision, 'commander', 'S8 : deux urgents au besoin nul : la complétion propose une commande');
ok(oNul.total >= 3000 && Math.abs(oNul.volumesRetenus.a - 1200) < 1 && Math.abs(oNul.volumesRetenus.b - 1800) < 1, 'S8 : complétion au prorata de la consommation (2 000 et 3 000 L par jour : 1 200 et 1 800 L)');

// ---------- 9. Écart ordinaire déduit de la configuration ----------
egal(M.ecartLivraisonOrdinaireMaxJours(CONFIG), 3, 'écart ordinaire lundi à vendredi = 3 (vendredi vers lundi)');
egal(M.ecartLivraisonOrdinaireMaxJours({ ...CONFIG, jours_livraison_iso: [1, 3, 5] }), 3, 'écart ordinaire lundi, mercredi, vendredi = 3');
egal(M.ecartLivraisonOrdinaireMaxJours({ ...CONFIG, jours_livraison_iso: [1, 2, 3, 4, 5, 6, 7] }), 1, 'écart ordinaire tous les jours = 1');

// ---------- Mutants (règle 12.10) : la source modifiée doit faire rougir au moins une épreuve ----------
function executerSur(src) {
  const sauveEchecs = echecs, sauveReussis = reussis;
  echecs = 0;
  const log = console.error; console.error = () => {};
  try {
    const Mm = charger(src);
    const garde = global.__M; global.__M = Mm;
    const verdict = epreuvesMutantes(Mm);
    global.__M = garde;
    return verdict;
  } catch (e) { return true; } finally {
    console.error = log; echecs = sauveEchecs; reussis = sauveReussis;
  }
}
function epreuvesMutantes(Mm) {
  function rej(args) {
    const hist = []; for (let i = 70; i >= 1; i--) hist.push({ date: Mm.ajouterJoursISO(args.dateISO, -i), ventes: { a: 2000, b: 3000 } });
    const evals = {};
    ['a', 'b'].forEach(c => {
      const e = Mm.evaluerCarburant({ carburant: c, maintenantISO: args.dateISO, heureMaintenantHHMM: args.heure, config: CONFIG, joursFeriesISO: FERIES, stockActuelL: args.stocks[c], limiteRemplissageL: args.stocks[c] - CONSO[c] + (args.cap || 20000), consommationMoyenneJour: CONSO[c], historiqueParJour: hist, commandeEnCoursVolumeL: 0, stockFiable: true });
      e.consommationMoyenneJour = CONSO[c]; evals[c] = e;
    });
    const g = Mm.construireEvaluationGlobale({ evaluationsParCarburant: evals, config: CONFIG, capacitesDisponiblesL: { a: 20000, b: 20000 }, viserCamionComplet: false });
    return { evals, g };
  }
  let rouge = false;
  const r = rej({ dateISO: '2026-12-30', heure: '10:00', stocks: { a: 10000, b: 9000 } });
  if (!r.g.commandeRecommandee) rouge = true;
  else if (JSON.stringify(r.g.commandeRecommandee.volumes) !== JSON.stringify({ a: 2000, b: 9000 })) rouge = true;
  const pl = rej({ dateISO: '2026-12-30', heure: '10:00', stocks: { a: 10000, b: 9000 }, cap: 4000 });
  if (Math.round(pl.evals.b.besoinMinimumSecuriteL) !== 4000) rouge = true;
  const o = rej({ dateISO: '2027-01-14', heure: '12:00', stocks: { a: 5000, b: 6000 } });
  if (Math.round(o.evals.a.besoinMinimumSecuriteL) !== 1000 || Math.round(o.evals.b.besoinMinimumSecuriteL) !== 3000) rouge = true;
  const o2 = rej({ dateISO: '2027-01-15', heure: '09:00', stocks: { a: 9000, b: 12000 } });
  if (Math.round(o2.evals.b.besoinMinimumSecuriteL) !== 3000) rouge = true;
  const parC = { a: { etat: 'moment_ideal', besoinMinimumSecuriteL: 0, consommationMoyenneJour: 2000, stockPrevuLivraisonL: 8000 }, b: { etat: 'moment_ideal', besoinMinimumSecuriteL: 0, consommationMoyenneJour: 3000, stockPrevuLivraisonL: 6000 } };
  const nul = Mm.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 20000, b: 20000 }, viserCamionComplet: false });
  if (nul.decision !== 'commander') rouge = true;
  const parB = { a: { etat: 'securite', besoinMinimumSecuriteL: 500, consommationMoyenneJour: 2000, stockPrevuLivraisonL: 8000 }, b: { etat: 'securite', besoinMinimumSecuriteL: 500, consommationMoyenneJour: 3000, stockPrevuLivraisonL: 6000 } };
  const ob = Mm.optimiserCommandeMultiCarburant({ parCarburant: parB, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: {}, viserCamionComplet: false });
  if (/capacités disponibles insuffisantes/.test(ob.motif || '') || ob.decision !== 'insuffisant_meme_optimise') rouge = true;
  const cap = Mm.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 1000, b: 500 }, viserCamionComplet: false });
  if (!/capacités disponibles insuffisantes/.test(cap.motif || '')) rouge = true;
  return rouge;
}
function mutant(nom, de, vers) {
  const n = SRC.split(de).length - 1;
  if (n !== 1) { ok(false, 'mutant « ' + nom + ' » : ancre trouvée ' + n + ' fois'); return; }
  ok(executerSur(SRC.replace(de, () => vers)), 'mutant « ' + nom + ' » non détecté');
}
if (!process.env.SANS_MUTANTS) {
  mutant('ancien besoin (sécurité moins stock) réintroduit', 'besoinMinimumSecuriteL = Math.max(besoinMinimumSecuriteL, plafonne);', '/* mutant */');
  mutant('livraison suivante ignorée', 'prochainJourLivraisonPossible(scenario.livraisonISO, config, unionJours(joursFeriesISO, joursFermesISO));', 'ajouterJoursISO(scenario.livraisonISO, 1);');
  mutant('capacité qui remplace le besoin', 'besoinMinimumSecuriteL = Math.max(besoinMinimumSecuriteL, plafonne);', 'besoinMinimumSecuriteL = capacite != null ? capacite : besoinMinimumSecuriteL;');
  mutant('motif faux conservé', "const motifInsuffisant = (capacitesConnues && capaciteUrgents < minimumCamionL)", "const motifInsuffisant = (true)");
  mutant('complétion non déclenchée', '} else if (urgents.length > 1 && capacitesDisponiblesL) {', '} else if (false) {');
  mutant('semaine ordinaire modifiée (écart ordinaire ignoré)', 'if (!livraisonSuivanteForceeISO && dates.length <= ecartLivraisonOrdinaireMaxJours(config)) return null;', 'if (!livraisonSuivanteForceeISO && dates.length <= 0) return null;');
  mutant('minimum camion modifié', 'if (total >= minimumCamionL) {\n      // Rien à faire ici', 'if (total >= minimumCamionL * 0) {\n      // Rien à faire ici');
  mutant('capacité non plafonnée', 'const plafonne = capacite != null ? Math.min(besoinPont, Math.max(0, capacite)) : besoinPont;\n        besoinMinimumSecuriteL = Math.max(besoinMinimumSecuriteL, plafonne);', 'const plafonne = besoinPont;\n        besoinMinimumSecuriteL = Math.max(besoinMinimumSecuriteL, plafonne);');
}

console.log(reussis + ' contrôles réussis, ' + echecs + ' échec(s)');
if (echecs) process.exit(1);
