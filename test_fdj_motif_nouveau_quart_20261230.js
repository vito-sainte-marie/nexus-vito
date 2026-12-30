// FDJ-MOTIF-NOUVEAU-QUART (GO du gérant du 30/12/2026, relayé par Guardian, commentaire 8220596427 de #409).
// Défaut : sur un quart NOUVEAU, un stock initial différent de la fin déjà enregistrée du quart précédent ouvrait l'alerte « indiquez un motif »,
// mais le champ du motif n'existait pas (rendu seulement si !edition.estNouveau) : le gérant était bloqué.
// Le VRAI script inline de NEXUS-FDJ-Manager-v1.html est exécuté (vm, DOM et client Supabase fictifs, vrai moteur FDJ). Chaque épreuve est rejouée sur une copie
// MUTILÉE de la page et doit rougir (ancre de mutant exigée unique). Données fictives (Station A), aucune base, aucun réseau.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = __dirname;
const PAGE = fs.readFileSync(path.join(DIR, 'NEXUS-FDJ-Manager-v1.html'), 'utf8');
const MOTEUR = fs.readFileSync(path.join(DIR, 'nexus-fdj-moteur.js'), 'utf8');
const un = (src, a, b) => { const c = src.split(a).length - 1; if (c !== 1) throw new Error('ancre de mutant (' + c + ') : ' + a.slice(0, 70)); return src.replace(a, () => b); };

function monter(page) {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.strictEqual(scripts.length, 1);
  const registre = new Map();
  const el = id => { if (!registre.has(id)) registre.set(id, { id, value: '', textContent: '', _h: '', style: {}, dataset: {}, classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} }, addEventListener() {}, focus() { this.focused = true; }, click() {}, get innerHTML() { return this._h; }, set innerHTML(v) { this._h = v; }, querySelector() { return null; }, querySelectorAll() { return []; } }); return registre.get(id); };
  const appels = [], alertes = [];
  const chaine = (resultat) => { const o = { select: () => o, eq: () => o, or: () => o, order: () => o, limit: () => o, in: () => o, gte: () => o, lte: () => o, is: () => o, maybeSingle: async () => resultat, then: (ok, ko) => Promise.resolve(resultat).then(ok, ko) }; return o; };
  const sb = { console: { log() {}, error() {}, warn() {} }, Date, Intl, nexusRequireAuth: () => new Promise(() => {}), alert: (m) => alertes.push(String(m)), confirm: () => true,
    document: { getElementById: el, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, body: el('body') },
    nexusClient: {
      from: (table) => {
        if (table === 'fdj_shifts') { const o = chaine({ data: null, error: null }); o.select = (cols) => (cols === 'id' ? chaine({ data: { id: 'shift-prec' }, error: null }) : chaine({ data: null, error: null })); return o; }
        if (table === 'fdj_shift_counts') return chaine({ data: sb.__finsPrecedent || [], error: null });
        return chaine({ data: [], error: null });
      },
      rpc: async (nom, args) => { appels.push({ nom, args }); if (nom === 'fdj_manager_creer_quart') return { data: { id: 'shift-nouveau', statut: 'brouillon', date: args.p_date, quart: args.p_quart }, error: null }; if (nom === 'fdj_manager_aligner_fin_quart_precedent') return { data: { aligne: true, alerte_manager: false, corrections: [] }, error: null }; return { data: null, error: null }; },
    } };
  vm.createContext(sb);
  vm.runInContext(MOTEUR, sb);
  vm.runInContext(scripts[0] + `\n;globalThis.__H = { get edition(){ return edition; }, set edition(v){ edition = v; }, get jeux(){ return jeux; }, set jeux(v){ jeux = v; }, set siteId(v){ siteId = v; }, set employesSite(v){ employesSite = v; }, set managerCourant(v){ managerCourant = v; },
    motifStockExige, ecartsAlignementNouveauQuart, majBlocMotifStock, renderEdition, enregistrerEdition, correctionsStockEdition, reprefillStockInitial };`, sb);
  return { H: sb.__H, el, appels, alertes, sb };
}
const JEUX = [{ id: 'g1', nom: 'X10 2€', prix: 2, tickets_par_carnet: 50, actif: true }, { id: 'g2', nom: 'CASH 5€', prix: 5, tickets_par_carnet: 50, actif: true }];
function editionNouveau(M, debuts, fins) {
  M.H.siteId = 'site-a'; M.H.managerCourant = { id: 'm1', nom: 'Manager Fictif' }; M.H.jeux = JEUX; M.H.employesSite = [{ id: 'e1', prenom: 'Employe', nom: 'Fictif' }];
  M.sb.__finsPrecedent = Object.keys(fins).map(k => ({ game_id: k, stock_final: fins[k] }));
  const counts = {}; JEUX.forEach(j => { counts[j.id] = { stock_initial: debuts[j.id], appro: 0, stock_final: null }; });
  M.H.edition = { shiftId: null, date: '2026-12-20', quart: '2', employeeId: 'e1', statutShiftBase: null, statutShift: 'brouillon', counts, stockInitialAuto: {}, stockInitialBase: {}, lotsPayes: null, caisseTirages: null, regularisations: 0,
    caisseReelle: null, motifEcart: '', motifEcartTexte: '', resultatControle: 'conforme', statutCaisse: 'provisoire', avant: null, estNouveau: true, historiqueAudit: [], caisseReelleOrigine: null, ecartOrigine: null,
    confirmeLe: null, valideLe: null, employeeIdOrigine: null, motifTransfert: '', demandesCorrection: [], motifReouverture: '', motifCorrectionStock: '', certifier: false, finsPrecedentAttendu: fins, versementsRegul: { net: 0, modes: [] } };
}
const contenu = (M) => M.el('content').innerHTML;
const blocVisible = (html) => { const m = /<div id="blocMotifCorrectionStock" style="([^"]*)"/.exec(html); return !!m && !/display:\s*none/.test(m[1]); };
const EPREUVES = [];
const ep = (titre, preuve, mutant) => EPREUVES.push({ titre, preuve, mutant });

