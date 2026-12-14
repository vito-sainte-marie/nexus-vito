// NEXUS — lectures partagées de l'accueil (Pulse) : une même requête de lecture n'est envoyée qu'une fois par rafale de chargement
// (décision du gérant du 14/12/2026, lot 5 « doublons restants »).
//
// Avant : le chargement de l'accueil relisait plusieurs fois les mêmes tables (visites de réception, sites, journal de fraîcheur,
// relevés, références de stock, résultats de marge...). Maintenant : le client Supabase de la page est enveloppé ; une lecture
// strictement identique à une lecture déjà faite (même table, mêmes filtres, mêmes colonnes, même tri, même limite) reçoit la même
// réponse, sans nouvelle requête. L'égalité des résultats est donc acquise par construction : c'est la réponse de la base, copiée.
//
// CONTRAT (le même que celui de `nexus-station-config-lecture.js`) :
//   - mémoire seulement, jamais de stockage persistant ; les entrées expirent après DUREE_MS (la rafale de chargement ; une page
//     qui relit plus tard relit la base) ;
//   - une lecture en erreur n'est jamais mémorisée (le prochain appelant relit, comme avant) ;
//   - toute écriture de la page sur une table (insert, update, upsert, delete) vide ce que le module sait de cette table, au départ
//     de l'écriture et à son arrivée ; un appel de fonction (rpc) qui n'est pas une lecture connue vide tout ;
//   - chaque appelant reçoit sa propre copie de la réponse (un tri ou une modification en place chez l'un ne change rien chez l'autre) ;
//   - seules les tables de la liste sont concernées, toutes les autres requêtes passent telles quelles ;
//   - requête annulable (signal) ou avec `throwOnError` : passage direct, le module ne devine rien ;
//   - ELARGIR : pour les petites tables de configuration, toute lecture d'UNE ligne par un filtre d'égalité sur la clé du site est
//     élargie aux colonnes de la liste puis ramenée à ce qu'elle demandait ; plusieurs appelants qui lisaient chacun une colonne
//     partagent donc une seule requête.
(function (global) {
  'use strict';

  const DUREE_MS = 30000;
  const TABLES = [
    'carburant_reception_visites', 'carburant_reception_visite_lignes', 'carburant_reception_mesures',
    'carburant_releves', 'carburant_stock_references', 'carburant_stock_reference_lignes',
    'journal_fraicheur_secteurs', 'sites',
  ];
  const RPC_LECTURES = ['resultats_lire_courant'];
  // Tables lues par une seule ligne : colonnes élargies (aucune colonne de paye ni de planning).
  const ELARGIR = { sites: { cle: 'site_id', colonnes: ['nom_entreprise', 'logo_url', 'timezone', 'forfait', 'brief_nexus_inclus', 'type_commerce', 'secteurs'] } };

  const COLONNE_SIMPLE = /^[a-z_][a-z0-9_]*$/;
  function colonnesDemandees(select) {
    if (select == null) return null;
    const liste = String(select).replace(/\s+/g, '').split(',');
    return liste.every(function (c) { return COLONNE_SIMPLE.test(c); }) ? liste : null;
  }

  function nomDeTable(url) {
    const m = /\/rest\/v1\/(.+)$/.exec(url.pathname);
    if (!m) return null;
    const parties = m[1].split('/');
    return parties[0] === 'rpc' ? { rpc: parties[1] } : { table: parties[0] };
  }

  function empreinteEntetes(entetes) {
    const sortie = [];
    if (entetes && typeof entetes.forEach === 'function') {
      entetes.forEach(function (valeur, nom) {
        const n = String(nom).toLowerCase();
        if (n === 'authorization' || n === 'apikey' || n.indexOf('x-client-info') === 0) return;
        sortie.push(n + '=' + valeur);
      });
    }
    return sortie.sort().join(';');
  }

  function copie(valeur) {
    return typeof structuredClone === 'function' ? structuredClone(valeur) : JSON.parse(JSON.stringify(valeur));
  }

  function installer(client, options) {
    if (!client || client.__lecturePartagee) return client && client.__lecturePartagee;
    const duree = (options && options.dureeMs) || DUREE_MS;
    const horloge = (options && options.horloge) || Date.now;
    const entrees = new Map();   // clé -> { table, promesse, valeur, t }
    const stats = { lecturesEnvoyees: 0, lecturesServies: 0, invalidations: 0 };

    function invalider(table) {
      stats.invalidations++;
      entrees.forEach(function (e, k) { if (table == null || e.table === table) entrees.delete(k); });
    }

    function projeter(reponse, colonnes) {
      if (!reponse || reponse.error || !reponse.data || !colonnes) return reponse;
      const garder = function (ligne) { const r = {}; colonnes.forEach(function (c) { r[c] = ligne[c]; }); return r; };
      return Object.assign({}, reponse, { data: Array.isArray(reponse.data) ? reponse.data.map(garder) : garder(reponse.data) });
    }

    function executer(cible, resolu, rejete) {
      const url = cible.url, methode = cible.method;
      const cle = url && nomDeTable(url);
      if (!url || !methode || !cle || cible.signal || cible.shouldThrowOnError) return cible.then(resolu, rejete);

      // Écritures : on vide au départ et à l'arrivée.
      if (methode !== 'GET' && methode !== 'HEAD') {
        const estLecture = cle.rpc && RPC_LECTURES.indexOf(cle.rpc) >= 0;
        if (!estLecture) {
          const cibleInval = cle.table || null;
          invalider(cibleInval);
          return cible.then(function (r) { invalider(cibleInval); return r; }, function (e) { invalider(cibleInval); throw e; }).then(resolu, rejete);
        }
      }
      const concerne = cle.table ? TABLES.indexOf(cle.table) >= 0 : RPC_LECTURES.indexOf(cle.rpc) >= 0;
      if (!concerne) return cible.then(resolu, rejete);

      // Élargissement des lectures d'une ligne de configuration.
      let colonnes = null;
      const regle = cle.table && ELARGIR[cle.table];
      if (regle && methode === 'GET') {
        const demandees = colonnesDemandees(url.searchParams.get('select'));
        const unique = /^eq\./.test(url.searchParams.get(regle.cle) || '');
        const accept = cible.headers && cible.headers.get ? cible.headers.get('Accept') : '';
        if (demandees && unique && (cible.isMaybeSingle || /vnd\.pgrst\.object/.test(accept || '')) && demandees.every(function (c) { return regle.colonnes.indexOf(c) >= 0; })) {
          colonnes = demandees;
          url.searchParams.set('select', regle.colonnes.join(','));
        }
      }

      let corps = '';
      try { corps = cible.body === undefined ? '' : JSON.stringify(cible.body); } catch (e) { return cible.then(resolu, rejete); }
      const empreinte = methode + ' ' + url.href + ' ' + empreinteEntetes(cible.headers) + ' ' + corps;
      const maintenant = horloge();
      let entree = entrees.get(empreinte);
      if (entree && entree.valeur !== undefined && maintenant - entree.t > duree) { entrees.delete(empreinte); entree = null; }
      if (entree) {
        stats.lecturesServies++;
      } else {
        stats.lecturesEnvoyees++;
        entree = { table: cle.table || ('rpc:' + cle.rpc), promesse: null, valeur: undefined, t: 0 };
        const mine = entree;
        const envoi = Promise.resolve(cible.then(function (r) { return r; }));
        mine.promesse = envoi.then(function (r) {
          if (!r || r.error) { if (entrees.get(empreinte) === mine) entrees.delete(empreinte); }
          else { mine.valeur = r; mine.t = horloge(); }
          return r;
        }, function (e) { if (entrees.get(empreinte) === mine) entrees.delete(empreinte); throw e; });
        entrees.set(empreinte, entree);
      }
      return entree.promesse.then(function (r) { return projeter(copie(r), colonnes); }).then(resolu, rejete);
    }

    // Chaque objet enveloppé garde son propre proxy : `r === cible` (méthode de chaînage) rend le même proxy.
    const fabrique = new WeakMap();
    function envelopperUnique(objet) {
      if (fabrique.has(objet)) return fabrique.get(objet);
      const p = new Proxy(objet, {
        get: function (cible, prop) {
          if (prop === 'then') return typeof cible.then === 'function' ? function (resolu, rejete) { return executer(cible, resolu, rejete); } : undefined;
          const v = Reflect.get(cible, prop, cible);
          if (typeof v !== 'function') return v;
          return function () {
            const r = v.apply(cible, arguments);
            if (r === cible) return p;
            return r && typeof r === 'object' && r.url ? envelopperUnique(r) : r;
          };
        },
      });
      fabrique.set(objet, p);
      return p;
    }

    const fromOriginal = client.from.bind(client);
    const rpcOriginal = typeof client.rpc === 'function' ? client.rpc.bind(client) : null;
    client.from = function (table) { return envelopperUnique(fromOriginal(table)); };
    if (rpcOriginal) client.rpc = function () { return envelopperUnique(rpcOriginal.apply(null, arguments)); };
    const api = { stats: stats, invalider: invalider, entrees: entrees };
    Object.defineProperty(client, '__lecturePartagee', { value: api, enumerable: false });
    return api;
  }

  const API = { TABLES, RPC_LECTURES, ELARGIR, DUREE_MS, installer };
  global.NexusLecturePartagee = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  // Dans une page : le client de la page (déclaré par nexus-auth.js, chargé avant ce module) est enveloppé dès le chargement.
  // Hors page (épreuves) : rien n'est installé tant qu'on ne l'appelle pas.
  try { if (typeof document !== 'undefined' && typeof nexusClient !== 'undefined' && nexusClient) installer(nexusClient); }
  catch (e) { console.error('Lectures partagées : installation impossible, lectures directes conservées.', e); }
})(typeof window !== 'undefined' ? window : globalThis);
