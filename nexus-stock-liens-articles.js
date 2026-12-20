// NEXUS : liens entre un produit sans code-barres et un article du dernier export de stock
// (STOCK-RAPPROCHEMENT-2, incréments E1 et E2 ; fiche docs/conception/stock-rapprochement-2-ecran-fiche-conception.md, #675).
//
// Ce module ne calcule AUCUN stock : l'effet d'un lien (quantité, date de l'export) est lu du moteur de stock, jamais
// recalculé ici (référentiel 12.4). Il porte :
//   - des règles pures : qui voit l'écriture, quel produit reçoit le bloc, quel est le dernier lot, comment se
//     filtre et se trie la liste, comment se classe un refus de la base ;
//   - des lectures et écritures qui reçoivent le client Supabase en paramètre (rien de global) ;
//   - le rendu du bloc en HTML, à partir d'un modèle de vue et des phrases de NexusVocab.stockLiens.
//
// Aucune ressemblance de nom : la désignation du produit n'entre dans AUCUNE fonction de construction, de tri ou de
// filtrage de la liste. La seule saisie qui filtre la liste est ce que tape le gérant dans le champ de recherche.
(function (root) {
  'use strict';

  // Règle L du moteur (migration 20261219130000, CTE dernier_export) : lot publié du site, intention stock_theorique,
  // trié par date_releve puis publie_le, du plus récent au plus ancien ; lignes valides seulement.
  const LOT = Object.freeze({
    table: 'import_batches', intention: 'stock_theorique', statut: 'published',
    ordre: Object.freeze([['date_releve', false], ['publie_le', false]]),
    tableLignes: 'import_row_results', statutsLignes: Object.freeze(['nouvelle', 'connue_modifiee', 'connue_identique']),
  });
  const FENETRE = 10;          // lignes visibles au plus
  const PAGE = 1000;           // plafond d'une réponse PostgREST
  const PAGES_MAX = 5;         // au-delà, l'écran le dit (plafond = PAGE * PAGES_MAX)
  const PLAFOND = PAGE * PAGES_MAX;

  // ---------- règles pures ----------

  // Même règle que le déclencheur de la base : nullif(btrim(code_barres), '').
  function aUnCodeBarres(produit) {
    return String((produit && produit.code_barres) || '').trim() !== '';
  }

  // Mêmes mots que produits_norm_nom : espaces de bord retirés, espaces répétés réduits. Casse et accents conservés
  // (l'unicité de la base est sensible à la casse et aux accents).
  function normeBase(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  // Pour la RECHERCHE seulement : sans accents ni casse.
  function normeRecherche(s) { return normeBase(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  // Qui voit l'écriture. Affichage seulement : la barrière réelle est la RLS de stock_rapprochement_articles
  // (insertion et suppression : gérant du site, ou créateur si sites.acces_createur_autorise).
  // `estCreateur` est la colonne employees.est_createur déjà lue par nexusRequireAuth() :
  // équivalent au corps de je_suis_createur(), lu par Guardian sur Test le 19/12.
  // `accesCreateur` : null tant que la lecture n'a pas réussi.
  // Un doute (lecture échouée, valeur absente) donne la lecture seule.
  function peutEcrire(contexte) {
    const c = contexte || {};
    if (c.role === 'gerant') return true;
    return c.estCreateur === true && c.accesCreateur === true;
  }
  // La lecture de sites.acces_createur_autorise n'est utile que pour un créateur qui n'est pas gérant.
  function aBesoinAccesCreateur(contexte) {
    const c = contexte || {};
    return c.role !== 'gerant' && c.estCreateur === true;
  }

  // Choix du dernier lot dans une liste de lots (même règle que la requête et que le moteur).
  function choisirDernierLot(lots, site) {
    const cles = (l) => [String(l.date_releve || ''), String(l.publie_le || '')];
    const valides = (lots || []).filter(l => l && l.site === site && l.intention === LOT.intention && l.statut === LOT.statut);
    valides.sort((a, b) => { const x = cles(a), y = cles(b); return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : x[1] < y[1] ? 1 : x[1] > y[1] ? -1 : 0; });
    return valides[0] || null;
  }

  // Articles du lot : une ligne par nom (norme de la base), noms vides écartés, premier vu conservé.
  function articlesDuLot(lignes) {
    const vus = new Set(); const sortie = [];
    (lignes || []).forEach(l => {
      if (!l || LOT.statutsLignes.indexOf(l.statut) < 0) return;
      const nom = normeBase(l.valeurs && l.valeurs.article);
      if (!nom || vus.has(nom)) return;
      vus.add(nom); sortie.push({ article: nom, nouveau: l.statut === 'nouvelle' });
    });
    return sortie;
  }

  // Liste affichée : filtre (ce que tape le gérant), tri (ordre alphabétique ou nouveaux d'abord), fenêtre de dix.
  // `liens` : liens du site [{ produit_id, article }] ; `nomProduit(produitId)` donne la désignation du produit lié.
  // Tout nom lié se compare à un nom d'export par normeBase des DEUX côtés (espaces de bord et répétés). La casse et les accents restent
  // significatifs, comme l'unicité de la base : deux noms qui ne diffèrent que par la casse sont deux articles.
  function construireListe(articles, liens, options) {
    const o = options || {};
    const terme = normeRecherche(o.recherche);
    const parNom = new Map();
    (liens || []).forEach(l => parNom.set(normeBase(l.article), l.produit_id));
    // Un article déjà lié à CE produit n'est plus un choix (second article, fiche §4) ; un article lié à un autre produit reste en texte (B8).
    const dejaCeProduit = new Set((liens || []).filter(l => o.produitId !== undefined && l.produit_id === o.produitId).map(l => normeBase(l.article)));
    let sel = (articles || []).filter(a => !dejaCeProduit.has(normeBase(a.article)) && (!terme || normeRecherche(a.article).indexOf(terme) >= 0));
    const az = (a, b) => (a.article < b.article ? -1 : a.article > b.article ? 1 : 0);
    sel = sel.slice().sort(o.tri === 'nouveaux' ? (a, b) => ((b.nouveau ? 1 : 0) - (a.nouveau ? 1 : 0)) || az(a, b) : az);
    const lignes = sel.slice(0, FENETRE).map(a => {
      const pid = parNom.get(normeBase(a.article));
      return { article: normeBase(a.article), lie: pid === undefined ? null : { produitId: pid, nom: o.nomProduit ? o.nomProduit(pid) : '' } };
    });
    return { lignes, filtre: terme !== '', depasse: sel.length > FENETRE, vide: sel.length === 0 };
  }

  // Classement d'un refus de la base (§6.3 de la fiche). Retourne la clé du lexique.
  function classerErreurEcriture(erreur, donnees, retrait) {
    if (!erreur) {
      const touche = Array.isArray(donnees) ? donnees.length > 0 : !!donnees;
      return touche ? null : 'droit';
    }
    const code = erreur.code || '';
    const msg = String(erreur.message || '');
    if (code === '42501' || /row-level security/i.test(msg)) return 'droit';
    if (code === '23505') return 'dejaLie';
    if (code === '23503') return 'produit';
    if (code === '23514' && /code-barres/i.test(msg)) return 'codeBarres';
    return retrait ? 'retrait' : 'ecriture';
  }

  // ---------- lectures et écritures (le client est un paramètre) ----------

  async function lireAccesCreateur(client, site) {
    try {
      const { data, error } = await client.from('sites').select('acces_createur_autorise').eq('site_id', site).maybeSingle();
      if (error || !data) return null;
      return data.acces_createur_autorise === true;
    } catch (e) { return null; }
  }

  async function chargerLiensSite(client, site) {
    const { data, error } = await client.from('stock_rapprochement_articles')
      .select('id, produit_id, article').eq('site', site).order('article').range(0, PAGE - 1);
    if (error) throw error;
    return data || [];
  }

  // Dernier lot publié : une requête, une ligne. null = aucun lot publié.
  async function chargerDernierLot(client, site) {
    let q = client.from(LOT.table).select('id, date_releve, publie_le')
      .eq('site', site).eq('intention', LOT.intention).eq('statut', LOT.statut);
    LOT.ordre.forEach(([col, asc]) => { q = q.order(col, { ascending: asc }); });
    const { data, error } = await q.limit(1);
    if (error) throw error;
    return (data && data[0]) || null;
  }

  // Lignes valides du lot, par pages de 1000, jusqu'à n lignes (plafond de 5 pages). n vient du SERVEUR (count exact),
  // il n'est jamais compté dans la page. Un n absent est une erreur de lecture, pas un zéro.
  async function chargerArticlesDuLot(client, lotId) {
    let n = null; const lignes = [];
    for (let page = 0; page < PAGES_MAX; page++) {
      const { data, error, count } = await client.from(LOT.tableLignes).select('numero_ligne, statut, valeurs', { count: 'exact' })
        .eq('batch_id', lotId).in('statut', LOT.statutsLignes.slice()).order('numero_ligne')
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw error;
      if (typeof count !== 'number') throw new Error('Nombre d’articles du lot non fourni par le serveur.');
      n = count;
      (data || []).forEach(l => lignes.push(l));
      if (lignes.length >= n || !data || data.length < PAGE) break;
    }
    return { n, articles: articlesDuLot(lignes), tronque: n > PLAFOND };
  }

  async function creerLien(client, site, produitId, article) {
    const { data, error } = await client.from('stock_rapprochement_articles')
      .insert({ site, produit_id: produitId, article }).select('id, produit_id, article');
    return { cle: classerErreurEcriture(error, data, false), lien: data && data[0] ? data[0] : null };
  }

  async function retirerLien(client, lienId) {
    const { data, error } = await client.from('stock_rapprochement_articles').delete().eq('id', lienId).select('id');
    return { cle: classerErreurEcriture(error, data, true) };
  }

  // Date d'un export : 'AAAA-MM-JJ' devient 'JJ/MM/AAAA', sans passer par Date (aucun décalage de fuseau).
  function formaterDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }

  // Effet d'un lien, LU de l'état du moteur de stock (référentiel 12.4 : la page n'additionne rien). Jamais un zéro
  // inventé : sans quantité du moteur, « non disponible » (référentiel 12.3).
  function phraseEffet(etat, V) {
    if (!etat) return V.effetIndisponible;
    if (etat.rapprochement === 'liste_articles' && etat.stock_theorique !== null && etat.stock_theorique !== undefined && etat.stock_theorique !== '') {
      // « somme des articles liés » seulement quand le MOTEUR annonce plusieurs articles : la page ne compte rien (12.4).
      return (Number(etat.articles_lies_nb) > 1 ? V.effetSomme : V.effet)(etat.stock_theorique, formaterDate(etat.dernier_export_date));
    }
    if (etat.rapprochement === 'liste_absente') return V.listeAbsente;
    return V.effetIndisponible;
  }

  // Articles liés que le MOTEUR dit absents du dernier export (clé articles_lies_absents de l'état). La page ne compare
  // aucun nom à la liste du lot : elle ne fait que lire cette liste. Sans réponse du moteur, aucun signalement.
  function absentsDe(etat) {
    if (!etat || (etat.rapprochement !== 'liste_articles' && etat.rapprochement !== 'liste_absente')) return [];
    return Array.isArray(etat.articles_lies_absents) ? etat.articles_lies_absents.map(normeBase) : [];
  }

  // Lignes des articles liés. `orphelin` : produit devenu à code-barres, la ligne n'a ni effet ni signalement d'absence.
  function rendreLiens(vue, V) {
    const liens = vue.liens || [];
    const absents = vue.orphelin ? [] : (vue.absents || []);
    let h = '<ul class="nxl-liens">' + liens.map(l => {
      const retirer = vue.ecriture === true
        ? '<button type="button" class="btn-ghost" data-nxl="retirer" data-lien="' + esc(l.id) + '">' + esc(V.retirer) + '</button>' : '';
      const absent = absents.indexOf(normeBase(l.article)) >= 0 ? '<span class="nxl-absent">' + esc(V.absentExport) + '</span>' : '';
      return '<li class="nxl-lien"><span class="nxl-lien-nom">' + esc(l.article) + '</span>' + absent + retirer + '</li>';
    }).join('') + '</ul>';
    if (!vue.orphelin) {
      if (absents.length && liens.length > 1) h += '<p class="nxl-etat">' + esc(V.absentsNb(absents.length)) + '</p>';
      h += vue.effet ? '<p class="nxl-effet" aria-live="polite">' + esc(vue.effet) + '</p>' : '';
    }
    if (vue.confirmation) {
      const cible = liens.filter(l => l.id === vue.confirmation)[0];
      if (cible) {
        const texte = liens.length === 1 ? V.confirmerRetraitDernier(cible.article) : V.confirmerRetrait(cible.article);
        h += '<div class="nxl-confirmation" role="group" aria-label="' + esc(V.retirer) + '"><p>' + esc(texte) + '</p>'
          + '<button type="button" class="btn-primary" data-nxl="retrait-non">' + esc(V.retraitNon) + '</button>'
          + '<button type="button" class="btn-ghost" data-nxl="retrait-oui" data-lien="' + esc(cible.id) + '">' + esc(V.retraitOui) + '</button></div>';
      }
    }
    return h;
  }

  // ---------- rendu ----------

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Message d'erreur d'écriture : clé du lexique et, au besoin, nom du produit en cause.
  function phraseErreur(V, cle, nom) {
    if (cle === 'droit') return V.droitManager;
    if (cle === 'dejaLie') return V.erreurDejaLie(nom);
    if (cle === 'codeBarres') return V.erreurCodeBarres;
    if (cle === 'produit') return V.erreurProduit;
    if (cle === 'retrait') return V.erreurRetrait;
    return V.erreurEcriture;
  }

  // Zone des résultats (la seule qui change quand le gérant tape : le champ de recherche garde son focus).
  function rendreResultats(vue, V) {
    const L = vue.liste;
    if (L.statut === 'chargement') return '<p class="nxl-etat" role="status">' + esc(V.chargementArticles) + '</p>';
    if (L.statut === 'erreur') {
      return '<p class="nxl-erreur" role="alert">' + esc(V.erreurLecture) + '</p>'
        + '<button type="button" class="btn-ghost" data-nxl="reessayer">' + esc(V.reessayer) + '</button>';
    }
    if (L.statut !== 'ok') return '';
    if (L.n === 0) return '<p class="nxl-etat">' + esc(V.exportVide) + '</p>';
    const c = L.construite;
    let entete = '';
    if (!c.filtre) entete = '<p class="nxl-total">' + esc(L.n > FENETRE ? V.dixSurN(L.n) : V.nArticles(L.n)) + '</p>';
    else if (c.depasse) entete = '<p class="nxl-total">' + esc(V.dixResultats) + '</p>';
    if (L.tronque) entete += '<p class="nxl-total">' + esc(V.tronque(PLAFOND, L.n)) + '</p>';
    if (c.vide) return entete + '<p class="nxl-etat">' + esc(V.aucunResultat) + '</p>';
    const items = c.lignes.map((l, i) => {
      if (l.lie) {
        return '<li><div class="nxl-pris">' + esc(l.article) + '<span class="nxl-pris-raison">' + esc(V.dejaLieAutre(l.lie.nom)) + '</span></div></li>';
      }
      const occupe = vue.enEcriture === l.article;
      return '<li><button type="button" class="nxl-article" data-nxl="article" data-i="' + i + '"' + (occupe ? ' aria-busy="true"' : '') + '>'
        + esc(occupe ? V.enregistrement : l.article) + '</button></li>';
    }).join('');
    return entete + '<ul class="nxl-liste" aria-label="' + esc(V.titre) + '">' + items + '</ul>';
  }

  // Liste ouverte : outils (recherche, tri) seulement au-delà de dix articles, puis résultats.
  function rendreListe(vue, V) {
    const L = vue.liste;
    const outils = (L.statut === 'ok' && L.n > FENETRE)
      ? '<div class="nxl-outils">'
        + '<input type="search" class="nxl-champ" data-nxl="recherche" autocomplete="off" aria-label="' + esc(V.recherche) + '" placeholder="' + esc(V.recherche) + '" value="' + esc(L.recherche) + '">'
        + '<select class="nxl-tri" data-nxl="tri" aria-label="' + esc(V.tri) + '">'
        + '<option value="az"' + (L.tri === 'nouveaux' ? '' : ' selected') + '>' + esc(V.triAZ) + '</option>'
        + '<option value="nouveaux"' + (L.tri === 'nouveaux' ? ' selected' : '') + '>' + esc(V.triNouveaux) + '</option></select></div>'
      : '';
    return '<div id="nxl-liste-' + esc(vue.produitId) + '">' + outils + '<div data-nxl="resultats" aria-live="polite">' + rendreResultats(vue, V) + '</div></div>';
  }

  // Contenu du bloc. Produit avec code-barres : '' (règle R1), sauf des liens déjà existants (B6, vue orpheline).
  function rendreBloc(vue, V) {
    // Produit avec code-barres : aucun bloc de choix. Seule exception (B6), des liens DÉJÀ existants : une phrase, les liens, et leur
    // retrait pour qui peut écrire. Sans cela, ces liens deviendraient invisibles et impossibles à nettoyer.
    if (vue.codeBarres) {
      if (vue.statut !== 'ok' || !(vue.liens || []).length) return '';
      let o = '<h3 class="nxl-titre" id="nxl-titre-' + esc(vue.produitId) + '">' + esc(V.titre) + '</h3><p class="nxl-etat nxl-orphelin">' + esc(V.orphelin) + '</p>'
        + rendreLiens(Object.assign({}, vue, { orphelin: true }), V);
      o += vue.ecriture === false ? '<p class="nxl-droit">' + esc(V.droitManager) + '</p>' : '';
      return o + (vue.message ? '<p class="nxl-erreur" role="alert">' + esc(vue.message) + '</p>' : '');
    }
    const idTitre = 'nxl-titre-' + esc(vue.produitId);
    let h = '<h3 class="nxl-titre" id="' + idTitre + '">' + esc(V.titre) + '</h3>';
    if (vue.statut === 'chargement') h += '<p class="nxl-etat" role="status">' + esc(V.chargementLiens) + '</p>';
    else if (vue.statut === 'erreur') {
      h += '<p class="nxl-erreur" role="alert">' + esc(V.erreurLecture) + '</p>'
        + '<button type="button" class="btn-ghost" data-nxl="reessayer-liens">' + esc(V.reessayer) + '</button>';
    } else {
      const liens = vue.liens || [];
      if (liens.length) {
        h += rendreLiens(vue, V);
        // Second article : action secondaire, présente seulement après un premier lien (A7). Jamais l'action principale.
        if (vue.ecriture === true && vue.lot !== 'aucun') {
          h += '<button type="button" class="btn-ghost nxl-second" data-nxl="second" aria-expanded="' + (vue.liste && vue.liste.ouverte ? 'true' : 'false')
            + '" aria-controls="nxl-liste-' + esc(vue.produitId) + '">' + esc(liens.length > 1 ? V.autre : V.second) + '</button>';
        }
        if (vue.ecriture === true && vue.lot === 'aucun') h += '<p class="nxl-etat">' + esc(V.aucunExport) + '</p>';
      } else if (vue.ecriture === true) {
        if (vue.lot === 'aucun') h += '<p class="nxl-etat">' + esc(V.aucunExport) + '</p>';
        else {
          h += '<p class="nxl-consigne">' + esc(V.consigne) + '</p>';
          if (vue.lot === 'ok') {
            h += '<button type="button" class="btn-primary" data-nxl="choisir" aria-expanded="' + (vue.liste && vue.liste.ouverte ? 'true' : 'false')
              + '" aria-controls="nxl-liste-' + esc(vue.produitId) + '">' + esc(V.choisir) + '</button>';
          } else h += '<p class="nxl-etat" role="status">' + esc(V.chargementLiens) + '</p>';
        }
      } else if (vue.ecriture === false) {
        h += '<p class="nxl-etat">' + esc(V.aucunLien) + '</p>';
      } else h += '<p class="nxl-etat" role="status">' + esc(V.chargementLiens) + '</p>';
      if (vue.ecriture === false) h += '<p class="nxl-droit">' + esc(V.droitManager) + '</p>';
      if (vue.ecriture === true && vue.liste && vue.liste.ouverte) h += rendreListe(vue, V);
    }
    if (vue.message) h += '<p class="nxl-erreur" role="alert">' + esc(vue.message) + '</p>';
    return h;
  }

  const api = Object.freeze({
    LOT, FENETRE, PAGE, PAGES_MAX, PLAFOND,
    aUnCodeBarres, normeBase, normeRecherche, peutEcrire, aBesoinAccesCreateur, choisirDernierLot, articlesDuLot, construireListe,
    absentsDe, classerErreurEcriture, lireAccesCreateur, chargerLiensSite, chargerDernierLot, chargerArticlesDuLot, creerLien, retirerLien,
    formaterDate, phraseEffet, phraseErreur, rendreBloc, rendreListe, rendreResultats, esc,
  });
  root.NexusStockLiens = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