ep('1. quart NOUVEAU, début 72 contre fin précédente 70 : le champ du motif est rendu ET visible AVANT d\'enregistrer, nomme le jeu (« X10 2€ : fin du quart précédent 70, début saisi 72 »), précise qu\'un motif sera demandé ; libellé et aide demandés', async (page) => {
  const M = monter(page); editionNouveau(M, { g1: 72, g2: 40 }, { g1: 70, g2: 40 }); M.H.renderEdition();
  const h = contenu(M);
  assert.ok(h.includes('id="champMotifCorrectionStock"'), 'le champ existe pour un quart nouveau'); assert.ok(blocVisible(h), 'bloc visible');
  assert.ok(h.includes('Motif de correction des stocks')); assert.ok(h.includes('Le début saisi corrigera la fin du quart précédent.'));
  assert.ok(h.includes('X10 2€ : fin du quart précédent 70, début saisi 72') && !h.includes('CASH 5€ : fin'), 'seul le jeu concerné est nommé');
  assert.ok(h.includes('Un motif sera demandé'), 'avertissement avant le clic');
}, p => un(p, "${edition.estNouveau ? `<div class=\"champ-note\" style=\"margin-bottom:6px;color:var(--text-mid);\">Le début saisi corrigera la fin du quart précédent.</div>", "${false ? `<div class=\"champ-note\" style=\"margin-bottom:6px;\">Le début saisi corrigera la fin du quart précédent.</div>"));

