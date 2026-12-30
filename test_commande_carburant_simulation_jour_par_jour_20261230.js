'use strict';
// Épreuve de non-régression du moteur de commande carburant, JOUR PAR JOUR (DIR-4d, fiche #786, section 5, Q8 : obligatoire pour tout changement
// du moteur de commande). Elle rejoue le VRAI moteur comme le ferait le gérant : chaque jour à 08:00, livraison du matin, évaluation, commande du
// volume proposé quand l'état est « moment idéal » ou « sécurité », ventes du jour retirées du stock. Critères de Guardian (commentaire 8202063956) :
// une RUPTURE est un stock de fin de jour inférieur à 0 ; les jours « sous réserve » sont ceux où il passe sous 2 fois la moyenne vendue sur 28 jours ;
// le camion complet n'est visé qu'hors fin de mois, comme dans le chargeur. Le script de Guardian est réécrit ici, pas copié.
// Indépendant d'origin/production et de l'horloge : dates fixes, valeurs fictives (SP95). La « production » de comparaison est le MÊME moteur dont la règle
// du week-end de fin de mois (volet 3) est neutralisée en mémoire ; elle ne touche jamais le disque. Les mutants modifient le texte du moteur lu sur disque.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ORIG = fs.readFileSync(__dirname + '/nexus-carburant-commande-moteur.js', 'utf8');
function moteur(src) { const sb = { console }; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantCommandeMoteur; }
const REGLE_V3 = "const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))\n      ? reserveCibleJours(scenario.dateEffective, config) : null;";
assert.ok(ORIG.includes(REGLE_V3), 'ancre de la règle du volet 3');
const PRODUCTION = moteur(ORIG.replace(REGLE_V3, () => 'const reserveFinMoisJours = null;'));
const add = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const dow = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };
const FERIES_NOEL = ['2026-12-25', '2027-01-01'];

function ventesDuJour(iso, sc) {
  const f = sc.profil ? sc.profil[dow(iso)] : 1; let v = sc.conso * f;
  if (sc.feries.includes(iso)) v = sc.fermeLesFeries ? 0 : v * (sc.facteurFerie || 1);
  if ((sc.fermes || []).includes(iso)) v = 0;
  return Math.round(v);
}
// Rejoue un scénario jour par jour. Rend le journal, les ruptures, les ponts annoncés et les messages affichés (jour conseillé et dernier créneau compris).
function simuler(M, sc) {
  let stock = sc.stock0; const commandes = [], jours = [], hist = [];
  for (let i = 60; i >= 1; i--) { const d = add(sc.debut, -i); hist.push({ date: d, ventes: { go: null, sp95: ventesDuJour(d, sc), gnr: null } }); }
  const fermes = (sc.fermeLesFeries ? sc.feries : []).concat(sc.fermes || []);
  for (let j = 0; j < sc.jours; j++) {
    const d = add(sc.debut, j);
    commandes.filter(c => c.livraison === d && !c.livree).forEach(c => { stock += c.volume; c.livree = true; });
    const enCours = commandes.filter(c => !c.livree);
    const vol = enCours.reduce((a, c) => a + c.volume, 0), liv = enCours.length ? enCours[enCours.length - 1].livraison : null;
    const cm = hist.slice(-28).reduce((a, h) => a + h.ventes.sp95, 0) / 28;
    const ev = M.evaluerCarburant({ carburant: 'sp95', maintenantISO: d, heureMaintenantHHMM: '08:00', config: CONFIG, joursFeriesISO: sc.feries, joursFermesISO: fermes, stockActuelL: stock, limiteRemplissageL: sc.cap, consommationMoyenneJour: cm, historiqueParJour: hist, commandeEnCoursVolumeL: vol, commandeEnCoursLivraisonPrevueLe: liv, stockFiable: true });
    const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config: CONFIG, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: !M.estFinDeMois(d) });
    const v = g.commandeRecommandee ? (g.commandeRecommandee.volumes.sp95 || 0) : 0;
    if (v > 0 && (ev.etat === 'moment_ideal' || ev.etat === 'securite') && ev.scenarioMaintenant && ev.scenarioMaintenant.livraisonISO) commandes.push({ volume: v, livraison: ev.scenarioMaintenant.livraisonISO });
    const ventes = ventesDuJour(d, sc), debut = stock; stock -= ventes; hist.push({ date: d, ventes: { go: null, sp95: ventes, gnr: null } });
    jours.push({ date: d, stockDebut: debut, stockFin: stock, etat: ev.etat, volume: v, ventes, reserve: 2 * cm, pont: ev.avantPont || null, manque: ev.couverturePont || null, impossible: ev.commandeImpossible || null, ev });
  }
  return {
    jours, commandes: commandes.length, litres: commandes.reduce((a, c) => a + c.volume, 0),
    ruptures: jours.filter(x => x.stockFin < 0).map(x => x.date), sousReserve: jours.filter(x => x.stockFin < x.reserve).length, minStock: Math.min(...jours.map(x => x.stockFin)),
  };
}

