// ------------------------------------------------------------
// NEXUS — Boussole du Brief : trois lectures séparées, plus de note globale (lot A du Brief v4, fiche #392 § 17 et § 19, GO du gérant 04/12/2026).
//
//   1. Performance économique : le chiffre métier de chaque secteur, dans son unité, avec la couverture (« 4 secteurs sur 5 »).
//   2. Maîtrise opérationnelle : les anomalies confirmées, nommées, par secteur ; jamais diluées dans une moyenne.
//   3. Fiabilité des données : nombre de secteurs mesurés, date de chaque secteur, dimensions non mesurées nommées.
//
// Aucun calcul métier ici : ce module LIT le champ `lecture` que chaque constructeur de secteur pose (nexus-secteurs-moteur.js).
// Option B de la fiche (§ 17.1) : une dimension non mesurée ne compte ni 0 ni neutre, elle est nommée ; « sans objet » (le secteur n'a pas
// cette dimension par nature) reste distinct de « non mesurée » (attendue mais indisponible). Aucune tendance globale, aucune flèche de synthèse.
// ------------------------------------------------------------
(function (global) {
  function liste(noms) { return noms.length <= 1 ? noms.join('') : noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1]; }
  function pluriel(n, un, plusieurs) { return n + ' ' + (n > 1 ? plusieurs : un); }

  function construire(secteurs) {
    const tous = Array.isArray(secteurs) ? secteurs : [];
    const nom = s => s.label || s.nom || s.id;
    const lecture = s => s.lecture || { performance: { etat: 'non_mesuree' }, maitrise: { etat: 'non_mesuree' }, donnees: {} };

    // 1. Performance : seuls les secteurs qui ont une performance par nature comptent au dénominateur.
    const applicablesPerf = tous.filter(s => lecture(s).performance.etat !== 'sans_objet');
    const perfMesurees = applicablesPerf.filter(s => lecture(s).performance.etat === 'mesuree');
    const perfNon = applicablesPerf.filter(s => lecture(s).performance.etat !== 'mesuree');
    const perfLignes = perfMesurees.map(s => ({ secteur: s.id, nom: nom(s), texte: lecture(s).performance.texte }));
    const perfResume = perfMesurees.length
      ? pluriel(perfMesurees.length, 'secteur', 'secteurs') + ' sur ' + applicablesPerf.length + ' mesuré' + (perfMesurees.length > 1 ? 's' : '') + ' : ' + perfLignes.map(l => l.nom + ' ' + l.texte).join(' ; ') + '.'
        + (perfNon.length ? ' Non mesurée : ' + liste(perfNon.map(nom)) + '.' : '')
      : 'Aucune performance mesurée aujourd\'hui' + (applicablesPerf.length ? ' (0 secteur sur ' + applicablesPerf.length + ').' : '.');

    // 2. Maîtrise : les anomalies confirmées, nommées ; un secteur non contrôlé n'est jamais compté comme sain.
    const applicablesMait = tous.filter(s => lecture(s).maitrise.etat !== 'sans_objet');
    const controles = applicablesMait.filter(s => lecture(s).maitrise.etat === 'mesuree');
    const nonControles = applicablesMait.filter(s => lecture(s).maitrise.etat !== 'mesuree');
    const anomalies = [];
    controles.forEach(s => (lecture(s).maitrise.anomalies || []).forEach(a => anomalies.push({ secteur: s.id, nom: nom(s), texte: a.texte, nombre: a.nombre == null ? null : a.nombre, euros: a.euros == null ? null : a.euros })));
    const aConfirmer = [];
    controles.forEach(s => ((lecture(s).maitrise.aConfirmer) || []).forEach(x => aConfirmer.push(nom(s) + ' : ' + x)));
    const confTxt = aConfirmer.length ? ' À confirmer, non compté parmi les anomalies : ' + aConfirmer.join(' ; ') + '.' : '';
    let maitResume;
    if (anomalies.length) {
      maitResume = pluriel(anomalies.length, 'anomalie confirmée', 'anomalies confirmées') + ' : ' + anomalies.map(a => a.nom + ' : ' + a.texte).join(' ; ') + '.'
        + (nonControles.length ? ' Non contrôlé : ' + liste(nonControles.map(nom)) + '.' : '') + confTxt;
    } else if (controles.length) {
      maitResume = 'Aucune anomalie confirmée, contrôles faits sur ' + controles.length + ' des ' + applicablesMait.length + ' secteurs concernés.'
        + (nonControles.length ? ' Non contrôlé : ' + liste(nonControles.map(nom)) + '.' : '') + confTxt;
    } else {
      maitResume = 'Maîtrise non mesurée : aucun secteur contrôlé aujourd\'hui.';
    }

    // 3. Fiabilité : combien de secteurs sont mesurés, à quelle date, et quelles dimensions manquent.
    const mesures = tous.filter(s => s.confiance === 'RÉEL');
    const dates = tous.map(s => ({ secteur: s.id, nom: nom(s), date: lecture(s).donnees && lecture(s).donnees.date ? lecture(s).donnees.date : null, dateVentes: lecture(s).donnees && lecture(s).donnees.dateVentes ? lecture(s).donnees.dateVentes : null }));
    const nonMesurees = [];
    tous.forEach(s => {
      const l = lecture(s);
      if (l.performance.etat === 'non_mesuree') nonMesurees.push(nom(s) + ' : performance non mesurée');
      if (l.maitrise.etat === 'non_mesuree') nonMesurees.push(nom(s) + ' : maîtrise non mesurée');
    });
    const jj = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '/' + m[2] : null; };
    // R2-c : quand le chiffre affiché et le contrôle ont deux dates (Carburants), chacune est nommée.
    const datesTxt = dates.filter(d => d.date || d.dateVentes).map(d => (d.dateVentes ? d.nom + ' : ventes au ' + jj(d.dateVentes) + (d.date ? ', contrôle au ' + jj(d.date) : '') : d.nom + ' au ' + jj(d.date))).filter(t => !/ au null/.test(t));
    const sansDate = mesures.filter(s => !(lecture(s).donnees && lecture(s).donnees.date)).map(nom);
    if (sansDate.length) datesTxt.push(sansDate.join(', ') + ' : date non disponible');
    const fiabResume = pluriel(mesures.length, 'secteur', 'secteurs') + ' sur ' + tous.length + ' mesuré' + (mesures.length > 1 ? 's' : '') + '.'
      + (datesTxt.length ? ' Données : ' + datesTxt.join(', ') + '.' : '')
      + (nonMesurees.length ? ' ' + nonMesurees.join(' ; ') + '.' : ' Toutes les dimensions applicables sont mesurées.');

    // § 17.2 : quand une anomalie est confirmée, la Maîtrise vient en tête du Brief, avant la Performance ; sans anomalie, l'ordre habituel.
    const ordre = anomalies.length ? ['maitrise', 'performance', 'fiabilite'] : ['performance', 'maitrise', 'fiabilite'];
    return {
      ordre,
      performance: { lignes: perfLignes, mesures: perfMesurees.length, applicables: applicablesPerf.length, nonMesurees: perfNon.map(s => s.id), resume: perfResume },
      maitrise: { anomalies, aConfirmer, controles: controles.length, applicables: applicablesMait.length, nonControles: nonControles.map(s => s.id), resume: maitResume },
      fiabilite: { secteursMesures: mesures.length, totalSecteurs: tous.length, dates, dimensionsNonMesurees: nonMesurees, resume: fiabResume },
    };
  }

  global.NexusLecturesBrief = { construire };
})(typeof window !== 'undefined' ? window : globalThis);
