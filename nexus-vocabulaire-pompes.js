// Lexique de la section « Pompes » de Paramètres station (MULTISITE lot A, sur le lot P). Tout le texte visible de la section vit ici, une seule fois.
// Maquette : docs/conception/maquettes/multisite-ouverture-2026-12-22.html, section 3. Produits : liste fermée de station_pompes.produit (GO, SP, GNR).
(function (global) {
  'use strict';
  const pluriel = function (n, un, plusieurs) { return n + ' ' + (n > 1 ? plusieurs : un); };
  const NexusVocabPompes = {
    produits: { SP: 'Sans plomb 95', GO: 'Gasoil', GNR: 'Gasoil non routier' },
    ordreProduits: ['SP', 'GO', 'GNR'],
    chargement: 'Chargement…',
    illisible: 'La configuration des pompes n’a pas pu être lue. Rien n’est affiché à sa place, réessayez.',
    lectureSeule: 'Vous pouvez consulter ce réglage, pas le modifier.',
    annuler: 'Annuler',
    pompes: {
      titre: 'Pompes',
      question: 'Combien de pompes, et quels produits ?',
      compte: function (n) { return pluriel(n, 'pompe', 'pompes') + '. Le site déclare ses pompes : rien n’est déduit du nombre de lignes de Decenium.'; },
      vide: 'Aucune pompe n’est configurée pour cette station. Les relevés d’index ne sont pas proposés.',
      pompe: function (n) { return 'Pompe ' + n; },
      modifier: 'Modifier',
      ajouter: 'Ajouter une pompe'
    },
    edition: {
      question: 'Quels produits cette pompe distribue-t-elle ?',
      pistolet: function (i) { return 'Pistolet ' + i; },
      aChoisir: 'À choisir',
      ajouterPistolet: 'Ajouter un pistolet',
      retirer: 'Retirer ce pistolet',
      avertissementRelevés: 'Un pistolet qui a déjà reçu des relevés ne se retire pas : ses relevés restent consultables.',
      enregistrer: 'Enregistrer la pompe',
      doublon: 'Un produit est déclaré deux fois sur la même pompe.',
      produitManquant: 'Choisissez un produit pour chaque pistolet.',
      aucunPistolet: 'Une pompe distribue au moins un produit.',
      avecReleves: 'Ce pistolet a déjà reçu des relevés : il ne peut pas être retiré.'
    },
    decenium: {
      titre: 'Decenium',
      question: 'Lignes de la fenêtre Decenium',
      compte: function (n) { return pluriel(n, 'ligne', 'lignes') + ' dans la fenêtre « Volumes Carburant », dans leur ordre. Le libellé se calcule : numéro de la pompe, puis produit. Le nombre de chiffres se saisit ligne par ligne.'; },
      compteInconnu: function (n) { return pluriel(n, 'ligne', 'lignes') + ' portent une pompe. Le nombre de lignes de la fenêtre « Volumes Carburant » n’est pas précisé.'; },
      pompeProduit: function (p, produit) { return 'Pompe ' + p + ' · ' + produit; },
      chiffres: function (n) { return pluriel(n, 'chiffre', 'chiffres'); },
      autreLigne: 'Ligne d’une autre pompe',
      autreLigneDetail: function (p, produit) { return 'La pompe ' + p + ' est saisie sur cette ligne'; },
      sansPompe: function (de, a) { return de === a ? 'Ligne ' + de + ' : sans pompe, jamais demandée' : 'Lignes ' + de + ' à ' + a + ' : sans pompe, jamais demandées'; },
      modifier: 'Modifier',
      fenetreTitre: 'Longueur de la fenêtre Decenium',
      fenetreQuestion: 'Combien de lignes compte la fenêtre « Volumes Carburant » ?',
      fenetreChamp: 'Nombre de lignes',
      fenetreEnregistrer: 'Enregistrer la longueur',
      fenetreTrop: 'La fenêtre ne peut pas être plus courte que la dernière ligne qui porte une pompe.',
      fenetreInvalide: 'Indiquez un nombre entier supérieur à zéro.',
      ligneTitre: function (pos) { return 'Ligne ' + pos + ' de Decenium'; },
      ligneQuestion: 'Où Decenium place-t-il cette ligne ?',
      position: 'Position dans la fenêtre',
      positionDouble: 'Deux lignes occupent la même position.',
      positionInvalide: 'Indiquez une position entière supérieure à zéro.',
      positionHorsFenetre: 'La position dépasse la fenêtre Decenium : allongez d’abord la fenêtre.',
      libelleCalcule: 'Libellé de la ligne (calculé : numéro de pompe, puis produit)',
      autreLigneChamp: 'Lue sur la ligne d’une autre pompe (facultatif)',
      autreLigneAide: 'Exemple : « 1 GNR ». Laissez vide quand la ligne porte le libellé calculé.',
      autreLigneInvalide: 'Ce libellé fait de 1 à 20 caractères.',
      chiffresChamp: 'Chiffres lus dans Decenium',
      chiffresVerrou: 'Des relevés utilisent déjà ce nombre de chiffres : il ne peut plus changer.',
      enregistrer: 'Enregistrer la ligne'
    },
    apercu: {
      titre: 'Employé',
      question: 'Voici ce que verra l’employé',
      detail: 'Seules les lignes qui ont une pompe sont demandées, dans cet ordre.',
      valeurs: 'début, fin',
      total: function (n, m) { return n + ' ' + (n > 1 ? 'lignes demandées' : 'ligne demandée') + ' sur ' + m + '.'; },
      totalSimple: function (n) { return n + ' ' + (n > 1 ? 'lignes demandées' : 'ligne demandée') + '.'; }
    },
    ecriture: {
      enCours: 'Enregistrement…',
      echec: 'Les pompes n’ont pas été enregistrées, réessayez.',
      enregistre: 'Configuration des pompes enregistrée',
      partiel: 'L’enregistrement s’est arrêté en cours de route : l’état ci-dessous est celui de la base.'
    }
  };
  global.NexusVocabPompes = NexusVocabPompes;
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabPompes;
})(typeof window !== 'undefined' ? window : globalThis);