ep('2. quart nouveau, enregistrement SANS motif : refusé (alerte, aucune écriture, focus sur le champ) ; AVEC un motif valide : accepté, et le motif est transmis au rapprochement (trace de la correction de la fin du quart précédent)', async (page) => {
  const M = monter(page); editionNouveau(M, { g1: 72, g2: 40 }, { g1: 70, g2: 40 }); M.H.renderEdition();
  await M.H.enregistrerEdition().catch(() => {});
  assert.strictEqual(M.appels.length, 0, 'refus avant tout appel d\'écriture');
  assert.ok(M.alertes.some(a => /corrigera la fin .*quart pr/.test(a)), 'refus sans motif : ' + JSON.stringify(M.alertes));
  assert.strictEqual(M.appels.filter(a => a.nom === 'fdj_manager_aligner_fin_quart_precedent').length, 0, 'aucun rapprochement sans motif');
  assert.ok(M.el('champMotifCorrectionStock').focused === true, 'le champ prend le focus');
  const M2 = monter(page); editionNouveau(M2, { g1: 72, g2: 40 }, { g1: 70, g2: 40 }); M2.H.edition.motifCorrectionStock = 'erreur de comptage Q1'; M2.H.renderEdition();
  await M2.H.enregistrerEdition().catch((e) => { M2.err = e; });
    const al = M2.appels.filter(a => a.nom === 'fdj_manager_aligner_fin_quart_precedent');
  assert.strictEqual(al.length, 1, 'rapprochement appelé'); assert.strictEqual(al[0].args.p_motif, 'erreur de comptage Q1', 'le motif suit le même chemin qu\'aujourd\'hui (motifAlignement)');
  assert.ok(!M2.alertes.some(a => /indiquez un motif/.test(a)), 'aucune alerte de refus avec un motif valide');
}, p => un(p, "if (alerteManager && !NexusFdjMoteur.motifCorrectionStockValide(motifStockEffectif)) {", "if (false) {"));

