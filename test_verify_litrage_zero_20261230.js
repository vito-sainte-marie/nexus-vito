// VERIFY-LITRAGE-ZERO (GO du gérant du 30/12/2026, relayé par Guardian, commentaire 8219532152 de #409), complété par la décision du gérant du 30/12, 08:43
// (commentaire 8221253450) : le « 0,00 » gris d'un champ vide vaut un 0 accepté en validant ; à l'enregistrement un litrage vide devient 0 (exception : audit
// historique sans détail, trois vides = null ; garde : trois vides avec un montant pupitre > 0 = refus et message).
// Règle du gérant (référentiel 12.3, « Non disponible : jamais un zéro », et son inverse) : une absence de saisie n'est jamais un zéro,
// et un zéro saisi n'est jamais une absence. « Litrage saisi » = au moins un des trois champs est renseigné, 0 compris.
// Les vraies fonctions de NEXUS-Verify-v1.html (numFR, lireLitragesVente, calculerVentePiste, litragesAEnregistrer, litragesRefuses) sont extraites de la page et
// rejouées avec un formulaire fictif ; chaque épreuve a un mutant (copie mutilée de la page). Données fictives, aucune base, aucun réseau.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const PAGE = lire('NEXUS-Verify-v1.html');
let n = 0;
const ok = m => { n++; console.log('OK ' + m); };
const un = (src, a, b) => { const c = src.split(a).length - 1; if (c !== 1) throw new Error('ancre de mutant (' + c + ') : ' + a.slice(0, 70)); return src.replace(a, () => b); };
function corps(src, nom) { const d = src.indexOf('function ' + nom + '('); assert.ok(d !== -1, nom); let j = src.indexOf('{', d) + 1, p = 1; while (p > 0) { if (src[j] === '{') p++; else if (src[j] === '}') p--; j++; } return src.slice(d, j); }
const NOMS = ['numFR', 'lireLitragesVente', 'lireMontantVente', 'prixVentePisteEnCours', 'calculerVentePiste', 'litragesAEnregistrer', 'litragesRefuses'];
// Formulaire fictif : valeurs des champs (chaînes, comme dans un <input>), montant pupitre, audit historique éventuel, prix du mois fictif.
function charger(page, f) {
  const champs = { v_litrage_go: f.go, v_litrage_sp: f.sp, v_litrage_gnr: f.gnr, v_montant_piste: f.montant };
  const sb = { PRIX_CARBURANTS_MOIS: f.prix === undefined ? { go: 1.7, sp: 1.95, gnr: 1.35 } : f.prix, PRIX_CARBURANT_FIGE_AUDIT: null, VENTE_PISTE_LEGACY: f.legacy == null ? null : f.legacy,
    document: { getElementById: id => ({ value: champs[id] == null ? '' : champs[id] }) } };
  vm.createContext(sb); vm.runInContext(NOMS.map(x => corps(page, x)).join('\n') + '\nthis.__f = { calculerVentePiste, litragesAEnregistrer, litragesRefuses };', sb);
  return sb.__f;
}
const ecrit = (page, f) => { const F = charger(page, f); const r = F.calculerVentePiste(); return { r, l: F.litragesAEnregistrer(r) }; };
const EPREUVES = [];
const ep = (titre, preuve, mutant) => EPREUVES.push({ titre, preuve, mutant });

ep('1. trois litrages à 0 et montant pupitre 0 € : enregistrés 0, 0, 0 (jamais null)', (p) => {
  const { r, l } = ecrit(p, { go: '0', sp: '0', gnr: '0', montant: '0' });
  assert.deepStrictEqual({ ...l }, { litrage_gazole: 0, litrage_sp95: 0, litrage_gnr: 0 });
  assert.strictEqual(r.litrageSaisi, true); assert.strictEqual(r.montantSaisi, true); assert.strictEqual(r.vente, 0); assert.strictEqual(r.bloque, false);
}, p => un(p, 'const litrageSaisi = go_saisi || sp_saisi || gnr_saisi;', 'const litrageSaisi = (go_l + sp_l + gnr_l) > 0;'));

ep('2. un carburant à 0, les autres positifs : le 0 est enregistré, les positifs aussi', (p) => {
  const { l } = ecrit(p, { go: '1250,5', sp: '0', gnr: '80', montant: '2500' });
  assert.deepStrictEqual({ ...l }, { litrage_gazole: 1250.5, litrage_sp95: 0, litrage_gnr: 80 });
}, p => un(p, 'litrage_sp95: r.sp_saisi ? r.sp_l : 0,', 'litrage_sp95: r.sp_l > 0 ? r.sp_l : null,'));

