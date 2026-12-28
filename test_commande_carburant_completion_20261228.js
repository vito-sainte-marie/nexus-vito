// Complétion vers le minimum camion avec plusieurs carburants urgents (28/12/2026). Données FICTIVES (Station A).
// Le correctif du pont (#747) est déjà dans production.
// Les valeurs « production » (71f2e1e8, avec #747) de la grille sont écrites en dur : [date, heure, stock a, stock b, camion complet actif,
// état, besoin a, besoin b, décision de l'optimisation, commande recommandée].
const fs = require('fs'); const path = require('path'); const vm = require('vm');
let echecs = 0, reussis = 0;
function ok(c, m) { if (c) reussis++; else { echecs++; console.error('ÉCHEC : ' + m); } }
function egal(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), m + ' (attendu ' + JSON.stringify(b) + ', obtenu ' + JSON.stringify(a) + ')'); }
function charger(src) {
  const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'nexus-carburant-moteur.js'), 'utf8'), ctx);
  vm.runInContext(src, ctx); return ctx.NexusCarburantCommandeMoteur;
}
const SRC = fs.readFileSync(path.join(__dirname, 'nexus-carburant-commande-moteur.js'), 'utf8');
const M = charger(SRC);
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 3000, maximum_camion_litres: 36000, stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1 };
const CONSO = { a: 2000, b: 3000 };
function rejouer(Mx, d, h, st, vcp, cap) {
  const hist = []; for (let i = 70; i >= 1; i--) hist.push({ date: Mx.ajouterJoursISO(d, -i), ventes: { a: 2000, b: 3000 } });
  const capa = cap || { a: 20000, b: 20000 };
  const ev = {};
  ['a', 'b'].forEach(c => { const e = Mx.evaluerCarburant({ carburant: c, maintenantISO: d, heureMaintenantHHMM: h, config: CONFIG, joursFeriesISO: ['2026-12-25', '2027-01-01'], stockActuelL: st[c], limiteRemplissageL: st[c] - CONSO[c] + capa[c], consommationMoyenneJour: CONSO[c], historiqueParJour: hist, commandeEnCoursVolumeL: 0, stockFiable: true }); e.consommationMoyenneJour = CONSO[c]; ev[c] = e; });
  const g = Mx.construireEvaluationGlobale({ evaluationsParCarburant: ev, config: CONFIG, capacitesDisponiblesL: capa, viserCamionComplet: vcp });
  return { ev, g, ligne: [g.etatGlobal, Math.round(ev.a.besoinMinimumSecuriteL), Math.round(ev.b.besoinMinimumSecuriteL), g.optimisation && g.optimisation.decision, g.commandeRecommandee ? g.commandeRecommandee.volumes : null] };
}

