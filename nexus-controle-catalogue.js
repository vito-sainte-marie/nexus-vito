// nexus-controle-catalogue.js : logique du Contrôle catalogue mobile (CONTROLE-CATALOGUE, CC-3, 21/12/2026).
// Module sans écran : il décide du cas (A à E), fabrique la clé d'article et appelle les RPC du contrat CC-1
// (docs/conception/controle-catalogue-cc1-contrat.md). Il n'écrit nulle part ailleurs : aucune table, aucun .from(), aucun upsert.
// Le client Supabase est passé en paramètre (rpc seulement), ce qui permet un faux client qui REFUSE comme la vraie base.
// Les cas F et G sont hors lot 1 : ils n'existent pas ici.
(function (global) {
  'use strict';
  // Les seules RPC que ce module appelle. Le test le vérifie sur le code source et sur les appels du faux client.
  // controle_catalogue_identifier : lecture du catalogue pour le scan (CC-1 bis), droit identique à signaler, site en paramètre.
  const RPC = {
    signaler: 'controle_catalogue_signaler',
    tournee: 'controle_catalogue_tournee',
    identifier: 'controle_catalogue_identifier',
    // Le seul geste de Dates courtes appelé ici : poser un rattachement « même produit que… » (droit : gestion, décidé par le serveur).
    // Jamais à la lecture, jamais par défaut : uniquement sur le geste d'une personne (le test le vérifie).
    rattacher: 'dates_courtes_poser_correspondance',
  };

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

  // Recherche d'un produit par code (gtin14 ou EAN valide) ou par désignation saisie : une seule fonction, une seule source (identifier).
  // Une désignation n'est jamais notée par ressemblance : le serveur cherche une sous-chaîne, ce module ne calcule aucun score.
  function chercherProduits(rpc, site, requete, limite) {
    return appeler(rpc, RPC.identifier, { p_site: site, p_requete: String(requete || '').trim().slice(0, 80), p_limite: limite || 20 }).then(function (r) {
      if (!r.ok) return r;
      const d = r.data || {};
      // Suggestions par préfixe fabricant : la règle (préfixe GS1 commun d'au moins 7 chiffres, EAN-13 seulement, 5 au plus, tri) est posée
      // PAR LE SERVEUR (controle_catalogue_identifier) ; ce module ne calcule rien. Clé absente (fonction d'avant la migration) = aucune suggestion.
      const sugg = Array.isArray(d.suggestions) ? d.suggestions.map(normaliser) : [];
      return { ok: true, articles: (Array.isArray(d.articles) ? d.articles : []).map(normaliser), suggestions: sugg };
    });
  }
  // Forme commune des articles, telle que le serveur la rend. categorie_proposee est posée par le serveur (règle déterministe D8 b).
  function normaliser(l) {
    return {
      libelle: nonVide(l.libelle),
      ean: nonVide(l.ean),
      categorie_import: nonVide(l.categorie_import),
      categories_vues: Array.isArray(l.categories_vues) ? l.categories_vues.map(nonVide).filter(Boolean) : [],
      categorie_proposee: nonVide(l.categorie_proposee),
      // Code secondaire rattaché à l'article (rattachements « même produit que… » de Dates courtes, lus seulement). La clé peut être absente
      // tant que CC-1 n'est pas réappliquée : son absence vaut « non ». Un code rattaché est reconnu, jamais une anomalie.
      par_rattachement: l.par_rattachement === true,
    };
  }

  function estNonClasse(cat) { return !cat || norm(cat) === 'non classe'; }

  // Cas d'une lecture (règle du gérant et D11, validée par Guardian ; le serveur ne change pas) :
  // D aucun article ; E plusieurs articles pour le code ;
  // C catégorie de l'import vide ou « Non classé », QUOI QU'IL EN SOIT des catégories vues, avec la proposition du serveur si elle en rend une ;
  // B catégorie réelle, mais une AUTRE catégorie réelle vue pour ce code dans les imports : jamais de proposition ;
  // A reconnu, rien à signaler. Jamais déduit d'un nom. « Non classé » n'est pas une catégorie réelle.
  function classer(articles) {
    if (!articles || !articles.length) return { cas: 'D', articles: [] };
    if (articles.length > 1) return { cas: 'E', articles: articles };
    const a = articles[0];
    if (estNonClasse(a.categorie_import)) return { cas: 'C', article: a, proposee: propositionFiable(a) };
    const autres = a.categories_vues.filter(function (c, i, t) { return t.indexOf(c) === i && !estNonClasse(c) && norm(c) !== norm(a.categorie_import); });
    if (autres.length) return { cas: 'B', article: a, proposee: null };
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
      p_categorie_proposee: p.cas === 'C' ? borne(p.categorieProposee, 80) : null, // jamais en B, D, E : seule la catégorie existante proposée d'un « Sans catégorie » part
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
  // Rattache un code secondaire (ancienne clé) à l'article principal (nouvelle clé), par EAN. Erreurs du serveur rendues telles quelles :
  // droit_refuse (hors gestion), deja_rattache, cle_invalide, type_inconnu.
  function rattacher(rpc, codeLu, eanArticle) {
    return appeler(rpc, RPC.rattacher, { p_type: 'ean', p_ancienne: String(codeLu), p_nouvelle: String(eanArticle) });
  }
  function compteTournee(rpc, site, tournee) {
    return appeler(rpc, RPC.tournee, { p_site: site, p_tournee: tournee });
  }

  global.NexusControleCatalogue = { RPC: RPC, cleArticle: cleArticle, codeErreur: codeErreur, chercherProduits: chercherProduits, classer: classer, signaler: signaler, rattacher: rattacher, compteTournee: compteTournee, varianteDe: varianteDe, norm: norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusControleCatalogue;
})(typeof window !== 'undefined' ? window : globalThis);