ep('3. DÉCISION 30/12 : un champ vide parmi d\'autres remplis est enregistré à 0 (le « 0,00 » gris vaut 0) ; GO et SP95 remplis, GNR vide : GO et SP95 tels quels, GNR à 0', (p) => {
  const { l } = ecrit(p, { go: '900', sp: '', gnr: '0', montant: '1700' });
  assert.deepStrictEqual({ ...l }, { litrage_gazole: 900, litrage_sp95: 0, litrage_gnr: 0 });
  const g = ecrit(p, { go: '1200,5', sp: '800', gnr: '', montant: '2500' });
  assert.deepStrictEqual({ ...g.l }, { litrage_gazole: 1200.5, litrage_sp95: 800, litrage_gnr: 0 });
  const e = ecrit(p, { go: '0', sp: '  ', gnr: '', montant: '0' });
  assert.deepStrictEqual({ ...e.l }, { litrage_gazole: 0, litrage_sp95: 0, litrage_gnr: 0 });
}, p => un(p, 'litrage_gnr: r.gnr_saisi ? r.gnr_l : 0 };', 'litrage_gnr: r.gnr_saisi ? r.gnr_l : null };'));

ep('4. audit HISTORIQUE sans détail, trois champs vides : montant d\'origine conservé, trois null (exception inchangée) ; même avec un montant pupitre saisi : null, jamais refusé', (p) => {
  const { r, l } = ecrit(p, { go: '', sp: '', gnr: '', montant: '', legacy: 4321.5 });
  assert.strictEqual(r.vente, 4321.5); assert.strictEqual(r.bloque, false); assert.strictEqual(r.litrageSaisi, false);
  assert.deepStrictEqual({ ...l }, { litrage_gazole: null, litrage_sp95: null, litrage_gnr: null });
  const F = charger(p, { go: '', sp: '', gnr: '', montant: '3000', legacy: 4321.5 }); const r2 = F.calculerVentePiste();
  assert.strictEqual(r2.vente, 3000); assert.strictEqual(r2.bloque, false); assert.strictEqual(F.litragesRefuses(r2), false, 'historique avec montant saisi : jamais refusé');
  assert.deepStrictEqual({ ...F.litragesAEnregistrer(r2) }, { litrage_gazole: null, litrage_sp95: null, litrage_gnr: null });
  const F3 = charger(p, { go: '', sp: '5', gnr: '', montant: '', legacy: 4321.5 }); const r3 = F3.calculerVentePiste();
  assert.deepStrictEqual({ ...F3.litragesAEnregistrer(r3) }, { litrage_gazole: 0, litrage_sp95: 5, litrage_gnr: 0 }, 'un litrage saisi sort de l\'exception');
}, p => un(p, 'if (r.legacy && !r.go_saisi && !r.sp_saisi && !r.gnr_saisi) return', 'if (false) return'));

ep('5. NOUVEL audit, trois champs vides et SANS montant pupitre : reste bloqué par l\'absence de montant (comme aujourd\'hui) ; avec un montant 0 € : enregistre 0, 0, 0', (p) => {
  const { r } = ecrit(p, { go: '', sp: '', gnr: '', montant: '' });
  assert.strictEqual(r.bloque, true); assert.strictEqual(r.montantSaisi, false); assert.strictEqual(r.litrageSaisi, false); assert.strictEqual(r.vente, 0);
  const F = charger(p, { go: '', sp: '', gnr: '', montant: '0' }); const z = F.calculerVentePiste();
  assert.strictEqual(z.bloque, false); assert.strictEqual(F.litragesRefuses(z), false, 'trois vides et 0 € : pas de refus');
  assert.deepStrictEqual({ ...F.litragesAEnregistrer(z) }, { litrage_gazole: 0, litrage_sp95: 0, litrage_gnr: 0 });
}, p => un(p, 'go_l: go || 0, sp_l: sp || 0, gnr_l: gnr || 0,\n        go_saisi: !isNaN(go),', 'go_l: go || 0, sp_l: sp || 0, gnr_l: gnr || 0,\n        go_saisi: true,'));

