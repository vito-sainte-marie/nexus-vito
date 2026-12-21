// nexus-controle-catalogue.js : logique du Contrôle catalogue mobile (CONTROLE-CATALOGUE, CC-3, 21/12/2026).
// Module sans écran : il décide du cas (A à E), fabrique la clé d'article et appelle les RPC du contrat CC-1
// (docs/conception/controle-catalogue-cc1-contrat.md). Il n'écrit nulle part ailleurs : aucune table, aucun .from(), aucun upsert.
// Le client Supabase est passé en paramètre (rpc seulement), ce qui permet un faux client qui REFUSE comme la vraie base.
// Les cas F et G sont hors lot 1 : ils n'existent pas ici.
(function (global) {
  'use strict';
  // Les seules RPC que ce module appelle. Le test le vérifie sur le code source et sur les appels du faux client.
  const RPC = {
    signaler: 'controle_catalogue_signaler',
    tournee: 'controle_catalogue_tournee',
  };
  // SOURCE DE RECHERCHE : une seule fonction, chercherProduits. Source PROVISOIRE : dates_courtes_rechercher_produit
  // (droit propre à Dates courtes, site pris dans la fiche employé). Elle ne doit pas partir en Production comme cible :
  // elle sera remplacée par controle_catalogue_identifier quand CC-1 la déclarera. L'écran ne connaît pas la source.
  const SOURCE = { rpc: 'dates_courtes_rechercher_produit', provisoire: true };

  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function nonVide(s) { const t = String(s == null ? '' : s).trim(); return t ? t : null; }
  function borne(s, n) { const t = nonVide(s); return t ? t.slice(0, n) : null; }

  // Clé d'article du contrat : gtin14:<14 chiffres>, code:<code lu tel quel>, nom:<désignation normalisée>. 1 à 110 caractères après le préfixe.
  // Le calcul du gtin14 est celui de NexusLectureCode (une seule voix) : il est passé en paramètre.
  function cleArticle(gtin14, code, designation) {
    const g = code ? gtin14(String(code).trim()) : null;
    if (g) return 'gtin14:' + g;
    const c = nonVide(code);
    if (c) return 'code:' + c.slice(0, 110);
    const n = norm(designation);
    return n ? 'nom:' + n.slice(0, 110) : null;
  }

  // « P0001 : code lisible en début de message, avant les deux-points ».
  function codeErreur(err) {
    const m = /^([a-z_]+)\s*:\s*([\s\S]*)$/.exec((err && err.message) || '');
    return m ? { code: m[1], texte: m[2] } : null;
  }
  function erreurDe(err) {
    const c = codeErreur(err);
    if (c) return { ok: false, code: c.code, texte: c.texte };
    return { ok: false, code: 'inconnue', texte: '' };
  }
  function reseau() { return { ok: false, code: 'reseau', texte: '' }; }

  function appeler(rpc, nom, args) {
    let p;
    try { p = rpc(nom, args); } catch (e) { return Promise.resolve(reseau()); }
    return Promise.resolve(p).then(function (r) {
      if (!r) return reseau();
      if (r.error) return erreurDe(r.error);
      return { ok: true, data: r.data };
    }, function () { return reseau(); });
  }

  // Recherche d'un produit par code (gtin14 ou code lu) ou par désignation saisie. Une désignation n'est jamais notée par
  // ressemblance : la source cherche une sous-chaîne, le module ne calcule aucun score.
  function chercherProduits(rpc, requete, limite) {
    return appeler(rpc, SOURCE.rpc, { p_requete: String(requete || ''), p_limite: limite || 20 }).then(function (r) {
      if (!r.ok) return r;
      const lignes = Array.isArray(r.data) ? r.data : [];
      return { ok: true, articles: lignes.map(normaliser) };
    });
  }
  // Forme commune des articles, source provisoire ou finale. La source provisoire ne connaît que la catégorie de l'import (rayon) :
  // categories_vues et categorie_proposee sont vides, donc le cas B ne se déclenche pas (aucune règle par ressemblance de nom).
  function normaliser(l) {
    return {
      libelle: nonVide(l.libelle),
      ean: nonVide(l.ean),
      categorie_import: nonVide(l.categorie_import != null ? l.categorie_import : l.rayon),
      categories_vues: Array.isArray(l.categories_vues) ? l.categories_vues.map(nonVide).filter(Boolean) : [],
      categorie_proposee: nonVide(l.categorie_proposee),
    };
  }

  function estNonClasse(cat) { return !cat || norm(cat) === 'non classe'; }

  // Cas d'une lecture, à partir des articles trouvés pour un code. Une désignation seule (recherche par nom) passe par un article choisi.
  // D : aucun article. E : plusieurs articles pour le même code. C : sans catégorie (vide ou « Non classé »).
  // B : plusieurs catégories vues pour ce code dans les imports, ou une proposition posée par la source. Jamais déduit d'un nom.
  // A : reconnu, rien à signaler.
  function classer(articles) {
    if (!articles || !articles.length) return { cas: 'D', articles: [] };
    if (articles.length > 1) return { cas: 'E', articles: articles };
    const a = articles[0];
    if (estNonClasse(a.categorie_import)) {
      return { cas: 'C', article: a, proposee: propositionFiable(a) };
    }
    const vues = a.categories_vues.filter(function (c, i, t) { return t.indexOf(c) === i; });
    if (vues.length > 1 || propositionFiable(a)) {
      return { cas: 'B', article: a, proposee: propositionFiable(a) };
    }
    return { cas: 'A', article: a };
  }
  // Une catégorie proposée n'est montrée que si la source la donne et qu'elle diffère de la catégorie de l'import.
  function propositionFiable(a) {
    const p = a.categorie_proposee;
    return p && norm(p) !== norm(a.categorie_import) && !estNonClasse(p) ? p : null;
  }

  // Enregistrement d'une lecture. Les paramètres portent exactement les noms du contrat.
  function signaler(rpc, p) {
    return appeler(rpc, RPC.signaler, {
      p_site: p.site, p_tournee: p.tournee, p_cas: p.cas, p_cle_article: p.cle,
      p_code_lu: borne(p.codeLu, 48), p_designation: borne(p.designation, 200),
      p_categorie_import: borne(p.categorieImport, 80),
      p_categorie_proposee: (p.cas === 'B' || p.cas === 'C') ? borne(p.categorieProposee, 80) : null,
      p_motif: borne(p.motif, 200),
    }).then(function (r) {
      if (!r.ok) return r;
      const d = r.data || {};
      return { ok: true, data: d, variante: varianteDe(d) };
    });
  }
  function varianteDe(d) {
    if (d.deja_dans_tournee === true) return 'deja_dans_tournee';
    if (d.deja_signalee === true) return 'deja_signalee';
    return 'neuve';
  }
  function compteTournee(rpc, site, tournee) {
    return appeler(rpc, RPC.tournee, { p_site: site, p_tournee: tournee });
  }

  global.NexusControleCatalogue = { RPC: RPC, SOURCE: SOURCE, cleArticle: cleArticle, codeErreur: codeErreur, chercherProduits: chercherProduits, classer: classer, signaler: signaler, compteTournee: compteTournee, varianteDe: varianteDe, norm: norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusControleCatalogue;
})(typeof window !== 'undefined' ? window : globalThis);
