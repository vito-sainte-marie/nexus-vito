/* nexus-achats-import.js : PA-3 « Pilotage des achats », branchement d'Optima aux imports (fiche #639).
 *
 * Deux parties :
 *  - un adaptateur pur (etatPeriode, entreeReference, construire) : il reçoit des lignes déjà lues et renvoie les
 *    entrées de NexusAchatsMoteur. Aucun DOM, aucun réseau. Il ne refait aucun calcul de nexus-produits-mesure.js :
 *    les ventes par jour, le PMP, le prix de vente et le rang sont recopiés depuis la mesure (règle 12.4) ;
 *  - un chargeur (charger, fraicheur) : lectures seules, client injecté, filtre de site explicite sur chaque requête,
 *    une lecture par source et par ouverture, quel que soit le nombre de références.
 *
 * Convention d'entrée du moteur : un nombre nu est lu « mesuré ». L'adaptateur ne transmet donc AUCUN nombre nu :
 * chaque champ part en { valeur, fiabilite, hypotheses }. Un champ sans source part en non disponible avec son motif,
 * jamais 0. Le réel et le théorique du moteur de stock restent séparés, jamais additionnés.
 *
 * Interdits (fiche #639, section 1.4) : aucune lecture de import_rows_raw ni des tables raw_*, aucune écriture,
 * aucune lecture de stock_releves pour l'état courant (il vient du moteur de stock, Q2). Une période d'import n'est
 * jamais une date d'achat : aucune date de lot ne part vers le moteur.
 * Exception unique, le mode 1 (Guardian 7779088042) : chargerMode1 lit le dernier relevé Decenium importé dans
 * stock_releves, filtre de site explicite, date au plus tard celle de l'analyse. Ce relevé ne sert qu'à la projection
 * du mode 1, jamais à l'état courant du stock ni au simulateur (mode 2).
 *
 * Se charge sous Node (require) et comme script de page (window.NexusAchatsImport), après nexus-achats-moteur.js.
 */
