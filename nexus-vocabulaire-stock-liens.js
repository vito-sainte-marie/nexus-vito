// Lexique de l'écran « Article de l'export » (STOCK-RAPPROCHEMENT-2, incrément E1 et E2, fiche #675 §8).
// Fichier à part : la page Paramètres Inventaire ne charge pas nexus-vocabulaire.js (88 081 octets) pour une trentaine
// de phrases. Les phrases s'ajoutent au même espace de noms : NexusVocab.stockLiens (Constitution, article 12).
// Aucune phrase ne contient de tiret cadratin ni d'emoji ; les nombres sont séparés de l'unité par une espace insécable.
// Ce fichier ne calcule rien : il met en phrase ce que la page lui donne.
(function (global) {
  'use strict';
  const NBSP = ' ';
  const nombre = n => Number(n).toLocaleString('fr-FR').replace(/ /g, NBSP);

  const stockLiens = {
    titre: 'Article de l’export',
    // Tournure retenue par Guardian (7871767303) : à ne pas reformuler.
    consigne: 'Ce produit n’a pas de code-barres : dites quel article du dernier export lui correspond.',
    choisir: 'Choisir l’article',
    retirer: 'Retirer le lien',
    // E2 : deuxième article (action secondaire, jamais avant le premier lien), articles absents, produit devenu à code-barres.
    second: 'Ajouter un second article',
    autre: 'Ajouter un autre article',
    absentExport: 'absent du dernier export',
    orphelin: 'Ce produit a un code-barres : ses liens ne comptent plus.',
    aucunLien: 'Aucun article lié.',
    droitManager: 'Seul le gérant modifie les liens.',
    aucunExport: 'Aucun export de stock n’a encore été importé pour ce site.',
    exportVide: 'Le dernier export ne contient aucun article valide.',
    chargementLiens: 'Chargement des liens…',
    chargementArticles: 'Chargement des articles du dernier export…',
    chargementEffet: 'Chargement du stock de l’export…',
    enregistrement: 'Enregistrement…',
    erreurLecture: 'Les articles du dernier export ne se sont pas chargés.',
    reessayer: 'Réessayer',
    recherche: 'Chercher un article',
    tri: 'Ordre',
    triAZ: 'A à Z',
    triNouveaux: 'Nouveaux d’abord',
    dixResultats: 'Les 10 premiers résultats : précisez la recherche.',
    aucunResultat: 'Aucun article ne correspond.',
    listeAbsente: 'Aucun article lié dans le dernier export.',
    effetIndisponible: 'Stock de l’export non disponible pour l’instant.',
    retraitOui: 'Retirer',
    retraitNon: 'Garder le lien',
    erreurCodeBarres: 'Ce produit a un code-barres : il ne se lie pas à une liste d’articles.',
    erreurProduit: 'Ce produit n’existe plus. Rechargez la page.',
    erreurEcriture: 'Le lien n’a pas été enregistré. Réessayez.',
    erreurRetrait: 'Le lien n’a pas été retiré. Réessayez.',
    dixSurN: n => 'Les 10 premiers articles sur' + NBSP + nombre(n),
    nArticles: n => nombre(n) + NBSP + (Number(n) > 1 ? 'articles' : 'article'),
    tronque: (plafond, n) => 'La recherche porte sur les' + NBSP + nombre(plafond) + NBSP + 'premiers articles sur' + NBSP + nombre(n) + '.',
    dejaLieAutre: nom => 'Déjà lié au produit' + NBSP + nom,
    erreurDejaLie: nom => 'Cet article est déjà lié ' + (nom ? 'au produit' + NBSP + nom : 'à un autre produit') + '.',
    effet: (quantite, date) => 'Stock de l’export' + NBSP + ': ' + nombre(quantite) + (date ? ' (au' + NBSP + date + ')' : ''),
    effetSomme: (quantite, date) => 'Stock de l’export' + NBSP + ': ' + nombre(quantite) + ' (somme des articles liés' + (date ? ', au' + NBSP + date : '') + ')',
    absentsNb: n => nombre(n) + NBSP + (Number(n) > 1 ? 'articles liés absents' : 'article lié absent') + ' du dernier export',
    confirmerRetrait: article => 'Retirer le lien avec l’article « ' + article + ' » ? Le produit n’aura plus ce stock importé.',
    confirmerRetraitDernier: article => 'Retirer le lien avec l’article « ' + article + ' » ? Le produit n’aura plus de stock importé.',
  };

  global.NexusVocab = global.NexusVocab || {};
  global.NexusVocab.stockLiens = stockLiens;
  if (typeof module !== 'undefined' && module.exports) module.exports = stockLiens;
})(typeof window !== 'undefined' ? window : globalThis);