// ---------- 1. Grille ordinaire identique à production ----------
const IDENTIQUES = [["2027-01-11","09:00",30000,40000,true,"confortable",0,0,"attendre",null],["2027-01-11","09:00",12000,15000,true,"a_anticiper",0,0,"attendre",null],["2027-01-11","09:00",8000,9000,true,"moment_ideal",0,0,"commander",{"b":20000,"a":16000}],["2027-01-11","09:00",5000,6000,true,"securite",1000,3000,"commander",{"a":17000,"b":19000}],["2027-01-12","09:00",30000,40000,true,"confortable",0,0,"attendre",null],["2027-01-12","09:00",12000,15000,true,"a_anticiper",0,0,"attendre",null],["2027-01-12","09:00",8000,9000,true,"moment_ideal",0,0,"commander",{"b":20000,"a":16000}],["2027-01-12","09:00",5000,6000,true,"securite",1000,3000,"commander",{"a":17000,"b":19000}],["2027-01-13","09:00",30000,40000,true,"confortable",0,0,"attendre",null],["2027-01-13","09:00",12000,15000,true,"a_anticiper",0,0,"attendre",null],["2027-01-13","09:00",8000,9000,true,"moment_ideal",0,0,"commander",{"b":20000,"a":16000}],["2027-01-13","09:00",5000,6000,true,"securite",1000,3000,"commander",{"a":17000,"b":19000}],["2027-01-14","09:00",30000,40000,true,"confortable",0,0,"attendre",null],["2027-01-14","09:00",12000,15000,true,"moment_ideal",0,0,"commander",{"b":20000,"a":16000}],["2027-01-14","09:00",8000,9000,true,"moment_ideal",0,0,"commander",{"a":16000,"b":20000}],["2027-01-14","09:00",5000,6000,true,"securite",1000,3000,"commander",{"a":17000,"b":19000}],["2027-01-15","09:00",30000,40000,true,"confortable",0,0,"attendre",null],["2027-01-15","09:00",12000,15000,true,"moment_ideal",0,0,"commander",{"b":20000,"a":16000}],["2027-01-15","09:00",8000,9000,true,"securite",2000,6000,"commander",{"a":17000,"b":19000}],["2027-01-15","09:00",5000,6000,true,"securite",5000,9000,"commander",{"a":17000,"b":19000}],["2027-01-11","09:00",30000,40000,false,"confortable",0,0,"attendre",null],["2027-01-11","09:00",12000,15000,false,"a_anticiper",0,0,"attendre",null],["2027-01-11","09:00",8000,9000,false,"moment_ideal",0,0,"commander",{"b":3000}],["2027-01-11","09:00",5000,6000,false,"securite",1000,3000,"commander",{"a":2000,"b":4000}],["2027-01-12","09:00",30000,40000,false,"confortable",0,0,"attendre",null],["2027-01-12","09:00",12000,15000,false,"a_anticiper",0,0,"attendre",null],["2027-01-12","09:00",8000,9000,false,"moment_ideal",0,0,"commander",{"b":3000}],["2027-01-12","09:00",5000,6000,false,"securite",1000,3000,"commander",{"a":2000,"b":4000}],["2027-01-13","09:00",30000,40000,false,"confortable",0,0,"attendre",null],["2027-01-13","09:00",12000,15000,false,"a_anticiper",0,0,"attendre",null],["2027-01-13","09:00",8000,9000,false,"moment_ideal",0,0,"commander",{"b":3000}],["2027-01-13","09:00",5000,6000,false,"securite",1000,3000,"commander",{"a":2000,"b":4000}],["2027-01-14","09:00",30000,40000,false,"confortable",0,0,"attendre",null],["2027-01-14","09:00",12000,15000,false,"moment_ideal",0,0,"commander",{"b":3000}],["2027-01-14","09:00",5000,6000,false,"securite",1000,3000,"commander",{"a":2000,"b":4000}],["2027-01-15","09:00",30000,40000,false,"confortable",0,0,"attendre",null],["2027-01-15","09:00",12000,15000,false,"moment_ideal",0,0,"commander",{"b":3000}],["2027-01-15","09:00",8000,9000,false,"securite",2000,6000,"commander",{"a":3000,"b":7000}],["2027-01-15","09:00",5000,6000,false,"securite",5000,9000,"commander",{"a":6000,"b":10000}]];
IDENTIQUES.forEach(x => { const r = rejouer(M, x[0], x[1], { a: x[2], b: x[3] }, x[4]); egal(r.ligne, x.slice(5), 'grille identique à production ' + x.slice(0, 5).join(' ')); });
ok(IDENTIQUES.length >= 39, 'la grille couvre au moins 39 cas ordinaires (5 dates, 4 niveaux de stock, camion complet actif et inactif)');

