// Lot 3 (décision du gérant du 13/12/2026) : la page Paramètres > Rappels passe sur la table `rappels`
// (option A : rappels ponctuels), sans calendrier codé en dur ni localStorage, avec importation unique.
'use strict';
const fs = require('fs');
const assert = require('assert');
const vm = require('vm');
let n = 0;
function ok(c, m) { assert.ok(c, m); n++; console.log('ok  ' + m); }
const lire = f => fs.readFileSync(f, 'utf8');
const R = require('./nexus-rappels-import.js');
const PAGE = lire('NEXUS-Parametres-Rappels-v1.html');
const SRC = lire('nexus-rappels-import.js');

// ---- Prochaine échéance (date pure)
const J = '2026-12-13';   // dimanche
ok(R.prochaineEcheance('une_fois', '2026-12-20', J) === '2026-12-20', 'une fois, à venir : sa date');
ok(R.prochaineEcheance('une_fois', '2026-12-13', J) === '2026-12-13', 'une fois, aujourd\'hui : aujourd\'hui');
ok(R.prochaineEcheance('une_fois', '2026-12-01', J) === null, 'une fois, passé : rien');
ok(R.prochaineEcheance('journalier', '2026-01-05', J) === J, 'journalier : aujourd\'hui');
ok(R.prochaineEcheance('hebdomadaire', '2026-12-01', J) === '2026-12-15', 'hebdomadaire (mardi) : le prochain mardi');
ok(R.prochaineEcheance('hebdomadaire', '2026-12-06', J) === J, 'hebdomadaire (dimanche) : aujourd\'hui');
ok(R.prochaineEcheance('mensuel', '2026-01-05', J) === '2027-01-05', 'mensuel (le 5) : le 5 du mois suivant');
ok(R.prochaineEcheance('mensuel', '2026-01-31', '2026-02-10') === '2026-02-28', 'mensuel (le 31) : dernier jour d\'un mois court');
ok(R.prochaineEcheance('mensuel', '2026-01-13', J) === J, 'mensuel (le 13) : aujourd\'hui');
ok(R.prochaineEcheance('annuel', '2020-03-02', J) === '2027-03-02' && R.prochaineEcheance('annuel', '2024-02-29', J) === '2027-02-28', 'annuel : prochaine date, 29 février ramené au 28');
ok(R.prochaineEcheance('une_fois', 'pas une date', J) === null && R.prochaineEcheance('journalier', null, J) === null, 'date illisible : rien');

// ---- Plan d'importation
const manuels = [
  { titre: 'Assurance', date: '2026-12-20', heure: '08:00', frequence: 'une_fois' },
  { titre: 'Anniversaire', date: '2020-03-02', heure: '09:00', frequence: 'annuel' },
  { titre: 'Vieux', date: '2026-01-02', heure: '08:00', frequence: 'une_fois' },
  { titre: 'Déjà là', date: '2026-12-22', heure: '08:00', frequence: 'une_fois' },
  { titre: '', date: '2026-12-22' }, { titre: 'Sans date', date: 'x' }, null,
  { titre: 'Doublon', date: '2026-12-24', frequence: 'une_fois' }, { titre: 'Doublon', date: '2026-12-24', frequence: 'une_fois' },
];
const plan = R.planImportRappels(manuels, [{ texte: 'Déjà là', date_echeance: '2026-12-22' }], J);
ok(plan.aCreer.map(r => r.texte + '@' + r.date_echeance).join() === 'Assurance@2026-12-20,Anniversaire@2027-03-02,Doublon@2026-12-24', 'plan : à créer = rappels à venir, récurrent ramené à sa prochaine échéance');
ok(plan.aCreer[1].recurrent === true && plan.aCreer[0].recurrent === false, 'plan : les rappels qui se répétaient sont signalés');
ok(plan.passes === 1 && plan.dejaPresents === 2 && plan.invalides === 3, 'plan : passés, déjà présents (table puis doublon), illisibles comptés');
ok(R.planImportRappels(null, [], J).aCreer.length === 0 && R.planImportRappels(manuels, [], J).aCreer.length === 4, 'plan : entrée absente sans effet ; sans existant, le doublon seul est dédoublonné');
ok(R.lireManuels('pas du json').length === 0 && R.lireManuels(null).length === 0 && R.lireManuels('{"a":1}').length === 0 && R.lireManuels('[{"titre":"x"}]').length === 1, 'lecture du localStorage : jamais d\'exception');

// ---- Prochaine passation
const L = [
  { texte: R.TEXTE_PASSATION, date_echeance: '2026-12-11', fait: false }, { texte: R.TEXTE_PASSATION, date_echeance: '2027-01-08', fait: false },
  { texte: R.TEXTE_PASSATION, date_echeance: '2026-12-25', fait: true }, { texte: R.TEXTE_PASSATION, date_echeance: '2026-12-26', fait: false }, { texte: 'Autre', date_echeance: '2026-12-14', fait: false },
];
ok(R.prochainePassation(L, J).date_echeance === '2026-12-26', 'prochaine passation : première non faite, à venir, du bon texte');
ok(R.prochainePassation([], J) === null && R.prochainePassation(null, J) === null, 'aucune date enregistrée : null (la page dit qu\'aucune date n\'est enregistrée)');
ok(R.passationsAVenir(L, J).map(r => r.date_echeance).join() === '2026-12-25,2026-12-26,2027-01-08' && R.joursEntre(J, '2026-12-25') === 12, 'passations à venir triées ; écart en jours');