// Scénarios de Guardian (S1 à S10, commentaire 8202063956) et S11 (fin janvier, 4 000 L par jour, cuve de 28 000 L, sans férié).
const S = (nom, o) => ({ nom, debut: '2026-12-14', jours: 35, stock0: 14000, conso: 3500, cap: 28000, feries: FERIES_NOEL, ...o });
const GUARDIAN = {
  S1: S('S1', {}), S2: S('S2', { stock0: 9000, conso: 2000 }), S3: S('S3', { stock0: 20000, conso: 6000 }), S4: S('S4', { stock0: 10000, cap: 15000 }),
  S5: S('S5', { conso: 3000, profil: [1.6, 0.9, 0.9, 0.9, 1, 1.1, 1.6] }), S6: S('S6', { fermeLesFeries: true }),
  S7: S('S7', { debut: '2027-05-10', jours: 30, feries: ['2027-05-24', '2027-05-27'] }), S8: S('S8', { debut: '2027-07-05', jours: 24, feries: ['2027-07-14', '2027-07-21'] }),
  S9: S('S9', { debut: '2027-04-26', jours: 24, feries: ['2027-05-06', '2027-05-07'] }), S10: S('S10', { debut: '2027-04-26', jours: 24, stock0: 9000, conso: 4500, cap: 12000, feries: ['2027-05-06', '2027-05-07'] }),
  S11: S('S11', { debut: '2027-01-18', jours: 22, conso: 4000, feries: [] }),
};
// Scénarios de la fiche (section 5) : Noël et Nouvel An avec fermeture saisie, Pentecôte, mois de 30 jours, février, petite cuve, week-end fort, fermée les fériés.
const AUTRES = {
  'Noël et Nouvel An, fermeture saisie le 28/12 (pont de 4 jours)': S('noel', { fermes: ['2026-12-28'], stock0: 16000 }),
  'Pentecôte (lundi 17/05 férié)': S('pentecote', { debut: '2027-05-10', jours: 24, feries: ['2027-05-17'] }),
  'fin de mois de 30 jours (juin)': S('juin', { debut: '2027-06-14', jours: 24, feries: [] }),
  'février (28 jours)': S('fevrier', { debut: '2027-02-15', jours: 22, feries: [] }),
  'petite cuve 16 000 L, fin avril, fériés 06 et 07/05': S('petite16', { debut: '2027-04-26', jours: 24, cap: 16000, feries: ['2027-05-06', '2027-05-07'] }),
  'petite cuve 12 000 L, ventes de 4 321 L par jour': S('petite12', { debut: '2027-04-26', jours: 24, cap: 12000, conso: 4321, stock0: 9000, feries: ['2027-05-06', '2027-05-07'] }),
  'cuve 12 000 L, stock bas avant Noël (stock prévu négatif)': S('bas12', { debut: '2026-12-21', jours: 12, cap: 12000, conso: 4500, stock0: 6000, feries: ['2026-12-25'], fermes: ['2026-12-28'] }),
  'ventes fortes le week-end, fin avril': S('weekend', { debut: '2027-04-26', jours: 24, conso: 3000, profil: [1.6, 0.9, 0.9, 0.9, 1, 1.1, 1.6], feries: ['2027-05-06', '2027-05-07'] }),
  'station fermée les fériés, fin avril': S('fermee', { debut: '2027-04-26', jours: 24, fermeLesFeries: true, feries: ['2027-05-06', '2027-05-07'] }),
};
const TOUS = { ...GUARDIAN, ...AUTRES };

