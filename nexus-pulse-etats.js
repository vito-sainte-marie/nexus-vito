// ============================================================
// NEXUS PULSE : les six états en voix unique (PULSE-04 a, arbitrage A3)
//
// Pulse n'a AUCUN moteur de statut. Les états des six domaines sont ceux des
// secteurs de Brief, calculés par NexusSecteursMoteur.construireSecteurs sur
// les mêmes entrées. Ce module ne fait que :
//   1. ranger la liste des secteurs actifs de la station dans l'ordre du
//      catalogue, puis Équipe en sixième (elle n'a plus de constructeur
//      depuis Brief v4 lot A : affichée « Non noté », tel quel) ;
//   2. classer chaque statut en quatre familles pour la couleur ;
//   3. afficher le mot du moteur tel quel ; « Non mesuré » seulement quand le
//      secteur n'a pas pu être lu (jamais « tout va bien » par défaut).
// Le statut brut du moteur est conservé tel quel dans `statut` : c'est lui que
// l'épreuve compare à Brief.
//
// Aucune écriture, aucun accès au réseau, aucun DOM. Sans effet au chargement.
// ============================================================
(function (global) {
  'use strict';

  // Familles de statut. Tout statut absent de ces listes (« Maîtrise non mesurée »,
  // « Données insuffisantes », « Non évaluée », inconnu) va dans la famille neutre, jamais dans « ok » ;
  // son mot reste celui du moteur.
  const STATUTS_OK = ['Sous contrôle', 'En progression', 'Cible atteinte', 'Référence certifiée', 'Stable'];
  const STATUTS_ATTENTION = ['À confirmer', 'À relancer', 'À surveiller', 'Sous la cible', 'À actualiser'];
  const STATUTS_CORRIGER = ['À corriger', 'En repli'];

  const LIEN = {
    carburants: { href: 'NEXUS-Carburants-Pilotage-v1.html', libelle: 'Voir Carburants Performance' },
    commerce: { href: 'NEXUS-Produits-v1.html', libelle: 'Voir Produits' },
    marge: { href: 'NEXUS-Produits-v1.html', libelle: 'Voir Produits' },   // MODULES-RETRAIT : Scanner NEXUS retiré, l'écart de marge se lit dans Produits
    fdj: { href: 'NEXUS-FDJ-Analyse-v1.html', libelle: 'Voir FDJ Performance' },
    operations: { href: 'NEXUS-Verify-v1.html', libelle: 'Voir Verify' },
    equipe: { href: 'NEXUS-Resultats-Equipe-v1.html', libelle: 'Voir le détail équipe' },
  };
  const ORDRE = ['carburants', 'commerce', 'marge', 'fdj', 'operations', 'equipe'];
  const NOMS = { carburants: 'Carburants', commerce: 'Commerce', marge: 'Marge', fdj: 'FDJ', operations: 'Opérations', equipe: 'Équipe' };

  function classeStatut(statut) {
    if (STATUTS_OK.indexOf(statut) !== -1) return 'ok';
    if (STATUTS_ATTENTION.indexOf(statut) !== -1) return 'attention';
    if (STATUTS_CORRIGER.indexOf(statut) !== -1) return 'corriger';
    return 'non-mesure';
  }

  // Mot affiché : toujours le statut du moteur, tel quel, dès qu'il existe (Brief affiche le même mot).
  // « Non mesuré » est réservé au secteur qui n'a pas pu être lu (aucun statut).
  function libelleStatut(statut) {
    return statut ? statut : 'Non mesuré';
  }

  function jjmmaaaa(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] : null;
  }

  // secteurs : sortie de NexusSecteursMoteur.construireSecteurs (déjà calculée par l'appelant).
  // idsActifs : ids des secteurs actifs de la station, dans l'ordre du catalogue (NexusSecteursCatalogue).
  // options.equipeDetail : phrase de détail d'Équipe (déjà connue de la page, jamais calculée ici).
  // options.jourStation : 'AAAA-MM-JJ', pour dire « Données du jj/mm/aaaa » quand la donnée est plus ancienne.
  function etatsPulse(secteurs, idsActifs, options) {
    const opt = options || {};
    const parId = {};
    (secteurs || []).forEach(function (s) { if (s && s.id) parId[s.id] = s; });
    const ids = (idsActifs && idsActifs.length ? idsActifs : ORDRE).filter(function (id) { return ORDRE.indexOf(id) !== -1; });
    // Équipe n'est plus dans les secteurs de Brief (lot A) mais reste le sixième domaine de Pulse : « Non noté », en dernier.
    if (ids.indexOf('equipe') === -1) ids.push('equipe');
    return ids.map(function (id) {
      const lien = LIEN[id];
      const base = { cle: id, nom: NOMS[id], lien: lien.href, libelleLien: lien.libelle };
      if (id === 'equipe' && !parId.equipe) {
        // Décision du 27/11/2026 : Équipe n'est plus notée. Affichée telle quelle, jamais complétée.
        return Object.assign(base, { statut: 'Non noté', classe: 'non-mesure', libelle: 'Non noté', detail: opt.equipeDetail || 'Équipe n\'est pas notée.', donneesLe: null });
      }
      const s = parId[id];
      if (!s) {
        return Object.assign(base, { statut: null, classe: 'non-mesure', libelle: 'Non mesuré', detail: 'Ce domaine n\'a pas pu être lu pour le moment.', donneesLe: null });
      }
      const date = s.lecture && s.lecture.donnees ? s.lecture.donnees.date : null;
      const ancien = !!(date && opt.jourStation && date < opt.jourStation);
      // Lot 6 : la lecture des signaux de risque arrive après le premier écran ; tant qu'elle n'a pas répondu, la maîtrise de ces secteurs n'est ni dite
      // « non mesurée » ni rien d'autre : l'état est « en attente » (squelette), jamais un état faux.
      if (opt.enAttente && opt.enAttente.indexOf(id) !== -1) {
        return Object.assign(base, { statut: s.statut, classe: 'attente', libelle: 'Lecture en cours', detail: 'La maîtrise de ce domaine est en cours de lecture.', donneesLe: null });
      }
      let classe = classeStatut(s.statut), libelle = libelleStatut(s.statut);
      // Voix unique avec le Brief (14/12/2026) : le Brief lit trois choses d'un secteur (performance, maîtrise, fiabilité) dans `lecture`, Pulse ne lisait que le mot de statut.
      // Une anomalie confirmée ne se range jamais en « non mesuré » ni en « sain » ; une performance mesurée ne se dit jamais « non mesurée ».
      // Le statut du moteur (`statut`) reste celui du moteur, jamais recalculé ici.
      const lec = s.lecture || {};
      const mait = lec.maitrise || {}, perf = lec.performance || {};
      const anomalies = mait.etat === 'mesuree' && (mait.anomalies || []).length > 0;
      if (anomalies && (classe === 'ok' || classe === 'non-mesure')) { classe = 'attention'; libelle = 'Anomalie confirmée'; }
      else if (classe === 'non-mesure' && s.statut && perf.etat === 'mesuree') { classe = 'mesure'; libelle = 'Performance mesurée'; }
      return Object.assign(base, {
        statut: s.statut, classe, libelle,
        detail: s.detail || '', donneesLe: ancien ? jjmmaaaa(date) : null,
      });
    });
  }

  // ------------------------------------------------------------
  // PULSE-04 (b) : la phrase de synthèse (arbitrage A1, « synthèse honnête »).
  // Elle ne lit QUE les états déjà rendus (aucun statut recalculé) et ne dit
  // « Sans point de vigilance » que si tous les domaines notés sont mesurés et sains.
  // Équipe n'est pas notée par décision (27/11) : elle ne compte ni comme non mesurée ni comme saine.
  // Trois formes : 'sain', 'vigilance' (au moins un domaine à regarder ou à corriger), 'non-mesure'
  // (rien à regarder mais au moins un domaine non mesuré). Vigilance et non mesuré se cumulent dans la phrase.
  // ------------------------------------------------------------
  function listeNoms(noms) {
    if (noms.length <= 1) return noms.join('');
    return noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1];
  }
  function synthese(etats, indisponible) {
    if (indisponible || !etats || !etats.length) {
      return { forme: 'indisponible', texte: 'Les états par domaine sont indisponibles : aucune synthèse n\'est donnée.' };
    }
    const notes = etats.filter(function (e) { return e.cle !== 'equipe'; });
    const aCorriger = notes.filter(function (e) { return e.classe === 'corriger'; }).map(function (e) { return e.nom; });
    // Voix unique : une anomalie confirmée se dit comme le Brief (« Anomalie confirmée : Marge »), jamais rangée sous « À regarder ».
    const anomalies = notes.filter(function (e) { return e.classe === 'attention' && e.libelle === 'Anomalie confirmée'; }).map(function (e) { return e.nom; });
    const aRegarder = notes.filter(function (e) { return e.classe === 'attention' && e.libelle !== 'Anomalie confirmée'; }).map(function (e) { return e.nom; });
    const nonMesures = notes.filter(function (e) { return e.classe === 'non-mesure'; }).map(function (e) { return e.nom; });
    const enAttente = notes.filter(function (e) { return e.classe === 'attente'; }).map(function (e) { return e.nom; });
    const maitriseNon = notes.filter(function (e) { return e.classe === 'mesure'; }).map(function (e) { return e.nom; });
    const phrases = [];
    if (aCorriger.length) phrases.push('À corriger : ' + listeNoms(aCorriger) + '.');
    if (anomalies.length) phrases.push('Anomalie confirmée : ' + listeNoms(anomalies) + '.');
    if (aRegarder.length) phrases.push('À regarder : ' + listeNoms(aRegarder) + '.');
    if (nonMesures.length) phrases.push('Non mesuré : ' + listeNoms(nonMesures) + '.');
    if (enAttente.length) phrases.push('Lecture en cours : ' + listeNoms(enAttente) + '.');
    if (maitriseNon.length) phrases.push('Performance mesurée, sans statut : ' + listeNoms(maitriseNon) + '.');
    if (phrases.length) {
      return { forme: aCorriger.length || aRegarder.length || anomalies.length ? 'vigilance' : 'non-mesure', texte: phrases.join(' ') };
    }
    return { forme: 'sain', texte: 'Sans point de vigilance sur les domaines mesurés.' };
  }

  global.NexusPulseEtats = { synthese, etatsPulse, classeStatut, libelleStatut, STATUTS_OK, STATUTS_ATTENTION, STATUTS_CORRIGER, ORDRE };
})(typeof window !== 'undefined' ? window : globalThis);
