'use strict';
// COMMANDE-CARBURANT-PONTS (fiche #745) : dernier creneau avant un pont, fermetures exceptionnelles de la station.
// Regle 12.10 : regle, epreuve, mutants. Aucune base n'est jointe : le moteur et la couche de donnees sont executes dans vm,
// la migration est lue comme du texte. Les valeurs « production » ci-dessous ont ete CALCULEES avec le moteur de origin/production
// (35ae163b), jamais devinees. Stations et chiffres fictifs.
const fs = require('fs'), vm = require('vm'), path = require('path');
const RACINE = __dirname;
let ok = 0, ko = 0;
function verifier(nom, cond, detail) {
  if (cond) { ok++; } else { ko++; console.error('ECHEC : ' + nom + (detail ? ' : ' + detail : '')); }
}
function lire(f) { return fs.readFileSync(path.join(RACINE, f), 'utf8'); }
function contexte() { const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx); return ctx; }
function chargerMoteur(transformer) {
  const ctx = contexte();
  for (const f of ['nexus-carburant-moteur.js', 'nexus-carburant-commande-moteur.js']) {
    let src = lire(f);
    if (transformer && f === 'nexus-carburant-commande-moteur.js') src = transformer(src);
    vm.runInContext(src, ctx, { filename: f });
  }
  return ctx.NexusCarburantCommandeMoteur;
}
function chargerDonnees(transformer) {
  const ctx = contexte();
  let src = lire('nexus-carburant-commande-donnees-core.js');
  if (transformer) src = transformer(src);
  vm.runInContext(src, ctx, { filename: 'donnees-core' });
  return ctx.NexusCarburantCommandeDonnees;
}
function muter(src, avant, apres) {
  const n = src.split(avant).length - 1;
  if (n !== 1) throw new Error('ancre de mutant trouvee ' + n + ' fois : ' + avant.slice(0, 60));
  return src.replace(avant, () => apres);
}

