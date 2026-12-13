// ============================================================
// NEXUS PULSE : « Opérations en cours à la station » (PULSE-05, fiche acceptée par Guardian, 7676155993)
//
// Trois opérations ENREGISTRÉES comme inachevées, lues sur le serveur (jamais le localStorage d'un appareil) :
//   FDJ         : quart en brouillon d'un jour précédent (celui du jour est une saisie normale), sur deux jours au plus ;
//   Inventaire  : quart en ouverture, ouvert ou en clôture, d'aujourd'hui ou d'hier au jour de la station (au-delà, ce n'est
//                 pas une reprise mais une anomalie : elle ne s'affiche pas dans Pulse) ; quarts de simulation exclus ;
//   Dates courtes : tournée EN_COURS saisie depuis moins de 24 h.
// Station entière. Chaque ligne : domaine, depuis quand (heure de début au fuseau de la station), lien vers la page du module.
// Aucun nom d'employé. Aucune écriture. Une lecture en échec (null) est dite indisponible, jamais « rien en cours ».
//
// Fonction pure : aucun réseau, aucun DOM, aucune heure d'appareil (le fuseau et le jour de la station sont fournis).
// ============================================================
(function (global) {
  'use strict';

  const LIENS = {
    fdj: { href: 'NEXUS-FDJ-Manager-v1.html', libelle: 'Voir les brouillons FDJ' },
    inventaire: { href: 'NEXUS-Inventaire-Manager-v1.html', libelle: 'Voir l\'inventaire' },
    dates: { href: 'NEXUS-Dates-Courtes-Releve-v1.html', libelle: 'Voir la tournée' },
  };
  const STATUTS_INVENTAIRE = ['ouverture_en_cours', 'ouvert', 'cloture_en_cours'];
  const TITRE = 'Opérations en cours à la station';

  function pl(n, un, plusieurs) { return n > 1 ? plusieurs : un; }
  function ajouterJours(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function jjmm(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] : null; }

  // « depuis 14:05 » le jour de la station, « depuis le 12/12 à 14:05 » sinon. Sans fuseau : la date seule, jamais l'heure de l'appareil.
  function depuis(instantIso, jourStation, fuseau) {
    if (!instantIso) return null;
    if (!fuseau) return null;
    try {
      const f = new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      const p = {}; f.formatToParts(new Date(instantIso)).forEach(function (x) { p[x.type] = x.value; });
      const jour = p.year + '-' + p.month + '-' + p.day;
      const heure = p.hour + ':' + p.minute;
      return jour === jourStation ? 'depuis ' + heure : 'depuis le ' + p.day + '/' + p.month + ' à ' + heure;
    } catch (e) { return null; }
  }
  function plusAncien(lignes, champ) {
    return lignes.map(function (l) { return l[champ]; }).filter(Boolean).sort()[0] || null;
  }

  // entrees : { jourStation, fuseau, maintenantIso, fdj, inventaire, tournees } ; chaque source vaut null si sa lecture a échoué.
  function construireReprise(entrees) {
    const e = entrees || {};
    const jour = e.jourStation;
    const lignes = [];
    const indisponibles = [];
    if (!jour) return { titre: TITRE, lignes: [], indisponibles: ['Reprise'], vide: false };
    const ligne = function (domaine, texte, instant, lien) {
      lignes.push({ domaine: domaine, texte: texte, depuis: depuis(instant, jour, e.fuseau), lien: lien.href, libelleLien: lien.libelle });
    };

    if (e.fdj === null || e.fdj === undefined) indisponibles.push('FDJ');
    else {
      const borne = ajouterJours(jour, -2);
      const l = e.fdj.filter(function (s) { return s && s.statut === 'brouillon' && s.date && s.date < jour && s.date >= borne; });
      if (l.length) ligne('FDJ', l.length + ' quart' + pl(l.length, '', 's') + ' FDJ non transmis' + (l.length === 1 ? ' (' + jjmm(l[0].date) + ')' : '') + '.', plusAncien(l, 'ouvert_le') || plusAncien(l, 'created_at'), LIENS.fdj);
    }
    if (e.inventaire === null || e.inventaire === undefined) indisponibles.push('Inventaire');
    else {
      const borne = ajouterJours(jour, -1);
      const l = e.inventaire.filter(function (q) { return q && STATUTS_INVENTAIRE.indexOf(q.statut) !== -1 && !q.is_simulation && q.date && q.date >= borne && q.date <= jour; });
      if (l.length) ligne('Inventaire', l.length + ' quart' + pl(l.length, '', 's') + ' d\'inventaire en cours.', plusAncien(l, 'ouvert_le') || plusAncien(l, 'created_at'), LIENS.inventaire);
    }
    if (e.tournees === null || e.tournees === undefined) indisponibles.push('Dates courtes');
    else {
      const limite = e.maintenantIso ? new Date(new Date(e.maintenantIso).getTime() - 24 * 3600 * 1000).toISOString() : null;
      const l = e.tournees.filter(function (t) { return t && t.etat === 'EN_COURS' && t.saisi_le && limite && t.saisi_le > limite; });
      if (l.length) ligne('Dates courtes', l.length + ' tournée' + pl(l.length, '', 's') + ' de dates courtes en cours.', plusAncien(l, 'saisi_le'), LIENS.dates);
    }
    return { titre: TITRE, lignes: lignes, indisponibles: indisponibles, vide: !lignes.length && !indisponibles.length };
  }

  global.NexusPulseReprise = { construireReprise, depuis, LIENS, STATUTS_INVENTAIRE, TITRE };
})(typeof window !== 'undefined' ? window : globalThis);
