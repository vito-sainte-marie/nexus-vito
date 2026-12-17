// ============================================================
// NEXUS Risques — colle Supabase (11/08/2026)
//
// Compagnon de nexus-risques-moteur.js (aucun calcul de qualification
// ici, uniquement lecture/écriture). Deux familles de fonctions :
//
// 1. Mémoire du signal (table nexus_risk_signals) — lecture ET écriture
//    ici, par exception à la convention stricte "un -donnees.js ne fait
//    que lire" établie pendant le refactoring des pages monolithiques
//    (v2.40-v2.44) : l'écriture d'une observation de risque n'est PAS une
//    action utilisateur avec effets de bord UI (toast, confirm, DOM) comme
//    « sauvegarderParametresInventaire » — c'est une orchestration pure
//    (lire l'état existant, calculer la transition via
//    NexusRisques.determinerTransition, upsert), destinée à être appelée
//    identiquement depuis Brief, Rapport, Cockpit ou un futur job
//    planifié. La séparer entre plusieurs pages dupliquerait cette
//    logique de transition — exactement ce qu'Article 11 interdit. Même
//    précédent que `obtenirRecommandationDuJour()` dans
//    nexus-coach-fdj-donnees.js (lecture + insertion idempotente dans un
//    seul service partagé).
//
// 2. Sources de données pour les 2 domaines pilotes (Caisse, Marge) — pures
//    lectures, alimentent nexus-risques-moteur.js.
//
// Dépendances de script (ordre requis) :
// <script src="nexus-verify-moteur.js?v=20260904-0104"></script>   (pour Caisse)
// <script src="nexus-risques-moteur.js?v=20260904-0104"></script>
// <script src="nexus-risques-donnees.js?v=20260904-0104"></script>
// ------------------------------------------------------------

