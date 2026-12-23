// Écran « Contrôle catalogue » du bureau (CONTROLE-CATALOGUE, lot 1, CC-4 ; contrat docs/conception/controle-catalogue-cc1-contrat.md).
// Lecture : controle_catalogue_lister seul (500 au plus, signal `tronque`). Gestes : controle_catalogue_changer_statut seul. Aucune écriture directe, aucun upsert.
// Règle 12.4 : le statut est celui que le serveur rend ; ce module ne le calcule pas. Il masque les gestes que le rôle ne peut pas poser (le serveur reste le juge)
// et rend lisible le refus du serveur : le code est le début du message, avant « : ».
// Tout le texte vient de NexusVocabCatalogueBureau.
(function (global) {
  'use strict';
  const PAGE = 10;
  const TYPES = ['B', 'C', 'D', 'E'];
  const STATUTS = ['detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee'];
  // Les quatre seules RPC de l'écran : deux pour la liste et les statuts (CC-1), une lecture du catalogue (identifier), un geste de Dates courtes (rattachement).
  const RPC = { lister: 'controle_catalogue_lister', statut: 'controle_catalogue_changer_statut', identifier: 'controle_catalogue_identifier', rattacher: 'dates_courtes_poser_correspondance' };
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Qui voit l'écran et quels gestes : le droit « bureau » (manager, gérant, créateur) ; approuver et déclarer : gérant et créateur seuls.
  function droits(employee) {
    const e = employee || {};
    const role = e.role_reel || e.role;
    const gerant = role === 'gerant' || e.est_createur === true;
    const manager = role === 'manager';
    return { voir: gerant || manager, proposer: gerant || manager, approuver: gerant, declarer: gerant };
  }

  // Erreur du serveur : code lisible = début du message avant « : ». Code inconnu : la phrase du serveur ; rien du tout : le texte générique.
  function erreurTexte(err, L) {
    const msg = String((err && err.message) || '');
    const i = msg.indexOf(' : ');
    const code = (i > 0 ? msg.slice(0, i) : msg).trim();
    if (code && Object.prototype.hasOwnProperty.call(L.erreurs, code) && code !== 'inconnue') return { code: code, texte: L.erreurs[code] };
    const phrase = i > 0 ? msg.slice(i + 3).trim() : '';
    return { code: code && /^[a-z_]+$/.test(code) ? code : 'inconnue', texte: phrase || L.erreurs.inconnue };
  }

  async function lire(client, site, type) {
    try {
      const r = await client.rpc(RPC.lister, { p_site: site, p_statut: null, p_type: type || null });
      if (r.error) { const e = erreurTexte(r.error, global.NexusVocabCatalogueBureau); return { etat: 'erreur', code: e.code, texte: e.texte }; }
      const d = r.data;
      if (!d || !Array.isArray(d.anomalies)) return { etat: 'erreur', code: 'inconnue', texte: '' };
      return { etat: 'ok', modele: { total: Number(d.total) || 0, tronque: d.tronque === true, anomalies: d.anomalies.filter(function (a) { return a && TYPES.indexOf(a.type) >= 0 && STATUTS.indexOf(a.statut) >= 0; }) } };
    } catch (e) { return { etat: 'erreur', code: 'inconnue', texte: '' }; }
  }

  async function changerStatut(client, site, anomalie, statut) {
    try {
      const r = await client.rpc(RPC.statut, { p_site: site, p_anomalie: anomalie, p_statut: statut, p_note: null });
      if (r.error) { const e = erreurTexte(r.error, global.NexusVocabCatalogueBureau); return { etat: 'refus', code: e.code, texte: e.texte }; }
      if (!r.data || r.data.statut !== statut) return { etat: 'refus', code: 'inconnue', texte: global.NexusVocabCatalogueBureau.erreurs.inconnue };
      return { etat: 'ok', deja: r.data.deja === true, statut: r.data.statut };
    } catch (e) { return { etat: 'refus', code: 'inconnue', texte: global.NexusVocabCatalogueBureau.erreurs.inconnue }; }
  }

  // Recherche d'un article par désignation (lecture) : un candidat porte son code (ean) ou n'en porte pas.
  async function chercherArticles(client, site, requete) {
    const L = global.NexusVocabCatalogueBureau;
    try {
      const r = await client.rpc(RPC.identifier, { p_site: site, p_requete: String(requete || '').trim() });
      if (r.error) { const e = erreurTexte(r.error, L); const t = L.rattachement.erreurs[e.code] || e.texte; return { etat: 'erreur', code: e.code, texte: t }; }
      if (!r.data || !Array.isArray(r.data.articles)) return { etat: 'erreur', code: 'inconnue', texte: L.rattachement.erreurRecherche };
      return { etat: 'ok', articles: r.data.articles };
    } catch (e) { return { etat: 'erreur', code: 'inconnue', texte: L.rattachement.erreurRecherche }; }
  }

  // Rattachement : le geste existant de Dates courtes, SEUL appel d'écriture hors CC-1. Sur geste humain seulement ; le serveur décide du droit.
  async function rattacher(client, codeLu, eanArticle) {
    const L = global.NexusVocabCatalogueBureau;
    try {
      const r = await client.rpc(RPC.rattacher, { p_type: 'ean', p_ancienne: String(codeLu), p_nouvelle: String(eanArticle) });
      if (r.error) { const e = erreurTexte(r.error, L); return { etat: 'refus', code: e.code, texte: L.rattachement.erreurs[e.code] || e.texte }; }
      if (!r.data || r.data.statut !== 'cree') return { etat: 'refus', code: 'inconnue', texte: L.erreurs.inconnue };
      return { etat: 'ok' };
    } catch (e) { return { etat: 'refus', code: 'inconnue', texte: L.erreurs.inconnue }; }
  }

  // Le geste suivant dans l'ordre du serveur, s'il existe et si le rôle le permet.
  // Le changement précis que « Approuver » validerait : une catégorie proposée par le serveur, ou un rapprochement proposé dans le motif (« Rapprochement proposé : <article> »).
  // Sinon aucune décision exacte : le gérant n'approuve pas une modification indéfinie.
  function decisionPrecise(a, L) {
    const cat = String(a.categorie_proposee || '').trim();
    if (cat) return { genre: 'categorie', categorie: cat };
    const pre = L.decision.prefixeRapprochement, motif = String(a.motif || '');
    if (a.type === 'D' && motif.indexOf(pre) === 0 && motif.slice(pre.length).trim()) return { genre: 'rapprochement', article: motif.slice(pre.length).trim() };
    return null;
  }
  function gestesPossibles(a, d) {
    const g = [];
    const L = global.NexusVocabCatalogueBureau;
    const precis = !!decisionPrecise(a, L);
    if (a.statut === 'detecte') { if (d.proposer) g.push({ statut: 'proposition_a_examiner', cle: 'proposer' }); if (d.approuver && precis) g.push({ statut: 'correction_approuvee', cle: 'approuver' }); }
    else if (a.statut === 'proposition_a_examiner') { if (d.approuver && precis) g.push({ statut: 'correction_approuvee', cle: 'approuver' }); }
    else if (a.statut === 'correction_approuvee') { if (d.declarer) g.push({ statut: 'correction_declaree_appliquee', cle: 'declarer' }); }
    return g;
  }

  // Affichage seul : tri, recherche et filtres de la liste déjà lue (le type est filtré par le serveur).
  function norm(s) { return String(s || '').toLowerCase(); }
  function categories(anomalies) {
    const vu = {}; anomalies.forEach(function (a) { if (a.categorie_import) vu[a.categorie_import] = 1; });
    return Object.keys(vu).sort(function (x, y) { return x.localeCompare(y, 'fr'); });
  }
  // Ordre du travail : ce qui n'est pas encore traité d'abord ; ce qui est déclaré appliqué est l'historique (hors de la liste de travail, atteint par le filtre de statut).
  const RANG = { detecte: 0, proposition_a_examiner: 1, correction_approuvee: 2, correction_declaree_appliquee: 3 };
  const HISTORIQUE = 'correction_declaree_appliquee';
  function filtrer(anomalies, f) {
    const q = norm(f.recherche).trim();
    let r = anomalies.filter(function (a) {
      if (f.onglet === 'corrections') {
        // Corrections Decenium : « À faire » (approuvées, à appliquer dans Decenium) ou « Historique » (déclarées appliquées). Jamais mélangées.
        if (a.statut !== (f.vue === 'historique' ? HISTORIQUE : 'correction_approuvee')) return false;
      } else if (f.statut === 'tous') {
        // tout, historique compris
      } else if (f.statut) {
        if (a.statut !== f.statut) return false;
      } else if (a.statut === HISTORIQUE) return false;
      if (f.categorie && a.categorie_import !== f.categorie) return false;
      if (q && norm(a.designation).indexOf(q) < 0 && norm(a.code_lu).indexOf(q) < 0) return false;
      return true;
    });
    if (f.tri === 'nom') r = r.slice().sort(function (x, y) { return String(x.designation || '').localeCompare(String(y.designation || ''), 'fr'); });
    else r = r.map(function (a, i) { return { a: a, i: i }; }).sort(function (x, y) { return (RANG[x.a.statut] - RANG[y.a.statut]) || (x.i - y.i); }).map(function (x) { return x.a; });
    return r;
  }
  // Le nombre de signalements dans chacun des quatre statuts réels, rien d'autre : les statuts sont disjoints, aucun total n'est déduit.
  function compter(anomalies) {
    const c = { detecte: 0, proposition_a_examiner: 0, correction_approuvee: 0, correction_declaree_appliquee: 0 };
    anomalies.forEach(function (a) { if (Object.prototype.hasOwnProperty.call(c, a.statut)) c[a.statut]++; });
    return c;
  }
  // Le code à montrer pour un signalement : le code lu ; à défaut le code porté par la clé de l'article (gtin14: ou code:) ; à défaut seulement, une phrase qui ne dit pas
  // « non lu » quand le motif parle d'un code (types B, D, E : un code est en cause par définition).
  function codeDe(a, L) {
    if (a.code_lu) return { libelle: L.detail.code, valeur: a.code_lu };
    const k = String(a.cle_article || ''), g = /^gtin14:(\d{14})$/.exec(k), c = /^code:(.+)$/.exec(k);
    if (g) return { libelle: L.detail.codeArticle, valeur: g[1].charAt(0) === '0' ? g[1].slice(1) : g[1] };
    if (c) return { libelle: L.detail.codeArticle, valeur: c[1] };
    return { libelle: L.detail.code, valeur: a.type === 'C' ? L.ligne.sansCode : L.ligne.codeNonConserve };
  }

  function dateCourte(iso) {
    if (!iso) return '';
    try { return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(' ', ', '); } catch (e) { return ''; }
  }

  // Candidats d'une recherche : le bouton existe seulement si l'article a un code. Aucun appel ici : le geste est un clic.
  function candidatsHtml(L, articles) {
    if (!articles.length) return '<p class="cb-portee">' + esc(L.rattachement.aucun) + '</p>';
    return '<ul class="cb-candidats">' + articles.map(function (p) {
      return '<li class="cb-candidat"><span class="cb-nom">' + esc(p.libelle) + '</span><span class="cb-portee">' + esc(p.categorie_import || '') + (p.par_rattachement ? ' · ' + esc(L.rattachement.rattache) : '') + '</span>'
        + (p.ean ? '<button type="button" class="cb-meme" data-ean="' + esc(p.ean) + '">' + esc(L.rattachement.memeProduit) + '</button>' : '<span class="cb-portee">' + esc(L.rattachement.sansCode) + '</span>') + '</li>';
    }).join('') + '</ul>';
  }
  function rattachementHtml(a, L) {
    if (a.type !== 'D' || !a.code_lu || a.statut === 'correction_declaree_appliquee') return '';
    return '<div class="cb-ratt" data-code="' + esc(a.code_lu) + '"><p class="cb-portee">' + esc(L.rattachement.titre) + '</p>'
      + '<label class="cb-label">' + esc(L.rattachement.champ) + '<input type="search" class="cb-ratt-q" value="' + esc(a.designation || '') + '" autocomplete="off"></label>'
      + '<button type="button" class="cb-chercher">' + esc(L.rattachement.chercher) + '</button><div class="cb-candidats-zone"></div>'
      + '<p class="cb-note">' + esc(L.rattachement.note) + '</p></div>';
  }

  // Avant « Approuver » : la décision exacte. Sans décision précise, la mention le dit (le gérant ne voit jamais « Approuver » sur une modification indéfinie).
  function decisionHtml(a, L, d) {
    if (a.statut !== 'detecte' && a.statut !== 'proposition_a_examiner') return '';
    const x = decisionPrecise(a, L);
    if (!x) return '<p class="cb-note cb-apreciser">' + esc(L.decision.aPreciser) + '</p>';
    if (!d.approuver) return '';
    const champ = function (lib, val) { return '<div class="cb-champ"><dt>' + esc(lib) + '</dt><dd>' + esc(val) + '</dd></div>'; };
    return '<div class="cb-decision"><p class="cb-portee">' + esc(L.decision.titre) + '</p><dl>'
      + (x.genre === 'categorie'
        ? champ(L.decision.article, a.designation || L.ligne.sansDesignation) + champ(L.decision.categorieImport, a.categorie_import || L.detail.aucune) + champ(L.decision.categorieProposee, x.categorie)
        : champ(codeDe(a, L).libelle, codeDe(a, L).valeur) + champ(L.decision.articlePropose, x.article))
      + '</dl></div>';
  }

  function ligneHtml(a, L, d, i) {
    const nom = a.designation || L.ligne.sansDesignation;
    const gestes = gestesPossibles(a, d);
    const champ = function (lib, val) { return '<div class="cb-champ"><dt>' + esc(lib) + '</dt><dd>' + esc(val) + '</dd></div>'; };
    return '<li class="cb-ligne" data-anomalie="' + esc(a.id) + '" data-type="' + esc(a.type) + '" data-statut="' + esc(a.statut) + '">'
      + '<div class="cb-tete"><span class="cb-nom">' + esc(nom) + '</span>'
      + '<button type="button" class="cb-voir" aria-expanded="false" aria-controls="cb-detail-' + i + '">' + esc(L.ligne.voir) + '</button></div>'
      + '<p class="cb-valeurs"><span class="cb-badge cb-type">' + esc(L.types[a.type]) + '</span><span class="cb-badge cb-statut" data-statut="' + esc(a.statut) + '">' + esc(L.statuts[a.statut]) + '</span>'
      + '<span class="cb-vu">' + esc(L.ligne.observations(Number(a.observations) || 0)) + '</span></p>'
      + '<div class="cb-detail" id="cb-detail-' + i + '" role="region" aria-label="' + esc(nom) + '" hidden><dl>'
      + champ(L.detail.designation, a.designation || L.ligne.sansDesignation)
      + champ(codeDe(a, L).libelle, codeDe(a, L).valeur)
      + champ(L.detail.categorieImport, a.categorie_import || L.detail.aucune)
      + champ(L.detail.categorieSuggeree, a.categorie_proposee || L.detail.aucuneSuggestion)
      + champ(L.detail.motif, a.motif || L.detail.aucune)
      + champ(L.detail.statut, L.statuts[a.statut])
      + champ(L.detail.signaleLe, dateCourte(a.cree_le))
      + (a.statut_le ? champ(L.detail.statutLe, dateCourte(a.statut_le)) : '')
      + '</dl>'
      + decisionHtml(a, L, d)
      + (gestes.length ? '<div class="cb-gestes">' + gestes.map(function (g) { return '<button type="button" class="cb-geste" data-statut="' + g.statut + '">' + esc(L.gestes[g.cle]) + '</button>'; }).join('')
        + (gestes.some(function (g) { return g.cle === 'declarer'; }) ? '<p class="cb-note">' + esc(L.gestes.noteDeclarer) + '</p>' : '') + '</div>' : '')
      + rattachementHtml(a, L)
      + '<p class="cb-retour" role="status" aria-live="polite"></p></div></li>';
  }

  // Le corps : synthèse, filtres, liste (10 premières lignes, puis « afficher la suite »).
  function pageHtml(modele, L, d, ui) {
    const tout = modele.anomalies, vue = filtrer(tout, ui);
    const corrections = ui.onglet === 'corrections';
    const opt = function (v, lib, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(lib) + '</option>'; };
    let h = '<div class="cb-onglets" role="group" aria-label="' + esc(L.onglets.groupe) + '">'
      + ['anomalies', 'corrections'].map(function (o) { return '<button type="button" class="cb-onglet" data-onglet="' + o + '" aria-pressed="' + (ui.onglet === o ? 'true' : 'false') + '">' + esc(L.onglets[o]) + '</button>'; }).join('') + '</div>';
    h += '<section class="card cb-carte" aria-label="' + esc(L.titre) + '">';
    // Premier écran : une phrase de situation (les statuts réels, disjoints), la recherche, le statut et « Filtrer », puis la liste.
    if (modele.total > 0) h += '<p class="cb-synthese">' + esc(L.synthese(modele.total, compter(tout))) + '</p>';
    if (modele.tronque) h += '<p class="cb-portee" data-etat-page="tronque">' + esc(L.tronque(tout.length)) + '</p>';
    if (corrections) {
      h += '<div class="cb-vues" role="group" aria-label="' + esc(L.corrections.groupe) + '">'
        + ['afaire', 'historique'].map(function (v) { return '<button type="button" class="cb-vue" data-vue="' + v + '" aria-pressed="' + ((ui.vue || 'afaire') === v ? 'true' : 'false') + '">' + esc(L.corrections[v]) + '</button>'; }).join('') + '</div>'
        + '<p class="cb-portee cb-portee-corrections">' + esc(L.corrections.sens[ui.vue === 'historique' ? 'historique' : 'afaire']) + ' ' + esc(ui.type ? L.corrections.porteeType : L.corrections.porteeStation) + '</p>';
    }
    const actifs = (ui.type ? 1 : 0) + (ui.categorie ? 1 : 0) + (ui.tri === 'nom' ? 1 : 0);
    h += '<div class="cb-barre"><label class="cb-label cb-recherche-zone"><span class="cb-sr">' + esc(L.filtres.recherche) + '</span><input type="search" class="cb-recherche" value="' + esc(ui.recherche) + '" placeholder="' + esc(L.filtres.recherche) + '" autocomplete="off"></label>'
      + '<button type="button" class="cb-filtrer" aria-expanded="' + (ui.filtres ? 'true' : 'false') + '" aria-controls="cb-filtres-zone">' + esc(actifs ? L.filtres.boutonActifs(actifs) : L.filtres.bouton) + '</button></div>';
    // Le statut est un filtre de travail : visible sur téléphone, hors de la zone repliée « Filtrer ».
    if (!corrections) {
      h += '<label class="cb-label cb-statut-zone"><span class="cb-sr">' + esc(L.filtres.statut) + '</span><select class="cb-statut-sel">'
        + opt('', L.filtres.aTraiter, ui.statut || '') + STATUTS.map(function (s) { return opt(s, s === HISTORIQUE ? L.filtres.historique : L.statuts[s], ui.statut || ''); }).join('') + opt('tous', L.filtres.tousStatuts, ui.statut || '') + '</select></label>';
    }
    h += '<div class="cb-filtres' + (ui.filtres ? ' cb-ouvert' : '') + '" id="cb-filtres-zone" role="group" aria-label="' + esc(L.filtres.groupe) + '">'
      + '<label class="cb-label">' + esc(L.filtres.type) + '<select class="cb-type-sel">' + opt('', L.filtres.tous, ui.type || '') + TYPES.map(function (t) { return opt(t, L.types[t], ui.type || ''); }).join('') + '</select></label>'
      + '<label class="cb-label">' + esc(L.filtres.categorie) + '<select class="cb-cat-sel">' + opt('', L.filtres.toutes, ui.categorie || '') + categories(tout).map(function (c) { return opt(c, c, ui.categorie || ''); }).join('') + '</select></label>'
      + '<label class="cb-label">' + esc(L.filtres.tri) + '<select class="cb-tri-sel">' + opt('recent', L.filtres.triRecent, ui.tri || 'recent') + opt('nom', L.filtres.triNom, ui.tri || 'recent') + '</select></label></div>';
    if (!vue.length) {
      h += '<p class="cb-etat" data-etat-page="vide" role="status">' + esc(!tout.length ? L.vide : (corrections && !ui.categorie && !ui.recherche ? L.videCorrections[ui.vue === 'historique' ? 'historique' : 'afaire'] : L.videFiltre)) + '</p>';
    } else {
      const n = Math.min(vue.length, ui.visibles || PAGE);
      h += '<ul class="cb-liste">' + vue.slice(0, n).map(function (a, i) { return ligneHtml(a, L, d, i); }).join('') + '</ul>';
      if (vue.length > n) h += '<button type="button" class="cb-suite">' + esc(L.afficherSuite(vue.length - n)) + '</button>';
    }
    // Les règles : une ligne discrète, après la liste.
    h += '<p class="cb-portee cb-regle">' + esc(L.regle) + '</p>';
    return h + '</section>';
  }

  function erreurHtml(L, texte) {
    return '<div class="cb-erreur" data-etat-page="erreur" role="status"><p>' + esc(texte || L.erreur) + '</p><button type="button" class="cb-btn" id="cbReessayer">' + esc(L.reessayer) + '</button></div>';
  }

  global.NexusCatalogueBureau = { PAGE: PAGE, TYPES: TYPES, STATUTS: STATUTS, droits: droits, erreurTexte: erreurTexte, lire: lire, changerStatut: changerStatut, RPC: RPC, chercherArticles: chercherArticles, rattacher: rattacher, candidatsHtml: candidatsHtml, compter: compter, codeDe: codeDe, RANG: RANG, rattachementHtml: rattachementHtml, gestesPossibles: gestesPossibles, filtrer: filtrer, categories: categories, pageHtml: pageHtml, erreurHtml: erreurHtml, dateCourte: dateCourte };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.NexusCatalogueBureau;
})(typeof window !== 'undefined' ? window : globalThis);
