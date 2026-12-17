'use strict';
// Contrôle « prénom unique sur tout NEXUS » (règle du gérant, GO Test Guardian 7812341008).
// Même règle que outils/controle-prenom-unique.sql, pour un appelant JavaScript (épreuve,
// futur écran de création de comptes). La table d'accents est celle du script SQL ; l'épreuve
// test_prenom_unique_creation_compte_20261217.js vérifie qu'elles concordent.
//
// Population comparée : employés `actif` ou `compte_test`, tous sites confondus.
// Comparaison : casse, accents, espaces de bord et espaces répétés ignorés.

const ACCENTS_DE = 'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿŸ';
const ACCENTS_VERS = 'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyyY';
const MESSAGE_REFUS = 'ce prénom existe déjà, ajoutez une initiale';

function translate(s, de, vers) {
  let r = '';
  for (const c of s) {
    const i = de.indexOf(c);
    r += i >= 0 ? vers[i] : c;
  }
  return r;
}

// Même ordre que le SQL : translate, btrim, espaces répétés, lower.
function normaliserPrenom(p) {
  return translate(String(p == null ? '' : p), ACCENTS_DE, ACCENTS_VERS)
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

// employes : [{ id, nom, site_id, actif, compte_test }]
function controlerPrenom(prenom, employes) {
  const cle = normaliserPrenom(prenom);
  if (cle === '') return { ok: false, message: 'prénom vide', conflits: [] };
  const conflits = (employes || []).filter(
    (e) => (e.actif === true || e.compte_test === true) && normaliserPrenom(e.nom) === cle
  );
  return conflits.length
    ? { ok: false, message: MESSAGE_REFUS, conflits }
    : { ok: true, message: 'OK', conflits: [] };
}

module.exports = { ACCENTS_DE, ACCENTS_VERS, MESSAGE_REFUS, normaliserPrenom, controlerPrenom };