// Valeurs de Guardian pour la production (commandes, litres commandés au total, ruptures, jours sous réserve).
const PRODUCTION_GUARDIAN = {
  S1: [7, 126000, 0, 2], S2: [3, 69000, 0, 1], S3: [17, 218000, 0, 8], S4: [13, 127000, 2, 13], S5: [8, 118000, 0, 2], S6: [8, 119000, 0, 5],
  S7: [7, 112000, 0, 0], S8: [4, 77000, 0, 0], S9: [7, 98000, 1, 6], S10: [12, 111000, 6, 24], S11: [8, 86000, 1, 6],
};
const CODE_ATTENDU = { S9: [7, 98000, 0, 4], S11: [8, 86000, 0, 4] };

// Critère de rupture en deux temps. Une rupture est excusée seulement si la cuve ne PEUT PAS tenir la période sans livraison (somme des ventes réelles
// de la dernière livraison à la suivante, supérieure à la cuve) ET que le moteur l'a DIT : message du volet 1 ou 2 affiché au plus tard le dernier créneau
// de ce pont. Une rupture sans message est un échec ; une rupture alors que la cuve permettait de tenir en est un aussi.
function verifierRuptures(r, sc) {
  const echecs = [];
  const ponts = [];
  r.jours.forEach(j => { if (j.pont && !ponts.some(p => p.dernierJourCommandeISO === j.pont.dernierJourCommandeISO)) ponts.push(j.pont); });
  r.ruptures.forEach(R => {
    const p = ponts.find(x => x.livraisonDernierISO <= R && R < x.livraisonApresPontISO);
    // Fenêtre sans livraison qui contient R : du dernier jour livré jusqu'à la livraison possible suivante (exclue).
    let debut = R, fin = R;
    if (p) { debut = p.livraisonDernierISO; fin = add(p.livraisonApresPontISO, -1); }
    else { while (dow(debut) !== 1 && dow(debut) !== 0 && dow(debut) !== 6) debut = add(debut, -1); while (dow(debut) === 0 || dow(debut) === 6) debut = add(debut, -1); fin = R; while (dow(fin) === 0 || dow(fin) === 6) fin = add(fin, 1); fin = add(fin, -1); }
    let besoin = 0; for (let d = debut; d <= fin; d = add(d, 1)) besoin += ventesDuJour(d, sc);
    // Hors pont : la rupture n'est admise que si la cuve ne peut physiquement pas contenir la fin de semaine ordinaire (hors périmètre des ponts).
    if (!p) { if (besoin <= sc.cap) echecs.push(R + ' : rupture hors pont alors que la cuve (' + sc.cap + ' L) permettait de tenir ' + besoin + ' L'); return; }
    // Pendant un pont, la cuve pleine tient peut-être le besoin (S4), mais pas depuis le niveau où la livraison la laisse : le message est alors exigé quand même.
    const dit = r.jours.some(j => j.pont && j.pont.dernierJourCommandeISO === p.dernierJourCommandeISO && j.date <= p.dernierJourCommandeISO && (j.manque || j.impossible));
    if (!dit) echecs.push(R + ' : rupture sans message du volet 1 ou 2 au plus tard le ' + p.dernierJourCommandeISO);
  });
  return echecs;
}
const memeJournal = (a, b) => a.jours.length === b.jours.length && a.jours.every((j, i) => j.stockDebut === b.jours[i].stockDebut && j.stockFin === b.jours[i].stockFin && j.etat === b.jours[i].etat && j.volume === b.jours[i].volume);
const SC5 = { S4: GUARDIAN.S4, S10: GUARDIAN.S10, petite12: AUTRES['petite cuve 12 000 L, ventes de 4 321 L par jour'], bas12: AUTRES['cuve 12 000 L, stock bas avant Noël (stock prévu négatif)'] };
const norm = s => String(s).replace(/[\u202f\u00a0]/g, ' ');

