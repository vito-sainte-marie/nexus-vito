// ------------------------------------------------------------
// NEXUS — Marge de la station : lecture partagée du RÉSULTAT OFFICIEL (lot A0 du Brief v4, #392 / #409).
//
// Une seule voix (Brief v4 § 18, arbitrage D de S2-BOUTIQUE) : le taux de marge de la station est le résultat publié par le
// serveur (resultats_lire_courant, moteur « produits », dimension « @station »), mois civil, partiel avec jours couverts,
// produits d'appel inclus. Ce fichier est LA source partagée que lisent le Brief, l'Accueil, la boussole et l'Indice Marge
// du Radar : aucun écran ne recalcule la marge de la station à partir de `products`, aucun repli.
//
// La règle de lecture (mois le plus récent MESURÉ, états attente / refusé / indisponible / non mesuré) reste dans
// NexusTempo.carteBoutiqueOfficielle (règle A1) : elle n'est pas dupliquée ici.
//
// Seule lecture réseau : resultats_lire_courant. Aucune écriture.
// ------------------------------------------------------------
(function (global) {
  const NB_MOIS = 3;

  function jourStation(fuseau) {
    try { return new Date().toLocaleDateString('en-CA', fuseau ? { timeZone: fuseau } : { timeZone: 'UTC' }); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }

  // Lit les trois derniers mois civils (le plus récent d'abord) et rend la carte officielle de NexusTempo.
  // Jamais d'exception : une lecture en échec devient l'état « indisponible » (jamais un calcul de remplacement).
  async function charger(client, options) {
    const T = global.NexusTempo;
    if (!client || !T || typeof T.carteBoutiqueOfficielle !== 'function' || typeof T.moisRecents !== 'function') return { etat: 'indisponible' };
    const fin = (options && options.fin) || jourStation(options && options.fuseau);
    try {
      const reponses = await Promise.all(T.moisRecents(fin, NB_MOIS).map(m => Promise.resolve().then(() => client.rpc('resultats_lire_courant', { p_moteur: 'produits', p_periode: m }))
        .then(r => ({ mois: m, data: r.data, error: r.error }), e => ({ mois: m, data: null, error: { message: String(e && e.message || e) } }))));
      return T.carteBoutiqueOfficielle(reponses);
    } catch (e) { return { etat: 'indisponible' }; }
  }

  function libelleMois(iso) {
    const m = /^(\d{4})-(\d{2})/.exec(iso || '');
    if (!m) return '';
    return new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  // Taux de marge (0..1) ou null : seul un résultat « ok » porteur d'un taux est un chiffre.
  function taux(carte) {
    return carte && carte.etat === 'ok' && carte.taux !== null && carte.taux !== undefined && Number.isFinite(carte.taux) ? carte.taux : null;
  }

  // Phrase d'état quand il n'y a pas de chiffre : chaque état se dit, aucun n'est confondu avec « zéro ».
  function phraseEtat(carte) {
    const e = carte && carte.etat;
    if (e === 'attente') return "Résultat officiel de la marge non publié pour les trois derniers mois.";
    if (e === 'refuse') return "Marge réservée aux managers et au gérant.";
    if (e === 'non_mesure') return carte.moisNonMesure && carte.moisNonMesure.chevauchement
      ? "Marge du mois non mesurée : des imports se chevauchent."
      : "Marge du mois non mesurée : aucune ligne de vente mesurable.";
    return "Résultat officiel de la marge indisponible.";
  }

  // Mention de période quand il y a un chiffre : mois civil, « partiel » et « N jours sur M » si la couverture est incomplète.
  function phrasePeriode(carte) {
    if (!carte || carte.etat !== 'ok') return '';
    const mois = libelleMois(carte.mois);
    if (carte.couvertureIncomplete && carte.joursCouverts !== null && carte.joursDuMois !== null) {
      return mois + ', partiel : ' + carte.joursCouverts + ' jours sur ' + carte.joursDuMois;
    }
    return mois + (carte.lignesSansMarge > 0 ? ', partiel : lignes sans marge' : '');
  }

  global.NexusMargeOfficielle = { charger, taux, phraseEtat, phrasePeriode, libelleMois };
})(typeof window !== 'undefined' ? window : globalThis);
