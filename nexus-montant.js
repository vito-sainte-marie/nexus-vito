// ------------------------------------------------------------
// NEXUS : composant unique des montants (`montantHtml`), extrait de NEXUS-Cockpit-v2.html sans changement de comportement.
// UNE définition, ici. Cockpit et Pilotage des achats la chargent ; aucune page n'en écrit de copie (épreuve test_cockpit_r3b_action_urgences_20261215.js).
// La mise en forme (classe `.mnt`) est dans nexus-montant.css. Module pur : aucun réseau, aucune lecture de base, aucun accès au DOM.
// ------------------------------------------------------------
(function (global) {
  'use strict';
  // Lot R3b : COMPOSANT UNIQUE des chiffres principaux (convention des montants du gérant, fiche du Design System commun) : une fonction de rendu, une classe CSS `.mnt`, aucune copie.
  // Partie entière en taille et graisse principales, centimes plus petits (`--text-mid`), € insécable solidaire, chiffres tabulaires. Centimes toujours conservés (« 120,00 € »).
  // Paramètres explicites (aucune valeur cachée) : `decimales` (2 pour un montant ; 3 pour un prix au litre), `sens` (neutre | favorable | defavorable, fourni par l'appelant à partir de la qualification :
  // JAMAIS déduit du signe), `infraCentime` (« < 0,01 € » pour un non nul inférieur au centime), `abrege` (« ≈ 1,23 M€ » ; Cockpit ne l'active JAMAIS). Valeur exacte en bulle (survol, clavier, toucher) dès que l'affichage diffère de la valeur.
  // Absent (rien reçu) et invalide (reçu, mais pas un nombre) sont deux états distincts (data-etat), au rendu visuel identique (« — »).
  // La valeur reçue est celle de la source : rendu seulement, aucun nombre n'est renvoyé, aucune comparaison ni agrégation ne passe par ici.
  // JAMAIS appliqué dans un conteneur data-texte-moteur (phrases des moteurs : une seule taille, format de texteFr).
  const montantHtml = (v, o) => {
    const opt = o || {}, dec = opt.decimales;
    if (!(dec >= 0 && dec <= 6)) throw new Error('montantHtml : « decimales » est obligatoire (0 à 6)');
    const fmt = (x, d) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
    if (v === null || v === undefined || v === '') return '<span class="mnt mnt-nd" data-etat="absent" role="text" aria-label="montant non disponible">—</span>';
    const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\s*-?\d+(?:[.,]\d+)?\s*$/.test(v) ? Number(v.replace(',', '.')) : NaN);
    if (!isFinite(n)) return '<span class="mnt mnt-nd" data-etat="invalide" role="text" aria-label="montant non disponible">—</span>';
    const abs = Math.abs(n), sens = opt.sens === 'favorable' || opt.sens === 'defavorable' ? opt.sens : 'neutre';
    const texteFmt = fmt(abs, dec), nul = !/[1-9]/.test(texteFmt), neg = n < 0 && !nul;
    const exact = (neg ? '−' : '') + fmt(abs, Math.max(dec, 2)) + ' €';
    const attrs = ' data-sens="' + sens + '"';
    const enrobe = (cls, etat, corps, lib, bulle) => '<span class="mnt' + cls + '" data-etat="' + etat + '"' + attrs + (bulle ? ' tabindex="0" data-valeur-exacte="' + bulle + '"' : '') + ' role="text" aria-label="' + lib + '">' + corps + '</span>' + (bulle ? '<span class="mnt-bulle" role="status" hidden>Valeur exacte : ' + bulle + '</span>' : '');
    if (opt.infraCentime && abs > 0 && abs < Math.pow(10, -dec)) {
      const seuil = fmt(Math.pow(10, -dec), dec);
      return enrobe(' mnt-approche', 'infra-centime', '<span class="mnt-dev">&lt; </span><span class="mnt-ent">' + seuil.split(',')[0] + '</span><span class="mnt-dec">' + (seuil.indexOf(',') >= 0 ? ',' + seuil.split(',')[1] : '') + '</span><span class="mnt-dev"> €</span>', 'moins de ' + seuil + ' €', fmt(abs, 6).replace(/0+$/, '').replace(/,$/, '') + ' €');
    }
    if (opt.abrege && abs >= 1e6) {
      const m = fmt(abs / 1e6, 2), parts = m.split(',');
      return enrobe(' mnt-approche', 'abrege', '<span class="mnt-dev">≈ </span><span class="mnt-ent">' + (neg ? '−' : '') + parts[0] + '</span><span class="mnt-dec">,' + parts[1] + '</span><span class="mnt-dev"> M€</span>', 'environ ' + (neg ? 'moins ' : '') + m + ' million d\'euros', exact);
    }
    const parts = texteFmt.split(',');
    const lib = (neg ? '−' : '') + texteFmt + ' €';
    return enrobe(neg ? ' mnt-neg' : '', 'valeur', '<span class="mnt-ent">' + (neg ? '−' : '') + parts[0].replace(/\u202f/g, '\u202f<wbr>') + '</span>' + (parts.length > 1 ? '<span class="mnt-dec">,' + parts[1] + '</span>' : '') + '<span class="mnt-dev"> €</span>', lib, '');
  };
  global.montantHtml = montantHtml;
  global.NexusMontant = { html: montantHtml };
})(typeof window !== 'undefined' ? window : globalThis);
