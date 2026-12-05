// ------------------------------------------------------------
// NEXUS : bouton « Mes objectifs » de Tempo et puce d'état de la page Objectifs (Brief v4, lot S2 ; fiche acceptée par Guardian 7440860002).
//
// Trois états, une seule règle (utilisée par le bouton et par la puce de la page) :
//   « Proposition à valider » (ambre) : une proposition ouverte existe pour l'année en cours ou la suivante ;
//   « Validés pour AAAA » (vert)      : sinon, l'objectif annuel officiel de l'année en cours existe ;
//   « Non définis » (gris)            : sinon.
// Le bouton n'existe que si objectif_habilite(site, 'lire') est vrai. Une lecture à l'ouverture, filtrée par site, aucune écriture.
// L'icône est le symbole de cible de la maquette, en trait 1,8 sur 24 px comme les symboles de Tempo (provisoire, jusqu'à l'icône officielle).
// ------------------------------------------------------------
(function (global) {
  'use strict';

  const ADRESSE = 'NEXUS-Objectifs-Station-v1.html#objectifs';
  const ICONE_SVG = '<svg class="ob-icone" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/></svg>';
  const CHEVRON_SVG = '<svg class="btn-obj-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6"/></svg>';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // lignes : [{ statut, horizon, periode_debut }] de station_objectifs pour le site. aujourdhui : AAAA-MM-JJ du jour de la station.
  function etatPuce(lignes, aujourdhui) {
    const annee = +String(aujourdhui || '').slice(0, 4);
    if (!(annee > 2000)) return { etat: 'inconnu', libelle: 'État indisponible', ton: 'gris', annee: null };
    const l = Array.isArray(lignes) ? lignes : [];
    const anneeDe = (o) => +String(o.periode_debut || '').slice(0, 4);
    if (l.some((o) => o && o.statut === 'propose' && (anneeDe(o) === annee || anneeDe(o) === annee + 1))) return { etat: 'a_valider', libelle: 'Proposition à valider', ton: 'ambre', annee };
    if (l.some((o) => o && o.statut === 'officiel' && o.horizon === 'annee' && String(o.periode_debut || '').slice(0, 10) === annee + '-01-01')) return { etat: 'valides', libelle: 'Validés pour ' + annee, ton: 'vert', annee };
    return { etat: 'non_definis', libelle: 'Non définis', ton: 'gris', annee };
  }

  // Lit le droit de lecture puis les lignes du site. Jamais d'exception : sans droit ou en erreur de droit, le bouton est absent.
  async function charger(client, site, aujourdhui) {
    if (!client || !site) return { visible: false };
    let droit = false;
    try { const r = await client.rpc('objectif_habilite', { p_site: site, p_droit: 'lire' }); droit = !r.error && r.data === true; } catch (e) { droit = false; }
    if (!droit) return { visible: false };
    try {
      const r = await client.from('station_objectifs').select('statut, horizon, periode_debut').eq('site', site).in('statut', ['propose', 'officiel']);
      if (r.error) return { visible: true, puce: { etat: 'inconnu', libelle: 'État indisponible', ton: 'gris', annee: null } };
      return { visible: true, puce: etatPuce(r.data, aujourdhui) };
    } catch (e) { return { visible: true, puce: { etat: 'inconnu', libelle: 'État indisponible', ton: 'gris', annee: null } }; }
  }

  function pastille(puce) { return '<span class="ob-puce" data-etat="' + esc(puce.etat) + '" data-ton="' + esc(puce.ton) + '"><span class="ob-point" aria-hidden="true"></span>' + esc(puce.libelle) + '</span>'; }

  // Gabarit du bouton de Tempo. Rien n'est rendu sans droit de lecture.
  function rendreBouton(etat) {
    if (!etat || !etat.visible) return '';
    return '<a class="btn-objectifs" id="btnObjectifs" href="' + ADRESSE + '" aria-label="Mes objectifs, ' + esc(etat.puce ? etat.puce.libelle : '') + '">' + ICONE_SVG +
      '<span class="btn-obj-texte"><span class="btn-obj-titre">Mes objectifs</span>' + (etat.puce ? '<span class="btn-obj-etat">' + pastille(etat.puce) + '</span>' : '') + '</span>' + CHEVRON_SVG + '</a>';
  }

  // Feuille de style commune (jetons --t-*, Jour et Nuit par les jetons ; aucune couleur en dur).
  const CSS = '.btn-objectifs{display:inline-flex; align-items:center; gap:10px; min-height:44px; padding:8px 14px; border-radius:12px; text-decoration:none; color:var(--t-text); background:color-mix(in srgb, var(--t-panel) 60%, transparent); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); border:1px solid color-mix(in srgb, var(--t-cyan) 38%, var(--t-line)); box-shadow:0 1px 2px rgba(0,0,0,.12); transition:transform .2s ease, box-shadow .2s ease;}' +
    '.btn-objectifs .ob-icone{color:var(--t-cyan); flex-shrink:0;}' +
    '.btn-objectifs:hover{transform:translateY(-2px); box-shadow:0 4px 12px rgba(0,0,0,.18), 0 0 0 3px color-mix(in srgb, var(--t-cyan) 14%, transparent);}' +
    '.btn-objectifs:focus-visible{outline:2px solid var(--t-cyan); outline-offset:2px;}' +
    '.btn-obj-chev{flex-shrink:0; color:var(--t-cyan); transition:transform .2s ease;} .btn-objectifs:hover .btn-obj-chev{transform:translateX(3px);}' +
    '.btn-obj-texte{display:flex; flex-direction:column; align-items:flex-start; line-height:1.25; min-width:0;}' +
    '.btn-obj-titre{font-size:13.5px; font-weight:600;}' +
    '.ob-puce{display:inline-flex; align-items:center; gap:6px; font-size:11.5px; color:var(--t-mid);}' +
    '.ob-point{width:8px; height:8px; border-radius:50%; background:var(--t-mid); flex-shrink:0;}' +
    '.ob-puce[data-ton="ambre"] .ob-point{background:var(--t-amber);} .ob-puce[data-ton="vert"] .ob-point{background:var(--t-green);}' +
    '@media (max-width:480px){.btn-obj-chev{display:none;}}' +
    '@media (prefers-reduced-motion:reduce){.btn-objectifs,.btn-obj-chev{transition:none;} .btn-objectifs:hover,.btn-objectifs:hover .btn-obj-chev{transform:none;}}';

  // Monte le bouton dans l'élément `hoteId` (Tempo : « titreLigne »). Jamais d'exception, n'attend rien d'autre dans la page, une seule lecture.
  async function monter(client, site, fuseau, hoteId) {
    try {
      const doc = global.document; const hote = doc && doc.getElementById(hoteId); if (!hote) return;
      const jour = new Date().toLocaleDateString('en-CA', fuseau ? { timeZone: fuseau } : { timeZone: 'UTC' });
      const html = rendreBouton(await charger(client, site, jour));
      if (!html) return;
      const st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
      hote.insertAdjacentHTML('beforeend', html);
    } catch (e) { /* le bouton est facultatif : la page ne dépend pas de lui */ }
  }

  global.NexusObjectifsBouton = { ADRESSE, ICONE_SVG, CSS, etatPuce, charger, pastille, rendreBouton, monter };
})(typeof window !== 'undefined' ? window : globalThis);
