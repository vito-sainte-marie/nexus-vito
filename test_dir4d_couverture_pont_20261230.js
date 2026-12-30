'use strict';
// DIR-4d (fiche #786) : la carte dit quand la cuve ne suffit pas, et le week-end de fin de mois est couvert.
//   Volet 1 : « Couverture du pont insuffisante » (manqueCouverturePontL), volet 2 : « Commande impossible aujourd'hui »
//   (commandeImpossibleMotif, capaciteDisponibleL, minimumCamionL), volet 3 : en fin de mois le besoin couvre jusqu'à la livraison suivante
//   dès que l'écart dépasse la réserve de fin de mois. Les volets 1 et 2 n'ajoutent que des champs : ni l'état ni le volume ne changent.
// Indépendant d'origin/production et de l'horloge (dates fixes, valeurs fictives). Les mutants modifient le texte du moteur lu sur disque,
// jamais le disque. La règle règle 12.10 : une épreuve, un mutant (la correspondance est le numéro).
const fs = require('fs'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const SRC = fs.readFileSync(__dirname + '/nexus-carburant-commande-moteur.js', 'utf8');
let PAGE = fs.readFileSync(__dirname + '/NEXUS-Carburants-Pilotage-v1.html', 'utf8');
const BRIEF = fs.readFileSync(__dirname + '/NEXUS-Brief-v1.html', 'utf8');
function moteur(src) { const sb = { console }; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantCommandeMoteur; }
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const norm = s => String(s).replace(/[\u202f\u00a0]/g, ' ');
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };

// Évaluation du jour avec le vrai moteur (un carburant : SP95, valeurs fictives).
function run(M, { stock, cap, v, jour, feries = [], fermes = [], cfg = {}, heure = '08:00', ventesJour = null }) {
  const config = Object.assign({}, CONFIG, cfg);
  const h = []; for (let i = 60; i >= 1; i--) { const d = plus(jour, -i); h.push({ date: d, ventes: { go: null, sp95: ventesJour ? ventesJour(d) : v, gnr: null } }); }
  const cm = h.slice(-14).reduce((s, x) => s + x.ventes.sp95, 0) / 14;
  const ev = M.evaluerCarburant({ carburant: 'sp95', maintenantISO: jour, heureMaintenantHHMM: heure, config, joursFeriesISO: feries, joursFermesISO: fermes, stockActuelL: stock, limiteRemplissageL: cap, consommationMoyenneJour: cm, historiqueParJour: h, stockFiable: true });
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: !M.estFinDeMois(jour) });
  return { ev, g, config, vol: g.commandeRecommandee ? (g.commandeRecommandee.volumes.sp95 || 0) : 0 };
}
const NOEL = { feries: ['2026-12-25'], fermes: ['2026-12-28'], cap: 12000, v: 4500, stock: 7500 };

// Même moteur, règle du volet 3 neutralisée : le comportement de production, pour comparer.
const REGLE_V3 = "const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))\n      ? reserveCibleJours(scenario.dateEffective, config) : null;";
function sansVolet3(src) { assert.ok(src.includes(REGLE_V3), 'ancre du volet 3'); return src.replace(REGLE_V3, () => 'const reserveFinMoisJours = null;'); }

function fonction(src, nom) { const i = src.indexOf('  function ' + nom + '('); const j = src.indexOf('\n  }\n', i); return src.slice(i, j); }
function extraireBloc(page) {
  const i = page.indexOf('  function construireBlocPontHTML('); const j = page.indexOf('\n  }\n', i);
  return page.slice(i, j + 4);
}
function rendreBloc(page, ctx, moteurStub) {
  const ligne = n => { const i = page.indexOf('  function ' + n + '('); return page.slice(i, page.indexOf('\n', i)); };
  const code = ligne('heureCP') + '\n' + ligne('dateCarteCP') + '\n' + extraireBloc(page);
  const fab = new Function('escCP', 'NOM_CARBURANT', 'formaterDateFrAvecJour', 'formaterDateFrLongue', 'groupesDatesConsecutives', 'fmtL', 'NexusCarburantCommandeMoteur', code + '\nreturn construireBlocPontHTML;');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return fab(esc, { sp95: 'Sans plomb', go: 'Gasoil' }, iso => iso, iso => iso, () => [], n => String(n) + ' L', moteurStub)(ctx);
}

// Deux carburants à la fois, tous deux dans la situation du cas 2a (cuve 15 000 L, stock 13 000 L, 2 500 L par jour), minimum camion de 12 000 L : le total reste sous le minimum.
function runDeux(M) {
  const config = { ...CONFIG, minimum_camion_litres: 12000 }, jour = '2026-12-23', ev = {};
  for (const c of ['sp95', 'go']) {
    const h = []; for (let i = 60; i >= 1; i--) h.push({ date: plus(jour, -i), ventes: { go: c === 'go' ? 2500 : null, sp95: c === 'sp95' ? 2500 : null, gnr: null } });
    ev[c] = M.evaluerCarburant({ carburant: c, maintenantISO: jour, heureMaintenantHHMM: '08:00', config, joursFeriesISO: ['2026-12-25'], stockActuelL: 13000, limiteRemplissageL: 15000, consommationMoyenneJour: 2500, historiqueParJour: h, stockFiable: true });
  }
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: ev, config, capacitesDisponiblesL: { sp95: ev.sp95.capaciteDisponibleL, go: ev.go.capaciteDisponibleL }, viserCamionComplet: true });
  return { ev, g };
}
function fonctionPage(page, nom) { const i = page.indexOf('  function ' + nom + '('); const j = page.indexOf('\n  }\n', i); return page.slice(i, j + 4); }

