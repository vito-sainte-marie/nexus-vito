/*
 * nexus-verify-tarifs-donnees.js : lecture des tarifs de vente carburant pour le contrôle de cohérence
 * litrage / montant de Verify (fiche VERIFY-COHERENCE-LITRAGE-MONTANT, Q1 et Q3).
 *
 * Une lecture BORNÉE par la date du quart, pour chaque carburant : les lignes de carburant_tarifs_achat dont
 * date_effet <= date du quart, les plus récentes d'abord, en petit nombre (jamais la limite de 24 lignes de
 * l'historique : un quart ancien trouve son tarif quelle que soit l'ancienneté). Le filtre borne la lecture, il ne
 * choisit rien : le tarif actif est désigné par resoudreTarifActifParmi de nexus-carburant-moteur.js, appelée
 * ici et jamais recopiée (Article 11). Le prix lu est prix_vente_par_litre, jamais station_config.prix_carburants.
 *
 * Ce fichier ne calcule aucun montant. Il n'écrit rien : une lecture, rien d'autre.
 * À inclure après nexus-carburant-moteur.js.
 */
(function (global) {
  'use strict';

  // Assez pour couvrir plusieurs lignes à la même date d'effet ; le tarif actif est toujours parmi les premières.
  const LIGNES_PAR_CARBURANT = 10;

  /**
   * chargerTarifsVenteALaDate(client, siteId, dateISO) -> { tarifs: {go, sp95, gnr}, erreur: boolean }
   * Chaque tarif vaut null (aucun tarif actif à cette date) ou { prixVente, dateEffet, sourceType }.
   * prixVente peut être null : un tarif actif sans prix de vente reste un tarif actif.
   */
  async function chargerTarifsVenteALaDate(client, siteId, dateISO) {
    const M = global.NexusCarburantMoteur;
    const tarifs = {};
    let erreur = false;
    await Promise.all(M.CLES_CARBURANT.map(async cle => {
      const { data, error } = await client.from('carburant_tarifs_achat')
        .select('date_effet, prix_vente_par_litre, source_type, created_at')
        .eq('site', siteId).eq('carburant', cle)
        .lte('date_effet', dateISO)
        .order('date_effet', { ascending: false }).order('created_at', { ascending: false })
        .limit(LIGNES_PAR_CARBURANT);
      if (error) { console.error('Chargement tarifs de vente (Verify):', error); erreur = true; tarifs[cle] = null; return; }
      const actif = M.resoudreTarifActifParmi(data || [], dateISO);
      tarifs[cle] = actif
        ? { prixVente: actif.prix_vente_par_litre == null ? null : Number(actif.prix_vente_par_litre), dateEffet: actif.date_effet, sourceType: actif.source_type || null }
        : null;
    }));
    return { tarifs, erreur };
  }

  global.NexusVerifyTarifsDonnees = { chargerTarifsVenteALaDate, LIGNES_PAR_CARBURANT };
})(typeof window !== 'undefined' ? window : globalThis);
