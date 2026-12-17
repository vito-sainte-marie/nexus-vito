// Création d'un site (écran Admin Sites) : règles pures, testables hors navigateur.
// Le fuseau est obligatoire : sites.timezone est NOT NULL sans défaut et le déclencheur
// nexus_valider_fuseau_site (20260905131500) refuse (23514) un fuseau vide ou inconnu de pg_timezone_names.
// Aucun repli : un fuseau absent n'est jamais deviné, ni repris d'un autre site.
(function (racine, fabrique) {
  const api = fabrique();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.NexusSiteCreation = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SUGGERES = ['America/Martinique', 'America/Guadeloupe', 'America/Cayenne', 'Indian/Reunion', 'Europe/Paris'];
  const FORME_IANA = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)+$|^UTC$/;

  // Liste des fuseaux IANA connus du moteur ; vide si le moteur ne sait pas la fournir.
  function listeFuseaux(intl) {
    const I = intl || (typeof Intl !== 'undefined' ? Intl : null);
    try { if (I && typeof I.supportedValuesOf === 'function') return I.supportedValuesOf('timeZone').slice(); } catch (e) { /* moteur ancien */ }
    return [];
  }

  // Même règle que le déclencheur : non vide après rognage, puis nom IANA connu.
  // Retourne { ok: true, valeur } ou { ok: false, code: 'vide' | 'inconnu', message }.
  function validerFuseau(brut, liste) {
    const valeur = (brut == null ? '' : String(brut)).trim();
    if (!valeur) return { ok: false, code: 'vide', message: 'Choisissez le fuseau horaire du site. Il sert à découper les journées.' };
    const connus = liste || listeFuseaux();
    const reconnu = connus.length ? connus.indexOf(valeur) !== -1 : FORME_IANA.test(valeur);
    if (!reconnu) return { ok: false, code: 'inconnu', message: 'Ce fuseau horaire n’est pas reconnu. Choisissez un nom de la liste, par exemple America/Martinique ou Europe/Paris.' };
    return { ok: true, valeur };
  }

  // Message lisible selon le code d'erreur renvoyé par la base.
  function messageErreurCreation(erreur) {
    const code = erreur && erreur.code;
    if (code === '23505') return 'Cet identifiant est déjà pris par un autre site. Modifiez-le puis réessayez.';
    if (code === '23514') return 'La base a refusé le fuseau horaire de ce site. Choisissez un nom de la liste, par exemple America/Martinique ou Europe/Paris, puis réessayez.';
    return 'Le site n’a pas été créé. Vérifiez votre connexion puis réessayez ; si le problème continue, prévenez le support.';
  }

  // Ligne envoyée à la base : le fuseau est toujours transmis, jamais complété.
  function ligneSite(id, nom, fuseau) { return { site_id: id, nom_entreprise: nom, timezone: fuseau }; }

  return { SUGGERES, listeFuseaux, validerFuseau, messageErreurCreation, ligneSite };
});
