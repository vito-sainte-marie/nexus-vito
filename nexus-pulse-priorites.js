// ============================================================
// NEXUS PULSE : « Mes priorités » (PULSE-04 c, arbitrage A2, décisions du gérant du 13/12/2026)
//
// Remplace le compteur « N sujets ». Une liste de cinq lignes au plus, classée par NATURE :
//   1. risques avérés   : domaine à corriger, alerte d'inventaire critique ;
//   2. vigilance        : domaine à regarder ;
//   3. actions          : rappel, contrôle de caisse à valider, missions du jour, alertes d'inventaire, décisions à examiner ;
//   4. données          : domaine non mesuré, donnée plus ancienne que le jour de la station, lecture indisponible.
// Une ligne par nature de source, jamais deux comptages du même fait. Chaque ligne porte un lien vers une page qui existe.
// Une échéance n'est affichée que si la source en donne une (jamais inventée).
//
// Fonction pure : aucun réseau, aucun DOM, aucun statut recalculé (les états viennent de NexusPulseEtats).
// Une source dont la lecture a échoué (null) est dite « indisponible », jamais comptée comme « rien à faire ».
// ============================================================
(function (global) {
  'use strict';

  const MAX_LIGNES = 5;
  const NATURES = ['risque', 'vigilance', 'action', 'donnees'];
  const NOM_NATURE = { risque: 'Risque avéré', vigilance: 'Vigilance', action: 'Action', donnees: 'Données' };
  const NOTE_INVENTAIRE = 'Le contrôle s\'ouvre sur le quart du jour. Une alerte peut dater d\'un autre jour.';
  const BRIEF = { href: 'NEXUS-Brief-v1.html', libelle: 'Voir Brief' };
  const LIENS = {
    inventaire: { href: 'NEXUS-Inventaire-Manager-v1.html', libelle: 'Voir le contrôle inventaire' },
    // DIR-2 (b1) : le lien des alertes critiques dit la vérité : la page de contrôle ne lit aucun paramètre et s'ouvre sur le quart du jour.
    inventaireCritiques: { href: 'NEXUS-Inventaire-Manager-v1.html', libelle: 'Ouvrir le contrôle inventaire' },
    verify: { href: 'NEXUS-Verify-v1.html', libelle: 'Voir Verify' },
    missions: { href: 'NEXUS-Missions-v1.html', libelle: 'Voir Missions' },
    rappels: { href: 'NEXUS-Parametres-Rappels-v1.html', libelle: 'Voir les rappels' },
  };

  function pl(n, un, plusieurs) { return n > 1 ? plusieurs : un; }
  function liste(noms) { return noms.length <= 1 ? noms.join('') : noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1]; }
  function jjmm(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] : null; }
  function ajouterJours(iso, n) {
    const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
  }

  // entrees : { etats, jourStation, rappels, controlesAValider, missionsRestantes, alertesInv, alertesInvCritiques, nbDecisions }
  // Chaque source numérique vaut null quand sa lecture a échoué.
  function construirePriorites(entrees) {
    const e = entrees || {};
    const etats = (e.etats || []).filter(function (x) { return x.cle !== 'equipe'; }); // Équipe n'est pas notée par décision
    const lignes = [];
    const indispos = [];
    const ajouter = function (nature, domaine, texte, lien, echeance) {
      lignes.push({ nature: nature, natureLibelle: NOM_NATURE[nature], domaine: domaine, texte: texte, lien: lien.href, libelleLien: lien.libelle, echeance: echeance || null });
    };
    const lienDomaines = function (liste_) { return liste_.length === 1 ? { href: liste_[0].lien, libelle: liste_[0].libelleLien } : BRIEF; };

    // 1. Risques avérés
    const aCorriger = etats.filter(function (x) { return x.classe === 'corriger'; });
    if (aCorriger.length) ajouter('risque', liste(aCorriger.map(function (x) { return x.nom; })), liste(aCorriger.map(function (x) { return x.nom; })) + ' : à corriger.', lienDomaines(aCorriger));
    if (e.alertesInvCritiques > 0) { ajouter('risque', 'Inventaire', e.alertesInvCritiques + ' alerte' + pl(e.alertesInvCritiques, '', 's') + ' d\'inventaire critique' + pl(e.alertesInvCritiques, '', 's') + ' ouverte' + pl(e.alertesInvCritiques, '', 's') + ', tous jours confondus.', LIENS.inventaireCritiques); lignes[lignes.length - 1].note = NOTE_INVENTAIRE; }

    // 2. Vigilance
    const anomaliesConfirmees = etats.filter(function (x) { return x.classe === 'attention' && x.libelle === 'Anomalie confirmée'; });
    if (anomaliesConfirmees.length) ajouter('vigilance', liste(anomaliesConfirmees.map(function (x) { return x.nom; })), liste(anomaliesConfirmees.map(function (x) { return x.nom; })) + ' : anomalie confirmée.', lienDomaines(anomaliesConfirmees));
    // Recette de Guardian (7702840683) : tant qu'un domaine est « en attente » (la Marge), la liste provisoire réserve sa place par une ligne squelette, à son rang
    // (après les anomalies confirmées, avant les points à regarder). Sans elle, une ligne qui n'a pas sa place dans la composition finale (« Données », 176 px) entre dans
    // le plafond de cinq lignes, puis en sort à l'arrivée de la Marge : un saut de 131 px. Le squelette n'est jamais un résultat : le rendu le dessine en fantôme.
    const enAttente = etats.filter(function (x) { return x.classe === 'attente'; });
    if (enAttente.length) { ajouter('vigilance', liste(enAttente.map(function (x) { return x.nom; })), 'Lecture en cours : ' + liste(enAttente.map(function (x) { return x.nom; })) + '.', BRIEF); lignes[lignes.length - 1].attente = true; }
    const aRegarder = etats.filter(function (x) { return x.classe === 'attention' && x.libelle !== 'Anomalie confirmée'; });
    if (aRegarder.length) ajouter('vigilance', liste(aRegarder.map(function (x) { return x.nom; })), liste(aRegarder.map(function (x) { return x.nom; })) + ' : à regarder.', lienDomaines(aRegarder));

    // 3. Actions (une ligne par source)
    if (e.rappels === null) indispos.push('Rappels');
    else if (Array.isArray(e.rappels) && e.jourStation) {
      const jour = e.jourStation;
      const retard = e.rappels.filter(function (r) { return r.date_echeance && r.date_echeance < jour; });
      const proche = e.rappels.filter(function (r) { return r.date_echeance && r.date_echeance >= jour && r.date_echeance <= ajouterJours(jour, 7); });
      if (retard.length) {
        ajouter('action', 'Rappels', 'Rappel en retard : ' + retard[0].texte + (retard.length > 1 ? ' (et ' + (retard.length - 1) + ' autre' + pl(retard.length - 1, '', 's') + ')' : '') + '.', LIENS.rappels, jjmm(retard[0].date_echeance));
      } else if (proche.length) {
        ajouter('action', 'Rappels', 'Rappel : ' + proche[0].texte + (proche.length > 1 ? ' (et ' + (proche.length - 1) + ' autre' + pl(proche.length - 1, '', 's') + ' cette semaine)' : '') + '.', LIENS.rappels, jjmm(proche[0].date_echeance));
      }
    }
    if (e.controlesAValider === null) indispos.push('Contrôles de caisse');
    else if (e.controlesAValider > 0) ajouter('action', 'Verify', e.controlesAValider + ' contrôle' + pl(e.controlesAValider, '', 's') + ' de caisse à valider aujourd\'hui.', LIENS.verify);
    if (e.missionsRestantes === null) indispos.push('Missions');
    else if (e.missionsRestantes > 0) ajouter('action', 'Missions', e.missionsRestantes + ' mission' + pl(e.missionsRestantes, '', 's') + ' obligatoire' + pl(e.missionsRestantes, '', 's') + ' pas encore faite' + pl(e.missionsRestantes, '', 's') + ' aujourd\'hui.', LIENS.missions);
    if (e.alertesInv === null) indispos.push('Alertes d\'inventaire');
    else {
      const autres = (e.alertesInv || 0) - (e.alertesInvCritiques || 0);   // les critiques sont déjà dans les risques avérés
      // « autres » seulement quand la ligne des critiques est affichée juste au-dessus : sinon un lecteur croit à une contradiction (recette du 13/12).
      const mot = (e.alertesInvCritiques || 0) > 0 ? pl(autres, 'autre ', 'autres ') : '';
      if (autres > 0) ajouter('action', 'Inventaire', autres + ' ' + mot + 'alerte' + pl(autres, '', 's') + ' d\'inventaire ouverte' + pl(autres, '', 's') + '.', LIENS.inventaire);
    }
    if (e.nbDecisions > 0) {
      const plus = e.plafondDecisions && e.nbDecisions >= e.plafondDecisions ? ' ou plus' : '';   // la sélection du Conseiller est plafonnée : jamais un total inventé
      ajouter('action', 'Brief', e.nbDecisions + ' décision' + pl(e.nbDecisions, '', 's') + plus + ' à examiner dans Brief.', BRIEF);
    }

    // 4. Données indisponibles ou obsolètes
    const nonMesures = etats.filter(function (x) { return x.classe === 'non-mesure'; });
    if (nonMesures.length) ajouter('donnees', liste(nonMesures.map(function (x) { return x.nom; })), 'Non mesuré : ' + liste(nonMesures.map(function (x) { return x.nom; })) + '.', BRIEF);
    const anciens = etats.filter(function (x) { return x.donneesLe; });
    if (anciens.length) ajouter('donnees', liste(anciens.map(function (x) { return x.nom; })), 'Données plus anciennes : ' + anciens.map(function (x) { return x.nom + ' (' + x.donneesLe + ')'; }).join(', ') + '.', BRIEF);
    if (indispos.length) ajouter('donnees', liste(indispos), 'Lecture indisponible : ' + liste(indispos) + '.', BRIEF);

    const total = lignes.length;
    return {
      lignes: lignes.slice(0, MAX_LIGNES), total: total, tronque: total > MAX_LIGNES,
      vide: total === 0,
      texteVide: 'Aucune priorité identifiée sur les domaines mesurés.',
    };
  }

  // Badge « Urgent » du menu Rappels : rappels non faits, en retard, du jour ou du lendemain (la table `rappels` seule).
  // Un rappel sans échéance n'est jamais urgent. `jour` : 'AAAA-MM-JJ', le jour de la station.
  function compterRappelsUrgents(rappels, jour) {
    if (!Array.isArray(rappels) || !jour) return 0;
    const limite = ajouterJours(jour, 1);
    return rappels.filter(function (r) { return r && !r.fait && r.date_echeance && r.date_echeance <= limite; }).length;
  }

  global.NexusPulsePriorites = { compterRappelsUrgents, construirePriorites, MAX_LIGNES, NATURES, NOM_NATURE, LIENS };
})(typeof window !== 'undefined' ? window : globalThis);
