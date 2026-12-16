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
 *
 * Se charge sous Node (require) et comme script de page (window.NexusAchatsImport), après nexus-achats-moteur.js.
 */
(function (global) {
  'use strict';

  const MOTEUR = global.NexusAchatsMoteur || (typeof require === 'function' ? require('./nexus-achats-moteur.js') : null);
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
  // à la mesure : l'état courant du stock vient du seul moteur de stock (Q2), jamais de stock_releves.
  // d : { mesure (NexusProduitsMesure), stock (NexusStock), natures, dateReference, seuilStockAncien }.
  function assembler(donnees, d) {
    const deps = d || {};
    const per = donnees.periode;
    const mesure = deps.mesure.mesurer({ products: donnees.products, site: donnees.site, periodeDebut: per.debut, periodeFin: per.fin,
      natures: deps.natures || [], stockReleves: [], dateReference: deps.dateReference || per.fin });
    return construire(Object.assign({}, donnees, { mesure }), { stock: deps.stock, dateReference: deps.dateReference, seuilStockAncien: deps.seuilStockAncien });
  }

  // Série de couverture d'une référence avec les saisies du simulateur (toujours qualifiées « simulé » par la page).
  function serie(reference, saisies, options) {
    return MOTEUR.serieCouverture(Object.assign({}, reference.entree, saisies || {}), options);
  }

  // ---------- chargeur ----------
  function compteurs() { return { products: 0, import_batches: 0, import_quality_reports: 0, import_remplacements: 0, produits_nature_reference: 0, sites: 0, stock: 0, fraicheur: 0 }; }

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
    const lireLots = () => lire('import_batches', () => duSite(client.from('import_batches').select(COLONNES_LOTS))
      .eq('intention', INTENTION_VENTES).in('statut', ['published', 'superseded']));
    const lireRemplacements = () => lire('import_remplacements', () => duSite(client.from('import_remplacements').select(COLONNES_REMPLACEMENTS)));
    const lireStock = async () => {
      if (!deps.stock || !deps.stock.chargerEtat) return [];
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
    const [lots, remplacements, etatsStock, natures] = await Promise.all([lireLots(), lireRemplacements(), lireStock(), lireNatures()]);
    const publiees = periodesPubliees(lots);
    const demandee = { debut: jourIso(periode && periode.debut), fin: jourIso(periode && periode.fin) };
    const per = demandee.debut && demandee.fin ? demandee : (publiees[0] ? { debut: publiees[0].debut, fin: publiees[0].fin } : null);
    if (!per) return { site, periode: null, periodes: publiees, products: [], lots, qualites: [], remplacements, etatsStock, natures, lectures: L };
    // products : la période exacte, par pages triées sur une clé unique.
    const lireProducts = async () => {
      let toutes = [], de = 0;
      for (;;) {
        const page = await lire('products', () => duSite(client.from('products').select(COLONNES_PRODUCTS))
          .eq('periode_debut', per.debut).eq('periode_fin', per.fin).order('id', { ascending: true }).range(de, de + TAILLE_PAGE - 1));
        toutes = toutes.concat(page);
        if (page.length < TAILLE_PAGE) return toutes;
        de += TAILLE_PAGE;
      }
    };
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
    return { site, periode: per, periodes: publiees, products, lots, qualites, remplacements, etatsStock, natures, lectures: L };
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
  async function chargerVue(client, employee, deps) {
    const d = deps || {};
    const site = employee && employee.site_id;
    if (!site) throw new Error('NexusAchatsImport : site du compte inconnu');
    const L = d.lectures || compteurs();
    if (d.relire && d.stock && d.stock.invaliderCache) d.stock.invaliderCache(site);
    const [station, donnees] = await Promise.all([nomStation(client, site, L), charger(client, site, d.periode || null, { stock: d.stock, mesure: d.mesure, lectures: L })]);
    const c = donnees.periode
      ? assembler(donnees, { mesure: d.mesure, stock: d.stock, natures: donnees.natures, dateReference: d.dateReference, seuilStockAncien: d.seuilStockAncien })
      : { periode: null, etat: etatPeriode({ periode: {}, lots: donnees.lots, aLignes: false }), references: [] };
    const v = vue(c, { station, periodes: donnees.periodes, dateReference: d.dateReference, actualisation: d.actualisation });
    Object.defineProperty(v, 'lectures', { value: L, enumerable: false });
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
  };
  global.NexusAchatsImport = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