// ---- La page
ok(!/CALENDRIER/.test(PAGE) && !/"date_commande"/.test(PAGE), 'plus de calendrier codé en dur dans la page');
const sansImport = PAGE.replace(/const CLE_MANUELS = 'nexus_rappels_manuels';/, '');
ok(!/nexus_rappels_manuels/.test(sansImport) && (PAGE.match(/CLE_MANUELS/g) || []).length >= 3, 'le localStorage des rappels manuels n\'est touché que par l\'importation (clé nommée une seule fois)');
const util = (PAGE.match(/localStorage\.(getItem|setItem|removeItem)\(([^)]*)\)/g) || []).filter(t => /CLE_MANUELS|CLE_IMPORT_FAIT/.test(t));
ok(util.every(t => /CLE_MANUELS|CLE_IMPORT_FAIT/.test(t)) && !/chargerRappelsManuels|sauvegarderRappelsManuels/.test(PAGE), 'plus de chargerRappelsManuels ni sauvegarderRappelsManuels');
ok(/from\('rappels'\)\.insert\(\{ site: employee\.site_id/.test(PAGE) && /\.update\(\{ fait: c\.checked/.test(PAGE) && /from\('rappels'\)\.delete\(\)\.eq\('id'/.test(PAGE) && /from\('rappels'\)\s*\n?\s*\.select\(/.test(PAGE.replace(/\s+/g, ' ').replace(/from\('rappels'\) \.select/, "from('rappels')\n.select")), 'création, fait ou non fait, suppression et liste passent par la table rappels');
ok(!/id="r_frequence"|id="r_heure"/.test(PAGE), 'plus de fréquence ni d\'heure dans le formulaire (option A)');
ok(/Aucune date de passation n\\'est enregistrée/.test(PAGE), 'sans date : le bandeau dit qu\'aucune date n\'est enregistrée au lieu d\'être vide');
ok(/<script src="nexus-rappels-import\.js\?v=/.test(PAGE), 'la page charge le module pur');
// Importation : l'effacement du localStorage vient APRÈS le succès de l'insertion
const iImp = PAGE.indexOf("document.getElementById('importerRappels')");
const bloc = PAGE.slice(iImp, PAGE.indexOf("document.getElementById('ignorerImport')"));
ok(bloc.indexOf("if (error)") > 0 && bloc.indexOf("return; }") > 0 && bloc.indexOf('localStorage.removeItem') > bloc.indexOf('return; }'), 'importation : un échec d\'insertion sort avant tout effacement local');
ok(/ignorerImport[\s\S]*setItem\(CLE_IMPORT_FAIT, '1'\)[\s\S]{0,80}afficherImport/.test(PAGE) && !/ignorerImport'\)\.addEventListener\('click', \(\) => \{[^}]*removeItem/.test(PAGE), '« Ignorer » pose le drapeau sans rien effacer');
ok(/if \(lignes === null \|\| !jour\) return;/.test(PAGE), 'sans lecture de la table ni jour fiable, aucune importation n\'est proposée');
ok(/nexusAujourdhuiStation\(employee\.site_id\)/.test(PAGE), 'le jour est celui de la station');
ok(/nexusRequireGestion\(employee\)/.test(PAGE), 'page réservée à la gestion (la RLS n\'ouvre l\'écriture qu\'au manager et au gérant)');
ok(/Calendrier fournisseurs boutique<\/div>/.test(PAGE) && !/— 2026/.test(PAGE.slice(PAGE.indexOf('Calendrier fournisseurs'), PAGE.indexOf('Calendrier fournisseurs') + 120)), 'titre du calendrier sans année codée');
// Le suivi des fournisseurs et le jaugeage restent en localStorage (hors lot)
ok(/nexus_suivi_fournisseurs/.test(PAGE) && /nexus_jaugeage_historique/.test(PAGE), 'suivi des fournisseurs et jaugeage inchangés (hors lot)');

// ---- Mutants
const mut = [
  ['mensuel sans clamp', SRC.replace('Math.min(d.j, dernierJour(a, m))', 'd.j'), () => 'mensuel', (M) => M.prochaineEcheance('mensuel', '2026-01-31', '2026-02-10') !== '2026-02-28'],
  ['sans dédoublonnage', SRC.replace('if (vus.has(cle)) { plan.dejaPresents++; return; }', ''), 0, (M) => M.planImportRappels(manuels, [{ texte: 'Déjà là', date_echeance: '2026-12-22' }], J).aCreer.length !== 3],
  ['passés importés', SRC.replace("if (!echeance) { plan.passes++; return; }", ''), 0, (M) => { try { return M.planImportRappels(manuels, [], J).aCreer.length !== 4; } catch (e) { return true; } }],
  ['passation faite comptée', SRC.replace("&& r.fait !== true", ''), 0, (M) => M.prochainePassation(L, J).date_echeance !== '2026-12-26'],
];
mut.forEach(([nom, code, , detecte]) => {
  assert.notStrictEqual(code, SRC, 'mutant inopérant : ' + nom);
  const ctx = { module: { exports: {} }, globalThis: {} }; vm.createContext(ctx); vm.runInContext(code, ctx);
  ok(detecte(ctx.module.exports), 'mutant « ' + nom + ' » : détecté');
});
const pageMut = PAGE.replace("localStorage.removeItem(CLE_MANUELS);", '');
ok(pageMut !== PAGE, 'mutant « clé locale jamais effacée » produit (garde : la page l\'efface après succès)');
const avantEffacement = PAGE.replace("      localStorage.removeItem(CLE_MANUELS);               // seulement après le succès de l'insertion\n", '').replace("      if (plan.aCreer.length) {", "      localStorage.removeItem(CLE_MANUELS);\n      if (plan.aCreer.length) {");
const b2 = avantEffacement.slice(avantEffacement.indexOf("document.getElementById('importerRappels')"));
ok(!(b2.indexOf('localStorage.removeItem') > b2.indexOf('return; }')), 'mutant « effacement avant l\'insertion » : détecté');
console.log(n + ' épreuves');
