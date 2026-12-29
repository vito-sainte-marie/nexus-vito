// DIR-5a : formats français communs (nombres, pourcentages, euros, litres, dates, accords).
// Module PUR : aucun DOM, aucun réseau, aucune horloge, aucun Intl (le résultat ne dépend ni du navigateur ni de sa langue).
// Chargé avant les moteurs sur les pages non gelées ; aucune page ne l'appelle encore (lot DIR-5a). Les lots suivants migrent les écrans.
// Écriture retenue : virgule décimale, espace fine insécable (U+202F) entre les milliers, espace insécable (U+00A0) avant « % », « € » et « L ».
// Les deux espaces sont écrits en séquences d'échappement : le fichier ne contient aucun caractère insécable.
(function (global) {
  'use strict';

  const ESPACE_MILLIERS = '\u202f';
  const ESPACE_UNITE = '\u00a0';

  function estNombre(x) {
    return typeof x === 'number' && isFinite(x);
  }

  // Arrondi décimal sans le piège de la virgule flottante (1,005 donne 1,01, pas 1) ; l'arrondi est symétrique autour de zéro.
  function arrondir(x, decimales) {
    const signe = x < 0 ? -1 : 1;
    const bascule = Number(Math.round(Math.abs(x) + 'e' + decimales) + 'e-' + decimales);
    return signe * bascule;
  }

  function entierGroupe(chiffres) {
    let sortie = '';
    for (let i = 0; i < chiffres.length; i++) {
      if (i > 0 && (chiffres.length - i) % 3 === 0) sortie += ESPACE_MILLIERS;
      sortie += chiffres[i];
    }
    return sortie;
  }

  function decimalesValides(decimales, parDefaut) {
    return (typeof decimales === 'number' && decimales >= 0 && decimales <= 6 && Math.floor(decimales) === decimales) ? decimales : parDefaut;
  }

  // 1234.5, 1 -> « 1 234,5 » ; une entrée qui n'est pas un nombre fini donne une chaîne vide (l'appelant décide quoi afficher).
  function nombre(x, decimales) {
    if (!estNombre(x)) return '';
    const d = decimalesValides(decimales, 0);
    const v = arrondir(x, d);
    const texte = Math.abs(v).toFixed(d);
    const parties = texte.split('.');
    let sortie = entierGroupe(parties[0]) + (parties[1] ? ',' + parties[1] : '');
    if (v < 0) sortie = '-' + sortie;
    return sortie;
  }

  // x est déjà exprimé en points de pourcentage : 31.3 -> « 31,3 % ». Une décimale par défaut, comme les écrans actuels.
  function pourcent(x, decimales) {
    const n = nombre(x, decimalesValides(decimales, 1));
    return n === '' ? '' : n + ESPACE_UNITE + '%';
  }

  // Euros : deux décimales par défaut (« 12,50 € ») ; passer 0 pour des montants ronds.
  function euros(x, decimales) {
    const n = nombre(x, decimalesValides(decimales, 2));
    return n === '' ? '' : n + ESPACE_UNITE + '\u20ac';
  }

  // Litres : sans décimale par défaut (« 12 400 L »).
  function litres(x, decimales) {
    const n = nombre(x, decimalesValides(decimales, 0));
    return n === '' ? '' : n + ESPACE_UNITE + 'L';
  }

  // « AAAA-MM-JJ » (ou un horodatage ISO qui commence ainsi) -> « JJ/MM/AAAA ». Un jour qui n'existe pas au calendrier donne une chaîne vide.
  // Seule une chaîne est acceptée : un objet Date dépendrait du fuseau de l'appareil.
  function dateFr(iso) {
    if (typeof iso !== 'string') return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(iso);
    if (!m) return '';
    const a = Number(m[1]), mo = Number(m[2]), j = Number(m[3]);
    const joursDuMois = [31, ((a % 4 === 0 && a % 100 !== 0) || a % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (mo < 1 || mo > 12 || j < 1 || j > joursDuMois[mo - 1]) return '';
    return m[3] + '/' + m[2] + '/' + m[1];
  }

  // Accord français : le singulier vaut pour 0, 1 et tout nombre de valeur absolue inférieure à 2 (« 1,5 jour », « 0 jour »).
  // Le pluriel commence à 2. Une entrée qui n'est pas un nombre fini reste au singulier.
  function pluriel(n, un, plusieurs) {
    if (!estNombre(n)) return un;
    return Math.abs(n) >= 2 ? (plusieurs === undefined ? un + 's' : plusieurs) : un;
  }

  // « 3 jours », « 1,5 jour » : le nombre (une décimale au plus, sans zéro final) suivi du mot accordé.
  function quantite(n, un, plusieurs) {
    if (!estNombre(n)) return '';
    const arrondi = arrondir(n, 1);
    const texte = nombre(arrondi, Number.isInteger(arrondi) ? 0 : 1);
    return texte + ' ' + pluriel(arrondi, un, plusieurs);
  }

  global.NexusFormats = { nombre, pourcent, euros, litres, dateFr, pluriel, quantite };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusFormats;
})(typeof window !== 'undefined' ? window : globalThis);
