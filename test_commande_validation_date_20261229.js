'use strict';
// Validation d'une commande : la date de livraison prévue est obligatoire, valide et pas dans le passé (sans elle le moteur ne
// compte pas la commande : risque de double commande). Le vrai code est extrait des sources, faux DOM et faux client en mémoire,
// données fictives. Indépendant d'origin/production et de l'horloge ; les mutants modifient le texte lu, rien n'est écrit sur disque.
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
function clientFaux(maj) { return { from() { const q = {}; q.update = p => { maj.push(p); return q; }; q.eq = () => q; q.select = () => q; q.maybeSingle = async () => ({ data: { id: 'c1' }, error: null }); return q; } }; }
function donnees(src) { const sb = { console, window: {} }; sb.global = sb; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantCommandeDonnees || sb.window.NexusCarburantCommandeDonnees; }
function pageEnv(srcPage, { dateFiche, aujourdhui }) {
  const appels = [], statuts = [];
  const sb = {
    document: { getElementById(id) { if (id === 'ficheHorsNexusLivraison') return { get value() { return dateFiche || ''; } }; if (id === 'btnValiderFicheCommande') return { disabled: false, textContent: '' }; return null; } },
    console, todayISO: () => aujourdhui, fmtL: v => Math.round(v) + ' L', formaterDateFrCourt: x => x, setTimeout() {}, fermerControleModal() {}, chargerEtRendreCommandeCarburant() {},
    nexusClient: {}, MANAGER_COURANT: { id: 'e' },
    NexusCarburantCommandeDonnees: { validerCommande: async (c, id, p) => { appels.push(['valider', p]); return { ok: true, commande: { livraison_prevue_le: p.livraisonPrevueLe } }; } },
    lireVolumesFiche: () => ({ volumes: { sp95: 8000 }, total: 8000 }),
    creerPropositionDepuisFiche: async () => { appels.push(['proposition']); return { ok: true, commande: { id: 'c1' } }; },
    afficherStatutFiche: (m, k) => statuts.push([m, k]),
  };
  vm.createContext(sb);
  const script = AVD(srcPage).match(/<script>([\s\S]*)<\/script>/)[1];
  ['lireDateLivraisonHorsNexus', 'validerFicheCommande'].forEach(n => vm.runInContext(extraire(script, n), sb));
  vm.runInContext('this.__val = validerFicheCommande;', sb);
  return { sb, appels, statuts };
}
const MSG = 'Indiquez la date de livraison prévue.';
const EPREUVES = [
  ['1. couche données : date absente refusée, aucune écriture, même code et même message', async (P, C) => {
    for (const d of [undefined, null, '', 'demain']) { const maj = []; const r = await donnees(C).validerCommande(clientFaux(maj), 'c1', { validePar: 'e', volumes: { sp95: 8000 }, total: 8000, livraisonPrevueLe: d });
      assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'date_livraison_requise'); assert.strictEqual(r.message, MSG); assert.strictEqual(maj.length, 0); }
  }],
  ['2. couche données : date passée refusée quand la date du jour est donnée', async (P, C) => {
    const maj = []; const r = await donnees(C).validerCommande(clientFaux(maj), 'c1', { volumes: { sp95: 8000 }, total: 8000, livraisonPrevueLe: '2026-12-28', aujourdhuiISO: '2026-12-29' });
    assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'date_livraison_passee'); assert.strictEqual(maj.length, 0);
  }],
  ['3. couche données : date valide écrite avec le statut validée', async (P, C) => {
    const maj = []; const r = await donnees(C).validerCommande(clientFaux(maj), 'c1', { validePar: 'e', volumes: { sp95: 8000 }, total: 8000, livraisonPrevueLe: '2027-01-01', aujourdhuiISO: '2026-12-29' });
    assert.strictEqual(r.ok, true); assert.strictEqual(maj.length, 1); assert.strictEqual(maj[0].livraison_prevue_le, '2027-01-01'); assert.strictEqual(maj[0].statut, 'validee');
  }],
  ['4. page : date absente, refus avec message AVANT toute écriture (aucune proposition orpheline)', async (P) => {
    const e = pageEnv(P, { dateFiche: '', aujourdhui: '2026-12-29' }); await e.sb.__val({});
    assert.strictEqual(e.appels.length, 0); assert.ok(e.statuts.some(s => s[0] === MSG && s[1] === 'erreur'));
  }],
  ['5. page : date passée refusée', async (P) => {
    const e = pageEnv(P, { dateFiche: '2026-12-20', aujourdhui: '2026-12-29' }); await e.sb.__val({});
    assert.strictEqual(e.appels.length, 0); assert.ok(e.statuts.some(s => /passée/.test(s[0])));
  }],
  ['6. page : date valide transmise à la validation', async (P) => {
    const e = pageEnv(P, { dateFiche: '2027-01-01', aujourdhui: '2026-12-29' }); await e.sb.__val({});
    const v = e.appels.find(a => a[0] === 'valider'); assert.ok(v); assert.strictEqual(v[1].livraisonPrevueLe, '2027-01-01'); assert.strictEqual(v[1].aujourdhuiISO, '2026-12-29');
  }],
  ['7. page : le refus de la couche données est affiché', async (P) => {
    const e = pageEnv(P, { dateFiche: '2027-01-01', aujourdhui: '2026-12-29' });
    e.sb.NexusCarburantCommandeDonnees.validerCommande = async () => ({ ok: false, code: 'date_livraison_requise', message: MSG });
    await e.sb.__val({}); assert.ok(e.statuts.some(s => s[0] === MSG));
  }],
  ['8. champ à côté du bouton, libellé, min aujourd\'hui, prérempli seulement avec une livraison connue et pas passée', async (P) => {
    const i = P.indexOf('id="ficheHorsNexusLivraison"'), b = P.indexOf('id="btnValiderFicheCommande"');
    assert.ok(i > 0 && i < b && b - i < 900, 'champ juste avant le bouton'); assert.ok(/<label for="ficheHorsNexusLivraison"[^>]*>Date de livraison prévue<\/label>/.test(P));
    const champ = P.slice(i, P.indexOf('>', i)); assert.ok(champ.includes('min="${todayISO()}"'));
    assert.ok(/evRef\.scenarioMaintenant\.livraisonISO >= todayISO\(\) \? evRef\.scenarioMaintenant\.livraisonISO : ''/.test(P));
  }],
  ['9. la création de la proposition ne change pas : une proposition peut rester sans date', async (P, C) => {
    const f = extraire(C, 'creerPropositionCommande'); assert.ok(/livraison_prevue_le: livraisonPrevueLe \|\| null/.test(f)); assert.ok(!/date_livraison_requise/.test(f));
  }],
  ['10. ?v= du chargeur nouveau et identique sur Brief, Réception et Pilotage', async () => {
    const v = f => (/nexus-carburant-commande-donnees-core\.js\?v=([^"]+)"/.exec(fs.readFileSync(__dirname + '/' + f, 'utf8')) || [])[1];
    const a = v('NEXUS-Brief-v1.html'); assert.ok(a && a !== '20261229-date-obligatoire'); assert.strictEqual(v('NEXUS-Carburant-Reception-v1.html'), a); assert.strictEqual(v('NEXUS-Carburants-Pilotage-v1.html'), a);
  }],
];
const un = (s, a, b) => { assert.strictEqual(s.split(a).length, 2, 'ancre non unique : ' + a.slice(0, 50)); return s.replace(a, () => b); };
const MUTANTS = [
  ['M1 date absente acceptée à la validation (données)', 1, (P, C) => [P, un(C, "(risque de double commande).\n    const dateLiv = livraisonPrevueLe ? String(livraisonPrevueLe).slice(0, 10) : '';\n    if (!/", "(risque de double commande).\n    const dateLiv = livraisonPrevueLe ? String(livraisonPrevueLe).slice(0, 10) : '';\n    if (false && !/")]],
  ['M2 date passée acceptée (données)', 2, (P, C) => [P, un(C, "if (aujourdhuiISO && dateLiv < aujourdhuiISO) return { ok: false, error: null, code: 'date_livraison_passee', message: 'La date de livraison ne peut pas être passée.' };\n    // `statut` reste", "// `statut` reste")]],
  ['M3 date non écrite à la validation', 3, (P, C) => [P, un(C, ", livraison_prevue_le: dateLiv };", " };")]],
  ['M4 page : date absente acceptée', 4, (P, C) => [un(P, "const dateLiv = lireDateLivraisonHorsNexus('ficheHorsNexusLivraison');\n    if (dateLiv.erreur) { afficherStatutFiche(dateLiv.erreur, 'erreur'); return; }\n    const btn", "const dateLiv = lireDateLivraisonHorsNexus('ficheHorsNexusLivraison');\n    const btn"), C]],
  ['M5 page : message non affiché', 4, (P, C) => [un(P, "if (dateLiv.erreur) { afficherStatutFiche(dateLiv.erreur, 'erreur'); return; }\n    const btn", "if (dateLiv.erreur) { return; }\n    const btn"), C]],
  ['M6 page : proposition créée avant le contrôle de la date', 4, (P, C) => [un(P, "if (dateLiv.erreur) { afficherStatutFiche(dateLiv.erreur, 'erreur'); return; }\n    const btn = document.getElementById('btnValiderFicheCommande');\n    if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement…'; }\n    const creation = await creerPropositionDepuisFiche(ctx, volumes, total);", "const creation = await creerPropositionDepuisFiche(ctx, volumes, total);\n    if (dateLiv.erreur) { afficherStatutFiche(dateLiv.erreur, 'erreur'); return; }\n    const btn = document.getElementById('btnValiderFicheCommande');")]],
  ['M7 page : date non transmise à la validation', 6, (P, C) => [un(P, "total, livraisonPrevueLe: dateLiv.date, aujourdhuiISO: todayISO(),\n    });\n    if (validation && validation.message)", "total, aujourdhuiISO: todayISO(),\n    });\n    if (validation && validation.message)"), C]],
  ['M8 page : refus de la couche données non affiché', 7, (P, C) => [un(P, "afficherStatutFiche(validation.message, 'erreur');", "void 0;"), C]],
  ['M9 préremplissage avec une date passée', 8, (P, C) => [un(P, "evRef.scenarioMaintenant.livraisonISO >= todayISO() ? evRef.scenarioMaintenant.livraisonISO : ''", "evRef.scenarioMaintenant.livraisonISO ? evRef.scenarioMaintenant.livraisonISO : ''"), C]],
  ['M10 champ sans min aujourd\'hui', 8, (P, C) => [un(P, 'id="ficheHorsNexusLivraison" min="${todayISO()}"', 'id="ficheHorsNexusLivraison"'), C]],
  ['M11 champ éloigné du bouton Valider (déplacé après le lien)', 8, (P, C) => { const m = P.match(/      <div class="controle-ligne" style="margin-top:12px;">\n        <label for="ficheHorsNexusLivraison"[\s\S]*?\n      <\/div>\n/); const sans = P.replace(m[0], () => ''); return [un(sans, '      <div class="controle-statut-rapport" id="ficheCommandeStatut"></div>`;\n\n    document.getElementById(\'btnFermerFicheCommande\')', m[0] + '      '.repeat(0) + '      <div class="controle-statut-rapport" id="ficheCommandeStatut"></div>`;\n\n    document.getElementById(\'btnFermerFicheCommande\')'), C]; }],
  ['M12 proposition rendue obligatoire à la création', 9, (P, C) => [P, un(C, "livraisonPrevueLe, createdBy }) {\n    const carburants = {};", "livraisonPrevueLe, createdBy }) {\n    if (!livraisonPrevueLe) return { ok: false, code: 'date_livraison_requise' };\n    const carburants = {};")]],
];
(async () => {
  let n = 0, k = 0;
  for (const [nom, fn] of EPREUVES) { await fn(PAGE, CORE); n++; console.log('OK ' + nom); }
  for (const [nom, num, mut] of MUTANTS) {
    const [P2, C2] = mut(PAGE, CORE); assert.ok(P2 !== PAGE || C2 !== CORE, nom + ' sans effet');
    let rouge = false; try { await EPREUVES[num - 1][1](P2, C2); } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant vivant : ' + nom); k++; console.log('OK mutant tué : ' + nom);
  }
  console.log(n + ' épreuves, ' + k + ' mutants tués');
})().catch(e => { console.error('ÉCHEC : ' + e.message); process.exit(1); });
