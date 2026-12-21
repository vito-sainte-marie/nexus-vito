// Écran « Pages consultées » (SUIVI-PAGES-CONSULTEES, incrément 3 ; fiche docs/conception/suivi-pages-consultees-ecran-fiche.md).
// Lecture seule. Règle 12.4 : AUCUN calcul ici. Les jours, les pages, la dernière ouverture, la période et ses bornes viennent de la fonction de base
// suivi_pages_resume ; ce module les met en forme (dates dans le fuseau de la station) et les affiche. Aucune écriture, aucun export, aucune suppression.
// Tout le texte vient de NexusVocabPagesConsultees. Aucun tri : l'ordre alphabétique est celui de la fonction.
(function (global) {
  'use strict';
  const PERIODES = [7, 30, 90];
  const LIMITE_DETAIL = 100;
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Mise en forme seule : « 21/12, 07:42 » dans le fuseau de la station. Aucune comparaison, aucune soustraction.
  function dateCourte(iso, fuseau) {
    if (!iso) return '';
    try { return new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau || undefined, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(' ', ', '); } catch (e) { return ''; }
  }
  function dateJour(iso, fuseau) {
    if (!iso) return '';
    try { return new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau || undefined, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso)); } catch (e) { return ''; }
  }

  async function lireResume(client, site, jours) {
    try {
      const r = await client.rpc('suivi_pages_resume', { p_site: site, p_jours: jours });
      if (r.error || !r.data || !Array.isArray(r.data.personnes)) return { etat: 'erreur' };
      return { etat: 'ok', modele: r.data };
    } catch (e) { return { etat: 'erreur' }; }
  }

  // Détail d'une personne : lecture de lignes, sans agrégat. Les bornes sont celles de la fonction, passées telles quelles.
  async function lireDetail(client, modele, employeeId) {
    try {
      const r = await client.from('pages_consultees').select('page, vue_le').eq('site', modele.site).eq('employee_id', employeeId)
        .gte('vue_le', modele.borne_du).lt('vue_le', modele.borne_au).order('vue_le', { ascending: false }).limit(LIMITE_DETAIL);
      if (r.error || !Array.isArray(r.data)) return { etat: 'erreur' };
      return { etat: 'ok', lignes: r.data };
    } catch (e) { return { etat: 'erreur' }; }
  }

  function periodesHtml(L, actif) {
    return '<div class="pc-periodes" role="group" aria-label="' + esc(L.periode.groupe) + '">' + PERIODES.map(function (j) {
      return '<button type="button" class="pc-periode" data-jours="' + j + '" aria-pressed="' + (j === actif ? 'true' : 'false') + '">' + esc(L.periode[j]) + '</button>';
    }).join('') + '</div>';
  }

  function ligneHtml(L, p, fuseau, i) {
    const aucune = !p.jours;
    return '<li class="pc-ligne" data-employee="' + esc(p.employee_id) + '">'
      + '<div class="pc-ligne-tete"><span class="pc-nom">' + esc(p.nom) + '</span>'
      + (aucune ? '' : '<button type="button" class="pc-voir" aria-expanded="false" aria-controls="pc-detail-' + i + '" data-nom="' + esc(p.nom) + '">' + esc(L.ligne.voir) + '</button>') + '</div>'
      + '<p class="pc-valeurs">' + (aucune ? esc(L.ligne.aucune)
        : '<span class="pc-jours">' + esc(L.ligne.jours(p.jours)) + '</span><span class="pc-derniere">' + esc(L.ligne.derniere(dateCourte(p.derniere, fuseau))) + '</span>') + '</p>'
      + (aucune ? '' : '<div class="pc-detail" id="pc-detail-' + i + '" role="region" aria-label="' + esc(L.detail.region(p.nom)) + '" hidden></div>')
      + '</li>';
  }

  // Le corps de la page : période, phrases de portée, liste. États : vide (suivi non commencé ou période non couverte et personne), liste.
  function pageHtml(m, L) {
    const personnes = m.personnes;
    const sansRien = (m.ouvert === 0 && !m.couverte);
    let h = periodesHtml(L, m.jours) + '<section class="card pc-carte" aria-label="' + esc(L.sous) + '">';
    if (sansRien) {
      h += '<p class="pc-etat" data-etat-page="vide" role="status">' + esc(m.depuis ? L.vide(dateJour(m.depuis, m.fuseau)) : L.videSansLigne) + '</p>';
    } else {
      h += '<p class="pc-synthese">' + esc(L.synthese(m.ouvert, m.total, m.jours)) + '</p>';
    }
    h += '<p class="pc-portee">' + esc(L.portee) + '</p><p class="pc-portee">' + esc(L.minimum) + '</p>';
    if (!sansRien && !m.couverte && m.depuis) h += '<p class="pc-portee">' + esc(L.debut(dateJour(m.depuis, m.fuseau))) + '</p>';
    if (!sansRien) h += '<ul class="pc-liste">' + personnes.map(function (p, i) { return ligneHtml(L, p, m.fuseau, i); }).join('') + '</ul>';
    return h + '</section>';
  }

  function detailHtml(L, lecture, fuseau) {
    if (lecture.etat === 'erreur') return '<p class="pc-etat" role="status">' + esc(L.detail.erreur) + '</p>';
    if (!lecture.lignes.length) return '<p class="pc-etat">' + esc(L.detail.vide) + '</p>';
    return '<p class="pc-portee">' + esc(L.detail.limite) + '</p><ul class="pc-pages">' + lecture.lignes.map(function (l) {
      // Nom de l'écran tel que le menu le donne ; un identifiant inconnu reste affiché tel quel, en texte secondaire (jamais vide, jamais caché).
      var nom = (typeof L.libellePage === 'function') ? L.libellePage(l.page) : null;
      var page = nom ? '<span class="pc-page">' + esc(nom) + '</span>' : '<span class="pc-page pc-page--brut">' + esc(l.page) + '</span>';
      return '<li>' + page + '<span class="pc-quand">' + esc(dateCourte(l.vue_le, fuseau)) + '</span></li>';
    }).join('') + '</ul>';
  }

  function erreurHtml(L) {
    return '<div class="pc-erreur" data-etat-page="erreur" role="status"><p>' + esc(L.erreur) + '</p><button type="button" class="pc-btn" id="pcReessayer">' + esc(L.reessayer) + '</button></div>';
  }

  global.NexusPagesConsultees = { PERIODES: PERIODES, LIMITE_DETAIL: LIMITE_DETAIL, lireResume: lireResume, lireDetail: lireDetail, pageHtml: pageHtml, detailHtml: detailHtml, erreurHtml: erreurHtml, periodesHtml: periodesHtml, dateCourte: dateCourte, dateJour: dateJour };
})(typeof window !== 'undefined' ? window : globalThis);
