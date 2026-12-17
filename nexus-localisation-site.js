// MULTISITE-B1 : coordonnées du site et lien Insite360, par site (station_config.latitude, longitude, lien_insite360).
// Une seule voix pour trois écrans : Paramètres Station (saisie), Tempo (météo), Carburants-Pilotage (lien).
// Aucune valeur par défaut : une valeur absente reste absente, et chaque lecteur le dit.
// Règles reprises des contraintes de la migration 20261218100000 : l'écran n'est jamais plus lâche que la base.
(function (racine, fabrique) {
  const api = fabrique();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.NexusLocalisationSite = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COLONNES = 'latitude,longitude,lien_insite360';
  const LONGUEUR_LIEN_MAX = 2048;
  const MESSAGES = {
    latitude: 'La latitude doit être un nombre compris entre -90 et 90, par exemple 12,3456.',
    longitude: 'La longitude doit être un nombre compris entre -180 et 180, par exemple -45,6789.',
    couple: 'Renseignez la latitude et la longitude ensemble, ou laissez les deux champs vides.',
    lien: 'Le lien doit commencer par https:// et ne contenir aucun espace.',
  };

  function nombre(brut, borne) {
    const t = (brut == null ? '' : String(brut)).trim().replace(',', '.');
    if (t === '') return { vide: true };
    if (!/^-?\d+(\.\d{1,6})?$/.test(t)) return { ok: false };
    const v = Number(t);
    if (!isFinite(v) || Math.abs(v) > borne) return { ok: false };
    return { ok: true, valeur: v };
  }
  function validerCoordonnee(brut, borne, message) {
    const r = nombre(brut, borne);
    if (r.vide) return { ok: true, vide: true, valeur: null };
    if (!r.ok) return { ok: false, message };
    return { ok: true, vide: false, valeur: r.valeur };
  }
  const validerLatitude = brut => validerCoordonnee(brut, 90, MESSAGES.latitude);
  const validerLongitude = brut => validerCoordonnee(brut, 180, MESSAGES.longitude);

  // Les deux ou aucune.
  function validerCouple(lat, lng) {
    const a = validerLatitude(lat), b = validerLongitude(lng);
    if (!a.ok || !b.ok) return { ok: false, latitude: a, longitude: b };
    if (a.vide !== b.vide) return { ok: false, latitude: a, longitude: b, message: MESSAGES.couple };
    return { ok: true, latitude: a.valeur, longitude: b.valeur };
  }

  // https:// seulement, aucune espace, 2048 caractères au plus. Vide = pas de lien.
  function validerLien(brut) {
    const t = (brut == null ? '' : String(brut)).trim();
    if (t === '') return { ok: true, vide: true, valeur: null };
    if (t.length > LONGUEUR_LIEN_MAX || !/^https:\/\/[^\s]+$/i.test(t)) return { ok: false, message: MESSAGES.lien };
    return { ok: true, vide: false, valeur: t };
  }

  // Défense à l'affichage : une valeur modifiée hors de l'écran ne devient jamais un lien cliquable.
  function lienSur(valeur) {
    if (valeur == null || !validerLien(valeur).ok || validerLien(valeur).vide) return null;
    try { return new URL(String(valeur).trim()).protocol === 'https:' ? String(valeur).trim() : null; } catch (e) { return null; }
  }

  // Lecture dans une requête séparée : une colonne absente (migration pas encore passée) ne casse que cette lecture.
  // etat : 'renseigne' (au moins une valeur) | 'absent' (ligne absente ou trois valeurs nulles) | 'erreur'.
  async function lire(client, siteId) {
    try {
      const { data, error } = await client.from('station_config').select(COLONNES).eq('site', siteId).maybeSingle();
      if (error) return { etat: 'erreur', latitude: null, longitude: null, lien: null, erreur: error };
      const latitude = data && data.latitude != null ? Number(data.latitude) : null;
      const longitude = data && data.longitude != null ? Number(data.longitude) : null;
      const lien = lienSur(data && data.lien_insite360);
      const complet = latitude != null && longitude != null && isFinite(latitude) && isFinite(longitude);
      return { etat: (complet || lien) ? 'renseigne' : 'absent', latitude: complet ? latitude : null, longitude: complet ? longitude : null, lien };
    } catch (e) {
      return { etat: 'erreur', latitude: null, longitude: null, lien: null, erreur: e };
    }
  }

  // N'écrit que ces trois colonnes : jamais `horaires` (un instantané périmé de la ligne serait réécrit).
  async function ecrire(client, siteId, valeurs) {
    return client.from('station_config').upsert(
      { site: siteId, latitude: valeurs.latitude, longitude: valeurs.longitude, lien_insite360: valeurs.lien, updated_at: new Date().toISOString() },
      { onConflict: 'site' }
    );
  }

  // Virgule décimale pour l'affichage d'une valeur lue.
  function enTexte(v) { return v == null ? '' : String(v).replace('.', ','); }

  // Motif pour lequel la météo d'un site ne peut pas être lue, ou null. Seule voix : le bloc « Non disponible »
  // et le sous-titre « sources connectées » de Tempo la lisent, aucun ne la recalcule.
  // localisation = résultat de lire() ; fuseau = sites.timezone (texte ou vide).
  function motifMeteo(localisation, fuseau) {
    if (!localisation || localisation.etat === 'erreur') return 'lecture';
    if (localisation.latitude == null || localisation.longitude == null) return 'coordonnees';
    if (!fuseau) return 'fuseau';
    return null;
  }

  return { COLONNES, MESSAGES, motifMeteo, validerLatitude, validerLongitude, validerCouple, validerLien, lienSur, lire, ecrire, enTexte };
});
