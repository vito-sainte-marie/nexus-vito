// NEXUS — chargeur compatible du moteur Commande Carburant.
// Le cœur historique reste inchangé dans nexus-carburant-commande-donnees-core.js.
// Ce point d'entrée charge en plus, uniquement sur Carburants Performance,
// les correctifs UI validés après les captures Safari iOS du 01/09/2026.
(function () {
  'use strict';

  // Compatibilité des tests Node : le navigateur charge le cœur par
  // une balise defer de la page ; hors navigateur, on charge directement
  // le cœur CommonJS-compatible sans simuler un DOM.
  if (typeof document === 'undefined') {
    if (typeof require === 'function') require('./nexus-carburant-commande-donnees-core.js');
    return;
  }

  function estPilotageCarburants() {
    return (location.pathname.split('/').pop() || '').toLowerCase() === 'nexus-carburants-pilotage-v1.html';
  }

  // Le cœur (nexus-carburant-commande-donnees-core.js) et, sur Carburants
  // Performance, le correctif de cohérence sont chargés par des balises
  // <script defer> posées dans chaque page juste après ce fichier : ils
  // s'exécutent dans l'ordre, avant le script principal. Un document.write ne
  // doit JAMAIS figurer ici — il est ignoré dans un script différé, et
  // NexusCarburantCommandeDonnees restait alors indéfini (incident #448/#450).

  function chargerCorrectifUI() {
    if (!estPilotageCarburants()) return;
    if (document.querySelector('script[data-nexus-carburants-ui-correctifs="20260901"]')) return;
    var s = document.createElement('script');
    s.src = NexusBuild.versionner('nexus-carburants-ui-correctifs-20260901.js');
    s.dataset.nexusCarburantsUiCorrectifs = '20260901';
    document.head.appendChild(s);
  }

  // Le correctif agit sur #moteurZone, l'historique et le sélecteur P0 :
  // on attend donc que le DOM existe. Son MutationObserver prendra ensuite
  // en charge les blocs rendus/re-rendus asynchronement par la page.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', chargerCorrectifUI, { once: true });
  } else {
    chargerCorrectifUI();
  }
})();
