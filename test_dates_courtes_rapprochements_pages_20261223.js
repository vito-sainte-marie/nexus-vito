// Épreuves du lot P (page de relevé) et du lot G (gestion) de la fiche #720, avec le module d'adaptation nexus-dates-courtes-rapprochements.js.
// Pages exécutées dans un contexte vm avec un client Supabase simulé : on mesure les APPELS faits (quoi, dans quel ordre), jamais l'apparence.
// Règle 12.10 : chaque garde a au moins un mutant (copie modifiée de la source) qui doit faire rougir la batterie.
// Ce test ne prouve ni PostgreSQL ni le lot M : les noms de la table et des fonctions sont ceux de la fiche, réunis dans le module.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const lire = f => fs.readFileSync(`${__dirname}/${f}`, 'utf-8');
const SRC = { releve: lire('NEXUS-Dates-Courtes-Releve-v1.html'), gestion: lire('NEXUS-Dates-Courtes-v1.html'), module: lire('nexus-dates-courtes-rapprochements.js'), lecture: lire('nexus-lecture-code.js'), catalogue: lire('nexus-controle-catalogue.js') };
const inline = html => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
const tick = () => new Promise(r => setTimeout(r, 0));
const attendre = async () => { for (let i = 0; i < 8; i++) await tick(); };

let passes = 0; const echecs = [];
async function test(nom, fn) { try { await fn(); passes++; console.log('  ok  ' + nom); } catch (e) { echecs.push(nom); console.log('  KO  ' + nom + '\n      ' + (e && e.message)); } }

// ---------- Codes de calcul (clé mod-10 recalculée ici) ----------
function cle(c) { let s = 0; for (let i = 0; i < c.length; i++) s += +c[c.length - 1 - i] * (i % 2 === 0 ? 3 : 1); return String((10 - s % 10) % 10); }
const avec = c => c + cle(c);
const EAN13 = avec('301234567890');                // 13 chiffres
const G14 = '0' + EAN13;
const EAN13_VOISIN = EAN13.slice(0, 9) + avec(EAN13.slice(0, 9) + '999').slice(9);
const EAN8 = avec('1234567');

