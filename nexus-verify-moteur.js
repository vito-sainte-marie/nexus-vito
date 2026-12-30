/*
 * nexus-verify-moteur.js — extraction pure de la classification d'écart de
 * caisse (classifierEcart/GRAVITE_ORDRE/STATUT_LABEL), jusque-là définie
 * uniquement à l'intérieur de NEXUS-Verify-v1.html. Extrait le 11/08/2026
 * pour que le nouveau chapitre "Opérations" du Rapport NEXUS de Direction
 * réutilise EXACTEMENT la même classification (Article 11, "une seule
 * vérité") au lieu d'un deuxième jeu de seuils.
 *
 * Ce fichier ne fait AUCUN accès Supabase.
 */
(function (global) {
  'use strict';

  // Seuils de gravité en euros d'écart absolu — identiques à ceux du cahier
  // des charges (section 11), un seul jeu de seuils pour toute l'app.
  function classifierEcart(montantAbs) {
    if (montantAbs <= 2) return 'conforme';
    if (montantAbs <= 5) return 'surveiller';
    if (montantAbs <= 20) return 'anomalie';
    return 'critique';
  }
  const GRAVITE_ORDRE = { conforme: 0, surveiller: 1, anomalie: 2, critique: 3 };
  const STATUT_LABEL = { conforme: 'Conforme', surveiller: 'À surveiller', anomalie: 'Anomalie', critique: 'Critique' };

  /**
   * agregerAudits(audits) — même calcul que assemblerDonneesRapportVerify()
   * de NEXUS-Verify-v1.html, extrait pour être réutilisable sans accès
   * réseau : reçoit des lignes déjà chargées
   * (date, quart, ecart_piste, ecart_boutique, statut, commentaire).
   * L'ampleur d'un audit (`ecartMax`, nom conservé pour les lecteurs) est
   * désormais la MESURE G-7 : |piste| + |boutique|, sans compensation
   * (NexusEcartsMoteur.ecartMesureQuart, autorité unique). Avant le lot A1
   * c'était le max des deux composantes. Le classement piste/boutique
   * dominante ci-dessous compare toujours |piste| et |boutique| : c'est un tri.
   */
  function mesureQuart(piste, boutique) {
    if (!global.NexusEcartsMoteur && typeof require === 'function') {
      try { require('./nexus-ecarts-moteur.js'); } catch (e) { /* signalé ci-dessous */ }
    }
    const f = global.NexusEcartsMoteur;
    if (!f || !f.ecartMesureQuart) throw new Error('nexus-ecarts-moteur.js non chargé : écart de quart indisponible');
    return f.ecartMesureQuart(piste, boutique);
  }

  function agregerAudits(rows) {
    const audits = (rows || []).map(a => ({ ...a, ecartMax: mesureQuart(a.ecart_piste, a.ecart_boutique) || 0 }));
    const total = audits.length;
    const parStatut = { conforme: 0, surveiller: 0, anomalie: 0, critique: 0 };
    audits.forEach(a => { if (parStatut[a.statut] != null) parStatut[a.statut]++; });
    const tauxConforme = total > 0 ? parStatut.conforme / total : null;
    const ecartCumule = audits.reduce((s, a) => s + a.ecartMax, 0);
    const triesParEcart = [...audits].sort((a, b) => b.ecartMax - a.ecartMax);
    const pireEcart = triesParEcart[0] || null;
    const topEcarts = triesParEcart.slice(0, 5);
    let nbPisteDominant = 0, nbBoutiqueDominant = 0;
    audits.forEach(a => {
      if (Math.abs(a.ecart_piste || 0) > Math.abs(a.ecart_boutique || 0)) nbPisteDominant++;
      else if (Math.abs(a.ecart_boutique || 0) > Math.abs(a.ecart_piste || 0)) nbBoutiqueDominant++;
    });
    const composantePlusTouchee = nbPisteDominant === nbBoutiqueDominant ? 'Équilibré entre piste et boutique' : (nbPisteDominant > nbBoutiqueDominant ? 'Piste' : 'Boutique');
    return { total, parStatut, tauxConforme, ecartCumule, pireEcart, topEcarts, composantePlusTouchee, audits };
  }

  /**
   * statutValidationQuart(a) — v2.234, demande de Frédéric ("Amélioration
   * UX — NEXUS Verify / Historique") : statut global discret par quart,
   * synthétisant les validations Piste et Boutique SANS jamais mélanger ce
   * statut avec le résultat individuel d'une caisse (Conforme/À surveiller
   * viennent de classifierEcart, restent inchangés).
   *
   * "Caisses attendues" n'est JAMAIS codé en dur à 2 : c'est le nombre de
   * composantes (piste, boutique) qui ont réellement un écart calculé sur
   * cette ligne (ecart_piste/ecart_boutique non nuls). En pratique le
   * formulaire "Nouvel audit" écrit toujours les deux ensemble, donc c'est 2
   * aujourd'hui — mais le calcul reste correct si une ligne historique n'en
   * a jamais eu qu'une (legacy pré-boutique, saisie corrigée à la main...).
   *
   * Depuis le split de validation (migration
   * split_validation_piste_boutique_audits_caisse), chaque composante a sa
   * propre paire (valide_le_X = dernier évènement, premiere_validation_le_X
   * = tout premier évènement, immuable). Si les deux diffèrent pour au moins
   * une composante validée, la ligne a été corrigée après coup ("Validé
   * puis ajusté") — jamais deviné, seulement lu depuis ces deux colonnes
   * réelles.
   *
   * Retourne { etat, caissesAttendues, caissesValidees, dernierInstant,
   * dernierAuteurId, slots } où etat ∈ 'valide' | 'ajuste' | 'partiel' |
   * 'en_attente'. `slots` porte le détail par composante (type, valideLe,
   * premiereValidationLe, validePar) pour l'écran de détail au clic.
   */
  function statutValidationQuart(a) {
    if (!a) return null;
    const slots = [];
    if (a.ecart_piste != null) {
      slots.push({ type: 'piste', valideLe: a.valide_le_piste || null, premiereValidationLe: a.premiere_validation_le_piste || null, validePar: a.valide_par_piste || null });
    }
    if (a.ecart_boutique != null) {
      slots.push({ type: 'boutique', valideLe: a.valide_le_boutique || null, premiereValidationLe: a.premiere_validation_le_boutique || null, validePar: a.valide_par_boutique || null });
    }
    const caissesAttendues = slots.length;
    const validees = slots.filter(s => !!s.valideLe);
    const caissesValidees = validees.length;
    const aUnAjustement = validees.some(s => s.premiereValidationLe && s.valideLe && new Date(s.premiereValidationLe).getTime() !== new Date(s.valideLe).getTime());

    let dernierEvenement = null;
    validees.forEach(s => {
      if (!dernierEvenement || new Date(s.valideLe) > new Date(dernierEvenement.valideLe)) dernierEvenement = s;
    });

    let etat;
    if (caissesAttendues === 0 || caissesValidees === 0) etat = 'en_attente';
    else if (caissesValidees < caissesAttendues) etat = 'partiel';
    else etat = aUnAjustement ? 'ajuste' : 'valide';

    return {
      etat,
      caissesAttendues,
      caissesValidees,
      dernierInstant: dernierEvenement ? dernierEvenement.valideLe : null,
      dernierAuteurId: dernierEvenement ? dernierEvenement.validePar : null,
      slots,
    };
  }

  // ------------------------------------------------------------
  // "POURQUOI CET ÉCART ?" — v2.268, cadrage "Analyse des écarts" de
  // Frédéric : même structure que FDJ (nexus-fdj-moteur.js, v2.267 —
  // NexusEcartsMoteur.situationVerificationEcart en est la version
  // canonique désormais), mais un vocabulaire de causes propre à Verify
  // (piste/boutique), jamais les libellés FDJ ("rapport FDJ" n'a aucun
  // sens ici). "Vente ou article non enregistré" reprend l'exemple exact
  // du cadrage (§8) : l'écart positif qui révèle une vente oubliée.
  // ------------------------------------------------------------
  const MOTIFS_ECART_CORRIGE_VERIFY = [
    { value: 'erreur_comptage', label: 'Erreur de comptage' },
    { value: 'erreur_saisie', label: 'Erreur de saisie' },
    { value: 'erreur_montant_caisse', label: 'Erreur sur le montant caisse' },
    { value: 'vente_non_enregistree', label: 'Vente ou article non enregistré' },
  ];
  // 08/10/2026 : « remboursement » seul se confondait avec le versement de
  // régularisation d'un employé ; ce motif désigne un remboursement fait à
  // un client et oublié en caisse. La valeur stockée ne change pas.
  const LABEL_REMBOURSEMENT_CLIENT = 'Remboursement client non saisi';
  function motifsEcartCorrigeDisponiblesVerify(ecartInitial) {
    const base = [{ value: '', label: 'Choisir un motif…' }, ...MOTIFS_ECART_CORRIGE_VERIFY];
    return global.NexusEcartsMoteur
      ? global.NexusEcartsMoteur.ajouterRemboursementSiManque(base, ecartInitial, LABEL_REMBOURSEMENT_CLIENT)
      : (typeof ecartInitial === 'number' && ecartInitial < 0 ? [...base, { value: 'remboursement', label: LABEL_REMBOURSEMENT_CLIENT }] : base);
  }
  function labelMotifEcartVerify(v) {
    if (v === 'remboursement') return LABEL_REMBOURSEMENT_CLIENT;
    if (v === 'non_explique') return 'Origine non identifiée';
    const m = MOTIFS_ECART_CORRIGE_VERIFY.find(x => x.value === v);
    return m ? m.label : (v || '—');
  }

  // ------------------------------------------------------------
  // VERSIONING / RESTAURATION — v2.272 (29/08/2026, retour de Frédéric
  // "CORRECTIF VERIFY — Sécurisation Date/Quart et restauration", points
  // 5/6/7/10). Même principe de chaîne "jamais supprimer, toujours une
  // nouvelle version" déjà appliqué à `fdj_stock_references`
  // (reference_precedente_id, v2.233) — pas un deuxième mécanisme, la même
  // idée transposée à `audits_caisse` (Article 11).
  //
  // Une ligne `audits_caisse_versions` porte un snapshot COMPLET de la
  // ligne `audits_caisse` telle qu'elle était juste AVANT une écriture
  // (modification via "Calculer et enregistrer", validation Piste/Boutique,
  // ou restauration). Jamais une sélection de champs devinée : Article 5,
  // mieux vaut tout capturer que d'oublier un champ qui compterait plus
  // tard.
  // ------------------------------------------------------------
  const LIBELLE_ACTION_VERSION = {
    modification: 'Modification',
    validation_piste: 'Validation Piste',
    validation_boutique: 'Validation Boutique',
    restauration: 'Restauration',
  };
  function libelleActionVersion(action) {
    return LIBELLE_ACTION_VERSION[action] || (action || '—');
  }

  /**
   * construireLigneVersion(version, ctx) — fonction pure de présentation
   * d'une ligne `audits_caisse_versions`. `ctx.employesParId` : map id →
   * {nom}, chargée séparément par l'appelant (une seule requête pour tous
   * les employés, jamais une requête par version — même principe que
   * ligneHistoriqueReconciliation dans nexus-fdj-moteur.js).
   */
  function construireLigneVersion(version, ctx) {
    const employe = version.acteur_id ? (ctx && ctx.employesParId ? ctx.employesParId[version.acteur_id] : null) : null;
    return {
      id: version.id,
      instant: version.created_at,
      action: version.action,
      libelleAction: libelleActionVersion(version.action),
      auteurNom: employe ? employe.nom : '—',
      motif: version.motif || null,
      versionPrecedenteId: version.version_precedente_id || null,
      valeurs: version.valeurs,
    };
  }

  /**
   * construireTimelineVersions(versions, ctx) — triée du plus récent au
   * plus ancien, jamais l'inverse (même convention que la timeline FDJ).
   */
  function construireTimelineVersions(versions, ctx) {
    return [...(versions || [])]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(v => construireLigneVersion(v, ctx));
  }

  // Champs identité JAMAIS restaurés depuis un ancien snapshot — restaurer
  // un ancien constat de caisse ne doit jamais déplacer la ligne vers une
  // autre date/quart/site, ni fabriquer un nouvel id. Tout le reste (écarts,
  // drops, ventes, validations, litrage...) est restauré tel quel.
  const CHAMPS_IDENTITE_AUDIT = ['id', 'site', 'date', 'quart', 'created_at'];

  /**
   * construirePatchRestauration(valeursSnapshot) — fonction pure : à partir
   * d'un snapshot complet stocké dans `audits_caisse_versions.valeurs`,
   * construit le patch à appliquer à `audits_caisse` pour restaurer cet
   * état — sans jamais toucher aux champs d'identité de la ligne.
   */
  function construirePatchRestauration(valeursSnapshot) {
    const patch = { ...(valeursSnapshot || {}) };
    CHAMPS_IDENTITE_AUDIT.forEach(c => { delete patch[c]; });
    return patch;
  }

  // ------------------------------------------------------------
  // v2.274 (retour de Frédéric §2/§3 — "avant une synchronisation Google
  // Sheets, vérifier la cohérence date + quart + personnel entre les
  // données importées et l'audit ouvert. En cas d'incohérence, bloquer
  // l'application automatique et proposer directement 'Ouvrir le bon
  // quart'.") — fonction pure : ne connaît ni le DOM ni Supabase. Reçoit
  // des chaînes DÉJÀ normalisées (comparaison insensible à la
  // casse/accents faite par l'appelant, même convention que
  // trouverOuCreerEmploye côté écran) et renvoie un verdict exploitable
  // tel quel. Ne bloque QUE s'il y a effectivement quelque chose à
  // comparer — un audit tout juste commencé (aucun employé encore
  // sélectionné) n'a rien de "différent" à signaler, ce n'est pas une
  // incohérence (Article 5 : jamais une fausse alerte).
  //
  // v2.276 (retour de Frédéric, 29/08/2026 — test réel sur 28/08 Quart 2) :
  // le déclencheur de l'alerte de date n'est plus le simple booléen
  // `dateLiteraleSurLaLigne` brut, mais `estReportRisque(...)` ci-dessous,
  // qui prend aussi en compte `distanceDepuisDateLiterale` (nombre de
  // lignes entre la dernière date explicite vue dans le classeur et la
  // ligne trouvée). Motif : la plupart des classeurs de Frédéric partagent
  // une seule cellule Date fusionnée entre le Quart 1 et le Quart 2 d'un
  // même jour — la ligne du Quart 2 n'a donc JAMAIS sa propre date
  // explicite (distance = 1, la ligne juste au-dessus), sans que ce soit
  // un risque réel : NEXUS a déjà lu une date explicite pour ce jour juste
  // avant. Le vrai risque déjà vécu par Frédéric (01/06 demandé, données
  // du 02/06 utilisées, le 01/08/2026) venait d'un report sur PLUSIEURS
  // lignes (jour/quart manquant dans le classeur, distance > 1) — c'est ce
  // cas-là, et seulement celui-là, qui doit bloquer désormais. La règle
  // reste ici (une seule vérité, Article 11) plutôt que dupliquée/décidée
  // côté écran : l'appelant transmet les faits bruts déjà mesurés, jamais
  // un verdict pré-mâché.
  // ------------------------------------------------------------
  function estReportDateRisque(dateLiteraleSurLaLigne, distanceDepuisDateLiterale) {
    if (dateLiteraleSurLaLigne !== false) return false;
    return distanceDepuisDateLiterale == null || distanceDepuisDateLiterale > 1;
  }

  function verdictCoherenceImportSheets(ctx) {
    const c = ctx || {};
    const alertes = [];
    if (estReportDateRisque(c.dateLiteraleSurLaLigne, c.distanceDepuisDateLiterale)) {
      alertes.push({
        code: 'date_reportee',
        message: "La date de cette ligne est reportée depuis plusieurs lignes plus haut dans le classeur (pas de date explicite à proximité) — le quart importé pourrait appartenir à un autre jour que celui affiché.",
      });
    }
    (c.personnel || []).forEach(p => {
      if (p && p.attendu && p.importe && p.attendu !== p.importe) {
        alertes.push({
          code: 'personnel_different',
          caisse: p.caisse,
          message: `Caisse ${p.caisseLabel || p.caisse} : ${p.attenduLabel || p.attendu} déjà enregistré sur ce quart, mais le classeur propose ${p.importeLabel || p.importe} — vérifie qu'il s'agit bien du même quart avant d'appliquer.`,
        });
      }
    });
    return { bloquer: alertes.length > 0, alertes };
  }

  // ------------------------------------------------------------
  // Modification d'un audit déjà validé (08/10/2026, décision de Frédéric :
  // « Conserver les écarts d'origine et les validations manuelles »).
  //
  // Défaut corrigé : l'upsert de modification recalculait ecart_piste /
  // ecart_boutique mais jamais ecart_*_valide. Or tout NEXUS lit « validé,
  // sinon brut » : l'ancien écart validé masquait le nouveau calcul, et la
  // carte affichait « corrigé » alors que personne n'avait corrigé.
  //
  // Règle, caisse par caisse :
  //  - pas d'écart validé → rien à réaligner ;
  //  - écart validé égal (au centime) au brut AU MOMENT DE LA VALIDATION →
  //    le manager avait accepté le calcul : on suit le nouveau calcul ;
  //  - sinon c'est une validation manuelle (valeur saisie par le manager) :
  //    elle est conservée telle quelle, et l'écart avec le recalcul est
  //    signalé — jamais écrasé en silence.
  // La référence « brut au moment de la validation » vient de la dernière
  // version validation_* (audits_caisse_versions.valeurs = état AVANT
  // l'écriture, donc le brut sur lequel le manager a statué). À défaut
  // (validation antérieure au versionnement du 29/08, ou restauration
  // postérieure), le brut actuel de la ligne sert de référence.
  // ------------------------------------------------------------
  const CAISSES_AUDIT = ['piste', 'boutique'];

  function centimes(x) {
    if (x === null || x === undefined || x === '') return null;
    const n = Number(x);
    return Number.isFinite(n) ? Math.round(n * 100) : null;
  }

  /**
   * brutAuDerniereValidation(versions, type) — fonction pure. Écart brut
   * de la caisse `type` sur lequel la dernière validation a statué, ou
   * null s'il n'est pas déterminable. Une restauration plus récente que la
   * dernière validation rend la référence indéterminable (l'état restauré
   * n'est pas dans le snapshot de restauration).
   */
  function brutAuDerniereValidation(versions, type) {
    const tri = [...(versions || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    for (const v of tri) {
      if (v.action === 'restauration') return null;
      if (v.action === `validation_${type}` || (v.action && v.action.indexOf('validation_') === 0)) {
        const brut = v.valeurs ? v.valeurs[`ecart_${type}`] : null;
        // Validation de l'AUTRE caisse : elle n'a posé l'écart validé de
        // cette caisse que s'il n'existait pas encore (recopie du brut).
        if (v.action !== `validation_${type}` && v.valeurs && v.valeurs[`ecart_${type}_valide`] != null) continue;
        return centimes(brut) === null ? null : Number(brut);
      }
    }
    return null;
  }

  function auditEstValide(audit) {
    return !!(audit && (audit.valide_le || audit.valide_le_piste || audit.valide_le_boutique
      || audit.ecart_piste_valide != null || audit.ecart_boutique_valide != null));
  }

  /**
   * reconcilierValidationApresModification(auditExistant, nouveauxEcarts, ctx)
   * — fonction pure. `nouveauxEcarts` : { piste, boutique } recalculés.
   * `ctx.brutAuValidation` : { piste, boutique } (brutAuDerniereValidation).
   * Retourne { patch, caisses, signalements } : `patch` ne contient que les
   * ecart_*_valide à réécrire (jamais les champs _origine, jamais valide_le).
   * Etats : non_validee | inchangee | realignee | manuelle_conservee.
   */
  function reconcilierValidationApresModification(auditExistant, nouveauxEcarts, ctx) {
    const patch = {};
    const caisses = {};
    const signalements = [];
    const refs = (ctx && ctx.brutAuValidation) || {};
    CAISSES_AUDIT.forEach(type => {
      const brutApres = Number(nouveauxEcarts[type]);
      const valideAvant = auditExistant ? auditExistant[`ecart_${type}_valide`] : null;
      if (valideAvant === null || valideAvant === undefined) {
        caisses[type] = { etat: 'non_validee', valideAvant: null, valideApres: null, brutApres };
        return;
      }
      // La validation suit le calcul si elle vaut le brut sur lequel la
      // dernière validation a statué, OU le brut actuel : après un premier
      // réalignement, validé = brut courant, mais ≠ brut de la validation
      // d'origine — sans ce second critère, la 2e modification d'un audit
      // le prendrait pour une saisie manuelle et le figerait.
      const brutAvant = auditExistant[`ecart_${type}`];
      const ref = centimes(refs[type]) !== null ? refs[type] : brutAvant;
      const manuelle = centimes(valideAvant) !== centimes(ref) && centimes(valideAvant) !== centimes(brutAvant);
      if (manuelle) {
        caisses[type] = { etat: 'manuelle_conservee', valideAvant: Number(valideAvant), valideApres: Number(valideAvant), brutApres, reference: Number(ref) };
        if (centimes(valideAvant) !== centimes(brutApres)) {
          signalements.push({ caisse: type, code: 'validation_manuelle_conservee', valide: Number(valideAvant), recalcul: brutApres });
        }
        return;
      }
      patch[`ecart_${type}_valide`] = brutApres;
      const change = centimes(valideAvant) !== centimes(brutApres);
      caisses[type] = { etat: change ? 'realignee' : 'inchangee', valideAvant: Number(valideAvant), valideApres: brutApres, brutApres, reference: Number(ref) };
      if (change) signalements.push({ caisse: type, code: 'validation_realignee', avant: Number(valideAvant), apres: brutApres });
    });
    return { patch, caisses, signalements };
  }

  function echapperHtml(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function formatEuroSigne(x) {
    const n = Number(x);
    return `${n >= 0 ? '+' : ''}${n.toFixed(2).replace('.', ',')} €`;
  }

  function libelleSignalementValidation(s) {
    const caisse = s.caisse === 'piste' ? 'Piste' : 'Boutique';
    if (s.code === 'validation_realignee') {
      return `${caisse} : écart validé recalculé ${formatEuroSigne(s.avant)} → ${formatEuroSigne(s.apres)}. La validation portait sur le calcul : le résultat ayant changé, un manager doit la valider de nouveau avant toute régularisation.`;
    }
    if (s.code === 'validation_manuelle_conservee') {
      return `${caisse} : validation manuelle conservée à ${formatEuroSigne(s.valide)} — le recalcul donne ${formatEuroSigne(s.recalcul)}. Le calcul ayant changé, un manager doit valider de nouveau cette caisse avant toute régularisation.`;
    }
    return `${caisse} : ${s.code}`;
  }

  /**
   * mentionsEcartCarte(audit, type) — fonction pure de présentation. Ne
   * déduit plus « corrigé » d'une simple différence validé/brut sans dire
   * laquelle : expose l'écart qui compte, l'écart calculé quand le manager
   * a retenu autre chose, et le constat initial (_origine) quand une
   * modification l'a fait évoluer.
   */
  function mentionsEcartCarte(audit, type) {
    const brut = audit[`ecart_${type}`];
    const valide = audit[`ecart_${type}_valide`];
    const origine = audit[`ecart_${type}_origine`];
    const effectif = valide != null ? Number(valide) : Number(brut);
    const retenuManuellement = valide != null && centimes(valide) !== centimes(brut);
    const origineDistincte = origine != null && centimes(origine) !== centimes(brut) && centimes(origine) !== centimes(effectif);
    return {
      effectif,
      retenuManuellement,
      ecartCalcule: retenuManuellement ? Number(brut) : null,
      constatInitial: origineDistincte ? Number(origine) : null,
    };
  }

  const CHAMPS_DIFF_VERSION = [
    ['ecart_piste', 'Écart piste calculé'],
    ['ecart_boutique', 'Écart boutique calculé'],
    ['ecart_piste_valide', 'Écart piste validé'],
    ['ecart_boutique_valide', 'Écart boutique validé'],
  ];

  /**
   * diffEcartsVersion(avant, apres) — fonction pure. Écarts qui ont changé
   * entre deux états d'un audit (l'état avant une action et l'état qui l'a
   * suivie), au centime près.
   */
  function diffEcartsVersion(avant, apres) {
    if (!avant || !apres) return [];
    return CHAMPS_DIFF_VERSION
      .filter(([c]) => centimes(avant[c]) !== centimes(apres[c]))
      .map(([c, libelle]) => ({ champ: c, libelle, avant: avant[c] == null ? null : Number(avant[c]), apres: apres[c] == null ? null : Number(apres[c]) }));
  }

  // ------------------------------------------------------------
  // Factures différées en Boutique (mandat consolidé §4, B4) : ventes
  // facturées dans Décenium Back-office, non encaissées sur ce quart. Le
  // serveur (trg_audits_caisse_factures_differees) refait ces contrôles et
  // recalcule la somme ; l'écran ne fait que prévenir avant d'envoyer.
  // Pas de soustraction automatique : seule une facture dont le manager a
  // confirmé la présence dans la vente boutique du quart entre dans l'écart.
  // ------------------------------------------------------------
  const MESSAGES_FACTURES_DIFFEREES = {
    FACTURES_FORMAT: 'Les factures différées sont mal formées.',
    FACTURE_MONTANT_INVALIDE: 'Montant de facture différée invalide : un montant positif, au centime.',
    FACTURE_CLIENT_REQUIS: 'Indiquez le client de chaque facture différée.',
    FACTURE_NUMERO_REQUIS: 'Indiquez le numéro de chaque facture différée.',
    FACTURE_PRESENCE_NON_DITE: 'Indiquez si chaque facture figure dans la vente boutique Décenium du quart.',
    FACTURE_EN_DOUBLE: 'La même facture est saisie deux fois sur ce quart.',
    FACTURE_DEJA_SAISIE: 'Cette facture est déjà saisie sur un autre quart de la station.',
    FACTURES_SUPERIEURES_VENTES: 'Les factures différées confirmées dépassent la vente boutique du quart.',
  };

  /**
   * controlerFacturesDifferees(lignes, venteBoutique) — fonction pure.
   * `lignes` : [{ montant, client, numero_facture, justificatif,
   * incluse_dans_ventes }]. Rend { lignes (normalisées), confirme,
   * aVerifier, erreurs: [{ code, index }] } avec les mêmes règles et les
   * mêmes codes que le serveur. Les montants sont en euros, calculés au
   * centime.
   */
  function controlerFacturesDifferees(lignes, venteBoutique) {
    const erreurs = [];
    const vus = new Set();
    let confirme = 0, aVerifier = 0;
    const sortie = (lignes || []).map((l, index) => {
      const c = centimes(l && l.montant);
      const montant = c == null ? null : c / 100;
      const exact = c != null && Math.abs(Number(l.montant) * 100 - c) < 1e-6;
      if (c == null || c <= 0 || !exact) erreurs.push({ code: 'FACTURE_MONTANT_INVALIDE', index });
      const client = String((l && l.client) || '').trim();
      if (!client) erreurs.push({ code: 'FACTURE_CLIENT_REQUIS', index });
      const numero = String((l && l.numero_facture) || '').trim().toUpperCase();
      if (!numero) erreurs.push({ code: 'FACTURE_NUMERO_REQUIS', index });
      else if (vus.has(numero)) erreurs.push({ code: 'FACTURE_EN_DOUBLE', index });
      vus.add(numero);
      const incluse = l ? l.incluse_dans_ventes : undefined;
      if (typeof incluse !== 'boolean') erreurs.push({ code: 'FACTURE_PRESENCE_NON_DITE', index });
      if (c != null && c > 0) { if (incluse === true) confirme += c; else aVerifier += c; }
      const justificatif = String((l && l.justificatif) || '').trim() || null;
      return { numero_facture: numero, montant, client, justificatif, incluse_dans_ventes: incluse };
    });
    if (confirme > (centimes(venteBoutique) || 0)) erreurs.push({ code: 'FACTURES_SUPERIEURES_VENTES', index: null });
    return { lignes: sortie, confirme: confirme / 100, aVerifier: aVerifier / 100, erreurs };
  }

  /**
   * messageFactureDifferee(texte) — fonction pure. Message explicite pour
   * un code de refus (« FACTURE_DEJA_SAISIE ») ou un message serveur qui en
   * porte un (« [FACTURE_DEJA_SAISIE] … ») ; null sinon.
   */
  function messageFactureDifferee(texte) {
    const t = String(texte || '');
    const code = Object.keys(MESSAGES_FACTURES_DIFFEREES)
      .find(k => t === k || t.includes('[' + k + ']'));
    return code ? MESSAGES_FACTURES_DIFFEREES[code] : null;
  }

  // ------------------------------------------------------------
  // Régularisations reçues ou sorties par tiroir (mandat consolidé §3, B8).
  // Le serveur (regularisations_tiroirs, migration 20261008160000) rend,
  // pour le tiroir piste et le tiroir boutique d'un quart, le net des
  // versements de régularisation reçus, moins les restitutions payées et
  // les transferts vers le coffre, ventilé par mode. Ce net s'ajoute à
  // l'attendu du tiroir ; l'écran envoie la valeur retenue
  // (regularisations_piste / _boutique) et le serveur la refuse
  // [REGULARISATIONS_PERIMEES] si elle n'est plus la sienne.
  // ------------------------------------------------------------
  const LIBELLES_MODE_REGULARISATION = {
    especes: 'Espèces', carte_bancaire: 'Carte bancaire', cheque: 'Chèque',
    virement: 'Virement', autre: 'Autre', sans_mode: 'Sans mode',
  };

  const MESSAGES_REGULARISATIONS = {
    REGULARISATIONS_PERIMEES: "Un versement de régularisation, une restitution ou un transfert au coffre a été enregistré sur ce tiroir depuis le calcul de l'écart. Rouvrez l'audit, recalculez l'écart (« Calculer et enregistrer »), puis validez.",
    QUART_INVALIDE: "La date et le quart (1 ou 2) sont obligatoires pour lire les régularisations du tiroir.",
  };

  // Même code serveur, autre écran : la caisse FDJ se recalcule par la
  // correction manager, que FDJ Manager déclenche lui-même avant de valider.
  const MESSAGES_REGULARISATIONS_FDJ = {
    REGULARISATIONS_PERIMEES: "Un versement de régularisation, une restitution ou un transfert au coffre a été enregistré sur le tiroir FDJ depuis le dernier calcul de la caisse. Rechargez le quart puis enregistrez de nouveau : la caisse sera recalculée avant la validation.",
    QUART_INVALIDE: MESSAGES_REGULARISATIONS.QUART_INVALIDE,
  };

  /**
   * lireRegularisationsTiroir(detail) — fonction pure. `detail` est un
   * élément rendu par regularisations_tiroirs ({ net, entrees, sorties,
   * par_mode: { mode: { entrees, sorties, net } } }). Rend { net, entrees,
   * sorties, modes: [{ mode, libelle, entrees, sorties, net }] } au centime,
   * modes triés par libellé. Un détail absent ou mal formé rend null :
   * l'écran ne doit jamais supposer 0 à la place du serveur.
   */
  function lireRegularisationsTiroir(detail) {
    if (!detail || typeof detail !== 'object') return null;
    const net = centimes(detail.net);
    if (net == null) return null;
    const parMode = detail.par_mode && typeof detail.par_mode === 'object' ? detail.par_mode : {};
    const modes = Object.keys(parMode).map(mode => ({
      mode,
      libelle: LIBELLES_MODE_REGULARISATION[mode] || mode,
      entrees: (centimes(parMode[mode] && parMode[mode].entrees) || 0) / 100,
      sorties: (centimes(parMode[mode] && parMode[mode].sorties) || 0) / 100,
      net: (centimes(parMode[mode] && parMode[mode].net) || 0) / 100,
    })).sort((x, y) => x.libelle.localeCompare(y.libelle, 'fr'));
    return {
      net: net / 100,
      entrees: (centimes(detail.entrees) || 0) / 100,
      sorties: (centimes(detail.sorties) || 0) / 100,
      modes,
    };
  }

  /**
   * phraseRegularisationsTiroir(lu) — fonction pure. Une ligne lisible :
   * « Espèces : reçu 30,00 € ; Carte bancaire : reçu 20,00 €, sorti
   * 5,00 € » ; null quand aucune opération ne touche le tiroir.
   */
  function phraseRegularisationsTiroir(lu) {
    if (!lu || !lu.modes.length) return null;
    const eur = x => x.toFixed(2).replace('.', ',') + ' €';
    return lu.modes.map(m => {
      const parts = [];
      if (m.entrees) parts.push('reçu ' + eur(m.entrees));
      if (m.sorties) parts.push('sorti ' + eur(m.sorties));
      return `${m.libelle} : ${parts.join(', ') || eur(0)}`;
    }).join(' ; ');
  }

  /**
   * messageRegularisationsTiroir(texte) — fonction pure. Message explicite
   * pour un code (« REGULARISATIONS_PERIMEES ») ou un message serveur qui en
   * porte un ; null sinon.
   */
  function messageRegularisationsTiroir(texte, messages) {
    const t = String(texte || '');
    const table = messages || MESSAGES_REGULARISATIONS;
    const code = Object.keys(table)
      .find(k => t === k || t.includes('[' + k + ']'));
    return code ? table[code] : null;
  }

  /**
   * regularisationsARecalculer(retenu, lu) — fonction pure. Vrai quand le
   * net retenu par le dernier calcul (colonne posée par le serveur) diffère
   * du net lu à l'instant : la validation serait refusée
   * [REGULARISATIONS_PERIMEES], il faut recalculer d'abord. Une lecture
   * absente (lu null) rend vrai : on ne présume jamais l'égalité.
   */
  function regularisationsARecalculer(retenu, lu) {
    if (!lu) return true;
    return (centimes(retenu) || 0) !== Math.round(lu.net * 100);
  }
  // Colonne RENFORT du tableau des recettes (FAST TRACK MÉTIER, 12/10/2026).
  // Règle unique, ici et nulle part ailleurs (Article 11) :
  //   - quart 1 : les noms de la cellule sont des renforts (7 h, durée lue
  //     dans les Paramètres Station, jamais retapée ici) ;
  //   - quart 2 : ignoré, la colonne n'a pas de sens sur ce quart ;
  //   - cellule vide : aucun effet — ni renfort, ni absence, ni déduction.
  // Le format de cellule n'a pas été vu sur le classeur réel : une cellule
  // peut porter un nom, ou plusieurs séparés par , ; / + & ou « et ».
  // Rend { noms, ignore } ; `ignore` dit POURQUOI une valeur présente n'est
  // pas retenue, pour que l'aperçu le montre au lieu de le taire.
  // ------------------------------------------------------------
  function renfortDepuisCellule(valeur, quart) {
    const brut = valeur == null ? '' : String(valeur).trim();
    if (!brut) return { noms: [], ignore: null };
    // Le classeur écrit « vérrouillée » (sic) dans la cellule du quart 2 : c'est
    // un marqueur de mise en page, pas un nom, et il ne dit rien (vu le 13/10).
    if (/^ver+ouill/.test(brut.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())) return { noms: [], ignore: null };
    if (String(quart).trim() !== '1') return { noms: [], ignore: 'quart_2' };
    const vus = new Set(), noms = [];
    brut.split(/\s*(?:[,;/+&]|\bet\b)\s*/i).map(n => n.trim()).filter(Boolean).forEach(n => {
      const k = n.toLowerCase();
      if (!vus.has(k)) { vus.add(k); noms.push(n); }
    });
    return { noms, ignore: null };
  }

  // ------------------------------------------------------------
  // Renfort ET poste le même jour (cas Ruddy, 02/10/2026, arbitré le 13/10) :
  // un renfort du quart 1 qui tient aussi la piste ou la caisse, à n'importe
  // quel quart de la journée, est calculé sur le poste, jamais additionné.
  // Le moteur Paye applique déjà cette priorité ; cette fonction ne calcule
  // aucune heure, elle DIT le croisement au manager au moment de la synchro.
  // `jour` = lignes du classeur de la même date : [{ quart, renfort, pompiste, caissier }].
  // Rend [{ nom, poste, quartPoste }], une entrée par croisement.
  // ------------------------------------------------------------
  function croisementsRenfortPoste(jour) {
    const cle = (n) => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    const noms = (v) => String(v == null ? '' : v).split(/\s*(?:[,;/+&]|\bet\b)\s*/i).map(x => x.trim()).filter(Boolean);
    const rendu = [];
    (jour || []).forEach(l => {
      renfortDepuisCellule(l.renfort, l.quart).noms.forEach(nom => {
        (jour || []).forEach(m => {
          [['pompiste', 'pompiste'], ['caissier', 'caissier']].forEach(([champ, poste]) => {
            if (noms(m[champ]).some(x => cle(x) === cle(nom))) rendu.push({ nom, poste, quartPoste: String(m.quart).trim() });
          });
        });
      });
    });
    return rendu;
  }

  // ------------------------------------------------------------
  // VERIFY-COHERENCE-LITRAGE-MONTANT (fiche docs/conception/verify-coherence-litrage-montant-fiche.md,
  // « go code » du gérant le 28/12/2026). Un contrôle NON BLOQUANT : le montant du ticket pupitre saisi
  // et les trois litrages saisis racontent-ils la même vente ? Une seule fonction, une seule voix : la page
  // appelle controlerCoherenceLitrageMontant et rend ce qu'elle rend ; elle ne contient ni formule ni seuil.
  // Aucune règle de caisse, de validation ni d'écart n'est touchée. Aucun accès base, aucun DOM au chargement.
  //
  // Le prix de vente est CELUI DU MOIS, saisi chaque mois par le gérant (station_config.prix_carburants,
  // { mois: 'AAAA-MM', sp, go, gnr, maj_par, maj_le }), la même valeur que Verify charge déjà pour la vente piste
  // (chargerPrixCarburants). Il arrive tel quel dans entree.prixMois, ou null. Aucun tarif d'achat n'est lu
  // (VERIFY-COHERENCE-PRIX-DU-MOIS). maj_par n'est jamais lu : aucun nom de personne ne sort de ce moteur.
  // Tout se compte en centimes entiers.
  // ------------------------------------------------------------
  const SEUIL_COHERENCE_LITRAGE_POURCENT = 5;
  const SEUIL_COHERENCE_LITRAGE_EUROS = 100;
  // Liste unique des carburants du contrôle : en ajouter un se fait ici et nulle part ailleurs.
  const CARBURANTS_COHERENCE = [
    { cle: 'go', nom: 'Gasoil', court: 'GO' },
    { cle: 'sp95', nom: 'SP95', court: 'SP95' },
    { cle: 'gnr', nom: 'GNR', court: 'GNR' },
  ];

  // Format français sans espace insécable : virgule décimale, espace ordinaire entre milliers.
  function formaterNombreFR(valeur, decimales) {
    const n = Number(valeur);
    const signe = n < 0 ? '-' : '';
    const abs = Math.abs(n).toFixed(decimales);
    const [entier, frac] = abs.split('.');
    const groupes = entier.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return signe + groupes + (frac !== undefined ? ',' + frac : '');
  }
  function eurosDepuisCentimes(cts) { return formaterNombreFR(Math.abs(cts) / 100, 2) + ' €'; }
  function litresFR(l) { return formaterNombreFR(Math.round(l), 0) + ' L'; }
  const MOIS_EN_LETTRES_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  // 'AAAA-MM' -> 'décembre' ; null si le format n'est pas celui-là.
  function moisEnLettresFR(aaaaMm) {
    const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(aaaaMm || ''));
    return m ? MOIS_EN_LETTRES_FR[Number(m[2]) - 1] : null;
  }
  // maj_le (horodatage ISO) -> 'JJ/MM'. Avec un fuseau (celui de la station), le jour est celui de la station ; sans fuseau, le jour UTC.
  function jourMoisDepuisHorodatage(iso, fuseau) {
    const d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return null;
    if (fuseau) {
      try {
        const p = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', timeZone: fuseau }).formatToParts(d);
        const j = p.find(x => x.type === 'day'), mo = p.find(x => x.type === 'month');
        if (j && mo) return j.value + '/' + mo.value;
      } catch (e) { /* fuseau inconnu : repli sur le jour UTC */ }
    }
    return d.toISOString().slice(8, 10) + '/' + d.toISOString().slice(5, 7);
  }
  function nombreOuNul(x) {
    if (x === null || x === undefined || x === '') return null;
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }

  /**
   * controlerCoherenceLitrageMontant(entree) : fonction pure.
   * entree : { litres: {go, sp95, gnr}, montantPiste, prixMois: { mois, sp, go, gnr, maj_le } | null, dateQuart: 'AAAA-MM-JJ',
   *            moisCourant?: 'AAAA-MM' (mois de l'appareil, pour distinguer « pas de prix » de « mois passé »), fuseau?: string, seuilPourcent?, seuilEuros? }
   * Rend { etat, ... } avec etat dans :
   *   'non_applicable' (rien à comparer, rien à afficher),
   *   'coherent' (texte), 'alerte' (titre, phrase, consigne, detail[]),
   *   'impossible' (texte, jamais de montant attendu).
   */
  function controlerCoherenceLitrageMontant(entree) {
    const e = entree || {};
    const seuilPct = nombreOuNul(e.seuilPourcent) != null ? Number(e.seuilPourcent) : SEUIL_COHERENCE_LITRAGE_POURCENT;
    const seuilEur = nombreOuNul(e.seuilEuros) != null ? Number(e.seuilEuros) : SEUIL_COHERENCE_LITRAGE_EUROS;
    const montant = nombreOuNul(e.montantPiste);
    const litres = e.litres || {};
    const concernes = CARBURANTS_COHERENCE
      .map(c => ({ cle: c.cle, nom: c.nom, court: c.court, litres: nombreOuNul(litres[c.cle]) || 0 }))
      .filter(c => c.litres > 0);
    if (montant === null || !concernes.length) return { etat: 'non_applicable' };

    const TEXTE_PRIX_ABSENTS = 'Comparaison impossible : les prix du mois ne sont pas enregistrés. Vous pouvez enregistrer.';
    const TEXTE_PRIX_MOIS_PASSE = "Comparaison impossible : le prix de ce mois n'est plus disponible dans NEXUS. Vous pouvez enregistrer.";
    // Prix du mois : celui du mois du quart saisi, pour chaque carburant concerné, strictement positif. Sinon : impossible, sans repli.
    // Deux causes, deux textes : le quart est d'un autre mois que celui des prix chargés (ou que le mois courant quand aucun prix n'est chargé) :
    // le prix de ce mois-là n'est plus lu ; sinon les prix du mois du quart ne sont pas enregistrés.
    const pm = e.prixMois || null;
    const moisQuart = String(e.dateQuart || '').slice(0, 7);
    if (pm ? pm.mois !== moisQuart : (e.moisCourant && e.moisCourant !== moisQuart)) return { etat: 'impossible', texte: TEXTE_PRIX_MOIS_PASSE };
    if (!pm) return { etat: 'impossible', texte: TEXTE_PRIX_ABSENTS };
    const CLE_PRIX_MOIS = { go: 'go', sp95: 'sp', gnr: 'gnr' };
    let prixManquant = false;
    concernes.forEach(c => {
      const p = nombreOuNul(pm[CLE_PRIX_MOIS[c.cle]]);
      if (p === null || !(p > 0)) { prixManquant = true; return; }
      c.prix = p;
    });
    if (prixManquant) return { etat: 'impossible', texte: TEXTE_PRIX_ABSENTS };

    const saisiCts = Math.round(montant * 100);
    concernes.forEach(c => { c.attenduCts = Math.round(c.litres * c.prix * 100); });
    const attenduCts = concernes.reduce((s, c) => s + c.attenduCts, 0);
    const ecartCts = saisiCts - attenduCts;
    const absCts = Math.abs(ecartCts);
    // Alerte si |écart| > max(pourcentage du montant saisi, plancher en euros), strictement.
    const depasseEuros = absCts > Math.round(seuilEur * 100);
    const depassePct = absCts * 100 > Math.max(saisiCts, 0) * seuilPct;
    if (!(depasseEuros && depassePct)) return { etat: 'coherent', texte: 'Montant et litrages cohérents.' };

    const seuilCts = Math.max(Math.round(Math.max(saisiCts, 0) * seuilPct / 100), Math.round(seuilEur * 100));
    const pct = saisiCts > 0 ? formaterNombreFR(absCts * 100 / saisiCts, 1) + ' %' : null;
    const sens = ecartCts < 0 ? 'inférieur' : 'supérieur';
    const phrase = `Le montant saisi est ${sens} de ${eurosDepuisCentimes(absCts)}${pct ? ` (${pct})` : ''} au montant attendu.`;
    const signe = ecartCts < 0 ? '\u2212' : '+';
    // Litrages possibles : un seul carburant à la fois. Le tri par proximité du litrage saisi est celui du moteur depuis #762 : il reste, et un test le fige.
    // L'AFFICHAGE ne le suit pas (ordre fixe du catalogue, voir ordreCatalogueCoherence).
    const indicatifs = concernes.map(c => {
      const autresCts = attenduCts - c.attenduCts;
      const l = (saisiCts - autresCts) / 100 / c.prix;
      return { cle: c.cle, nom: c.nom, indicatif: l, saisi: c.litres };
    }).filter(x => x.indicatif >= 0)
      .sort((a, b) => Math.abs(a.indicatif - a.saisi) - Math.abs(b.indicatif - b.saisi));
    // Les cartes du détail : tous les textes sont faits ici, la vue ne calcule rien et ne formate rien.
    const cartes = {
      attendu: eurosDepuisCentimes(attenduCts),
      saisi: eurosDepuisCentimes(saisiCts),
      ecart: signe + eurosDepuisCentimes(absCts),
      ecartPourcent: pct ? '(' + signe + pct + ')' : null,
      seuil: `Alerte au-delà de ${eurosDepuisCentimes(seuilCts)} (${formaterNombreFR(seuilPct, 0)} % du montant saisi, ${formaterNombreFR(seuilEur, 0)} € au minimum).`,
      litrages: indicatifs.map(x => ({ cle: x.cle, nom: x.nom, indicatif: litresFR(x.indicatif), saisi: litresFR(x.saisi) })),
      tarifs: concernes.map(c => ({ cle: c.cle, nom: c.nom, court: c.court, prix: formaterNombreFR(c.prix, 3) + ' €/L' })),
      moisPrix: moisEnLettresFR(pm.mois),
      majLe: jourMoisDepuisHorodatage(pm.maj_le, e.fuseau),
    };
    return {
      etat: 'alerte', titre: 'Montant et litrages à vérifier', phrase,
      consigne: 'Vous pouvez enregistrer et valider quand même.', cartes,
      montantAttenduCts: attenduCts, montantSaisiCts: saisiCts, ecartCts, seuilCts,
    };
  }

  const TEXTE_VOIR_DETAIL_COHERENCE = 'Voir le détail du calcul';
  const TEXTE_MASQUER_DETAIL_COHERENCE = 'Masquer le détail du calcul';

  function ordreCatalogueCoherence(lignes) {
    const rang = (cle) => CARBURANTS_COHERENCE.findIndex(c => c.cle === cle);
    return (lignes || []).slice().sort((x, y) => rang(x.cle) - rang(y.cle));
  }
  // Pied du détail : « Prix du mois de décembre, enregistrés le 28/12 : GO 1,700 €/L · SP95 1,950 €/L ». Aucun nom de personne.
  function rendrePrixDuMoisCoherenceHtml(c) {
    const h = echapperHtml;
    const lignes = ordreCatalogueCoherence(c.tarifs);
    const tete = 'Prix du mois' + (c.moisPrix ? (/^[aeiou]/.test(c.moisPrix) ? " d'" : ' de ') + c.moisPrix : '') + (c.majLe ? ', enregistrés le ' + c.majLe : '');
    return `<p class="coh-prix">${h(tete)} : ${lignes.map(t => h(t.court + ' ' + t.prix)).join(' \u00b7 ')}</p>`;
  }

  /**
   * rendreBlocCoherenceHtml(resultat, idDetail) : le contenu du bloc (pas son conteneur), détail replié :
   * lien `button` avec aria-expanded="false" et aria-controls, détail `hidden` (trois cartes Attendu, Saisi, Écart avec son ⓘ, carte
   * « Litrages possibles » dans l'ordre fixe du catalogue, pied « Tarifs en vigueur depuis le »). Chaîne vide si rien à dire.
   */
  function rendreBlocCoherenceHtml(res, idDetail) {
    if (!res || res.etat === 'non_applicable') return '';
    const h = echapperHtml;
    if (res.etat === 'coherent' || res.etat === 'impossible') return `<p class="coh-ligne">${h(res.texte)}</p>`;
    const id = h(idDetail), c = res.cartes;
    const lignes = ordreCatalogueCoherence(c.litrages).map(x => `<li class="lit-ligne"><span class="lit-nom">${h(x.nom)}</span><span class="lit-val">\u2248 ${h(x.indicatif)}</span><span class="lit-saisi">saisi ${h(x.saisi)}</span></li>`).join('');
    const carteLit = lignes
      ? `<div class="coh-carte coh-carte-lit"><p class="coh-lib">Litrages possibles</p><ul class="lit-liste">${lignes}</ul><p class="coh-indic">Un seul carburant à la fois. Vérifiez le ticket pupitre.</p>${rendrePrixDuMoisCoherenceHtml(c)}</div>`
      : `<div class="coh-carte coh-carte-lit">${rendrePrixDuMoisCoherenceHtml(c)}</div>`;
    return `<p class="coh-titre">${h(res.titre)}</p>`
      + `<p class="coh-phrase">${h(res.phrase)}</p>`
      + `<p class="coh-consigne">${h(res.consigne)}</p>`
      + `<button type="button" class="coh-lien" data-coh-lien aria-expanded="false" aria-controls="${id}">${h(TEXTE_VOIR_DETAIL_COHERENCE)}</button>`
      + `<div class="coh-detail" id="${id}" hidden>`
      + `<div class="coh-cartes">`
      + `<div class="coh-carte"><div class="coh-ligne-lib"><span class="coh-lib">Attendu</span></div><span class="coh-nb">${h(c.attendu)}</span></div>`
      + `<div class="coh-carte"><div class="coh-ligne-lib"><span class="coh-lib">Saisi</span></div><span class="coh-nb">${h(c.saisi)}</span></div>`
      + `<div class="coh-carte coh-carte-ecart"><div class="coh-ligne-lib"><span class="coh-lib">\u00c9cart</span><button type="button" class="coh-info" data-coh-info aria-expanded="false" aria-controls="${id}-seuil" aria-label="Pourquoi cette alerte : voir le seuil"><span class="coh-info-i" aria-hidden="true">i</span></button></div><span class="coh-nb coh-nb-ecart">${h(c.ecart)}</span>${c.ecartPourcent ? `<span class="coh-pct">${h(c.ecartPourcent)}</span>` : ''}</div>`
      + `</div>`
      + `<p class="coh-seuil" id="${id}-seuil" hidden>${h(c.seuil)}</p>`
      + carteLit
      + `</div>`;
  }

  /** basculerSeuilCoherence(bouton) : ouvre ou referme la phrase du seuil reliée au bouton ⓘ (aria-controls). Rend vrai si elle est ouverte. */
  function basculerSeuilCoherence(bouton, forcerFermeture) {
    if (!bouton || typeof bouton.getAttribute !== 'function') return false;
    const doc = bouton.ownerDocument;
    const cible = doc ? doc.getElementById(bouton.getAttribute('aria-controls')) : null;
    if (!cible) return false;
    const ouvre = !forcerFermeture && bouton.getAttribute('aria-expanded') !== 'true';
    bouton.setAttribute('aria-expanded', ouvre ? 'true' : 'false');
    if (ouvre) cible.removeAttribute('hidden'); else cible.setAttribute('hidden', '');
    return ouvre;
  }

  /** fermerSeuilsCoherence(doc) : Échap referme toute phrase de seuil ouverte. Rend le nombre de phrases refermées. */
  function fermerSeuilsCoherence(doc) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return 0;
    let n = 0;
    doc.querySelectorAll('[data-coh-info]').forEach(b => { if (b.getAttribute('aria-expanded') === 'true') { basculerSeuilCoherence(b, true); n++; } });
    return n;
  }

  /** basculerDetailCoherence(lien) : ouvre ou referme le détail relié au lien (aria-controls). */
  function basculerDetailCoherence(lien) {
    if (!lien || typeof lien.getAttribute !== 'function') return false;
    const doc = lien.ownerDocument;
    const cible = doc ? doc.getElementById(lien.getAttribute('aria-controls')) : null;
    if (!cible) return false;
    const ouvre = lien.getAttribute('aria-expanded') !== 'true';
    lien.setAttribute('aria-expanded', ouvre ? 'true' : 'false');
    lien.textContent = ouvre ? TEXTE_MASQUER_DETAIL_COHERENCE : TEXTE_VOIR_DETAIL_COHERENCE;
    if (ouvre) cible.removeAttribute('hidden'); else cible.setAttribute('hidden', '');
    return ouvre;
  }


  global.NexusVerifyMoteur = {
    classifierEcart, GRAVITE_ORDRE, STATUT_LABEL, agregerAudits, statutValidationQuart,
    MOTIFS_ECART_CORRIGE_VERIFY, motifsEcartCorrigeDisponiblesVerify, labelMotifEcartVerify,
    libelleActionVersion, construireLigneVersion, construireTimelineVersions, construirePatchRestauration,
    CHAMPS_IDENTITE_AUDIT, verdictCoherenceImportSheets, estReportDateRisque,
    brutAuDerniereValidation, auditEstValide, reconcilierValidationApresModification,
    libelleSignalementValidation, mentionsEcartCarte, diffEcartsVersion, formatEuroSigne, echapperHtml,
    MESSAGES_FACTURES_DIFFEREES, controlerFacturesDifferees, messageFactureDifferee,
    LIBELLES_MODE_REGULARISATION, MESSAGES_REGULARISATIONS, lireRegularisationsTiroir,
    phraseRegularisationsTiroir, messageRegularisationsTiroir,
    MESSAGES_REGULARISATIONS_FDJ, regularisationsARecalculer,
    renfortDepuisCellule,
    croisementsRenfortPoste,
    SEUIL_COHERENCE_LITRAGE_POURCENT, SEUIL_COHERENCE_LITRAGE_EUROS, CARBURANTS_COHERENCE,
    controlerCoherenceLitrageMontant, rendreBlocCoherenceHtml, basculerDetailCoherence, basculerSeuilCoherence, fermerSeuilsCoherence,
  };
})(typeof window !== 'undefined' ? window : globalThis);
