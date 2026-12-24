// Lexique de la section « Territoire » de Paramètres station (MULTISITE lot A). Tout le texte visible de la section vit ici, une seule fois.
// Maquette : docs/conception/maquettes/multisite-ouverture-2026-12-22.html, section 2. Le territoire est une donnée de la station (station_config.territoire,
// liste fermée posée par le lot T) ; il pilote les règles de TVA des rayons et les jours fériés. Aucun nom de territoire inventé : la liste est celle du lot T.
(function (global) {
  'use strict';
  const NexusVocabTerritoire = {
    titre: 'Territoire',
    question: 'Dans quel territoire est cette station ?',
    // Liste fermée, identique à la contrainte de la base (station_config_territoire_check). Une valeur de plus = une décision écrite du gérant.
    valeurs: { martinique: 'Martinique' },
    explication: 'Le territoire pilote les règles de TVA des rayons et les jours fériés. D’autres territoires s’ajoutent avec leurs règles, par une décision écrite du gérant.',
    nonChoisi: { badge: 'Non disponible', motif: 'Territoire non choisi. Les confirmations de TVA par rayon ne sont pas appliquées.' },
    enregistrer: 'Enregistrer le territoire',
    enCours: 'Enregistrement…',
    enregistre: 'Territoire enregistré',
    erreurEcriture: 'Le territoire n’a pas été enregistré, réessayez.',
    illisible: 'Le territoire n’a pas pu être lu. Rien n’est affiché à sa place, réessayez.',
    lectureSeule: 'Vous pouvez consulter ce réglage, pas le modifier.',
    changement: {
      titre: 'Changer le territoire de cette station ?',
      corps: function (de, vers) { return de + ' deviendra « ' + vers + ' ». Les règles de TVA des rayons et les jours fériés suivront ce territoire.'; },
      prevention: 'Un changement de territoire modifie des règles. Il ne se fait pas d’un seul clic : confirmez, ou gardez le territoire actuel.',
      confirmer: 'Confirmer le changement',
      garder: function (de) { return 'Garder ' + de; }
    }
  };
  global.NexusVocabTerritoire = NexusVocabTerritoire;
  if (typeof module !== 'undefined' && module.exports) module.exports = NexusVocabTerritoire;
})(typeof window !== 'undefined' ? window : globalThis);