(function (global) {
  'use strict';

  const MOTEUR = global.NexusAchatsMoteur || (typeof require === 'function' ? require('./nexus-achats-moteur.js') : null);
  const RAPPROCHEMENT = global.NexusRapprochement || (typeof require === 'function' ? require('./nexus-rapprochement.js') : null);
  const MESURE = 'mesure', ESTIME = 'estime', CALCULE = 'calcule', ND = 'non_disponible';
  const INTENTION_VENTES = 'ventes_catalogue';
  const INTENTIONS_FRAICHEUR = ['ventes_catalogue', 'stock_theorique'];
  const SEUIL_STOCK_ANCIEN_DEFAUT = 30; // repli si NexusConseiller n'est pas chargé ; la page passe SEUILS_PRODUITS_MESURE.joursStockAncien
  const NATURES_EXCLUES = ['operation_caisse', 'demarque_perime_casse', 'service_commercial'];
  const COLONNES_PRODUCTS = 'categorie, article, ca, marge, prix_achat, prix_vente, tva, quantite, periode_debut, periode_fin, code_barres';
  const COLONNES_LOTS = 'id, intention, statut, periode_debut, periode_fin, publie_le';
  const COLONNES_QUALITE = 'batch_id, decision_recommandee, jours_manquants, score_qualite';
  const COLONNES_REMPLACEMENTS = 'periodes_retirees, lots_remplacants, cree_le';
  const TAILLE_PAGE = 1000;
  // OPTIMA-PERF (Guardian 7789099940) : une source paginée se lit en une première page qui porte le compte exact
  // des lignes, puis les pages restantes en parallèle, jamais plus de CONCURRENCE_PAGES à la fois. Mêmes lignes,
  // même ordre (tri sur une clé unique) que la lecture page après page : seul l'enchaînement change.
  const CONCURRENCE_PAGES = 4;
  async function lirePages(compter, fabrique) {
    const requete = async (de, option) => {
      compter();
      const r = await fabrique(option).range(de, de + TAILLE_PAGE - 1);
      // Le statut HTTP de la réponse accompagne l'erreur (erreurDeFiltre le lit) ; l'erreur reste celle du client.
      if (r && r.error && typeof r.error === 'object' && r.status && r.error.status === undefined && Object.isExtensible(r.error)) r.error.status = r.status;
      if (r && r.error) throw r.error;
      return r || {};
    };
    const r0 = await requete(0, { count: 'exact' });
    const pages = [r0.data || []];
    if (pages[0].length < TAILLE_PAGE) return pages[0];
    const total = Number.isInteger(r0.count) ? r0.count : null;
    if (total !== null && total > TAILLE_PAGE) {
      const debuts = [];
      for (let de = TAILLE_PAGE; de < total; de += TAILLE_PAGE) debuts.push(de);
      const lues = new Array(debuts.length);
      let k = 0;
      const ouvrier = async () => { while (k < debuts.length) { const i = k++; lues[i] = (await requete(debuts[i])).data || []; } };
      await Promise.all(Array.from({ length: Math.min(CONCURRENCE_PAGES, debuts.length) }, ouvrier));
      lues.forEach(p => pages.push(p));
    }
    // Complétude : tant que la dernière page lue est pleine, la suivante est lue (compte absent, ou lignes ajoutées
    // entre le compte et la lecture), exactement comme la lecture page après page.
    while (pages[pages.length - 1].length === TAILLE_PAGE) {
      const de = pages.reduce((s, p) => s + p.length, 0);
      pages.push((await requete(de)).data || []);
    }
    return [].concat(...pages);
  }
  // Champs qu'aucun import ne fournit : ils restent des saisies du simulateur (« simulé »), jamais une valeur d'import.
  const SAISIES_SIMULATEUR = ['quantite', 'conditionnement', 'fractionnable', 'date_livraison', 'autres_livraisons', 'retours_fournisseur_unites', 'avoir_ht'];

  function jourIso(x) { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(x || '')); return m ? m[1] : null; }
  function ms(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  // Durée d'une période, bornes incluses (même règle que nexus-produits-mesure.js) : du 01/11 au 10/11 = 10 jours.
  function joursInclusifs(debut, fin) { const a = ms(debut), b = ms(fin); return a === null || b === null || b < a ? null : Math.round((b - a) / 86400000) + 1; }
  function dateFr(iso) { const j = jourIso(iso); return j ? j.split('-').reverse().join('/') : ''; }
  function num(v) { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
  function libelle(motif) { return (MOTEUR && MOTEUR.LIBELLES_MOTIFS[motif]) || ''; }
  function qualifie(valeur, fiabilite, hypotheses) { return { valeur, fiabilite, hypotheses: (hypotheses || []).slice() }; }
  function nonDisponible(motif, hypotheses) { return { valeur: null, fiabilite: ND, motif, explication: libelle(motif), hypotheses: (hypotheses || []).slice() }; }
  function chevauche(l, per) { const d = jourIso(l.periode_debut), f = jourIso(l.periode_fin); return !!(d && f && d <= per.fin && f >= per.debut); }

  // ---------- état de la période (fiche, section 3.1) ----------
  // { periode: {debut, fin}, lots: import_batches du site, qualites: import_quality_reports de ces lots,
  //   remplacements: import_remplacements du site, aLignes: au moins une ligne products de la période exacte }
  function etatPeriode(a) {
    const per = { debut: jourIso(a && a.periode && a.periode.debut), fin: jourIso(a && a.periode && a.periode.fin) };
    const lotsVentes = ((a && a.lots) || []).filter(l => l && l.intention === INTENTION_VENTES);
    const publies = lotsVentes.filter(l => l.statut === 'published');
    const memePeriode = l => jourIso(l.periode_debut) === per.debut && jourIso(l.periode_fin) === per.fin;
    const lot = publies.filter(memePeriode).sort((x, y) => String(y.publie_le || '').localeCompare(String(x.publie_le || '')))[0] || null;
    if (!lot && !(a && a.aLignes)) {
      return { fiabilite: ND, motifs: ['aucun_import_ventes'], motif: 'aucun_import_ventes', explication: libelle('aucun_import_ventes'), hypotheses: [], lot: null, periode: per };
    }
    const motifs = [];
    if (!lot) motifs.push('lot_introuvable');
    const qualite = lot ? ((a.qualites || []).find(q => q && q.batch_id === lot.id) || null) : null;
    if (qualite && (qualite.decision_recommandee === 'publication_deconseillee' || qualite.decision_recommandee === 'bloque')) motifs.push('qualite_degradee');
    // Lots concurrents : un AUTRE lot publié dont la période recouvre celle-ci, à l'identique ou en partie.
    if (publies.some(l => l !== lot && chevauche(l, per))) motifs.push('lots_concurrents');
    // Période remplacée : lot superseded sur la même période, ou période présente dans le journal des remplacements.
    const dansJournal = ((a && a.remplacements) || []).some(r => []
      .concat(Array.isArray(r && r.periodes_retirees) ? r.periodes_retirees : [], Array.isArray(r && r.lots_remplacants) ? r.lots_remplacants : [])
      .some(p => p && jourIso(p.debut) === per.debut && jourIso(p.fin) === per.fin));
    if (lotsVentes.some(l => l.statut === 'superseded' && memePeriode(l)) || dansJournal) motifs.push('periode_remplacee');
    // Jours manquants : rapport de qualité, ou trou calendaire avec la période publiée qui précède (jointives : aucun trou).
    const precedente = publies.filter(l => jourIso(l.periode_fin) && jourIso(l.periode_fin) < per.debut)
      .sort((x, y) => String(jourIso(y.periode_fin)).localeCompare(String(jourIso(x.periode_fin))))[0] || null;
    const trou = precedente ? (ms(per.debut) - ms(jourIso(precedente.periode_fin))) / 86400000 > 1 : false;
    // jours_manquants est un tableau jsonb (un élément par jour absent) ; un nombre reste accepté.
    const nbManquants = qualite ? (Array.isArray(qualite.jours_manquants) ? qualite.jours_manquants.length : num(qualite.jours_manquants)) : null;
    if ((nbManquants !== null && nbManquants > 0) || trou) motifs.push('jours_manquants');
    const fiabilite = motifs.length ? ESTIME : MESURE;
    return { fiabilite, motifs, motif: motifs[0] || null, hypotheses: motifs.map(libelle), lot, qualite, periode: per };
  }

  // ---------- stock courant (fiche, section 3.5) ----------
  // Index des états du moteur de stock (nexus_stock_lire_etat) : code-barres d'abord, sinon nom (lower(btrim)).
  function indexerStock(etats) {
    const parCode = new Map(), parNom = new Map();
    (etats || []).forEach(e => {
      if (!e) return;
      const cb = e.code_barres === null || e.code_barres === undefined ? '' : String(e.code_barres).trim();
      if (cb) { if (!parCode.has(cb)) parCode.set(cb, e); }
      else { const k = String(e.designation || '').trim().toLowerCase(); if (k && !parNom.has(k)) parNom.set(k, e); }
    });
    return { parCode, parNom };
  }
  function trouverStock(idx, ligne) {
    if (!idx || !ligne) return null;
    const cb = ligne.code_barres === null || ligne.code_barres === undefined ? '' : String(ligne.code_barres).trim();
    if (cb) return idx.parCode.get(cb) || null;
    return idx.parNom.get(String(ligne.article || '').trim().toLowerCase()) || null;
  }

  // ---------- une référence ----------
  // m : une mesure de NexusProduitsMesure.mesurer ; ligne : sa ligne products ; etat : etatPeriode ;
  // stockEtat : l'état du moteur de stock rapproché (ou null) ; o : { stock (NexusStock), dateReference, seuilStockAncien }.
  function entreeReference(m, ligne, etat, stockEtat, o) {
    const opts = o || {};
    const per = etat.periode;
    // Ventes de la période : la fiabilité vient de l'état du lot (section 3), jamais d'une hypothèse.
    const qualifierVentes = (v) => {
      if (etat.fiabilite === ND) return nonDisponible(etat.motif);
      if (v === null) return nonDisponible('ventes_absentes');
      return qualifie(v, etat.fiabilite, etat.hypotheses);
    };
    const pmp = m && m.pmp ? num(m.pmp.valeur) : null, pv = m && m.pv_ht ? num(m.pv_ht.valeur) : null;
    const entree = {
      ventes_observees: qualifierVentes(num(ligne && ligne.quantite)),
      jours_periode: qualifierVentes(joursInclusifs(per.debut, per.fin)),
      ventes_journalieres: qualifierVentes(m && m.ventes_par_jour !== undefined ? num(m.ventes_par_jour) : null),
      pa_ht: pmp === null ? nonDisponible('prix_achat_absent') : qualifie(pmp, ESTIME, ['PMP à la date d\'export du ' + dateFr(m.pmp.date_export || per.fin)]),
      pv_ht: pv === null ? nonDisponible('prix_vente_absent') : qualifie(pv, MESURE, []),
      jours_disponibles: nonDisponible('disponibilite_inconnue'),
      stock_initial: nonDisponible('stock_initial_absent', ['référence inconnue du moteur de stock']),
    };
    let stockReel = null, donneesAnciennes = false, ageStock = null, stockDate = null;
    const usage = opts.stock && opts.stock.stockPourUsage;
    if (stockEtat && usage) {
      const t = usage(stockEtat, 'theorique'), r = usage(stockEtat, 'reel');
      const dRef = jourIso(opts.dateReference) || per.fin, dT = jourIso(t && t.date);
      ageStock = dT && ms(dRef) !== null ? Math.round((ms(dRef) - ms(dT)) / 86400000) : null;
      stockDate = dT || null;
      const seuil = num(opts.seuilStockAncien) !== null ? num(opts.seuilStockAncien) : SEUIL_STOCK_ANCIEN_DEFAUT;
      donneesAnciennes = ageStock !== null && ageStock > seuil;
      if (t && num(t.quantite) !== null) {
        const h = ['stock théorique Decenium' + (dT ? ' du ' + dateFr(dT) : ', date inconnue') + (ageStock !== null ? ' (' + ageStock + ' jours)' : '')];
        if (donneesAnciennes) h.push('données anciennes : plus de ' + seuil + ' jours');
        entree.stock_initial = qualifie(num(t.quantite), ESTIME, h); // le théorique n'est jamais « mesuré »
      }
      // Le réel est une ligne à part, affichée à côté : il n'entre pas dans le calcul et ne s'ajoute jamais au théorique.
      if (r && num(r.quantite) !== null) stockReel = qualifie(num(r.quantite), MESURE, ['stock réel observé' + (jourIso(r.date) ? ' le ' + dateFr(r.date) : '')]);
    }
    const delai = MOTEUR.DELAI_FOURNISSEUR_SUPPOSE;
    return {
      article: m ? m.article : (ligne && ligne.article) || null,
      categorie: m ? m.categorie : (ligne && ligne.categorie) || null,
      code_barres: ligne && ligne.code_barres ? String(ligne.code_barres).trim() : null,
      entree,
      // Délai : aucune source d'import ; le moteur suppose sa constante et le dit. Affiché ici, jamais transmis.
      delai: qualifie(delai, ESTIME, ['délai fournisseur inconnu : ' + delai + ' jours supposés']),
      // Rang : recopié de la mesure ; une référence non classée garde l'état de la mesure, sans rang inventé.
      rang: m && m.rang && num(m.rang.valeur) !== null ? Object.assign(qualifie(num(m.rang.valeur), CALCULE, []), { sur: m.rang.sur })
        : { valeur: null, fiabilite: (m && m.rang && m.rang.fiabilite) || 'non_classe', sur: m && m.rang ? m.rang.sur : null, hypotheses: [] },
      stock_reel: stockReel,
      stock_age_jours: ageStock,
      stock_date: stockDate,
      donnees_anciennes: donneesAnciennes,
      saisies: SAISIES_SIMULATEUR.slice(),
      // lecturesVentes : products porte des totaux par période, aucune série par jour.
      lectures_ventes: nonDisponible('historique_insuffisant'),
      couverture: MOTEUR.couvertureStock({ stock: entree.stock_initial, ventes_journalieres: entree.ventes_journalieres }),
    };
  }

  // ---------- toutes les références de la période ----------
  // a : { periode, products (lignes lues), mesure (sortie de mesurer sur ces mêmes lignes), lots, qualites, remplacements,
  //       etatsStock (lignes du moteur de stock) } ; o : { stock, dateReference, seuilStockAncien }.
  function construire(a, o) {
    const per = { debut: jourIso(a.periode.debut), fin: jourIso(a.periode.fin) };
    const lignes = a.products || [];
    // Seules les lignes de la période exacte comptent : une période qui en recouvre une autre ne s'y ajoute jamais.
    const garder = lignes.map(r => jourIso(r.periode_debut) === per.debut && jourIso(r.periode_fin) === per.fin);
    const etat = etatPeriode({ periode: per, lots: a.lots, qualites: a.qualites, remplacements: a.remplacements, aLignes: garder.some(Boolean) });
    const idx = indexerStock(a.etatsStock);
    const mesures = (a.mesure && a.mesure.mesures) || [];
    const references = [];
    lignes.forEach((ligne, i) => {
      if (!garder[i]) return;
      const m = mesures[i];
      if (!m || (m.nature && NATURES_EXCLUES.includes(m.nature.cle)) || m.exclue_indicateurs) return;
      references.push(entreeReference(m, ligne, etat, trouverStock(idx, ligne), o));
    });
    return { periode: per, etat, references, lignes_ignorees: garder.filter(g => !g).length };
  }

  // Chaîne complète : mesure de Produits sur les lignes lues, puis entrées du moteur. Aucun relevé de stock n'est passé
  // à la mesure : l'état courant du stock vient du seul moteur de stock (Q2), jamais de stock_releves (le mode 1 a
  // son propre chargeur, chargerMode1, plus bas).
  // d : { mesure (NexusProduitsMesure), stock (NexusStock), natures, dateReference, seuilStockAncien }.
  function assembler(donnees, d) {
    const deps = d || {};
    const per = donnees.periode;
    const mesure = deps.mesure.mesurer({ products: donnees.products, site: donnees.site, territoire: donnees.territoire || null, periodeDebut: per.debut, periodeFin: per.fin,
      natures: deps.natures || [], stockReleves: [], dateReference: deps.dateReference || per.fin });
    return construire(Object.assign({}, donnees, { mesure }), { stock: deps.stock, dateReference: deps.dateReference, seuilStockAncien: deps.seuilStockAncien });
  }

  // Série de couverture d'une référence avec les saisies du simulateur (toujours qualifiées « simulé » par la page).
  function serie(reference, saisies, options) {
    return MOTEUR.serieCouverture(Object.assign({}, reference.entree, saisies || {}), options);
  }

  // ---------- chargeur ----------
  function compteurs() { return { products: 0, import_batches: 0, import_quality_reports: 0, import_remplacements: 0, produits_nature_reference: 0, sites: 0, stock: 0, fraicheur: 0 }; }
  function compteursMode1() { return { stock_releves: 0, products_mode1: 0, import_row_results: 0 }; }

  // Périodes publiées des ventes, de la plus récente à la plus ancienne (fin, puis date de publication). Identifiant : debut_fin.
  function periodesPubliees(lots) {
    const vues = new Set();
    return (lots || []).filter(l => l && l.intention === INTENTION_VENTES && l.statut === 'published' && jourIso(l.periode_debut) && jourIso(l.periode_fin))
      .sort((x, y) => String(jourIso(y.periode_fin)).localeCompare(String(jourIso(x.periode_fin))) || String(y.publie_le || '').localeCompare(String(x.publie_le || '')))
      .map(l => ({ debut: jourIso(l.periode_debut), fin: jourIso(l.periode_fin) }))
      .filter(p => { const k = p.debut + '_' + p.fin; if (vues.has(k)) return false; vues.add(k); return true; })
      .map(p => ({ id: p.debut + '_' + p.fin, debut: p.debut, fin: p.fin, libelle: 'Du ' + dateFr(p.debut) + ' au ' + dateFr(p.fin) }));
  }

  // client : client Supabase (lectures seules) ; site : site du compte, obligatoire ; periode : { debut, fin } ou null
  // (null : la période de ventes publiée la plus récente du site) ; d : { stock (NexusStock), mesure (NexusProduitsMesure), lectures }.
  // Deux temps : les sources sans période (lots, remplacements, stock, natures), puis celles de la période choisie
  // (products, rapports de qualité). Une lecture par source, quel que soit le nombre de références.
  async function charger(client, site, periode, d) {
    if (!client) throw new Error('NexusAchatsImport : client requis');
    if (!site) throw new Error('NexusAchatsImport : site requis');
    const deps = d || {};
    const L = deps.lectures || compteurs();
    const duSite = (q) => q.eq('site', site);
    const lire = async (table, fabrique) => { L[table]++; const r = await fabrique(); if (r && r.error) throw r.error; return (r && r.data) || []; };
    // Tous les statuts (Guardian 7783603140) : une période products sans aucun lot de ventes est « hors circuit
    // d'import » ; un lot brouillon ou annulé suffit à l'en distinguer. Chaque consommateur filtre lui-même le statut.
    const lireLots = () => lire('import_batches', () => duSite(client.from('import_batches').select(COLONNES_LOTS))
      .eq('intention', INTENTION_VENTES));
    const lireRemplacements = () => lire('import_remplacements', () => duSite(client.from('import_remplacements').select(COLONNES_REMPLACEMENTS)));
    const lireStock = async () => {
      if (deps.sansStock || !deps.stock || !deps.stock.chargerEtat) return [];   // PA-6 : l'état du stock est lu APRÈS le premier rendu (chargerVue, completerStock)
      L.stock++;
      return (await deps.stock.chargerEtat(site)) || [];
    };
    // Natures : la lecture commune de Produits (chargerNatures, filtrée sur le site). Une lecture en échec renvoie null :
    // l'exclusion des services et des opérations de caisse ne serait plus sûre, le chargement échoue (jamais un calcul partiel).
    const lireNatures = async () => {
      L.produits_nature_reference++;
      const n = deps.mesure && deps.mesure.chargerNatures ? await deps.mesure.chargerNatures(client, site) : null;
      if (n === null) throw new Error('NexusAchatsImport : lecture des natures en échec');
      return n;
    };
    // OPTIMA-PERF : la période ne dépend que des lots ; products et qualités partent dès les lots lus, sans attendre
    // l'état du stock ni les natures (lus en parallèle). Le résultat est le même objet qu'avant.
    const suite = async (lots) => {
      const publiees = periodesPubliees(lots);
      const demandee = { debut: jourIso(periode && periode.debut), fin: jourIso(periode && periode.fin) };
      const per = demandee.debut && demandee.fin ? demandee : (publiees[0] ? { debut: publiees[0].debut, fin: publiees[0].fin } : null);
      if (!per) return { publiees, per: null, products: [], qualites: [] };
      // products : la période exacte, par pages triées sur une clé unique (lirePages : compte puis pages en parallèle).
      const lireProducts = () => lirePages(() => { L.products++; }, (option) => duSite(client.from('products').select(COLONNES_PRODUCTS, option))
        .eq('periode_debut', per.debut).eq('periode_fin', per.fin).order('id', { ascending: true }));
      // Rapports de qualité : une seule requête, limitée aux lots du site déjà lus. La table n'a pas de colonne site :
      // le filtre de site passe par le lot (jointure interne sur import_batches), puis la jointure est retirée des lignes.
      const ids = lots.map(l => l.id).filter(x => x !== null && x !== undefined);
      const lireQualites = async () => {
        if (!ids.length) return [];
        const lignes = await lire('import_quality_reports', () => client.from('import_quality_reports').select(COLONNES_QUALITE + ', import_batches!inner(site)')
          .eq('import_batches.site', site).in('batch_id', ids));
        return lignes.map(q => { const c = Object.assign({}, q); delete c.import_batches; return c; });
      };
      const [products, qualites] = await Promise.all([lireProducts(), lireQualites()]);
      return { publiees, per, products, qualites };
    };
    const pLots = lireLots();
    if (deps.surLots) deps.surLots(pLots); // chargerVue : le mode 1 reprend ces lots, sans les relire
    const [lots, [remplacements, etatsStock, natures], s] = await Promise.all([pLots,
      Promise.all([lireRemplacements(), lireStock(), lireNatures()]), pLots.then(suite)]);
    if (!s.per) return { site, periode: null, periodes: s.publiees, products: [], lots, qualites: [], remplacements, etatsStock, natures, lectures: L };
    return { site, periode: s.per, periodes: s.publiees, products: s.products, lots, qualites: s.qualites, remplacements, etatsStock, natures, lectures: L };
  }

  // Nom de la station : sites.nom_entreprise du site du compte, et de lui seul. Repli sur l'identifiant du site
  // (ligne absente, nom vide, erreur, ou ligne d'un autre site) : jamais le nom d'un autre site, créateur compris.
  async function nomStation(client, site, lectures) {
    if (!site) throw new Error('NexusAchatsImport : site requis');
    const repli = String(site);
    if (lectures) lectures.sites++;
    try {
      const r = await client.from('sites').select('site_id, nom_entreprise').eq('site_id', site).maybeSingle();
      const row = r && !r.error ? r.data : null;
      if (!row || row.site_id !== site) return repli;
      const nom = typeof row.nom_entreprise === 'string' ? row.nom_entreprise.trim() : '';
      return nom || repli;
    } catch (e) { return repli; }
  }

  // ---------- PA-3 mode 1 : projection depuis le dernier relevé de stock (Guardian 7779088042) ----------
  // Le relevé Decenium le plus récent du site, au plus tard à la date d'analyse ; les ventes des périodes publiées
  // qui le précèdent ; le rapprochement des noms par la règle unique (nexus-rapprochement.js) ; les calculs par les
  // fonctions pures du moteur. Ici, rien n'est recalculé : l'adaptateur range les lignes et qualifie les entrées.
  const FENETRE_VENTES_MODE1 = 90; // jours de périodes candidates à l'observation ; le moteur n'en retient que 28
  // Guardian 7782495493 (B1) : le rapprochement se fait contre le catalogue de toutes les périodes de ventes publiées
  // closes au plus tard le jour du relevé, et non contre les seules périodes d'observation. Colonnes utiles seulement
  // (Guardian 7790312309, point 2) : article, code_barres et categorie (rapprochement et déclarations de nature),
  // prix_achat et prix_vente (prix), quantite (ventes), periode_debut et periode_fin (période). L'identifiant n'est pas
  // lu : le tri par id se fait côté base, sans le sélectionner.
  const COLONNES_CATALOGUE_MODE1 = 'categorie, article, prix_achat, prix_vente, quantite, periode_debut, periode_fin, code_barres';
  // Doublons du relevé : seules les valeurs lues dans le fichier servent (clesContradictoires) ; la jointure porte le
  // filtre de site, d'intention, de statut et de jour du lot.
  const COLONNES_DOUBLONS = 'valeurs, import_batches!inner(site, intention, statut, date_releve)';
  // Au-delà, l'exclusion des périodes inutiles n'est pas envoyée (requête trop longue) : le catalogue est lu en entier
  // jusqu'au jour du relevé, et le tri de construireMode1 reste seul juge (même résultat, plus de lignes lues).
  const PERIODES_EXCLUES_MAX = 50;
  // Repli (Guardian 7790987837) : si le serveur refuse le filtre des périodes inutiles (statut 400 ou PGRST100,
  // erreur de syntaxe du filtre), le catalogue est relu une seule fois sans ce filtre ; le moteur écarte ces périodes
  // comme avant. Toute autre erreur remonte telle quelle. Le repli est tracé sous ce nom stable.
  const REPLI_FILTRE_PERIODES = 'NexusAchatsImport.repli_filtre_periodes';
  function erreurDeFiltre(e) { return !!(e && typeof e === 'object' && (e.code === 'PGRST100' || e.status === 400)); }
  const COLONNES_RELEVE = 'id, releve_le, importe_le, categorie, article, code_barres, quantite_theorique';
  const DECISIONS_DEGRADEES = ['publication_deconseillee', 'bloque'];
  const TAILLE_DOUBLONS = 1000; // une seule requête par ouverture ; au-delà, le périmètre le signale

  // Clés du relevé retenu dont un doublon du fichier porte une quantité différente de la ligne gardée.
  // La quantité d'un doublon se lit comme l'import la publierait (vide = 0).
  // Règle unique du rapprochement (point 6) : un libellé préfixé d'une date JJ-MM-AAAA désigne une démarque ou un
  // acompte. Guardian 7787424248 : une telle ligne n'est jamais une source d'identification ni de prix pour le mode 1.
  const PREFIXE_DATE = /^\s*\d{1,2}[-\/.]\d{1,2}[-\/.]\d{2,4}(?!\d)/;
  function libelleDate(v) { return PREFIXE_DATE.test(String(v === null || v === undefined ? '' : v)); }

  function clesContradictoires(releve, doublons) {
    const gardees = new Map();
    (releve || []).forEach(l => gardees.set(cleReleve(l), num(l.quantite_theorique)));
    const cles = new Set();
    (doublons || []).forEach(d => {
      const v = (d && d.valeurs) || {};
      const k = cleReleve({ code_barres: v.code_barres, article: v.article });
      if (k === 'lib:' || !gardees.has(k)) return;
      const q = v.quantite_theorique === '' || v.quantite_theorique === null || v.quantite_theorique === undefined ? 0 : num(v.quantite_theorique);
      if (q !== gardees.get(k)) cles.add(k);
    });
    return cles;
  }

  // Règle unique des périodes de ventes (Guardian 7783603140) : clés des périodes à lot publié, et de celles qui ont
  // un lot quel qu'en soit le statut. Une période avec lot mais sans lot publié n'entre jamais au catalogue du mode 1.
  const clePeriode = r => jourIso(r.periode_debut) + '_' + jourIso(r.periode_fin);
  function clesPeriodesVentes(lots) {
    const ventes = (lots || []).filter(l => l && l.intention === INTENTION_VENTES && jourIso(l.periode_debut) && jourIso(l.periode_fin));
    return { publiees: new Set(ventes.filter(l => l.statut === 'published').map(clePeriode)), avecLot: new Set(ventes.map(clePeriode)) };
  }
  // Périodes inutiles au mode 1 (Guardian 7790312309, point 2) : closes au plus tard le jour du relevé, avec un lot de
  // ventes mais aucun lot publié. Elles seules peuvent être écartées à la lecture : une période hors circuit n'a pas de
  // lot et n'est connue que par products ; prix et identification n'ont pas de borne basse (Guardian 7782495493, B1).
  function periodesSansPublication(lots, jour) {
    const k = clesPeriodesVentes(lots);
    return Array.from(k.avecLot).filter(c => !k.publiees.has(c)).map(c => c.split('_'))
      .filter(([, fin]) => fin <= jour).sort().map(([debut, fin]) => ({ debut, fin }));
  }
  // Filtre PostgREST qui écarte ces périodes : une ligne est gardée si sa période diffère de chacune (colonnes NOT NULL).
  function filtreSansPeriodes(exclues) {
    const p = exclues.map(e => 'or(periode_debut.neq.' + e.debut + ',periode_fin.neq.' + e.fin + ')');
    return p.length === 1 ? p[0].slice(3, -1) : 'and(' + p.join(',') + ')';
  }

  function ajouterJoursIso(iso, n) { const t = ms(iso); return t === null ? null : new Date(t + n * 86400000).toISOString().slice(0, 10); }
  function joursManquants(q) { const j = q && q.jours_manquants; return Array.isArray(j) ? j.length : (num(j) || 0); }
  function cleReleve(l) {
    const cb = RAPPROCHEMENT.normaliserCode(l.code_barres);
    return cb ? 'cb:' + cb : 'lib:' + RAPPROCHEMENT.normaliserLibelle(l.article);
  }
  // Un jour de relevé est un instantané complet, parfois publié en plusieurs imports le même jour : pour une même
  // référence (code-barres, sinon libellé normalisé), la ligne la plus récente l'emporte (releve_le, importe_le, id).
  function dedoublonnerReleve(lignes) {
    const tri = (lignes || []).slice().sort((a, b) => String(b.releve_le || '').localeCompare(String(a.releve_le || ''))
      || String(b.importe_le || '').localeCompare(String(a.importe_le || '')) || String(b.id || '').localeCompare(String(a.id || '')));
    const vues = new Set(), garde = [];
    tri.forEach(l => { const k = cleReleve(l); if (k === 'lib:' || vues.has(k)) return; vues.add(k); garde.push(l); });
    return garde;
  }

  // Lectures du mode 1 : le jour du dernier relevé (une requête), ses lignes (pages), et le catalogue des ventes
  // closes au plus tard à la date d'analyse (pages, lu en même temps que le jour du relevé). Filtre de site explicite sur chacune. Les lots, les qualités et les natures sont ceux
  // de charger : ils ne sont pas relus.
  async function chargerMode1(client, site, dateAnalyse, d) {
    if (!client) throw new Error('NexusAchatsImport : client requis');
    if (!site) throw new Error('NexusAchatsImport : site requis');
    const deps = d || {};
    const L = deps.lectures || compteursMode1();
    const analyse = jourIso(dateAnalyse);
    if (!analyse) throw new Error('NexusAchatsImport : date d\'analyse requise');
    const lire = async (cle, fabrique) => { L[cle] = (L[cle] || 0) + 1; const r = await fabrique(); if (r && r.error) throw r.error; return (r && r.data) || []; };
    const paginer = (cle, fabrique) => lirePages(() => { L[cle] = (L[cle] || 0) + 1; }, fabrique);
    // Lots de ventes de charger (deps.lots, une promesse) : attendus en même temps que le jour du relevé, jamais relus.
    const [dernier, lots] = await Promise.all([lire('stock_releves', () => client.from('stock_releves').select('releve_le').eq('site', site)
      .lte('releve_le', analyse + 'T23:59:59.999Z').order('releve_le', { ascending: false }).limit(1)), deps.lots || null]);
    const jour = dernier[0] ? jourIso(dernier[0].releve_le) : null;
    if (!jour) return { site, date_analyse: analyse, date_releve: null, releve: [], products: [], doublons: [], lectures: L };
    const debutFenetre = ajouterJoursIso(jour, -(FENETRE_VENTES_MODE1 - 1));
    // Sans les lots (appel direct), aucune période n'est écartée à la lecture : construireMode1 les écarte de toute façon.
    const exclues = lots ? periodesSansPublication(lots, jour) : [];
    const filtrerPeriodes = exclues.length > 0 && exclues.length <= PERIODES_EXCLUES_MAX;
    let repli = false;
    const sansPeriodesInutiles = q => filtrerPeriodes && !repli ? q.or(filtreSansPeriodes(exclues)) : q;
    // Une seule relecture, sans le filtre, et seulement si c'est le filtre que le serveur refuse.
    const avecRepli = async (lecture) => {
      try { return await lecture(); } catch (e) {
        if (!filtrerPeriodes || repli || !erreurDeFiltre(e)) throw e;
        repli = true;
        if (typeof console !== 'undefined' && console.warn) console.warn(REPLI_FILTRE_PERIODES + ' : filtre des périodes refusé par le serveur (' + (e.code || e.status) + '), catalogue relu sans ce filtre');
        return lecture();
      }
    };
    // OPTIMA-PERF : relevé et catalogue partent ensemble dès le jour du relevé connu, chacun en pages parallèles
    // (lirePages). Le catalogue reste borné au jour du relevé ; aucune lecture products sans relevé.
    // Doublons du fichier de stock retenu (Guardian 7780203099) : une seule requête, lecture seule, filtre de site
    // par la jointure interne sur import_batches (lot stock_theorique publié du jour du relevé).
    const [releve, products, doublons] = await Promise.all([
      paginer('stock_releves', (option) => client.from('stock_releves').select(COLONNES_RELEVE, option).eq('site', site)
        .gte('releve_le', jour + 'T00:00:00.000Z').lte('releve_le', jour + 'T23:59:59.999Z').order('id', { ascending: true })),
      avecRepli(() => paginer('products_mode1', (option) => sansPeriodesInutiles(client.from('products').select(COLONNES_CATALOGUE_MODE1, option).eq('site', site)
        .lte('periode_fin', jour)).order('id', { ascending: true }))),
      lire('import_row_results', () => client.from('import_row_results')
        .select(COLONNES_DOUBLONS)
        .eq('statut', 'doublon_fichier').eq('import_batches.site', site).eq('import_batches.intention', 'stock_theorique')
        .eq('import_batches.statut', 'published').eq('import_batches.date_releve', jour)
        .order('numero_ligne', { ascending: true }).limit(TAILLE_DOUBLONS)),
    ]);
    return { site, date_analyse: analyse, date_releve: jour, debut_fenetre: debutFenetre, releve, products, doublons,
      doublons_tronques: doublons.length >= TAILLE_DOUBLONS, lectures: L };
  }

  // Assemblage pur du mode 1. brut : sortie de chargerMode1 ; o : { lots, qualites, natures, mesure (NexusProduitsMesure),
  // alias, horizon, aujourdhui }. Rend la base (indépendante de l'horizon) et la projection à l'horizon demandé.
  function construireMode1(brut, options) {
    const o = options || {};
    const M = MOTEUR, R = RAPPROCHEMENT, mesure = o.mesure;
    const dr = brut && brut.date_releve ? jourIso(brut.date_releve) : null;
    const base = { date_releve: dr, date_analyse: brut ? brut.date_analyse : null, references: [], lignes: [], selection: null,
      classes: { certain: 0, ambigu: 0, absent: 0 }, ventes: { lignes: 0, rapprochees: 0 }, references_releve: 0,
      stock_releve: { positif: 0, nul: 0, negatif: 0 }, catalogue: { lignes: 0, periodes: 0, sans_vente: 0 } };
    if (!dr) { base.selection = M.selectionnerPeriodesMode1({ date_releve: null, periodes: [] }); return projeterMode1(base, o.horizon, o.aujourdhui); }
    // Périodes : lots de ventes publiés du site ; nombre de lignes products de la période exacte ; qualité dégradée.
    // Un lot clos après le relevé reste candidat : le moteur l'écarte avec son motif (lot_apres_releve).
    const cleP = clePeriode;
    const lotsVentes = (o.lots || []).filter(l => l && l.intention === INTENTION_VENTES && l.statut === 'published' && jourIso(l.periode_debut) && jourIso(l.periode_fin));
    const publiees = new Set(lotsVentes.map(cleP));
    // Décision du gérant (Guardian 7783603140) : une période products sans aucun lot de ventes lu (ni publié, ni
    // remplacé, ni brouillon transmis) est « hors circuit d'import ». Elle sert à identifier une référence et à
    // donner son prix, jamais à l'observation ni aux ventes par jour. Une période dont le lot existe sans être
    // publié reste écartée.
    const avecLot = clesPeriodesVentes(o.lots).avecLot;
    // Catalogue : toute ligne d'une période de ventes publiée (ou hors circuit) close au plus tard le jour du relevé.
    // Une ligne d'une période postérieure n'y entre jamais, même si elle était lue (son prix ne peut pas valoriser ce relevé).
    const catalogue = (brut.products || []).filter(r => jourIso(r.periode_debut) && jourIso(r.periode_fin) && jourIso(r.periode_fin) <= dr
      && (publiees.has(cleP(r)) || !avecLot.has(cleP(r))));
    const horsCircuit = catalogue.map(r => !publiees.has(cleP(r)));
    const compte = new Map(), compteHors = new Map();
    catalogue.forEach((r, j) => { const k = cleP(r); const c = horsCircuit[j] ? compteHors : compte; c.set(k, (c.get(k) || 0) + 1); });
    const qualites = o.qualites || [];
    const degrade = id => qualites.some(q => q && q.batch_id === id && (DECISIONS_DEGRADEES.includes(q.decision_recommandee) || joursManquants(q) > 0));
    const periodes = lotsVentes.filter(l => jourIso(l.periode_debut) >= brut.debut_fenetre)
      .map(l => { const debut = jourIso(l.periode_debut), fin = jourIso(l.periode_fin);
        return { debut, fin, lignes: compte.get(debut + '_' + fin) || 0, qualite_degradee: degrade(l.id) }; });
    const sel = M.selectionnerPeriodesMode1({ date_releve: dr, periodes });
    base.selection = sel;
    const retenues = new Set(((sel && sel.retenues) || []).map(p => p.debut + '_' + p.fin));
    // Une période hors circuit n'est jamais candidate (periodes vient des seuls lots publiés) : elle n'entre donc
    // jamais dans les ventes par jour.
    const dansFenetre = catalogue.map(r => retenues.has(cleP(r)));
    const nHors = horsCircuit.filter(Boolean).length;
    base.catalogue = { lignes: catalogue.length - nHors, periodes: compte.size, sans_vente: 0 };
    base.hors_circuit = { periodes: compteHors.size, lignes: nHors };
    const releve = dedoublonnerReleve(brut.releve);
    // Guardian 7787424248 : rapprochement en deux temps. Les périodes publiées identifient d'abord ; une période hors
    // circuit ne sert qu'aux références du relevé restées absentes, et ne change jamais la classe, les prix ni les
    // ventes d'une référence que les périodes publiées résolvent. Une ligne au libellé daté n'entre dans aucun des deux.
    const datee = catalogue.map(r => libelleDate(r.article));
    const indicesPub = [], indicesHors = [];
    catalogue.forEach((r, j) => { if (datee[j]) return; (horsCircuit[j] ? indicesHors : indicesPub).push(j); });
    const alias = o.alias || [];
    const rapPub = R.rapprocher(releve, indicesPub.map(j => catalogue[j]), { alias });
    const absents = rapPub.gauche.filter(g => g.classe === 'absent').map(g => g.index);
    const rapHors = R.rapprocher(absents.map(i => releve[i]), indicesHors.map(j => catalogue[j]), { alias });
    const ident = rapPub.gauche.map(g => ({ index: g.index, classe: g.classe, par: g.par, droite: g.droite.map(k => indicesPub[k]), par_hors_circuit: false }));
    rapHors.gauche.forEach(g => {
      if (g.classe === 'absent') return;
      const i = absents[g.index];
      ident[i] = { index: i, classe: g.classe, par: g.par, droite: g.droite.map(k => indicesHors[k]), par_hors_circuit: true };
    });
    // Ligne publiée -> référence du relevé qu'elle identifie de façon certaine (taux de rapprochement des ventes).
    const releveDeLigne = new Array(catalogue.length).fill(null);
    indicesPub.forEach((j, k) => { const d = rapPub.droite[k]; if (d && d.classe === 'certain') releveDeLigne[j] = d.gauche; });
    const contradictoires = clesContradictoires(releve, brut.doublons);
    base.classes = { certain: 0, ambigu: 0, absent: 0 };
    base.stock_releve = { positif: 0, nul: 0, negatif: 0 };
    base.doublons = { lus: (brut.doublons || []).length, references_contradictoires: 0, tronques: !!brut.doublons_tronques };
    base.references_releve = releve.length;
    // Natures : la lecture commune de Produits, appliquée par natureDe (déclaration au code-barres, sinon au nom
    // unique du site, puis les règles NEXUS). Aucune règle de nature n'est réécrite ici.
    const natures = mesure && mesure.actives ? mesure.actives(o.natures || [], 'declare_le') : [];
    // Unicité du nom appréciée période par période, comme dans Produits ; index calculés une fois (et non par ligne,
    // ce qui rendait l'assemblage quadratique).
    const nomUniqueCatalogue = new Array(catalogue.length).fill(false);
    if (mesure && mesure.indexerParNom) {
      const parPeriode = new Map();
      catalogue.forEach((r, i) => { const k = cleP(r); if (!parPeriode.has(k)) parPeriode.set(k, []); parPeriode.get(k).push(i); });
      parPeriode.forEach(ix => { const idx = mesure.indexerParNom(ix.map(i => catalogue[i]));
        ix.forEach((i, local) => { nomUniqueCatalogue[i] = idx.get(mesure.normaliserNom(catalogue[i].article)) === local; }); });
    }
    const natureDe = (r, i) => {
      if (!mesure || !mesure.natureDe) return null;
      const n = mesure.natureDe(natures, r, nomUniqueCatalogue[i]);
      return n ? n.nature : null;
    };
    const idxReleve = mesure && mesure.indexerParNom ? mesure.indexerParNom(releve) : new Map();
    const natureReleve = (r, i) => {
      if (!mesure || !mesure.natureDe) return null;
      const n = mesure.natureDe(natures, r, idxReleve.get(mesure.normaliserNom(r.article)) === i);
      return n ? n.nature : null;
    };
    const duree = sel && sel.fiabilite !== ND ? qualifie(sel.valeur, ESTIME, sel.hypotheses) : nonDisponible((sel && sel.motif) || 'observation_insuffisante');
    ident.forEach(g => {
      const r = releve[g.index];
      const contradiction = contradictoires.has(cleReleve(r));
      const classe = contradiction ? 'ambigu' : g.classe;
      const stock = num(r.quantite_theorique);
      // B2 : le stock est compté avant le rapprochement ; les classes ne comptent que les références à stock positif.
      if (stock === null || stock === 0) base.stock_releve.nul += 1;
      else if (stock < 0) base.stock_releve.negatif += 1;
      else { base.stock_releve.positif += 1; base.classes[classe] += 1; }
      if (contradiction) base.doublons.references_contradictoires += 1;
      const lignesCatalogue = classe === 'certain' ? g.droite : [];
      const lignesVentes = lignesCatalogue.filter(j => dansFenetre[j]);
      let nature = natureReleve(r, g.index);
      if (!nature && lignesCatalogue.length) { const j = lignesVentes.length ? lignesVentes[0] : lignesCatalogue[lignesCatalogue.length - 1]; nature = natureDe(catalogue[j], j); }
      // Prix : la dernière période publiée close au plus tard le jour du relevé qui contient la référence, qu'elle ait
      // été vendue ou non pendant la période d'observation.
      const prix = classe === 'certain'
        ? M.prixMode1({ date_releve: dr, date_analyse: base.date_analyse,
          lignes: lignesCatalogue.map(j => { const l = catalogue[j]; return { debut: jourIso(l.periode_debut), fin: jourIso(l.periode_fin),
            pa_ht: num(l.prix_achat), pv_ht: num(l.prix_vente), hors_circuit: horsCircuit[j] }; }) })
        : { pa_ht: nonDisponible('prix_achat_inexploitable'), pv_ht: nonDisponible('prix_vente_inexploitable'), fin: null, hors_circuit: false };
      // Quantité vendue : les seules périodes d'observation retenues. Zéro vente est une mesure (« Aucune vente
      // observée sur la période »), jamais un échec de rapprochement.
      const vendu = lignesVentes.reduce((s, j) => s + (num(catalogue[j].quantite) || 0), 0);
      // Guardian 7787424248 : le compte « identifiées par une période hors circuit » suit le chemin d'identification,
      // quelle que soit la ligne qui donne le prix.
      const parHors = classe === 'certain' && g.par_hors_circuit;
      // B4 : le stock relevé est théorique (Decenium), donc « Estimé ».
      const entree = {
        id: 'm' + (g.index + 1),
        stock: stock === null ? nonDisponible('stock_nul') : qualifie(stock, ESTIME, ['stock théorique du relevé Decenium du ' + dateFr(dr)]),
        pa_ht: prix.pa_ht, pv_ht: prix.pv_ht,
        quantite_vendue: qualifie(vendu, duree.fiabilite === ND ? ESTIME : duree.fiabilite, duree.hypotheses),
        duree_jours: duree, fractionnable: false, hors_circuit: parHors,
      };
      entree.exclusion = M.exclusionMode1({ nature, classe, contradiction, stock: entree.stock, pa_ht: entree.pa_ht, pv_ht: entree.pv_ht });
      if (!entree.exclusion && vendu === 0) base.catalogue.sans_vente += 1;
      base.lignes.push(entree);
      base.references.push({ id: entree.id, libelle: r.article || '', categorie: r.categorie || '', code_barres: r.code_barres || null,
        classe, par: contradiction ? 'quantites_contradictoires' : g.par, nature, stock: entree.stock, pa_ht: entree.pa_ht, pv_ht: entree.pv_ht,
        quantite_vendue: entree.quantite_vendue, prix_fin: prix.fin, prix_hors_circuit: !!prix.hors_circuit, identifiee_hors_circuit: parHors, exclusion: entree.exclusion });
    });
    // Taux de rapprochement des lignes vendues : lignes des périodes d'observation retenues (quantité > 0, hors
    // services et caisse) reliées à une référence du relevé par un rapprochement certain.
    catalogue.forEach((l, j) => {
      if (!dansFenetre[j] || datee[j] || !((num(l.quantite) || 0) > 0)) return;
      const n = natureDe(l, j);
      if (n && M.NATURES_HORS_STOCK.includes(n)) return;
      base.ventes.lignes += 1;
      const g = releveDeLigne[j] !== null ? ident[releveDeLigne[j]] : null;
      if (g && !contradictoires.has(cleReleve(releve[g.index]))) base.ventes.rapprochees += 1;
    });
    return projeterMode1(base, o.horizon, o.aujourdhui);
  }

  // Projection à un horizon : tous les indicateurs dépendants sont recalculés ensemble (agrégats, série, contexte,
  // périmètre). La page l'appelle à chaque changement d'horizon, sans relire la base.
  function projeterMode1(base, horizon, aujourdhui) {
    const M = MOTEUR;
    const h = M.horizonMode1(horizon);
    const dr = base.date_releve;
    const agregat = M.agregerMode1(base.lignes, { horizon: h === null ? horizon : h });
    const serie = dr ? M.serieMode1(base.lignes, { date_releve: dr, horizon: h === null ? horizon : h }) : nonDisponible('aucun_releve_stock');
    const contexte = M.contexteMode1({ date_releve: dr, horizon: h, aujourdhui: jourIso(aujourdhui) });
    const valorisees = agregat && agregat.references ? agregat.references.filter(r => r.projection).length : 0;
    const parMotif = {};
    (agregat && agregat.references ? agregat.references : []).forEach(r => { if (r.exclusion) parMotif[r.exclusion] = (parMotif[r.exclusion] || 0) + 1; });
    const taux = (a, b) => b > 0 ? Math.round(a / b * 10000) / 100 : null;
    const perimetre = {
      references_releve: base.references_releve,
      references_stock_positif: base.stock_releve ? base.stock_releve.positif : 0,
      stock_releve: Object.assign({ positif: 0, nul: 0, negatif: 0 }, base.stock_releve),
      catalogue: Object.assign({ lignes: 0, periodes: 0, sans_vente: 0 }, base.catalogue),
      references_valorisees: valorisees,
      // B3 : valorisées sur références à stock positif (un stock nul ou négatif n'a rien à valoriser).
      taux_valorisation_stock: taux(valorisees, base.stock_releve ? base.stock_releve.positif : 0),
      lignes_vendues: base.ventes.lignes,
      lignes_vendues_rapprochees: base.ventes.rapprochees,
      taux_rapprochement_ventes: taux(base.ventes.rapprochees, base.ventes.lignes),
      classes: Object.assign({}, base.classes),
      par_motif: parMotif,
      quantites_par_motif: agregat && agregat.exclusions ? Object.assign({}, agregat.exclusions.quantites || {}) : {},
      observation: base.selection,
      doublons_releve: base.doublons ? Object.assign({}, base.doublons) : { lus: 0, references_contradictoires: 0, tronques: false },
      // Guardian 7783603140 : références identifiées (et valorisées) par une période hors circuit d'import.
      hors_circuit: Object.assign({ periodes: 0, lignes: 0 }, base.hors_circuit,
        agregat && agregat.hors_circuit ? agregat.hors_circuit : { nombre: 0, valeur: 0 }),
    };
    // Guardian 7783579709 : la lecture de la vue d'ensemble (situations, filtres, à examiner) vient du moteur.
    const libelles = {}; (base.references || []).forEach(r => { libelles[r.id] = r.libelle || ''; });
    const vue = agregat && agregat.references ? M.vueMode1(agregat, libelles) : null;
    return Object.assign({}, base, { horizon: h, agregat, serie, contexte, perimetre, vue });
  }

  // ---------- vue de la page ----------
  // Même forme que le jeu fictif (JEU), mais chaque valeur d'entrée du moteur reste qualifiée : aucun nombre nu.
  // Ce qu'aucun import ne fournit (commande, analyse d'une livraison, délai réel) reste absent, jamais inventé.
  const valeurDe = (q) => (q && q.fiabilite !== ND && num(q.valeur) !== null) ? num(q.valeur) : null;
  function vue(c, meta) {
    const m = meta || {};
    const per = c.periode, etat = c.etat;
    const idp = per && per.debut && per.fin ? per.debut + '_' + per.fin : null;
    const jours = per ? joursInclusifs(per.debut, per.fin) : null;
    const fenetre = jours === null ? null : Math.min(MOTEUR.FENETRE_AUTONOMIE, jours);
    const cats = [...new Set((c.references || []).map(r => r.categorie).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'fr'));
    const references = (c.references || []).map((r, i) => {
      const e = r.entree;
      const vj = e.ventes_journalieres;
      const ventes_fenetre = (vj.fiabilite === ND || fenetre === null) ? nonDisponible(vj.motif || 'ventes_absentes', vj.hypotheses)
        : qualifie(num(vj.valeur) * fenetre, ESTIME, (vj.hypotheses || []).concat(['ventes par jour de la période (' + jours + ' jours) prolongées sur ' + fenetre + ' jours']));
      const ventes = {}; if (idp) ventes[idp] = e.ventes_observees;
      return {
        id: 'r' + (i + 1), libelle: r.article || '', categorie: r.categorie || '', code_barres: r.code_barres,
        stock: e.stock_initial, prix_achat_ht: e.pa_ht, prix_vente_ht: e.pv_ht, stock_reel: r.stock_reel,
        stock_date: r.stock_date, stock_age_jours: r.stock_age_jours, donnees_anciennes: r.donnees_anciennes,
        ventes_unites: ventes, ventes_fenetre, ventes_jour: vj,
        delai_fournisseur_jours: null, commande: null, analyse: null,
        couverture: { v: null, f: ND, m: 'ca_attribuable_absent' },
        entree: e, rang: r.rang,
      };
    });
    // À examiner : la référence qui immobilise le plus de stock parmi celles dont le prix d'achat est connu (valeur du moteur).
    let action = null, max = -1;
    references.forEach(r => {
      const v = MOTEUR.valeurStock({ stock: r.stock, pa_ht: r.prix_achat_ht });
      if (v.valeur !== null && v.valeur > max) { max = v.valeur; action = r; }
    });
    const ref0 = action || references[0] || null;
    const v30 = ref0 ? valeurDe(ref0.ventes_fenetre) : null;
    return {
      station: m.station || '',
      // Actualisation : date de publication du lot de ventes retenu (jamais une date inventée).
      actualisation: m.actualisation || (etat && etat.lot ? jourIso(etat.lot.publie_le) : null),
      lecture_seule: true,
      etat_periode: etat || null,
      periode: per,
      periodes: (m.periodes || []).map(p => ({ id: p.id, libelle: p.libelle, debut: p.debut, fin: p.fin })),
      categories: [{ id: 'toutes', libelle: 'Toutes les catégories' }].concat(cats.map(x => ({ id: x, libelle: x }))),
      historique_ventes_jours: jours,
      delai_reel_jours: null,
      references,
      action: action ? { ref: action.id, libelle: 'À examiner : ' + action.libelle, regle: 'Choisie parce que c\'est la référence qui immobilise le plus de stock parmi celles dont le prix d\'achat est connu. Ce n\'est pas une alerte.' } : null,
      simulateur: {
        ref: ref0 ? ref0.id : null,
        origine: { quantite: null, prix_achat_ht: ref0 ? valeurDe(ref0.prix_achat_ht) : null, prix_vente_ht: ref0 ? valeurDe(ref0.prix_vente_ht) : null,
          ventes_30j: v30, stock_initial: ref0 ? valeurDe(ref0.stock) : null, delai_jours: MOTEUR.DELAI_FOURNISSEUR_SUPPOSE },
        jours_periode: MOTEUR.FENETRE_AUTONOMIE,
        date_livraison: m.dateReference || (per ? per.fin : null),
        quantites_comparees: v30 !== null && v30 > 0 ? [0.5, 1, 1.5].map(k => Math.max(1, Math.round(v30 * k))) : [],
        releve_stock: { quantite: ref0 ? valeurDe(ref0.stock) : null, date: ref0 ? ref0.stock_date : null, anciennete_j: ref0 ? ref0.stock_age_jours : null, fiabilite: ESTIME },
      },
    };
  }

  // Chargement complet de la page : site du compte seulement, nom de station en parallèle, puis mesure, adaptateur et vue.
  // deps : { periode, stock (NexusStock), mesure (NexusProduitsMesure), seuilStockAncien, dateReference, relire, lectures }.
  async function lireTerritoireSite(client, site) {
    const TR = global.NexusTvaReglesPilote || (typeof require === 'function' ? require('./nexus-tva-regles-pilote.js') : null);
    return TR ? TR.lireTerritoire(client, site) : null;
  }

  async function chargerVue(client, employee, deps) {
    const d = deps || {};
    const site = employee && employee.site_id;
    if (!site) throw new Error('NexusAchatsImport : site du compte inconnu');
    const L = d.lectures || compteurs();
    if (d.relire && d.stock && d.stock.invaliderCache) d.stock.invaliderCache(site);
    // Mode 1 (sur demande de la page) : lu en parallèle ; lots, qualités et natures repris de charger, jamais relus.
    const dateAnalyse = jourIso(d.dateAnalyse) || jourIso(d.aujourdhui) || jourIso(new Date().toISOString());
    // Les lots lus par charger sont transmis au mode 1 (promesse) : il en tire les périodes à ne pas lire.
    let recevoirLots = null;
    const lotsMode1 = new Promise(ok => { recevoirLots = ok; });
    // MULTISITE lot T : territoire du site (règles de TVA de rayon). Lecture de configuration, hors compteurs de lectures ; échec = null = aucune règle.
    const territoire = lireTerritoireSite(client, site);
    const [station, donnees, brut1] = await Promise.all([nomStation(client, site, L),
      charger(client, site, d.periode || null, { stock: d.stock, mesure: d.mesure, lectures: L, surLots: recevoirLots, sansStock: !!d.stockApres }),
      d.mode1 ? chargerMode1(client, site, dateAnalyse, { lectures: L, lots: lotsMode1 }) : null]);
    donnees.territoire = await territoire;
    const c = donnees.periode
      ? assembler(donnees, { mesure: d.mesure, stock: d.stock, natures: donnees.natures, dateReference: d.dateReference, seuilStockAncien: d.seuilStockAncien })
      : { periode: null, etat: etatPeriode({ periode: {}, lots: donnees.lots, aLignes: false }), references: [] };
    const v = vue(c, { station, periodes: donnees.periodes, dateReference: d.dateReference, actualisation: d.actualisation });
    if (brut1) v.mode1 = construireMode1(brut1, { lots: donnees.lots, qualites: donnees.qualites, natures: donnees.natures, mesure: d.mesure,
      alias: d.alias, horizon: d.horizon, aujourdhui: d.aujourdhui || dateAnalyse });
    Object.defineProperty(v, 'lectures', { value: L, enumerable: false });
    // PA-6 : le mode se décide sur le mode 1 seul ; l'état lourd du stock arrive après le premier rendu et ne complète que le mode 2 et les détails.
    if (d.stockApres) Object.defineProperty(v, 'completerStock', { enumerable: false, value: async () => {
      const etats = d.stock && d.stock.chargerEtat ? ((await d.stock.chargerEtat(site)) || []) : [];
      L.stock++;
      const c2 = donnees.periode
        ? assembler(Object.assign({}, donnees, { etatsStock: etats }), { mesure: d.mesure, stock: d.stock, natures: donnees.natures, dateReference: d.dateReference, seuilStockAncien: d.seuilStockAncien })
        : c;
      const v2 = vue(c2, { station, periodes: donnees.periodes, dateReference: d.dateReference, actualisation: d.actualisation });
      if (v.mode1) v2.mode1 = v.mode1;
      return v2;
    } });
    return v;
  }

  // Fraîcheur : max(publie_le) des lots publiés du site (ventes et stock). Si elle change, la page relit tout.
  async function fraicheur(client, site, lectures) {
    if (!client) throw new Error('NexusAchatsImport : client requis');
    if (!site) throw new Error('NexusAchatsImport : site requis');
    if (lectures) lectures.fraicheur++;
    const r = await client.from('import_batches').select('publie_le').eq('site', site).eq('statut', 'published')
      .in('intention', INTENTIONS_FRAICHEUR).order('publie_le', { ascending: false }).limit(1);
    if (r && r.error) throw r.error;
    return r && r.data && r.data[0] ? r.data[0].publie_le || null : null;
  }

  const api = {
    INTENTION_VENTES, NATURES_EXCLUES, SAISIES_SIMULATEUR, COLONNES_PRODUCTS,
    joursInclusifs, etatPeriode, indexerStock, trouverStock, entreeReference, construire, assembler, serie,
    compteurs, periodesPubliees, charger, nomStation, vue, chargerVue, fraicheur,
    FENETRE_VENTES_MODE1, compteursMode1, dedoublonnerReleve, clesContradictoires, libelleDate, chargerMode1, construireMode1, projeterMode1,
    COLONNES_CATALOGUE_MODE1, COLONNES_DOUBLONS, periodesSansPublication, filtreSansPeriodes, REPLI_FILTRE_PERIODES, erreurDeFiltre,
  };
  global.NexusAchatsImport = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
