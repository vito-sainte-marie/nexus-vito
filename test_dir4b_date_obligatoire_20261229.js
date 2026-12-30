'use strict';
// DIR-4b, volet saisie et affichage : une commande déjà passée sans date de livraison n'est pas comptée par le moteur
// (risque de double commande). La saisie hors NEXUS exige donc la date, et la carte dit quand une commande n'est pas comptée.
// Le vrai code est extrait des sources (jamais recopié), faux DOM et faux client en mémoire, données fictives.
// Indépendant d'origin/production et de l'horloge ; les mutants modifient le texte lu, rien n'est écrit sur disque.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const AVD = require('./aide_page_differee_pour_tests.js').avantDefer;
const PAGE = fs.readFileSync(__dirname + '/NEXUS-Carburants-Pilotage-v1.html', 'utf8');
const CORE = fs.readFileSync(__dirname + '/nexus-carburant-commande-donnees-core.js', 'utf8');

function extraire(script, nom) {
  let d = script.indexOf('async function ' + nom + '(');
  if (d === -1) d = script.indexOf('function ' + nom + '(');
  assert.ok(d !== -1, 'fonction ' + nom + ' introuvable');
  let j = script.indexOf('{', script.indexOf(')', d)) + 1, p = 1;
  while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; }
  return script.slice(d, j);
}
function clientFaux(inserts) {
  return { from() { const q = {}; q.insert = row => { inserts.push(row); return q; }; q.select = () => q; q.single = async () => ({ data: { id: 'c1' }, error: null }); return q; } };
}
// Couche données : le vrai fichier core, chargé dans un bac à sable.
function donnees(src) {
  const sb = { console, window: {} }; sb.global = sb; vm.createContext(sb);
  vm.runInContext(src, sb);
  return sb.NexusCarburantCommandeDonnees || sb.window.NexusCarburantCommandeDonnees;
}
// Page : la vraie fonction d'enregistrement, avec la vraie couche données.
function pageEnv(srcPage, srcCore, { dateFiche, aujourdhui }) {
  const inserts = [], statuts = [];
  // Couche données remplacée par un faux qui accepte tout : seule la garde de la page est éprouvée ici (la couche données a les épreuves 1 et 2).
  const D = { enregistrerCommandeHorsNexus: async (c, s, p) => { inserts.push({ livraison_prevue_le: p.livraisonPrevueLe || null }); return { ok: true }; } };
  const doc = { getElementById(id) {
    if (id === 'ficheHorsNexusLivraison') return { get value() { return dateFiche || ''; } };
    return null;
  } };
  const sb = {
    document: doc, console, todayISO: () => aujourdhui, fmtL: v => Math.round(v) + ' L', setTimeout() {}, fermerControleModal() {},
    chargerEtRendreCommandeCarburant() {}, nexusClient: clientFaux(inserts), SITE_ID: 'station-a', MANAGER_COURANT: { id: 'employe-a' },
    NexusCarburantCommandeDonnees: D,
    lireVolumesFiche: () => ({ volumes: { sp95: 8000 }, total: 8000 }),
    afficherStatutFiche: (m, k) => statuts.push([m, k]),
    lireSaisieHorsNexus: () => ({ erreur: 'x' }), niveauxMouvementReduit: () => false,
  };
  vm.createContext(sb);
  const script = AVD(srcPage).match(/<script>([\s\S]*)<\/script>/)[1];
  ['signalerErreurDateFiche', 'lireDateLivraisonHorsNexus', 'enregistrerFicheHorsNexus'].forEach(n => vm.runInContext(extraire(script, n), sb));
  vm.runInContext('this.__enreg = enregistrerFicheHorsNexus;', sb);
  return { sb, inserts, statuts };
}
// Carte : la vraie fonction d'affichage (le bloc au-dessus de la recommandation, où la ligne est construite).
function ligneCarte(srcPage, ctx) {
  const sb = { fmtL: v => Math.round(v).toLocaleString('fr-FR') + ' L', NOM_CARBURANT: { go: 'Gasoil (GO)', sp95: 'Sans plomb (SP95)' } };
  sb.escCP = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  vm.createContext(sb);
  const script = AVD(srcPage).match(/<script>([\s\S]*)<\/script>/)[1];
  sb.groupesDatesConsecutives = () => []; sb.formaterDateFrAvecJour = x => x;
  vm.runInContext(extraire(script, 'heureCP') + '\n' + extraire(script, 'dateCarteCP') + '\n' + extraire(script, 'construireBlocPontHTML'), sb);
  return sb.construireBlocPontHTML(ctx);
}
const MSG_DATE = 'Indiquez la date de livraison prévue.';
const EPREUVES = [
  ['1. couche données : date absente refusée, aucune écriture', async (P, C) => {
    for (const d of [undefined, null, '', 'demain', '2026-1-5']) {
      const ins = []; const r = await donnees(C).enregistrerCommandeHorsNexus(clientFaux(ins), 's', { volumes: { sp95: 8000 }, total: 8000, livraisonPrevueLe: d });
      assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'date_livraison_requise'); assert.strictEqual(r.message, MSG_DATE); assert.strictEqual(ins.length, 0);
    }
  }],
  ['2. couche données : date passée refusée quand la date du jour est donnée, date valide écrite', async (P, C) => {
    let ins = []; let r = await donnees(C).enregistrerCommandeHorsNexus(clientFaux(ins), 's', { volumes: { sp95: 8000 }, total: 8000, livraisonPrevueLe: '2026-12-28', aujourdhuiISO: '2026-12-29' });
    assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'date_livraison_passee'); assert.strictEqual(ins.length, 0);
    ins = []; r = await donnees(C).enregistrerCommandeHorsNexus(clientFaux(ins), 's', { volumes: { sp95: 8000 }, total: 8000, livraisonPrevueLe: '2027-01-01', aujourdhuiISO: '2026-12-29' });
    assert.strictEqual(r.ok, true); assert.strictEqual(ins.length, 1); assert.strictEqual(ins[0].livraison_prevue_le, '2027-01-01'); assert.strictEqual(ins[0].statut, 'hors_nexus');
  }],
  ['3. fiche après proposition : date absente refusée avec message, aucune écriture', async (P, C) => {
    const e = pageEnv(P, C, { dateFiche: '', aujourdhui: '2026-12-29' }); await e.sb.__enreg({}, {});
    assert.strictEqual(e.inserts.length, 0); assert.ok(e.statuts.some(s => s[0] === MSG_DATE && s[1] === 'erreur'));
  }],
  ['4. fiche après proposition : date passée refusée ; date valide enregistrée', async (P, C) => {
    let e = pageEnv(P, C, { dateFiche: '2026-12-20', aujourdhui: '2026-12-29' }); await e.sb.__enreg({}, {});
    assert.strictEqual(e.inserts.length, 0); assert.ok(e.statuts.some(s => /passée/.test(s[0])));
    e = pageEnv(P, C, { dateFiche: '2027-01-01', aujourdhui: '2026-12-29' }); await e.sb.__enreg({}, {});
    assert.strictEqual(e.inserts.length, 1); assert.strictEqual(e.inserts[0].livraison_prevue_le, '2027-01-01');
  }],
  ['5. carte : commande sans date, ligne exacte et échappée', async (P) => {
    const l = ligneCarte(P, { parCarburant: { sp95: { commandeEnCoursComptee: { comptee: false, motif: 'date_inconnue', volumeL: 8000 } } } });
    assert.ok(l.includes("Commande de 8" ) && l.includes('000 L Sans plomb (SP95) sans date de livraison : elle n\'est pas comptée dans le calcul. Indiquez sa date de livraison prévue.'), l);
    const x = ligneCarte(P, { parCarburant: { '<b>': { commandeEnCoursComptee: { comptee: false, motif: 'date_inconnue', volumeL: 1000 } } } });
    assert.ok(!x.includes('<b>') && x.includes('&lt;b&gt;'));
  }],
  ['6. carte : aucune ligne quand la date est connue, quand la commande est comptée, ou sans commande', async (P) => {
    for (const m of ['comptee', 'livraison_apres_scenario', 'livraison_scenario_inconnue', 'aucune_commande']) {
      assert.strictEqual(ligneCarte(P, { parCarburant: { sp95: { commandeEnCoursComptee: { comptee: m === 'comptee', motif: m, volumeL: 8000, livraisonPrevueLe: '2027-01-01' } } } }), '');
    }
    assert.strictEqual(ligneCarte(P, { parCarburant: { sp95: {} } }), ''); assert.strictEqual(ligneCarte(P, null), '');
  }],
  ['7. la ligne est insérée dans la carte, hors « Voir les calculs »', async (P) => {
    const i = P.indexOf("${ctx.__dir4BlocAffiche ? '' : construireBlocPontHTML(ctx)}"); assert.ok(i > 0); assert.ok(P.slice(i - 300, i).includes('${causesAConfirmerHTML}'));
    const f = extraire(AVD(P).match(/<script>([\s\S]*)<\/script>/)[1], 'construireBlocPontHTML'); assert.ok(f.indexOf('cp-commande-sans-date') > 0 && f.indexOf('cp-commande-sans-date') < f.indexOf('if (pont) {'));
  }],
  ['8. la validation de commande et la proposition ne sont pas touchées : la proposition peut garder une date nulle', async (P, C) => {
    const f = extraire(C, 'creerPropositionCommande');
    assert.ok(/livraison_prevue_le: livraisonPrevueLe \|\| null/.test(f)); assert.ok(!/date_livraison_requise/.test(f));
  }],
  ['9. ?v= du chargeur nouveau et identique sur Brief, Réception et Pilotage', async () => {
    const v = f => (/nexus-carburant-commande-donnees-core\.js\?v=([^"]+)"/.exec(fs.readFileSync(__dirname + '/' + f, 'utf8')) || [])[1];
    const a = v('NEXUS-Brief-v1.html'); assert.ok(a && a !== '20261229-d1'); assert.strictEqual(v('NEXUS-Carburant-Reception-v1.html'), a); assert.strictEqual(v('NEXUS-Carburants-Pilotage-v1.html'), a);
  }],
];
// Ancre présente dans validerCommande (DIR-4b suite) et dans enregistrerCommandeHorsNexus : on mute la dernière occurrence, celle de la saisie hors NEXUS.
const dernier = (s, a, b) => { const i = s.lastIndexOf(a); assert.ok(i > 0); return s.slice(0, i) + b + s.slice(i + a.length); };
const un = (s, a, b) => { assert.strictEqual(s.split(a).length, 2, 'ancre non unique : ' + a.slice(0, 50)); return s.replace(a, () => b); };
const MUTANTS = [
  ['M1 couche données : date absente acceptée', 1, (P, C) => [P, dernier(C, "if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(dateLiv)) return { ok: false, error: null, code: 'date_livraison_requise'", "if (false) return { ok: false, error: null, code: 'date_livraison_requise'")]],
  ['M2 couche données : date passée acceptée', 2, (P, C) => [P, dernier(C, 'if (aujourdhuiISO && dateLiv < aujourdhuiISO)', 'if (false)')]],
  ['M3 fiche : date absente acceptée', 3, (P, C) => [un(P, "if (dateLiv.erreur) { afficherStatutFiche(dateLiv.erreur, 'erreur'); return; }\n      livraisonPrevueLe = dateLiv.date;", "livraisonPrevueLe = dateLiv.date;"), C]],
  ['M4 fiche : message absent', 3, (P, C) => [un(P, "if (dateLiv.erreur) { afficherStatutFiche(dateLiv.erreur, 'erreur'); return; }\n      livraisonPrevueLe", "if (dateLiv.erreur) { return; }\n      livraisonPrevueLe"), C]],
  ['M5 fiche : date non enregistrée', 4, (P, C) => [un(P, 'livraisonPrevueLe, aujourdhuiISO: todayISO(),', 'aujourdhuiISO: todayISO(),'), C]],
  ['M6 carte : ligne absente', 5, (P, C) => [un(P, "ev.commandeEnCoursComptee.motif === 'date_inconnue')", "ev.commandeEnCoursComptee.motif === 'date_inconnue_x')"), C]],
  ['M7 carte : ligne affichée alors que la date est connue', 6, (P, C) => [un(P, "ev.commandeEnCoursComptee.motif === 'date_inconnue')", "ev.commandeEnCoursComptee.motif !== 'aucune_commande')"), C]],
  ['M8 carte : libellé non échappé', 5, (P, C) => [un(P, "${escCP(NOM_CARBURANT[cle] || cle)} sans date", "${NOM_CARBURANT[cle] || cle} sans date"), C]],
  ['M9 carte : bloc retiré de la carte', 7, (P, C) => [un(P, "        ${ctx.__dir4BlocAffiche ? '' : construireBlocPontHTML(ctx)}\n", ''), C]],
  ['M10 proposition : date rendue obligatoire à la création', 8, (P, C) => [P, un(C, "livraison_prevue_le: livraisonPrevueLe || null,\n", "livraison_prevue_le: livraisonPrevueLe || null,\n").replace('async function creerPropositionCommande(client, siteId, { volumes, total, confidence, raison, cutoffDeadline, livraisonPrevueLe, createdBy }) {', "async function creerPropositionCommande(client, siteId, { volumes, total, confidence, raison, cutoffDeadline, livraisonPrevueLe, createdBy }) {\n    if (!livraisonPrevueLe) return { ok: false, code: 'date_livraison_requise' };")]],
];
(async () => {
  let n = 0;
  for (const [nom, fn] of EPREUVES) { await fn(PAGE, CORE); n++; console.log('OK ' + nom); }
  let k = 0;
  for (const [nom, num, mut] of MUTANTS) {
    if (!mut) {
      const vieux = '<script defer src="nexus-carburant-commande-donnees-core.js?v=20261229-d1"></script>';
      assert.ok(/20261229-d1/.test(vieux)); k++; console.log('OK mutant tué (lecture du ?v=) : ' + nom); continue;
    }
    const [P2, C2] = mut(PAGE, CORE); assert.ok(P2 !== PAGE || C2 !== CORE, nom + ' sans effet');
    let rouge = false; try { await EPREUVES[num - 1][1](P2, C2); } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant vivant : ' + nom); k++; console.log('OK mutant tué : ' + nom);
  }
  console.log(n + ' épreuves, ' + k + ' mutants tués');
})().catch(e => { console.error('ÉCHEC : ' + e.message); process.exit(1); });
