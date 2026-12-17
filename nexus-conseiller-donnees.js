// ============================================================
// NEXUS Conseiller — colle Supabase partagée (11/08/2026)
//
// Refactoring des pages monolithiques (audit "philosophie/architecture"),
// 2e page traitée après NEXUS-Brief-v1.html : NEXUS-Cockpit-v2.html. La
// cartographie de Brief avait déjà signalé (v2.40) que 5 chargeurs
// existaient en copies identiques dans les deux pages ; plutôt que de les
// dupliquer une deuxième fois dans un futur `nexus-cockpit-donnees.js`,
// ils sortent ici dans un fichier réellement partagé, sur le modèle de
// nexus-carburant-donnees.js / nexus-coach-fdj-donnees.js.
//
// Les 3 candidats normalisés (Caisse/Stock/Rappels) alimentent le même
// classement fusionné NexusConseiller.fusionnerEtSelectionner() sur
// NEXUS-Cockpit-v2.html (Le Conseiller) et NEXUS-Brief-v1.html (Décisions
// de direction) — Article 11 : une seule vérité, que le manager la lise
// depuis l'un ou l'autre écran. AUCUN calcul ici (comme toujours pour un
// fichier `-donnees.js`) : chaque fonction charge des lignes brutes et
// délègue au moteur partagé (NexusStock, NexusConseiller) pour l'analyse.
//
// chargerJournalDecisions() retourne { journal, validees } plutôt que de
// modifier un état de page par effet de bord — c'est à l'appelant
// (Brief, Cockpit, ou toute future page) d'assigner le résultat à ses
// propres variables.
//
// Inclure après nexus-stock.js et nexus-conseiller.js, et AVANT tout
// fichier `-donnees.js` de page qui en dépend (nexus-brief-donnees.js,
// nexus-app-donnees.js) :
// <script src="nexus-conseiller-donnees.js?v=20261213f1"></script>
// ------------------------------------------------------------

