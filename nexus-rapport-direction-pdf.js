// ------------------------------------------------------------
// NEXUS — Rapport de direction, pages produites par RP-1a (#409, fiche 7657516776, décisions 7657623023).
//
// Ce fichier MET EN PAGE, il ne calcule rien. Chaque chiffre vient de NexusRapportMensuel (lecture des résultats officiels,
// évolution calculée une seule fois). Une valeur absente s'écrit « non mesuré » avec sa raison, jamais zéro. Aucun moteur de
// mise en page n'est dupliqué : tout passe par le ConstructeurRapport de nexus-pdf-moteur.js (tableau à en-tête répété, sections
// numérotées, sommaire).
// Pages : couverture, sommaire, 1 Évolution globale, 2 Ventes HT par taux de TVA, 3 Carburant, 4 Catégories boutique,
// 5 Annexes (méthodes, sources, lignes non mesurées, dates des données). La conclusion, les pistes, la projection et le plan
// d'actions sont le lot RP-1c ; la FDJ et les tickets (transactions, panier moyen) sont inscrits en annexe, non mesurés.
// ------------------------------------------------------------
(function (global) {
  const MOIS_AFFICHES = 6;
  const TAILLE_TABLEAU = 8; // six mois côte à côte en portrait : « non mesuré » et « 101 300 € » tiennent sur une ligne
  // Espace insécable (Latin-1, acceptée par WinAnsi) : un montant et son unité ne se coupent jamais en fin de ligne dans une colonne étroite.
  const NBSP = '\u00a0';

  function entierEspaces(v) {
    const s = String(Math.round(Math.abs(v)));
    return (v < 0 ? '-' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  }
  function decimale(v, n) { return Math.abs(v).toFixed(n).replace('.', ','); }

  // Valeur d'une cellule telle qu'écrite dans le tableau. Ne calcule rien : mise en forme seulement.
  function formater(valeur, unite) {
    if (valeur === null || valeur === undefined) return 'non mesuré';
    if (unite === '%') return (valeur < 0 ? '-' : '') + decimale(valeur, 1) + NBSP + '%';
    if (unite === '€') return entierEspaces(valeur) + NBSP + '€';
    if (unite === 'L') return entierEspaces(valeur) + NBSP + 'L';
    return entierEspaces(valeur);
  }
  // Couverture d'une cellule partielle : « partiel 21/30 » (jours couverts), « partiel 3/4 q » (quarts validés), ou « partiel » seul.
  function suffixePartiel(c) {
    // Jours tous couverts mais ligne partielle pour une autre raison (CA sans taux de TVA) : « partiel » seul, jamais « partiel 30/30 ».
    const ok = c.joursCouverts !== null && c.joursCouverts !== undefined && c.joursDuMois && !(c.couvertureUnite !== 'quarts' && c.joursCouverts >= c.joursDuMois);
    return 'partiel' + (ok ? NBSP + c.joursCouverts + '/' + c.joursDuMois + (c.couvertureUnite === 'quarts' ? NBSP + 'quarts' : '') : '');
  }
  // sansPartiel : la couverture est déjà écrite une fois dans l'en-tête de la colonne. Sinon « partiel » reste toujours sur sa propre ligne.
  function texteCellule(c, options) {
    if (c && c.etat === 'absente') return 'absente';
    if (!c || c.valeur === null || c.valeur === undefined) return 'non mesuré';
    const base = formater(c.valeur, c.unite);
    if (!c.partiel || (options && options.sansPartiel)) return base;
    return base + '\n' + suffixePartiel(c);
  }

  // Deuxième ligne de la couverture : quels mois sont complets, lequel est partiel. Les mois d'une même année partagent l'année
  // (« juillet, août 2026 ») ; un seul mois complet se dit « Dernier mois complet : août 2026 ».
  function moisCouverture(M, mensuel) {
    const partiels = new Set(mensuel.moisPartiels || []);
    const lus = (mensuel.lectures || []).filter(l => l.etat === 'ok');
    const complets = lus.map(l => l.mois).filter(m => !partiels.has(m));
    const groupes = [];
    complets.forEach(m => {
      const lib = M.libelleMois(m) || m, i = lib.lastIndexOf(' ');
      const nom = i > -1 ? lib.slice(0, i) : lib, an = i > -1 ? lib.slice(i + 1) : '';
      const g = groupes[groupes.length - 1];
      if (g && g.an === an) g.noms.push(nom); else groupes.push({ an, noms: [nom] });
    });
    const textePartiels = Array.from(partiels).map(m => M.libelleMois(m)).filter(Boolean).join(', ');
    let t;
    if (!complets.length) t = 'Aucun mois complet publié';
    else if (complets.length === 1) t = 'Dernier mois complet : ' + M.libelleMois(complets[0]);
    else t = 'Mois complets publiés : ' + groupes.map(g => g.noms.join(', ') + (g.an ? ' ' + g.an : '')).join(', ');
    return t + (textePartiels ? ' · Mois partiel' + (partiels.size > 1 ? 's' : '') + ' : ' + textePartiels : '');
  }

  function colonnes(mois, M, communs) {
    const nb = mois.length;
    const part = 0.70 / Math.max(nb, 1);
    const cols = [{ cle: 'libelle', label: 'Indicateur', largeur: 0.17 }];
    mois.forEach((m, i) => cols.push({ cle: 'm' + i, label: M.libelleMois(m, true) + (communs && communs[i] ? '\n' + communs[i] : ''), largeur: part, align: 'droite' }));
    cols.push({ cle: 'evo', label: 'Évolution', largeur: 0.13, align: 'droite' });
    return cols;
  }
  // Quand toutes les lignes mesurées d'un tableau ont la MÊME couverture partielle pour un mois, elle s'écrit une seule fois dans l'en-tête.
  function couverturesCommunes(lignes, mois) {
    return mois.map(m => {
      const cs = lignes.map(l => (l.mois || []).find(x => x.mois === m)).filter(x => x && x.valeur !== null && x.valeur !== undefined);
      if (cs.length < 2 || !cs.every(x => x.partiel)) return null;
      const t = suffixePartiel(cs[0]);
      return cs.every(x => suffixePartiel(x) === t) ? t : null;
    });
  }
  function lignesTableau(lignes, mois, M, communs) {
    return lignes.map(l => {
      const o = { libelle: l.libelle };
      mois.forEach((m, i) => { const c = (l.mois || []).find(x => x.mois === m); o['m' + i] = texteCellule(c, { sansPartiel: !!(communs && communs[i]) }); });
      o.evo = M.phraseEvolution(l.evolution);
      return o;
    });
  }
  // Tableau « indicateurs x mois » : couverture commune en en-tête, lignes supplémentaires éventuelles, puis la note des mois comparés.
  function tableauMois(c, lignes, mois, M, options) {
    const o = options || {};
    const communs = couverturesCommunes(lignes, mois);
    c.tableau(colonnes(mois, M, communs), lignesTableau(lignes, mois, M, communs).concat(o.extra || []), { taille: TAILLE_TABLEAU });
    const note = noteEvolution(lignes, M);
    if (note) c.paragraphe(note, { taille: 8, couleur: global.NexusPdfMoteur.COULEUR.texteDim });
  }
  // Les mois comparés par la colonne « Évolution » : « nov. 26 / oct. 26 » = mois récent / mois de référence.
  function noteEvolution(lignes, M) {
    const paires = [];
    lignes.forEach(l => {
      const e = l.evolution;
      if (!e || e.etat !== 'mesure' || !e.de || !e.a) return;
      const t = M.libelleMois(e.a, true) + ' / ' + M.libelleMois(e.de, true);
      const g = paires.find(x => x.t === t);
      if (g) g.noms.push(l.libelle); else paires.push({ t, noms: [l.libelle] });
    });
    if (!paires.length) return '';
    if (paires.length === 1) return 'Évolution : ' + paires[0].t + ' (dernier mois complet contre le mois complet précédent).';
    return 'Évolution : ' + paires.map(g => g.noms.join(', ') + ' ' + g.t).join(' ; ') + '.';
  }
  // Raison d'un mois partiel quand elle n'est pas un nombre de jours (FDJ : mois en cours, quarts non validés).
  function notePartielsFdj(fdj, M) {
    const lignes = [];
    (fdj && fdj.mois || []).forEach(x => {
      if (!x || !x.partiel || x.valeur === null) return;
      const raisons = [];
      if (x.moisEnCours) raisons.push('mois en cours');
      if (x.quartsNonValides) raisons.push((x.quartsValides) + ' quarts validés sur ' + x.quarts);
      if (raisons.length) lignes.push(M.libelleMois(x.mois) + ' : ' + raisons.join(', '));
    });
    return lignes.length ? 'Partiel, ' + lignes.join(' ; ') + '.' : '';
  }
  // Bons clients en compte (piste) : la raison de chaque mois partiel, lue dans le résultat officiel (jours, quarts, mois en cours).
  function noteBons(ligne, M) {
    const lignes = [];
    ((ligne && ligne.mois) || []).forEach(x => {
      if (x && x.partiel && x.valeur !== null && x.raisonPartiel) lignes.push((M.libelleMois(x.mois) || x.mois) + ' : ' + x.raisonPartiel);
    });
    return lignes.length ? 'Bons clients en compte (piste), partiel : ' + lignes.join(' ; ') + '. Un mois n\'est complet que s\'il est terminé, couvert tous les jours et tous ses quarts validés.' : '';
  }
  // RP-1c : conclusion, pistes, plan d'actions, projection. `r` vient de NexusRapportDirectionRp1c.construire : chaque ligne reprend un champ
  // déjà affiché par le Brief ; rien n'est écrit ici que le moteur ou l'écran n'ait déjà dit. Une rubrique vide n'est pas écrite.
  // Le motif d'un signal commence souvent par le libellé de son statut : ne l'imprimer qu'une fois.
  function ligneRisque(x) {
    const motif = x.motif || '', st = x.statut || '';
    const redit = st && motif.toLowerCase().indexOf(st.toLowerCase()) === 0;
    if (redit) return [x.entete, motif].filter(Boolean).join(' · ');
    return [x.entete, st].filter(Boolean).join(' · ') + (motif ? ' : ' + motif : '');
  }
  function dessinerRp1c(c, r) {
    const dim = global.NexusPdfMoteur.COULEUR.texteDim;
    const le = r.genereLe ? ' le ' + r.genereLe : '';
    c.sectionNumerotee('Conclusion et pistes');
    c.paragraphe('Établi' + le + ', d\'après l\'ordre de l\'écran du Brief à cet instant.', { taille: 8.5, couleur: dim });
    if (r.conclusion.length) {
      c.sousTitre('Conclusion');
      r.conclusion.forEach(x => c.paragraphe(x.texte, { taille: 9.5 }));
    }
    if (r.pistes.length || r.aucuneDecision) c.sousTitre('Pistes');
    if (r.aucuneDecision) c.paragraphe(r.aucuneDecision, { taille: 9.5 }); // phrase de l'écran, jamais écrite ici sans décision vide
    r.pistes.forEach((p, i) => {
      if (i > 0) c.espace(6);
      c.assurerEspace(70);
      c.sousTitre('Piste ' + (i + 1) + (p.moteur ? ' · ' + p.moteur : ''), { taille: 10, couleur: global.NexusPdfMoteur.COULEUR.texte });
      if (p.observe) c.ligneCle('Ce que le Brief observe', p.observe);
      if (p.compte) c.ligneCle('Pourquoi cela compte', p.compte);
      if (p.manque) c.ligneCle('Ce qui manque pour confirmer', p.manque);
      if (p.confiance) c.ligneCle('Niveau de confiance', String(p.confiance).toLowerCase());
    });

    const aPlan = r.plan.some(h => h.actions.length || h.risques.length) || r.sansMesure.length;
    if (aPlan) {
      c.sectionNumerotee('Plan d\'actions');
      c.paragraphe('Plan établi' + le + ' : chaque rubrique reprend le moment d\'agir indiqué par le Brief pour la décision, ou l\'urgence du risque.', { taille: 8.5, couleur: dim });
      r.plan.forEach(h => {
        if (!h.actions.length && !h.risques.length) return;
        c.sousTitre(h.horizon);
        h.actions.forEach(a => c.paragraphe('• ' + a.texte + (a.moteur ? ' (' + a.moteur + ')' : ''), { taille: 9 }));
        h.risques.forEach(x => {
          c.paragraphe('• ' + ligneRisque(x), { taille: 9 });
          if (x.action) c.paragraphe('Action recommandée : ' + x.action, { taille: 8.5, couleur: dim });
        });
      });
      if (r.sansMesure.length) {
        c.sousTitre('Signaux sans mesure récente');
        r.sansMesure.forEach(x => {
          c.paragraphe('• ' + ligneRisque(x), { taille: 9 });
          if (x.action) c.paragraphe('Action recommandée : ' + x.action, { taille: 8.5, couleur: dim });
        });
      }
    }

    if (!r.projection && r.potentielSeul) {
      c.sectionNumerotee('Potentiel');
      c.paragraphe(r.potentielSeul.texte, { taille: 9 });
    }

    if (r.projection) {
      c.sectionNumerotee('Projection et potentiel');
      c.paragraphe('Objectifs de la station lus' + le + ' ; fin de période : 31 décembre ' + r.projection.annee + '. Une prévision n\'est jamais une promesse.', { taille: 8.5, couleur: dim });
      r.projection.lignes.forEach(l => {
        c.assurerEspace(50);
        if (l.valeur) c.ligneCle(l.titre, l.valeur);
        if (l.prevision) c.paragraphe(l.prevision, { taille: 9 });
      });
      if (r.projection.potentiel) {
        c.sousTitre('Potentiel');
        c.paragraphe(r.projection.potentiel.texte, { taille: 9 });
      }
    }
  }
  function derniers(mois) { return mois.slice(Math.max(0, mois.length - MOIS_AFFICHES)); }

  // d : { M (NexusRapportMensuel), nomStation, mensuel (construire), carburant (construireCarburant ou null), dateDonnees 'jj/mm/aaaa', genereLe }
  function dessiner(c, d) {
    const M = d.M, mensuel = d.mensuel, carb = d.carburant;
    const mois = derniers(mensuel.mois.length ? mensuel.mois : (carb ? carb.mois : []));
    const moisLib = mois.map(m => M.libelleMois(m)).filter(Boolean);
    const periode = mois.length ? 'De ' + moisLib[0] + ' à ' + moisLib[moisLib.length - 1] : 'Aucun mois publié';
    const partiels = (mensuel.moisPartiels || []).map(m => M.libelleMois(m));

    c.pageDeGarde({
      titre: 'RAPPORT DE DIRECTION',
      nomEntreprise: d.nomStation || 'Station',
      periodeLabel: periode,
      periodeBornes: ['Données au ' + (d.dateDonnees || 'date inconnue'), moisCouverture(M, mensuel)],
      accroche: 'Résultats par mois civil',
      sousAccroche: 'Chaque chiffre est un résultat officiel publié par NEXUS.',
      mentionBas: 'Généré le ' + (d.genereLe || '') + ' · Confidentiel, usage de la direction'
    });
    c._nouvellePage();
    c.reserverSommaire();

    // ---- Synthèse de direction : la synthèse du Brief (dessinée par l'appelant), sans numéro ----------------------------------------
    if (typeof d.synthese === 'function') {
      c.sectionNumerotee('Situation opérationnelle au ' + (d.dateDonnees || 'date inconnue'), { numerote: false });
      d.synthese(c, { rapport: true });
    }

    // ---- 1. Évolution globale ------------------------------------------------------------------------------------------------
    c.sectionNumerotee('Évolution globale');
    c.paragraphe('Une colonne par mois civil observé. Un mois dont tous les jours ne sont pas couverts est marqué « partiel » avec ses jours mesurés. L\'évolution compare le dernier mois complet au mois complet qui le précède.');
    if (mensuel.accesRefuse) c.bandeau('Lecture réservée aux managers et au gérant : les résultats de la boutique ne sont pas affichés.');
    c.sousTitre('Boutique');
    const boutique = mensuel.boutique.concat(mensuel.sansSource.map(l => Object.assign({}, l, { mois: mois.map(m => ({ mois: m, valeur: null })) })));
    tableauMois(c, boutique, mois, M);
    const nb = noteBons(boutique.find(l => l.id === 'achats_compte'), M);
    if (nb) c.paragraphe(nb, { taille: 8, couleur: global.NexusPdfMoteur.COULEUR.texteDim });
    if (carb || d.fdj) {
      c.sousTitre('Carburant et FDJ');
      const lignesCF = [];
      if (carb) lignesCF.push(Object.assign({}, carb.total, { libelle: 'Volume carburant (litres)' }));
      if (d.fdj) lignesCF.push(d.fdj);
      tableauMois(c, lignesCF, mois, M);
    }
    c.sousTitre('Lignes non mesurées');
    mensuel.sansSource.forEach(l => c.paragraphe(l.libelle + ' : non mesuré, ' + l.raison + '.', { taille: 9 }));
    c.paragraphe('Comparaison avec l\'année précédente : « donnée insuffisante » tant que le mois correspondant n\'a pas de résultat officiel (historique depuis juillet 2026).', { taille: 8.5, couleur: global.NexusPdfMoteur.COULEUR.texteDim });

    // ---- 2. TVA ----------------------------------------------------------------------------------------------------------------
    c.sectionNumerotee('Ventes HT par taux de TVA, hors carburant');
    if (mensuel.tva.length) {
      c.paragraphe('CA hors taxes de la boutique par taux de TVA, lignes commerciales du mois (opérations de caisse, démarques, périmés et casse exclus).');
      tableauMois(c, mensuel.tva.concat([mensuel.totalTva]), mois, M);
      c.paragraphe('Le total HT est le CA HT de la boutique publié pour le mois. Un CA importé sans taux est écrit « Taux de TVA non renseigné » : il n\'est jamais rangé dans un taux.', { taille: 8.5, couleur: global.NexusPdfMoteur.COULEUR.texteDim });
    } else {
      c.paragraphe('Aucun résultat de TVA par taux n\'est publié pour les mois observés : non mesuré. Il apparaît dès que l\'import mensuel des ventes est traité.');
    }

    // ---- 3. Carburant ----------------------------------------------------------------------------------------------------------
    c.sectionNumerotee('Carburant');
    if (carb && carb.total.mois.some(x => x.valeur !== null)) {
      c.paragraphe('Litres vendus, relevés de caisse des quarts contrôlés. Le total additionne des litres, jamais des euros.');
      const l3 = carb.produits.concat([carb.total]);
      const joursLigne = { libelle: 'Jours mesurés', evo: '' };
      mois.forEach((m, i) => { const x = carb.total.mois.find(y => y.mois === m); joursLigne['m' + i] = x && x.joursCouverts !== null && x.joursCouverts !== undefined ? x.joursCouverts + ' / ' + x.joursDuMois : 'non mesuré'; });
      tableauMois(c, l3, mois, M, { extra: [joursLigne] });
    } else {
      c.paragraphe('Volumes carburant : non mesuré. Aucun litrage n\'a pu être lu pour les mois observés.');
    }
    c.encadre([{ texte: 'Marge carburant : non disponible', gras: true }, { texte: 'L\'étude de la marge carburant n\'est pas encore tranchée : aucune marge n\'est estimée dans ce rapport.' }]);

    // ---- 4. FDJ ------------------------------------------------------------------------------------------------------------------
    c.sectionNumerotee('FDJ');
    if (d.fdj && d.fdj.mois.some(x => x.valeur !== null)) {
      c.paragraphe('Chiffre d\'affaires des jeux à gratter, résultat mensuel officiel de la FDJ NEXUS. Un mois en cours, ou dont des quarts ne sont pas validés, est marqué « partiel ».');
      tableauMois(c, [d.fdj], mois, M);
      const nf = notePartielsFdj(d.fdj, M);
      if (nf) c.paragraphe(nf, { taille: 8, couleur: global.NexusPdfMoteur.COULEUR.texteDim });
    } else {
      c.paragraphe('CA FDJ : non mesuré. Aucun résultat mensuel n\'a pu être lu pour les mois observés.');
    }

    // ---- 5. Catégories boutique --------------------------------------------------------------------------------------------
    c.sectionNumerotee('Catégories boutique');
    if (mensuel.categories.length) {
      c.paragraphe('CA hors taxes par catégorie, telle qu\'importée : les dix premières sur le dernier mois complet, puis la somme des autres. La liste complète figure en annexe. Aucun regroupement en grandes familles n\'est inventé.');
      tableauMois(c, mensuel.categoriesTop.concat([Object.assign({}, mensuel.totalTva, { libelle: 'Total HT' })]), mois, M);
      if (mensuel.sansCategorie) c.paragraphe('La ligne « CA HT sans catégorie » dit quelle part de l\'import n\'est pas qualifiée.', { taille: 8.5, couleur: global.NexusPdfMoteur.COULEUR.texteDim });
    } else {
      c.paragraphe('Aucun résultat par catégorie n\'est publié pour les mois observés : non mesuré.');
    }

    if (d.rp1c) dessinerRp1c(c, d.rp1c);

    // ---- 5. Annexes ------------------------------------------------------------------------------------------------------------
    c.sectionNumerotee('Annexes');
    c.sousTitre('A. Méthodes');
    [
      'Mois civil : chaque colonne est un mois du calendrier ; le mois en cours est « partiel ». Aucune valeur n\'est répartie au prorata sur des jours sans donnée.',
      'Évolution : écart entre deux résultats officiels de mois civils, calculé une seule fois par le module de lecture mensuelle, et lu à l\'identique par le Brief. Elle compare deux mois complets ; un mois partiel n\'est jamais comparé à un mois complet, sauf sur la moyenne par jour couvert, alors libellée comme telle.',
      'Taux (marge) : l\'écart s\'écrit en points (pt), jamais en pourcentage d\'un pourcentage.',
      'Année précédente : « donnée insuffisante » tant que le mois correspondant n\'a pas de résultat officiel.',
      'Montants arrondis à l\'euro ; un total peut différer d\'un euro de la somme de ses lignes.',
      'Catégorie absente : catégorie absente des ventes importées du mois (le mois a un résultat, la catégorie n\'y figure pas). « Non mesuré » est réservé aux mois sans résultat publié.',
      'Aucun coefficient ni seuil propre au rapport.'
    ].concat(d.rp1c ? [
      'Conclusion, pistes et plan d\'actions : reprise de l\'écran du Brief au moment de la génération (synthèse, lecture du directeur, décisions et leur moment d\'agir, risques qualifiés et leur urgence). Aucune phrase ni échéance n\'est écrite par le rapport.',
      'Projection : phrase des objectifs de la station, telle que l\'écran la donne ; « trop tôt pour dire » n\'est jamais remplacé par une extrapolation.'
    ] : []).forEach(t => c.paragraphe(t, { taille: 9 }));
    c.sousTitre('B. Sources');
    c.tableau([{ cle: 'a', label: 'Ligne', largeur: 0.3 }, { cle: 'b', label: 'Source', largeur: 0.7 }], [
      { a: 'CA HT boutique, taux de marge, articles vendus', b: 'Résultat officiel du serveur, moteur « produits », station, mois civil' },
      { a: 'Ventes HT par taux de TVA, catégories', b: 'Résultat officiel du serveur, moteur « produits », par taux et par catégorie importée' },
      { a: 'Volumes carburant', b: 'Litrages captés à la clôture de caisse (audits_caisse), somme du moteur carburant' },
      { a: 'Marge carburant', b: 'Non disponible : étude de la marge carburant non tranchée (méthodes M1 à M6, décision D4)' },
      { a: 'Transactions, panier moyen', b: 'Non mesuré : export de tickets de Decenium pas encore importé (version suivante du rapport)' },
      { a: 'Bons clients en compte (piste)', b: 'Résultat officiel du serveur, moteur « produits » : somme des quarts à zone piste validée. Un mois est complet seulement s\'il est terminé, couvert tous les jours et tous ses quarts validés ; sinon partiel, avec sa raison (jours couverts, quarts validés ou mois en cours). Non mesuré sans quart validé. Verify ne saisit que les bons de la piste.' },
      { a: 'CA FDJ grattage', b: 'Vue mensuelle officielle (view_fdj_monthly_summary) : CA grattage, quarts validés' }
    ].concat(d.rp1c ? [
      { a: 'Conclusion, pistes, plan d\'actions', b: 'Brief : synthèse, lecture du directeur, décisions (moment d\'agir), risques qualifiés (urgence et statut)' },
      { a: 'Projection, potentiel', b: 'Objectifs de la station (moteur des objectifs), écarts de marge ; lus seulement avec le droit de lecture des objectifs' }
    ] : []));
    if (mensuel.categoriesAutres && mensuel.categoriesAutres.length) {
      c.sousTitre('C. Catégories : liste complète');
      tableauMois(c, mensuel.categories, mois, M);
    }
    c.sousTitre(mensuel.categoriesAutres && mensuel.categoriesAutres.length ? 'D. Dates des données' : 'C. Dates des données');
    const lect = (mensuel.lectures || []).map(l => ({ a: M.libelleMois(l.mois), b: l.etat === 'ok' ? (l.joursCouverts !== null && l.joursDuMois ? l.joursCouverts + ' jours couverts sur ' + l.joursDuMois : 'résultat publié') + (l.publieLe ? ', publié le ' + String(l.publieLe).slice(0, 10).split('-').reverse().join('/') : '') : l.etat === 'refuse' ? 'lecture refusée' : l.etat === 'attente' ? 'aucun résultat publié' : 'indisponible' }));
    if (lect.length) c.tableau([{ cle: 'a', label: 'Mois', largeur: 0.3 }, { cle: 'b', label: 'Résultat officiel', largeur: 0.7 }], lect);
    c.paragraphe('Données au ' + (d.dateDonnees || 'date inconnue') + '.', { taille: 9 });
    c.remplirSommaire(d.rp1c ? {} : { note: 'Conclusion, pistes, projection et plan d\'actions : version suivante du rapport.' });
    c.piedDePageToutesPages('NEXUS OS · Rapport de direction · ' + (d.nomStation || ''));
    return { pages: c.numeroPage };
  }

  global.NexusRapportDirectionPdf = { dessiner, formater, texteCellule, MOIS_AFFICHES };
})(typeof window !== 'undefined' ? window : globalThis);