const EPREUVES = [
  ['1. S1, S3, S4, S5 : journal IDENTIQUE à la production (stock, état, volume, jour par jour), mêmes valeurs que le simulateur de Guardian (commandes, litres, ruptures, jours sous réserve)', (M) => {
    for (const k of ['S1', 'S3', 'S4', 'S5']) {
      const a = simuler(M, GUARDIAN[k]), p = simuler(PRODUCTION, GUARDIAN[k]);
      assert.ok(memeJournal(a, p), k + ' : journal différent de la production');
      assert.deepStrictEqual([a.commandes, a.litres, a.ruptures.length, a.sousReserve], PRODUCTION_GUARDIAN[k], k);
    }
  }],
  ['2. S9 et S11 : la production rompt le week-end de fin de mois (valeurs de Guardian), le moteur ne rompt plus ; mêmes commandes et mêmes litres au total', (M) => {
    for (const k of ['S9', 'S11']) {
      const a = simuler(M, GUARDIAN[k]), p = simuler(PRODUCTION, GUARDIAN[k]);
      assert.deepStrictEqual([p.commandes, p.litres, p.ruptures.length, p.sousReserve], PRODUCTION_GUARDIAN[k], k + ' production');
      assert.deepStrictEqual([a.commandes, a.litres, a.ruptures.length, a.sousReserve], CODE_ATTENDU[k], k + ' code');
      assert.strictEqual(a.commandes, p.commandes); assert.strictEqual(a.litres, p.litres);
    }
    assert.strictEqual(simuler(PRODUCTION, GUARDIAN.S11).minStock, -2000); assert.strictEqual(simuler(M, GUARDIAN.S11).minStock, 4000);
  }],
  ['3. S2, S6, S7, S8 : inchangés (rupture, réserve, commandes, litres) ; S6 reste sous la réserve sans rupture (hors périmètre de DIR-4d)', (M) => {
    for (const k of ['S2', 'S6', 'S7', 'S8']) {
      const a = simuler(M, GUARDIAN[k]); assert.deepStrictEqual([a.commandes, a.litres, a.ruptures.length, a.sousReserve], PRODUCTION_GUARDIAN[k], k);
    }
  }],
  ['4. critère de rupture en deux temps sur les 19 scénarios : aucune rupture quand la cuve permet de tenir ; sinon le message du volet 1 ou 2 est affiché au plus tard au dernier créneau', (M) => {
    let sansRupture = 0, avecRupture = 0;
    for (const [nom, sc] of Object.entries(TOUS)) {
      const r = simuler(M, sc); const echecs = verifierRuptures(r, sc);
      assert.deepStrictEqual(echecs, [], nom + ' : ' + echecs.join(' ; '));
      if (r.ruptures.length) avecRupture++; else sansRupture++;
    }
    assert.ok(avecRupture >= 2 && sansRupture >= 10, 'les scénarios ne sont pas triviaux : ' + avecRupture + ' avec rupture, ' + sansRupture + ' sans');
  }],
  ['5. S4 et S10 gardent leur rupture (la cuve ne permet pas de couvrir le pont) mais le MESSAGE du volet 1 est affiché aux deux jours utiles, avec le manque en litres et la date', (M) => {
    for (const k of ['S4', 'S10', 'petite12', 'bas12']) {
      const r = simuler(M, SC5[k]); if (k === 'S4' || k === 'S10') assert.ok(r.ruptures.length >= 2, k + ' rompt toujours');
      const avecManque = r.jours.filter(j => j.manque);
      assert.ok(avecManque.length >= 2, k + ' : au moins le jour conseillé et le dernier créneau');
      avecManque.forEach(j => {
        const c = j.manque; assert.ok(c.manqueCouverturePontL > 0 && c.manqueCouverturePontL % 1000 === 0, j.date);
        assert.ok(c.manqueCouverturePontL >= c.besoinL - c.capaciteL, j.date + ' : arrondi au millier supérieur');
        assert.ok(c.capaciteL <= SC5[k].cap, j.date + ' : capacité plafonnée à la cuve');
        assert.ok(/^Couverture du pont insuffisante : il manque environ [\d ]+ L pour tenir jusqu'au \d\d\/\d\d\. La cuve ne peut recevoir que [\d ]+ L\.$/.test(norm(PRODUCTION.libelleCouverturePont(c))), j.date);
      });
    }
  }],
  ['6. S4 et S10 : le message du volet 2 (commande impossible, trop tard) est affiché avant la rupture, capacité plafonnée à la cuve', (M) => {
    for (const k of ['S4', 'S10']) {
      const r = simuler(M, GUARDIAN[k]); const imposs = r.jours.filter(j => j.impossible);
      assert.ok(imposs.some(j => j.impossible.tropTard), k + ' : « Trop tard pour éviter la rupture » est dit');
      const premierMessage = imposs.find(j => j.impossible.tropTard).date; assert.ok(premierMessage <= r.ruptures[0] || premierMessage <= r.ruptures[r.ruptures.length - 1], k);
      imposs.forEach(j => { assert.ok(j.impossible.capaciteDisponibleL <= GUARDIAN[k].cap, j.date); assert.ok(j.impossible.capaciteDisponibleL < j.impossible.minimumCamionL, j.date); assert.ok(/^Trop tard|^Pas de rupture/.test(norm(PRODUCTION.libellesCommandeImpossible(j.impossible)[1])), j.date); });
    }
  }],
  ['7. Q7 : quand le stock prévu est négatif, la capacité calculée par le moteur dépasse la cuve (lot séparé, non corrigé) mais le message la plafonne à la cuve', (M) => {
    const j = simuler(M, S('q7', { debut: '2026-12-23', jours: 1, cap: 12000, conso: 4500, stock0: 1000, feries: ['2026-12-25'], fermes: ['2026-12-28'] })).jours[0];
    assert.ok(j.ev.capaciteDisponibleL > 12000, 'le moteur laisse la capacité dépasser la cuve'); assert.ok(j.manque && j.manque.capaciteL <= 12000, 'le message plafonne à la cuve');
  }],
  ['8. la réserve de fin de mois reste d\'un jour et le volume du jeudi de S9 passe de 5 000 L à 9 000 L (règle du volet 3), l\'état reste « moment idéal »', (M) => {
    const a = simuler(M, GUARDIAN.S9).jours.find(j => j.date === '2027-04-29'), p = simuler(PRODUCTION, GUARDIAN.S9).jours.find(j => j.date === '2027-04-29');
    assert.deepStrictEqual([p.etat, p.volume], ['moment_ideal', 5000]); assert.deepStrictEqual([a.etat, a.volume], ['moment_ideal', 9000]);
  }],
  ['9. hors fin de mois, chaque scénario est identique à la production : les ponts de Noël, de la Pentecôte et du Nouvel An ne bougent pas (jour par jour)', (M) => {
    // Le camion complet masque le seuil dans le volume final : on compare aussi le besoin lui-même, hors fin de mois, jeudi vers vendredi puis lundi.
    const hist = []; for (let i = 60; i >= 1; i--) hist.push({ date: add('2027-03-04', -i), ventes: { go: null, sp95: 3500, gnr: null } });
    const besoin = (X) => X.besoinCouvrantLivraisonSuivante({ scenario: { livraisonISO: '2027-03-05', dateEffective: '2027-03-04', securiteL: 3500, stockPrevuDebutJourLivraisonL: 3000, pontDeMois: false }, config: CONFIG, joursFeriesISO: [], historiqueParJour: hist, carburant: 'sp95', joursFermesISO: [], livraisonSuivanteForceeISO: null });
    assert.strictEqual(besoin(M), besoin(PRODUCTION)); assert.strictEqual(besoin(M), null);
    // Un jour isolé, jeudi et vendredi hors fin de mois, tous niveaux de stock : la simulation continue commande trop tôt pour que le seuil se voie.
    for (const jour of ['2027-03-04', '2027-03-05', '2027-06-10', '2027-06-11']) for (let stock0 = 4000; stock0 <= 18000; stock0 += 2000) {
      const sc = S('j', { debut: jour, jours: 1, cap: 28000, conso: 3500, stock0, feries: [] });
      const x = simuler(M, sc).jours[0], y = simuler(PRODUCTION, sc).jours[0]; assert.deepStrictEqual([x.etat, x.volume], [y.etat, y.volume], jour + ' ' + stock0);
    }
    for (const [nom, sc] of Object.entries(TOUS)) {
      const a = simuler(M, sc), p = simuler(PRODUCTION, sc);
      a.jours.forEach((j, i) => { if (!M.estFinDeMois(j.date) && !M.estFinDeMois(add(j.date, 3)) && !M.estFinDeMois(add(j.date, -3))) assert.deepStrictEqual([j.stockDebut, j.etat, j.volume], [p.jours[i].stockDebut, p.jours[i].etat, p.jours[i].volume], nom + ' ' + j.date); });
    }
  }],
];

// Mutants, un par épreuve de garde (les huit de la fiche). L'indice est le numéro de l'épreuve qui doit rougir (ou un tableau).
const MUTANTS = [
  [['règle du week-end de fin de mois retirée', s => s.replace(REGLE_V3, () => 'const reserveFinMoisJours = null;')], [2, 4, 8]],
  [['seuil remis à l\'écart ordinaire', s => s.replace('if (!livraisonSuivanteForceeISO && dates.length <= seuilJours) return null;', () => 'if (!livraisonSuivanteForceeISO && dates.length <= ecartLivraisonOrdinaireMaxJours(config)) return null;')], [2, 4, 8]],
  [['message du volet 1 absent', s => s.replace("if (!manqueCouverturePontL > 0) return null;".replace('!manque', 'manque'), () => 'x').replace('if (!(manqueCouverturePontL > 0)) return null;\n    return { manqueCouverturePontL, capaciteL, besoinL, jusquAuISO: avantPont.livraisonApresPontISO };', () => 'return null;')], [5]],
  [['manque arrondi au millier inférieur', s => s.replace('const manqueCouverturePontL = Math.ceil(', () => 'const manqueCouverturePontL = Math.floor(')], [5]],
  [['message du volet 2 absent', s => s.replace('|| !(capaciteDisponibleL < minimumL)) return null;', () => '|| true) return null;')], [6]],
  [['capacité non plafonnée à la limite de remplissage (Q7)', s => s.replace('return Math.floor(Math.min(Math.max(0, capaciteL), limiteRemplissageL) / PAS_MESSAGE_L) * PAS_MESSAGE_L;', () => 'return Math.floor(Math.max(0, capaciteL) / PAS_MESSAGE_L) * PAS_MESSAGE_L;')], [5, 6, 7]],
  [['réserve de fin de mois portée à 2 jours', s => s.replace('const RESERVE_CIBLE_JOURS_FIN_MOIS = 1;', () => 'const RESERVE_CIBLE_JOURS_FIN_MOIS = 2;')], [1, 2, 3, 8]],
  [['règle appliquée hors fin de mois', s => s.replace('const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))', () => 'const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois)')], [1, 9]],
];

let n = 0;
for (const [nom, fn] of EPREUVES) { fn(moteur(ORIG)); n++; console.log('OK ' + nom.slice(0, 120)); }
let tues = 0;
for (const [[nom, mut], rouges] of MUTANTS) {
  const src = mut(ORIG); assert.notStrictEqual(src, ORIG, 'mutant sans effet : ' + nom);
  const M = moteur(src); const attendus = rouges;
  const rouge = EPREUVES.map(([, fn], i) => { try { fn(M); return false; } catch (e) { return true; } }).map((r, i) => r ? i + 1 : 0).filter(Boolean);
  assert.ok(attendus.some(k => rouge.includes(k)), 'mutant vivant : ' + nom + ' (épreuves rouges : ' + rouge.join(',') + ', attendues : ' + attendus.join(',') + ')');
  tues++; console.log('OK mutant tué : ' + nom + ' (épreuves rouges : ' + rouge.join(', ') + ')');
}
console.log(n + ' épreuves, ' + tues + ' mutants tués');
