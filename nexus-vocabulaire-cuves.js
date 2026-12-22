// Lexique des cuves (MULTISITE, lot C) : tout le texte de la carte « Cuves à configurer » et de la section
// « Cuves & capacités carburants » de Paramètres station. Aucune page n'écrit ces mots elle-même.
// Maquette : docs/conception/maquettes/multisite-ouverture-2026-12-22.html (section 4).
(function (global) {
  'use strict';
  const produits = {
    go: 'Gasoil (GO)',
    sp95: 'Sans plomb (SP95)',
    gnr: 'Gasoil non routier (GNR)'
  };
  const NexusVocabCuves = {
    produits: produits,
    // Carte unique de la page de pilotage : un site sans cuve enregistrée.
    aConfigurer: {
      badge: 'Non disponible',
      titre: 'Cuves à configurer',
      motif: 'Aucune cuve n’est enregistrée pour cette station.',
      detail: 'Sans cuve, la page n’affiche ni stock en pourcentage, ni autonomie, ni commande.',
      bouton: 'Configurer les cuves'
    },
    lectureImpossible: {
      titre: 'Cuves non lues',
      motif: 'La configuration des cuves n’a pas pu être lue. Rien n’est affiché à sa place, réessayez.'
    },
    parametres: {
      titre: 'Cuves & capacités carburants',
      note: 'Ces capacités dimensionnent les jauges de stock. Chaque produit a ses cuves : ajoutez ou retirez une cuve, ou désactivez un produit que la station ne vend plus, ses jauges disparaissent sans perdre sa configuration.',
      question: 'Quelles cuves contient ce produit ?',
      produitActif: 'Produit actif',
      produitInactif: 'Produit non vendu : sa configuration est conservée, ses jauges ne s’affichent pas.',
      aucuneCuve: 'Aucune cuve n’est enregistrée pour ce produit.',
      nomCuve: 'Nom de la cuve',
      capacite: 'Capacité (L)',
      ajouterCuve: 'Ajouter une cuve',
      retirer: 'Retirer',
      cuveAvecReleves: 'Cette cuve a des relevés : elle ne peut pas être retirée. Désactivez le produit pour masquer ses jauges.',
      totalCuves: function (n, litres) { return n + ' cuves, capacité totale ' + litres + ' L.'; },
      erreurCapacite: 'Indiquez une capacité supérieure à zéro.',
      limite: 'Limite de remplissage (L)',
      limiteAide: 'Volume maximal que le camion peut livrer dans cette cuve. La commande de carburant calcule dessus : sans limite, elle ne propose rien.',
      limiteAbsente: 'Limite non renseignée',
      erreurLimite: 'Indiquez une limite de remplissage supérieure à zéro.',
      erreurLimiteSuperieure: 'La limite de remplissage ne peut pas dépasser la capacité de la cuve.',
      enregistrer: 'Enregistrer les cuves',
      enCours: 'Enregistrement…',
      enregistre: 'Configuration des cuves enregistrée',
      erreurEnregistrement: 'Les cuves n’ont pas été enregistrées, réessayez.',
      lectureSeule: 'Vous pouvez consulter ce réglage, pas le modifier.',
      sansProduit: 'Aucun produit déclaré : les produits viennent des pompes déclarées de la station.',
      chargement: 'Chargement…'
    },
    // Provisoire, retiré à la livraison du lot P (Pompes) : tant que les pompes ne déclarent pas les produits,
    // un site sans aucun produit en choisit dans la liste fermée.
    provisoire: {
      ajouterProduit: 'Ajouter ce produit',
      invite: 'Choisissez les produits de la station.'
    }
  };
  global.NexusVocabCuves = NexusVocabCuves;
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabCuves;
})(typeof window !== 'undefined' ? window : globalThis);
