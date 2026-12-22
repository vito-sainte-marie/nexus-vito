// NEXUS — une seule lecture de `station_config` par page et par station (décision du gérant du 13/12/2026, lot 4).
//
// Avant : l'accueil lisait la MÊME ligne `station_config` six à huit fois, une colonne à la fois (pointage, réception
// carburant, pilotes d'inventaire, horaires, jaugeage...). Maintenant : une requête, mémorisée pour la durée de la page
// (mémoire seulement, jamais de stockage persistant), dont chaque appelant extrait sa colonne.
//
// CONTRAT : colonne(client, site, nom) rend { data, error } comme `.select(nom).eq('site', site).maybeSingle()` :
//   - data = { [nom]: valeur } (ou null si la station n'a pas de ligne), error = null ;
//   - lecture échouée : { data: null, error } et RIEN n'est mémorisé (le prochain appelant relit, comme avant) ;
//   - colonne hors de la liste partagée : lecture directe, comme avant (le module ne devine rien).
// Les appelants gardent leurs valeurs par défaut en cas d'erreur : ce module ne décide de rien.
(function (global) {
  'use strict';

  // Colonnes lues par l'accueil (relevé Guardian du 13/12 : pointage, prix, cuves, horaires et fuseau y sont lus au chargement).
  // Petits JSON de configuration ; aucune colonne de paye ni de planning.
  const COLONNES = ['manager_pointage_requis', 'pointage_actif', 'reception_carburant_role', 'parametres_inventaire', 'horaires', 'jaugeage_carburant_actif', 'fuseau_horaire', 'prix_carburants', 'cuves_carburants', 'enseigne'];  // MULTISITE lot E : l'enseigne de la station (bannière) rejoint la lecture partagée de l'accueil : zéro requête de plus.
  const memo = {};   // site -> promesse de { data, error }

  function lireLigne(client, site) {
    if (!memo[site]) {
      const p = Promise.resolve(client.from('station_config').select(COLONNES.join(',')).eq('site', site).maybeSingle())
        .then(function (r) { if (r && r.error) delete memo[site]; return { data: r ? r.data : null, error: r ? r.error : new Error('lecture vide') }; },
              function (e) { delete memo[site]; return { data: null, error: e }; });
      memo[site] = p;
    }
    return memo[site];
  }

  async function colonne(client, site, nom) {
    if (COLONNES.indexOf(nom) < 0) return client.from('station_config').select(nom).eq('site', site).maybeSingle();
    const r = await lireLigne(client, site);
    if (r.error) return { data: null, error: r.error };
    return { data: r.data ? { [nom]: r.data[nom] } : r.data, error: null };
  }

  // Plusieurs colonnes : { data: { col: valeur, ... } | null, error }, depuis la MÊME lecture partagée.
  async function colonnes(client, site, noms) {
    if (!noms.every(function (n) { return COLONNES.indexOf(n) >= 0; })) return client.from('station_config').select(noms.join(',')).eq('site', site).maybeSingle();
    const r = await lireLigne(client, site);
    if (r.error) return { data: null, error: r.error };
    if (!r.data) return { data: r.data, error: null };
    const ligne = {}; noms.forEach(function (n) { ligne[n] = r.data[n]; });
    return { data: ligne, error: null };
  }

  // Après une écriture de la page sur station_config : la prochaine lecture repart de la base.
  function invalider(site) { if (site == null) { Object.keys(memo).forEach(function (k) { delete memo[k]; }); } else delete memo[site]; }

  const API = { COLONNES, colonne, colonnes, invalider };
  global.NexusStationConfig = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