// ---------- 2. Le défaut : deux urgents, total sous le minimum ----------
// Valeurs production 71f2e1e8 : insuffisant_meme_optimise, aucune proposition.
const DEFAUT_PROD = [["2027-01-13","09:00",6000,7000,true,"securite",0,2000,"insuffisant_meme_optimise",null],["2027-01-13","09:00",6000,7000,false,"securite",0,2000,"insuffisant_meme_optimise",null]];
DEFAUT_PROD.forEach(x => { ok(x[8] === 'insuffisant_meme_optimise' && x[9] === null, 'production : aucune proposition ' + x.slice(0, 5).join(' ')); });
const d1 = rejouer(M, '2027-01-13', '09:00', { a: 6000, b: 7000 }, false);
egal([d1.ligne[0], d1.ligne[1], d1.ligne[2]], ['securite', 0, 2000], 'cas fictif : état et besoins inchangés (A 0 L, B 2 000 L)');
egal(d1.ligne[3], 'commander', 'cas fictif : une proposition');
const tot1 = Object.values(d1.g.commandeRecommandee.volumes).reduce((s, v) => s + v, 0);
ok(tot1 >= CONFIG.minimum_camion_litres, 'cas fictif : le total atteint le minimum camion');
// Répartition au prorata de la consommation sur le moteur pur : A 2 000 L par jour, B 3 000 L par jour.
const parC = { a: { etat: 'securite', besoinMinimumSecuriteL: 0, consommationMoyenneJour: 2000, stockPrevuLivraisonL: 6000 }, b: { etat: 'securite', besoinMinimumSecuriteL: 2000, consommationMoyenneJour: 3000, stockPrevuLivraisonL: 7000 } };
const o1 = M.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 20000, b: 20000 }, viserCamionComplet: false });
egal(o1.decision, 'commander', 'prorata : une décision de commander');
// Manque de 1 000 L : 400 L pour A, 600 L pour B, en plus du besoin de 2 000 L de B.
ok(Math.abs(o1.volumesRetenus.a - 400) < 1 && Math.abs(o1.volumesRetenus.b - 2600) < 1, 'prorata : A 400 L, B 2 600 L');
ok(Math.abs(o1.total - 3000) < 1, 'prorata : total égal au minimum camion');

// Deux urgents au besoin nul, camion complet inactif (14/01, 8 000 et 9 000 L) : production (avec #747) répartissait par priorité
// {a:1000, b:3000} ; la règle unique au prorata donne {a:2000, b:1000}. Seul écart de la grille hors cas fictif, voulu.
const z = rejouer(M, '2027-01-14', '09:00', { a: 8000, b: 9000 }, false);
egal(z.ligne, ['moment_ideal', 0, 0, 'commander', { a: 2000, b: 1000 }], 'deux urgents au besoin nul : répartition au prorata');
ok(Object.values(z.g.commandeRecommandee.volumes).reduce((s, v) => s + v, 0) >= CONFIG.minimum_camion_litres, 'deux urgents au besoin nul : minimum camion atteint');

// ---------- 3. Un urgent plafonné par sa capacité : le surplus va à l autre ----------
const o2 = M.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 200, b: 20000 }, viserCamionComplet: false });
egal(o2.decision, 'commander', 'plafond : une décision de commander');
ok(Math.abs(o2.volumesRetenus.a - 200) < 1 && Math.abs(o2.volumesRetenus.b - 2800) < 1, 'plafond : A plafonné à 200 L, le reste (800 L) va à B');
ok(o2.volumesRetenus.a <= 200 + 0.01, 'plafond : la capacité de A est respectée');

// ---------- 4. Capacité réellement insuffisante : le motif reste juste ----------
const o3 = M.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 100, b: 2300 }, viserCamionComplet: false });
egal(o3.decision, 'insuffisant_meme_optimise', 'capacité : aucune proposition possible');
ok(/capacités disponibles insuffisantes/.test(o3.motif), 'capacité : le motif capacités est dit parce qu il est vrai');

// Capacités inconnues : pas de proposition, et le motif ne parle pas de capacités.
const o3b = M.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: {}, viserCamionComplet: false });
ok(o3b.decision === 'insuffisant_meme_optimise' && !/capacités disponibles insuffisantes/.test(o3b.motif), 'capacités inconnues : le motif faux n est pas dit');

// ---------- 5. Un seul urgent : identique à aujourd hui ----------
const un = { a: { etat: 'securite', besoinMinimumSecuriteL: 500, consommationMoyenneJour: 2000, stockPrevuLivraisonL: 6000 }, b: { etat: 'confortable', besoinMinimumSecuriteL: 0, consommationMoyenneJour: 3000, stockPrevuLivraisonL: 50000 } };
const o4 = M.optimiserCommandeMultiCarburant({ parCarburant: un, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 20000, b: 20000 }, viserCamionComplet: false });
egal([o4.decision, o4.volumesRetenus], ['commander', { a: 3000 }], 'un seul urgent : complété seul jusqu au minimum, comme production');

