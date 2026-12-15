// NEXUS — banc de recette du Cockpit : jeux de DONNÉES DE TEST (fictives).
// Aucune valeur réelle : sites, noms, articles, montants et dates sont inventés. Le module sert au navigateur (amorce.js) et à Node (test, serveur).
// Les dates sont relatives à `maintenant` : un jeu reste « du jour » quel que soit le jour où on l'ouvre.
(function (global) {
  'use strict';
  // Logo FICTIF (carré vert à initiales) : aucun logo réel, pour que la recette voie la pastille du logo de l'en-tête.
  const LOGO_FICTIF = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTIiIGZpbGw9IiMxZjdhNWEiLz48dGV4dCB4PSIzMiIgeT0iNDIiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIyOCIgZm9udC13ZWlnaHQ9IjcwMCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iI2ZmZmZmZiI+U0Y8L3RleHQ+PC9zdmc+';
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
      site: SITE, audit_id: 'audit-banc-' + (i + 1), date: ymd(t0 - (i + 1) * JOUR), quart: ['1', '2'][i % 2], // format réel de audits_caisse.quart : '1' ou '2' (menu « Quart 1 / Quart 2 » de Verify)
      statut: i < (o.critiques != null ? o.critiques : n) ? 'critique' : 'anomalie', ecart_total: o.montants ? [1234567.891, 0.5, 98765.4321, 12.05][i % 4] : [48.5, 12.2, 130.75, 9.9][i % 4],
      montant_dominant: o.montants ? [null, 120, 48.5, 1234.5, null][i % 5] : null, cote_dominant: ['piste', 'boutique'][i % 2], employee_id: i % 3 === 0 ? 'employe-banc-' + (i + 1) : null, employee_nom: i % 3 === 0 ? 'Employé Test ' + String.fromCharCode(65 + (i % 26)) : null,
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
  // Champ structuré `impact_mesure_eur` : centimes non nuls, un grand montant, et UN signal sans champ (null : aucun chiffre affiché). Les phrases (motif) portent d'AUTRES nombres : la page ne doit jamais les lire.
  const IMPACTS_SIGNAUX = [48.5, null, 1234.56, 35.07, 120.07];
  function signaux(n, o, t0) {
    o = o || {};
    const domaines = ['fdj', 'marge', 'carburant', 'stock', 'caisse'];
    return Array.from({ length: n }, (_, i) => ({
      id: 'signal-banc-' + (i + 1), site_id: SITE, statut: 'surveille', statut_risque: 'actif', niveau: i % 2 ? 'risque_avere' : 'anomalie', niveau_confiance: 'A',
      domaine: domaines[i % domaines.length], cle_signal: 'cle-banc-' + (i + 1), impact_mesure_eur: IMPACTS_SIGNAUX[i % IMPACTS_SIGNAUX.length], recurrence_count: [3, 1, 7, 2, 5][i % 5], type_signal: 'ecart_caisse', preuve: {}, historique_transitions: o.montants ? [{ motif: 'Impact mesuré (' + [48, 120, 1235, 35, 62][i % 5] + ' €) sur ' + (3 + i) + ' occurrences — la répétition démontre le risque.' }] : [],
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
      'maj-absence': { libelle: 'Mise à jour pendant l’absence', n: 5, description: 'Cinq urgences à l’ouverture ; après `__BANC.apresAbsence()` (appelé pendant que la page est cachée), les lectures répondent avec quinze urgences : la relecture au retour doit le montrer.' },
      'stock-lent': { libelle: 'Stock lent', n: 5, lent: 5000, description: 'Le stock réel répond après 5 secondes (modifiable par ?lent=ms).' },
    };
    const d = defs[nom];
    if (!d) return null;
    const r = repartir(d.n), oo = { montants: d.montants, longs: d.longs, anciens: d.anciennes };
    const tables = {
      sites: [{ site_id: SITE, nom_entreprise: 'Station Test Fictive', logo_url: LOGO_FICTIF, timezone: 'America/Martinique' }, { site_id: AUTRE_SITE, nom_entreprise: 'Station Autre Fictive', logo_url: null, timezone: 'America/Martinique' }],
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
  const NOMS = ['zero', 'un', 'cinq', 'quinze', 'quarante', 'montants', 'libelles', 'source-indisponible', 'donnees-anciennes', 'erreur-lecture', 'stock-lent', 'maj-absence'];
  const ALIAS = { '0': 'zero', '1': 'un', '5': 'cinq', '15': 'quinze', '40': 'quarante' };

  global.NexusBancDonnees = { SITE, AUTRE_SITE, ROLES, NOMS, ALIAS, construire, MARQUE: 'données de test' };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusBancDonnees;
})(typeof window !== 'undefined' ? window : globalThis);