// ---------- Monde de la page de relevé ----------
function mondeReleve(src) {
  src = src || {};
  const els = {};
  const mk = id => { const a = {}; return { id, innerHTML: '', textContent: '', value: '', hidden: false, open: false, disabled: false, style: {}, classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    setAttribute(k, v) { a[k] = v; }, getAttribute(k) { return a[k]; }, addEventListener() {}, focus() {}, appendChild() {}, querySelectorAll() { return []; }, querySelector() { return null; },
    showModal() { this.open = true; }, close() { this.open = false; } }; };
  const get = id => (els[id] = els[id] || mk(id));
  const appels = [];
  const rep = { rpc: () => ({ data: {}, error: null }) };
  const requete = () => { const q = { select() { return q; }, eq() { return q; }, in() { return q; }, is() { return q; }, order() { return q; }, limit() { return q; }, then(ok, ko) { return Promise.resolve({ data: [], error: null }).then(ok, ko); } }; return q; };
  const stock = {};
  const ctx = { console, Date, Math, JSON, parseInt, parseFloat, Promise, setTimeout, clearTimeout, String, Number, Object, Array, RegExp, Error, Set,
    setInterval() { return 1; }, clearInterval() {},
    document: { body: mk('body'), head: mk('head'), hidden: false, activeElement: null, getElementById: get, createElement: () => mk('x'), querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    localStorage: { getItem: k => (k in stock ? stock[k] : null), setItem: (k, v) => { stock[k] = String(v); } }, navigator: {},
    crypto: { randomUUID: (() => { let n = 0; return () => 'uuid-' + (++n); })() },
    nexusClient: { rpc: (nom, args) => { appels.push({ nom, args }); return Promise.resolve(rep.rpc(nom, args)); }, from: requete },
    nexusRequireAuth: () => Promise.resolve(null) };
  ctx.window = ctx; ctx.__DC_TEST__ = true; ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(SRC.lecture, ctx);
  vm.runInContext(src.catalogue || SRC.catalogue, ctx);
  vm.runInContext(src.module || SRC.module, ctx);
  vm.runInContext(inline(src.releve || SRC.releve), ctx);
  const dc = ctx.__dc;
  dc.etat({ employee: { id: 'emp-1', role: 'renfort', site_id: 'S1' }, tournee: { id: 't-1', nom: 'N', etat: 'EN_COURS', commencee_a: '10 h 00' } });
  return { dc, ctx, get, appels, rep, stock };
}
const bouton = (act, attrs = {}) => ({ target: { closest: () => ({ getAttribute: k => (k === 'data-act' ? act : attrs[k]) }) } });
const ID = 'controle_catalogue_identifier', PROP = 'dates_courtes_proposer_rapprochement', ENR = 'dates_courtes_enregistrer', REC = 'dates_courtes_rechercher_produit';
const SUGG = [{ libelle: 'Jus fictif 1 L', ean: EAN13_VOISIN }, { libelle: 'Jus fictif 33 cl', ean: avec(EAN13.slice(0, 11) + '1').slice(0, 13) }];
// Réponses : recherche du code = lignes ; identifier = suggestions ou erreur.
function repondre(m, { lignes = [], ident } = {}) {
  m.rep.rpc = (nom) => {
    if (nom === REC) return { data: lignes, error: null };
    if (nom === ID) return ident ? ident() : { data: { articles: [], suggestions: SUGG }, error: null };
    return { data: {}, error: null };
  };
}
const de = (m, nom) => m.appels.filter(a => a.nom === nom);
async function scanner(m, texte) { m.dc.reconnaitre(texte, false); await attendre(); }
const zone = m => m.get('zoneNom').innerHTML;
async function enregistrer(m) { await m.dc.clic(bouton('touche', { 'data-k': '3' })); m.dc.etat({}); const s = m.dc.lire().saisie; s.date = '2027-03-01'; await m.dc.clic(bouton('enregistrer')); await attendre(); }

// ---------- Batterie P : renvoie la liste des échecs ----------
async function batterieReleve(src) {
  const ko = [];
  const t = async (nom, fn) => { try { await fn(); } catch (e) { ko.push(nom + ' : ' + (e && e.message)); } };

  await t('0 ligne et forme EAN : une recherche de suggestions, avec le site et le code en 14 chiffres, et la proposition remplace le champ du nom', async () => {
    const m = mondeReleve(src); repondre(m); await scanner(m, EAN13);
    const c = de(m, ID); assert.strictEqual(c.length, 1); assert.strictEqual(c[0].args.p_site, 'S1'); assert.strictEqual(c[0].args.p_requete, G14);
    assert(/C’est peut-être/.test(zone(m)) && /Jus fictif 1 L/.test(zone(m)), zone(m));
  });
  await t('une ligne trouvée : aucune demande de suggestion', async () => {
    const m = mondeReleve(src); repondre(m, { lignes: [{ ean: EAN13, libelle: 'Connu', rayon: 'X' }] }); await scanner(m, EAN13);
    assert.strictEqual(de(m, ID).length, 0);
  });
  await t('EAN-8 : aucune demande', async () => {
    const m = mondeReleve(src); repondre(m); await scanner(m, EAN8); assert.strictEqual(de(m, ID).length, 0);
  });
  await t('refus de droit : silence total (aucune proposition) et AUCUN second appel dans la session', async () => {
    const m = mondeReleve(src); repondre(m, { ident: () => ({ data: null, error: { message: 'droit_refuse : accès refusé' } }) });
    await scanner(m, EAN13); assert.strictEqual(zone(m), ''); assert(!/accès refusé/.test(m.get('ecran').innerHTML));
    await scanner(m, EAN13); assert.strictEqual(de(m, ID).length, 1, 'second appel après refus de droit');
  });
  await t('erreur réseau ou inconnue : silence, mais pas de gel (le scan suivant redemande)', async () => {
    const m = mondeReleve(src); repondre(m, { ident: () => ({ data: null, error: { message: 'TypeError: Failed to fetch' } }) });
    await scanner(m, EAN13); assert.strictEqual(zone(m), ''); await scanner(m, EAN13); assert.strictEqual(de(m, ID).length, 2);
  });
  await t('aucune suggestion rendue : l\'écran reste celui d\'aujourd\'hui', async () => {
    const m = mondeReleve(src); repondre(m, { ident: () => ({ data: { articles: [], suggestions: [] }, error: null }) });
    await scanner(m, EAN13); assert.strictEqual(zone(m), ''); assert(/id="nomLibre"/.test(m.get('ecran').innerHTML));
  });
  await t('« Enregistrer » n\'attend jamais la suggestion : réponse qui n\'arrive pas, le relevé part', async () => {
    const m = mondeReleve(src); repondre(m, { ident: () => new Promise(() => {}) }); await scanner(m, EAN13);
    await enregistrer(m); assert.strictEqual(de(m, ENR).length, 1); assert.strictEqual(de(m, PROP).length, 0);
  });
  await t('un nom déjà tapé n\'est pas remplacé par la proposition', async () => {
    const m = mondeReleve(src); repondre(m, { ident: () => new Promise(r => setTimeout(() => r({ data: { articles: [], suggestions: SUGG }, error: null }), 5)) });
    m.dc.reconnaitre(EAN13, false); await tick(); await tick(); await tick(); m.get('nomLibre').value = 'Mon jus'; await new Promise(r => setTimeout(r, 30)); await attendre();
    assert.strictEqual(zone(m), '', zone(m));
  });
  await t('choix puis enregistrement : le relevé part D\'ABORD, la proposition ENSUITE, avec la clé du relevé ; le relevé garde le code lu (rendu)', async () => {
    const m = mondeReleve(src); repondre(m); await scanner(m, EAN13);
    await m.dc.clic(bouton('prop-ouvrir')); assert(/Jus fictif 33 cl/.test(m.get('fiche').innerHTML) && /Aucun de ces articles/.test(m.get('fiche').innerHTML));
    await m.dc.clic(bouton('prop-choisir', { 'data-i': '0' })); assert(/Article proposé/.test(zone(m)) && /Changer/.test(zone(m)));
    await enregistrer(m);
    const noms = m.appels.map(a => a.nom).filter(n => n === ENR || n === PROP); assert.strictEqual(noms.join(), [ENR, PROP].join());
    const e = de(m, ENR)[0], p = de(m, PROP)[0];
    assert.strictEqual(p.args.p_cle_releve, e.args.p_cle_idempotence); assert.strictEqual(p.args.p_ean_propose, EAN13_VOISIN);
    assert.strictEqual(e.args.p_donnees.ean, EAN13); assert(p.args.p_prefixe >= 7 && p.args.p_prefixe <= 13, 'préfixe ' + p.args.p_prefixe);
    assert(!('code_lu' in e.args.p_donnees) && !('code_scanne' in e.args.p_donnees), 'aucun champ nouveau');
  });
  await t('« Aucun de ces articles » : le champ du nom revient, aucune proposition ne part', async () => {
    const m = mondeReleve(src); repondre(m); await scanner(m, EAN13);
    await m.dc.clic(bouton('prop-ouvrir')); await m.dc.clic(bouton('prop-aucun'));
    assert(/id="nomLibre"/.test(zone(m))); await enregistrer(m); assert.strictEqual(de(m, PROP).length, 0);
  });
  await t('hors ligne : le relevé reste en tête de file, la proposition derrière, rien ne part ; au retour du réseau, relevé puis proposition', async () => {
    const m = mondeReleve(src); repondre(m); await scanner(m, EAN13);
    await m.dc.clic(bouton('prop-ouvrir')); await m.dc.clic(bouton('prop-choisir', { 'data-i': '0' }));
    const base = m.rep.rpc; m.rep.rpc = (nom, a) => (nom === ENR || nom === PROP ? { data: null, error: { message: 'TypeError: Failed to fetch' } } : base(nom, a));
    await enregistrer(m);
    const f = m.dc.lireFile(); assert.strictEqual(JSON.stringify(f.map(x => x.op)), JSON.stringify(['releve', 'rapprochement']));
    assert.strictEqual(de(m, PROP).length, 0, 'la proposition ne doit pas passer devant le relevé'); assert.strictEqual(m.dc.enAttente().length, 1, 'la proposition ne compte pas comme saisie');
    m.rep.rpc = base; await m.dc.vider(); await attendre();
    assert.strictEqual(m.appels.map(a => a.nom).filter(n => n === ENR || n === PROP).slice(-2).join(), [ENR, PROP].join()); assert.strictEqual(m.dc.lireFile().length, 0);
  });
  await t('proposition refusée par le serveur (code lisible) : retirée sans bruit, la file se vide, le relevé reste enregistré', async () => {
    const m = mondeReleve(src); repondre(m); await scanner(m, EAN13);
    await m.dc.clic(bouton('prop-ouvrir')); await m.dc.clic(bouton('prop-choisir', { 'data-i': '0' }));
    const base = m.rep.rpc; m.rep.rpc = (nom, a) => (nom === PROP ? { data: null, error: { message: 'droit_refuse : non' } } : base(nom, a));
    await enregistrer(m); assert.strictEqual(m.dc.lireFile().length, 0); assert(!/droit_refuse/.test(m.get('ecran').innerHTML));
    assert.strictEqual(m.dc.lireFile().filter(x => x.etat === 'refuse').length, 0);
  });
  return ko;
}

// ---------- Monde de la page de gestion ----------
function mondeGestion(src) {
  src = src || {};
  const els = {}, ecout = {};
  const mk = id => { const a = {}; return { id, innerHTML: '', textContent: '', value: '', hidden: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    setAttribute(k, v) { a[k] = v; }, getAttribute(k) { return a[k]; }, addEventListener(t, f) { (ecout[id + ':' + t] = ecout[id + ':' + t] || []).push(f); }, focus() {}, setSelectionRange() {}, querySelectorAll() { return []; }, querySelector() { return null; } }; };
  const get = id => (els[id] = els[id] || mk(id));
  const appels = [];
  const rep = {
    rpc: nom => nom === 'dates_courtes_suivi_controles' ? { data: DET, error: null } : (nom === ID ? { data: { articles: [{ libelle: 'Jus fictif 1 L', ean: EAN13_VOISIN }], suggestions: [] }, error: null } : (nom === 'dates_courtes_confirmer_rapprochement' ? { data: { statut: 'confirme', id: 'P1', correspondance_id: 'C1' }, error: null } : (nom === 'dates_courtes_refuser_rapprochement' ? { data: { statut: 'refuse', id: 'P1' }, error: null } : { data: {}, error: null }))),
    table: () => ({ data: [PROPOSITION], error: null }), corr: () => ({ data: [], error: null }),
  };
  const from = table => { const q = { select() { return q; }, eq() { return q; }, in() { return q; }, is() { return q; }, order() { return q; }, limit() { return q; }, gte() { return q; }, lte() { return q; },
    then(ok, ko) { appels.push({ nom: 'from:' + table }); const r = table === 'dates_courtes_rapprochements' ? rep.table() : rep.corr(); return Promise.resolve(r).then(ok, ko); } }; return q; };
  const ctx = { console, Date, Math, JSON, parseInt, parseFloat, Promise, setTimeout, clearTimeout, String, Number, Object, Array, RegExp, Error, Set, Intl, URLSearchParams, Map,
    location: { search: '', hash: '', pathname: '/x' }, history: { replaceState() {} },
    document: { body: mk('body'), head: mk('head'), getElementById: get, createElement: () => mk('x'), querySelector: () => mk('q'), querySelectorAll: () => [], addEventListener() {} },
    crypto: { randomUUID: (() => { let n = 0; return () => 'k' + (++n); })() }, localStorage: { getItem() { return null; }, setItem() {} },
    nexusClient: { rpc: (nom, args) => { appels.push({ nom, args }); return Promise.resolve(rep.rpc(nom, args)); }, from },
    nexusRequireAuth: () => Promise.resolve({ id: 'g1', role: 'manager', site_id: 'S1' }), nexusRequireGestion: () => true };
  ctx.window = ctx; ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(src.catalogue || SRC.catalogue, ctx);
  vm.runInContext(src.module || SRC.module, ctx);
  vm.runInContext(inline(src.gestion || SRC.gestion), ctx);
  const clic = async (sel, dataset) => { const e = { target: { closest: s => (s === sel ? { dataset: dataset || {} } : null) } }; (ecout['suivi:click'] || []).forEach(f => f(e)); await attendre(); };
  const saisir = (id, valeur) => { (ecout['suivi:input'] || []).forEach(f => f({ target: { id, value: valeur } })); };
  return { ctx, get, appels, rep, clic, saisir, sv: () => get('suivi').innerHTML };
}
const DET = { tournee: { id: 'T1', nom: 'Contrôle fictif', auteur: 'Auteur fictif', etat: 'TERMINEE_A_CERTIFIER', jour: '2026-12-23', debut: '08:00', fin: '09:00', produits: 1, anomalies: 0 },
  produits: [{ id: 'R1', libelle: 'Code inconnu', ean: EAN13, date_limite: '2027-03-01', quantite: 3, anomalies: [] }], produits_annules: [], anomalies_sans_produit: [], historique: [] };
const PROPOSITION = { id: 'P1', releve_id: 'R1', ean_releve: EAN13, ean_propose: EAN13_VOISIN, libelle_propose: 'Jus fictif 1 L', prefixe_commun: 9, propose_le: '2026-12-23T12:00:00Z', statut: 'propose' };
async function ouvrir(m) { await attendre(); await m.clic('[data-ouvrir]', { ouvrir: 'T1' }); await attendre(); }

async function batterieGestion(src) {
  const ko = [];
  const t = async (nom, fn) => { try { await fn(); } catch (e) { ko.push(nom + ' : ' + (e && e.message)); } };
  await t('la rubrique liste la proposition en attente sur la tournée, avec l\'article relu par le catalogue', async () => {
    const m = mondeGestion(src); await ouvrir(m);
    assert(/Rapprochements proposés/.test(m.sv()) && /Jus fictif 1 L/.test(m.sv()) && /Confirmer le rapprochement/.test(m.sv()), m.sv().slice(-800));
    assert(/Relu dans le catalogue/.test(m.sv()), 'relecture'); assert(de(m, ID).length >= 1);
  });
  await t('proposition d\'une autre tournée ou relevé annulé : absente de la liste', async () => {
    const m = mondeGestion(src); m.rep.table = () => ({ data: [Object.assign({}, PROPOSITION, { releve_id: 'AUTRE' })], error: null }); await ouvrir(m);
    assert(!/Confirmer le rapprochement/.test(m.sv()) && /Aucun rapprochement proposé/.test(m.sv()));
  });
  await t('code déjà rattaché : la proposition sort de la liste', async () => {
    const m = mondeGestion(src); m.rep.corr = () => ({ data: [{ cle_ancienne: EAN13 }], error: null }); await ouvrir(m);
    assert(!/Confirmer le rapprochement/.test(m.sv()));
  });
  await t('erreur de lecture : état d\'erreur avec « Réessayer », rien d\'autre', async () => {
    const m = mondeGestion(src); m.rep.table = () => ({ data: null, error: { message: 'x' } }); await ouvrir(m);
    assert(/Les rapprochements n’ont pas pu être lus/.test(m.sv()) && /Réessayer/.test(m.sv()));
  });
  await t('Confirmer appelle la fonction de confirmation avec l\'id seulement, puis la proposition sort', async () => {
    const m = mondeGestion(src); await ouvrir(m); await m.clic('[data-rp-confirmer]', { rpConfirmer: 'P1' });
    const c = de(m, 'dates_courtes_confirmer_rapprochement'); assert.strictEqual(c.length, 1); assert.strictEqual(JSON.stringify(c[0].args), JSON.stringify({ p_id: 'P1' }));
    assert(/Rapprochement confirmé/.test(m.sv()) && !/data-rp-confirmer/.test(m.sv()));
  });
  await t('Refuser sans motif (vide, 2 caractères) : message du lexique, AUCUN appel ; avec 3 caractères : appel avec le motif', async () => {
    const m = mondeGestion(src); await ouvrir(m); await m.clic('[data-rp-refuser]', { rpRefuser: 'P1' });
    await m.clic('[data-rp-refus-ok]', { rpRefusOk: 'P1' }); assert(/au moins 3 caractères/.test(m.sv())); assert.strictEqual(de(m, 'dates_courtes_refuser_rapprochement').length, 0);
    m.saisir('rpMotif', 'ab'); await m.clic('[data-rp-refus-ok]', { rpRefusOk: 'P1' }); assert.strictEqual(de(m, 'dates_courtes_refuser_rapprochement').length, 0);
    m.saisir('rpMotif', '  abc  '); await m.clic('[data-rp-refus-ok]', { rpRefusOk: 'P1' });
    const c = de(m, 'dates_courtes_refuser_rapprochement'); assert.strictEqual(c.length, 1); assert.strictEqual(JSON.stringify(c[0].args), JSON.stringify({ p_id: 'P1', p_motif: 'abc' })); assert(/Refus enregistré/.test(m.sv()));
  });
  await t('déjà traité (réponse du lot M rendue en données) : message dit, la proposition sort, aucun second appel', async () => {
    for (const [statut, texte] of [['deja_confirme', /déjà confirmé/], ['deja_refuse', /déjà refusé/]]) {
      const m = mondeGestion(src); await ouvrir(m); const base = m.rep.rpc; m.rep.rpc = (n, a) => (n === 'dates_courtes_confirmer_rapprochement' ? { data: { statut, id: 'P1' }, error: null } : base(n, a));
      await m.clic('[data-rp-confirmer]', { rpConfirmer: 'P1' }); assert(texte.test(m.sv()), statut + ' ' + m.sv().slice(-500)); assert(!/data-rp-confirmer/.test(m.sv()), 'toujours listée');
      assert.strictEqual(de(m, 'dates_courtes_confirmer_rapprochement').length, 1);
    }
  });
  await t('relevé annulé ou proposition introuvable (erreurs du lot M) : message dit, la proposition sort', async () => {
    for (const [code, texte] of [['releve_annule', /relevé a été annulé/], ['introuvable', /n’existe plus/]]) {
      const m = mondeGestion(src); await ouvrir(m); const base = m.rep.rpc; m.rep.rpc = (n, a) => (n === 'dates_courtes_confirmer_rapprochement' ? { data: null, error: { message: code + ' : x' } } : base(n, a));
      await m.clic('[data-rp-confirmer]', { rpConfirmer: 'P1' }); assert(texte.test(m.sv()), code + ' ' + m.sv().slice(-500)); assert(!/data-rp-confirmer/.test(m.sv()), 'toujours listée');
    }
  });
  await t('code rattaché ailleurs (deja_rattache_autrement) : message, la ligne reste en attente', async () => {
    const m = mondeGestion(src); await ouvrir(m); const base = m.rep.rpc; m.rep.rpc = (n, a) => (n === 'dates_courtes_confirmer_rapprochement' ? { data: null, error: { message: 'deja_rattache_autrement : x' } } : base(n, a));
    await m.clic('[data-rp-confirmer]', { rpConfirmer: 'P1' }); assert(/déjà rattaché à un autre article/.test(m.sv()) && /data-rp-confirmer/.test(m.sv()) && !/deja_rattache/.test(m.sv()));
  });
  await t('un statut inconnu n\'est jamais pris pour un succès', async () => {
    const m = mondeGestion(src); await ouvrir(m); const base = m.rep.rpc; m.rep.rpc = (n, a) => (n === 'dates_courtes_confirmer_rapprochement' ? { data: { statut: 'bizarre' }, error: null } : base(n, a));
    await m.clic('[data-rp-confirmer]', { rpConfirmer: 'P1' }); assert(!/Rapprochement confirmé/.test(m.sv()) && /data-rp-confirmer/.test(m.sv()));
  });
  await t('droit refusé par le serveur : message, la proposition reste, aucun code technique affiché', async () => {
    const m = mondeGestion(src); await ouvrir(m); const base = m.rep.rpc; m.rep.rpc = (n, a) => (n === 'dates_courtes_confirmer_rapprochement' ? { data: null, error: { message: 'droit_refuse : x' } } : base(n, a));
    await m.clic('[data-rp-confirmer]', { rpConfirmer: 'P1' }); assert(/ne permet pas/.test(m.sv()) && /data-rp-confirmer/.test(m.sv()) && !/droit_refuse/.test(m.sv()));
  });
  return ko;
}

// ---------- Module : fonctions pures ----------
function chargerModule(source) { const ctx = { console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(source, ctx); return ctx.NexusDatesCourtesRapprochements; }
async function batterieModule(source) {
  const ko = [], R = chargerModule(source);
  const t = (nom, fn) => { try { fn(); } catch (e) { ko.push(nom + ' : ' + (e && e.message)); } };
  t('peutSuggerer : seulement 0 ligne, forme EAN, pas de refus de droit', () => {
    assert.strictEqual(R.peutSuggerer({ lignes: 0, g14: G14 }), true); assert.strictEqual(R.peutSuggerer({ lignes: 1, g14: G14 }), false);
    assert.strictEqual(R.peutSuggerer({ lignes: 0, g14: G14, droitRefuse: true }), false); assert.strictEqual(R.peutSuggerer({ lignes: 0, g14: '000000' + EAN8 }), false);
    assert.strictEqual(R.peutSuggerer({ lignes: 0, g14: '12345678901234' }), false); assert.strictEqual(R.peutSuggerer({ lignes: 0, g14: null }), false);
  });
  t('motifValide : 3 à 500 caractères après espaces', () => {
    assert.strictEqual(R.motifValide('').ok, false); assert.strictEqual(R.motifValide('  ab ').ok, false); assert.strictEqual(R.motifValide('abc').ok, true);
    assert.strictEqual(R.motifValide('a'.repeat(500)).ok, true); assert.strictEqual(R.motifValide('a'.repeat(501)).ok, false); assert.strictEqual(R.motifValide(null).ok, false);
  });
  t('issueEnvoi : un refus lisible retire, la connexion qui manque garde (3 essais au plus)', () => {
    assert.strictEqual(R.issueEnvoi({ message: 'droit_refuse : x' }, 0), 'retirer'); assert.strictEqual(R.issueEnvoi({ message: 'non_authentifie : x' }, 0), 'garder');
    assert.strictEqual(R.issueEnvoi({ message: 'Failed to fetch' }, 0), 'garder'); assert.strictEqual(R.issueEnvoi({ message: 'Failed to fetch' }, 2), 'retirer');
  });
  t('suggestionsDe : au plus 5, sans ligne vide', () => {
    const l = Array.from({ length: 8 }, (_, i) => ({ ean: '1' + i, libelle: 'a' + i })).concat([{ ean: null, libelle: 'x' }]);
    assert.strictEqual(R.suggestionsDe({ ok: true, suggestions: l }).length, 5); assert.strictEqual(R.suggestionsDe({ ok: false }).length, 0);
  });
  t('prefixeCommun : chiffres de tête sur la forme à 13 chiffres', () => { assert.strictEqual(R.prefixeCommun('0' + EAN13, EAN13_VOISIN), EAN13.split('').findIndex((c, i) => c !== EAN13_VOISIN[i]) === -1 ? 13 : EAN13.split('').findIndex((c, i) => c !== EAN13_VOISIN[i])); });
  return ko;
}

(async () => {
  console.log('Rapprochements Dates courtes : pages de relevé et de gestion, module d\'adaptation');
  const base = [['module', await batterieModule(SRC.module)], ['relevé', await batterieReleve()], ['gestion', await batterieGestion()]];
  for (const [nom, ko] of base) await test('batterie ' + nom + ' : aucune épreuve en échec', () => { assert.strictEqual(ko.length, 0, ko.join('\n      ')); });

  // Mutants : chaque copie modifiée doit faire rougir sa batterie.
  const mut = (src, de, vers) => { assert.strictEqual(src.split(de).length, 2, 'ancre non unique : ' + de.slice(0, 50)); return src.replace(de, vers); };
  const mutants = [
    ['page : suggestions même quand le code est trouvé', 'releve', { releve: mut(SRC.releve, 'if(!row) chercherSuggestions(produit,r.g14);', 'chercherSuggestions(produit,r.g14);') }],
    ['page : le refus de droit ne fige pas la session', 'releve', { releve: mut(SRC.releve, 'if(o.figer) SUGG.silence=true;', 'if(o.figer) SUGG.silence=false;') }],
    ['page : la proposition passe devant le relevé', 'releve', { releve: mut(SRC.releve, 'if(suite2) f.push(suite2);', 'if(suite2) f.unshift(suite2);') }],
    ['page : un refus lisible de la proposition bloque la file', 'releve', { releve: mut(SRC.releve, "if(RAP.issueEnvoi(r.error,item.essais)==='garder')", 'if(true)') }],
    ['page : la proposition compte comme saisie en attente', 'releve', { releve: mut(SRC.releve, "i.etat==='attente'&&!estProp(i)&&", "i.etat==='attente'&&") }],
    ['page : la proposition remplace un nom déjà tapé', 'releve', { releve: mut(SRC.releve, "if(c&&((c.value||'').trim()||document.activeElement===c)) return;", '') }],
    ['page : « Enregistrer » attend la suggestion', 'releve', { releve: mut(SRC.releve, "    ecranSaisie();\n    if(!row) chercherSuggestions(produit,r.g14);", "    if(!row){chercherSuggestions(produit,r.g14);return;}\n    ecranSaisie();") }],
    ['module : suggestion aussi quand des lignes existent', 'module', { module: mut(SRC.module, 'if (o.lignes !== 0) return false;', '') }],
    ['module : EAN-8 accepté', 'releve', { module: mut(SRC.module, ' && !/^000000/.test(g)', '') }],
    ['module : motif de 1 caractère accepté', 'module', { module: mut(SRC.module, 'const MOTIF_MIN = 3,', 'const MOTIF_MIN = 1,') }],
    ['gestion : refus sans contrôle du motif', 'gestion', { gestion: mut(SRC.gestion, 'if (!v.ok) { RP.msg = {id:id, texte:v.texte}; rendreDetail(); return; }', '') }],
    ['gestion : Confirmer ne retire pas la proposition', 'gestion', { gestion: mut(SRC.gestion, "RP.liste = (RP.liste || []).filter(p => p.id !== id); RP.refus = null; RP.motif = ''; RP.occupe = false; RP.msg = o.ok ?", "RP.refus = null; RP.motif = ''; RP.occupe = false; RP.msg = o.ok ?") }],
    ['gestion : un statut inconnu compte comme succès', 'gestion', { module: mut(SRC.module, "return { ok: false, sortie: false, texte: LEXIQUE.gestion.generique };", "return { ok: true, sortie: true, texte: LEXIQUE.gestion.generique };") }],
    ['module : deja_rattache_autrement ferme la proposition', 'gestion', { module: mut(SRC.module, "['releve_annule', 'introuvable', 'deja_rattache']", "['releve_annule', 'introuvable', 'deja_rattache', 'deja_rattache_autrement']") }],
    ['gestion : la liste ignore le relevé de la tournée', 'gestion', { module: mut(SRC.module, 'ids.has(p.releve_id) && ', '') }],
    ['gestion : plus de filtre sur les codes déjà rattachés', 'gestion', { module: mut(SRC.module, ' && !rat.has(p.ean_releve)', '') }],
  ];
  for (const [nom, cible, src] of mutants) {
    await test('mutant tué : ' + nom, async () => {
      const ko = cible === 'module' ? await batterieModule(src.module) : cible === 'gestion' ? await batterieGestion(src) : await batterieReleve(src);
      assert(ko.length > 0, 'la batterie reste verte avec ce mutant');
    });
  }

  // Garde statique : les deux pages versionnent les modules ; la page de relevé garde son calcul de hauteur (80 px sur 80 px).
  await test('les deux pages chargent le module et nexus-controle-catalogue.js avec ?v=', () => {
    for (const h of [SRC.releve, SRC.gestion]) { assert(/nexus-dates-courtes-rapprochements\.js\?v=\w+/.test(h)); assert(/nexus-controle-catalogue\.js\?v=\w+/.test(h)); }
  });
  await test('hauteur : la proposition (12 + 16 + 4 + 48) égale le champ « Nom du produit » (12 + 16 + 4 + 48)', () => {
    const css = SRC.releve; assert(/\.prop\{[^}]*margin-top:12px[^}]*line-height:16px/.test(css)); assert(/\.prop \.eti\{[^}]*height:16px/.test(css)); assert(/\.prop \.btn\{[^}]*height:48px[^}]*margin-top:4px/.test(css));
    assert(/\.champ\{[^}]*margin-top:12px/.test(css) && /\.champ input[^{]*\{[^}]*min-height:48px[^}]*margin-top:4px/.test(css));
  });
  await test('aucune écriture directe dans la table : la page de relevé n\'y touche pas, la gestion la lit seulement', () => {
    assert(!/dates_courtes_rapprochements/.test(inline(SRC.releve)) && !/\.(insert|upsert|update|delete)\(/.test(SRC.module));
    assert(!/RAP\.TABLE\)\.(insert|upsert|update|delete)/.test(SRC.gestion) && /from\(RAP\.TABLE\)\.select\(/.test(SRC.gestion));
  });
  await test('aucun tiret cadratin ni espace insécable dans les textes ajoutés', () => { assert(!/[\u2014\u00a0\u202f]/.test(SRC.module)); });

  console.log(`\n${passes} réussis, ${echecs.length} échec(s)`);
  if (echecs.length) process.exit(1); else console.log('toutes les épreuves passent');
})();
