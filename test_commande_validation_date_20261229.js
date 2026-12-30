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
    niveauxMouvementReduit: () => false, lireVolumesFiche: () => ({ volumes: { sp95: 8000 }, total: 8000 }),
    creerPropositionDepuisFiche: async () => { appels.push(['proposition']); return { ok: true, commande: { id: 'c1' } }; },
    afficherStatutFiche: (m, k) => statuts.push([m, k]),
  };
  vm.createContext(sb);
  const script = AVD(srcPage).match(/<script>([\s\S]*)<\/script>/)[1];
  ['signalerErreurDateFiche', 'lireDateLivraisonHorsNexus', 'validerFicheCommande'].forEach(n => vm.runInContext(extraire(script, n), sb));
  vm.runInContext('this.__val = validerFicheCommande;', sb);
  return { sb, appels, statuts };
}
// Faux DOM de la fiche : champ date et zone d'erreur, avec attributs, écouteurs, focus et défilement enregistrés.
function domEnv(srcPage, { aujourdhui, valeur, reduit }) {
  const champ = { value: valeur || '', dataset: {}, attrs: {}, ecouteurs: [], focus: 0, defile: null,
    setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, addEventListener(t, fn) { this.ecouteurs.push([t, fn]); },
    focus() { this.focus_ = (this.focus_ || 0) + 1; }, scrollIntoView(o) { this.defile = o; } };
  const zone = { textContent: '', hidden: true };
  const statuts = [];
  const sb = { document: { getElementById(id) { return id === 'ficheHorsNexusLivraison' ? champ : id === 'ficheHorsNexusLivraisonErreur' ? zone : id === 'ficheCommandeStatut' ? { } : null; } },
    console, todayISO: () => aujourdhui, niveauxMouvementReduit: () => !!reduit, afficherStatutFiche: (m) => statuts.push(m) };
  vm.createContext(sb);
  const script = AVD(srcPage).match(/<script>([\s\S]*)<\/script>/)[1];
  ['signalerErreurDateFiche', 'effacerErreurDateFiche', 'brancherEffacementErreurDateFiche', 'lireDateLivraisonHorsNexus'].forEach(n => vm.runInContext(extraire(script, n), sb));
  vm.runInContext('this.__lire = lireDateLivraisonHorsNexus; this.__brancher = brancherEffacementErreurDateFiche;', sb);
  return { sb, champ, zone };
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
  ['11. refus : message sous le champ, aria-describedby et aria-invalid, focus, défilement doux centré', async (P) => {
    const e = domEnv(P, { aujourdhui: '2026-12-29', valeur: '' }); const r = e.sb.__lire('ficheHorsNexusLivraison');
    assert.ok(r.erreur); assert.strictEqual(e.zone.textContent, MSG); assert.strictEqual(e.zone.hidden, false);
    assert.strictEqual(e.champ.attrs['aria-invalid'], 'true'); assert.strictEqual(e.champ.attrs['aria-describedby'], 'ficheHorsNexusLivraisonErreur');
    assert.strictEqual(e.champ.focus_, 1); assert.deepStrictEqual(JSON.parse(JSON.stringify(e.champ.defile)), { block: 'center', behavior: 'smooth' });
    const passee = domEnv(P, { aujourdhui: '2026-12-29', valeur: '2026-12-20' }); passee.sb.__lire('ficheHorsNexusLivraison'); assert.ok(/passée/.test(passee.zone.textContent));
  }],
  ['12. mouvement réduit : défilement sans animation', async (P) => {
    const e = domEnv(P, { aujourdhui: '2026-12-29', valeur: '', reduit: true }); e.sb.__lire('ficheHorsNexusLivraison'); assert.strictEqual(e.champ.defile.behavior, 'auto');
  }],
  ['13. le message disparaît dès qu une date valide est saisie (pas pour une date passée), attributs nettoyés', async (P) => {
    const e = domEnv(P, { aujourdhui: '2026-12-29', valeur: '' }); e.sb.__lire('ficheHorsNexusLivraison'); e.sb.__brancher();
    assert.deepStrictEqual(e.champ.ecouteurs.map(x => x[0]).sort(), ['change', 'input']);
    e.champ.value = '2026-12-20'; e.champ.ecouteurs[0][1](); assert.strictEqual(e.zone.hidden, false);
    e.champ.value = '2027-01-01'; e.champ.ecouteurs.forEach(x => x[1]());
    assert.strictEqual(e.zone.textContent, ''); assert.strictEqual(e.zone.hidden, true); assert.ok(!('aria-invalid' in e.champ.attrs)); assert.ok(!('aria-describedby' in e.champ.attrs));
  }],
  ['14. un seul branchement par champ, même si la fiche rappelle le branchement', async (P) => {
    const e = domEnv(P, { aujourdhui: '2026-12-29', valeur: '' }); e.sb.__brancher(); e.sb.__brancher(); e.sb.__brancher(); assert.strictEqual(e.champ.ecouteurs.length, 2);
  }],
  ['15. markup : zone d\'erreur juste sous le champ, classes existantes de la page, rôle alerte, jeton de couleur', async (P) => {
    const i = P.indexOf('id="ficheHorsNexusLivraison"'), z = P.indexOf('id="ficheHorsNexusLivraisonErreur"'), b = P.indexOf('id="btnValiderFicheCommande"');
    assert.ok(i > 0 && i < z && z < b && z - i < 900, 'zone entre le champ et le bouton');
    const bal = P.slice(P.lastIndexOf('<div', z), P.indexOf('>', z) + 1); assert.ok(/class="controle-statut-rapport statut-erreur"/.test(bal) && /role="alert"/.test(bal) && /hidden/.test(bal) && !/#[0-9a-fA-F]{3,6}/.test(bal));
    assert.ok(/\.controle-statut-rapport\.statut-erreur\{color:var\(--red\);\}/.test(P));
    assert.ok(/brancherEffacementErreurDateFiche\(\);\n    document.getElementById\('btnValiderFicheCommande'\)/.test(P));
  }],
  ['16. refus de la couche données sur la date : signalé sous le champ', async (P) => {
    assert.ok(/if \(validation && validation\.message\) \{\n      signalerErreurDateFiche\(validation\.message\);/.test(P));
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
  ['M11 champ éloigné du bouton Valider (déplacé après le lien)', 8, (P, C) => { const m = P.match(/      <div class="controle-ligne" style="margin-top:12px;">\n        <label for="ficheHorsNexusLivraison"[\s\S]*?\n      <\/div>\n/); const sans = P.replace(m[0], () => ''); return [un(sans, '</a></div>\n      <div class="controle-statut-rapport" id="ficheCommandeStatut"></div>`;\n\n    document.getElementById(\'btnFermerFicheCommande\')', m[0] + '      '.repeat(0) + '      <div class="controle-statut-rapport" id="ficheCommandeStatut"></div>`;\n\n    document.getElementById(\'btnFermerFicheCommande\')'), C]; }],
  ['M13 message placé loin du champ (après le lien, sous les boutons)', 15, (P, C) => { const z = "      <div class=\"controle-statut-rapport statut-erreur\" id=\"ficheHorsNexusLivraisonErreur\" role=\"alert\" hidden></div>\n"; const a = "Commande déjà passée par un autre canal ? Enregistrer sans validation NEXUS.</a></div>\n"; return [un(un(P, z, ''), a, a + z), C]; }],
  ['M14 aria-describedby absent', 11, (P, C) => [un(P, "champ.setAttribute('aria-describedby', 'ficheHorsNexusLivraisonErreur');", ''), C]],
  ['M15 aria-invalid absent', 11, (P, C) => [un(P, "champ.setAttribute('aria-invalid', 'true');", ''), C]],
  ['M16 pas de focus', 11, (P, C) => [un(P, 'if (champ.focus) champ.focus();', ''), C]],
  ['M17 pas de scrollIntoView', 11, (P, C) => [un(P, "if (champ.scrollIntoView) champ.scrollIntoView({ block: 'center', behavior: niveauxMouvementReduit() ? 'auto' : 'smooth' });", ''), C]],
  ['M18 animation malgré le mouvement réduit', 12, (P, C) => [un(P, "behavior: niveauxMouvementReduit() ? 'auto' : 'smooth'", "behavior: 'smooth'"), C]],
  ['M19 message qui reste après une date valide', 13, (P, C) => [un(P, 'champ.value >= todayISO()) effacerErreurDateFiche();', 'champ.value >= todayISO()) void 0;'), C]],
  ['M20 aria-invalid non retiré', 13, (P, C) => [un(P, "champ.removeAttribute('aria-invalid'); ", ''), C]],
  ['M21 écouteur empilé', 14, (P, C) => [un(P, "if (!champ || champ.dataset.erreurBranchee === '1') return;", 'if (!champ) return;'), C]],
  ['M22 message de la couche données non signalé sous le champ', 16, (P, C) => [un(P, 'signalerErreurDateFiche(validation.message);', ''), C]],
  ['M12 proposition rendue obligatoire à la création', 9, (P, C) => [P, un(C, "livraisonPrevueLe, createdBy }) {\n    const carburants = {};", "livraisonPrevueLe, createdBy }) {\n    if (!livraisonPrevueLe) return { ok: false, code: 'date_livraison_requise' };\n    const carburants = {};")]],
];
(async () => {
  let n = 0, k = 0;
  for (const [nom, fn] of EPREUVES) { await fn(PAGE, CORE); n++; console.log('OK ' + nom); }
  for (const [nom, num, mut] of MUTANTS) {
    const [P2, C2] = mut(PAGE, CORE); assert.ok(P2 !== PAGE || C2 !== CORE, nom + ' sans effet');
    let rouge = false; try { await EPREUVES.find(x => x[0].startsWith(num + '. '))[1](P2, C2); } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant vivant : ' + nom); k++; console.log('OK mutant tué : ' + nom);
  }
  console.log(n + ' épreuves, ' + k + ' mutants tués');
})().catch(e => { console.error('ÉCHEC : ' + e.message); process.exit(1); });