ep('10. GARDE : trois champs vides avec un montant pupitre > 0 sur un nouvel audit : enregistrement REFUSÉ (« 0 L vendus » sur un quart qui a vendu) ; la saisie d\'un seul 0 tapé ou d\'un seul litrage lève le refus', (p) => {
  const F = charger(p, { go: '', sp: '', gnr: '', montant: '3000' });
  assert.strictEqual(F.litragesRefuses(F.calculerVentePiste()), true);
  const G = charger(p, { go: '0', sp: '', gnr: '', montant: '3000' });
  assert.strictEqual(G.litragesRefuses(G.calculerVentePiste()), false, 'un 0 tapé est une saisie');
  const H = charger(p, { go: '', sp: '40', gnr: '', montant: '3000' });
  assert.strictEqual(H.litragesRefuses(H.calculerVentePiste()), false);
}, p => un(p, 'return !r.legacy && !r.go_saisi && !r.sp_saisi && !r.gnr_saisi && r.montantSaisi === true && r.montant_piste > 0;', 'return false;'));

ep('11. le refus est câblé avant toute écriture, sous les litrages, avec le message du gérant ; il ne s\'affiche que dans ce cas (masqué au recalcul et quand rien n\'est refusé)', (p) => {
  assert.ok(p.includes("const MESSAGE_LITRES_A_SAISIR = 'Saisissez les litres vendus : le montant de la vente piste n\\u2019est pas nul.';"));
  const a = p.indexOf('if (litragesRefuses(ventePisteResultat)) {'), b = p.indexOf("const { data: auditExistant } = await nexusClient.from('audits_caisse')");
  assert.ok(a !== -1 && b !== -1 && a < b, 'le refus précède la première lecture/écriture de l\'audit');
  assert.ok(/if \(litragesRefuses\(ventePisteResultat\)\) \{\n        if \(msgLitres\) \{ msgLitres\.textContent = MESSAGE_LITRES_A_SAISIR; msgLitres\.style\.display = ''; \}[^]*?return;\n      \}\n      if \(msgLitres\) msgLitres\.style\.display = 'none';/.test(p));
  const lit = p.indexOf('id="v_litrage_gnr"'), msg = p.indexOf('id="v_litrage_refus"'), mont = p.indexOf('id="v_montant_piste"');
  assert.ok(lit < msg && msg < mont, 'message sous les litrages, avant le montant'); assert.ok(/id="v_litrage_refus"[^>]*display:none/.test(p), 'masqué par défaut');
  assert.ok(/function majAffichageVentePiste\(\) \{\n      const r = calculerVentePiste\(\);\n      const msgLitres = document\.getElementById\('v_litrage_refus'\); if \(msgLitres\) msgLitres\.style\.display = 'none';/.test(p));
}, p => un(p, "      if (msgLitres) msgLitres.style.display = 'none';\n      const vente_piste", "      const vente_piste"));

ep('6. prix et estimation : tous les litrages à 0 ne changent ni les prix (aucun prix inventé) ni l\'estimation (0 €) ; aucun blocage nouveau si le montant pupitre est saisi', (p) => {
  const F = charger(p, { go: '0', sp: '0', gnr: '0', montant: '' });
  const sans = F.calculerVentePiste();
  assert.strictEqual(sans.bloque, true, 'sans montant pupitre : bloqué, comme avant'); assert.strictEqual(sans.vente, 0, 'estimation indicative : 0 €, aucun prix inventé');
  const avec = ecrit(p, { go: '0', sp: '0', gnr: '0', montant: '1500' });
  assert.strictEqual(avec.r.bloque, false); assert.strictEqual(avec.r.prixUtilise, null, 'montant pupitre saisi : aucun prix utilisé');
  // Le code d'enregistrement n'écrit un prix que si le prix a servi au calcul (jamais quand le montant pupitre est saisi) : lignes inchangées.
  assert.ok(/prix_gazole: \(!ventePisteResultat\.montantSaisi && ventePisteResultat\.litrageSaisi\) \? ventePisteResultat\.prixUtilise\.go : null,/.test(p));
  assert.ok(/prix_gnr: \(!ventePisteResultat\.montantSaisi && ventePisteResultat\.litrageSaisi\) \? ventePisteResultat\.prixUtilise\.gnr : null,/.test(p));
}, p => un(p, 'return { vente: estimation, litrageSaisi, legacy: VENTE_PISTE_LEGACY != null, montantSaisi: false, bloque: true,', 'return { vente: estimation, litrageSaisi, legacy: VENTE_PISTE_LEGACY != null, montantSaisi: false, bloque: false,'));

ep('7. correction d\'un audit EXISTANT de null vers 0 : le versionnement s\'exécute toujours avant l\'écriture (snapshotAuditAvantEcriture, sans condition sur les litres) et la valeur écrite passe à 0', (p) => {
  const { l } = ecrit(p, { go: '0', sp: '0', gnr: '0', montant: '0' });
  assert.deepStrictEqual({ ...l }, { litrage_gazole: 0, litrage_sp95: 0, litrage_gnr: 0 });
  const i = p.indexOf('if (auditExistant) {\n        await snapshotAuditAvantEcriture(auditExistant, \'modification\', motifModification);\n      }');
  const u = p.indexOf('...litragesAEnregistrer(ventePisteResultat),');
  assert.ok(i !== -1 && u !== -1 && i < u, 'version créée avant l\'écriture, pour tout audit existant');
}, p => un(p, "if (auditExistant) {\n        await snapshotAuditAvantEcriture(auditExistant, 'modification', motifModification);\n      }", "if (auditExistant && false) {\n        await snapshotAuditAvantEcriture(auditExistant, 'modification', motifModification);\n      }"));

ep('8. l\'enregistrement passe par le seul assembleur champ par champ (plus de « litrageSaisi ? valeur : null » sur les trois litrages)', (p) => {
  assert.ok(p.includes('...litragesAEnregistrer(ventePisteResultat),'));
  assert.ok(!/litrage_(gazole|sp95|gnr): ventePisteResultat\.litrageSaisi/.test(p));
}, p => un(p, '...litragesAEnregistrer(ventePisteResultat),', 'litrage_gazole: ventePisteResultat.litrageSaisi ? ventePisteResultat.go_l : null,'));

// 9. qualifierJourVentes (nexus-carburants-p0-fixes.js, inchangé) : un quart à 0 partout est une valeur réelle, la journée est complète.
function qualif(src) { const sb = { console, Intl, Date, Math, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {} }; sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantsQualification; }
const P0 = lire('nexus-carburants-p0-fixes.js');
ep('9. qualifierJourVentes : un jour dont un quart est à 0 partout est COMPLET (0 compté, pas une absence) ; un null reste une absence', () => {
  const Q = qualif(P0);
  const ligne = (quart, go, sp, gnr) => ({ date: '2026-12-20', quart, litrage_gazole: go, litrage_sp95: sp, litrage_gnr: gnr });
  const zero = Q.qualifierJourVentes([ligne('1', 0, 0, 0), ligne('2', 1800, 1500, 90)], ['1', '2']);
  assert.strictEqual(zero.qualite, 'complete'); assert.deepStrictEqual({ ...zero.ventes }, { go: 1800, sp95: 1500, gnr: 90 }); assert.deepStrictEqual([...zero.litrageAbsent], []);
  const nul = Q.qualifierJourVentes([ligne('1', null, null, null), ligne('2', 1800, 1500, 90)], ['1', '2']);
  assert.strictEqual(nul.ventes.go, null); assert.deepStrictEqual([...nul.litrageAbsent].sort(), ['gnr', 'go', 'sp95']);
}, () => { const Q = qualif(un(P0, 'lignesAttendues.some(function (l) { return l[champ] == null; })', 'lignesAttendues.some(function (l) { return !l[champ]; })')); const l = (q, a, b, c) => ({ date: '2026-12-20', quart: q, litrage_gazole: a, litrage_sp95: b, litrage_gnr: c }); const z = Q.qualifierJourVentes([l('1', 0, 0, 0), l('2', 1800, 1500, 90)], ['1', '2']); assert.strictEqual(z.ventes.go, 1800); assert.deepStrictEqual([...z.litrageAbsent], []); });

(async () => {
  let m = 0;
  for (const e of EPREUVES) {
    await e.preuve(PAGE); n++;
    let rouge = false; try { await e.preuve(e.mutant(PAGE)); } catch (x) { if (/^ancre de mutant/.test(x.message)) throw x; rouge = true; }
    assert.ok(rouge, 'mutant vivant : ' + e.titre); m++; console.log('OK ' + e.titre);
  }
  console.log(EPREUVES.length + ' épreuves, ' + m + ' mutants tués');
})().catch(e => { console.error(e); process.exit(1); });
