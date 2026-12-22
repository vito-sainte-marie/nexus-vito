// NEXUS — configuration des cuves d'une station (MULTISITE, lot C).
//
// Lit station_config.cuves_carburants et RIEN d'autre. Plus aucun repli sur des cuves supposées :
// un site sans configuration n'a ni cuve, ni capacité, ni stock en pourcentage, ni autonomie, ni
// commande. L'état est « Cuves à configurer » (aConfigurer: true) et chaque écran le dit au lieu
// d'inventer des valeurs. Une erreur de lecture n'est PAS un site à configurer : erreur: true.
//
// Une configuration est exploitable quand au moins un produit actif porte au moins une cuve.
// Un produit absent de la configuration n'existe pas pour la station : aucune carte, aucun calcul.
//
// Chargé EN PLUS de nexus-carburant-donnees.js, qui garde pour l'instant son ancien repli
// (CUVES_PAR_DEFAUT) sans plus aucun appelant : son retrait modifie un script que charge une page de
// l'inventaire, il attend donc la fin de l'inventaire (voir la PR du lot C).
(function (global) {
  'use strict';

  function configurees(config) {
    if (!config || typeof config !== 'object') return false;
    return Object.keys(config).some(function (cle) {
      const p = config[cle];
      return !!p && p.actif !== false && Array.isArray(p.cuves) && p.cuves.length > 0;
    });
  }

  // Les produits que la station vend et dont elle a au moins une cuve : seules ces clés ont des cartes et des calculs.
  function produitsActifs(config, ordre) {
    const cles = ordre || Object.keys(config || {});
    return cles.filter(function (cle) {
      const p = config && config[cle];
      return !!p && p.actif !== false && Array.isArray(p.cuves) && p.cuves.length > 0;
    });
  }

  async function charger(client, siteId) {
    const lecture = global.NexusStationConfig
      ? global.NexusStationConfig.colonne(client, siteId, 'cuves_carburants')
      : client.from('station_config').select('cuves_carburants').eq('site', siteId).maybeSingle();
    const r = await lecture;
    if (r && r.error) { console.error('Chargement cuves_carburants:', r.error); return { config: null, aConfigurer: false, erreur: true }; }
    const brut = r && r.data ? r.data.cuves_carburants : null;
    const config = brut && typeof brut === 'object' && !Array.isArray(brut) ? brut : null;
    return { config: config, aConfigurer: !configurees(config), erreur: false };
  }

  const api = { configurees: configurees, produitsActifs: produitsActifs, charger: charger };
  global.NexusCuvesConfig = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