(function (global) {
  // ------------------------------------------------------------
  // MÉMOIRE DU SIGNAL
  // ------------------------------------------------------------

  async function chargerSignalExistant(client, siteId, cleSignal) {
    const { data, error } = await client.from('nexus_risk_signals')
      .select('*').eq('site_id', siteId).eq('cle_signal', cleSignal).maybeSingle();
    if (error) { console.error('Chargement signal de risque:', error); return null; }
    return data;
  }

  // Jours écoulés depuis une date ISO (RQ-C1 : ne sert plus à l'urgence ;
  // l'ancienneté reste lisible, elle ne baisse plus rien).
  function joursDepuisISO(dateISO) {
    if (!dateISO) return 0;
    const diffMs = Date.now() - new Date(dateISO).getTime();
    return Math.max(0, Math.floor(diffMs / (24 * 60 * 60 * 1000)));
  }

  // Liste des signaux actifs d'un site, pour alimenter Brief/Rapport/
  // Cockpit/secteurs — triés du plus grave au moins grave, puis par
  // dernière détection la plus récente. Chaque ligne gagne un champ
  // `urgence` dérivé (12/08/2026, cadrage §9) — jamais persisté (calcul pur
  // à la lecture, `premiere_detection_le` suffit), disponible à tous les
  // appelants sans rien changer pour ceux qui l'ignorent encore.
  async function chargerSignauxSite(client, siteId, filtres) {
    const f = filtres || {};
    let requete = client.from('nexus_risk_signals').select('*').eq('site_id', siteId);
    if (f.statut) requete = requete.eq('statut', f.statut);
    // Lot 3c : borne serveur (Guardian 7712971934) : les signaux à surveiller TOUJOURS, plus les résolus depuis `resoluDepuis` (ISO, la veille du jour de la station) seulement.
    else if (f.surveilleOuResoluDepuis) requete = requete.or('statut.eq.surveille,resolu_le.gte.' + f.surveilleOuResoluDepuis);
    if (f.domaine) requete = requete.eq('domaine', f.domaine);
    if (f.niveau) requete = requete.eq('niveau', f.niveau);
    const { data, error } = await requete;
    // Lot 2b : avec `signalerErreur` (Cockpit seulement), une panne est levée au lieu d'être rendue comme « aucun signal ». Par défaut (Brief, Pulse, Rapport), comme avant.
    if (error) {
      console.error('Chargement signaux de risque du site:', error);
      if (f.signalerErreur) { const e = new Error('Lecture impossible : nexus_risk_signals' + (error.message ? ' (' + error.message + ')' : '')); e.source = 'nexus_risk_signals'; e.cause = error; throw e; }
      return [];
    }
    const R = global.NexusRisques;
    // Décision du gérant (27/11/2026) : les signaux nominaux de ponctualité
    // déjà enregistrés ne sont pas remontés au premier niveau.
    // RQ-C1 : une seule fonction de lecture (qualifierSignalPourLecture) pour
    // Brief, Cockpit et Rapport ; l'ancienneté ne baisse jamais l'urgence.
    const qualifie = (data || []).filter(row => row.type_signal !== 'ponctualite_recurrente').map(row => {
      if (R && typeof R.qualifierSignalPourLecture === 'function') {
        const q = R.qualifierSignalPourLecture(row, new Date());
        return { ...row, urgence: q.urgence, derniereObservationLe: q.derniereObservationLe, lecture: q };
      }
      return { ...row, urgence: R ? R.classifierUrgence({ niveau: row.niveau }) : null };
    });
    if (R && typeof R.comparerSignauxPourAffichage === 'function') {
      return qualifie.sort(R.comparerSignauxPourAffichage);
    }
    const rang = (R && R.RANG_NIVEAU) || {};
    return qualifie.sort((a, b) => {
      const diff = (rang[b.niveau] || 0) - (rang[a.niveau] || 0);
      if (diff !== 0) return diff;
      return new Date(b.derniere_detection_le) - new Date(a.derniere_detection_le);
    });
  }

  // Orchestration idempotente et cumulative : lit l'état existant (s'il y
  // en a un), calcule la transition via NexusRisques.determinerTransition,
  // puis upsert la ligne à jour. Ne réinitialise jamais
  // `premiere_detection_le` d'un signal déjà connu — c'est ce qui permet
  // à NEXUS de dire « ce signal est surveillé depuis 18 jours ».
  //
  // `classification` = sortie de NexusRisques.qualifierEcartCaisse(...)
  // ou NexusRisques.qualifierMargeCategorie(...) (niveau, niveauConfiance,
  // motif, impactMesureEur, impactPotentielEur, recurrenceCount,
  // tailleEchantillon, preuve).
  async function enregistrerObservation(client, siteId, params) {
    // RQ-S0 : même chemin serveur que le lot (une seule règle d'écriture).
    const lignes = await enregistrerObservationsEnLot(client, siteId, [params]);
    return (lignes && lignes[0]) || null;
  }

  // ------------------------------------------------------------
  // ÉCRITURE EN LOT (30/08/2026, v2.305 — "ok attaque" de Frédéric, suite du
  // P0 v2.304). `enregistrerObservation` ci-dessus fait 1 lecture + 1
  // écriture PAR signal — correct mais coûteux dès qu'un cycle de
  // qualification porte sur des dizaines de candidats (mesuré en
  // production : jusqu'à 93 produits Inventaire en écart simultané sur
  // vito-sainte-marie, soit jusqu'à ~186 requêtes HTTP pour un seul
  // chargement de Contrôle Inventaire). `qualifierEtEnregistrerRisquesPilote`
  // ci-dessous n'appelle plus `enregistrerObservation` en boucle : elle
  // construit la liste des candidats, puis appelle UNE fois
  // `enregistrerObservationsEnLot` (1 lecture groupée + 1 upsert groupé,
  // au plus 2 requêtes quel que soit le nombre de candidats). Les 3
  // fonctions ci-dessous sont génériques aux 6 domaines pilotes — jamais une
  // variante par domaine (Article 11).
  //
  // `enregistrerObservation` reste exportée et inchangée : aucun appelant
  // externe trouvé (grep projet), mais elle reste un point d'entrée valide
  // pour un futur usage isolé (ex. une action manuelle hors cycle de
  // qualification en lot) — retirer du code qui fonctionne sans certitude
  // qu'il est mort violerait l'Article 5.
  // ------------------------------------------------------------

  // Lecture groupée : tous les signaux déjà connus du site parmi les
  // `cleSignal` candidates, en une seule requête `.in(...)` plutôt qu'un
  // `chargerSignalExistant` par candidat. Retourne une map cle_signal ->
  // ligne existante (absent si jamais vu).
  async function chargerSignauxExistantsParCles(client, siteId, clesSignal) {
    const cles = (clesSignal || []).filter(Boolean);
    if (!cles.length) return {};
    const { data, error } = await client.from('nexus_risk_signals')
      .select('*').eq('site_id', siteId).in('cle_signal', cles);
    if (error) { console.error('Chargement signaux de risque (lot):', error); return {}; }
    const map = {};
    (data || []).forEach(row => { map[row.cle_signal] = row; });
    return map;
  }

  // Fonction PURE (aucun accès réseau) : calcule la ligne complète à
  // upserter pour un candidat, que le signal soit nouveau (`existant` =
  // null, même construction que la branche insert de
  // `enregistrerObservation`) ou déjà connu (`existant` fourni, même
  // construction que sa branche update). Toujours le MÊME jeu de colonnes
  // dans les deux cas — un upsert en lot envoie un seul INSERT SQL pour
  // toutes les lignes ; des lignes aux colonnes hétérogènes casseraient
  // silencieusement les colonnes absentes sur certaines lignes.
  //
  // Deux points vérifiés explicitement contre `enregistrerObservation`
  // avant ce refactor (Article 5 — non-régression comportementale) :
  //   - `premiere_detection_le` n'est JAMAIS réécrit sur un signal existant
  //     (sinon "surveillé depuis N jours" redémarrerait à zéro à chaque
  //     cycle) — repris tel quel de `existant.premiere_detection_le`.
  //   - `secteur`/`domaine`/`type_signal` : l'ancien `.update()` ne les
  //     touchait pas du tout (upsert PARTIEL implicite d'un update ciblé).
  //     Un upsert en lot doit au contraire les envoyer explicitement à
  //     chaque ligne — sans effet observable ici puisque chaque appelant
  //     passe une valeur littérale déterministe par préfixe de `cleSignal`
  //     (ex. toujours 'Opérations' pour `inventaire:produit:*`), donc
  //     réécrire la même valeur est un no-op vérifié, jamais une divergence.
  function construireLigneSignal(siteId, params, existant, maintenant) {
    const { domaine, cleSignal, typeSignal, secteur, classification, actionRecommandee } = params;

    if (!existant) {
      return {
        site_id: siteId, domaine, cle_signal: cleSignal, type_signal: typeSignal,
        niveau: classification.niveau, niveau_confiance: classification.niveauConfiance,
        secteur: secteur || null, preuve: classification.preuve || {},
        impact_mesure_eur: classification.impactMesureEur,
        impact_potentiel_eur: classification.impactPotentielEur,
        action_recommandee: actionRecommandee || null,
        recurrence_count: classification.recurrenceCount || 1,
        premiere_detection_le: maintenant, derniere_detection_le: maintenant,
        historique_transitions: [{ date: maintenant, ancien_niveau: null, nouveau_niveau: classification.niveau, motif: classification.motif }],
        statut: 'surveille', resolu_le: null, resolu_note: null, updated_at: maintenant,
      };
    }

    const transition = global.NexusRisques.determinerTransition(existant.niveau, classification.niveau);
    const historique = transition.type === 'stable'
      ? existant.historique_transitions
      : [...(existant.historique_transitions || []), { date: maintenant, ancien_niveau: existant.niveau, nouveau_niveau: classification.niveau, motif: classification.motif }];

    return {
      site_id: siteId, domaine, cle_signal: cleSignal, type_signal: typeSignal,
      niveau: classification.niveau, niveau_confiance: classification.niveauConfiance,
      secteur: secteur || existant.secteur || null,
      preuve: classification.preuve || {},
      impact_mesure_eur: classification.impactMesureEur,
      impact_potentiel_eur: classification.impactPotentielEur,
      action_recommandee: actionRecommandee || existant.action_recommandee,
      recurrence_count: classification.recurrenceCount || existant.recurrence_count,
      premiere_detection_le: existant.premiere_detection_le,
      derniere_detection_le: maintenant,
      historique_transitions: historique,
      // Un signal déjà résolu qui réapparaît est rouvert — jamais laissé
      // "résolu" alors qu'il est de nouveau observé (même règle que
      // `enregistrerObservation`).
      statut: 'surveille',
      resolu_le: existant.statut === 'resolu' ? null : existant.resolu_le,
      resolu_note: existant.statut === 'resolu' ? null : existant.resolu_note,
      updated_at: maintenant,
    };
  }

  // Orchestration : 1 lecture groupée + 1 upsert groupé pour TOUS les
  // candidats d'un cycle de qualification (les 6 domaines confondus).
  // `candidats` = tableau de { domaine, cleSignal, typeSignal, secteur,
  // classification, actionRecommandee } — mêmes champs que
  // `enregistrerObservation`, un candidat `null`/`undefined` est ignoré
  // (préserve le filtre "pas de donnée exploitable" déjà fait par chaque
  // domaine avant construction du candidat). Court-circuite AVANT tout
  // appel Supabase si la liste est vide (ex. site sans aucun écart ce
  // jour-là) — jamais une requête pour rien.
  //
  // `onConflict: 'site_id,cle_signal'` correspond à la contrainte unique
  // déjà en place sur `nexus_risk_signals` (v2.30x) — `id`/`created_at` sont
  // volontairement ABSENTS de chaque ligne (jamais fixés ici) pour que
  // PostgREST laisse la base gérer ces colonnes par défaut à l'insert, et
  // les préserve telles quelles à la mise à jour.
  // RQ-S0 : plus aucune écriture directe sur `nexus_risk_signals`. La
  // fonction serveur `risque_enregistrer_observations` lit le rôle côté base
  // (manager et gérant du site seulement), contrôle domaine/type/clé/niveau
  // et applique la même règle que `construireLigneSignal` (première détection
  // jamais réécrite, transitions tracées, signal résolu rouvert). Un employé
  // qui ouvre une page lit sans écrire : le refus 42501 est absorbé en silence,
  // sans erreur visible ni console.error.
  function candidatVersJson(c) {
    const cl = c.classification || {};
    return {
      domaine: c.domaine, type_signal: c.typeSignal, cle_signal: c.cleSignal,
      niveau: cl.niveau, niveau_confiance: cl.niveauConfiance,
      secteur: c.secteur || null, preuve: cl.preuve || {},
      etat_observation: (cl.preuve && cl.preuve.etat_observation) || cl.etatObservation || undefined,
      impact_mesure_eur: cl.impactMesureEur, impact_potentiel_eur: cl.impactPotentielEur,
      action_recommandee: c.actionRecommandee || null,
      recurrence_count: cl.recurrenceCount || null, motif: cl.motif,
    };
  }
  async function enregistrerObservationsEnLot(client, siteId, candidats) {
    const liste = (candidats || []).filter(Boolean);
    if (!liste.length) return [];
    const { data, error } = await client.rpc('risque_enregistrer_observations',
      { p_site: siteId, p_candidats: liste.map(candidatVersJson) });
    if (error) {
      if (error.code === '42501') return []; // employé : lecture seule, aucun message
      console.error('Enregistrement signaux de risque (lot):', error);
      return [];
    }
    // Retour serveur : { enregistres, rejetes }. Un candidat invalide est
    // rejeté seul (clé + raison) ; les autres sont écrits. Les rejets sont
    // exposés sur la liste retournée (`.rejetes`), jamais avalés.
    if (Array.isArray(data)) return data;
    const lignes = (data && data.enregistres) || [];
    lignes.rejetes = (data && data.rejetes) || [];
    if (lignes.rejetes.length) console.warn('Signaux de risque rejetés par le serveur:', lignes.rejetes);
    return lignes;
  }

  // Depuis RQ-S1a, le serveur ne ferme un signal que s'il peut le prouver :
  // aujourd'hui seulement le domaine FDJ (10 contrôles conformes consécutifs
  // + régularisation). Les autres domaines sont refusés par conception.
  const DOMAINES_FERMETURE_VERIFIABLE = ['fdj'];
  const LIBELLE_FERMETURE_NON_VERIFIABLE =
    'La fermeture de ce domaine n\u2019est pas encore vérifiable : le signal reste à surveiller.';
  function fermetureVerifiable(signal) {
    return !!signal && DOMAINES_FERMETURE_VERIFIABLE.indexOf(signal.domaine) !== -1;
  }

  // Variante qui ne perd pas la raison : { signal, refus }. `refus.message`
  // est le motif lisible renvoyé par le serveur (55000/22023), à afficher tel
  // quel ; `refus.code` vaut '42501' pour un défaut de droit ou de site.
  async function resoudreSignalDetail(client, siteId, cleSignal, note) {
    if (!note || !String(note).trim()) return { signal: null, refus: { code: '22023', message: 'Le motif est obligatoire.' } };
    const existant = await chargerSignalExistant(client, siteId, cleSignal);
    if (!existant) return { signal: null, refus: { code: null, message: 'Signal introuvable.' } };
    const { data, error } = await client.rpc('risque_traiter',
      { p_id: existant.id, p_action: 'resoudre', p_motif: String(note).trim() });
    if (error) {
      if (error.code !== '42501' && error.code !== '55000') console.error('Résolution signal de risque:', error);
      return { signal: null, refus: { code: error.code || null, message: String(error.message || '').replace(/^risque_traiter\s*:\s*/, '') } };
    }
    return { signal: data, refus: null };
  }

  // Lot 3c : le geste du manager sur un signal, par la RPC existante `risque_traiter(p_id, p_action, p_motif)` (aucune écriture directe). La RPC refuse hors manager ou gérant, hors site (42501), sans motif (22023),
  // et refuse `resoudre` hors FDJ (55000). Rien n'est tenté ici sans motif, sans identifiant, avec une action inconnue ou pour un signal d'un autre site. Rend { signal, refus } : jamais un faux succès.
  const ACTIONS_GESTE = ['prendre_en_charge', 'declarer_action_ponctuelle', 'resoudre'];
  async function traiterSignal(client, siteId, signal, action, motif) {
    const refus = (code, message) => ({ signal: null, refus: { code, message } });
    if (!siteId || !signal || !signal.id) return refus(null, 'Signal introuvable.');
    if (signal.site_id && signal.site_id !== siteId) return refus('42501', 'Ce signal n\u2019appartient pas à ce site.');
    if (ACTIONS_GESTE.indexOf(action) === -1) return refus('22023', 'Action inconnue.');
    if (!motif || !String(motif).trim()) return refus('22023', 'Le motif est obligatoire.');
    const { data, error } = await client.rpc('risque_traiter', { p_id: signal.id, p_action: action, p_motif: String(motif).trim() });
    if (error) {
      if (error.code !== '42501' && error.code !== '55000' && error.code !== '22023') console.error('Geste sur un signal de risque:', error);
      return refus(error.code || null, String(error.message || '').replace(/^risque_traiter\s*:\s*/, '') || 'Le geste n\u2019a pas pu être enregistré.');
    }
    return { signal: data, refus: null };
  }

  // Résolution manuelle (manager, gérant) d'un signal — jamais une
  // disparition silencieuse. `note` = motif obligatoire côté serveur ; seuls
  // statut, note et historique changent (niveau, mesure, preuve intacts).
  // Retourne le signal, ou null ; pour la raison du refus : resoudreSignalDetail.
  async function resoudreSignal(client, siteId, cleSignal, note) {
    return (await resoudreSignalDetail(client, siteId, cleSignal, note)).signal;
  }

  // ------------------------------------------------------------
  // SOURCE — DOMAINE PILOTE CAISSE
  // ------------------------------------------------------------

  // Jour de la station (lot A3) : la date UTC de l'appareil n'est pas le jour de
// la station (UTC−4 : demain des 20 h). Fuseau indéterminé => null, jamais UTC.
  async function jourStation(siteId) {
    return (typeof global.nexusAujourdhuiStation === 'function') ? global.nexusAujourdhuiStation(siteId) : null;
  }
  async function depuisStation(siteId, nJours) {
    const j = await jourStation(siteId);
    return j ? global.nexusDecalerJour(j, -nJours) : null;
  }

    // Les `depuisNJours` derniers audits du site pour un quart donné (même
  // référence propre que le Conseiller NEXUS Verify : comparer un quart à
  // ses propres pairs, jamais à un autre quart). Retourne directement la
  // sortie de NexusVerifyMoteur.agregerAudits(), prête pour
  // NexusRisques.qualifierEcartCaisse().
  async function chargerAgregationCaisseQuart(client, siteId, quart, depuisNJours) {
    const depuis = await depuisStation(siteId, depuisNJours || 30);;
    if (!depuis) { console.error('Jour de la station indéterminé — fenêtre non calculée.'); return null; }
    const { data, error } = await client.from('audits_caisse')
      .select('date, quart, ecart_piste, ecart_boutique, statut, commentaire')
      .eq('site', siteId).eq('quart', quart).gte('date', depuis).order('date', { ascending: false });
    if (error) { console.error('Chargement audits caisse (risque):', error); return null; }
    if (!global.NexusVerifyMoteur) { console.error('NexusVerifyMoteur non chargé — inclure nexus-verify-moteur.js avant nexus-risques-donnees.js.'); return null; }
    return global.NexusVerifyMoteur.agregerAudits(data || []);
  }

  // Variante multi-quarts de chargerAgregationCaisseQuart — UNE seule
  // requête pour tous les quarts du site plutôt qu'une requête par quart
  // (ajouté le 12/08/2026 pour l'intégration Brief NEXUS, où le nombre de
  // quarts actifs n'est pas connu à l'avance et ne doit jamais être codé
  // en dur — voir Paramétrage FDJ, même discipline). Retourne une map
  // quart -> sortie de NexusVerifyMoteur.agregerAudits(), prête pour
  // NexusRisques.qualifierEcartCaisse() par quart.
  async function chargerAgregationCaisseTousQuarts(client, siteId, depuisNJours) {
    const depuis = await depuisStation(siteId, depuisNJours || 30);;
    if (!depuis) { console.error('Jour de la station indéterminé — fenêtre non calculée.'); return {}; }
    const { data, error } = await client.from('audits_caisse')
      .select('date, quart, ecart_piste, ecart_boutique, statut, commentaire')
      .eq('site', siteId).gte('date', depuis).order('date', { ascending: false });
    if (error) { console.error('Chargement audits caisse tous quarts (risque):', error); return {}; }
    if (!global.NexusVerifyMoteur) { console.error('NexusVerifyMoteur non chargé — inclure nexus-verify-moteur.js avant nexus-risques-donnees.js.'); return {}; }
    const parQuart = {};
    (data || []).forEach(r => { (parQuart[r.quart] = parQuart[r.quart] || []).push(r); });
    const resultat = {};
    Object.keys(parQuart).forEach(q => { resultat[q] = global.NexusVerifyMoteur.agregerAudits(parQuart[q]); });
    return resultat;
  }

  // ------------------------------------------------------------
  // SOURCE — DOMAINE PILOTE 3 CARBURANTS (autonomie de stock, Cadrage
  // risques Phase 5, tâche #234, 18/08/2026)
  //
  // Même précédent que chargerAgregationCaisseQuart ci-dessus : ce fichier
  // interroge Supabase ET réutilise les fonctions pures d'un AUTRE domaine
  // (ici NexusCarburantDonnees/NexusCarburantMoteur, déjà en production
  // depuis le 13/08/2026 pour Carburants Pilotage) — jamais une 2e règle de
  // seuil ou de calcul d'autonomie écrite ici (Article 11).
  //
  // Retourne une map { go: {...}, sp95: {...}, gnr: {...} }, chaque entrée
  // directement au format attendu par NexusRisques.qualifierAutonomieCarburant()
  // — ou `null` pour un carburant sans aucun relevé récent (jamais un objet
  // à moitié rempli qui laisserait croire à une mesure partielle).
  async function chargerAutonomiesCarburantAvecHistorique(client, siteId, dateDuJour, fenetreJours) {
    const MC = global.NexusCarburantMoteur;
    const DC = global.NexusCarburantDonnees;
    if (!MC || !DC) { console.error('NexusCarburantMoteur/NexusCarburantDonnees non chargés — inclure nexus-carburant-moteur.js et nexus-carburant-donnees.js avant nexus-risques-donnees.js pour qualifier Carburants.'); return {}; }
    const fenetre = fenetreJours || 7;
    const [consoMoyenne, historiqueReleves] = await Promise.all([
      DC.chargerConsommationJournaliereMoyenne(client, siteId, dateDuJour),
      DC.chargerHistoriqueReleves(client, siteId, fenetre, dateDuJour),
    ]);
    // historiqueReleves est trié du plus récent au plus ancien (voir
    // chargerHistoriqueReleves) : le 1er élément est le jour demandé
    // lui-même (s'il a un relevé), les suivants sont l'historique.
    const resultat = {};
    MC.CLES_CARBURANT.forEach(cle => {
      const conso = consoMoyenne[cle];
      const autonomies = historiqueReleves.map(jour => {
        const stockJour = jour.parCarburant[cle] ? jour.parCarburant[cle].reelDuJour : null;
        return MC.calculerAutonomieJours(stockJour, conso);
      });
      if (!autonomies.length) { resultat[cle] = null; return; }
      resultat[cle] = {
        autonomieJours: autonomies[0],
        historiqueAutonomieJours: autonomies.slice(1).filter(v => v != null),
        seuilAlerteJours: MC.SEUIL_AUTONOMIE_ALERTE_JOURS,
        seuilVigilanceJours: MC.SEUIL_AUTONOMIE_VIGILANCE_JOURS,
        // RQ-C1 point 12 : rupture OBSERVÉE = stock réel relevé du jour ≤ 0.
        // Une rupture seulement prévue (autonomie) reste une exposition.
        ruptureObservee: (function () {
          const j = historiqueReleves[0];
          const v = j && j.parCarburant[cle] ? j.parCarburant[cle].reelDuJour : null;
          return v != null && isFinite(Number(v)) && Number(v) <= 0;
        })(),
      };
    });
    return resultat;
  }

  // ------------------------------------------------------------
  // ORCHESTRATION PARTAGÉE — PILOTE Marge + Caisse
  //
  // Point d'entrée unique, appelé à l'identique depuis NEXUS-Brief-v1.html
  // ET NEXUS-Cockpit-v2.html (12/08/2026 — Article 11, jamais une 2e
  // orchestration réécrite ailleurs ; Rapport/secteurs suivront). Qualifie
  // et enregistre les observations du jour, puis retourne les signaux
  // actifs du site. Renommée le 12/08/2026 (elle s'appelait
  // `qualifierEtEnregistrerRisquesBriefPilote`, un nom qui laissait croire
  // à tort qu'elle était propre à Brief) au moment de son 2e appelant réel
  // — pas avant, pour ne pas généraliser un nom sur la base d'une seule
  // utilisation.
  //
  // Domaine Caisse : un signal par quart ayant au moins un audit dans la
  // fenêtre (`agregationCaisseParQuart`, sortie de
  // chargerAgregationCaisseTousQuarts).
  //
  // Domaine Marge : UNIQUEMENT les catégories déjà repérées par Marge+
  // (nexus-marge.js, comparaison à la médiane du groupe économique sur la
  // période en cours) — `categoriesEnEcart`. Sur Brief, cette liste vient
  // de NexusBriefDonnees.chargerMargePlus(). Un appelant qui ne calcule pas
  // Marge+ (ex. Cockpit aujourd'hui, qui ne charge pas nexus-marge.js) peut
  // passer `categoriesEnEcart: []` — le volet Marge est alors simplement
  // ignoré pour cet appelant, jamais un balayage de secours qui
  // redéfinirait la règle "catégories déjà repérées par Marge+" en douce.
  // `rowsBrut`/`periodeAffichage` viennent de ce que l'appelant a déjà
  // chargé (NexusConseillerDonnees.chargerProduitsBrut + NexusPeriodes.
  // analyserPeriodes) — zéro requête Supabase supplémentaire pour ce volet.
  //
  // Chaque candidat est TOUJOURS enregistré (même niveau anomalie), pas
  // seulement les niveaux élevés : c'est ce qui permet une désescalade
  // propre (un signal déjà suivi qui redescend à anomalie doit être tracé,
  // jamais figé à son ancien niveau ni supprimé silencieusement). Le tri
  // "digne d'être affiché" (niveau non-anomalie) est un filtre d'AFFICHAGE
  // fait par l'appelant, jamais une décision de ne pas écrire.
  // RQ-C1 (points 7, 8) — résultats OFFICIELS du moteur Écarts : mêmes lignes
  // consolidées et même fonction de cumul que NEXUS Paye. Mois civil de la
  // station. Retour par quart : manques non justifiés (caisse + piste, sans
  // compensation), excédents (indicateur séparé), solde FDJ négatif après
  // compensation autorisée, et si les écarts négatifs FDJ sont régularisés.
  // Indisponible => null (le signal sera « mesure absente », jamais « normal »).
  async function chargerEcartsOfficielsParQuart(client, siteId, opts) {
    const ED = global.NexusEcartsDonnees, EM = global.NexusEcartsMoteur;
    if (!ED || !EM || typeof EM.cumulEcartsCaisseMois !== 'function') return null;
    try {
      const fuseau = opts && opts.fuseau;
      const jour = (opts && opts.jour) || ED.jourDeLaStation(new Date(), fuseau);
      const b = ED.bornesDuMois(jour.slice(0, 7));
      const lignes = await ED.chargerEcartsConsolides(client, siteId, { dateDebut: b.dateDebut, dateFin: b.dateFin });
      const parQuart = {};
      (lignes || []).forEach(l => {
        const q = l.quart; if (!q) return;
        (parQuart[q] = parQuart[q] || []).push(l);
      });
      const caisse = {}, fdj = {};
      Object.keys(parQuart).forEach(q => {
        const toutes = parQuart[q];
        const nonFdj = toutes.filter(l => l.activite !== 'fdj');
        const delFdj = toutes.filter(l => l.activite === 'fdj');
        const brut = l => (l.ecartFinal != null ? l.ecartFinal : l.ecartInitial);
        const cumC = EM.cumulEcartsCaisseMois(nonFdj);
        let excedents = 0, pire = 0;
        nonFdj.forEach(l => { const v = Number(brut(l)); if (isFinite(v) && v > 0) excedents += v; if (isFinite(v) && v < 0 && -v > pire) pire = -v; });
        caisse[q] = { manquesEur: -(cumC.boutiqueCentimes + cumC.pisteCentimes) / 100, excedentsEur: excedents, pireManqueEur: pire, sansMontant: cumC.sansMontant, nbLignes: nonFdj.length };
        const cumF = EM.cumulEcartsCaisseMois(delFdj);
        const nonRegul = delFdj.some(l => Number(brut(l)) < 0 && l.statut === 'a_verifier');
        fdj[q] = { soldeEur: cumF.fdjCentimes / 100, ecartsRegularises: delFdj.length > 0 && !nonRegul && cumF.fdjCentimes === 0, nbLignes: delFdj.length, sansMontant: cumF.sansMontant };
      });
      return { jour, caisse, fdj };
    } catch (e) { console.error('Écarts officiels indisponibles (risques caisse/FDJ):', e); return null; }
  }

  // RQ-C1 point 2 — série de conformité RÉELLE. Un jour est conforme si toutes
  // les lignes de ce jour le sont ; on compte les jours consécutifs, du plus
  // récent vers le plus ancien, jusqu'au premier jour non conforme. Les jours
  // sans ligne ne cassent rien (aucune page ouverte ≠ non-conformité).
  function compterConformesConsecutifs(items) {
    const parJour = {};
    (items || []).forEach(it => {
      if (!it || !it.date) return;
      const j = String(it.date).slice(0, 10);
      parJour[j] = (j in parJour ? parJour[j] : true) && it.conforme === true;
    });
    let n = 0;
    const jours = Object.keys(parJour).sort().reverse();
    for (let k = 0; k < jours.length; k++) { if (!parJour[jours[k]]) break; n++; }
    return n;
  }

  // Séries { caisse: {quart: n}, fdj: {quart: n} }. Revue Guardian 7254778548 :
  // la conformité n'est JAMAIS recalculée ici. Les audits et contrôles FDJ
  // validés des 90 derniers jours sont énumérés (un quart sans écart ne produit
  // aucune ligne dans le moteur Écarts), puis leur conformité vient des lignes
  // OFFICIELLES de NexusEcartsDonnees.chargerEcartsConsolides (statut et écart
  // final en centimes). Non conforme = manque final (négatif) non justifié :
  // clôturé sans cause connue, ou resté à vérifier. Un excédent n'est pas un
  // manque ; un manque clôturé et expliqué, ou régularisé, ne coupe pas la série.
  // Moteur officiel indisponible ou lecture en échec => null (aucune progression).
  const STATUTS_MANQUE_NON_JUSTIFIE = ['cloture_non_explique', 'a_verifier'];
  function estManqueNonJustifie(l) {
    const c = Math.round(Number(l.ecartFinal) * 100);
    return isFinite(c) && c < 0 && STATUTS_MANQUE_NON_JUSTIFIE.indexOf(l.statut) !== -1;
  }
  // Série FDJ — MÊME définition que le serveur (risque_traiter, RQ-S1a) :
  // verdict officiel `resultat_controle` lu tel quel. `conforme` et
  // `avec_ecart` sont conformes ; un excédent n'est pas un manque ;
  // `a_regulariser` portant un manque (ecart < 0) est non conforme, même
  // soldé ensuite. `a_revoir`, `non_comparable`, vide, non validé : ignorés.
  // Un jour est non conforme si un de ses contrôles l'est.
  function controleFdjConforme(c) {
    return !(c.resultat_controle === 'a_regulariser' && Math.round(Number(c.ecart || 0) * 100) < 0);
  }
  function serieFdjConforme(controles) {
    const EN_COMPTE = ['conforme', 'avec_ecart', 'a_regulariser'];
    const jours = {};
    (controles || []).forEach(c => {
      if (!c || !c.date || !c.valide_le || EN_COMPTE.indexOf(c.resultat_controle) === -1) return;
      const j = String(c.date).slice(0, 10);
      jours[j] = (jours[j] !== false) && controleFdjConforme(c);
    });
    return compterConformesConsecutifs(Object.keys(jours).map(j => ({ date: j, conforme: jours[j] })));
  }
  async function chargerSeriesConformite(client, siteId) {
    const ED = global.NexusEcartsDonnees;
    if (!ED || typeof ED.chargerEcartsConsolides !== 'function') return null;
    const depuis = await depuisStation(siteId, 90);
    if (!depuis) return null;
    const out = { caisse: {}, fdj: {} };
    try {
      const jour = await jourStation(siteId);
      if (!jour) return null;
      const lignes = await ED.chargerEcartsConsolides(client, siteId, { dateDebut: depuis, dateFin: jour });
      if (!Array.isArray(lignes)) return null;
      const nonConformeCaisse = {};
      lignes.forEach(l => {
        if (!l || !l.date || !l.quart || !estManqueNonJustifie(l)) return;
        const cle = `${String(l.date).slice(0, 10)}|${l.quart}`;
        if (l.activite !== 'fdj') nonConformeCaisse[cle] = true;
      });
      const { data: audits, error: e0 } = await client.from('audits_caisse')
        .select('id, date, quart, valide_le').eq('site', siteId).gte('date', depuis);
      if (e0) return null;
      const parQ = {};
      (audits || []).forEach(a => {
        if (!a.valide_le) return; // non validé : ni conforme ni non conforme, ne compte pas
        const cle = `${String(a.date).slice(0, 10)}|${a.quart}`;
        (parQ[a.quart] = parQ[a.quart] || []).push({ date: a.date, conforme: !nonConformeCaisse[cle] });
      });
      Object.keys(parQ).forEach(q => { out.caisse[q] = compterConformesConsecutifs(parQ[q]); });
      const { data: shifts, error: e1 } = await client.from('fdj_shifts')
        .select('id, quart, date').eq('site', siteId).gte('date', depuis);
      if (e1) return null;
      const infoShift = {};
      (shifts || []).forEach(s => { infoShift[s.id] = s; });
      const ids = Object.keys(infoShift);
      if (ids.length) {
        const { data: ctrls, error: e2 } = await client.from('fdj_cash_controls')
          .select('shift_id, resultat_controle, ecart, valide_le').in('shift_id', ids);
        if (e2) return null;
        const parQf = {};
        (ctrls || []).forEach(c => {
          const sh = infoShift[c.shift_id]; if (!sh) return;
          (parQf[sh.quart] = parQf[sh.quart] || []).push({ date: sh.date, resultat_controle: c.resultat_controle, ecart: c.ecart, valide_le: c.valide_le });
        });
        Object.keys(parQf).forEach(q => { out.fdj[q] = serieFdjConforme(parQf[q]); });
      }
    } catch (e) { console.error('Séries de conformité (risque):', e); return null; }
    return out;
  }

  // RQ-C1 point 1 — produits d'inventaire effectivement mesurés ce mois dont
  // l'alerte est CLOSE (résolue) : mesurés et normaux, pas « mesure absente ».
  async function chargerProduitsInventaireMesures(client, siteId) {
    const depuis = await depuisStation(siteId, 30);
    if (!depuis) return null;
    try {
      const { data, error } = await client.from('inventaire_alertes')
        .select('statut, nature_confirmee, inventaire_zone_produit(designation)')
        .eq('site', siteId).eq('statut', 'resolue').gte('cree_le', `${depuis}T00:00:00`);
      if (error) return null;
      const out = {};
      (data || []).forEach(r => {
        const d = r.inventaire_zone_produit && r.inventaire_zone_produit.designation;
        if (d) out[d] = { natureConfirmee: r.nature_confirmee || null };
      });
      return out;
    } catch (e) { return null; }
  }

  async function qualifierEtEnregistrerRisquesPilote(client, siteId, params) {
    const {
      rowsBrut, periodeAffichage, categoriesEnEcart, agregationCaisseParQuart, autonomiesCarburant,
      alertesInventaire, agregationCaisseFdjParQuart, ponctualiteCollaborateurs,
      // RQ-C1 point 10 : paire de périodes issue de NexusPeriodes.analyserPeriodes
      // ({actuelle, precedente}) ; absente => comparabilité non affirmée.
      paire, ecartsOfficiels: ecartsOfficielsParam,
      // RQ-C1 points 1-2 : séries réelles et produits mesurés (chargés ici si absents).
      seriesConformite: seriesParam, produitsInventaireMesures: produitsMesuresParam,
      categoriesMesurees,
    } = params || {};
    if (!global.NexusRisques) { console.error('NexusRisques non chargé — inclure nexus-risques-moteur.js avant nexus-risques-donnees.js.'); return []; }
    const R = global.NexusRisques;

    // 30/08/2026 (v2.305, "ok attaque") : chaque domaine ne fait plus
    // qu'ajouter un CANDIDAT (objet en mémoire, pas de Promise ni d'appel
    // Supabase) au tableau `candidats` — l'écriture réelle se fait une
    // seule fois pour tous les domaines, plus bas, via
    // `enregistrerObservationsEnLot`. Le filtre "pas de donnée exploitable"
    // par domaine (ex. `!agg.total`) est INCHANGÉ : il décide juste de ne
    // pas pousser de candidat plutôt que de retourner `Promise.resolve(null)`.
    const candidats = [];

    const off = (agregationCaisseParQuart || agregationCaisseFdjParQuart)
      ? (ecartsOfficielsParam || await chargerEcartsOfficielsParQuart(client, siteId)) : null;

    Object.keys(agregationCaisseParQuart || {}).forEach(quart => {
      const agg0 = agregationCaisseParQuart[quart];
      if (!agg0 || !agg0.total) return;
      // Montants du résultat officiel Écarts ; sans lui, aucun candidat (mesure absente).
      const o = off && off.caisse && off.caisse[quart];
      if (!o) return;
      const agg = Object.assign({}, agg0, { officiel: o });
      const classif = R.qualifierEcartCaisse(agg);
      candidats.push({
        domaine: 'caisse', cleSignal: `caisse:quart:${quart}`, typeSignal: 'ecart_caisse_recurrent',
        secteur: 'Opérations', classification: classif,
        actionRecommandee: `Vérifiez les procédures de comptage du quart ${quart} avec l'équipe concernée.`,
      });
    });

    // Candidat marge d'une catégorie MESURÉE (CA > 0 sur la période affichée) ;
    // null si la catégorie n'a pas de mesure exploitable à ce cycle.
    const candidatMarge = (categorie) => {
      if (!periodeAffichage) return null;
      const rowsCategorie = (rowsBrut || []).filter(r => r.categorie === categorie && r.periode_debut === periodeAffichage.debut);
      const caActuel = rowsCategorie.reduce((s, r) => s + (Number(r.ca) || 0), 0);
      const margeActuelle = rowsCategorie.reduce((s, r) => s + (Number(r.marge) || 0), 0);
      if (!(caActuel > 0)) return null;
      const { margeHistorique, caHistoriqueMoyen } = R.assemblerHistoriqueMargeCategorie(rowsBrut, categorie, periodeAffichage.debut, 3);
      const classif = R.qualifierMargeCategorie({
        categorie, margePctActuelle: (margeActuelle / caActuel) * 100,
        margeHistorique, caActuel, caHistoriqueMoyen,
        // Le moteur juge la comparabilité via NexusPeriodes.paireValide ;
        // marge non calculable (coût inconnu) => données insuffisantes.
        etatMarge: (margeActuelle == null || !isFinite(margeActuelle)) ? 'non_calculable' : 'calculable',
        periodeActuelle: paire && paire.actuelle ? paire.actuelle : null,
        periodePrecedente: paire && paire.precedente ? paire.precedente : null,
      });
      return {
        domaine: 'marge', cleSignal: `marge:categorie:${categorie}`, typeSignal: 'ecart_marge_categorie',
        secteur: 'Marge', classification: classif,
        actionRecommandee: `Vérifiez le prix d'achat et les remises sur la catégorie ${categorie}.`,
      };
    };
    if (periodeAffichage) {
      (categoriesEnEcart || []).forEach(categorie => {
        const c = candidatMarge(categorie);
        if (c) candidats.push(c);
      });
    }

    // Domaine Carburants (Cadrage risques Phase 5, tâche #234, 18/08/2026) —
    // OPTIONNEL : un appelant qui ne passe pas `autonomiesCarburant` (Brief/
    // Cockpit aujourd'hui, avant d'être branchés eux-mêmes) voit simplement
    // ce volet ignoré, jamais un balayage de secours — même discipline que
    // le volet Marge quand `categoriesEnEcart` est absent. Un carburant
    // sans donnée (`null` dans la map) n'est jamais qualifié à sa place.
    Object.keys(autonomiesCarburant || {}).forEach(carburant => {
      const donnee = (autonomiesCarburant || {})[carburant];
      if (!donnee) return;
      const classif = R.qualifierAutonomieCarburant(donnee);
      const cleSignal = `carburant:autonomie:${carburant}`;
      const nomCarburant = R.sujetSignal({ domaine: 'carburant', cle_signal: cleSignal });
      candidats.push({
        domaine: 'carburant', cleSignal, typeSignal: 'autonomie_stock_carburant',
        secteur: 'Carburants', classification: classif,
        actionRecommandee: `Anticipez le réapprovisionnement ${nomCarburant} — vérifiez le délai de livraison du fournisseur.`,
      });
    });

    // Domaine Inventaire (Cadrage risques Phase 6, tâche #235, 18/08/2026)
    // — OPTIONNEL, même discipline que Marge/Carburants ci-dessus : un
    // appelant qui ne passe pas `alertesInventaire` voit ce volet ignoré.
    //
    // P0 corrigé le 30/08/2026 (v2.304, remontée Frédéric — Safari) : la
    // contrainte CHECK sur `nexus_risk_signals.domaine` n'incluait pas
    // 'inventaire' à son lancement (18/08/2026) — chaque écriture échouait
    // en 400 depuis cette date, silencieusement absorbée par le
    // console.error de l'écriture. RAPPEL pour tout nouveau domaine ajouté
    // ici à l'avenir : la liste des valeurs autorisées vit UNIQUEMENT dans
    // la contrainte SQL `nexus_risk_signals_domaine_check` (Article 11 —
    // jamais dupliquée en constante JS qui pourrait diverger de la même
    // façon) ; toujours élargir cette contrainte AVANT d'introduire un
    // nouveau `domaine:` littéral ici, et vérifier après coup par un insert
    // réel (les tests JS de ce fichier utilisent un client Supabase mocké —
    // ils ne peuvent pas attraper une violation de contrainte SQL, seule
    // une vérification contre la base réelle le peut). C'est ce domaine qui
    // génère le plus gros volume de candidats (jusqu'à 93 produits distincts
    // observés en production le 30/08/2026 sur vito-sainte-marie) — la
    // raison directe du passage à l'écriture en lot ci-dessous.
    Object.keys(alertesInventaire || {}).forEach(produitId => {
      const donnee = (alertesInventaire || {})[produitId];
      if (!donnee) return;
      const classif = R.qualifierAlerteInventaire(donnee);
      candidats.push({
        domaine: 'inventaire', cleSignal: `inventaire:produit:${donnee.designation}`, typeSignal: 'alerte_inventaire_recurrente',
        secteur: 'Opérations', classification: classif,
        actionRecommandee: `Vérifiez la fiche produit et le mode de comptage de ${donnee.designation} — une alerte qui revient signale souvent une cause de fond (fiche dupliquée, emplacement ambigu, mode de comptage inadapté), pas juste un comptage isolé à corriger.`,
      });
    });

    // Domaine FDJ — écart de caisse (Cadrage risques Phase 6, 18/08/2026) :
    // réutilise `qualifierEcartCaisse` tel quel (fonction générique, voir
    // commentaire de `chargerAgregationCaisseFdjTousQuarts`), jamais une 2e
    // classification d'écart de caisse.
    Object.keys(agregationCaisseFdjParQuart || {}).forEach(quart => {
      const agg0 = agregationCaisseFdjParQuart[quart];
      if (!agg0 || !agg0.total) return;
      const o = off && off.fdj && off.fdj[quart];
      if (!o) return;
      const agg = Object.assign({}, agg0, { officiel: { manquesEur: o.soldeEur < 0 ? -o.soldeEur : 0, pireManqueEur: o.soldeEur < 0 ? -o.soldeEur : 0 } });
      const classif = R.qualifierEcartFdj(agg, o.soldeEur);
      candidats.push({
        domaine: 'fdj', cleSignal: `fdj:quart:${quart}`, typeSignal: 'ecart_caisse_fdj_recurrent',
        secteur: 'FDJ', classification: classif,
        actionRecommandee: `Vérifiez les procédures de comptage FDJ du quart ${quart} avec l'équipe concernée.`,
      });
    });

    // Domaine Équipe — ponctualité (Cadrage risques Phase 6, 18/08/2026) :
    // un signal par collaborateur AYANT AU MOINS UN RETARD sur la fenêtre —
    // jamais un signal agrégé au niveau site (voir le commentaire de
    // `qualifierPonctualiteCollaborateur` dans nexus-risques-moteur.js).
    // Décision du gérant (27/11/2026) : aucun signal nominal tiré du pointage
    // au premier niveau (ni carte, ni liste « à surveiller », ni Conseiller).
    // Le calcul (qualifierPonctualiteCollaborateur) reste dans le moteur ;
    // les faits restent lisibles au niveau 3 (écran Équipe). Aucun candidat
    // `ponctualite_recurrente` n'est donc émis ici.

    // RQ-C1 — cycle de vie : état d'observation de CHAQUE signal connu des
    // domaines évalués à ce cycle, et condition de fermeture alimentée par les
    // résultats officiels (jamais recalculés ici). Rien n'est « résolu » par ce
    // chemin : seule l'action explicite d'un manager résout (risque_traiter).
    const domainesEvalues = new Set();
    if (agregationCaisseParQuart) domainesEvalues.add('caisse');
    if (periodeAffichage && categoriesEnEcart) domainesEvalues.add('marge');
    if (autonomiesCarburant) domainesEvalues.add('carburant');
    if (alertesInventaire) domainesEvalues.add('inventaire');
    if (agregationCaisseFdjParQuart) domainesEvalues.add('fdj');

    const maintenant = new Date();
    // RQ-C1 point 3 : jour de la STATION (jamais le jour UTC de l'appareil).
    // Indéterminé => null : aucune progression de fermeture à ce cycle.
    const jourCycle = (periodeAffichage || agregationCaisseParQuart || agregationCaisseFdjParQuart || autonomiesCarburant || alertesInventaire)
      ? (await jourStation(siteId)) || null : null;
    const cleMarge = paire && paire.actuelle && paire.actuelle.debut ? String(paire.actuelle.debut) : jourCycle;
    const series = (agregationCaisseParQuart || agregationCaisseFdjParQuart)
      ? (seriesParam !== undefined ? seriesParam : await chargerSeriesConformite(client, siteId)) : null;
    const produitsMesures = alertesInventaire
      ? (produitsMesuresParam !== undefined ? produitsMesuresParam : await chargerProduitsInventaireMesures(client, siteId)) : null;
    let existants = {};
    let tousExistants = [];
    try {
      existants = await chargerSignauxExistantsParCles(client, siteId, candidats.map(c => c.cleSignal));
      const { data } = await client.from('nexus_risk_signals').select('*').eq('site_id', siteId).neq('statut', 'resolu');
      tousExistants = (data || []).filter(r => r.type_signal !== 'ponctualite_recurrente' && domainesEvalues.has(r.domaine));
      // Les candidats « mesurés normaux » ajoutés plus bas ont aussi leur ligne connue :
      // sans elle, leur compteur repartirait de 0 (preuve réécrite en bloc côté serveur).
      tousExistants.forEach(r => { if (!existants[r.cle_signal]) existants[r.cle_signal] = r; });
    } catch (e) { console.error('Chargement des signaux connus (cycle de vie):', e); }

    // Un cycle conforme = résultat officiel mesuré, sans manque non justifié, confiance exploitable.
    const estConforme = (c) => {
      const cl = c.classification || {};
      const pr = cl.preuve || {};
      if (cl.conforme === true || pr.conforme === true) return true;
      // FDJ : « Signal faible » sans impact reste conforme (le parcours de fermeture ne change pas, 409#7781902572 question 5).
      const niveauOk = cl.niveau === 'anomalie' || (c.domaine === 'fdj' && cl.niveau === 'signal_faible');
      return niveauOk && cl.niveauConfiance !== 'D' && cl.tailleEchantillon !== 0
        && !(Number(cl.impactMesureEur) > 0) && !(Number(cl.impactPotentielEur) > 0);
    };

    // RQ-C1 point 1 — signal connu, MESURÉ ce cycle et normal : il est observé
    // (normale_observee, progression vers la fermeture), pas « mesure absente ».
    const dejaCandidat = new Set(candidats.map(c => c.cleSignal));
    // Catégories dont la marge est mesurée sur la période affichée (CA > 0).
    const mesureesMarge = Array.isArray(categoriesMesurees) ? categoriesMesurees
      : (periodeAffichage ? Array.from(new Set((rowsBrut || []).filter(r => r.periode_debut === periodeAffichage.debut).map(r => r.categorie))) : null);
    tousExistants.forEach(r => {
      if (dejaCandidat.has(r.cle_signal)) return;
      if (r.domaine === 'marge' && mesureesMarge) {
        const cat = String(r.cle_signal).slice('marge:categorie:'.length);
        if (mesureesMarge.indexOf(cat) < 0) return;
        const c = candidatMarge(cat);
        if (c) { candidats.push(c); dejaCandidat.add(c.cleSignal); }
      } else if (r.domaine === 'inventaire' && produitsMesures) {
        const des = String(r.cle_signal).slice('inventaire:produit:'.length);
        const m = produitsMesures[des];
        if (!m) return;
        candidats.push({
          domaine: 'inventaire', cleSignal: r.cle_signal, typeSignal: r.type_signal, secteur: r.secteur,
          actionRecommandee: r.action_recommandee,
          // Revue Guardian 7254778548 (B) : l'alerte close ne porte aucune confiance
          // officielle ; on n'en invente pas (null), le niveau existant est conservé.
          classification: { niveau: r.niveau, niveauConfiance: null, conforme: true, etatObservation: 'normale_observee',
            impactMesureEur: r.impact_mesure_eur, impactPotentielEur: r.impact_potentiel_eur,
            recurrenceCount: r.recurrence_count, motif: 'produit mesuré, alerte close',
            preuve: { conforme: true, natureConfirmee: m.natureConfirmee } },
        });
        dejaCandidat.add(r.cle_signal);
      }
    });

    candidats.forEach(c => {
      const cl = c.classification || {};
      const ex = existants[c.cleSignal] || null;
      const exF = (ex && ex.preuve && ex.preuve.fermeture) || {};
      const conforme = estConforme(c);
      const cycleCle = c.domaine === 'marge' ? cleMarge : jourCycle;
      const prec = Number(c.domaine === 'marge' ? exF.periodesComparablesConformesConsecutives : exF.conformesConsecutifs) || 0;
      const quartCle = String(c.cleSignal).split(':').pop();
      let n;
      let cleEnregistree = cycleCle;
      if (cycleCle == null) {
        // Jour de station indéterminé : aucune progression ce cycle.
        n = prec; cleEnregistree = exF.derniereCle || null;
      } else if ((c.domaine === 'caisse' || c.domaine === 'fdj') && series) {
        // Série RÉELLE (audits / contrôles datés), jamais un compteur de visites.
        const serie = series[c.domaine] || {};
        n = typeof serie[quartCle] === 'number' ? serie[quartCle] : (conforme ? prec : 0);
        if (!conforme) n = 0;
      } else if (c.domaine === 'caisse' || c.domaine === 'fdj') {
        n = prec; cleEnregistree = exF.derniereCle || null; // série illisible : aucune progression
      } else {
        const nouveauCycle = exF.derniereCle !== cycleCle;
        n = nouveauCycle ? (conforme ? prec + 1 : 0) : prec;
      }
      const donnee = c.domaine === 'inventaire' ? ((alertesInventaire || {})[Object.keys(alertesInventaire || {}).find(k => (alertesInventaire[k] || {}).designation === String(c.cleSignal).slice('inventaire:produit:'.length))] || (produitsMesures || {})[String(c.cleSignal).slice('inventaire:produit:'.length)] || {})
        : c.domaine === 'fdj' ? ((off && off.fdj) || {})[String(c.cleSignal).slice('fdj:quart:'.length)] || {} : {};
      const ctx = {
        conformesConsecutifs: n, periodesComparablesConformesConsecutives: n,
        ecartsRegularises: donnee.ecartsRegularises === true,
        autonomieSuffisante: conforme, donneesFiables: cl.niveauConfiance === 'A' || cl.niveauConfiance === 'B',
        recompteConforme: donnee.recompteConforme === true,
        ecartExpliqueEtRegularisationVerifiee: donnee.ecartExpliqueEtRegularisationVerifiee === true,
        natureConfirmee: donnee.natureConfirmee || (cl.preuve || {}).natureConfirmee, recurrence: cl.recurrenceCount || 0,
      };
      const ferm = R.evaluerConditionFermeture(c.domaine, ctx);
      const etat = R.determinerEtatObservation({ qualification: cl, niveauPrecedent: ex ? ex.niveau : null, observeConforme: conforme });
      // Lot D : le serveur a besoin de la fin de période (marge) et du délai propre du
      // produit (inventaire) pour dater « sans mesure récente » ; rien d'autre n'est inventé.
      const extraDelai = {};
      if (c.domaine === 'marge' && periodeAffichage && periodeAffichage.fin) extraDelai.periode_fin = String(periodeAffichage.fin).slice(0, 10);
      if (c.domaine === 'inventaire') {
        const d = donnee.delaiMaxJours != null ? donnee.delaiMaxJours
          : (ex && ex.preuve && ex.preuve.delai_max_jours_sans_controle != null ? ex.preuve.delai_max_jours_sans_controle : null);
        if (d != null) extraDelai.delai_max_jours_sans_controle = Number(d);
      }
      c.classification = Object.assign({}, cl, { preuve: Object.assign({}, cl.preuve || {}, extraDelai, {
        etat_observation: etat,
        fermeture: { ferme: ferm.ferme, motifs: ferm.motifs, conformesConsecutifs: n, periodesComparablesConformesConsecutives: n,
          progression: ferm.motifs[0], derniereCle: cleEnregistree, evalueLe: maintenant.toISOString() },
      }) });
    });

    // Signaux connus d'un domaine évalué mais absents de ce cycle : « mesure absente »
    // (jamais « normale », jamais « résolu »). Niveau, mesure et compteurs conservés.
    const cles = new Set(candidats.map(c => c.cleSignal));
    tousExistants.forEach(r => {
      if (cles.has(r.cle_signal)) return;
      candidats.push({
        domaine: r.domaine, cleSignal: r.cle_signal, typeSignal: r.type_signal, secteur: r.secteur,
        actionRecommandee: r.action_recommandee,
        classification: { niveau: r.niveau, niveauConfiance: r.niveau_confiance, etatObservation: 'mesure_absente',
          impactMesureEur: r.impact_mesure_eur, impactPotentielEur: r.impact_potentiel_eur,
          recurrenceCount: r.recurrence_count, motif: 'mesure absente à ce cycle',
          preuve: Object.assign({}, r.preuve || {}, { etat_observation: 'mesure_absente' }) },
      });
    });

    await enregistrerObservationsEnLot(client, siteId, candidats);
    return chargerSignauxSite(client, siteId, { statut: 'surveille' });
  }

  // ------------------------------------------------------------
  // SOURCE — DOMAINE PILOTE MARGE
  // ------------------------------------------------------------

  // Périodes d'import disponibles pour le site, hors période en cours,
  // triées de la plus récente à la plus ancienne — la "propre référence
  // historique" de qualifierMargeCategorie() vient de ces périodes.
  async function chargerPeriodesAnterieures(client, siteId, periodeActuelleDebut, limite) {
    const { data, error } = await client.from('products')
      .select('periode_debut, periode_fin').eq('site', siteId).neq('periode_debut', periodeActuelleDebut)
      .order('periode_debut', { ascending: false });
    if (error) { console.error('Chargement périodes antérieures (risque marge):', error); return []; }
    const vues = new Set();
    const periodes = [];
    (data || []).forEach(r => {
      const cle = `${r.periode_debut}|${r.periode_fin}`;
      if (!vues.has(cle)) { vues.add(cle); periodes.push({ debut: r.periode_debut, fin: r.periode_fin }); }
    });
    return periodes.slice(0, limite || 3);
  }

  // marge% et CA d'une catégorie sur une période donnée — agrégation
  // faite ici en JS à partir des lignes brutes (même discipline que
  // nexus-marge.js, jamais une agrégation SQL opaque qui masquerait
  // comment le pourcentage est obtenu).
  async function chargerMargeCategoriePeriode(client, siteId, categorie, periodeDebut) {
    const { data, error } = await client.from('products')
      .select('ca, marge').eq('site', siteId).eq('categorie', categorie).eq('periode_debut', periodeDebut);
    if (error) { console.error('Chargement marge catégorie/période (risque):', error); return null; }
    const rows = data || [];
    const ca = rows.reduce((s, r) => s + (Number(r.ca) || 0), 0);
    const marge = rows.reduce((s, r) => s + (Number(r.marge) || 0), 0);
    if (!(ca > 0)) return null;
    return { ca, margePct: (marge / ca) * 100 };
  }

  // Orchestration : assemble l'historique complet (margeHistorique,
  // caHistoriqueMoyen) attendu par NexusRisques.qualifierMargeCategorie().
  async function chargerHistoriqueMargeCategorie(client, siteId, categorie, periodeActuelleDebut, nbPeriodes) {
    const periodes = await chargerPeriodesAnterieures(client, siteId, periodeActuelleDebut, nbPeriodes);
    const resultats = await Promise.all(periodes.map(p => chargerMargeCategoriePeriode(client, siteId, categorie, p.debut)));
    const valides = resultats.filter(Boolean);
    if (!valides.length) return { margeHistorique: [], caHistoriqueMoyen: null };
    return {
      margeHistorique: valides.map(v => v.margePct),
      caHistoriqueMoyen: valides.reduce((s, v) => s + v.ca, 0) / valides.length,
    };
  }

  // ------------------------------------------------------------
  // SOURCE — DOMAINE PILOTE 4 INVENTAIRE (Cadrage risques Phase 6, tâche
  // #235, 18/08/2026). Réutilise deux chargeurs DÉJÀ écrits et testés dans
  // `nexus-inventaire-manager-donnees.js` — jamais une 2e requête inventée
  // ici pour la même donnée (Article 11) :
  //   - `chargerAlertesOuvertesPeriode` : alertes ouvertes/en_cours du
  //     site, avec `gravite`/`valeur_estimee`/désignation produit déjà
  //     jointe — la SITUATION actuelle.
  //   - `chargerHistoriqueEcartsRecents` : alertes `ecart_ouverture` (tout
  //     statut confondu, y compris déjà résolues) des 14 derniers jours —
  //     la RÉCURRENCE réelle, y compris les écarts qui reviennent après
  //     avoir été traités une première fois (exactement le type de motif
  //     que l'incident Glaçons Crystal du 18/08/2026 aurait dû faire
  //     remonter : un produit dont l'historique de comptage se dérobe de
  //     façon répétée).
  //
  // Retourne une map { [produit_id]: { designation, gravite, nbAlertesRecentes, valeurEstimeeTotal } }
  // — un produit sans aucune alerte ouverte n'apparaît pas dans la map
  // (jamais une entrée à moitié remplie qui laisserait croire à une
  // mesure partielle, même précédent que Carburants Phase 5).
  // `RANG_GRAVITE_ALERTE` : seules deux valeurs existent en base
  // aujourd'hui ('critique'/'attention', voir `inventaire_alertes.gravite`)
  // — un produit avec plusieurs alertes ouvertes de gravités différentes
  // remonte sous la PIRE des deux, jamais une moyenne qui diluerait le cas
  // le plus grave (même principe que `qualifierAlerteInventaire` lui-même,
  // qui ne réévalue pas la gravité, seulement la pire déjà posée).
  const RANG_GRAVITE_ALERTE = { attention: 0, critique: 1 };

  async function chargerAlertesInventaireAQualifier(client, siteId) {
    const D = global.NexusInventaireManagerDonnees;
    if (!D) { console.error('NexusInventaireManagerDonnees non chargé — inclure nexus-inventaire-manager-donnees.js avant nexus-risques-donnees.js pour qualifier Inventaire.'); return {}; }
    const aujourdhui = await jourStation(siteId);
    if (!aujourdhui) { console.error('Jour de la station indéterminé — alertes inventaire non qualifiées.'); return {}; }
    const fenetreLarge = global.nexusDecalerJour(aujourdhui, -30);
    const [alertesOuvertes, historiqueEcarts] = await Promise.all([
      D.chargerAlertesOuvertesPeriode(client, siteId, fenetreLarge, aujourdhui),
      D.chargerHistoriqueEcartsRecents(client, siteId), // fenêtre fixe 14 jours, propre à ce chargeur existant.
    ]);
    const recurrenceParProduit = {};
    (historiqueEcarts || []).forEach(r => { if (r.produit_id) recurrenceParProduit[r.produit_id] = (recurrenceParProduit[r.produit_id] || 0) + 1; });
    const resultat = {};
    (alertesOuvertes || []).forEach(a => {
      if (!a.produit_id) return; // alerte transversale au quart (ex. cloture_en_retard), pas rattachable à un produit précis — hors périmètre de ce domaine.
      const designation = a.inventaire_zone_produit ? a.inventaire_zone_produit.designation : a.produit_id;
      if (!resultat[a.produit_id]) resultat[a.produit_id] = { designation, gravite: a.gravite || null, valeurEstimeeTotal: 0, natureConfirmee: null, controleManagerRequis: false };
      const entree = resultat[a.produit_id];
      // RQ-C1 point 11 : seule nature_confirmee = 'ecart_stock_reel' confirme ;
      // le statut controle_manager_requis ne fait que signaler une incohérence.
      if (a.nature_confirmee === 'ecart_stock_reel') entree.natureConfirmee = 'ecart_stock_reel';
      else if (a.nature_confirmee && !entree.natureConfirmee) entree.natureConfirmee = a.nature_confirmee;
      if (a.statut === 'controle_manager_requis') entree.controleManagerRequis = true;
      if (RANG_GRAVITE_ALERTE[a.gravite] > RANG_GRAVITE_ALERTE[entree.gravite]) entree.gravite = a.gravite;
      entree.valeurEstimeeTotal += Number(a.valeur_estimee) || 0;
    });
    Object.keys(resultat).forEach(produitId => {
      resultat[produitId].nbAlertesRecentes = recurrenceParProduit[produitId] || 1;
    });
    // Lot D : délai propre du produit (fiche produit ou défaut de sa famille, fonction
    // du moteur Inventaire) ; le délai « sans mesure récente » en est le double.
    const IM = global.NexusInventaireMoteur;
    const ids = Object.keys(resultat);
    if (IM && typeof IM.delaiMaxJours === 'function' && ids.length) {
      try {
        const { data: regles, error: eReg } = await client.from('inventaire_regles_produit')
          .select('produit_id, frequence_controle, delai_max_jours_sans_controle').eq('site', siteId).in('produit_id', ids);
        if (!eReg) {
          const parProduit = {};
          (regles || []).forEach(r => { parProduit[r.produit_id] = r; });
          ids.forEach(id => { resultat[id].delaiMaxJours = IM.delaiMaxJours(parProduit[id] || null); });
        }
      } catch (e) { console.error('Délai de contrôle des produits (risque):', e); }
    }
    return resultat;
  }

  // ------------------------------------------------------------
  // SOURCE — DOMAINE PILOTE 5 FDJ (écart de caisse, Cadrage risques
  // Phase 6, 18/08/2026). Réutilise `NexusRisques.qualifierEcartCaisse`
  // TEL QUEL (fonction générique malgré son nom — elle ne connaît aucun
  // détail propre à la Caisse boutique/piste, elle attend juste un objet
  // {ecartCumule, total, parStatut}) plutôt que d'écrire une 2e fonction
  // de classification pour un 2e type d'écart de caisse (Article 11) :
  // seule l'agrégation ci-dessous, propre aux colonnes de
  // `fdj_cash_controls`, est nouvelle. Même construction que
  // `chargerAgregationCaisseTousQuarts` (agrégation par quart), sur une
  // table différente.
  async function chargerAgregationCaisseFdjTousQuarts(client, siteId, depuisNJours) {
    const depuis = await depuisStation(siteId, depuisNJours || 30);;
    if (!depuis) { console.error('Jour de la station indéterminé — fenêtre non calculée.'); return {}; }
    const { data: shifts, error: e1 } = await client.from('fdj_shifts')
      .select('id, quart').eq('site', siteId).gte('date', depuis);
    if (e1) { console.error('Chargement quarts FDJ (risque):', e1); return {}; }
    const quartParShift = {};
    (shifts || []).forEach(s => { quartParShift[s.id] = s.quart; });
    const shiftIds = Object.keys(quartParShift);
    if (!shiftIds.length) return {};
    const { data: controles, error: e2 } = await client.from('fdj_cash_controls')
      .select('shift_id, ecart, statut, versements_regularisation').in('shift_id', shiftIds);
    if (e2) { console.error('Chargement écarts caisse FDJ (risque):', e2); return {}; }
    const parQuart = {};
    (controles || []).forEach(c => {
      const quart = quartParShift[c.shift_id];
      if (!quart) return;
      if (!parQuart[quart]) parQuart[quart] = { total: 0, ecartCumule: 0, solde: 0, parStatut: { conforme: 0, surveiller: 0, anomalie: 0, critique: 0, a_regulariser: 0 } };
      const agg = parQuart[quart];
      agg.total++;
      // RQ-C1 point 8 : solde SIGNÉ après compensation autorisée. `ecart` est
      // déjà net des régularisations de caisse (caisseAttendue) ; on y ajoute
      // les versements de régularisation. Approximation documentée : le moteur
      // FDJ n'expose pas de solde mensuel prêt à lire.
      agg.solde += (Number(c.ecart) || 0) + (Number(c.versements_regularisation) || 0);
      agg.ecartCumule += Math.abs(Number(c.ecart) || 0);
      // RISQUES-FDJ-OCCURRENCES : une occurrence FDJ = un contrôle « à régulariser »,
      // quel que soit le montant ; la clé `anomalie` garde son sens Verify.
      if (c.statut === 'a_regulariser') agg.parStatut.a_regulariser++;
      else if (agg.parStatut[c.statut] != null) agg.parStatut[c.statut]++;
    });
    return parQuart;
  }

  // ------------------------------------------------------------
  // SOURCE — DOMAINE PILOTE 6 ÉQUIPE (ponctualité, Cadrage risques Phase
  // 6, 18/08/2026). Requête DÉLIBÉRÉMENT filtrée par `site` — à la
  // différence de `chargerDomaineEquipe` (nexus-brief-donnees.js), qui ne
  // filtre pas par site depuis sa toute première version (comportement
  // documenté et volontairement inchangé là-bas). Persister un signal de
  // risque sous un `site_id` alors que les pointages viendraient de tous
  // les sites serait une vraie corruption des données (Article 5 : jamais
  // propager un raccourci existant dans une nouvelle table qui, elle,
  // s'appuie structurellement sur le site) — ce n'est donc pas une
  // 2e version divergente d'un même calcul, mais une correction du
  // périmètre, nécessaire pour ce nouvel usage précis.
  //
  // Retourne une map { [employeeId]: { nom, nbRetards, totalPointages } }
  // — un collaborateur sans retard n'apparaît pas dans la map.
  async function chargerPonctualiteCollaborateursAQualifier(client, siteId, depuisNJours) {
    // Lot A4-4 : règle unique nexus-ponctualite.js, fenêtre commune de 30 jours
    // (défaut ; un appelant peut encore passer `depuisNJours`).
    const P = global.NexusPonctualite;
    const jour = await jourStation(siteId);
    const fen = jour ? P.fenetre(jour, depuisNJours || P.FENETRE_JOURS) : null;
    if (!fen) { console.error('Jour de la station indéterminé — fenêtre non calculée.'); return {}; }
    const { data, error } = await P.charger(client, siteId, fen.debut, fen.fin);
    if (error) { console.error('Chargement ponctualité (risque équipe):', error); return {}; }
    const par = P.tauxPonctualite(data, fen).parCollaborateur;
    const resultat = {};
    Object.keys(par).forEach(id => { if (par[id].nbRetards > 0) resultat[id] = par[id]; });
    return resultat;
  }

  global.NexusRisquesDonnees = {
    chargerSignalExistant, chargerSignauxSite, enregistrerObservation, resoudreSignal,
    resoudreSignalDetail, traiterSignal, ACTIONS_GESTE, fermetureVerifiable, serieFdjConforme, LIBELLE_FERMETURE_NON_VERIFIABLE,
    chargerSignauxExistantsParCles, construireLigneSignal, enregistrerObservationsEnLot,
    chargerAgregationCaisseQuart, chargerAgregationCaisseTousQuarts,
    chargerPeriodesAnterieures, chargerMargeCategoriePeriode, chargerHistoriqueMargeCategorie,
    chargerAutonomiesCarburantAvecHistorique,
    chargerAlertesInventaireAQualifier, chargerAgregationCaisseFdjTousQuarts, chargerEcartsOfficielsParQuart, chargerPonctualiteCollaborateursAQualifier,
    qualifierEtEnregistrerRisquesPilote, chargerSeriesConformite,
  };
})(typeof window !== 'undefined' ? window : globalThis);
