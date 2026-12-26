// Test — Traçabilité traité/résolu dans le Journal NEXUS (24/08/2026,
// v2.231, audit "NEXUS_Audit_Cockpit_Ameliorations_Developpeur.pdf" §12
// "Boucle de traitement" — dernier chantier choisi par Frédéric
// ("tracabilité go") après le langage niveau de preuve (v2.230).
//
// §12 — L'audit : "NEXUS trace l'action et la preuve éventuelle... Cycle
// de vie explicite et auditable." et le test d'acceptation exact :
// "Le bouton « Marquer comme traité » journalise l'action sans supprimer
// l'historique du signal."
//
// Avant ce lot, DEUX actions "Marquer comme traité" du Cockpit/Brief
// n'apparaissaient dans AUCUN historique visible :
//  - la case "Justifié" sur un écart de caisse (écrit un commentaire texte
//    sur audits_caisse, mais sans horodatage dédié avant v2.231 — colonne
//    commentaire_le ajoutée par la migration
//    ajouter_commentaire_le_audits_caisse) ;
//  - "Marquer comme fait" sur un rappel (rappels.fait_le existait déjà,
//    simplement jamais lu par ce Journal).
//
// JOURNAL-REFONTE (26/12/2026) : la logique du Journal n'est plus inline dans
// la page, elle vit dans nexus-journal-jour.js (module pur). Ce test charge ce
// VRAI fichier (aucune copie récrite à la main) et le même scénario qu'avant
// (caisse justifiée, rappel fait, absence de signal, tri) passe par
// construireEvenements(d, equipe, fuseau), dont les entrées sont désormais
// { ok, rows } par source.
//
// Portée volontairement étroite (voir aussi la doctrine "prématuré"
// suivie tout au long de ce chantier) : produits (déjà tracé via
// journal_decisions + renderBouclage) et stock (résolution 100%
// automatique, sans bouton "traité") sont hors périmètre — seuls caisse
// et rappel avaient un vrai trou de traçabilité.

const assert = require('assert');
const J = require('./nexus-journal-jour.js');
const FUSEAU = 'America/Martinique';
const src = (o) => Object.assign({ decisions: { ok: true, rows: [] }, missions: { ok: true, rows: [] }, pointages: { ok: true, rows: [] }, caisse: { ok: true, rows: [] }, rappels: { ok: true, rows: [] } }, o);
const lignes = (rows) => ({ ok: true, rows });
const EQUIPE = { ok: true, parId: {} };
let n = 0;
function ok(label) { n++; console.log('OK —', label); }

// 1) Caisse justifiée : un fait daté de type « signal », sans prétendre que le sujet est « Résolu ».
{
  const r = J.construireEvenements(src({ caisse: lignes([{ id: 1, date: '2026-08-24', quart: 'Q1', ecart_total: -12.5, commentaire: 'Erreur de rendu monnaie corrigée', commentaire_le: '2026-08-24T13:15:00.000Z' }]) }), EQUIPE, FUSEAU);
  assert.strictEqual(r.evenements.length, 1);
  const e = r.evenements[0], h = J.htmlEvenement(e);
  assert.strictEqual(e.type, 'signal');
  assert.ok(h.includes('Écart de caisse justifié'));
  assert.ok(h.includes('24/08 · Q1'));
  assert.ok(e.meta.includes('Erreur de rendu monnaie corrigée'), 'le commentaire de justification est repris tel quel (Article 5)');
  assert.ok(/-1[23] €/.test(e.valeur), 'l\'écart chiffré reste visible, preuve non effacée par la trace');
  assert.strictEqual(e.heure, '09:15', 'l\'heure vient de commentaire_le, lue dans le fuseau de la station (13:15 UTC = 09:15 à Martinique)');
  ok('écart de caisse justifié : fait « signal » daté, commentaire et écart d\'origine intacts');
}

// 2) Rappel fait : texte libre échappé.
{
  const r = J.construireEvenements(src({ rappels: lignes([{ id: 7, texte: 'Appeler le fournisseur <script>alert(1)</script>', fait_le: '2026-08-24T18:03:00.000Z' }]) }), EQUIPE, FUSEAU);
  assert.strictEqual(r.evenements.length, 1);
  const h = J.htmlEvenement(r.evenements[0]);
  assert.strictEqual(r.evenements[0].type, 'signal');
  assert.ok(h.includes('Rappel marqué comme fait'));
  assert.ok(!h.includes('<script>') && h.includes('&lt;script&gt;'), 'le texte libre du rappel est échappé');
  ok('rappel fait : fait « signal » daté, texte libre échappé contre l\'injection HTML');
}

// 3) Sans caisse justifiée ni rappel fait : aucun signal fabriqué, les décisions restent inchangées.
{
  const r = J.construireEvenements(src({ decisions: lignes([{ created_at: '2026-08-24T12:00:00.000Z', rule_id: 'R2-BAISSE', article: 'X', impact_eur: 100, recommandation: 'Vérifiez X' }]) }), EQUIPE, FUSEAU);
  assert.strictEqual(r.evenements.length, 1);
  assert.strictEqual(r.evenements[0].type, 'decision');
  ok('non-régression : aucun événement « signal » fabriqué, les décisions restent inchangées');
}

// 4) Tri : un signal se mélange par heure avec les autres catégories (récent d'abord).
{
  const r = J.construireEvenements(src({
    decisions: lignes([{ created_at: '2026-08-24T12:00:00.000Z', rule_id: 'R2-BAISSE', article: 'X', impact_eur: 100, recommandation: 'Vérifiez X' }]),
    caisse: lignes([{ id: 1, date: '2026-08-24', quart: 'Q1', ecart_total: -5, commentaire: 'ok', commentaire_le: '2026-08-24T19:30:00.000Z' }]) }), EQUIPE, FUSEAU);
  assert.strictEqual(r.evenements.length, 2);
  assert.strictEqual(r.evenements[0].type, 'signal', 'le signal (15:30) passe avant la décision (08:00)');
  ok('un signal traité se trie par heure avec les autres catégories');
}

console.log(`\n${n}/${n} tests passés — Traçabilité traité/résolu du Journal NEXUS (v2.231, portée sur nexus-journal-jour.js).`);
