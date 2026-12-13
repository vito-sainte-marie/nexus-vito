// ============================================================
// NEXUS Raccourcis — catalogue partagé (10/08/2026)
//
// Demande de Frédéric, vision "Parcours du manager" : rendre "Vos
// raccourcis" (NEXUS-App-v1.html) configurable par site depuis Paramètres
// Station, au lieu d'une liste fixe de 4 outils codée en dur. Ce fichier
// est la "une seule vérité" (Article 11) du catalogue proposable — utilisé
// À LA FOIS par NEXUS-App-v1.html (rendu écran) et
// NEXUS-Parametres-Station-v1.html (sélecteur) : jamais deux listes
// séparées qui pourraient diverger sur un libellé, une description ou le
// statut Professional d'un outil.
//
// `forfait: 'professional'` : identique en esprit à
// NexusForfait.PAGES_PROFESSIONAL (nexus-forfait.js) — un site Essential
// ne doit pas pouvoir choisir un raccourci vers un outil qu'il ne peut de
// toute façon pas ouvrir. Les deux listes sont volontairement tenues à la
// main plutôt que dérivées l'une de l'autre : nexus-forfait.js gate des
// PAGES entières (sécurité), ce catalogue ne fait que proposer un sous-
// ensemble pertinent d'entre elles comme raccourcis (confort) — les
// confondre risquerait de faire dépendre une vraie barrière d'accès d'un
// fichier de présentation.
//
// `desc` : description STATIQUE, affichée telle quelle pour tout
// raccourci choisi. Seuls Cockpit/Verify/Tempo/Produits ont en plus une
// description "vivante" recalculée à partir des données du jour — cette
// logique reste dans NEXUS-App-v1.html (descriptionRaccourci), pas ici :
// ce fichier ne fait AUCUN calcul, aucun accès Supabase (comme tout
// moteur NEXUS).
//
// Inclure dans une page : <script src="nexus-raccourcis-catalogue.js?v=20260904-0104"></script>
// ------------------------------------------------------------

(function (global) {
  // PULSE-03a : le catalogue vient du registre canonique (nexus-navigation.js, chargé avant ce script).
  const RACCOURCIS_CATALOGUE = global.NexusNavigation ? global.NexusNavigation.catalogueRaccourcis() : {};

  const RACCOURCIS_DEFAUT = ['NEXUS-Cockpit-v2.html', 'NEXUS-Verify-v1.html', 'NEXUS-Tempo-v2.html', 'NEXUS-Produits-v1.html'];
  const MAX_RACCOURCIS = 4;

  global.NexusRaccourcisCatalogue = { RACCOURCIS_CATALOGUE, RACCOURCIS_DEFAUT, MAX_RACCOURCIS };
})(typeof window !== 'undefined' ? window : globalThis);
