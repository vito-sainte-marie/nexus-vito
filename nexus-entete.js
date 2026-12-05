// ------------------------------------------------------------
// NEXUS : gabarits de l'en-tête premium pour le Brief et Mes objectifs (Brief v4, lot T1 ; fiche acceptée par Guardian 7443492119).
// Tempo écrit son bloc dans la page (illustration, signature, bande de fiabilité). Ici : variantes « standard » (Brief) et « compact » (sous-page).
// Pur : rend du texte, n'écrit rien dans le document, aucune lecture. Le logo de la station n'y figure pas (décision du gérant, 05/12).
// ------------------------------------------------------------
(function (global) {
  'use strict';
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MENU = '<a href="NEXUS-App-v1.html" class="menu-btn">☰ Menu</a>';

  // o : { titre, station, role?, surtitre?, ids? : { puce } }
  function standard(o) {
    return '<div class="nx-corps"><p class="nx-surtitre nx-in" style="--nx-d:50ms">' + esc(o.surtitre || 'NEXUS') + '</p>' +
      '<div class="nx-titre nx-in" style="--nx-d:100ms">' + esc(o.titre) + (o.role ? ' <span class="role-badge">' + esc(o.role) + '</span>' : '') + '</div>' +
      (o.station ? '<div class="station nx-in" style="--nx-d:200ms">' + esc(o.station) + '</div>' : '') + '</div>' + MENU;
  }
  function compact(o) {
    return '<div class="nx-corps"><div class="nx-titre nx-in" style="--nx-d:50ms">' + esc(o.titre) + '</div>' +
      (o.puce ? '<div id="puceObjectifs" aria-live="polite"></div>' : '') +
      (o.station ? '<div class="station nx-in" style="--nx-d:150ms">' + esc(o.station) + '</div>' : '') + '</div>' + MENU;
  }
  global.NexusEntete = { standard, compact, MENU };
})(typeof window !== 'undefined' ? window : globalThis);
