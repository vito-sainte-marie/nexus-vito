// ------------------------------------------------------------
// NEXUS — Date des données la plus récente (PULSE-02, extraite de Brief sans changer la règle).
//
// Une seule règle, deux écrans : Brief (en-tête et rapport PDF) et Pulse (bandeau) l'appellent ici.
// Aucune lecture, aucun calcul métier : on prend, parmi les axes mesurés (confiance « RÉEL »), la date que les moteurs posent
// déjà dans `lecture.donnees` (`dateVentes` d'abord, sinon `date`), on garde les dates au format AAAA-MM-JJ et on retient la plus récente.
// Jamais l'heure d'affichage. Aucune date : null (l'écran dit « non disponible » ou « Fraîcheur inconnue », jamais « à jour »).
// ------------------------------------------------------------
(function (global) {
  function recente(axes) {
    const dates = (Array.isArray(axes) ? axes : [])
      .filter(x => x && x.confiance === 'RÉEL')
      .map(x => x.lecture && x.lecture.donnees && (x.lecture.donnees.dateVentes || x.lecture.donnees.date))
      .filter(d => /^\d{4}-\d{2}-\d{2}/.test(d || ''))
      .map(d => d.slice(0, 10))
      .sort();
    return dates.length ? dates[dates.length - 1] : null;
  }
  // « 2026-12-13 » -> « 13/12/2026 » ; toute autre valeur : null.
  function formater(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] : null;
  }
  global.NexusDateDonnees = { recente, formater };
})(typeof window !== 'undefined' ? window : globalThis);
