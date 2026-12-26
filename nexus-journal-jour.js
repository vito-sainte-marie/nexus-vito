// NEXUS : nexus-journal-jour.js
// Journal (refonte du 26/12/2026, fiche docs/conception/journal-refonte-fiche.md, maquette
// docs/conception/maquettes/journal-refonte-2026-12-26.html). Logique PURE de la page : aucune lecture de base, aucun
// accès au DOM, aucun appel réseau. La page lit les six sources et appelle ce module pour tout le reste, de sorte que
// chaque règle (bornes du jour de la station, échappement, une voix par chiffre) soit éprouvée sur le code réel.
//
// Un calcul, une voix (référentiel 12.4) : le jour de la station vient de nexus-auth.js (nexusJourDansFuseau,
// nexusDecalerJour), injectés par l'appelant. Ce module n'a aucune seconde règle de fuseau : les bornes d'un jour
// sont cherchées en demandant à nexusJourDansFuseau quel jour il est, jamais en additionnant un décalage écrit en dur.
(function (global) {
  'use strict';

  // Remontée maximale de l'écran : 90 jours avant le jour de la station (limite d'écran, pas de purge : aucune table
  // du Journal n'est purgée, mesure de Guardian sur Test, 26/12/2026).
  var JOURS_MAX = 90;

  var CATEGORIES = [
    { id: 'tout', libelle: 'Tout' },
    { id: 'decision', libelle: 'Décisions' },
    { id: 'mission', libelle: 'Missions' },
    { id: 'pointage', libelle: 'Pointages' },
    { id: 'signal', libelle: 'Signaux traités' }
  ];
  var MOT_CATEGORIE = { decision: 'Décision', mission: 'Mission', pointage: 'Pointage', signal: 'Signal traité' };
  var VIDE_CATEGORIE = {
    decision: 'Aucune décision enregistrée ce jour',
    mission: 'Aucune mission terminée ce jour',
    pointage: 'Aucun pointage enregistré ce jour',
    signal: 'Aucun signal traité ce jour'
  };
  // Nom de chaque source dans le message « Source indisponible ».
  var NOM_SOURCE = {
    decision: 'décisions', mission: 'missions', pointage: 'pointages',
    caisse: 'écarts de caisse justifiés', rappel: 'rappels', equipe: 'noms de l\'équipe'
  };
  var LIBELLE_POINTAGE = { arrivee: 'arrivée', pause_debut: 'début de pause', pause_fin: 'reprise', depart: 'départ' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Une adresse n'est posée dans un href que si elle commence par https:// (jamais javascript:, data:, http:).
  function urlSure(u) {
    var s = String(u == null ? '' : u).trim();
    return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
  }
  function entierFr(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  // ---------------------------------------------------------------- jour de la station
  // Bornes [début inclus, fin exclue) du jour 'AAAA-MM-JJ' de la station, en instants UTC (ISO avec Z) : ce qu'il faut
  // pour lire une colonne timestamptz. outils = { jourDansFuseau, decalerJour } de nexus-auth.js.
  // Le premier instant d'un jour est cherché par bissection : l'heure d'été ou d'hiver et les fuseaux à demi-heure
  // sont portés par l'API de fuseaux, jamais par un décalage écrit ici. Rend null si le fuseau est inconnu.
  function premierInstant(jourISO, jourDansFuseau) {
    var p = jourISO.split('-').map(Number);
    var minuit = Date.UTC(p[0], p[1] - 1, p[2]);
    var lo = minuit - 15 * 3600000;   // à UTC+14 c'est la veille 23 h, à UTC-12 minuit plus 15 h est le jour même 3 h
    var hi = minuit + 15 * 3600000;
    var jLo = jourDansFuseau(new Date(lo)), jHi = jourDansFuseau(new Date(hi));
    if (!jLo || !jHi || !(jLo < jourISO) || !(jHi >= jourISO)) return null;
    while (hi - lo > 1) {
      var mid = lo + Math.floor((hi - lo) / 2);
      var j = jourDansFuseau(new Date(mid));
      if (j && j >= jourISO) hi = mid; else lo = mid;
    }
    return hi;
  }
  function bornesJourStation(jourISO, fuseau, outils) {
    if (!fuseau || !outils || typeof outils.jourDansFuseau !== 'function' || typeof outils.decalerJour !== 'function') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(jourISO || ''))) return null;
    var f = function (instant) { return outils.jourDansFuseau(instant, fuseau); };
    var a = premierInstant(jourISO, f);
    var b = premierInstant(outils.decalerJour(jourISO, 1), f);
    if (a == null || b == null) return null;
    return { debut: new Date(a).toISOString(), fin: new Date(b).toISOString() };
  }
  // 'HH:MM' d'un instant dans le fuseau de la station (jamais l'heure de l'appareil). Vide si l'instant est illisible.
  function heureStation(instant, fuseau) {
    if (!fuseau || !instant) return '';
    var d = instant instanceof Date ? instant : new Date(instant);
    if (isNaN(d.getTime())) return '';
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(d).reduce(function (a, x) { a[x.type] = x.value; return a; }, {});
      return p.hour + ':' + p.minute;
    } catch (e) { return ''; }
  }
  function ecartJours(aujourdhui, jour) {
    var a = aujourdhui.split('-').map(Number), j = jour.split('-').map(Number);
    return Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(j[0], j[1] - 1, j[2])) / 86400000);
  }
  function majuscule(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function libelleJour(jourISO) {
    var p = jourISO.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12));
    return {
      long: majuscule(new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(d)),
      court: majuscule(new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(d))
    };
  }
  function libelleRelatif(aujourdhui, jour) {
    var n = ecartJours(aujourdhui, jour);
    if (n === 0) return 'Aujourd\'hui';
    if (n === 1) return 'Hier';
    return 'Il y a ' + n + ' jours';
  }
  function jjmm(jourISO) { var p = String(jourISO).split('-'); return p[2] + '/' + p[1]; }

  // ---------------------------------------------------------------- mois de la station (ajout du 26/12/2026, page Capital)
  // Arithmétique pure sur 'AAAA-MM' : aucun objet Date local, donc le même résultat à tous les fuseaux et à toutes les heures de l'appareil.
  // Le mois d'un instant s'obtient en deux temps, comme le jour : nexusJourDansFuseau (jour de la station), puis moisDuJour.
  function moisDuJour(jourISO) {
    var m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(jourISO || ''));
    return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? m[1] + '-' + m[2] : null;
  }
  function moisPrecedent(moisISO) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(moisISO || ''));
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return null;
    var an = Number(m[1]), mm = Number(m[2]);
    if (mm === 1) { an -= 1; mm = 12; } else { mm -= 1; }
    return String(an).padStart(4, '0') + '-' + String(mm).padStart(2, '0');
  }
  // { long: 'décembre 2026', court: 'déc.', annee: '2026' } ; null si le mois est illisible.
  function libelleMois(moisISO) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(moisISO || ''));
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return null;
    var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 15, 12));
    return {
      long: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(d),
      court: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'short' }).format(d),
      annee: m[1]
    };
  }

  // ---------------------------------------------------------------- noms
  // equipe = { ok, parId: { id: { nom, actif } } }. Le nom d'un compte désactivé reste lu (« (compte désactivé) »,
  // discret) ; « Compte inconnu » seulement quand aucune ligne employees n'existe ; aucun autre libellé n'est inventé pour un compte.
  function nomHtml(id, equipe) {
    if (!equipe || equipe.ok === false) return '<b>Nom indisponible</b>';
    var e = id ? equipe.parId[id] : null;
    if (!e) return '<b>Compte inconnu</b>';
    var nom = e.nom && String(e.nom).trim() ? e.nom : 'Nom non renseigné';
    return '<b>' + esc(nom) + '</b>' + (e.actif === false ? ' <span class="desact">(compte désactivé)</span>' : '');
  }

  // ---------------------------------------------------------------- faits
  // d = { decisions, missions, pointages, caisse, rappels } : chacun { ok, rows }. Rend { evenements, indisponibles }.
  // Un fait = { type, heure, sujet (HTML déjà échappé), prefixe, valeur, meta (HTML déjà échappé) }.
  // Les champs venus de la base sont échappés ICI, une fois, avant d'entrer dans un fait.
  function construireEvenements(d, equipe, fuseau) {
    var evts = [], indispo = [];
    function source(nom, type, fabrique) {
      var s = d && d[nom];
      if (!s || s.ok !== true) { indispo.push(nom); return; }
      (s.rows || []).forEach(function (r) { var e = fabrique(r); if (e) { e.type = type; evts.push(e); } });
    }
    source('decisions', 'decision', function (r) {
      var exclusion = r.rule_id === 'EXCLUSION-MANUELLE';
      var reco = String(r.recommandation == null ? '' : r.recommandation);
      if (exclusion) {
        return { heure: heureStation(r.created_at, fuseau), prefixe: 'Produit exclu des recommandations : ', sujet: '<b>' + esc(r.article) + '</b>',
          valeur: '', meta: esc(reco.indexOf('—') !== -1 ? reco.split('—')[1].trim() : 'Sans commentaire') };
      }
      // Une baisse de chiffre d'affaires ne porte pas de « + » (lot 4a). Valeur ESTIMÉE : la décision n'est pas une mesure.
      var val = (r.rule_id === 'R2-BAISSE' ? '' : '+') + entierFr(r.impact_eur) + ' € estimés';
      return { heure: heureStation(r.created_at, fuseau), prefixe: 'Décision appliquée : ', sujet: '<b>' + esc(r.article) + '</b>',
        valeur: val, meta: esc('Règle ' + (r.rule_id == null ? '' : r.rule_id)) };
    });
    source('missions', 'mission', function (r) {
      // Auteur en texte simple (sans gras) sur la ligne d'auteur : même règle de noms que les pointages.
      var meta = nomHtml(r.employee_id, equipe).replace(/<b>|<\/b>/g, '');
      if (r.photo_fournie) {
        var u = urlSure(r.photo_url);
        meta += u ? ' · <a href="' + esc(u) + '" target="_blank" rel="noopener">Photo</a>' : ' · Photo fournie';
      }
      return { heure: String(r.heure || '').slice(0, 5), prefixe: 'Mission terminée : ', sujet: '<b>' + esc(r.titre) + '</b>',
        valeur: r.points == null ? '' : '+' + entierFr(r.points) + ' pts', meta: meta };
    });
    source('pointages', 'pointage', function (r) {
      var retard = r.type === 'arrivee' && r.retard_min > 0;
      // Le Journal n'analyse ni ne juge : la note de l'employé est ajoutée telle quelle au fait déjà enregistré.
      var meta = retard ? 'Retard enregistré' : '';
      if (retard && r.anomalie_signalee) meta += ' · Pointage contesté : « ' + esc(r.anomalie_signalee) + ' »';
      return { heure: String(r.heure || '').slice(0, 5), prefixe: '', sujet: nomHtml(r.employee_id, equipe) + ' : ' + esc(LIBELLE_POINTAGE[r.type] || r.type),
        valeur: retard ? '+' + entierFr(r.retard_min) + ' min' : '', meta: meta };
    });
    // Signaux traités : action humaine journalisée, jamais une résolution (« ne doit pas fermer artificiellement un risque métier »).
    source('caisse', 'signal', function (r) {
      var cible = (r.date ? jjmm(r.date) : '') + (r.quart ? ' · ' + r.quart : '');
      return { heure: heureStation(r.commentaire_le, fuseau), prefixe: 'Écart de caisse justifié : ', sujet: '<b>' + esc(cible) + '</b>',
        valeur: r.ecart_total == null ? '' : (r.ecart_total > 0 ? '+' : '') + entierFr(r.ecart_total) + ' €', meta: esc(r.commentaire || '') };
    });
    source('rappels', 'signal', function (r) {
      return { heure: heureStation(r.fait_le, fuseau), prefixe: 'Rappel marqué comme fait : ', sujet: '<b>' + esc(r.texte || '') + '</b>', valeur: '', meta: '' };
    });
    // Un seul ordre : du plus récent au plus ancien. À heure égale, l'ordre d'arrivée est conservé.
    var rang = evts.map(function (e, i) { return { e: e, i: i }; });
    rang.sort(function (a, b) { return (b.e.heure || '').localeCompare(a.e.heure || '') || a.i - b.i; });
    return { evenements: rang.map(function (x) { return x.e; }), indisponibles: indispo };
  }

  // Sources dont dépend chaque catégorie. Une catégorie dont une source manque est « Indisponible », jamais un nombre partiel.
  var SOURCES_CATEGORIE = { decision: ['decisions'], mission: ['missions'], pointage: ['pointages'], signal: ['caisse', 'rappels'] };
  var CLE_SOURCE = { decisions: 'decision', missions: 'mission', pointages: 'pointage', caisse: 'caisse', rappels: 'rappel' };
  // Compteurs : un nombre par catégorie = le nombre de faits listés sous ce filtre ; « Tout » = tous les faits listés (aucun total à part).
  function compteurs(res) {
    var c = { tout: res.evenements.length }, nd = {};
    ['decision', 'mission', 'pointage', 'signal'].forEach(function (cat) {
      var manque = SOURCES_CATEGORIE[cat].some(function (s) { return res.indisponibles.indexOf(s) !== -1; });
      nd[cat] = manque;
      c[cat] = manque ? null : res.evenements.filter(function (e) { return e.type === cat; }).length;
    });
    return { n: c, indisponible: nd };
  }
  function nomsIndisponibles(res, equipe) {
    var l = res.indisponibles.map(function (s) { return NOM_SOURCE[CLE_SOURCE[s]]; });
    if (equipe && equipe.ok === false) l.push(NOM_SOURCE.equipe);
    return l;
  }

  // ---------------------------------------------------------------- rendu (chaînes HTML, tout champ de base est déjà échappé)
  function htmlPuces(cpt, filtre) {
    return '<div class="puces" role="group" aria-label="Catégories de faits">' + CATEGORIES.map(function (c) {
      var nd = c.id !== 'tout' && cpt.indisponible[c.id];
      var corps = nd ? '<span class="n nd">Indisponible</span>' : '<span class="n">' + cpt.n[c.id] + '</span>';
      return '<button type="button" class="puce' + (c.id === 'tout' ? ' tout' : '') + '" data-filtre="' + c.id + '" aria-pressed="' + (filtre === c.id ? 'true' : 'false') + '">'
        + '<span class="lb">' + esc(c.libelle) + '</span>' + corps + '</button>';
    }).join('') + '</div>';
  }
  function htmlEvenement(e) {
    return '<div class="ev"><span class="h">' + esc(e.heure) + '</span><span class="f"><span class="c">' + esc(MOT_CATEGORIE[e.type]) + '</span>'
      + esc(e.prefixe) + e.sujet + '</span><span class="v">' + esc(e.valeur) + '</span>' + (e.meta ? '<span class="a">' + e.meta + '</span>' : '') + '</div>';
  }
  function htmlChrono(res, cpt, filtre, equipe) {
    var liste = filtre === 'tout' ? res.evenements : res.evenements.filter(function (e) { return e.type === filtre; });
    if (filtre !== 'tout' && cpt.indisponible[filtre]) {
      return '<div class="chrono"><div class="vide"><b>Source indisponible : ' + esc(nomsIndisponibles(res, equipe).join(', ')) + '. Rechargez la page.</b></div></div>';
    }
    if (!liste.length) {
      var rien = filtre === 'tout' ? (res.indisponibles.length ? 'Aucun fait à afficher pour les sources disponibles' : 'Aucun fait enregistré ce jour') : VIDE_CATEGORIE[filtre];
      return '<div class="chrono"><div class="vide"><b>' + esc(rien) + '</b></div></div>';
    }
    return '<div class="ordre">Du plus récent au plus ancien</div><div class="chrono">' + liste.map(htmlEvenement).join('') + '</div>';
  }
  function htmlNavigation(jour, aujourdhui, limite) {
    var l = libelleJour(jour), rel = libelleRelatif(aujourdhui, jour);
    var prec = jour <= limite, suiv = jour >= aujourdhui;
    return '<div class="nav"><button type="button" class="fl' + (prec ? ' off' : '') + '" data-nav="-1" aria-label="Jour précédent"' + (prec ? ' disabled' : '') + '>‹</button>'
      + '<div class="dt" aria-live="polite"><span class="long">' + esc(l.long) + '</span><span class="court">' + esc(l.court) + '</span><small>' + esc(rel) + '</small></div>'
      + '<button type="button" class="fl' + (suiv ? ' off' : '') + '" data-nav="1" aria-label="Jour suivant"' + (suiv ? ' disabled' : '') + '>›</button></div>'
      + '<div class="rel">' + esc(rel) + '</div>';
  }
  // Limite d'écran : sur le plus ancien jour affiché, le Journal dit jusqu'où il remonte (le bouton « précédent » est alors inactif).
  function htmlLimite(jour, limite) {
    return jour <= limite ? '<div class="nd-b">Le Journal remonte jusqu\'au ' + esc(jjmm(limite)) + '.</div>' : '';
  }
  function htmlBandeauSources(res, equipe) {
    var l = nomsIndisponibles(res, equipe);
    return l.length ? '<div class="nd-b"><b>Source indisponible :</b> ' + esc(l.join(', ')) + '. Rechargez la page. Les autres catégories sont affichées.</div>' : '';
  }
  function htmlSquelette() { return '<div class="sk l"></div><div class="sk l"></div><div class="sk l"></div><div class="sk l"></div><div class="sk l"></div>'; }
  var AIDE = '<details class="aide"><summary>Comment lire ce Journal</summary><p>Le Journal n\'analyse rien et ne juge rien. Il enregistre chaque fait avec son heure.</p></details>';

  var API = {
    JOURS_MAX: JOURS_MAX, CATEGORIES: CATEGORIES, esc: esc, urlSure: urlSure, entierFr: entierFr,
    moisDuJour: moisDuJour, moisPrecedent: moisPrecedent, libelleMois: libelleMois,
    bornesJourStation: bornesJourStation, heureStation: heureStation, libelleJour: libelleJour, libelleRelatif: libelleRelatif,
    nomHtml: nomHtml, construireEvenements: construireEvenements, compteurs: compteurs, nomsIndisponibles: nomsIndisponibles,
    htmlPuces: htmlPuces, htmlEvenement: htmlEvenement, htmlChrono: htmlChrono, htmlNavigation: htmlNavigation, htmlLimite: htmlLimite,
    htmlBandeauSources: htmlBandeauSources, htmlSquelette: htmlSquelette, AIDE: AIDE
  };
  global.NexusJournalJour = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