ep('3. motif de 4 caractères refusé (la règle du 10/10/2026 reste de 5 caractères), 5 caractères acceptés', async (page) => {
  const M = monter(page); editionNouveau(M, { g1: 72, g2: 40 }, { g1: 70, g2: 40 }); M.H.edition.motifCorrectionStock = 'abcd'; M.H.renderEdition();
  await M.H.enregistrerEdition().catch(() => {});
  assert.strictEqual(M.appels.filter(a => a.nom === 'fdj_manager_aligner_fin_quart_precedent').length, 0, '4 caractères : refusé');
  assert.ok(M.alertes.some(a => /d\'au moins 5 caract/.test(a)));
  const M2 = monter(page); editionNouveau(M2, { g1: 72, g2: 40 }, { g1: 70, g2: 40 }); M2.H.edition.motifCorrectionStock = 'abcde'; M2.H.renderEdition();
  await M2.H.enregistrerEdition().catch(() => {});
  assert.strictEqual(M2.appels.filter(a => a.nom === 'fdj_manager_aligner_fin_quart_precedent').length, 1, '5 caractères : accepté');
}, p => un(p, 'if (alerteManager && !NexusFdjMoteur.motifCorrectionStockValide(motifStockEffectif)) {', "if (alerteManager && !(motifStockEffectif || '').trim()) {"));

ep('4. quart nouveau, débuts IDENTIQUES aux fins précédentes : aucun champ visible, aucune ligne d\'écart, aucune alerte, enregistrement sans motif', async (page) => {
  const M = monter(page); editionNouveau(M, { g1: 70, g2: 40 }, { g1: 70 }); M.H.renderEdition(); // g2 : pas de fin enregistrée au quart précédent, ce n'est pas une correction
  const h = contenu(M);
  assert.ok(!blocVisible(h), 'bloc masqué'); assert.ok(!/fin du quart précédent \d/.test(h), 'aucun jeu nommé');
  await M.H.enregistrerEdition().catch(() => {});
  assert.ok(!M.alertes.some(a => /indiquez un motif/.test(a)), 'aucune alerte'); assert.ok(M.appels.some(a => a.nom === 'fdj_manager_creer_quart'));
}, p => un(p, "return NexusFdjMoteur.rapprochementFinQ1(debuts, edition.finsPrecedentAttendu).corrections.filter(c => c.correction_valeur_enregistree);", "return NexusFdjMoteur.rapprochementFinQ1(debuts, edition.finsPrecedentAttendu).corrections;"));

ep('5. la frappe d\'un début différent fait apparaître le champ et la ligne du jeu (majBlocMotifStock) ; le revenir à la fin précédente les retire', async (page) => {
  const M = monter(page); editionNouveau(M, { g1: 70, g2: 40 }, { g1: 70, g2: 40 }); M.H.renderEdition();
  M.H.edition.counts.g1.stock_initial = 73; M.H.majBlocMotifStock();
  assert.strictEqual(M.el('blocMotifCorrectionStock').style.display, ''); assert.ok(M.el('listeEcartsAlignement').innerHTML.includes('X10 2€ : fin du quart précédent 70, début saisi 73'));
  M.H.edition.counts.g1.stock_initial = 70; M.H.majBlocMotifStock();
  assert.strictEqual(M.el('blocMotifCorrectionStock').style.display, 'none'); assert.strictEqual(M.el('listeEcartsAlignement').innerHTML, '');
}, p => un(p, "if (bloc) bloc.style.display = motifStockExige() && !motifStockCouvertParEcart() ? '' : 'none';", "if (bloc) bloc.style.display = correctionsStockEdition().length > 0 && !motifStockCouvertParEcart() ? '' : 'none';"));

ep('6. correction d\'un quart EXISTANT : comportement d\'aujourd\'hui (champ visible seulement si un stock enregistré change, sans la ligne d\'écart du quart précédent ; aucun champ sinon)', async (page) => {
  const M = monter(page); editionNouveau(M, { g1: 72, g2: 40 }, { g1: 70, g2: 40 });
  const e = M.H.edition; e.estNouveau = false; e.shiftId = 'shift-x'; e.avant = { counts: { g1: { stock_initial: 72, appro: 0, stock_final: null }, g2: { stock_initial: 40, appro: 0, stock_final: null } }, lotsPayes: null, caisseTirages: null, regularisations: 0, caisseReelle: null, resultatControle: '', motifEcart: '', motifEcartTexte: '' };
  M.H.renderEdition(); let h = contenu(M);
  assert.ok(!blocVisible(h) && h.includes('id="champMotifCorrectionStock"') && !h.includes('data-liste-ecarts-alignement') && !h.includes('Le début saisi corrigera'), 'aucune correction : champ masqué, sans texte du quart nouveau');
  e.counts.g1.stock_initial = 75; M.H.renderEdition(); h = contenu(M);
  assert.ok(blocVisible(h) && !h.includes('data-liste-ecarts-alignement'), 'stock enregistré modifié : champ visible, comme avant');
  assert.strictEqual(M.H.motifStockExige(), true);
}, p => un(p, "if (!edition || !edition.estNouveau || !edition.finsPrecedentAttendu) return [];", "if (!edition || !edition.finsPrecedentAttendu) return [];"));

ep('7. la lecture des fins du quart précédent : quart précédent attendu (Q2 d\'hier pour un Q1), une lecture sans quart ne signale rien', async (page) => {
  const M = monter(page); M.H.siteId = 'site-a'; M.H.jeux = JEUX; M.H.employesSite = [];
  M.sb.__finsPrecedent = [{ game_id: 'g1', stock_final: 70 }];
  M.H.edition = { estNouveau: true, date: '2026-12-20', quart: '1', counts: { g1: { stock_initial: null, appro: 0, stock_final: null }, g2: { stock_initial: null, appro: 0, stock_final: null } }, stockInitialAuto: {}, stockInitialBase: {}, avant: null };
  await M.H.reprefillStockInitial();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(M.H.edition.finsPrecedentAttendu)), { g1: 70 });
}, p => un(p, "if (edition.estNouveau) edition.finsPrecedentAttendu = await chargerFinsPrecedentAttendu(edition.date, edition.quart);", "if (false) edition.finsPrecedentAttendu = await chargerFinsPrecedentAttendu(edition.date, edition.quart);"));

(async () => {
  let m = 0;
  for (const e of EPREUVES) {
    await e.preuve(PAGE);
    if (e.mutant) { let rouge = false; try { await e.preuve(e.mutant(PAGE)); } catch (x) { if (/^ancre de mutant/.test(x.message)) throw x; rouge = true; } assert.ok(rouge, 'mutant vivant : ' + e.titre); m++; }
    console.log('OK ' + e.titre);
  }
  console.log(EPREUVES.length + ' épreuves, ' + m + ' mutants tués');
})().catch(e => { console.error(e); process.exit(1); });