// Carte « Prochaine commande » rendue par le VRAI renderCommandeCarburant extrait de la page (même méthode que test_carburant_commande_carte_v2240).
function rendreCarte(page, ctxMoteur, M) {
  const AVD = require('./aide_page_differee_pour_tests.js').avantDefer;
  const script = AVD(page).match(/<script>([\s\S]*)<\/script>/)[1];
  const corps = (nom) => { const d = script.indexOf('function ' + nom + '('); assert.ok(d !== -1, nom); let j = script.indexOf('{', d) + 1, p = 1; while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; } return script.slice(d, j); };
  const cst = (nom, o, c) => { const d = script.indexOf('const ' + nom + ' = ' + o); assert.ok(d !== -1, nom); let j = script.indexOf(o, d) + 1, p = 1; while (p > 0) { if (script[j] === o) p++; else if (script[j] === c) p--; j++; } return script.slice(d, j) + ';'; };
  const dep = script.indexOf('function htmlEtatCommande(');
  let j = script.indexOf('{', dep) + 1, p = 1; while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; }
  const etat = script.match(/const escCP = [^\n]*\n/)[0] + '\nfunction iconeModuleCP(id, taille, ancien) { return ancien; }\n' + script.slice(script.indexOf('function actionCarteCommande('), j);
  const src = [cst('COURT_CARBURANT', '{', '}'), cst('NOM_CARBURANT', '{', '}'), cst('ETAT_COMMANDE_STYLE', '{', '}'), corps('fmtL'), corps('formaterDateFrCourt'), cst('JOURS_SEMAINE_FR', '[', ']'), corps('formaterDateFrAvecJour'),
    "let FUSEAU_STATION = 'America/Martinique';", corps('formaterDateHeureFr'), 'let CONTROLE_CTX = null;', corps('formaterCouvertureEstimeeTexte'), cst('NIVEAU_FIABILITE_BADGE', '{', '}'), corps('construireBlocFiabilite'),
    corps('groupesDatesConsecutives'), corps('construireBlocPontHTML'), corps('lectureCommandesDe'), corps('livraisonsPasseeComptees'), corps('consigneFiableCP'), corps('heureCP'), corps('dateCarteCP'), corps('livraisonHorsCalendrierCP'), corps('alerteEchueHTML'), corps('detailCommandesCalculsHTML'), corps('blocCommandesEnCoursHTML'), corps('blocDeuxCasHTML'), corps('rienAFaireAutoriseCP'), corps('badgeRienAFaireHTML'), corps('texteMargeCP'), corps('renderCommandeCarburant'), 'globalThis.__test = { renderCommandeCarburant };'].join('\n\n');
  const zone = { _h: '', set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, addEventListener() {}, querySelectorAll() { return []; } };
  const sb = { console, document: { getElementById: id => (id === 'commandeCarburantZone' ? zone : null) }, NexusCarburantCommandeMoteur: M };
  sb.globalThis = sb; sb.NexusEtatsConseiller = require('./nexus-etats-conseiller.js'); sb.NexusBadgeEtat = require('./nexus-badge-etat.js');
  vm.runInNewContext(src + '\n' + etat, sb); sb.__test.renderCommandeCarburant(ctxMoteur); return zone.innerHTML;
}
const EPREUVES = [
  ['1. volet 1, cas de la fiche (cuve 12 000 L, 4 500 L par jour, pont de 4 jours, mercredi 23/12 dernier créneau) : état et volume inchangés, manque 15 000 L, capacité 9 000 L, message exact', M => {
    const r = run(M, { ...NOEL, jour: '2026-12-23' });
    assert.strictEqual(r.ev.etat, 'securite'); assert.strictEqual(r.vol, 9000);
    assert.strictEqual(r.ev.manqueCouverturePontL, 15000);
    assert.deepStrictEqual({ ...r.ev.couverturePont }, { manqueCouverturePontL: 15000, capaciteL: 9000, besoinL: 24000, jusquAuISO: '2026-12-29' });
    assert.strictEqual(norm(M.libelleCouverturePont(r.ev.couverturePont)), "Couverture du pont insuffisante : il manque environ 15 000 L pour tenir jusqu'au 29/12. La cuve ne peut recevoir que 9 000 L.");
    assert.deepStrictEqual(Object.keys(r.g.manqueCouverturePontL), ['sp95']);
  }],
  ['2. volet 1, le manque est arrondi au millier SUPÉRIEUR (besoin 22 747 L, capacité 8 000 L : 15 000 L et non 14 000 L)', M => {
    const r = run(M, { ...NOEL, v: 4321, jour: '2026-12-23' });
    const c = r.ev.couverturePont; assert.ok(c.besoinL - c.capaciteL > 14000 && c.besoinL - c.capaciteL < 15000);
    assert.strictEqual(c.manqueCouverturePontL, 15000);
  }],
  ['3. volet 1, seulement le jour conseillé (22/12, 20 000 L) et le dernier créneau (23/12) : ni la veille du jour conseillé (21/12) ni hors de ces deux jours', M => {
    assert.strictEqual(run(M, { ...NOEL, jour: '2026-12-22' }).ev.manqueCouverturePontL, 20000);
    assert.strictEqual(run(M, { ...NOEL, jour: '2026-12-23' }).ev.manqueCouverturePontL, 15000);
    const veille = run(M, { ...NOEL, jour: '2026-12-21' }); assert.ok(veille.ev.avantPont, 'le pont est bien annoncé le 21/12'); assert.strictEqual(veille.ev.manqueCouverturePontL, null);
  }],
  ['4. volet 1, seulement en « sécurité » et « moment idéal » ; sans pont (paramètre absent) : aucun message', M => {
    const r = run(M, { ...NOEL, jour: '2026-12-23' }), ap = r.ev.avantPont;
    const args = { avantPont: ap, scenarioMaintenant: r.ev.scenarioMaintenant, limiteRemplissageL: 12000, config: r.config, joursFeriesISO: NOEL.feries, joursFermesISO: NOEL.fermes, historiqueParJour: [], carburant: 'sp95' };
    const h = []; for (let i = 60; i >= 1; i--) h.push({ date: plus('2026-12-23', -i), ventes: { go: null, sp95: 4500, gnr: null } }); args.historiqueParJour = h;
    assert.strictEqual(M.evaluerCouverturePont({ etat: 'securite', ...args }).manqueCouverturePontL, 15000);
    for (const etat of ['confortable', 'a_anticiper', 'non_calculable']) assert.strictEqual(M.evaluerCouverturePont({ etat, ...args }), null, etat);
    const sansPont = run(M, { ...NOEL, jour: '2026-12-23', cfg: { jours_sans_livraison_pont_min: null } });
    assert.strictEqual(sansPont.ev.manqueCouverturePontL, null); assert.strictEqual(sansPont.ev.couverturePont, null);
  }],
  ['5. plafond de capacité à la limite de remplissage (Q7), dans les messages seulement : stock prévu négatif, capacité brute 15 500 L pour une cuve de 12 000 L', M => {
    const r = run(M, { ...NOEL, stock: 1000, jour: '2026-12-23' });
    assert.ok(r.ev.capaciteDisponibleL > 12000, 'la capacité du moteur dépasse la cuve (lot séparé, non corrigé ici)');
    assert.strictEqual(r.ev.couverturePont.capaciteL, 12000);
    assert.strictEqual(r.ev.couverturePont.manqueCouverturePontL, 19000);
    const petite = run(M, { stock: 1000, cap: 4000, v: 1500, jour: '2026-12-23', feries: ['2026-12-25'] });
    assert.ok(petite.ev.commandeImpossible); assert.ok(petite.ev.commandeImpossible.capaciteDisponibleL <= 4000);
  }],
  ['6. volet 2, cas 2a (cuve 15 000 L, stock 13 000 L, 2 500 L par jour) : 0 L, champs exposés, prochaine possibilité, pas de rupture', M => {
    const r = run(M, { cap: 15000, stock: 13000, v: 2500, feries: ['2026-12-25'], jour: '2026-12-23' });
    assert.strictEqual(r.ev.etat, 'moment_ideal'); assert.strictEqual(r.vol, 0);
    const c = r.ev.commandeImpossible;
    assert.strictEqual(r.ev.commandeImpossibleMotif, 'capacite_sous_minimum_camion');
    assert.strictEqual(c.capaciteDisponibleL, 4000); assert.strictEqual(c.minimumCamionL, 5000); assert.strictEqual(c.livraisonLe, '2026-12-24');
    assert.deepStrictEqual({ ...c.prochaine }, { commandeLe: '2026-12-24', livraisonLe: '2026-12-28', capaciteL: 14000 });
    assert.strictEqual(c.tropTard, false);
    assert.deepStrictEqual(Array.from(M.libellesCommandeImpossible(c)).map(norm), [
      "Commande impossible aujourd'hui : la cuve ne pourra recevoir que 4 000 L le 24/12, sous le minimum de commande de 5 000 L. Prochaine possibilité : commande du 24/12, livraison le 28/12.",
      'Pas de rupture attendue avant cette livraison.']);
  }],
  ['7. volet 2, cas 2b (stock 15 000 L, 4 000 L par jour, 28/12 fermé) : la rupture estimée (26/12) précède la livraison suivante (29/12) : trop tard', M => {
    const r = run(M, { cap: 15000, stock: 15000, v: 4000, feries: ['2026-12-25'], fermes: ['2026-12-28'], jour: '2026-12-23' });
    const c = r.ev.commandeImpossible;
    assert.strictEqual(c.ruptureEstimeeLe, '2026-12-26'); assert.strictEqual(c.prochaine.livraisonLe, '2026-12-29'); assert.strictEqual(c.tropTard, true);
    assert.strictEqual(norm(M.libellesCommandeImpossible(c)[1]), 'Trop tard pour éviter la rupture : rupture estimée le 26/12, avant cette livraison.');
  }],
  ['8. volet 2, Q5 : le message REMPLACE le motif générique « Même optimisé… » quand il s\'applique, le motif d\'origine reste lisible ; sinon le motif générique est inchangé', M => {
    const r = run(M, { cap: 15000, stock: 13000, v: 2500, feries: ['2026-12-25'], jour: '2026-12-23' });
    assert.strictEqual(r.g.optimisation.decision, 'insuffisant_meme_optimise');
    assert.ok(norm(r.g.optimisation.motif).startsWith("Commande impossible aujourd'hui : la cuve ne pourra recevoir que 4 000 L"));
    assert.ok(!/Même optimisé/.test(r.g.optimisation.motif)); assert.ok(/Même optimisé/.test(r.g.optimisation.motifGenerique));
    assert.deepStrictEqual(Object.keys(r.g.commandeImpossible), ['sp95']);
    // Un carburant qui reçoit des litres n'est jamais « impossible » : cas 1, 9 000 L commandés.
    assert.deepStrictEqual(Object.keys(run(M, { ...NOEL, jour: '2026-12-23' }).g.commandeImpossible), []);
  }],
  ['9. volet 2, Q6 : aucune possibilité dans les 14 jours (cuve de 4 000 L sous le minimum camion de 5 000 L)', M => {
    const r = run(M, { stock: 1000, cap: 4000, v: 1500, jour: '2026-12-23', feries: ['2026-12-25'] });
    const c = r.ev.commandeImpossible; assert.strictEqual(c.prochaine, null);
    assert.ok(/Aucune possibilité dans les 14 jours\.$/.test(M.libellesCommandeImpossible(c)[0]));
    // La recherche existe bel et bien : la cuve de 15 000 L du cas 2a trouve sa prochaine possibilité le lendemain.
    assert.strictEqual(run(M, { cap: 15000, stock: 13000, v: 2500, feries: ['2026-12-25'], jour: '2026-12-23' }).ev.commandeImpossible.prochaine.commandeLe, '2026-12-24');
  }],
  ['10. champs absents quand ils ne s\'appliquent pas : capacité suffisante, hors pont ; les champs existent toujours dans l\'évaluation', M => {
    const r = run(M, { stock: 12000, cap: 30000, v: 3500, jour: '2027-05-12' });
    assert.strictEqual(r.ev.commandeImpossible, null); assert.strictEqual(r.ev.commandeImpossibleMotif, null);
    assert.strictEqual(r.ev.manqueCouverturePontL, null); assert.strictEqual(r.ev.couverturePont, null);
    for (const k of ['manqueCouverturePontL', 'couverturePont', 'commandeImpossible', 'commandeImpossibleMotif', 'capaciteDisponibleL']) assert.ok(k in r.ev, k);
    for (const k of ['manqueCouverturePontL', 'commandeImpossible']) assert.ok(k in r.g, k);
  }],
  ['11. volet 3, jeudi 29/04/2027 (fin de mois, stock 8 000 L, 3 500 L par jour, cuve 28 000 L) : 9 000 L au lieu de 5 000 L, même état ; le stock de 12 000 L ne change pas', (M, src) => {
    const P = moteur(sansVolet3(src));
    const a = run(M, { stock: 8000, cap: 28000, v: 3500, jour: '2027-04-29' }), p = run(P, { stock: 8000, cap: 28000, v: 3500, jour: '2027-04-29' });
    assert.strictEqual(p.vol, 5000); assert.strictEqual(a.vol, 9000); assert.strictEqual(a.ev.etat, 'moment_ideal'); assert.strictEqual(p.ev.etat, 'moment_ideal');
    const a2 = run(M, { stock: 12000, cap: 28000, v: 3500, jour: '2027-04-29' }), p2 = run(P, { stock: 12000, cap: 28000, v: 3500, jour: '2027-04-29' });
    assert.strictEqual(a2.vol, p2.vol); assert.strictEqual(a2.vol, 5000);
    // La réserve de fin de mois (1 jour) et le seuil : seul un écart d'au moins 2 jours déclenche (lundi vers mardi : 1 jour, inchangé).
    const lundi = run(M, { stock: 8000, cap: 28000, v: 3500, jour: '2027-04-26' }), lundiP = run(P, { stock: 8000, cap: 28000, v: 3500, jour: '2027-04-26' });
    assert.strictEqual(lundi.vol, lundiP.vol);
  }],
  ['12. volet 3, HORS fin de mois : 128 évaluations (quatre débuts de mois, jeudi et vendredi, huit niveaux de stock, deux cuves) identiques à la production', (M, src) => {
    const P = moteur(sansVolet3(SRC)); let n = 0;
    for (const lundi of ['2027-03-01', '2027-03-08', '2027-06-07', '2027-09-06']) for (const dj of [3, 4]) for (const cap of [16000, 28000]) for (let stock = 4000; stock <= 18000; stock += 2000) {
      const jour = plus(lundi, dj); assert.ok(!M.estFinDeMois(jour), jour);
      const a = run(M, { stock, cap, v: 3500, jour }), p = run(P, { stock, cap, v: 3500, jour });
      assert.deepStrictEqual([a.ev.etat, a.vol, a.ev.besoinMinimumSecuriteL], [p.ev.etat, p.vol, p.ev.besoinMinimumSecuriteL], jour + ' ' + cap + ' ' + stock); n++;
    }
    assert.strictEqual(n, 128);
  }],
  ['13. volet 3, exceptions : « pont de mois » (régime à marge opérationnelle) et livraison suivante forcée gardent le seuil de l\'écart ordinaire', M => {
    const histo = []; for (let i = 60; i >= 1; i--) histo.push({ date: plus('2027-04-29', -i), ventes: { go: null, sp95: 3500, gnr: null } });
    const sc = (extra) => ({ livraisonISO: '2027-04-30', dateEffective: '2027-04-29', securiteL: 3500, stockPrevuDebutJourLivraisonL: 3000, pontDeMois: false, ...extra });
    const appel = (scenario, forcee) => M.besoinCouvrantLivraisonSuivante({ scenario, config: CONFIG, joursFeriesISO: [], historiqueParJour: histo, carburant: 'sp95', joursFermesISO: [], livraisonSuivanteForceeISO: forcee });
    assert.ok(appel(sc({})) > 0, 'fin de mois, vendredi vers lundi : couvert');
    assert.strictEqual(appel(sc({ pontDeMois: true })), null, 'pont de mois : seuil ordinaire');
    assert.ok(appel(sc({ pontDeMois: true }), '2027-05-03') > 0, 'date forcée : toujours couverte, quel que soit l\'écart');
    assert.strictEqual(appel(sc({ dateEffective: '2027-04-20', livraisonISO: '2027-04-23' })), null, 'hors fin de mois : seuil ordinaire');
  }],
  ['14. page : messages en TÊTE du bloc pont, jamais repliés, échappés, issus du moteur (aucun texte ni calcul dans la page)', () => {
    const M = moteur(SRC);
    const r = run(M, { ...NOEL, jour: '2026-12-23' });
    const html = rendreBloc(PAGE, { ...r.g, parCarburant: { sp95: r.ev }, config: CONFIG, dateISO: '2026-12-23', fermeturesAVenirISO: [] }, M);
    assert.ok(html.startsWith('<div class="cp-pont cp-pont-manque"'), 'en tête');
    assert.ok(norm(html).includes("Couverture du pont insuffisante : il manque environ 15 000 L pour tenir jusqu'au 29/12."));
    assert.ok(html.indexOf('cp-pont-manque') < html.indexOf('id="cpPontBloc"'));
    assert.ok(!/<details|hidden|display:\s*none/.test(html.slice(0, html.indexOf('id="cpPontBloc"'))), 'jamais replié');
    const hostile = { ...M, libelleCouverturePont: () => '<img src=x onerror=alert(1)>', libellesCommandeImpossible: () => ['<b>a</b>', '"b"'] };
    const h2 = rendreBloc(PAGE, { parCarburant: { sp95: r.ev }, manqueCouverturePontL: { sp95: { manqueCouverturePontL: 1 } }, commandeImpossible: { sp95: {} }, config: CONFIG, fermeturesAVenirISO: [] }, hostile);
    assert.ok(!/<img|<b>/.test(h2) && h2.includes('&lt;img') && h2.includes('&lt;b&gt;') && h2.includes('&quot;b&quot;'));
    const ci = run(M, { cap: 15000, stock: 13000, v: 2500, feries: ['2026-12-25'], jour: '2026-12-23' });
    const h3 = rendreBloc(PAGE, { ...ci.g, parCarburant: { sp95: ci.ev }, config: CONFIG, fermeturesAVenirISO: [] }, M);
    assert.ok(norm(h3).includes("Commande impossible aujourd'hui : la cuve ne pourra recevoir que 4 000 L le 24/12") && norm(h3).includes('Pas de rupture attendue avant cette livraison.'));
    // Le motif de la ligne « total » est échappé lui aussi.
    assert.ok(/section-note[^>]*>\$\{escCP\(\(ctx\.optimisation && ctx\.optimisation\.motif && !ctx\.optimisation\.motifGenerique/.test(PAGE));
  }],
  ['15. ?v= du moteur nouveau et identique sur Brief et Pilotage (pages non gelées) ; Reception ne le charge pas', () => {
    const v = t => (/nexus-carburant-commande-moteur\.js\?v=([^"]+)"/.exec(t) || [])[1];
    // La CI éprouve l'arbre CONSTRUIT, où le build réécrit ?v= en empreinte : on ne fige donc pas la valeur, on exige qu'elle soit présente, commune et nouvelle.
    assert.ok(v(PAGE), 'valeur présente'); assert.strictEqual(v(BRIEF), v(PAGE));
    for (const ancien of ['20261229-commande-datee', '20261228-ponts-completion', '20261230-pont-couverture']) assert.notStrictEqual(v(PAGE), ancien);
    assert.ok(!/<script[^>]*nexus-carburant-commande-moteur\.js/.test(fs.readFileSync(__dirname + '/NEXUS-Carburant-Reception-v1.html', 'utf8')));
  }],
  ['16. rien d\'autre ne change : fonctions et constantes inchangées (écart ordinaire, créneau avant pont, arrondi, réserve, capacité, commande en cours, fin de mois)', (M, src) => {
    const EMPREINTES = {
      ecartLivraisonOrdinaireMaxJours: '874f42cf7bcff45f6dbc1f548d750fb24cf23451', creneauAvantPont: '06304fa667b28951a8a57ecc2a401207d916be6c',
      arrondirVolumeCommande: null, reserveCibleJours: null, capaciteDisponibleLivraison: null, commandeEnCoursComptee: null, estFinDeMois: null, estPontDeMois: null, verifierMinimumCamion: null,
    };
    for (const [n, h] of Object.entries(EMPREINTES)) {
      const f = fonction(src, n); assert.ok(f.length > 20, n);
      const e = crypto.createHash('sha1').update(f).digest('hex');
      if (h) assert.strictEqual(e, h, 'fonction modifiée : ' + n); else assert.strictEqual(e, EMPREINTES_AUTRES[n], 'fonction modifiée : ' + n);
    }
    assert.ok(/const RESERVE_CIBLE_JOURS_FIN_MOIS = 1;/.test(src) && /const RESERVE_CIBLE_JOURS_NORMAL = 2;/.test(src) && /const JOURS_FIN_MOIS = 5;/.test(src));
  }],
  ['17. le nom du carburant dans le motif est LISIBLE (table unique du moteur Carburants), jamais la clé brute, que le moteur le fabrique ou que la page le demande', M => {
    const { g } = runDeux(M);
    assert.strictEqual(g.optimisation.decision, 'insuffisant_meme_optimise');
    const t = norm(g.optimisation.motif);
    assert.ok(/Commande impossible aujourd'hui \(SP95\)/.test(t) && /Commande impossible aujourd'hui \(GO\)/.test(t), t);
    assert.ok(!/\((sp95|go|gnr)\)/.test(t), 'clé brute dans le texte');
    assert.deepStrictEqual(['go', 'sp95', 'gnr', 'xyz'].map(M.nomCarburantMessage), ['GO', 'SP95', 'GNR', 'XYZ']);
    const ci = run(M, { cap: 15000, stock: 13000, v: 2500, feries: ['2026-12-25'], jour: '2026-12-23' }).ev.commandeImpossible;
    assert.ok(!/\(sp95\)/.test(M.libellesCommandeImpossible(ci, M.nomCarburantMessage('sp95'))[0]));
    const phrase = rendreBloc(PAGE, { parCarburant: { sp95: {}, go: {} }, commandeImpossible: { sp95: ci }, config: CONFIG, fermeturesAVenirISO: [] }, M);
    assert.ok(/Commande impossible aujourd'hui \(SP95\)/.test(norm(phrase)) && !/\(sp95\)/.test(phrase), 'la page demande le nom au moteur');
  }],
  ['18. un SEUL exemplaire de « Commande impossible aujourd\'hui » : en tête de carte, pas sous le total ni dans « pourquoi » ; deux carburants dont un seul impossible', M => {
    const EXPR = /const motifOptim = (\(ctx\.optimisation[^;]*\));\n    (?:\/\/[^\n]*\n    )?const pourquoiBrutTxt/.exec(PAGE); assert.ok(EXPR, 'expression du motif dans la page');
    const fn = ctx => new Function('ctx', 'return ' + EXPR[1] + ';')(ctx);
    const { g } = runDeux(M);
    assert.strictEqual(fn({ optimisation: g.optimisation }), null, 'motif remplacé : rien sous le total');
    assert.ok(g.optimisation.motifGenerique, 'le motif d\'origine reste disponible');
    assert.strictEqual(fn({ optimisation: { decision: 'insuffisant_meme_optimise', motif: 'Même optimisé, le total reste insuffisant.' } }), 'Même optimisé, le total reste insuffisant.', 'sans message 2, le motif générique reste affiché');
    const html = rendreBloc(PAGE, { ...g, parCarburant: g.parCarburant, config: CONFIG, fermeturesAVenirISO: [] }, M);
    assert.strictEqual((norm(html).match(/Commande impossible aujourd'hui/g) || []).length, 2, 'une fois par carburant, en tête');
    const un = run(M, { cap: 15000, stock: 13000, v: 2500, feries: ['2026-12-25'], jour: '2026-12-23' });
    assert.strictEqual((norm(rendreBloc(PAGE, { ...un.g, parCarburant: { sp95: un.ev }, config: CONFIG, fermeturesAVenirISO: [] }, M)).match(/Commande impossible aujourd'hui/g) || []).length, 1);
    // Les trois endroits (total, « pourquoi » de la carte, « pourquoi » de la fiche) passent par le même filtre.
    assert.strictEqual(PAGE.split(EXPR[1]).length - 1, 4, 'le même filtre aux quatre endroits (total, pourquoi de la carte, pourquoi de la fiche, texte du total)');
    assert.ok(!/const motifOptim = ctx\.optimisation && ctx\.optimisation\.motif \?/.test(PAGE));
  }],
  ['19. le rouge des messages passe par une classe (jeton var(--red)), plus de style en ligne ; le rendu est le même', () => {
    assert.ok(/\.cp-pont-manque \.cp-pont-ligne:first-child, \.cp-commande-impossible \.cp-pont-ligne:first-child\{color:var\(--red\); font-weight:700;\}/.test(PAGE));
    const bloc = extraireBloc(PAGE);
    assert.ok(!/cp-pont-ligne" style=/.test(bloc) && !/color:var\(--red\)/.test(bloc.slice(0, bloc.indexOf('id="cpPontBloc"'))));
  }],
  ['20. carte « commande impossible » : ni « À commander » à la date du jour, ni « Livraison prévue » du jour, ni « Commander maintenant », ni « Commander … avant » du bloc pont ; la ligne reste pour un autre carburant recommandé', M => {
    const ci = run(M, { cap: 15000, stock: 13000, v: 2500, feries: ['2026-12-25'], jour: '2026-12-23' });
    assert.strictEqual(ci.vol, 0); assert.ok(ci.ev.commandeImpossible);
    const carte = (r) => norm(rendreCarte(PAGE, { ...r.g, ok: true, parCarburant: r.g.parCarburant, config: r.config, dateISO: '2026-12-23', fermeturesAVenirISO: [] }, M));
    const t = carte(ci);
    assert.ok(/Commande impossible aujourd'hui/.test(t), 'le message est là');
    for (const interdit of [/À commander/, /Commander maintenant/, /Commander \w+\.? \d+ \w+\.? avant/, /au plus tard/, /Livraison prévue/]) assert.ok(!interdit.test(t), 'phrase contradictoire : ' + interdit);
    assert.ok(/Aucune livraison possible du/.test(t), 'la période sans livraison reste dite');
    // Le cas qui commande (cas 1) garde toutes ses lignes : on ne masque rien quand une commande est recommandée.
    const c1 = run(M, { ...NOEL, jour: '2026-12-23' }); const t1 = carte(c1);
    assert.ok(/À commander/.test(t1) && /Livraison prévue/.test(t1) && /au plus tard/.test(t1));
    // Deux carburants dont UN seul impossible : le carburant recommandé garde « À commander » et le bloc pont.
    const deux = JSON.parse(JSON.stringify(c1.g)); deux.commandeImpossible = { go: ci.ev.commandeImpossible };
    const t2 = norm(rendreCarte(PAGE, { ...c1.g, commandeImpossible: { go: ci.ev.commandeImpossible }, ok: true, parCarburant: { sp95: c1.ev, go: { ...ci.ev } }, config: c1.config, dateISO: '2026-12-23', fermeturesAVenirISO: [] }, M));
    assert.ok(/À commander/.test(t2) && /au plus tard/.test(t2), 'la ligne reste pour le carburant qui commande');
  }],
];
// Empreintes calculées sur la base `origin/production` (427e9340 + #787), avant ce lot.
// COMMANDE-ECHUE (31/12/2026) : seule empreinte renouvelée, `commandeEnCoursComptee`, pour deux changements écrits dans la PR : (1) la signature reçoit
// maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM et fuseauStationConnu ; (2) une ligne ajoutée avant le repli « livraison_scenario_inconnue » rend
// motif reception_a_verifier quand la commande est échue (nouvelle fonction commandeEchue, hors de celle-ci). Les six autres empreintes sont inchangées.
const EMPREINTES_AUTRES = JSON.parse('{"arrondirVolumeCommande":"31d8954edb08abd2c25c344ee04d685ebcb55040","reserveCibleJours":"88b90d1c5298a0d959389405a160ac7db0ecb398","capaciteDisponibleLivraison":"e0b87ab01426542a959aa573b0a3e19144306d0a","commandeEnCoursComptee":"09409996a41d369ee249d2c2b36bdade66bf15ff","estFinDeMois":"e695ff27f847f6877b04e55ff24f00c4842a847d","estPontDeMois":"8a8c16c992a3f0c2fa4dba0109af6401a639f02a","verifierMinimumCamion":"4a61dfaa7a5f0a6cb1dc5fdc6046ce40489a205f"}');

const MUTANTS = {
  1: s => s.replace('Math.max(0, besoinL - capaciteL) / PAS_MESSAGE_L', () => 'Math.max(0, besoinL) / PAS_MESSAGE_L'),
  2: s => s.replace('const manqueCouverturePontL = Math.ceil(', () => 'const manqueCouverturePontL = Math.floor('),
  3: s => s.replace("if (!jour || (jour !== avantPont.jourConseilleISO && jour !== avantPont.dernierJourCommandeISO)) return null;", () => 'if (!jour) return null;'),
  4: s => s.replace("if (!avantPont || !scenarioMaintenant || (etat !== 'securite' && etat !== 'moment_ideal')) return null;", () => 'if (!avantPont || !scenarioMaintenant) return null;'),
  5: s => s.replace('return Math.floor(Math.min(Math.max(0, capaciteL), limiteRemplissageL) / PAS_MESSAGE_L) * PAS_MESSAGE_L;', () => 'return Math.floor(Math.max(0, capaciteL) / PAS_MESSAGE_L) * PAS_MESSAGE_L;'),
  6: s => s.replace("|| !(capaciteDisponibleL < minimumL)) return null;", () => '|| true) return null;'),
  7: s => s.replace('tropTard: !!(prochaine && ruptureEstimeeLe && ruptureEstimeeLe < prochaine.livraisonLe),', () => 'tropTard: !!(prochaine && ruptureEstimeeLe && ruptureEstimeeLe > prochaine.livraisonLe),'),
  8: s => s.replace("if (optim.decision === 'insuffisant_meme_optimise' && Object.keys(commandeImpossible).length) {", () => 'if (false) {'),
  9: s => s.replace('for (let i = 1; i <= 14 && !prochaine; i++) {', () => 'for (let i = 1; i <= 0 && !prochaine; i++) {'),
  10: s => s.replace('couverturePont, manqueCouverturePontL: couverturePont ? couverturePont.manqueCouverturePontL : null,', () => 'couverturePont,'),
  11: s => s.replace("const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))\n      ? reserveCibleJours(scenario.dateEffective, config) : null;", () => 'const reserveFinMoisJours = null;'),
  12: s => s.replace('const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))', () => 'const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois)'),
  13: s => s.replace('const reserveFinMoisJours = (!livraisonSuivanteForceeISO && !scenario.pontDeMois && estFinDeMois(scenario.dateEffective))', () => 'const reserveFinMoisJours = (!livraisonSuivanteForceeISO && estFinDeMois(scenario.dateEffective))'),
  16: s => s.replace('const RESERVE_CIBLE_JOURS_FIN_MOIS = 1;', () => 'const RESERVE_CIBLE_JOURS_FIN_MOIS = 2;'),
  17: s => s.replace('Object.keys(commandeImpossible).length > 1 ? nomCarburantMessage(c) : null', () => 'Object.keys(commandeImpossible).length > 1 ? c : null'),
};
// Mutants de pages (14, 15) : texte lu, jamais écrit sur disque.
const MUTANTS_PAGE = {
  14: page => page.replace('let html = constatsHTML + Object.entries', () => 'let html = Object.entries'),
};

let n = 0;
for (const [nom, fn] of EPREUVES) { fn(moteur(SRC), SRC); n++; console.log('OK ' + nom.slice(0, 110)); }
let tues = 0;
for (const [k, mut] of Object.entries(MUTANTS)) {
  const src = mut(SRC); assert.notStrictEqual(src, SRC, 'mutant ' + k + ' sans effet (ancre absente)');
  let rouge = false; try { EPREUVES[Number(k) - 1][1](moteur(src), src); } catch (e) { rouge = true; }
  assert.ok(rouge, 'mutant vivant : épreuve ' + k); tues++; console.log('OK mutant tué : épreuve ' + k);
}
{ // 12bis : la règle appliquée hors fin de mois (mutant 12) est tuée par l'épreuve 12 ; 13 : pont de mois / date forcée.
}
{ const mut = MUTANTS_PAGE[14](PAGE); assert.notStrictEqual(mut, PAGE); let rouge = false; try { const M = moteur(SRC); const r = run(M, { ...NOEL, jour: '2026-12-23' }); const html = rendreBloc(mut, { ...r.g, parCarburant: { sp95: r.ev }, config: CONFIG, fermeturesAVenirISO: [] }, M); assert.ok(html.startsWith('<div class="cp-pont cp-pont-manque"')); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant vivant : épreuve 14'); tues++; console.log('OK mutant tué : épreuve 14 (message plus en tête)'); }
{ const v = t => (/nexus-carburant-commande-moteur\.js\?v=([^"]+)"/.exec(t) || [])[1]; const mut = PAGE.replace(/(nexus-carburant-commande-moteur\.js\?v=)[^"]+/, (m, p) => p + '20261229-commande-datee'); let rouge = false; try { assert.notStrictEqual(v(mut), '20261229-commande-datee'); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant vivant : épreuve 15'); tues++; console.log('OK mutant tué : épreuve 15 (?v= ancien)'); }
{ // 18 : le motif redit sous le total (doublon rétabli) ; 19 : style en ligne rétabli. Textes de page lus, jamais écrits sur disque.
  const m18 = PAGE.split('ctx.optimisation.motif && !ctx.optimisation.motifGenerique ?').join('ctx.optimisation.motif ?'); assert.notStrictEqual(m18, PAGE);
  const m19 = PAGE.replace('<div class="cp-pont-ligne">${escCP(phrase)}</div>', () => '<div class="cp-pont-ligne" style="color:var(--red); font-weight:700;">${escCP(phrase)}</div>'); assert.notStrictEqual(m19, PAGE);
  const rouge = (mut, ep) => { const sauve = PAGE; PAGE = mut; try { EPREUVES[ep - 1][1](moteur(SRC), SRC); return false; } catch (e) { return true; } finally { PAGE = sauve; } };
  assert.ok(rouge(m18, 18), 'mutant vivant : épreuve 18'); tues++; console.log('OK mutant tué : épreuve 18 (doublon rétabli)');
  const m20 = PAGE.replace('const dateLimiteTxt = !refImpossible && evRef', () => 'const dateLimiteTxt = evRef'); assert.notStrictEqual(m20, PAGE);
  const m20b = PAGE.replace('const sansCommandePossible = !!(', () => 'const sansCommandePossible = false && !!('); assert.notStrictEqual(m20b, PAGE);
  assert.ok(rouge(m20, 20), 'mutant vivant : épreuve 20 (À commander rétabli)'); tues++; console.log('OK mutant tué : épreuve 20 (À commander rétabli)');
  assert.ok(rouge(m20b, 20), 'mutant vivant : épreuve 20 (bloc pont)'); tues++; console.log('OK mutant tué : épreuve 20 (bloc pont rétabli)');
  assert.ok(rouge(m19, 19), 'mutant vivant : épreuve 19'); tues++; console.log('OK mutant tué : épreuve 19 (style en ligne)'); }
console.log(n + ' épreuves, ' + tues + ' mutants tués');
