// Lexique de la section « Commande carburant » de Paramètres station (MULTISITE, lot C) et du message de la commande
// tant que ces réglages ne sont pas confirmés. Aucune page n'écrit ces mots elle-même.
(function (global) {
  'use strict';
  const NexusVocabCommande = {
    jours: { 1: 'Lundi', 2: 'Mardi', 3: 'Mercredi', 4: 'Jeudi', 5: 'Vendredi', 6: 'Samedi', 7: 'Dimanche' },
    parametres: {
      titre: 'Commande carburant',
      note: 'Ces réglages servent à calculer la commande de carburant : heure limite, jours de livraison, volumes du camion et réserve de sécurité. Tant qu’ils ne sont pas confirmés, la commande ne propose rien.',
      question: 'Quand et comment le fournisseur livre-t-il cette station ?',
      aConfirmer: 'À confirmer : ces valeurs viennent d’un réglage par défaut, pas d’un choix de la station. Vérifiez-les puis enregistrez.',
      confirmee: 'Réglages confirmés.',
      heureLimite: 'Heure limite de commande',
      joursLivraison: 'Jours de livraison',
      minimumCamion: 'Livraison minimale (L)',
      compartiments: 'Compartiments du camion (L, séparés par des virgules)',
      reserveNormale: 'Réserve de sécurité, jours normaux (jours)',
      reserveFinMois: 'Réserve de sécurité, fin de mois (jours)',
      enregistrer: 'Enregistrer et confirmer',
      enCours: 'Enregistrement…',
      enregistre: 'Réglages de commande confirmés',
      erreurEnregistrement: 'Les réglages n’ont pas été enregistrés, réessayez.',
      erreurRelecture: 'Les réglages ont été envoyés mais leur relecture a échoué : rien n’est affiché comme confirmé, réessayez.',
      lectureSeule: 'Vous pouvez consulter ce réglage, pas le modifier.',
      chargement: 'Chargement…',
      erreurs: {
        heure: 'Indiquez une heure au format HH:MM.',
        jours: 'Choisissez au moins un jour de livraison.',
        minimum: 'Indiquez un volume supérieur à zéro.',
        compartiments: 'Indiquez au moins un compartiment, chacun supérieur à zéro.',
        reserveNormale: 'Indiquez un nombre de jours entier, de 1 à 30.',
        reserveFinMois: 'Indiquez un nombre de jours entier, de 1 à 30.'
      }
    },
    lectureImpossible: {
      motif: 'Les réglages de commande n’ont pas pu être lus. Rien n’est affiché à leur place, réessayez.'
    }
  };
  global.NexusVocabCommande = NexusVocabCommande;
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabCommande;
})(typeof window !== 'undefined' ? window : globalThis);
