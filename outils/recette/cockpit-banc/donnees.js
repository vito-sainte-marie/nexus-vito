// NEXUS — banc de recette du Cockpit : jeux de DONNÉES DE TEST (fictives).
// Aucune valeur réelle : sites, noms, articles, montants et dates sont inventés. Le module sert au navigateur (amorce.js) et à Node (test, serveur).
// Les dates sont relatives à `maintenant` : un jeu reste « du jour » quel que soit le jour où on l'ouvre.
(function (global) {
  'use strict';
  const SITE = 'site-test-banc', AUTRE_SITE = 'site-autre-banc';
  const JOUR = 86400000;
  const iso = (t) => new Date(t).toISOString();
  const ymd = (t) => iso(t).slice(0, 10);

  // Rôles : l'identité que la page lit dans `employees` (nexusRequireAuth). Aucune authentification réelle.
  const ROLES = {
    gerant: { id: 'emp-banc-gerant', username: 'gerant.banc', nom: 'Gérante Banc', role: 'gerant', est_createur: false, site_id: SITE },
    manager: { id: 'emp-banc-manager', username: 'manager.banc', nom: 'Manager Banc', role: 'manager', est_createur: false, site_id: SITE },
    employe: { id: 'emp-banc-employe', username: 'employe.banc', nom: 'Employé Banc', role: 'caissier', est_createur: false, site_id: SITE },
    createur: { id: 'emp-banc-createur', username: 'createur.banc', nom: 'Créateur Banc', role: 'employe', est_createur: true, site_id: SITE },
  };

  const ARTICLE_LONG = 'Article de test à libellé volontairement très long pour vérifier le retour à la ligne sans troncature, conditionnement familial de douze unités assorties';

  // --- Briques : chaque fonction rend des lignes de table ou une réponse de RPC.
  function caisse(n, o, t0) {
    o = o || {};
    return Array.from({ length: n }, (_, i) => ({
      site: SITE, audit_id: 'audit-banc-' + (i + 1), date: ymd(t0 - (i + 1) * JOUR), quart: ['matin', 'apres-midi', 'soir'][i % 3],
      statut: i < (o.critiques != null ? o.critiques : n) ? 'critique' : 'anomalie', ecart_total: o.montants ? [1234567.891, 0.5, 98765.4321, 12.05][i % 4] : [48.5, 12.2, 130.75, 9.9][i % 4],
      montant_dominant: null, cote_dominant: ['piste', 'boutique'][i % 2], employee_nom: i % 3 === 0 ? 'Employé Test ' + String.fromCharCode(65 + (i % 26)) : null,
    }));
  }
  function rappels(n, o, t0) {
    o = o || {};
    return Array.from({ length: n }, (_, i) => ({
      id: 'rappel-banc-' + (i + 1), site: SITE, fait: false, fait_le: null, created_at: iso(t0 - 10 * JOUR),
      texte: o.longs ? 'Rappel de test n° ' + (i + 1) + ' : ' + ARTICLE_LONG + ', à traiter avant la prochaine passation de commande' : 'Rappel de test n° ' + (i + 1),
      date_echeance: ymd(t0 + (i % 5 - 2) * JOUR),
    }));
  }
  function signaux(n, o, t0) {
    o = o || {};
    const domaines = ['fdj', 'marge', 'carburant', 'stock', 'caisse'];
    return Array.from({ length: n }, (_, i) => ({
      id: 'signal-banc-' + (i + 1), site_id: SITE, statut: 'surveille', statut_risque: 'actif', niveau: i % 2 ? 'risque_avere' : 'anomalie', niveau_confiance: 'A',
      domaine: domaines[i % domaines.length], cle_signal: 'cle-banc-' + (i + 1), type_signal: 'ecart_caisse', preuve: {}, historique_transitions: [],
      derniere_detection_le: iso(o.anciens ? t0 - 40 * JOUR : t0 - 3600000), premiere_detection_le: iso(t0 - 45 * JOUR), action_declaree_le: null, resolu_le: null,
    }));
  }
  function stock(n, o, t0) {
    return Array.from({ length: n }, (_, i) => ({
      produit_id: 'produit-banc-' + (i + 1), designation: (o && o.longs) ? ARTICLE_LONG + ' n° ' + (i + 1) : 'Article test ' + String(i + 1).padStart(2, '0'), categorie: 'Rayon test ' + (i % 3 + 1),
      actif: true, stock_reference: 0, stock_reference_nature: 'reel', stock_reel_observe: 0, stock_reel_observe_le: iso(t0 - 2 * JOUR), stock_reel_le: iso(t0 - 2 * JOUR), stock_reference_le: iso(t0 - 2 * JOUR), stock_reel_source: 'inventaire', stock_theorique: null,
    }));
  }
  function datesCourtes(n, t0) {
    const liste = Array.from({ length: n }, (_, i) => ({ cle_article: 'dc-banc-' + (i + 1), libelle: 'Produit frais test ' + (i + 1), jours_restants: i % 2 ? 3 + i : -(1 + i), age_jours: 2, date_limite: ymd(t0 + (i % 2 ? 3 + i : -(1 + i)) * JOUR) }));
    return { dernier_releve: iso(t0 - 2 * JOUR), liste };
  }
  function ventes(t0, o) {
    // Deux périodes de 28 jours contiguës ; la seconde finit hier (ou il y a 60 jours : données anciennes).
    const fin2 = ymd(t0 - (o && o.anciennes ? 60 : 1) * JOUR), deb2 = ymd(t0 - ((o && o.anciennes ? 60 : 1) + 27) * JOUR);
    const fin1 = ymd(t0 - ((o && o.anciennes ? 60 : 1) + 28) * JOUR), deb1 = ymd(t0 - ((o && o.anciennes ? 60 : 1) + 55) * JOUR);
    const rows = [];
    for (let i = 0; i < 12; i++) {
      const art = (o && o.longs && i < 3) ? ARTICLE_LONG + ' ' + (i + 1) : 'Article test ' + String(i + 1).padStart(2, '0');
      rows.push({ categorie: 'Rayon test ' + (i % 3 + 1), article: art, ca: 400 + i * 37.5, marge: 90 + i * 8.25, quantite: 40 + i, periode_debut: deb1, periode_fin: fin1 });
      rows.push({ categorie: 'Rayon test ' + (i % 3 + 1), article: art, ca: 420 + i * 41.1, marge: 95 + i * 8.5, quantite: 42 + i, periode_debut: deb2, periode_fin: fin2 });
    }
    return rows;
  }

  // Un jeu : { libelle, description, tables, rpc, erreurs, latences }.
  // `urgences` ≈ nombre de lignes ouvrant une carte d'urgence qualifiée, réparties entre domaines ; la mesure réelle est celle que la page affiche.
  // Une urgence qualifiée vient d'un écart de caisse « critique », d'un signal grave (anomalie ou risque avéré, confiance A, détecté il y a moins de 30 jours)
  // ou d'une rupture réelle comptée il y a 7 jours ou moins (regroupée en UNE carte). À cinq urgences : une caisse, trois signaux, une rupture.
  function repartir(total) {
    if (total === 0) return { caisse: 0, anomalies: 2, signaux: 0, stock: 0, rappels: 2, dc: 0 };
    const stock = total >= 5 ? 1 : 0, restant = total - stock;
    const signaux = total >= 5 ? Math.min(3, restant - 1) + Math.max(0, Math.floor((restant - 4) / 2)) : 0;
    return { caisse: restant - signaux, anomalies: 3, signaux, stock, rappels: 3, dc: 3 };
  }
  function construire(nom, maintenant, opts) {
    if (NOMS_B3.indexOf(nom) >= 0) return construireB3(nom, maintenant);   // lot B3-1 : jeux cibles, distincts des onze jeux d'origine
    const t0 = maintenant, o = opts || {};
    const defs = {
      'zero': { libelle: 'Aucune urgence', n: 0, description: 'Aucune urgence : l’absence de donnée n’est pas une absence de risque ; ce jeu contient des données lues et vides.' },
      'un': { libelle: 'Une urgence', n: 1 },
      'cinq': { libelle: 'Cinq urgences de domaines différents', n: 5, description: 'Densité du Cockpit : caisse, signaux, stock, dates courtes, rappels.' },
      'quinze': { libelle: 'Quinze urgences', n: 15 },
      'quarante': { libelle: 'Quarante urgences', n: 40, description: 'Liste très longue : toutes les urgences doivent rester accessibles.' },
      'montants': { libelle: 'Montants longs et décimaux', n: 5, montants: true },
      'libelles': { libelle: 'Libellés longs', n: 5, longs: true },
      'source-indisponible': { libelle: 'Source indisponible', n: 5, attendu: 4, indispo: true, description: 'Dates courtes et stock réel non lus : nommés, jamais présentés comme absence de risque.' },
      'donnees-anciennes': { libelle: 'Données anciennes', n: 5, attendu: 2, anciennes: true, description: 'Import des ventes en retard, ventes de plus de 60 jours, signaux sans mesure récente.' },
      'erreur-lecture': { libelle: 'Erreur de lecture', n: 5, attendu: 4, erreur: true, description: 'Le journal des décisions et la caisse répondent par une erreur.' },
      'stock-lent': { libelle: 'Stock lent', n: 5, lent: 5000, description: 'Le stock réel répond après 5 secondes (modifiable par ?lent=ms).' },
    };
    const d = defs[nom];
    if (!d) return null;
    const r = repartir(d.n), oo = { montants: d.montants, longs: d.longs, anciens: d.anciennes };
    const tables = {
      sites: [{ site_id: SITE, nom_entreprise: 'Station Test Fictive', logo_url: null, timezone: 'America/Martinique' }, { site_id: AUTRE_SITE, nom_entreprise: 'Station Autre Fictive', logo_url: null, timezone: 'America/Martinique' }],
      station_config: [{ site: SITE, pointage_actif: false, manager_pointage_requis: false, horaires: {} }],
      shifts: [], pointages: [], employees: Object.keys(ROLES).map((k) => ROLES[k]),
      journal_decisions: [], products: ventes(t0, { longs: d.longs, anciennes: d.anciennes }).map((x) => Object.assign({ site: SITE }, x)),
      produits_appel: [], controles_stock: [], stock_releves: [], advisor_messages: [], audits_caisse: [], fdj_cash_controls: [], fdj_shifts: [], inventaire_alertes: [], inventaire_regles_produit: [],
      v_planning_officiel: [], campagne_achats_reglages: [], campagnes_nexus: [], fdj_alertes: [], v_caisse_ecart_a_traiter: [],
      rappels: rappels(r.rappels, oo, t0), nexus_risk_signals: signaux(r.signaux, oo, t0),
      dates_courtes_tournees: [{ site: SITE, etat: 'CERTIFIEE', terminee_le: iso(t0 - 3 * JOUR) }],
    };
    tables.v_caisse_ecart_a_traiter = caisse(r.caisse + r.anomalies, Object.assign({ critiques: r.caisse }, oo), t0);
    // Données d'un AUTRE site : si la page les affiche, un filtre par site manque.
    tables.v_caisse_ecart_a_traiter.push(Object.assign({}, caisse(1, oo, t0)[0], { site: AUTRE_SITE, audit_id: 'audit-autre-site', ecart_total: 7777 }));
    tables.rappels.push({ id: 'rappel-autre-site', site: AUTRE_SITE, fait: false, fait_le: null, created_at: iso(t0), texte: 'Rappel D’UN AUTRE SITE', date_echeance: ymd(t0) });
    tables.nexus_risk_signals.push(Object.assign({}, signaux(1, oo, t0)[0], { id: 'signal-autre-site', site_id: AUTRE_SITE, cle_signal: 'cle-autre-site' }));
    const rpc = {
      nexus_stock_lire_etat: stock(r.stock, oo, t0), stock_releves_derniers: [],
      dates_courtes_prevention_pertes: r.dc ? datesCourtes(r.dc, t0) : { dernier_releve: iso(t0 - 2 * JOUR), liste: [] },
      import_cadence_etat: d.anciennes
        ? { evaluable: true, etat: 'en_retard', retard_jours: 9, ventes: { suivi: true, etat: 'en_retard', dernier_import: iso(t0 - 9 * JOUR), periode_debut: ymd(t0 - 16 * JOUR), periode_fin: ymd(t0 - 9 * JOUR) }, stock: { suivi: true, etat: 'a_jour' } }
        : { evaluable: true, etat: 'a_jour', retard_jours: 0, ventes: { suivi: true, etat: 'a_jour', dernier_import: iso(t0 - JOUR), periode_debut: ymd(t0 - 8 * JOUR), periode_fin: ymd(t0 - JOUR) }, stock: { suivi: true, etat: 'a_jour' } },
      calculer_horaires_quart: [], risque_enregistrer_observations: null, risque_traiter: null,
    };
    const erreurs = {}, latences = {};
    if (d.indispo) { erreurs['rpc:dates_courtes_prevention_pertes'] = 'Source simulée indisponible'; erreurs['rpc:nexus_stock_lire_etat'] = 'Source simulée indisponible'; erreurs['table:dates_courtes_tournees'] = 'Source simulée indisponible'; }
    if (d.erreur) { erreurs['table:journal_decisions'] = 'Erreur de lecture simulée'; erreurs['table:v_caisse_ecart_a_traiter'] = 'Erreur de lecture simulée'; }
    const lent = o.lent != null ? o.lent : d.lent;
    if (lent) { latences['rpc:nexus_stock_lire_etat'] = lent; latences['rpc:stock_releves_derniers'] = lent; }
    return { nom, libelle: d.libelle, description: d.description || null, urgencesVisees: d.n, urgencesAttendues: d.attendu != null ? d.attendu : d.n, tables, rpc, erreurs, latences, site: SITE, autreSite: AUTRE_SITE };
  }

  // =====================================================================================================
  // Lot B3-1 (fiche docs/conception/cockpit/refonte-ux/fiche-realisation-b3.md, section 5 ; arbitrage 409#issuecomment-7735793845).
  // Jeux CIBLES : ils décrivent ce que le Cockpit doit faire APRÈS le lot B3 (D1 comptage, D2 domaines sans délai, D3 caisse). Ils ne changent
  // en rien les onze jeux d'origine (NOMS) et ne sont pas lancés par le test automatique de page : la page d'aujourd'hui ne les satisfait pas.
  // Chaque signal porte sa cible écrite à la main (`cible`) : le test la croise avec un oracle indépendant calculé sur la lecture du moteur.
  // Ancienneté : en JOURS DE STATION (fuseau America/Martinique) entre la dernière observation et le jour de la station ; l'observation est posée à 12 h locale.
  // =====================================================================================================
  const NOMS_B3 = ['b3-graves-3j', 'b3-graves-45j', 'b3-non-graves-anciens', 'b3-caisse-ancienne', 'b3-recontrole-avant', 'b3-recontrole-apres', 'b3-compteurs-egaux',
    'b3-caisse-piste', 'b3-cloture-droits', 'b3-aucune-disparition', 'b3-expire', 'b3-domaines-sans-delai', 'b3-frontieres-station'];
  const FUSEAU_STATION = 'America/Martinique';
  const MAINTENANT_B3 = Date.UTC(2026, 11, 15, 16, 0, 0);   // 12 h locale le 15/12/2026 : l'instant par défaut des épreuves B3
  const MAINTENANT_FRONTIERES = Date.UTC(2026, 11, 14, 4, 30, 0);   // 00 h 30 locale le 14/12/2026 : le jour de la station et le jour UTC diffèrent
  const jourStationDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSEAU_STATION, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
  const midiLocal = (jour) => Date.parse(jour + 'T16:00:00Z');   // 12 h à Martinique (UTC-4, sans changement d'heure)
  const jourMoins = (t, k) => ymd(midiLocal(jourStationDe(t)) - k * JOUR);
  const PREFIXES_B3 = { caisse: 'caisse:quart:', fdj: 'fdj:quart:', carburant: 'carburant:autonomie:', marge: 'marge:categorie:', inventaire: 'inventaire:produit:', equipe: 'equipe:collaborateur:', stock: 'stock:categorie:' };
  const TYPES_B3 = { caisse: 'ecart_caisse_recurrent', fdj: 'ecart_caisse_fdj_recurrent', carburant: 'autonomie_stock_carburant', marge: 'ecart_marge_categorie', inventaire: 'alerte_inventaire_recurrente', equipe: 'equipe_signal_banc', stock: 'stock_signal_banc' };
  // spec : { id, domaine, niveau, conf, age (jours de station depuis la dernière observation, null = sans date), depuis (jours depuis la première observation), pf (âge de la fin de période, marge), statut, sr (statut_risque), etat, histo, cible }
  function signalB3(t0, sp, instantObs) {
    const jour = jourStationDe(t0);
    const obs = sp.age == null ? null : (instantObs != null ? iso(instantObs) : iso(midiLocal(jour) - sp.age * JOUR));
    const depuis = iso(midiLocal(jour) - (sp.depuis != null ? sp.depuis : (sp.age || 0) + 20) * JOUR);
    const histo = Array.from({ length: sp.histo || 1 }, (_, i) => ({ date: iso(midiLocal(jour) - ((sp.depuis != null ? sp.depuis : 20) - i * 3) * JOUR), ancien_niveau: i ? sp.niveau : null, nouveau_niveau: sp.niveau, motif: 'Observation fictive n° ' + (i + 1), etat_observation: 'cause_presente' }));
    return {
      id: 'signal-b3-' + sp.id, site_id: SITE, statut: sp.statut || 'surveille', statut_risque: sp.sr || 'actif', niveau: sp.niveau, niveau_confiance: sp.conf, domaine: sp.domaine,
      cle_signal: PREFIXES_B3[sp.domaine] + 'b3-' + sp.id, type_signal: TYPES_B3[sp.domaine], secteur: null, impact_mesure_eur: null, impact_potentiel_eur: null, action_recommandee: null,
      recurrence_count: sp.rec || 3, preuve: sp.pf != null ? { periode_fin: jourMoins(t0, sp.pf) } : {}, historique_transitions: histo,
      derniere_detection_le: obs, premiere_detection_le: depuis, observation_le: null, etat_observation: sp.etat || 'cause_presente', updated_at: obs,
      action_declaree_le: null, resolu_le: sp.statut === 'resolu' ? iso(midiLocal(jour) - 3 * JOUR) : null, resolu_note: null, resolution_mode: null, mesures_conformes_consecutives: 0, recidive_count: 0, cible: sp.cible,
    };
  }
  // cible : { palier: 'P1'|'P2'|'P4', mention: true si « Mesure ancienne, à recontrôler », arecontroler: true si « À recontrôler », compte: true si compté dans le total des priorités }
  const G = (mention) => ({ palier: 'P1', mention: !!mention, arecontroler: false, compte: true });      // grave non résolu : Urgences ET total, quel que soit l'âge
  const AGIR = { palier: 'P2', mention: false, arecontroler: false, compte: true };                      // non grave à jour, confiance A ou B
  const SUIVRE = (arec) => ({ palier: 'P4', mention: false, arecontroler: !!arec, compte: false });      // Suivre : hors total des priorités
  function planB3(t0, sp) {
    return { site: SITE, audit_id: 'audit-b3-' + sp.id, date: jourMoins(t0, sp.age), quart: sp.quart, statut: sp.statut, ecart_total: sp.ecart, montant_dominant: null, cote_dominant: sp.cote || 'boutique', employee_nom: null, cible: sp.cible };
  }
  const SIGNAUX_B3 = {
    'b3-graves-3j': [
      { id: 'c2', domaine: 'caisse', niveau: 'anomalie', conf: 'A', age: 2, cible: G(false) }, { id: 'c4', domaine: 'caisse', niveau: 'anomalie', conf: 'A', age: 4, cible: G(true) },
      { id: 'k4', domaine: 'carburant', niveau: 'risque_avere', conf: 'A', age: 4, cible: G(true) }, { id: 'f10', domaine: 'fdj', niveau: 'anomalie', conf: 'A', age: 10, cible: G(true) },
      { id: 'f3', domaine: 'fdj', niveau: 'anomalie', conf: 'A', age: 3, cible: G(false) } ],
    'b3-graves-45j': [
      { id: 'm44', domaine: 'marge', niveau: 'anomalie', conf: 'A', age: 44, pf: 44, cible: G(false) }, { id: 'm46', domaine: 'marge', niveau: 'risque_avere', conf: 'A', age: 46, pf: 46, cible: G(true) },
      { id: 'i13', domaine: 'inventaire', niveau: 'risque_avere', conf: 'B', age: 13, cible: G(false) }, { id: 'i15', domaine: 'inventaire', niveau: 'risque_avere', conf: 'B', age: 15, cible: G(true) },
      { id: 'i40', domaine: 'inventaire', niveau: 'risque_avere', conf: 'B', age: 40, cible: G(true) } ],
    'b3-non-graves-anciens': [
      { id: 'ec1', domaine: 'caisse', niveau: 'exposition', conf: 'A', age: 1, cible: AGIR }, { id: 'ec10', domaine: 'caisse', niveau: 'exposition', conf: 'A', age: 10, cible: SUIVRE(true) },
      { id: 'sf50', domaine: 'marge', niveau: 'signal_faible', conf: 'B', age: 5, pf: 50, cible: SUIVRE(true) }, { id: 'kc10', domaine: 'carburant', niveau: 'anomalie', conf: 'C', age: 10, cible: SUIVRE(true) },
      { id: 'ec1c', domaine: 'carburant', niveau: 'exposition', conf: 'C', age: 1, cible: SUIVRE(false) } ],
    'b3-recontrole-avant': [ { id: 'r', domaine: 'caisse', niveau: 'risque_avere', conf: 'A', age: 10, depuis: 60, histo: 2, cible: G(true) } ],
    'b3-recontrole-apres': [ { id: 'r', domaine: 'caisse', niveau: 'risque_avere', conf: 'A', age: 0, depuis: 60, histo: 3, cible: G(false) } ],
    'b3-caisse-piste': [ { id: 'q1', domaine: 'caisse', niveau: 'risque_avere', conf: 'A', age: 1, cible: G(false) } ],
    'b3-cloture-droits': [
      { id: 'cf', domaine: 'fdj', niveau: 'risque_avere', conf: 'A', age: 1, cible: G(false) }, { id: 'cc', domaine: 'caisse', niveau: 'risque_avere', conf: 'A', age: 1, cible: G(false) },
      { id: 'ci', domaine: 'inventaire', niveau: 'risque_avere', conf: 'B', age: 1, cible: G(false) } ],
    'b3-aucune-disparition': [
      { id: 'a60', domaine: 'caisse', niveau: 'anomalie', conf: 'A', age: 60, cible: G(true) }, { id: 'bsd', domaine: 'carburant', niveau: 'risque_avere', conf: 'B', age: null, cible: G(true) },
      { id: 'cna', domaine: 'marge', niveau: 'anomalie', conf: 'C', age: 5, sr: 'non_evalue', etat: 'mesure_absente', cible: SUIVRE(false) },
      { id: 'dex', domaine: 'fdj', niveau: 'anomalie', conf: 'A', age: 12, statut: 'expire', cible: G(true) }, { id: 'e90', domaine: 'inventaire', niveau: 'exposition', conf: 'A', age: 90, cible: SUIVRE(true) },
      { id: 'res', domaine: 'caisse', niveau: 'anomalie', conf: 'A', age: 8, statut: 'resolu', sr: 'resolu', cible: null } ],
    'b3-expire': [ { id: 'x', domaine: 'caisse', niveau: 'anomalie', conf: 'A', age: 12, statut: 'expire', cible: G(true) } ],
    'b3-domaines-sans-delai': [
      { id: 'eq40', domaine: 'equipe', niveau: 'anomalie', conf: 'A', age: 40, depuis: 90, cible: G(false) }, { id: 'st40', domaine: 'stock', niveau: 'exposition', conf: 'B', age: 40, depuis: 70, cible: AGIR },
      { id: 'eq60', domaine: 'equipe', niveau: 'signal_faible', conf: 'C', age: 60, depuis: 120, cible: SUIVRE(false) } ],
  };
  SIGNAUX_B3['b3-compteurs-egaux'] = ['b3-graves-3j', 'b3-graves-45j', 'b3-non-graves-anciens'].reduce((a, k) => a.concat(SIGNAUX_B3[k].map((x) => Object.assign({}, x, { id: k.slice(3, 6) + '-' + x.id }))), []);
  const PLANS_B3 = {
    'b3-caisse-ancienne': [
      { id: 'k20', age: 20, quart: 'matin', statut: 'critique', ecart: 41.5, cible: G(true) }, { id: 'k2', age: 2, quart: 'apres-midi', statut: 'critique', ecart: 33.25, cible: G(false) },
      { id: 'a2', age: 2, quart: 'soir', statut: 'anomalie', ecart: 12.4, cible: AGIR }, { id: 'a5', age: 5, quart: 'nuit', statut: 'anomalie', ecart: 9.9, cible: SUIVRE(true) },
      { id: 'a20', age: 20, quart: 'matin-bis', statut: 'anomalie', ecart: 18.75, cible: SUIVRE(true) } ],
    'b3-caisse-piste': [ { id: 'piste1', age: 2, quart: 'q1', statut: 'critique', ecart: 52.5, cote: 'piste', cible: G(false) }, { id: 'soir1', age: 2, quart: 'q2', statut: 'anomalie', ecart: 8.1, cible: AGIR } ],
  };
  // Cibles agrégées d'un jeu : calculées à partir des cibles écrites sur les lignes (le test les recoupe avec l'oracle du moteur).
  function agregerCibles(lignes) {
    const c = lignes.map((x) => x.cible).filter(Boolean), nb = (f) => c.filter(f).length;
    const urgences = nb((x) => x.palier === 'P1'), interventions = nb((x) => x.palier === 'P2');
    return { urgences, interventions, total: urgences + interventions, suivre: nb((x) => x.palier === 'P4'), mentions: nb((x) => x.mention), arecontroler: nb((x) => x.arecontroler) };
  }
  function construireB3(nom, maintenant) {
    const frontieres = nom === 'b3-frontieres-station';
    const t0 = frontieres ? MAINTENANT_FRONTIERES : maintenant;
    const base = construire('zero', t0);
    const T = base.tables;
    T.v_caisse_ecart_a_traiter = T.v_caisse_ecart_a_traiter.filter((r) => r.site !== SITE);
    T.rappels = T.rappels.filter((r) => r.site !== SITE);
    T.nexus_risk_signals = T.nexus_risk_signals.filter((r) => r.site_id !== SITE);
    let signaux = (SIGNAUX_B3[nom] || []).map((sp) => signalB3(t0, sp));
    if (frontieres) {
      const f = (id, obsIso, cible) => signalB3(t0, { id, domaine: 'caisse', niveau: 'anomalie', conf: 'A', age: 0, depuis: 30, cible }, Date.parse(obsIso));
      signaux = [f('fa', '2026-12-11T03:30:00Z', G(true)), f('fb', '2026-12-10T22:00:00Z', G(true)), f('fc', '2026-12-11T05:00:00Z', G(false))];
    }
    const plans = (PLANS_B3[nom] || []).map((sp) => planB3(t0, sp));
    T.nexus_risk_signals = T.nexus_risk_signals.concat(signaux);
    T.v_caisse_ecart_a_traiter = T.v_caisse_ecart_a_traiter.concat(plans);
    const cibles = agregerCibles(signaux.concat(plans));
    const libelles = {
      'b3-graves-3j': ['Graves au-delà de 3 jours', 'Cinq signaux graves : la mention « Mesure ancienne, à recontrôler » au-delà de 3 jours entiers, aucune avant.'],
      'b3-graves-45j': ['Graves au-delà de 45 jours', 'Marge (45 jours après la fin de période) et inventaire (14 jours par défaut) : urgences quel que soit l’âge, mention seulement au-delà du délai.'],
      'b3-non-graves-anciens': ['Non graves devenus anciens', 'Signaux non graves : à jour en Agir, anciens en Suivre « À recontrôler », hors total des priorités.'],
      'b3-caisse-ancienne': ['Écarts de caisse anciens', 'Plans d’audit : ils ne disparaissent plus ; délai canonique de 3 jours ; le fait historique (date de l’écart) reste affiché.'],
      'b3-recontrole-avant': ['Avant recontrôle', 'Un signal grave dont la dernière observation date de 10 jours.'],
      'b3-recontrole-apres': ['Après recontrôle', 'Le même signal, observé de nouveau : même première observation, mention retirée.'],
      'b3-compteurs-egaux': ['Compteurs égaux à la lecture du moteur', 'Union des jeux 5.1 à 5.3 : les compteurs de la page égalent un oracle indépendant calculé sur la lecture du moteur.'],
      'b3-caisse-piste': ['Caisse et Piste, sans double comptage', 'Un audit critique côté piste et le signal de son quart. L’arbitrage de la préséance est en attente (dédoublonnage, lot distinct).'],
      'b3-cloture-droits': ['Clôture et droits', 'Signaux FDJ, caisse et inventaire : « Résoudre » seulement pour la FDJ ; règles de clôture et droits inchangés.'],
      'b3-aucune-disparition': ['Aucune disparition automatique', 'Chaque problème non résolu reste visible : ancien, sans date, sans mesure, statut expiré. Seul le résolu sort.'],
      'b3-expire': ['Statut expiré', 'Un signal grave au statut « expire » (sans écrivain) ne disparaît pas.'],
      'b3-domaines-sans-delai': ['Domaines sans délai', 'Équipe et stock : aucun délai artificiel, aucune mention d’ancienneté ; première observation, dernière observation et durée affichées.'],
      'b3-frontieres-station': ['Frontières du jour de la station', 'Instant figé à 00 h 30 locale : le jour de la station et le jour UTC diffèrent. L’ancienneté se compte en jours de station.'],
    }[nom];
    return Object.assign({}, base, { nom, libelle: libelles[0], description: libelles[1], urgencesVisees: cibles.urgences, urgencesAttendues: cibles.urgences, b3: { cibles, maintenant: t0, jourStation: jourStationDe(t0), fuseau: FUSEAU_STATION, enAttente: nom === 'b3-caisse-piste' ? 'dédoublonnage Caisse / Piste : lot distinct, préséance du plan et du signal non arbitrée (D5)' : null } });
  }

  const NOMS = ['zero', 'un', 'cinq', 'quinze', 'quarante', 'montants', 'libelles', 'source-indisponible', 'donnees-anciennes', 'erreur-lecture', 'stock-lent'];
  const ALIAS = { '0': 'zero', '1': 'un', '5': 'cinq', '15': 'quinze', '40': 'quarante' };

  global.NexusBancDonnees = { SITE, AUTRE_SITE, ROLES, NOMS, ALIAS, construire, MARQUE: 'données de test', NOMS_B3, MAINTENANT_B3, MAINTENANT_FRONTIERES, FUSEAU_STATION, jourStationDe };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusBancDonnees;
})(typeof window !== 'undefined' ? window : globalThis);
