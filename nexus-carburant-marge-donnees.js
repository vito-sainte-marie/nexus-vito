'use strict';
// MARGE-STOCK-CARBURANT (lot 2, code) : LECTURES de la rubrique « Marge et stock carburant ». LECTURE SEULE : aucune écriture, aucun rpc.
//
// Tables lues : audits_caisse (litrages par quart, vente piste), carburant_reception_visites, carburant_reception_visite_lignes,
// carburant_reception_mesures (jaugeage avant livraison), carburant_tarifs_achat (tarifs et prix de vente datés), station_config (horaires).
// La limite de 60 livraisons de chargerLivraisonsCouteesCarburant est REMPLACÉE ici par une lecture par DATE : toutes les livraisons
// jusqu'à la fin de la période (le coût moyen en cuve dépend de toutes les livraisons antérieures), pages de 1 000 lignes, jamais tronquée en silence.
// Les quarts sont lus sur la plage [début de la référence ; fin de la période] seulement.
(function (global) {
  const PAGE = 1000, MAX_PAGES = 40, LOT_IDS = 100;
  const STATUTS_VISITE_EXCLUS = ['en_cours', 'annulee_doublon'];   // même liste que nexus-carburant-donnees.js (l. 236, 1623), nexus-reception-donnees.js (l. 243, 264) et nexus-carburants-p0-fixes.js (l. 154)

  // Lecture paginée : rend { data, erreur, tronque }. Une lecture qui atteint MAX_PAGES est déclarée tronquée (jamais complétée).
  async function lirePages(construire) {
    const out = [];
    for (let p = 0; p < MAX_PAGES; p++) {
      const { data, error } = await construire().range(p * PAGE, p * PAGE + PAGE - 1);
      if (error) return { data: out, erreur: error, tronque: false };
      const l = data || [];
      out.push.apply(out, l);
      if (l.length < PAGE) return { data: out, erreur: null, tronque: false };
    }
    return { data: out, erreur: null, tronque: true };
  }

  async function lireParLots(ids, lire) {
    const out = [];
    for (let i = 0; i < ids.length; i += LOT_IDS) {
      const { data, error } = await lire(ids.slice(i, i + LOT_IDS));
      if (error) return { data: out, erreur: error };
      out.push.apply(out, data || []);
    }
    return { data: out, erreur: null };
  }

  async function chargerQuartsPlage(client, siteId, debut, fin) {
    return lirePages(() => client.from('audits_caisse')
      .select('date,quart,litrage_gazole,litrage_sp95,litrage_gnr,vente_piste')
      .eq('site', siteId).gte('date', debut).lte('date', fin)
      .order('date', { ascending: true }).order('quart', { ascending: true }));
  }

  async function chargerTarifs(client, siteId) {
    const r = await lirePages(() => client.from('carburant_tarifs_achat')
      .select('id,carburant,date_effet,source_type,prix_achat_par_litre,prix_vente_par_litre')
      .eq('site', siteId).order('date_effet', { ascending: true }).order('id', { ascending: true }));
    const parCle = { go: [], sp95: [], gnr: [] };
    (r.data || []).forEach(t => { if (parCle[t.carburant]) parCle[t.carburant].push(t); });
    return { tarifs: parCle, erreur: r.erreur, tronque: r.tronque };
  }

  // Toutes les livraisons de la station jusqu'à `fin` (date de visite), par carburant, avec l'état de leur ligne de coût.
  async function chargerLivraisonsJusquA(client, siteId, fin) {
    // MARGE-STATUT-RECEPTIONS : mêmes statuts exclus que tous les autres lecteurs de réceptions (une visite en cours ou annulée en doublon n'est PAS une livraison).
    const v = await lirePages(() => STATUTS_VISITE_EXCLUS.reduce((q, st) => q.neq('statut', st), client.from('carburant_reception_visites')
      .select('id,date_visite,heure_debut,heure_fin').eq('site', siteId).lte('date_visite', fin))
      .order('date_visite', { ascending: true }).order('id', { ascending: true }));
    if (v.erreur) return { livraisons: { go: [], sp95: [], gnr: [] }, erreur: v.erreur, tronque: false };
    const dateParVisite = {};
    v.data.forEach(x => { dateParVisite[x.id] = x.date_visite; });
    const ids = Object.keys(dateParVisite);
    const [l, m] = await Promise.all([
      lireParLots(ids, (lot) => client.from('carburant_reception_visite_lignes')
        .select('visite_id,carburant,quantite_mesuree_l,cout_achat_par_litre,prix_achat_override,prix_achat_source_id').in('visite_id', lot)),
      lireParLots(ids, (lot) => client.from('carburant_reception_mesures').select('visite_id,carburant,jaugeage_avant_l').in('visite_id', lot)),
    ]);
    if (l.erreur || m.erreur) return { livraisons: { go: [], sp95: [], gnr: [] }, erreur: l.erreur || m.erreur, tronque: false };
    const avant = {};
    m.data.forEach(x => { if (x.jaugeage_avant_l == null) return; const k = x.visite_id + '|' + x.carburant; avant[k] = (avant[k] || 0) + Number(x.jaugeage_avant_l); });
    const parCle = { go: [], sp95: [], gnr: [] };
    l.data.forEach(x => {
      if (!parCle[x.carburant] || !dateParVisite[x.visite_id]) return;
      parCle[x.carburant].push({
        date: dateParVisite[x.visite_id],
        stockAvantL: avant[x.visite_id + '|' + x.carburant] != null ? avant[x.visite_id + '|' + x.carburant] : null,
        quantiteL: x.quantite_mesuree_l == null ? null : Number(x.quantite_mesuree_l),
        cout: x.cout_achat_par_litre == null ? null : Number(x.cout_achat_par_litre),
        override: !!x.prix_achat_override,
        sourceId: x.prix_achat_source_id || null,
      });
    });
    return { livraisons: parCle, erreur: null, tronque: v.tronque };
  }

  // LOT D : valeur initiale du stock d'avant NEXUS, lue du POINT ZÉRO (carburant_stock_reference_lignes, colonnes cout_initial_*). Une ligne par carburant au plus : la plus récente par date de
  // point zéro. Si la lecture échoue (colonnes pas encore posées par la migration, ou erreur), le résultat est VIDE et `indisponible` le dit : la marge garde alors le comportement d'avant
  // (jamais un coût inventé), et la page n'est pas cassée par un ordre de déploiement migration/code.
  async function chargerStocksInitiaux(client, siteId) {
    const l = await lirePages(() => client.from('carburant_stock_reference_lignes')
      .select('id,reference_id,carburant,stock_reel,cout_initial_par_litre,cout_initial_litres_confirmes,cout_initial_date,cout_initial_reference_piece')
      .eq('site', siteId).not('cout_initial_par_litre', 'is', null).order('id', { ascending: true }));
    if (l.erreur || l.tronque) return { stocksInitiaux: {}, indisponible: true, erreur: l.erreur || null };
    const refs = await lireParLots(Array.from(new Set(l.data.map(x => x.reference_id))), (lot) => client.from('carburant_stock_references').select('id,date').in('id', lot));
    if (refs.erreur) return { stocksInitiaux: {}, indisponible: true, erreur: refs.erreur };
    const dateParRef = {}; refs.data.forEach(x => { dateParRef[x.id] = x.date; });
    const out = {};
    l.data.forEach(x => {
      const dateRef = dateParRef[x.reference_id];
      if (!dateRef || x.cout_initial_litres_confirmes == null) return;
      if (out[x.carburant] && out[x.carburant].dateRef >= dateRef) return;
      out[x.carburant] = { cout: Number(x.cout_initial_par_litre), litresStock: Number(x.stock_reel), litresConfirmes: Number(x.cout_initial_litres_confirmes), dateRef, dateAchat: x.cout_initial_date || null, referencePiece: x.cout_initial_reference_piece || null };
    });
    return { stocksInitiaux: out, indisponible: false, erreur: null };
  }

  async function chargerQuartsAttendus(client, siteId) {
    const { data, error } = await client.from('station_config').select('horaires').eq('site', siteId).maybeSingle();
    const Q = global.NexusCarburantsQualification;
    return { quartsAttendus: Q.quartsAttendusDepuisHoraires(error || !data ? null : data.horaires), erreur: error || null };
  }

  // Une seule fonction publique : charge tout ce que `analyserMarge` demande. Une erreur ou une lecture tronquée est RENDUE, jamais masquée.
  async function chargerDonneesMarge(client, siteId, fenetre) {
    // Les quarts sont lus depuis la date du point zéro la plus ancienne quand une valeur initiale existe : la part estimée du stock est consommée par les litres vendus depuis cette date.
    const initiaux = await chargerStocksInitiaux(client, siteId);
    const dates = Object.keys(initiaux.stocksInitiaux).map(c => initiaux.stocksInitiaux[c].dateRef).concat([fenetre.refDebut]).sort();
    const [quarts, livraisons, tarifs, attendus] = await Promise.all([
      chargerQuartsPlage(client, siteId, dates[0], fenetre.fin),
      chargerLivraisonsJusquA(client, siteId, fenetre.fin),
      chargerTarifs(client, siteId),
      chargerQuartsAttendus(client, siteId),
    ]);
    const erreurs = [];
    if (quarts.erreur) erreurs.push('quarts');
    if (livraisons.erreur) erreurs.push('livraisons');
    if (tarifs.erreur) erreurs.push('tarifs');
    const tronque = !!(quarts.tronque || livraisons.tronque || tarifs.tronque);
    return { quarts: quarts.data, livraisons: livraisons.livraisons, tarifs: tarifs.tarifs, quartsAttendus: attendus.quartsAttendus, stocksInitiaux: initiaux.stocksInitiaux, stocksInitiauxIndisponibles: initiaux.indisponible, erreurs, tronque };
  }

  global.NexusCarburantMargeDonnees = { chargerDonneesMarge, chargerQuartsPlage, chargerTarifs, chargerLivraisonsJusquA, chargerQuartsAttendus, chargerStocksInitiaux, lirePages };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusCarburantMargeDonnees;
})(typeof window !== 'undefined' ? window : globalThis);