(function (global) {
  // Pagination générique par lots de 1000 lignes — Supabase plafonne
  // chaque requête à 1000 lignes par défaut, sans erreur ; au-delà, le
  // reste est silencieusement absent (trouvé le 15/07/2026 sur un import
  // T2 qui dépassait 1000 lignes de `products`).
  async function fetchAllRows(builderFactory, pageSize = 1000) {
    let toutes = [];
    let from = 0;
    while (true) {
      const { data, error } = await builderFactory().range(from, from + pageSize - 1);
      if (error) return { data: null, error };
      toutes = toutes.concat(data || []);
      if (!data || data.length < pageSize) break;
      from += pageSize;
    }
    return { data: toutes, error: null };
  }

  // Même contrat que fetchAllRows (mêmes lignes, même ordre, même erreur),
  // mais les pages suivantes sont demandées EN PARALLÈLE par lots.
  //
  // CAUSE DE LENTEUR (B0-perf) : `products` dépasse largement 1000 lignes ;
  // fetchAllRows demande la page n+1 seulement quand la page n est revenue,
  // car il ne sait pas à l'avance combien il y en a. Chaque page coûtant un
  // aller-retour complet, la latence s'additionne, et tout le Brief attend
  // ce chargement avant de commencer les secteurs. Ici : première page seule
  // (un petit jeu de données s'arrête là, sans requête gaspillée), puis des
  // lots de pages demandées ensemble jusqu'à une page courte. Les pages sont
  // réassemblées dans l'ordre de leur rang (jamais d'arrivée), donc le
  // résultat est strictement identique à la pagination séquentielle.
  async function fetchAllRowsParallele(builderFactory, pageSize = 1000, lot = 4) {
    let toutes = [];
    let rang = 0;
    let taille = 1;
    while (true) {
      const rangs = Array.from({ length: taille }, (_, i) => rang + i);
      const pages = await Promise.all(rangs.map(r => builderFactory().range(r * pageSize, r * pageSize + pageSize - 1)));
      for (const { data, error } of pages) {
        if (error) return { data: null, error };
        toutes = toutes.concat(data || []);
        if (!data || data.length < pageSize) return { data: toutes, error: null };
      }
      rang += taille;
      taille = lot;
    }
  }

  // Incrément 1 du lot moteur (fiche #613, arbitrage A2 de Guardian, request-44) : chaque chargeur des moteurs du plan Cockpit note la date de LECTURE de chaque source,
  // prise à la fin réelle de la lecture (horodatage ISO, une seule valeur par source et par chargement ; null si la lecture a échoué). Elle est posée sur le résultat en
  // propriété NON ÉNUMÉRABLE `dates_lecture` ({ <source>: ISO | null }) : JSON.stringify, Object.keys, la décomposition `...` et assert.deepStrictEqual ne la voient pas,
  // donc ni le classement, ni les montants, ni les libellés, ni le rendu de Brief, Pulse et Tempo ne changent. Les incréments 2 à 5 la recopient dans les entrées `sources`.
  function horodaterLecture() { return new Date().toISOString(); }
  function poserDatesLecture(cible, dates) {
    Object.defineProperty(cible, 'dates_lecture', { value: Object.freeze(Object.assign({}, dates)), enumerable: false, configurable: true, writable: false });
    return cible;
  }

  // Lecture PARTAGÉE de `products` (décision du gérant du 13/12/2026, lot 4 : performance de l'accueil).
  // Trois lecteurs de l'accueil lisaient la table ENTIÈRE, chacun avec ses colonnes (23 requêtes en Production, mesure Guardian) :
  // les lignes pour les candidats Produits (avec `quantite`), la marge de l'accueil (sans `quantite`) et le constat Tempo (sans `marge`
  // ni `quantite`, sans tri). La première lecture contient les deux autres : UNE lecture avec l'union des colonnes, même tri que les deux
  // lecteurs triés, mémorisée pour la durée de la page et par station ; chaque lecteur projette SES colonnes (mêmes objets qu'avant).
  // Un lecteur n'y passe que s'il le demande (`opts.partage`) : Brief, Cockpit et les autres pages gardent leur lecture directe.
  const COLONNES_PRODUITS_PARTAGEES = 'categorie, article, ca, marge, quantite, periode_debut, periode_fin';
  const produitsPartages = {};
  const produitsPartagesLus = {}; // incrément 1 du lot moteur : fin réelle de la lecture partagée, par station (la lecture est mémorisée : sa date aussi)
  function chargerProduitsPartage(client, siteId) {
    if (!produitsPartages[siteId]) {
      produitsPartages[siteId] = fetchAllRowsParallele(() => client.from('products')
        .select(COLONNES_PRODUITS_PARTAGEES)
        .eq('site', siteId).order('periode_debut', { ascending: false }).order('article', { ascending: true }))
        .then(function (r) { if (r.error) { delete produitsPartages[siteId]; delete produitsPartagesLus[siteId]; } else produitsPartagesLus[siteId] = horodaterLecture(); return r; }, function (e) { delete produitsPartages[siteId]; delete produitsPartagesLus[siteId]; throw e; });
    }
    return produitsPartages[siteId];
  }
  function projeter(res, colonnes) {
    if (!res || res.error || !res.data) return res;
    return { data: res.data.map(function (l) { const o = {}; colonnes.forEach(function (c) { o[c] = l[c]; }); return o; }), error: null };
  }
  const COLS_MARGE = ['categorie', 'article', 'ca', 'marge', 'periode_debut', 'periode_fin'];
  const COLS_TEMPO = ['categorie', 'article', 'ca', 'periode_debut', 'periode_fin'];

  async function lireProduitsAppel(client, siteId) {
    const { data, error } = await client.from('produits_appel').select('article').eq('site', siteId);
    const fin = error ? null : horodaterLecture();
    if (error) { console.error('Chargement produits d’appel:', error); return { articles: new Set(), date_lecture: null }; }
    return { articles: new Set((data || []).map(r => r.article)), date_lecture: fin };
  }
  async function chargerProduitsAppel(client, siteId) {
    return (await lireProduitsAppel(client, siteId)).articles;
  }

  // Lignes `products` brutes de la période, MOINS les produits d'appel
  // (exclus des recommandations — voir nexus-marge.js/NexusMarge pour la
  // logique de familleMarge ailleurs dans NEXUS). Utilisé tel quel par
  // Brief (nexus-brief-donnees.js::chargerProducts), Cockpit
  // (construirePlansAction) et App (nexus-app-donnees.js::calculerCandidatsHome),
  // qui faisaient jusqu'ici chacun leur propre copie de ce même
  // Promise.all + filtre.
  // MP-C2 : chargerProduitsLignes renvoie, pour UNE seule lecture réseau, { toutes, sansAppel }.
  // `toutes` = marge de la station (tout le commerce, produits d'appel compris) ; `sansAppel` = recommandations du Conseiller.
  // Lot 0 bis de Cockpit (14/12/2026, accord de Guardian) : option `{ signalerErreur: true }` des chargeurs ci-dessous. Par défaut (Brief, Pulse, tous les autres lecteurs),
  // une erreur de lecture est écrite dans la console et le chargeur rend une liste vide, comme avant. Avec l'option, il LÈVE l'erreur : l'appelant peut alors nommer la source non lue.
  function erreurLecture(source, error) { const e = new Error('Lecture impossible : ' + source + (error && error.message ? ' (' + error.message + ')' : '')); e.source = source; e.cause = error; return e; }
  async function chargerProduitsLignes(client, siteId, opts) {
    let finProducts = null;
    const [{ data, error }, appel] = await Promise.all([
      (opts && opts.partage) ? chargerProduitsPartage(client, siteId).then(function (r) { finProducts = (r && !r.error && produitsPartagesLus[siteId]) || null; return projeter(r, COLONNES_PRODUITS_PARTAGEES.split(', ')); }) : fetchAllRowsParallele(() => client.from('products')
        .select('categorie, article, ca, marge, quantite, periode_debut, periode_fin')
        .eq('site', siteId).order('periode_debut', { ascending: false }).order('article', { ascending: true })).then(function (r) { if (r && !r.error) finProducts = horodaterLecture(); return r; }),
      lireProduitsAppel(client, siteId),
    ]);
    const produitsAppel = appel.articles;
    const dates = { products: (error || !data) ? null : finProducts, produits_appel: appel.date_lecture };
    if (error || !data) { console.error('Chargement products:', error); if (opts && opts.signalerErreur) throw erreurLecture('products', error); return poserDatesLecture({ toutes: [], sansAppel: poserDatesLecture([], dates) }, dates); }
    return poserDatesLecture({ toutes: data, sansAppel: poserDatesLecture(data.filter(r => !produitsAppel.has(r.article)), dates) }, dates);
  }
  async function chargerProduitsBrut(client, siteId, opts) {
    // Lot 2b : `partage` (lecture complète mémorisée, mêmes colonnes et même tri que la lecture directe) est transmis tel quel ; sans lui, rien ne change pour Brief et les autres.
    const o = {};
    if (opts && opts.signalerErreur) o.signalerErreur = true;
    if (opts && opts.partage) o.partage = true;
    return (await chargerProduitsLignes(client, siteId, Object.keys(o).length ? o : undefined)).sansAppel; // porte `dates_lecture` (non énumérable)
  }

  // Journal des décisions — retourne { journal, validees } plutôt que de
  // modifier un état de page par effet de bord (voir note en tête de
  // fichier).
  async function chargerJournalDecisions(client, siteId, opts) {
    const { data, error } = await fetchAllRows(() => client
      .from('journal_decisions').select('*').eq('site', siteId).order('created_at', { ascending: false }));
    // Lot 2b : avec `signalerErreur` (Cockpit seulement), une panne est levée au lieu d'être rendue comme « aucune décision notée ». Par défaut, comme avant.
    if (error) { console.error('Chargement journal_decisions:', error); if (opts && opts.signalerErreur) throw erreurLecture('journal_decisions', error); return { journal: [], validees: new Set() }; }
    const journal = data || [];
    return { journal, validees: new Set(journal.map(d => d.candidate_id)) };
  }

  // Candidats Caisse — source : v_caisse_ecart_a_traiter (anomalie/
  // critique, 14 derniers jours), normalisée par
  // NexusConseiller.normaliserCaissePersonne (nomme l'employé quand le
  // quart n'a qu'une seule personne identifiée). Retourne { raw, normalises } :
  // Brief a besoin des deux (raw pour compter les critiques dans le secteur
  // Opérations, sans reformuler la même requête — Article 11), Cockpit ne
  // consomme que normalises.
  async function chargerCandidatsCaisse(client, siteId, opts) {
    const { data, error } = await fetchAllRows(() => client.from('v_caisse_ecart_a_traiter').select('*').eq('site', siteId));
    const dates = { v_caisse_ecart_a_traiter: error ? null : horodaterLecture() };
    if (error) { console.error('Chargement v_caisse_ecart_a_traiter:', error); if (opts && opts.signalerErreur) throw erreurLecture('v_caisse_ecart_a_traiter', error); return poserDatesLecture({ raw: [], normalises: [] }, dates); }
    const normalises = (data || []).map(global.NexusConseiller.normaliserCaissePersonne);
    // Incrément 4 du lot moteur : la date de lecture de la vue est recopiée dans l'entrée `sources` de chaque carte Caisse (ici SEULEMENT ; le remappage du Brief la garde à null).
    normalises.forEach(n => (n.sources || []).forEach(s => { if (s.source === 'v_caisse_ecart_a_traiter') s.date_lecture = dates.v_caisse_ecart_a_traiter; }));
    return poserDatesLecture({ raw: data || [], normalises }, dates);
  }

  // Brief perf-8 : les relevés de stock viennent de stock_releves_derniers (les
  // deux plus récents par article et catégorie, côté base). Si la fonction est
  // absente ou refusée, REPLI automatique sur la lecture brute d'avant. Le
  // filtre estProduitNonRayon reste dans le navigateur. Journal : ?diag=perf.
  function diagReleves(message) {
    try {
      if (typeof location === 'undefined' || !/[?&]diag=perf\b/.test(location.search)) return;
      console.info('[diag perf] relevés stock : ' + message);
    } catch (e) { /* diagnostic seul */ }
  }
  async function lireRelevesStockBruts(client, siteId) {
    return fetchAllRowsParallele(() => client
      .from('stock_releves').select('article, categorie, quantite_theorique, releve_le').eq('site', siteId)
      .order('releve_le', { ascending: true }).order('article', { ascending: true }));
  }
  async function chargerRelevesStock(client, siteId) {
    try {
      if (typeof client.rpc === 'function') {
        const r = await fetchAllRowsParallele(() => client.rpc('stock_releves_derniers', { p_site: siteId }));
        if (!r.error && r.data) { diagReleves('fonction base, ' + r.data.length + ' ligne(s)'); return r; }
        diagReleves('repli lecture brute (' + ((r.error && (r.error.code || r.error.message)) || 'sans données') + ')');
      } else {
        diagReleves('repli lecture brute (rpc indisponible)');
      }
    } catch (e) {
      diagReleves('repli lecture brute (' + ((e && e.message) || e) + ')');
    }
    return lireRelevesStockBruts(client, siteId);
  }

  // Candidats Stock — même calcul par référence que
  // NEXUS-Scanner-Stock-v1.html (nexus-stock.js, source unique), agrégé
  // par rayon puis normalisé par NexusConseiller.normaliserStockRayon.
  async function chargerCandidatsStock(client, siteId, opts) {
    // B0-perf-3 : les trois lectures sont indépendantes, on les lance ensemble
    // et chacune pagine en parallèle (même ordre, mêmes lignes qu'en séquentiel).
    const [{ data: releves, error: err1 }, { data: ventes }, { data: controles }] = await Promise.all([
      chargerRelevesStock(client, siteId),
      fetchAllRowsParallele(() => client.from('products')
        .select('article, quantite, prix_vente, periode_debut, periode_fin').eq('site', siteId).order('article', { ascending: true })),
      fetchAllRowsParallele(() => client.from('controles_stock')
        .select('article, ecart, controle_le').eq('site', siteId).order('controle_le', { ascending: false }).order('article', { ascending: true })),
    ]);
    if (err1 || !releves || !releves.length) { if (err1) { console.error('Chargement stock_releves:', err1); if (opts && opts.signalerErreur) throw erreurLecture('stock_releves', err1); } return []; }
    const analyse = global.NexusStock.calculerAnalyseStock(releves, ventes, controles);
    const parRayon = global.NexusStock.calculerRisqueParRayon(analyse);
    return parRayon.map(global.NexusConseiller.normaliserStockRayon);
  }

  // Rupture réelle de stock (lot 2c) : lue dans le Stock Engine (`NexusStock.chargerEtat`, RPC `nexus_stock_lire_etat` protégée par `nexus_site_autorise(p_site)`), dont la réponse est
  // mémorisée 15 s et partagée avec le module de stock de la page : AUCUNE requête de plus. Références actives seulement (défaut du moteur). Rend 0, 1 ou 2 cartes agrégées :
  // comptage de 7 jours ou moins (urgence) et comptages plus anciens (« à recompter »). Le moteur absent ou en panne LÈVE : la source est nommée « Stock réel non lu », jamais un faux zéro.
  // Incrément 1 du lot moteur : l'enveloppe pose la date de lecture du Stock Engine (rapportée par la lecture dans `porteur`) ; le corps de la lecture est inchangé.
  async function chargerCandidatsRuptureReelle(client, siteId, opts) {
    const porteur = { date_lecture: null };
    const cartes = await lireRuptureReelle(client, siteId, opts, porteur);
    // Incrément 2 : la date de lecture est recopiée dans les entrées `sources` du Stock Engine (la seule valeur que le normaliseur ne peut pas connaître).
    // Jour de la station inconnu (fuseau indéterminé) : le classement existant range tout en « ancien » et n'est pas touché, mais l'entrée `sources` ne rend
    // aucun verdict inventé : sa fraîcheur dit 'inconnue', jamais 'ancienne' (décision 1 du gérant, arbitrage Guardian 7740847084). Sans référentiel, elle reste null (règle 2).
    cartes.forEach(c => (c.sources || []).forEach(s => {
      if (s.source !== 'nexus_stock_lire_etat') return;
      s.date_lecture = porteur.date_lecture;
      if (!porteur.jour_connu && s.fraicheur !== null) s.fraicheur = 'inconnue';
    }));
    return poserDatesLecture(cartes, { nexus_stock_lire_etat: porteur.date_lecture });
  }
  async function lireRuptureReelle(client, siteId, opts, porteur) {
    const attenteMs = opts && opts.attenteMs != null ? opts.attenteMs : 6000; // le moteur est injecté après la connexion
    const debut = Date.now();
    while (!(global.NexusStock && typeof global.NexusStock.chargerEtat === 'function' && global.NexusConseillerStock && typeof global.NexusConseillerStock.candidatDepuisEtat === 'function')) {
      if (Date.now() - debut >= attenteMs) throw erreurLecture('stock_reel', { message: 'Stock Engine non chargé' });
      await new Promise(r => setTimeout(r, 100));
    }
    let etats;
    try { etats = await global.NexusStock.chargerEtat(siteId); } catch (e) { console.error('Chargement du Stock Engine:', e); throw erreurLecture('stock_reel', e); }
    // La lecture réelle est celle du Stock Engine (réponse mémorisée 15 s) : sa date vient du moteur, jamais de l'heure de ce chargeur. Moteur sans date : null.
    porteur.date_lecture = (etats && typeof etats.date_lecture === 'string') ? etats.date_lecture : null;
    const ruptures = (etats || []).map(global.NexusConseillerStock.candidatDepuisEtat).filter(c => c && c.ruleId === 'R-STOCK-REEL-RUPTURE');
    if (!ruptures.length) return [];
    const jour = await global.nexusAujourdhuiStation(siteId); // null si le fuseau est indéterminé : alors aucun comptage n'est jugé récent
    porteur.jour_connu = !!jour; // incrément 2 : l'enveloppe en déduit la fraîcheur des entrées `sources` (inconnue si le jour manque)
    const C = global.NexusClassement;
    const recentes = ruptures.filter(c => C.ruptureRecente(c.stock_date, jour));
    const anciennes = ruptures.filter(c => !C.ruptureRecente(c.stock_date, jour));
    return [global.NexusConseiller.normaliserRuptureReelle(recentes, true), global.NexusConseiller.normaliserRuptureReelle(anciennes, false)].filter(Boolean);
  }

  // Candidats Rappels — ne remonte que les rappels non faits du site (voir
  // normaliserRappel() pour le rang, retard ou non).
  // Lot 3b (Cockpit seulement, option `avecTraitesDuJour`) : la MÊME requête, avec le filtre élargi aux rappels faits depuis la veille (borne large, le jour exact de la station est tranché en mémoire par NexusCycle) ;
  // les rappels faits sont rendus à part dans `.traites` et ne deviennent jamais des candidats. Sans l'option (Brief, Pulse) : exactement la requête d'avant.
  async function chargerCandidatsRappels(client, siteId, opts) {
    const jour0 = opts && opts.avecTraitesDuJour ? await global.nexusAujourdhuiStation(siteId) : null;
    const veille = jour0 ? new Date(Date.parse(jour0 + 'T00:00:00Z') - 86400000).toISOString() : null;
    const { data, error } = await fetchAllRows(() => {
      const q = client.from('rappels').select('*').eq('site', siteId);
      return (veille ? q.or('fait.eq.false,fait_le.gte.' + veille) : q.eq('fait', false))
        .order('date_echeance', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true });
    });
    const dates = { rappels: error ? null : horodaterLecture() };
    if (error) { console.error('Chargement rappels:', error); if (opts && opts.signalerErreur) throw erreurLecture('rappels', error); return poserDatesLecture([], dates); }
    const jour = await global.nexusAujourdhuiStation(siteId);
    if (!jour) console.error('Rappels : jour de la station indéterminé (sites.timezone) — aucun retard calculé');
    const lignes = data || [];
    const candidats = lignes.filter(r => !(r.fait === true)).map(r => global.NexusConseiller.normaliserRappel(r, jour));
    // Incrément 5 du lot moteur : la date de lecture de `rappels` est recopiée dans l'entrée `sources` de chaque rappel (ici SEULEMENT).
    candidats.forEach(n => (n.sources || []).forEach(s => { if (s.source === 'rappels') s.date_lecture = dates.rappels; }));
    if (opts && opts.avecTraitesDuJour) candidats.traites = lignes.filter(r => r.fait === true);
    return poserDatesLecture(candidats, dates);
  }

  // MISE À JOUR 11/08/2026 (3e page du refactoring, NEXUS-App-v1.html) : 5
  // fonctions de plus, repérées identiques entre App et Brief lors de la
  // cartographie d'App (Data Dictionary v2.42) — un exemple pur produit
  // d'appel, un formatage de statut, une glue Tempo, une glue Advisor, une
  // glue Verify.

  function estProduitAppel(categorie, article) {
    return global.NexusMarge.familleMarge(categorie, article).exclue;
  }

  function calculerStatutOperations(moyenneEcartAbsolu, nbJours) {
    if (!nbJours) return 'Données insuffisantes';
    return moyenneEcartAbsolu <= global.NexusBoussoleMoteur.SEUIL_ECART_OPERATIONS_EUR ? 'Stable' : 'À surveiller';
  }

  // Constat NEXUS Tempo — le calcul lui-même vit dans
  // NexusTempo.calculerConstatTempo() (Article 11) ; cette fonction ne fait
  // que charger les lignes et calculer le statut opérations. Identique
  // entre App-v1 (chargerConstatTempoHome) et Brief (chargerConstatTempo).
  async function chargerConstatTempo(client, siteId, opts) {
    const [{ data, error }, produitsRes] = await Promise.all([
      fetchAllRows(() => client.from('audits_caisse')
        .select('date, quart, vente_piste, vente_boutique, ecart_piste, ecart_boutique, employes_piste, employes_boutique')
        .eq('site', siteId).order('date', { ascending: true })),
      (opts && opts.partage) ? chargerProduitsPartage(client, siteId).then(function (r) { return projeter(r, COLS_TEMPO); })
        : fetchAllRows(() => client.from('products').select('categorie, article, ca, periode_debut, periode_fin').eq('site', siteId)),
    ]);
    if (error || !data) {
      console.error('Chargement audits_caisse (constat Tempo):', error);
      return { jourARenforcer: null, jourMoteur: null, jourPlusRentable: null, jourProgression: null, totalJours: 0, statutOperations: 'Données insuffisantes', detailOperations: null };
    }
    const fuseauStation = await nexusFuseauSite(siteId);   // indéterminé => constat sans jour clos, jamais la date UTC
    const constat = global.NexusTempo.calculerConstatTempo(data, (produitsRes && produitsRes.error ? [] : (produitsRes.data || [])), estProduitAppel, fuseauStation);
    const statutOperationsVal = calculerStatutOperations(constat.detailOperations, constat.totalJours);
    return { ...constat, statutOperations: statutOperationsVal };
  }

  // Messages Advisor — lit advisor_messages, alimentée ailleurs (Centre
  // d'Intelligence) ; cette fonction ne fait que lire. Identique entre
  // App-v1, Brief et NEXUS-Centre-Intelligence-v1.html (cette 3e copie
  // n'est pas encore traitée, voir Data Dictionary v2.42).
  //
  // MODULES-RETRAIT (17/12/2026, arbitrage du gérant) : les messages ne sont générés qu'à l'ouverture du Centre d'Intelligence, retiré du menu.
  // Un message plus ancien que ce seuil (d'après `generated_at`, seul âge connu) n'est plus affiché comme actuel. UN seul calcul, ici
  // (règle 12.4) : App et Brief passent par cette fonction et ne calculent aucun âge. Rien n'est supprimé ni modifié en base.
  const AGE_MAX_MESSAGE_ADVISOR_JOURS = 14;
  const MS_PAR_JOUR = 86400000;
  async function chargerMessagesAdvisor(client, siteId, opts) {
    const limite = ((opts && typeof opts.maintenant === 'number') ? opts.maintenant : Date.now()) - AGE_MAX_MESSAGE_ADVISOR_JOURS * MS_PAR_JOUR;
    const { data, error } = await client
      .from('advisor_messages')
      .select('id, priority, confidence_level, message_text, generated_at, advisor_rules(code, domain, name)')
      .eq('site_id', siteId).not('status', 'in', '(resolu,expire)').order('generated_at', { ascending: false });
    if (error) { console.error('Chargement advisor_messages:', error); return []; }
    const parRegle = new Map();
    (data || []).filter(m => !(Date.parse(m.generated_at) < limite)).forEach(m => {
      const code = (m.advisor_rules && m.advisor_rules.code) || m.id;
      if (!parRegle.has(code)) {
        parRegle.set(code, { id: m.id, priority: m.priority, confidence_level: m.confidence_level, message_text: m.message_text, generated_at: m.generated_at, code, domaine: m.advisor_rules && m.advisor_rules.domain, nomRegle: m.advisor_rules && m.advisor_rules.name });
      }
    });
    return Array.from(parRegle.values());
  }

  // Contrôles Verify restants — NEXUS Verify n'a pas de notion de "contrôle
  // en attente" en base ; convention 2 quarts/jour (quart1/quart2, cf.
  // station_config.horaires). Identique entre App-v1 et Brief.
  //
  // P0-1/P0-3 (20/09/2026, lot NEXUS-CONTINUITE-TERRAIN-1-20260920) — deux
  // défauts distincts corrigés ici :
  //
  //  - P0-1 : `aujourdhui` restait daté en UTC. `timezone` est un paramètre
  //    ADDITIF, optionnel : absent (Brief ne le passe pas encore — dette
  //    distincte, non traitée dans ce lot), le repli reproduit exactement le
  //    comportement d'avant. Fourni (App-v1, voir NEXUS-App-v1.html), la
  //    date est calculée dans le fuseau de la station via
  //    `NexusStation.dateLocaleStation`, même primitive que le reste de
  //    l'app (Article 11).
  //
  //  - P0-3 : un quart SAISI mais pas encore VALIDÉ par un manager comptait
  //    comme "fait" (`quartsFaits`) — le chiffre affiché à l'Accueil ne
  //    désignait donc pas le travail qui reste réellement.
  //    `NexusVerifyMoteur.statutValidationQuart` est la MÊME classification
  //    que NEXUS Verify lui-même (Article 11, jamais un second calcul de
  //    validation) : un quart ne compte comme fait que si ses caisses
  //    attendues sont validées ('valide' ou 'ajuste'), jamais seulement
  //    saisies. Ce correctif s'applique aux deux appelants (App-v1 et
  //    Brief, la fonction étant partagée) : la doctrine Verify elle-même
  //    n'est pas modifiée, seule cette lecture cesse de diverger d'elle.
  // Les quarts de caisse du jour, avec leur validation. Lus UNE fois par page : « contrôles restants » (Opérations)
  // et « contrôles à valider » (Mes priorités de Pulse) partageaient la même requête, deux fois (recette du 13/12, C2).
  // Lecteurs concurrents : la même requête ; ensuite 3 secondes ; une erreur n'est jamais gardée.
  const quartsDuJourLus = new Map();   // site|jour -> { promesse, lueA }
  function lireQuartsDuJour(client, siteId, jour) {
    const cle = siteId + '|' + jour;
    const deja = quartsDuJourLus.get(cle);
    if (deja && (deja.lueA === null || Date.now() - deja.lueA < 3000)) return deja.promesse;
    const entree = { lueA: null, promesse: null };
    entree.promesse = Promise.resolve(client.from('audits_caisse')
      .select('quart, ecart_piste, ecart_boutique, valide_le_piste, valide_le_boutique')
      .eq('site', siteId).eq('date', jour))
      .then(({ data, error }) => {
        if (error) { quartsDuJourLus.delete(cle); return { data: null, error }; }
        entree.lueA = Date.now();
        return { data, error: null };
      }, (error) => { quartsDuJourLus.delete(cle); return { data: null, error }; });
    quartsDuJourLus.set(cle, entree);
    return entree.promesse;
  }

  async function chargerControlesVerifyRestants(client, siteId, timezone) {
    // Jour de la station (sites.timezone) : le paramètre `timezone` reste accepté pour les appelants
    // existants mais n'est plus la source ; fuseau indéterminé => null, jamais la date UTC.
    const aujourdhui = await nexusAujourdhuiStation(siteId);
    if (!aujourdhui) { console.error('Contrôles restants : fuseau de la station indéterminé, jour impossible à dater.'); return null; }
    const { data, error } = await lireQuartsDuJour(client, siteId, aujourdhui);
    if (error) { console.error('Chargement audits_caisse (contrôles restants):', error); return null; }
    const quartsValides = new Set(
      (data || [])
        .filter(a => {
          const s = global.NexusVerifyMoteur.statutValidationQuart(a);
          return s && (s.etat === 'valide' || s.etat === 'ajuste');
        })
        .map(a => a.quart)
    );
    return Math.max(0, 2 - quartsValides.size);
  }

  // Incrément 3 du lot moteur (arbitrage Guardian 7743970198, option A) : le moteur des cartes Produits pose `date_lecture: null` dans ses entrées `sources` et
  // ne lit jamais la date ; c'est ici, côté chargeur, que les dates de lecture portées par `rowsBrut` (incrément 1, propriété non énumérable) sont recopiées
  // dans les entrées : `products` pour les ventes, `produits_appel` pour la liste d'exclusion (passée à 'non_lue' si sa lecture a échoué). Sans dates portées
  // (lecture en échec, tableau vide de repli), rien n'est touché : la date reste null, aucune fraîcheur n'est inventée. Seul le Cockpit l'appelle.
  function recopierDatesLectureProduits(plans, rowsBrut) {
    const lus = rowsBrut && rowsBrut.dates_lecture;
    if (!lus || !Array.isArray(plans)) return plans;
    plans.forEach(c => (c && Array.isArray(c.sources) ? c.sources : []).forEach(s => {
      if (s.source === 'products') s.date_lecture = typeof lus.products === 'string' ? lus.products : null;
      else if (s.source === 'produits_appel') {
        s.date_lecture = typeof lus.produits_appel === 'string' ? lus.produits_appel : null;
        if (lus.produits_appel === null) s.disponibilite = 'non_lue';
      }
    }));
    return plans;
  }

  // Affichage seul (recette V3, correction 3) : dépendances propres à une action, telles que les incréments 1 à 3 les exposent dans `sources`. Aucune règle, aucune qualification :
  // la fonction recopie ce qui est exposé (jamais d'entrée inventée) ; une action sans `sources` (la caisse, incrément 4) donne une liste vide. Elle vit ici, avec les chargeurs, parce que
  // seuls les chargeurs nomment la date de lecture (épreuve du lot moteur) : les pages n'en lisent aucune.
  function dependancesAffichables(sources) {
    return (Array.isArray(sources) ? sources : []).map(x => ({ source: x.source, nature: x.nature || null, jourDonnee: x.date_donnee || null, lueLe: x.date_lecture || null, fraicheur: x.fraicheur || null, disponibilite: x.disponibilite || null }));
  }
  global.NexusConseillerDonnees = {
    dependancesAffichables,
    fetchAllRows,
    chargerProduitsAppel, chargerProduitsBrut, chargerProduitsLignes, chargerProduitsPartage, projeter, COLS_MARGE, COLS_TEMPO,
    chargerJournalDecisions,
    chargerCandidatsCaisse, chargerCandidatsStock, chargerCandidatsRuptureReelle, chargerCandidatsRappels,
    recopierDatesLectureProduits,
    estProduitAppel, calculerStatutOperations, chargerConstatTempo,
    chargerMessagesAdvisor, AGE_MAX_MESSAGE_ADVISOR_JOURS, chargerControlesVerifyRestants, lireQuartsDuJour,
  };
})(typeof window !== 'undefined' ? window : globalThis);