// ---------- 6. Camion complet actif après la complétion ----------
const d2 = rejouer(M, '2027-01-13', '09:00', { a: 6000, b: 7000 }, true);
egal(d2.ligne[3], 'commander', 'camion complet : une proposition');
ok(d2.g.commandeRecommandee.total > tot1 && d2.g.commandeRecommandee.total <= 36000, 'camion complet : appliqué après la complétion au minimum, sous le maximum');


// ---------- Mutants (règle 12.10) ----------
function verdict(Mx) {
  let rouge = false;
  const a = Mx.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 20000, b: 20000 }, viserCamionComplet: false });
  if (a.decision !== 'commander' || Math.abs(a.volumesRetenus.a - 400) > 1 || Math.abs(a.volumesRetenus.b - 2600) > 1) rouge = true;
  const b = Mx.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 200, b: 20000 }, viserCamionComplet: false });
  if (b.decision !== 'commander' || b.volumesRetenus.a > 200.01 || Math.abs(b.volumesRetenus.b - 2800) > 1) rouge = true;
  const c = Mx.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 100, b: 2300 }, viserCamionComplet: false });
  if (c.decision !== 'insuffisant_meme_optimise' || !/capacités disponibles insuffisantes/.test(c.motif || '')) rouge = true;
  const c2 = Mx.optimiserCommandeMultiCarburant({ parCarburant: parC, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: {}, viserCamionComplet: false });
  if (/capacités disponibles insuffisantes/.test(c2.motif || '')) rouge = true;
  const u = Mx.optimiserCommandeMultiCarburant({ parCarburant: un, minimumCamionL: 3000, maximumCamionL: 36000, capacitesDisponiblesL: { a: 20000, b: 20000 }, viserCamionComplet: false });
  if (JSON.stringify(u.volumesRetenus) !== JSON.stringify({ a: 3000 })) rouge = true;
  const r = rejouer(Mx, '2027-01-13', '09:00', { a: 6000, b: 7000 }, true);
  if (!r.g.commandeRecommandee || r.g.commandeRecommandee.total <= 3000) rouge = true;
  IDENTIQUES.forEach(x => { if (JSON.stringify(rejouer(Mx, x[0], x[1], { a: x[2], b: x[3] }, x[4]).ligne) !== JSON.stringify(x.slice(5))) rouge = true; });
  return rouge;
}
function mutant(nom, de, vers) {
  const n = SRC.split(de).length - 1;
  if (n !== 1) { ok(false, 'mutant « ' + nom + ' » : ancre trouvée ' + n + ' fois'); return; }
  const log = console.error; console.error = () => {};
  let tue; try { tue = verdict(charger(SRC.replace(de, () => vers))); } catch (e) { tue = true; } finally { console.error = log; }
  ok(tue, 'mutant « ' + nom + ' » non détecté');
}
if (!process.env.SANS_MUTANTS) {
  mutant('complétion pour un seul urgent seulement (défaut réintroduit)', '} else if (urgents.length > 1 && capacitesDisponiblesL) {', '} else if (false) {');
  mutant('répartition non proportionnelle (parts égales)', 'const p = Number(parCarburant[c].consommationMoyenneJour) || 0; poids[c] = p; sommePoids += p;', 'poids[c] = 1; sommePoids += 1;');
  mutant('capacité non respectée', 'const part = Math.min(reste * poids[c] / sommePoids, restantCap[c]);', 'const part = reste * poids[c] / sommePoids;');
  mutant('surplus du plafonné non redistribué', 'while (reste > 0.01 && actifs.length && garde++ < 10) {', 'while (reste > 0.01 && actifs.length && garde++ < 1) {');
  mutant('camion complet appliqué avant la complétion au minimum', 'if (viserCamionComplet) {\n      const complement', 'if (false) {\n      const complement');
  mutant('motif faux conservé', 'const motifInsuffisant = (capacitesConnues && capaciteUrgents < minimumCamionL)', 'const motifInsuffisant = (true)');
  mutant('semaine ordinaire modifiée : complétion même au-dessus du minimum', '        const manque = minimumCamionL - total;', '        const manque = minimumCamionL + 1000 - total;');
}
console.log(reussis + ' contrôles réussis, ' + echecs + ' échec(s)');
if (echecs) process.exit(1);
