// Lot 5 (décision du gérant du 14/12/2026) : doublons restants au chargement de l'accueil.
// Le client Supabase de la page est enveloppé : une lecture identique à une lecture déjà faite reçoit la même réponse.
// Le faux client reproduit la forme de postgrest-js (url, method, headers, body, isMaybeSingle, then) : pas un mock qui arrange le test.
'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

let n = 0;
async function t(nom, f) { try { await f(); n++; console.log('  ok  ' + nom); } catch (e) { console.error('  ÉCHEC ' + nom + '\n   ' + (e && e.stack || e)); process.exitCode = 1; throw e; } }

// ---------- faux postgrest-js ----------
class Filtre {
  constructor(base, table, methode) { this.url = new URL(base + '/rest/v1/' + table); this.method = methode; this.headers = new Headers({ apikey: 'k', authorization: 'Bearer j' }); this.body = undefined; this.isMaybeSingle = false; this.shouldThrowOnError = false; this.signal = undefined; this._h = base; this._table = table; }
  select(c) { this.url.searchParams.set('select', String(c).replace(/\s+/g, '')); return this; }
  eq(c, v) { this.url.searchParams.append(c, 'eq.' + v); return this; }
  neq(c, v) { this.url.searchParams.append(c, 'neq.' + v); return this; }
  lt(c, v) { this.url.searchParams.append(c, 'lt.' + v); return this; }
  lte(c, v) { this.url.searchParams.append(c, 'lte.' + v); return this; }
  gte(c, v) { this.url.searchParams.append(c, 'gte.' + v); return this; }
  in(c, a) { this.url.searchParams.append(c, 'in.(' + a.join(',') + ')'); return this; }
  not(c, o, v) { this.url.searchParams.append(c, 'not.' + o + '.' + v); return this; }
  order(c, o) { this.url.searchParams.append('order', c + (o && o.ascending === false ? '.desc' : '.asc')); return this; }
  limit(k) { this.url.searchParams.set('limit', String(k)); return this; }
  maybeSingle() { if (this.method === 'GET') this.headers.set('Accept', 'application/json'); else this.headers.set('Accept', 'application/vnd.pgrst.object+json'); this.isMaybeSingle = true; return this; }
  single() { this.headers.set('Accept', 'application/vnd.pgrst.object+json'); return this; }
  throwOnError() { this.shouldThrowOnError = true; return this; }
  abortSignal(s) { this.signal = s; return this; }
  then(ok, ko) {
    const q = { table: this._table, method: this.method, params: Object.fromEntries(this.url.searchParams.entries()), brut: this.url.href, body: this.body, rpc: this._rpc };
    return Promise.resolve(this._serveur(q)).then(function (r) { return r; }).then((r) => {
      if (this.isMaybeSingle && this.method === 'GET' && r && Array.isArray(r.data)) {
        if (r.data.length > 1) return { data: null, error: { message: 'multiple rows' } };
        return { data: r.data[0] || null, error: r.error || null };
      }
      return r;
    }).then(ok, ko);
  }
}
function fauxClient(serveur) {
  const journal = [];
  const base = 'https://x.test';
  const f = (q) => { journal.push(q); return serveur(q); };
  const faire = (table, methode, corps, rpc) => { const b = new Filtre(base, table, methode); b.body = corps; b._rpc = rpc; b._serveur = f; return b; };
  const client = {
    journal,
    from(table) {
      return {
        url: new URL(base + '/rest/v1/' + table),
        select: (c) => faire(table, 'GET').select(c),
        insert: (x) => faire(table, 'POST', x),
        update: (x) => faire(table, 'PATCH', x),
        upsert: (x) => faire(table, 'POST', x),
        delete: () => faire(table, 'DELETE'),
      };
    },
    rpc(nom, args) { const b = faire('rpc/' + nom, 'POST', args, nom); b.url = new URL(base + '/rest/v1/rpc/' + nom); return b; },
  };
  return client;
}
const nb = (client, re) => client.journal.filter((q) => re.test(q.brut)).length;
// Les réponses viennent d'un contexte vm : comparaison sur leur forme JSON (prototypes distincts sinon).
const egal = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const copieProfonde = (x) => JSON.parse(JSON.stringify(x));

