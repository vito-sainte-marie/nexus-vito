// ============================================================
// NEXUS PULSE : espace « Pilotage » de la vue bureau (PULSE-07 D2, plan 5.5 et 5.7)
//
// Quatre liens vers les outils de pilotage (Cockpit, Brief NEXUS, Rapport NEXUS, Tempo), tirés du registre de navigation :
// libellé, destination, icône et phrase courte viennent du registre (aucun lien écrit ici, aucune dérive possible).
// Aucun chiffre, aucun contenu des pages cibles : l'accès seulement. Aucun réseau, aucune lecture de données.
// Le grisé suit les mécanismes de la page : « data-forfait="professional" » (forfait du site) et « data-brief-nexus="1" »
// (allocation de Brief NEXUS par site, brief_nexus_inclus), verrouillés par verrouillerNavForfait et verrouillerNavBriefNexus.
// ============================================================
(function (global) {
  'use strict';

  const IDS = ['mod-cockpit', 'mod-brief', 'mod-rapport', 'mod-tempo'];
  const TITRE = 'Pilotage';
  const MENTION_FORFAIT = 'Disponible avec le forfait Professional';
  const MENTION_BRIEF = "Brief NEXUS n'est pas inclus pour votre site";

  const echap = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Les modules de pilotage présents dans le registre et réservés à la gestion, dans l'ordre du plan.
  function entrees(registre) {
    if (!registre || typeof registre.parId !== 'function') return [];
    return IDS.map(id => registre.parId(id)).filter(m => m && m.acces === 'gestion' && m.href).map(m => ({
      id: m.id, libelle: m.libelle, desc: m.desc || '', href: m.href,
      professional: m.forfait === 'professional', brief: m.brief === true,
    }));
  }

  // HTML du panneau. « icone » : fonction id → balise d'icône officielle (vide si absente).
  function html(liste, icone) {
    if (!liste || !liste.length) return '';
    const lignes = liste.map(e => {
      const attrs = (e.professional ? ' data-forfait="professional"' : '') + (e.brief ? ' data-brief-nexus="1"' : '');
      const pict = typeof icone === 'function' ? (icone(e.id) || '') : '';
      return '<li><a class="pulse-pil-lien" href="' + echap(e.href) + '"' + attrs + '>'
        + '<span class="pulse-pil-icone" aria-hidden="true">' + pict + '</span>'
        + '<span class="pulse-pil-texte"><span class="pulse-pil-nom">' + echap(e.libelle) + '</span>'
        + (e.desc ? '<span class="pulse-pil-desc">' + echap(e.desc) + '</span>' : '') + '</span>'
        + '<span class="pulse-pil-chevron" aria-hidden="true">›</span></a></li>';
    }).join('');
    return '<div class="pulse-pil-titre">' + TITRE + '</div><ul class="pulse-pil-liste">' + lignes + '</ul>';
  }

  // Après le verrouillage de la page : un lien grisé porte la mention de son motif (nom accessible et info-bulle), comme ailleurs.
  function marquerVerrous(conteneur) {
    if (!conteneur || !conteneur.querySelectorAll) return 0;
    let n = 0;
    conteneur.querySelectorAll('a.locked-forfait').forEach(a => {
      const nom = (a.querySelector('.pulse-pil-nom') || a).textContent.trim();
      const mention = a.hasAttribute('data-brief-nexus') ? MENTION_BRIEF : MENTION_FORFAIT;
      a.setAttribute('aria-label', nom + ' : ' + mention); a.setAttribute('title', mention); a.setAttribute('aria-disabled', 'true'); n++;
    });
    return n;
  }

  global.NexusPulsePilotage = { IDS, TITRE, MENTION_FORFAIT, MENTION_BRIEF, entrees, html, marquerVerrous };
})(typeof window !== 'undefined' ? window : globalThis);