let M = null;
// ---- DEBUT-REJEU
const CFG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 3000, maximum_camion_litres: 36000, stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1 };
const FERIES = ['2026-11-01', '2026-11-11', '2026-12-25', '2027-01-01', '2027-04-05'];
const BASE = { go: { sem: 4000, sam: 3000, dim: 2200, fer: 2500 }, sp95: { sem: 3000, sam: 2600, dim: 2000, fer: 2200 } };
function ventesJour(c, d) {
  const dow = M.jourSemaineIso(d);
  if (FERIES.includes(d)) return BASE[c].fer;
  return dow <= 5 ? BASE[c].sem + ((d.charCodeAt(9) % 3) - 1) * 100 : dow === 6 ? BASE[c].sam : BASE[c].dim;
}
function historiqueAvant(dateISO) {
  const h = []; for (let d = M.ajouterJoursISO(dateISO, -70); d < dateISO; d = M.ajouterJoursISO(d, 1)) h.push({ date: d, ventes: { go: ventesJour('go', d), sp95: ventesJour('sp95', d) } });
  return h;
}
const LIMITE = { go: 40000, sp95: 30000 };
// Un cas = { jours: [dates], stock: {go, sp95}, cfg, fermes, limite }. Retourne, par jour, l'etat de chaque carburant, la commande et le besoin.
function rejouerJours(cas) {
  const stock = { ...cas.stock }; const sortie = [];
  const cfg = cas.cfg || CFG; const limite = cas.limite || LIMITE;
  for (const d of cas.jours) {
    const hist = historiqueAvant(cas.jours[0]).concat(cas.jours.filter(x => x < d).map(x => ({ date: x, ventes: { go: ventesJour('go', x), sp95: ventesJour('sp95', x) } })));
    const evals = {};
    for (const c of ['go', 'sp95']) {
      const recents = hist.filter(h => h.date < d).slice(-14);
      const cm = recents.reduce((s, h) => s + h.ventes[c], 0) / 14;
      const args = { carburant: c, maintenantISO: d, heureMaintenantHHMM: '08:00', config: cfg, joursFeriesISO: FERIES, stockActuelL: stock[c], limiteRemplissageL: limite[c], consommationMoyenneJour: cm, historiqueParJour: hist, commandeEnCoursVolumeL: 0, stockFiable: true };
      if (cas.fermes) args.joursFermesISO = cas.fermes;
      evals[c] = M.evaluerCarburant(args); evals[c].consommationMoyenneJour = cm;
    }
    const cap = {}; for (const c in evals) cap[c] = evals[c].capaciteDisponibleL;
    const g = M.construireEvaluationGlobale({ evaluationsParCarburant: evals, config: cfg, capacitesDisponiblesL: cap, viserCamionComplet: !M.estFinDeMois(d) });
    sortie.push({ d, etatGlobal: g.etatGlobal, cmd: g.commandeRecommandee ? g.commandeRecommandee.volumes : null,
      go: evals.go.etat, sp95: evals.sp95.etat, besoinGo: evals.go.besoinMinimumSecuriteL, besoinSp95: evals.sp95.besoinMinimumSecuriteL,
      pont: evals.go.avantPont || null, pontSp95: evals.sp95.avantPont || null });
    for (const c of ['go', 'sp95']) stock[c] -= ventesJour(c, d);
  }
  return sortie;
}
const SEM = { jours: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'], stock: { go: 20000, sp95: 15000 } };
const CAS = {
  semaine_sans_ferie_N3: { ...SEM, cfg: { ...CFG, jours_sans_livraison_pont_min: 3 } },
  semaine_sans_ferie_sans_N: { ...SEM },
  semaine_mars_sans_ferie_N3: { jours: ['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12'], stock: { go: 12000, sp95: 9000 }, cfg: { ...CFG, jours_sans_livraison_pont_min: 3 } },
  rejeu_28_12_sans_N: { jours: ['2026-12-28', '2026-12-29', '2026-12-30'], stock: { go: 20000, sp95: 15000 } },
};
// ---- FIN-REJEU

const ATTENDU_PROD = {
 "semaine_sans_ferie_N3": [
  {
   "d": "2026-12-07",
   "etatGlobal": "a_anticiper",
   "cmd": null,
   "go": "a_anticiper",
   "sp95": "a_anticiper",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-08",
   "etatGlobal": "a_anticiper",
   "cmd": null,
   "go": "a_anticiper",
   "sp95": "a_anticiper",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-09",
   "etatGlobal": "moment_ideal",
   "cmd": {
    "go": 32000,
    "sp95": 4000
   },
   "go": "moment_ideal",
   "sp95": "moment_ideal",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-10",
   "etatGlobal": "securite",
   "cmd": {
    "go": 33000,
    "sp95": 3000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 3271.4285714285716,
   "besoinSp95": 2671.4285714285716,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-11",
   "etatGlobal": "securite",
   "cmd": {
    "go": 25000,
    "sp95": 11000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 12421.428571428572,
   "besoinSp95": 10171.428571428572,
   "pont": null,
   "pontSp95": null
  }
 ],
 "semaine_sans_ferie_sans_N": [
  {
   "d": "2026-12-07",
   "etatGlobal": "a_anticiper",
   "cmd": null,
   "go": "a_anticiper",
   "sp95": "a_anticiper",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-08",
   "etatGlobal": "a_anticiper",
   "cmd": null,
   "go": "a_anticiper",
   "sp95": "a_anticiper",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-09",
   "etatGlobal": "moment_ideal",
   "cmd": {
    "go": 32000,
    "sp95": 4000
   },
   "go": "moment_ideal",
   "sp95": "moment_ideal",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-10",
   "etatGlobal": "securite",
   "cmd": {
    "go": 33000,
    "sp95": 3000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 3271.4285714285716,
   "besoinSp95": 2671.4285714285716,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-11",
   "etatGlobal": "securite",
   "cmd": {
    "go": 25000,
    "sp95": 11000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 12421.428571428572,
   "besoinSp95": 10171.428571428572,
   "pont": null,
   "pontSp95": null
  }
 ],
 "semaine_mars_sans_ferie_N3": [
  {
   "d": "2027-03-08",
   "etatGlobal": "moment_ideal",
   "cmd": {
    "go": 32000,
    "sp95": 4000
   },
   "go": "moment_ideal",
   "sp95": "moment_ideal",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2027-03-09",
   "etatGlobal": "securite",
   "cmd": {
    "go": 33000,
    "sp95": 3000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 3414.2857142857147,
   "besoinSp95": 2814.2857142857147,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2027-03-10",
   "etatGlobal": "securite",
   "cmd": {
    "go": 30000,
    "sp95": 6000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 7214.285714285715,
   "besoinSp95": 5614.285714285715,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2027-03-11",
   "etatGlobal": "securite",
   "cmd": {
    "go": 27000,
    "sp95": 9000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 11200,
   "besoinSp95": 8600,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2027-03-12",
   "etatGlobal": "securite",
   "cmd": {
    "go": 19000,
    "sp95": 17000
   },
   "go": "securite",
   "sp95": "securite",
   "besoinGo": 20385.714285714286,
   "besoinSp95": 16185.714285714286,
   "pont": null,
   "pontSp95": null
  }
 ],
 "rejeu_28_12_sans_N": [
  {
   "d": "2026-12-28",
   "etatGlobal": "a_anticiper",
   "cmd": null,
   "go": "a_anticiper",
   "sp95": "a_anticiper",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-29",
   "etatGlobal": "a_anticiper",
   "cmd": null,
   "go": "a_anticiper",
   "sp95": "a_anticiper",
   "besoinGo": 0,
   "besoinSp95": 0,
   "pont": null,
   "pontSp95": null
  },
  {
   "d": "2026-12-30",
   "etatGlobal": "moment_ideal",
   "cmd": {
    "go": 7000,
    "sp95": 6000
   },
   "go": "moment_ideal",
   "sp95": "moment_ideal",
   "besoinGo": 7392.857142857143,
   "besoinSp95": 6742.857142857143,
   "pont": null,
   "pontSp95": null
  }
 ]
};

function resume(l) { return JSON.stringify(l.map(x => ({ d: x.d, etatGlobal: x.etatGlobal, cmd: x.cmd, go: x.go, sp95: x.sp95, besoinGo: x.besoinGo, besoinSp95: x.besoinSp95 }))); }
function resumeProd(l) { return JSON.stringify(l.map(x => ({ d: x.d, etatGlobal: x.etatGlobal, cmd: x.cmd, go: x.go, sp95: x.sp95, besoinGo: x.besoinGo, besoinSp95: x.besoinSp95 }))); }

// Toutes les epreuves, rejouables sur un moteur et une couche de donnees donnes (les mutants rejouent la meme fonction).
function epreuves(Mx, Dx, nomMutant) {
  M = Mx; const resultats = []; const ko0 = ko;
  const t = (nom, cond, detail) => { if (nomMutant) { if (!cond) resultats.push(nom); } else verifier(nom, cond, detail); };

  // 1. Rejeu du 28/12 : annonce le 28, anticipation le 29 (besoin positif), dernier creneau le 30 ; sans parametre = production.
  const cfgN = { ...CFG, jours_sans_livraison_pont_min: 3 };
  const rj = rejouerJours({ jours: ['2026-12-28', '2026-12-29', '2026-12-30'], stock: { go: 20000, sp95: 15000 }, cfg: cfgN });
  t('28/12 : annonce du pont sans anticipation', rj[0].pont && rj[0].pont.dernierJourCommandeISO === '2026-12-30' && rj[0].pont.jourConseilleISO === '2026-12-29' && rj[0].pont.livraisonApresPontISO === '2027-01-04' && rj[0].pont.anticipation === false && rj[0].go === 'a_anticiper' && rj[0].cmd === null);
  t('29/12 : anticipation d un jour, besoin de pont positif', rj[1].pont && rj[1].pont.anticipation === true && rj[1].pont.besoinPontL > 0 && rj[1].go === 'moment_ideal' && rj[1].cmd && rj[1].cmd.go > 0 && rj[1].cmd.sp95 > 0, JSON.stringify(rj[1].cmd));
  t('29/12 : la livraison du jour conseille est celle de mercredi 30', rj[1].pont && rj[1].pont.livraisonConseilleeISO === '2026-12-30' && rj[1].pont.livraisonDernierISO === '2026-12-31');
  t('30/12 : dernier creneau, pas de jour conseille', rj[2].pont && rj[2].pont.dernierJourCommandeISO === '2026-12-30' && rj[2].pont.jourConseilleISO === null && rj[2].pont.anticipation === false);
  const sansN = rejouerJours(CAS.rejeu_28_12_sans_N);
  t('28/12 sans parametre : identique a la production', resume(sansN) === resumeProd(ATTENDU_PROD.rejeu_28_12_sans_N));
  t('28/12 sans parametre : aucune annonce de pont', sansN.every(x => x.pont === null));
  t('30/12 sans parametre : le besoin de pont de #747 est conserve (7 000 L GO)', sansN[2].cmd && sansN[2].cmd.go === 7000 && sansN[2].cmd.sp95 === 6000);

  // 2. Semaine sans ferie : identique a la production, avec et sans parametre.
  t('semaine sans ferie avec parametre : identique a la production', resume(rejouerJours(CAS.semaine_sans_ferie_N3)) === resumeProd(ATTENDU_PROD.semaine_sans_ferie_N3));
  t('semaine sans ferie sans parametre : identique a la production', resume(rejouerJours(CAS.semaine_sans_ferie_sans_N)) === resumeProd(ATTENDU_PROD.semaine_sans_ferie_sans_N));
  t('semaine de mars sans ferie avec parametre : identique a la production', resume(rejouerJours(CAS.semaine_mars_sans_ferie_N3)) === resumeProd(ATTENDU_PROD.semaine_mars_sans_ferie_N3));
  t('semaine ordinaire : aucune annonce de pont', rejouerJours(CAS.semaine_sans_ferie_N3).every(x => x.pont === null));

  // 3. Parametre : absent, nul, negatif, texte, decimal = regle eteinte ; 1 et 2 declenchent aussi les week-ends.
  for (const v of [undefined, null, 0, -1, '3', 2.5, NaN]) {
    t('parametre ' + String(v) + ' : regle eteinte', M.creneauAvantPont({ dateEffectiveISO: '2026-12-28', config: { ...CFG, jours_sans_livraison_pont_min: v }, joursFeriesISO: FERIES }) === null);
  }
  t('parametre 3 : pont du 01/01', (M.creneauAvantPont({ dateEffectiveISO: '2026-12-28', config: cfgN, joursFeriesISO: FERIES }) || {}).livraisonApresPontISO === '2027-01-04');
  t('parametre 2 : chaque week-end est un pont', (M.creneauAvantPont({ dateEffectiveISO: '2026-12-07', config: { ...CFG, jours_sans_livraison_pont_min: 2 }, joursFeriesISO: FERIES }) || {}).livraisonDernierISO === '2026-12-11');
  t('parametre 4 : le pont de 3 jours n est plus un pont', M.creneauAvantPont({ dateEffectiveISO: '2026-12-28', config: { ...CFG, jours_sans_livraison_pont_min: 4 }, joursFeriesISO: FERIES }) === null);

  // 4. Fermeture d un jour ordinaire : prevision 0, ni commande ni livraison ce jour.
  const f1 = M.calculerFenetreLivraison({ dateCommandeISO: '2027-01-05', heureCommandeHHMM: '08:00', config: CFG, joursFeriesISO: FERIES });
  const f2 = M.calculerFenetreLivraison({ dateCommandeISO: '2027-01-05', heureCommandeHHMM: '08:00', config: CFG, joursFeriesISO: FERIES, joursFermesISO: ['2027-01-06'] });
  t('sans fermeture : commande mardi, livraison mercredi', f1.livraisonISO === '2027-01-06');
  t('fermeture du mercredi : livraison jeudi', f2.livraisonISO === '2027-01-07');
  const f3 = M.calculerFenetreLivraison({ dateCommandeISO: '2027-01-05', heureCommandeHHMM: '08:00', config: CFG, joursFeriesISO: FERIES, joursFermesISO: ['2027-01-05'] });
  t('fermeture du jour de commande : commande reportee au lendemain, livraison jeudi', f3.dateEffective === '2027-01-06' && f3.livraisonISO === '2027-01-07' && f3.motifNonCommandable === 'jour_non_commandable', JSON.stringify(f3));
  const hist = historiqueAvant('2027-01-04');
  const pOuvert = M.prevoirConsommationFenetre({ historiqueParJour: hist, carburant: 'go', datesCiblesISO: ['2027-01-05', '2027-01-06'], joursFeriesISO: FERIES });
  const pFerme = M.prevoirConsommationFenetre({ historiqueParJour: hist, carburant: 'go', datesCiblesISO: ['2027-01-05', '2027-01-06'], joursFeriesISO: FERIES, joursFermesISO: ['2027-01-06'] });
  const totOuvert = JSON.stringify(pOuvert), totFerme = JSON.stringify(pFerme);
  t('prevision : la fermeture retire le jour de la fenetre', totOuvert !== totFerme, totFerme);
  const lecture = (p) => (p && p.total);
  t('prevision : la fermeture vaut 0 L de plus', lecture(pFerme) != null && lecture(pOuvert) != null && lecture(pOuvert) - lecture(pFerme) > 3000, totOuvert + ' / ' + totFerme);

  // 5. Fermeture sur le jour de livraison prevu.
  const f4 = M.calculerFenetreLivraison({ dateCommandeISO: '2026-12-28', heureCommandeHHMM: '08:00', config: CFG, joursFeriesISO: FERIES });
  const f5 = M.calculerFenetreLivraison({ dateCommandeISO: '2026-12-28', heureCommandeHHMM: '08:00', config: CFG, joursFeriesISO: FERIES, joursFermesISO: ['2026-12-29'] });
  t('livraison prevue mardi 29', f4.livraisonISO === '2026-12-29');
  t('fermeture du jour de livraison prevu : livraison mercredi 30', f5.livraisonISO === '2026-12-30');
  t('liste de fermetures vide : identique', JSON.stringify(M.calculerFenetreLivraison({ dateCommandeISO: '2026-12-28', heureCommandeHHMM: '08:00', config: CFG, joursFeriesISO: FERIES, joursFermesISO: [] })) === JSON.stringify(f4));

  // 6. Un pont ne vient pas que d un ferie : une fermeture de deux jours cree un dernier creneau.
  const cr = M.creneauAvantPont({ dateEffectiveISO: '2027-03-29', config: cfgN, joursFeriesISO: FERIES, joursFermesISO: ['2027-04-01', '2027-04-02'] });
  t('fin de mois : fermeture jeudi et vendredi, dernier creneau mercredi 31', cr && cr.livraisonDernierISO === '2027-03-31' && cr.livraisonApresPontISO === '2027-04-06' && cr.joursSansLivraison === 5, JSON.stringify(cr));
  t('fin de mois : le dernier creneau reste un jour de commande valide', cr && cr.dernierJourCommandeISO === '2027-03-30');
  const crP = M.creneauAvantPont({ dateEffectiveISO: '2027-03-29', config: cfgN, joursFeriesISO: FERIES });
  t('lundi de Paques 2027 : dernier creneau vendredi 2 avril', crP && crP.livraisonDernierISO === '2027-04-02' && crP.livraisonApresPontISO === '2027-04-06');
  const rm = rejouerJours({ jours: ['2027-03-29', '2027-03-30'], stock: { go: 9000, sp95: 7000 }, cfg: cfgN, fermes: ['2027-04-01', '2027-04-02'] });
  t('pont de fin de mois : la fenetre de reserve de fin de mois est conservee (pontDeMois lu par le moteur)', rm.length === 2 && rm[0].pont && rm[0].pont.livraisonApresPontISO === '2027-04-06');

  // 7. Besoin nul : le stock est confortable, rien n est anticipe et l etat est celui de la production.
  const confortable = rejouerJours({ jours: ['2026-12-29'], stock: { go: 38000, sp95: 28000 }, cfg: cfgN });
  const confortableProd = rejouerJours({ jours: ['2026-12-29'], stock: { go: 38000, sp95: 28000 }, cfg: CFG });
  t('besoin de pont nul : aucune anticipation', confortable[0].pont && confortable[0].pont.anticipation === false && confortable[0].go !== 'moment_ideal');
  t('besoin de pont nul : meme etat et meme commande que sans parametre', resume(confortable) === resume(confortableProd));

  // 8. Plafonds : la capacite disponible borne le besoin de pont.
  const libre = rejouerJours({ jours: ['2026-12-29'], stock: { go: 16000, sp95: 12000 }, cfg: cfgN });
  const serre = rejouerJours({ jours: ['2026-12-29'], stock: { go: 16000, sp95: 12000 }, cfg: cfgN, limite: { go: 16800, sp95: 30000 } });
  t('plafond : le besoin anticipe ne depasse pas la capacite disponible', libre[0].pont && libre[0].pont.anticipation === true && serre[0].besoinGo != null, 'besoinGo ' + serre[0].besoinGo);
  t('plafond : sans limite serree le besoin est plus grand', libre[0].besoinGo > serre[0].besoinGo, libre[0].besoinGo + ' / ' + serre[0].besoinGo);

  // 9. Fermeture saisie dans le rejeu complet : prevision a 0 L le 01/01, besoin de pont plus bas qu avec le ferie seul.
  const avecF = rejouerJours({ jours: ['2026-12-29'], stock: { go: 16000, sp95: 12000 }, cfg: cfgN, fermes: ['2027-01-01'] });
  t('fermeture du 01/01 : le besoin de pont tient compte des 0 L', avecF[0].besoinGo < libre[0].besoinGo, avecF[0].besoinGo + ' / ' + libre[0].besoinGo);

  // 10. Couche de donnees : developper, annuler, passe/futur, repli silencieux.
  if (Dx) {
    const lignes = [
      { id: 'a', date_debut: '2027-01-01', date_fin: '2027-01-01', motif: 'ferie', annule_de: null },
      { id: 'b', date_debut: '2027-02-15', date_fin: '2027-02-16', motif: 'travaux', annule_de: null },
      { id: 'c', date_debut: '2027-02-15', date_fin: '2027-02-16', motif: 'travaux', annule_de: 'b' },
      { id: 'd', date_debut: '2026-12-10', date_fin: '2026-12-12', motif: 'inventaire', annule_de: null },
      { id: 'e', date_debut: '2026-10-01', date_fin: '2026-10-02', motif: 'autre', annule_de: null },
    ];
    const dev = Dx.developperFermetures(lignes, '2026-12-28');
    t('fermeture annulee par une ligne qui la designe : retiree', !dev.aVenir.includes('2027-02-15') && !dev.aVenir.includes('2027-02-16'), JSON.stringify(dev));
    t('fermeture active a venir : retenue', JSON.stringify(dev.aVenir) === JSON.stringify(['2027-01-01']), JSON.stringify(dev.aVenir));
    t('fermeture passee de moins de 31 jours : en lecture seule, pas dans l avenir', JSON.stringify(dev.passees) === JSON.stringify(['2026-12-10', '2026-12-11', '2026-12-12']), JSON.stringify(dev.passees));
    t('fermeture passee de plus de 31 jours : ignoree', !dev.passees.includes('2026-10-01'));
    const client = (reponse) => ({ from: () => ({ select: () => ({ eq: () => (typeof reponse === 'function' ? reponse() : Promise.resolve(reponse)) }) }) });
    const essayer = async (f) => { try { return await f(); } catch (e) { return 'EXCEPTION'; } };
    return Promise.all([
      essayer(() => Dx.chargerFermetures(client({ data: null, error: { message: 'relation "station_fermetures" does not exist', code: '42P01' } }), 'S', '2026-12-28')),
      essayer(() => Dx.chargerFermetures(client(() => { throw new Error('reseau'); }), 'S', '2026-12-28')),
      essayer(() => Dx.chargerFermetures(client(() => Promise.reject(new Error('refus'))), 'S', '2026-12-28')),
      essayer(() => Dx.chargerFermetures(client({ data: lignes, error: null }), 'S', '2026-12-28')),
    ]).then(([absente, jette, rejette, bonne]) => {
      t('table absente : aucune fermeture, aucun plantage', JSON.stringify(absente) === JSON.stringify({ aVenir: [], passees: [] }));
      t('exception synchrone : aucune fermeture', JSON.stringify(jette) === JSON.stringify({ aVenir: [], passees: [] }));
      t('promesse rejetee : aucune fermeture', JSON.stringify(rejette) === JSON.stringify({ aVenir: [], passees: [] }));
      t('lecture normale : fermeture a venir lue', bonne.aVenir.length === 1 && bonne.aVenir[0] === '2027-01-01');
      return nomMutant ? resultats : null;
    });
  }
  return Promise.resolve(nomMutant ? resultats : null);
}

// ---- Migration : lecture statique (aucune base). Les mutants alterent le texte et doivent rougir cette fonction.
function controlerMigration(sql, retour, nomMutant) {
  const res = []; const t = (nom, cond) => { if (nomMutant) { if (!cond) res.push(nom); } else verifier(nom, cond); };
  const nue = sql.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
  t('migration : aucune fonction SECURITY DEFINER', !/security\s+definer/i.test(nue));
  t('migration : deux fonctions SECURITY INVOKER', (nue.match(/security\s+invoker/gi) || []).length === 2);
  t('migration : search_path epingle sur les deux fonctions', (nue.match(/set\s+search_path\s*=\s*public,\s*pg_temp/gi) || []).length === 2);
  t('migration : RLS activee et forcee', /enable\s+row\s+level\s+security/i.test(nue) && /force\s+row\s+level\s+security/i.test(nue));
  t('migration : tout retire a anon, public, authenticated, service_role sur la table', /revoke\s+all\s+on\s+public\.station_fermetures\s+from\s+anon,\s*public,\s*authenticated,\s*service_role/i.test(nue));
  t('migration : seuls select et insert sont rendus (ni update, ni delete, ni truncate)', /grant\s+select,\s*insert\s+on\s+public\.station_fermetures\s+to\s+authenticated,\s*service_role/i.test(nue) && !/grant\s+(?:[^;]*\b)?(update|delete|truncate|all)\b[^;]*on\s+public\.station_fermetures/i.test(nue));
  t('migration : aucune politique update ni delete', !/create\s+policy[^;]*for\s+(update|delete|all)\b/i.test(nue));
  t('migration : insertion reservee a manager et gerant, lue cote serveur', /current_employee_role\(\)\)\s*=\s*any\s*\(array\['manager',\s*'gerant'\]\)/i.test(nue));
  t('migration : les deux fonctions verifient le role', (nue.match(/current_employee_role\(\)\s*=\s*any\s*\(array\['manager',\s*'gerant'\]\)/gi) || []).length === 2);
  t('migration : revoke explicite sur les fonctions, anon nomme', /revoke\s+all\s+on\s+function\s+public\.carburant_fermeture_poser\(date,\s*date,\s*text,\s*text\)\s+from\s+public,\s*anon,\s*authenticated,\s*service_role/i.test(nue) && /revoke\s+all\s+on\s+function\s+public\.carburant_fermeture_annuler\(uuid,\s*text\)\s+from\s+public,\s*anon,\s*authenticated,\s*service_role/i.test(nue));
  t('migration : execute rendu a authenticated seul', /grant\s+execute\s+on\s+function\s+public\.carburant_fermeture_poser\(date,\s*date,\s*text,\s*text\)\s+to\s+authenticated;/i.test(nue) && /grant\s+execute\s+on\s+function\s+public\.carburant_fermeture_annuler\(uuid,\s*text\)\s+to\s+authenticated;/i.test(nue) && !/grant\s+execute[^;]*(\banon\b|\bto\s+public\b)/i.test(nue));
  t('migration : verifie auth.uid()', (nue.match(/auth\.uid\(\)\s+is\s+null/gi) || []).length === 2);
  t('migration : passe limite a 31 jours', /p_debut\s*<\s*current_date\s*-\s*31/i.test(nue));
  t('migration : periode de 31 jours au plus', /date_fin\s*-\s*date_debut\s*<=\s*30/i.test(nue) && /p_fin\s*-\s*p_debut\s*>\s*30/i.test(nue));
  t('migration : annulation par ligne, une seule par fermeture', /create\s+unique\s+index[^;]*station_fermetures_annulation_uq[^;]*\(annule_de\)\s+where\s+annule_de\s+is\s+not\s+null/i.test(nue));
  t('migration : aucun delete ni update sur la table', !/\b(delete\s+from|update)\s+(public\.)?station_fermetures\b/i.test(nue));
  t('migration : inventaire_calendrier_site n est pas modifiee', !/(insert\s+into|update|delete\s+from|alter\s+table|drop\s+table|create\s+policy[^;]*\bon)\s+(public\.)?inventaire_calendrier_site/i.test(nue));
  t('migration : aucune cascade', !/on\s+delete\s+cascade/i.test(nue));
  t('migration : motifs limites', /motif\s+text\s+not\s+null\s+check\s*\(motif\s+in\s*\('ferie',\s*'inventaire',\s*'travaux',\s*'autre'\)\)/i.test(nue));
  const rn = retour.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
  t('retour : refuse de s executer si la table n est pas vide', /raise\s+exception\s+'retour_refuse/i.test(rn) && /exists\s*\(select\s+1\s+from\s+public\.station_fermetures\)/i.test(rn));
  t('retour : supprime les deux fonctions puis la table', /drop\s+function\s+if\s+exists\s+public\.carburant_fermeture_poser\(date,\s*date,\s*text,\s*text\)/i.test(rn) && /drop\s+function\s+if\s+exists\s+public\.carburant_fermeture_annuler\(uuid,\s*text\)/i.test(rn) && /drop\s+table\s+if\s+exists\s+public\.station_fermetures/i.test(rn));
  return res;
}

// ---- Carte « Prochaine commande » : la fonction pure de la page est extraite et executee (trois cas de la fiche).
function chargerCarte(transformer) {
  const page = lire('NEXUS-Carburants-Pilotage-v1.html');
  let src = page.slice(page.indexOf('function groupesDatesConsecutives'), page.indexOf('function renderCommandeCarburant'));
  if (transformer) src = transformer(src);
  const ctx = contexte();
  vm.runInContext("const JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi']; const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];"
    + "function formaterDateFrAvecJour(iso){const d=new Date(iso+'T12:00:00Z');const j=d.getUTCDate();return JOURS[d.getUTCDay()]+' '+(j===1?'1er':j)+' '+MOIS[d.getUTCMonth()];}" + src + ';this.f=construireBlocPontHTML;', ctx);
  return ctx.f;
}
function controlerCarte(f, nomMutant) {
  const res = []; const t = (nom, cond) => { if (nomMutant) { if (!cond) res.push(nom); } else verifier(nom, cond); };
  const pont = { dernierJourCommandeISO: '2026-12-30', jourConseilleISO: '2026-12-29', livraisonConseilleeISO: '2026-12-30', livraisonDernierISO: '2026-12-31', livraisonApresPontISO: '2027-01-04', anticipation: true };
  const base = { config: { cutoff_heure: '11:00' }, dateISO: '2026-12-29' };
  const ordinaire = f({ ...base, parCarburant: { go: { avantPont: null } }, fermeturesAVenirISO: [] });
  t('carte ordinaire : rien de plus, pas un mot', ordinaire === '');
  const anticip = f({ ...base, parCarburant: { go: { avantPont: pont } }, fermeturesAVenirISO: [] });
  t('carte pont : badge du dernier creneau', /Dernier créneau avant le lundi 4 janvier/.test(anticip));
  t('carte pont : phrase de decision le jour conseille', /Commander mardi 29 décembre avant 11 h/.test(anticip));
  t('carte pont : pour une livraison du dernier creneau, commander au plus tard le dernier jour (DIR-4 v8)', /Pour une livraison le jeudi 31 décembre, commander au plus tard le mercredi 30 décembre avant 11 h\./.test(anticip), anticip);
  t('carte pont : la raison nomme la periode sans livraison', /Aucune livraison possible du vendredi 1er au dimanche 3 janvier/.test(anticip));
  const annonce = f({ ...base, parCarburant: { go: { avantPont: { ...pont, anticipation: false } } }, fermeturesAVenirISO: [] });
  t('annonce sans anticipation : pas de phrase « Commander »', annonce.includes('Dernier créneau') && !/Commander /.test(annonce.replace(/Commander \S+ \S+ \S+ laisse/, '')) && !/<strong>/.test(annonce));
  const ferme = f({ ...base, parCarburant: {}, fermeturesAVenirISO: ['2027-01-01'] });
  t('carte fermeture : bandeau du jour', /Fermeture saisie : vendredi 1er janvier\. Ventes prévues ce jour : 0 L\. Aucune commande ni livraison ce jour\./.test(ferme), ferme);
  const deux = f({ ...base, parCarburant: {}, fermeturesAVenirISO: ['2027-02-15', '2027-02-16'] });
  t('carte fermeture de deux jours : une seule phrase, au pluriel', /du lundi 15 février au mardi 16 février/.test(deux) && (deux.match(/Fermeture saisie/g) || []).length === 1);
  t('carte : aucun mot d urgence invente', !/urgent|critique/i.test(anticip + ferme));
  return res;
}

// ---- Cablage statique : pages, versions, qualification, aucune ecriture dans les pages gelees.
function controlerCablage() {
  const pil = lire('NEXUS-Carburants-Pilotage-v1.html'), par = lire('NEXUS-Parametres-Station-v1.html'), core = lire('nexus-carburant-commande-donnees-core.js');
  verifier('Pilotage : la carte lit avantPont et fermeturesAVenirISO sans second calcul', /construireBlocPontHTML/.test(pil) && /fermeturesAVenirISO/.test(pil) && /avantPont/.test(pil));
  verifier('Pilotage : trois cas de la carte (badge, bandeau de fermeture)', /Dernier créneau avant/.test(pil) && /Fermeture saisie/.test(pil));
  verifier('Pilotage : aucun mot d urgence invente', !/cp-pont[\s\S]{0,1500}(urgent|critique)/i.test(pil.slice(pil.indexOf('function construireBlocPontHTML'), pil.indexOf('function renderCommandeCarburant'))));
  verifier('Parametres Station : carte des fermetures et appels aux deux fonctions', /id="cardFermetures"/.test(par) && /rpc\('carburant_fermeture_poser'/.test(par) && /rpc\('carburant_fermeture_annuler'/.test(par));
  verifier('Parametres Station : la page n ecrit pas dans la table (ni insert ni update direct)', !/from\('station_fermetures'\)\s*\.\s*(insert|update|delete|upsert)/.test(par));
  verifier('Parametres Station : page deja reservee a la gestion, aucune seconde regle de role copiee dans la carte', /nexusRequireGestion\(employee\)/.test(par) && !/initFermeturesStation[\s\S]{0,4000}employee\.role/.test(par));
  verifier('donnees : la table n est lue qu en select', /from\('station_fermetures'\)\s*\n?\s*\.select/.test(core) && !/from\('station_fermetures'\)\s*\.\s*(insert|update|delete|upsert)/.test(core));
  verifier('donnees : inventaire_calendrier_site toujours lue pour les feries seulement', /\.eq\('type', 'ferie'\)/.test(core));
  for (const page of ['NEXUS-Brief-v1.html', 'NEXUS-Carburants-Pilotage-v1.html']) verifier(page + ' : version du moteur portee (la valeur est reecrite par le build, l incrementation est jugee par test_versions_scripts)', /nexus-carburant-commande-moteur\.js\?v=[^"']+/.test(lire(page)));
  for (const page of ['NEXUS-Brief-v1.html', 'NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Carburant-Reception-v1.html']) verifier(page + ' : version de la couche de donnees portee (idem)', /nexus-carburant-commande-donnees-core\.js\?v=[^"']+/.test(lire(page)));
  const q = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json'));
  const e = q.migrations['20261228160000'];
  verifier('qualification : la migration est declaree, additive, migration avant code', e && e.etat === 'additive_compatible_avant_code' && /retour_station_fermetures/.test(e.procedure || ''));
  verifier('qualification : la mesure n est pas inventee (a faire par Guardian)', e && (!e.mesure || e.mesure.blob_migration), '');
  for (const gelee of ['NEXUS-Inventaire-Manager-v1.html']) verifier(gelee + ' : page gelee non referencee par le lot', !/station_fermetures/.test(lire(gelee)));
}

const mig = lire('supabase/migrations/20261228160000_station_fermetures.sql');
const ret = lire('supabase/retours/20261228160000_retour_station_fermetures.sql');

(async () => {
  await epreuves(chargerMoteur(), chargerDonnees(), null);
  controlerMigration(mig, ret, null);
  controlerCablage();
  controlerCarte(chargerCarte(), null);

  // ---- Mutants : chacun doit faire rougir au moins une epreuve.
  const mutants = [
    ['les fermetures ne bloquent plus la fenetre de livraison', 'moteur', s => muter(s, `    if (!b || !b.length) return a;`, `    return a;\n    if (!b || !b.length) return a;`)],
    ['la prevision ne met plus un jour ferme a zero', 'moteur', s => muter(s, `      if (joursFermesISO && joursFermesISO.includes(dateISO)) continue;`, `      void 0;`)],
    ['le seuil N est compte en strict (< devient <=)', 'moteur', s => muter(s, `if (sansLivraison < N) continue;`, `if (sansLivraison <= N) continue;`)],
    ['le parametre nul allume la regle', 'moteur', s => muter(s, `Number.isInteger(n) && n >= 1)`, `Number.isInteger(n) && n >= 0)`)],
    ['anticipation meme sans besoin positif', 'moteur', s => muter(s, `if (besoinPont != null && besoinPont > 0) {
            const capacite`, `if (besoinPont != null) {
            const capacite`)],
    ['anticipation tous les jours (pas seulement le jour conseille)', 'moteur', s => muter(s, `const jourConseille = cr.jourConseilleISO && scenarioMaintenant.dateEffective === cr.jourConseilleISO;`, `const jourConseille = true;`)],
    ['plafond de capacite ignore dans l anticipation', 'moteur', s => muter(s, `avantPont.besoinPontL = besoinPont;
          if (besoinPont != null && besoinPont > 0) {
            const capacite = (limiteRemplissageL != null && scenarioMaintenant.stockPrevuLivraisonL != null)
              ? capaciteDisponibleLivraison(limiteRemplissageL, scenarioMaintenant.stockPrevuLivraisonL) : null;
            const plafonne = capacite != null ? Math.min(besoinPont, Math.max(0, capacite)) : besoinPont;`, `avantPont.besoinPontL = besoinPont;
          if (besoinPont != null && besoinPont > 0) {
            const plafonne = besoinPont;`)],
    ['le besoin de pont n est plus ramene a la livraison d apres le pont', 'moteur', s => muter(s, `livraisonSuivanteForceeISO: cr.livraisonApresPontISO });`, `livraisonSuivanteForceeISO: null });`)],
    ['les fermetures sont ignorees dans le creneau de pont', 'moteur', s => muter(s, `const bloques = unionJours(joursFeriesISO, joursFermesISO);`, `const bloques = joursFeriesISO;`)],
    ['la couche de donnees leve l erreur au lieu du repli silencieux', 'donnees', s => muter(s, `      if (error) return vide;
      return developperFermetures`, `      if (error) return { aVenir: ['ERREUR'], passees: [] };
      return developperFermetures`)],
    ['une annulation n est plus prise en compte', 'donnees', s => muter(s, `|| annulees.has(r.id) ||`, `||`)],
    ['les fermetures passees entrent dans l avenir du moteur', 'donnees', s => muter(s, `if (iso >= aujourdhuiISO) aVenir.add(iso); else if (iso >= butoirISO) passees.add(iso);`, `if (iso >= butoirISO) aVenir.add(iso);`)],
    ['le repli n attrape plus les exceptions', 'donnees', s => muter(s, `    } catch (e) { return vide; }
  }

  // Historique`, `    } finally { }
  }

  // Historique`)],
    ['migration : SECURITY INVOKER devient DEFINER', 'sql', s => s.replace(/security invoker/g, 'security definer')],
    ['migration : le role n est plus verifie dans poser', 'sql', s => s.replace(" or not (current_employee_role() = any (array['manager', 'gerant']))", '')],
    ['migration : anon retrouve le droit d executer', 'sql', s => s.replace(/to authenticated;\ngrant execute on function public\.carburant_fermeture_annuler/, 'to authenticated, anon;\ngrant execute on function public.carburant_fermeture_annuler')],
    ['migration : le droit update est rendu', 'sql', s => s.replace('grant select, insert on public.station_fermetures to authenticated, service_role;', 'grant select, insert, update on public.station_fermetures to authenticated, service_role;')],
    ['migration : l insertion directe n exige plus le role', 'sql', s => s.replace(`and (select current_employee_role()) = any (array['manager', 'gerant']))`, `and true)`)],
    ['migration : inventaire_calendrier_site est modifiee', 'sql', s => s + '\ninsert into public.inventaire_calendrier_site (site, date, type) values (\'x\', current_date, \'ferie\');\n'],
    ['migration : cascade a la suppression', 'sql', s => s.replace('references public.sites(site_id),', 'references public.sites(site_id) on delete cascade,')],
    ['carte : l anticipation s affiche meme sans anticipation', 'carte', s => muter(s, "${anticipation && conseil && !sansCommandePossible && !(ctx && (ctx.__dir4ConsigneISO === conseil || ctx.__dir4BlocAffiche)) ? `<div class=\"cp-pont-ligne\"><strong>", "${conseil && !sansCommandePossible ? `<div class=\"cp-pont-ligne\"><strong>")],
    ['carte : le bandeau de fermeture disparait', 'carte', s => muter(s, "Fermeture saisie : ${qui}.", "${qui}.")],
    ['retour : ne refuse plus de supprimer une table pleine', 'retour', null],
  ];
  let survivants = 0;
  for (const [nom, cible, f] of mutants) {
    let rouges;
    if (cible === 'moteur') rouges = await epreuves(chargerMoteur(f), chargerDonnees(), nom);
    else if (cible === 'donnees') rouges = await epreuves(chargerMoteur(), chargerDonnees(f), nom);
    else if (cible === 'carte') rouges = controlerCarte(chargerCarte(f), nom);
    else if (cible === 'sql') rouges = controlerMigration(f(mig), ret, nom);
    else rouges = controlerMigration(mig, ret.replace(/raise exception 'retour_refuse/, "raise notice 'retour_refuse"), nom);
    if (!rouges || !rouges.length) { survivants++; ko++; console.error('ECHEC : mutant survivant : ' + nom); } else ok++;
  }
  console.log(ok + ' contrôles réussis, ' + ko + ' échec(s)' + (survivants ? ' (dont ' + survivants + ' mutant(s) survivant(s))' : ''));
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