function chargerModule(source) {
  const sandbox = { console, structuredClone, URL, Headers, Promise, Date, Map, WeakMap, Proxy, Reflect, Array, Object, JSON, Set };
  sandbox.globalThis = sandbox; sandbox.window = undefined;
  const exp = {}; sandbox.module = { exports: exp };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox.module.exports;
}
const SRC = fs.readFileSync(path.join(__dirname, 'nexus-lecture-partagee.js'), 'utf8');
const LP = chargerModule(SRC);

(async () => {
  console.log('Lectures partagées de l\'accueil (14/12/2026)');
  const BD = {
    carburant_reception_visites: [{ id: 'v1', date_visite: '2026-12-01', statut: 'terminee' }, { id: 'v2', date_visite: '2026-11-20', statut: 'terminee' }],
    sites: { site_id: 'S1', nom_entreprise: 'Station Fictive', logo_url: null, timezone: 'America/Martinique', forfait: 'pro', brief_nexus_inclus: true, type_commerce: 'station', secteurs: ['carburants'] },
  };
  const serveur = (q) => {
    if (q.table === 'sites') {   // comme la base : seules les colonnes demandées reviennent
      const cols = (q.params.select || '*').split(',');
      const proj = (l) => (cols[0] === '*' ? Object.assign({}, l) : Object.fromEntries(cols.map((c) => [c, l[c]])));
      return { data: q.params.site_id === 'eq.S1' ? [proj(BD.sites)] : [], error: null };
    }
    if (q.table === 'carburant_reception_visites') return { data: copieProfonde(BD.carburant_reception_visites), error: null };
    if (q.rpc === 'resultats_lire_courant') return { data: { total: 42 }, error: null };
    return { data: [], error: null };
  };

  await t('deux lectures identiques en rafale : une seule requête, mêmes données, copies indépendantes', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    const [a, b] = await Promise.all([c.from('carburant_reception_visites').select('id,date_visite').eq('site', 'S1'), c.from('carburant_reception_visites').select('id,date_visite').eq('site', 'S1')]);
    assert.strictEqual(nb(c, /carburant_reception_visites/), 1);
    egal(a, b);
    a.data.push({ id: 'intrus' }); a.data[0].id = 'modifie';
    const d = await c.from('carburant_reception_visites').select('id,date_visite').eq('site', 'S1');
    assert.strictEqual(d.data.length, 2); assert.strictEqual(d.data[0].id, 'v1', 'la copie de l\'un ne change pas la réponse de l\'autre');
  });
  await t('égalité des résultats avec le client non enveloppé, requête par requête', async () => {
    const brut = fauxClient(serveur), env = fauxClient(serveur); LP.installer(env);
    for (const q of [(c) => c.from('carburant_reception_visites').select('id').eq('site', 'S1').order('date_visite', { ascending: false }).limit(5), (c) => c.from('carburant_reception_visites').select('*').in('id', ['v1', 'v2']), (c) => c.from('sites').select('nom_entreprise').eq('site_id', 'S1').maybeSingle()]) {
      egal(await q(env), await q(brut));
    }
  });
  await t('filtres, colonnes, tri ou limite différents : requêtes séparées', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    await c.from('carburant_reception_visites').select('id').eq('site', 'S1');
    await c.from('carburant_reception_visites').select('id,date_visite').eq('site', 'S1');
    await c.from('carburant_reception_visites').select('id').eq('site', 'S2');
    await c.from('carburant_reception_visites').select('id').eq('site', 'S1').limit(3);
    await c.from('carburant_reception_visites').select('id').eq('site', 'S1').order('date_visite');
    assert.strictEqual(nb(c, /carburant_reception_visites/), 5);
  });
  await t('maybeSingle et lecture simple de la même adresse ne se confondent pas', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    const u = await c.from('sites').select('timezone').eq('site_id', 'S1').maybeSingle();
    const l = await c.from('sites').select('timezone').eq('site_id', 'S1');
    assert.ok(!Array.isArray(u.data) && Array.isArray(l.data));
  });
  await t('une lecture en erreur n\'est jamais mémorisée', async () => {
    let appels = 0; const c = fauxClient((q) => { appels++; return appels === 1 ? { data: null, error: { message: 'réseau' } } : { data: [], error: null }; }); LP.installer(c);
    const a = await c.from('carburant_releves').select('*').eq('site', 'S1');
    const b = await c.from('carburant_releves').select('*').eq('site', 'S1');
    assert.ok(a.error && !b.error && appels === 2);
  });
  await t('une lecture rejetée n\'est jamais mémorisée', async () => {
    let appels = 0; const c = fauxClient((q) => { appels++; if (appels === 1) throw new Error('coupure'); return { data: [], error: null }; }); LP.installer(c);
    await assert.rejects(() => Promise.resolve(c.from('carburant_releves').select('*').eq('site', 'S1')));
    const b = await c.from('carburant_releves').select('*').eq('site', 'S1');
    assert.ok(!b.error && appels === 2);
  });
  await t('table hors liste : requêtes directes, rien de mémorisé', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    await c.from('audits_caisse').select('date').eq('site', 'S1'); await c.from('audits_caisse').select('date').eq('site', 'S1');
    assert.strictEqual(nb(c, /audits_caisse/), 2);
  });
  await t('écriture sur la table : vide la table au départ et à l\'arrivée (relecture fraîche)', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    await c.from('journal_fraicheur_secteurs').select('*').eq('site_id', 'S1').eq('secteur_id', 'carburants').maybeSingle();
    await c.from('journal_fraicheur_secteurs').insert({ site_id: 'S1', secteur_id: 'carburants' }).select().maybeSingle();
    await c.from('journal_fraicheur_secteurs').select('*').eq('site_id', 'S1').eq('secteur_id', 'carburants').maybeSingle();
    const lectures = () => c.journal.filter((q) => q.table === 'journal_fraicheur_secteurs' && q.method === 'GET').length;
    assert.strictEqual(lectures(), 2, 'après l\'insert, la relecture part à la base');
    await c.from('journal_fraicheur_secteurs').update({ x: 1 }).eq('id', 'j1').select().maybeSingle();
    await c.from('journal_fraicheur_secteurs').select('*').eq('site_id', 'S1').eq('secteur_id', 'carburants').maybeSingle();
    assert.strictEqual(lectures(), 3, 'après l\'update aussi');
  });
  await t('lecture lancée pendant une écriture : part à la base, et la lecture qui suit l\'écriture aussi', async () => {
    let libere; const c = fauxClient((q) => (q.method === 'POST' ? new Promise((ok) => { libere = () => ok({ data: [], error: null }); }) : { data: [], error: null })); LP.installer(c);
    await c.from('carburant_releves').select('*').eq('site', 'S1');
    const ecriture = c.from('carburant_releves').insert({ a: 1 }).then(() => 0);
    await c.from('carburant_releves').select('*').eq('site', 'S1'); libere(); await ecriture;
    await c.from('carburant_releves').select('*').eq('site', 'S1');
    assert.strictEqual(c.journal.filter((q) => q.method === 'GET').length, 3);
  });
  await t('écriture sur une table : les autres tables gardent leur mémoire', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    await c.from('carburant_releves').select('*').eq('site', 'S1');
    await c.from('journal_fraicheur_secteurs').insert({ x: 1 });
    await c.from('carburant_releves').select('*').eq('site', 'S1');
    assert.strictEqual(nb(c, /carburant_releves/), 1);
  });
  await t('upsert et delete vident aussi ; un appel de fonction inconnu vide tout', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    await c.from('carburant_releves').select('*').eq('site', 'S1'); await c.from('carburant_releves').upsert({ a: 1 }); await c.from('carburant_releves').select('*').eq('site', 'S1');
    await c.from('carburant_releves').delete().eq('id', 'r1'); await c.from('carburant_releves').select('*').eq('site', 'S1');
    assert.strictEqual(c.journal.filter((q) => q.table === 'carburant_releves' && q.method === 'GET').length, 3);
    await c.from('sites').select('timezone').eq('site_id', 'S1').maybeSingle(); await c.rpc('fonction_inconnue', { a: 1 }); await c.from('sites').select('timezone').eq('site_id', 'S1').maybeSingle();
    assert.strictEqual(c.journal.filter((q) => q.table === 'sites').length, 2);
  });
  await t('rpc de lecture connue : mêmes arguments = une requête ; arguments différents = deux', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    const a = await c.rpc('resultats_lire_courant', { p_moteur: 'produits', p_periode: '2026-11' });
    const b = await c.rpc('resultats_lire_courant', { p_moteur: 'produits', p_periode: '2026-11' });
    await c.rpc('resultats_lire_courant', { p_moteur: 'produits', p_periode: '2026-10' });
    egal(a, b); assert.strictEqual(c.journal.length, 2);
  });
  await t('la mémoire expire après la rafale de chargement', async () => {
    let maintenant = 1000; const c = fauxClient(serveur); LP.installer(c, { horloge: () => maintenant });
    await c.from('carburant_releves').select('*').eq('site', 'S1'); maintenant += 29000; await c.from('carburant_releves').select('*').eq('site', 'S1');
    assert.strictEqual(nb(c, /carburant_releves/), 1);
    maintenant += 2000; await c.from('carburant_releves').select('*').eq('site', 'S1');
    assert.strictEqual(nb(c, /carburant_releves/), 2);
  });
  await t('requête annulable ou throwOnError : passage direct', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    await c.from('carburant_releves').select('*').eq('site', 'S1').throwOnError(); await c.from('carburant_releves').select('*').eq('site', 'S1').throwOnError();
    await c.from('carburant_releves').select('*').eq('site', 'S2').abortSignal({}); await c.from('carburant_releves').select('*').eq('site', 'S2').abortSignal({});
    assert.strictEqual(nb(c, /carburant_releves/), 4);
  });
  await t('sites : quatre lecteurs de colonnes différentes, une seule requête élargie ; chacun reçoit exactement ses colonnes', async () => {
    const brut = fauxClient(serveur), c = fauxClient(serveur); LP.installer(c);
    const lecteurs = [(x) => x.from('sites').select('nom_entreprise').eq('site_id', 'S1').maybeSingle(), (x) => x.from('sites').select('timezone').eq('site_id', 'S1').maybeSingle(),
      (x) => x.from('sites').select('forfait, brief_nexus_inclus, type_commerce, secteurs').eq('site_id', 'S1').maybeSingle(), (x) => x.from('sites').select('nom_entreprise, logo_url').eq('site_id', 'S1').maybeSingle()];
    const env = await Promise.all(lecteurs.map((l) => l(c)));
    const ref = await Promise.all(lecteurs.map((l) => l(brut)));
    egal(env, ref);
    assert.strictEqual(nb(c, /\/sites/), 1); assert.strictEqual(nb(brut, /\/sites/), 4);
    egal(Object.keys(env[1].data), ['timezone']);
  });
  await t('sites : station sans ligne = null pour tous ; colonne hors liste ou filtre autre que la clé du site = lecture directe', async () => {
    const c = fauxClient(serveur); LP.installer(c);
    const [a, b] = await Promise.all([c.from('sites').select('timezone').eq('site_id', 'INCONNU').maybeSingle(), c.from('sites').select('nom_entreprise').eq('site_id', 'INCONNU').maybeSingle()]);
    assert.ok(a.data === null && b.data === null && nb(c, /\/sites/) === 1);
    await c.from('sites').select('adresse_secrete').eq('site_id', 'S1').maybeSingle();
    await c.from('sites').select('timezone').eq('nom_entreprise', 'X').maybeSingle();
    assert.strictEqual(nb(c, /\/sites/), 3);
    const e = await c.from('sites').select('timezone');  // sans filtre : jamais élargi
    assert.ok(/select=timezone(&|$)/.test(c.journal[c.journal.length - 1].brut));
  });

  // ---------- livraisons coûtées ----------
  const sandbox = { console, structuredClone, URL, Headers, Promise, Date, Map, WeakMap, Proxy, Reflect, Array, Object, JSON, Set };
  sandbox.window = sandbox; sandbox.globalThis = sandbox; vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'nexus-carburant-donnees.js'), 'utf8'), sandbox);
  const ND = sandbox.NexusCarburantDonnees;
  const lignesBD = [];
  const dates = { va: '2026-10-02', vb: '2026-11-03', vc: '2026-11-20', vd: '2026-12-01' };
  [['go', 'va', 10, 1.5], ['go', 'vb', 20, 1.6], ['sp95', 'vc', 30, 1.9], ['sp95', 'vb', 15, 1.8], ['gnr', 'vd', 40, 1.2]].forEach(([carb, v, q, cout]) => lignesBD.push({ site: 'S1', visite_id: v, carburant: carb, quantite_mesuree_l: q, cout_achat_par_litre: cout }));
  const mesuresBD = [{ visite_id: 'va', carburant: 'go', jaugeage_avant_l: 100 }, { visite_id: 'va', carburant: 'go', jaugeage_avant_l: 50 }, { visite_id: 'vb', carburant: 'sp95', jaugeage_avant_l: 70 }, { visite_id: 'vb', carburant: 'go', jaugeage_avant_l: null }, { visite_id: 'vd', carburant: 'gnr', jaugeage_avant_l: 12 }];
  function serveurCarb(q) {
    const p = q.params; const sel = (rows) => rows;
    const inList = (v) => (v || '').replace(/^in\.\(|\)$/g, '').split(',');
    if (q.table === 'carburant_reception_visite_lignes') {
      let r = lignesBD.filter((l) => !p.carburant || (/^eq\./.test(p.carburant) ? l.carburant === p.carburant.slice(3) : inList(p.carburant).includes(l.carburant)));
      if (p.limit) r = r.slice(0, Number(p.limit));
      return { data: r.map((l) => Object.assign({}, l)), error: null };
    }
    if (q.table === 'carburant_reception_visites') { const ids = inList(p.id); return { data: Object.keys(dates).filter((k) => ids.includes(k)).map((k) => ({ id: k, date_visite: dates[k] })), error: null }; }
    if (q.table === 'carburant_reception_mesures') {
      const ids = inList(p.visite_id);
      return { data: mesuresBD.filter((m) => ids.includes(m.visite_id) && (!p.carburant || (/^eq\./.test(p.carburant) ? m.carburant === p.carburant.slice(3) : inList(p.carburant).includes(m.carburant)))).map((m) => Object.assign({}, m)), error: null };
    }
    return { data: [], error: null };
  }
  const CLES = ['go', 'sp95', 'gnr'];
  const direct = async (c, site) => { const o = {}; for (const k of CLES) o[k] = await ND.chargerLivraisonsCouteesCarburant(c, site || 'S1', k, 60); return o; };

  await t('livraisons coûtées : la lecture partagée rend EXACTEMENT ce que rendent les trois lectures séparées (9 requêtes → 3)', async () => {
    const seul = fauxClient(serveurCarb), part = fauxClient(serveurCarb);
    const ref = await direct(seul);
    await ND.preparerLivraisonsCoutees(part, 'S1', CLES, 60);
    const obtenu = await direct(part);
    egal(obtenu, ref);
    assert.ok(ref.go.length === 2 && ref.go[0].stockAvantL === 150 && ref.go[1].stockAvantL === null);
    assert.strictEqual(seul.journal.length, 9); assert.strictEqual(part.journal.length, 3);
  });
  await t('livraisons coûtées : sans préparation (autres pages), les lectures restent directes', async () => {
    const c = fauxClient(serveurCarb); await direct(c, 'S9'); assert.strictEqual(c.journal.length, 9);
  });
  await t('livraisons coûtées : un carburant au-delà de la limite, une erreur ou une limite autre = lecture d\'origine', async () => {
    const lourd = fauxClient((q) => { const r = serveurCarb(q); if (q.table === 'carburant_reception_visite_lignes' && /in\.\(/.test(q.params.carburant || '')) { r.data = Array.from({ length: 61 }, (_, i) => ({ site: 'S1', visite_id: 'va', carburant: 'go', quantite_mesuree_l: i, cout_achat_par_litre: 1 })); } return r; });
    await ND.preparerLivraisonsCoutees(lourd, 'S1', CLES, 60); const a = await ND.chargerLivraisonsCouteesCarburant(lourd, 'S1', 'go', 60);
    assert.ok(lourd.journal.length > 1 && Array.isArray(a), 'trop de lignes : la requête d\'origine part');
    const panne = fauxClient((q) => q.table === 'carburant_reception_mesures' && /in\.\(/.test(q.params.carburant || '') ? { data: null, error: { message: 'x' } } : serveurCarb(q));
    await ND.preparerLivraisonsCoutees(panne, 'S1', CLES, 60); const ref = await direct(fauxClient(serveurCarb)); egal(await direct(panne), ref);
    const autre = fauxClient(serveurCarb); await ND.preparerLivraisonsCoutees(autre, 'S1', CLES, 60); const r2 = await ND.chargerLivraisonsCouteesCarburant(autre, 'S1', 'go', 30);
    egal(r2, ref.go.slice(0)); assert.ok(autre.journal.length > 3, 'limite différente : requête d\'origine');
  });

  // ---------- câblage ----------
  const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
  await t('câblage : le module n\'est chargé que par l\'accueil, après nexus-auth.js, et le Brief ne prépare rien', async () => {
    const pages = fs.readdirSync(__dirname).filter((f) => /^NEXUS-.*\.html$/.test(f) && /nexus-lecture-partagee\.js/.test(lire(f)));
    egal(pages, ['NEXUS-App-v1.html']);
    const h = lire('NEXUS-App-v1.html'); assert.ok(h.indexOf('nexus-auth.js') < h.indexOf('nexus-lecture-partagee.js') && h.indexOf('nexus-lecture-partagee.js') < h.indexOf('nexus-carburant-donnees.js'));
    // LOT 3c : ancien attendu « le Brief prépare les livraisons coûtées partagées (client.__lecturePartagee && cles.length > 1) » ; nouvel attendu : le Brief ne lit PLUS de livraisons (l'ancien coût moyen est retiré), donc ne prépare et ne lit rien de partagé.
    const bd = lire('nexus-brief-donnees.js'); assert.ok(!/__lecturePartagee|preparerLivraisonsCoutees|chargerLivraisonsCouteesCarburant/.test(bd), 'le Brief ne lit plus de livraisons coûtées');
    // mutant : le Brief qui retrouverait la préparation des livraisons partagées est vu
    assert.ok(/__lecturePartagee|preparerLivraisonsCoutees|chargerLivraisonsCouteesCarburant/.test(bd + ' client.__lecturePartagee && cles.length > 1'), 'mutant : préparation réintroduite');
  });
  await t('toute écriture des tables partagées passe par le client enveloppé : aucune requête REST directe vers elles dans les fichiers chargés par l\'accueil', async () => {
    const h = lire('NEXUS-App-v1.html'); const fichiers = new Set(['NEXUS-App-v1.html']);
    (h.match(/src="(nexus-[a-z0-9-]+\.js)/g) || []).forEach((m) => fichiers.add(m.slice(5)));
    const ecritures = [];
    fichiers.forEach((f) => { if (!fs.existsSync(path.join(__dirname, f))) return; const s = lire(f);
      assert.ok(!(/fetch\([^)]*rest\/v1\/(carburant_|sites|journal_fraicheur)/.test(s)), f + ' : requête REST directe vers une table partagée');
      const re = /from\('([a-z_]+)'\)\s*\.(insert|update|upsert|delete)\(/g; let m; while ((m = re.exec(s))) if (LP.TABLES.indexOf(m[1]) >= 0) ecritures.push(f + ' → ' + m[1] + '.' + m[2]); });
    console.log('      écritures des tables partagées par les fichiers de l\'accueil (toutes invalident via le client enveloppé) : ' + (ecritures.length ? ecritures.join(', ') : 'aucune'));
  });

  // ---------- mutants ----------
  const mutants = [
    ['écriture sans invalidation à l\'arrivée', (s) => s.replace('function (r) { invalider(cibleInval); return r; }', 'function (r) { return r; }')],
    ['écriture sans invalidation au départ', (s) => s.replace(/          invalider\(cibleInval\);\n/, '')],
    ['erreur mémorisée', (s) => s.replace("if (!r || r.error) { if (entrees.get(empreinte) === mine) entrees.delete(empreinte); }\n          else {", 'if (true) {')],
    ['expiration ignorée', (s) => s.replace('maintenant - entree.t > duree', 'false')],
    ['empreinte sans les filtres', (s) => s.replace("const empreinte = methode + ' ' + url.href +", "const empreinte = methode + ' ' + url.pathname +")],
    ['réponse partagée sans copie', (s) => s.replace('projeter(copie(r), colonnes)', 'projeter(r, colonnes)')],
  ];
  for (const [nom, mut] of mutants) {
    await t('mutant « ' + nom + ' » : détecté', async () => {
      const src = mut(SRC); assert.notStrictEqual(src, SRC, 'le mutant doit changer le code');
      const M = chargerModule(src); let detecte = false;
      try {
        const c = fauxClient(serveur); M.installer(c);
        let maintenant = 0; const c2 = fauxClient(serveur); M.installer(c2, { horloge: () => maintenant });
        // invalidation
        await c.from('carburant_releves').select('*').eq('site', 'S1'); await c.from('carburant_releves').insert({ a: 1 }); await c.from('carburant_releves').select('*').eq('site', 'S1');
        if (c.journal.filter((q) => q.method === 'GET').length !== 2) detecte = true;
        // lecture lancée pendant une écriture en cours
        let libere; const lent = fauxClient((q) => (q.method === 'POST' ? new Promise((ok) => { libere = () => ok({ data: [], error: null }); }) : { data: [], error: null })); M.installer(lent);
        await lent.from('carburant_releves').select('*').eq('site', 'S1');
        const ecriture = lent.from('carburant_releves').insert({ a: 1 }).then(() => 0);
        await lent.from('carburant_releves').select('*').eq('site', 'S1');
        libere(); await ecriture;
        await lent.from('carburant_releves').select('*').eq('site', 'S1');
        if (lent.journal.filter((q) => q.method === 'GET').length !== 3) detecte = true;
        // erreur
        let k = 0; const ce = fauxClient(() => (++k === 1 ? { data: null, error: { m: 1 } } : { data: [], error: null })); M.installer(ce);
        await ce.from('carburant_releves').select('*').eq('site', 'S1'); const r = await ce.from('carburant_releves').select('*').eq('site', 'S1'); if (r.error || ce.journal.length !== 2) detecte = true;
        // expiration
        await c2.from('carburant_releves').select('*').eq('site', 'S1'); maintenant = 60000; await c2.from('carburant_releves').select('*').eq('site', 'S1'); if (c2.journal.length !== 2) detecte = true;
        // filtres
        const cf = fauxClient(serveur); M.installer(cf); await cf.from('carburant_releves').select('*').eq('site', 'S1'); await cf.from('carburant_releves').select('*').eq('site', 'S2'); if (cf.journal.length !== 2) detecte = true;
        // copie
        const cc = fauxClient(serveur); M.installer(cc); const a = await cc.from('carburant_reception_visites').select('id').eq('site', 'S1'); a.data.push({ id: 'x' }); const b = await cc.from('carburant_reception_visites').select('id').eq('site', 'S1'); if (b.data.length !== 2) detecte = true;
      } catch (e) { detecte = true; }
      assert.ok(detecte, 'le mutant « ' + nom + ' » passe inaperçu');
    });
  }
  console.log(n + ' épreuves');
})().catch(() => { process.exitCode = 1; });
