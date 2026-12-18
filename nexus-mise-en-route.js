// MULTISITE-C1 : écran « Mise en route » d'une station (fiche 7828091553, arbitrages 7828638476).
// Présentation seulement. La fonction mise_en_route_etat(p_site) (SECURITY INVOKER, stable) porte TOUT le calcul : états, classes,
// rang d'affichage, décomptes par thème, « n étapes sur N », bloquants restants, `prete`. Ce module lit, groupe, écrit en HTML.
// Il ne compte rien, ne trie rien, ne décide d'aucun droit (référentiel 12.4) et n'écrit jamais en base : un seul appel rpc, en lecture.
// Seule écriture : la mémoire de la dernière visite, dans le navigateur (localStorage, try/catch), jamais en base.
// Vocabulaire : « Mise en route » et « étapes » à l'écran ; « élément » reste réservé à la fonction et aux épreuves.
(function (racine, fabrique) {
  const api = fabrique();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.NexusMiseEnRoute = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FONCTION = 'mise_en_route_etat';
  const THEMES = ['Identité', 'Équipe', 'Carburants', 'Boutique et stock', 'FDJ', 'Imports', 'Automatismes'];
  const ETATS = ['fait', 'partiel', 'a_faire', 'inconnu'];
  const CLASSES = ['bloquant', 'dégradé', 'optionnel'];
  const CLE_ACCES = 'acces_site';
  const CLE_VU = 'nexus_mise_en_route_vu_v1:';
  const PAGE = 'NEXUS-Mise-En-Route-v1.html';
  const GESTE = 'Geste réservé au créateur';
  const A_VERIFIER = 'À vérifier par le créateur';
  const DIT_VERIFIER = /à vérifier par le créateur/i;

  const MESSAGES = {
    erreur: 'Lecture impossible : réessayez. Aucune étape n’est affichée.',
    vide: 'Aucune étape à contrôler pour ce site.',
    reserve: 'Cet écran est réservé au gérant.',
    accesCreateur: 'Accord du site requis : la mise en route de ce site n’est pas lisible tant que l’accès du créateur n’est pas accordé.',
    accesGerant: 'Lecture impossible : la mise en route de ce site n’est pas lisible avec votre compte.',
    bloqueOuverture: 'Bloque l’ouverture',
    nouveau: 'Fait depuis votre dernière visite',
  };

  // Libellé et action de chaque étape. Une seule action par étape, vers un écran qui existe dans le dépôt ; sans écran : « Geste réservé au créateur », sans bouton.
  // createurSeulement : le lien n'est montré qu'au créateur. info : étape informative, aucune action.
  const ETAPES = {
    site_fiche: { libelle: 'Fiche du site', lien: { href: 'NEXUS-Admin-Sites-v1.html', texte: 'Ouvrir Admin Sites', createurSeulement: true } },
    site_fuseau: { libelle: 'Fuseau horaire', lien: { href: 'NEXUS-Admin-Sites-v1.html', texte: 'Ouvrir Admin Sites', createurSeulement: true } },
    acces_createur: { libelle: 'Accord d’accès du créateur', info: true },
    station_ligne: { libelle: 'Réglages de la station', lien: { href: 'NEXUS-Parametres-Station-v1.html#secEquipe', texte: 'Ouvrir Paramètres Station' } },
    station_horaires: { libelle: 'Horaires des quarts', lien: { href: 'NEXUS-Parametres-Station-v1.html#secEquipe', texte: 'Ouvrir Paramètres Station' } },
    equipe_comptes: { libelle: 'Comptes des employés' },
    equipe_encadrement: { libelle: 'Un manager ou un gérant' },
    equipe_auth: { libelle: 'Connexion des comptes' },
    objectifs_valider: { libelle: 'Droit de valider les objectifs' },
    supervision_referentiel: { libelle: 'Référentiel de supervision' },
    carburant_cuves: { libelle: 'Cuves', lien: { href: 'NEXUS-Parametres-Station-v1.html#cardCuvesCarburants', texte: 'Ouvrir Paramètres Station' } },
    carburant_commande: { libelle: 'Commande de carburant' },
    inventaire_zones: { libelle: 'Zones d’inventaire' },
    inventaire_categories: { libelle: 'Catégories d’inventaire' },
    missions_catalogue: { libelle: 'Catalogue de missions' },
    reappro_config: { libelle: 'Réapprovisionnement' },
    fdj_reglages: { libelle: 'Réglages FDJ' },
    fdj_coach: { libelle: 'Règles du coach FDJ' },
    import_premier: { libelle: 'Premier import', lien: { href: 'NEXUS-Import-v1.html', texte: 'Ouvrir Import' } },
    import_worker_ocr: { libelle: 'Lecteur de documents' },
    import_sheets: { libelle: 'Classeur des recettes', lien: { href: 'NEXUS-Parametres-Station-v1.html#cardGoogleSheets', texte: 'Ouvrir Paramètres Station' } },
    calendrier_site: { libelle: 'Fériés et vacances' },
  };

  // Une étape que l'écran ne connaît pas encore s'affiche sous un titre neutre : jamais la clé technique (tiret bas) à l'écran.
  const INCONNUE = { libelle: 'Autre étape' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const entier = v => typeof v === 'number' && isFinite(v) && Math.floor(v) === v;

  // ── Lecture : un seul appel, en lecture. Jamais un « à faire » inventé : toute réponse illisible est une erreur. ──
  function ligneValide(l) {
    return !!l && typeof l.cle === 'string' && typeof l.theme === 'string' && CLASSES.indexOf(l.classe) !== -1
      && ETATS.indexOf(l.etat) !== -1 && typeof l.detail === 'string' && entier(l.rang)
      && entier(l.theme_n_fait) && entier(l.theme_n_total) && entier(l.n_fait) && entier(l.n_total)
      && entier(l.n_bloquants_restants) && entier(l.n_inconnus_bloquants) && typeof l.prete === 'boolean';
  }

  // Groupe les lignes DANS L'ORDRE REÇU (rang de la fonction) : aucun tri, aucun décompte. La synthèse est lue sur la première ligne.
  function modele(lignes) {
    if (!Array.isArray(lignes) || !lignes.length || !lignes.every(ligneValide)) return null;
    const acces = lignes.find(l => l.cle === CLE_ACCES);
    if (!acces) return null;
    const tete = lignes[0];
    const synthese = { nFait: tete.n_fait, nTotal: tete.n_total, bloquantsRestants: tete.n_bloquants_restants, inconnusBloquants: tete.n_inconnus_bloquants, prete: tete.prete };
    const etapes = lignes.filter(l => l.cle !== CLE_ACCES);
    const themes = [];
    const parNom = {};
    etapes.filter(l => l.classe !== 'optionnel').forEach(l => {
      if (!parNom[l.theme]) { parNom[l.theme] = { nom: l.theme, nFait: l.theme_n_fait, nTotal: l.theme_n_total, lignes: [] }; themes.push(parNom[l.theme]); }
      parNom[l.theme].lignes.push(l);
    });
    const connus = themes.filter(t => THEMES.indexOf(t.nom) !== -1);
    const autres = themes.filter(t => THEMES.indexOf(t.nom) === -1);
    const ordonnes = THEMES.map(n => connus.find(t => t.nom === n)).filter(Boolean).concat(autres);
    return { acces, accesLisible: acces.etat === 'fait', synthese, recues: etapes, themes: ordonnes, facultatif: etapes.filter(l => l.classe === 'optionnel') };
  }

  async function lire(client, site) {
    try {
      const r = await client.rpc(FONCTION, { p_site: site });
      if (!r || r.error || !Array.isArray(r.data)) return { etat: 'erreur' };
      if (!r.data.length) return { etat: 'vide' };
      const m = modele(r.data);
      return m ? { etat: 'ok', modele: m } : { etat: 'erreur' };
    } catch (e) { return { etat: 'erreur' }; }
  }

  // Lecture de la synthèse fournie par la fonction : « prête » vient d'elle ; « presque » et « non prête » se lisent sur ses colonnes, sans calcul.
  function statut(s) {
    if (s.prete) return 'prete';
    if (s.bloquantsRestants > 0) return 'non_prete';
    if (s.inconnusBloquants > 0) return 'presque';
    return 'non_prete';
  }
  function phraseStatut(s) {
    const st = statut(s);
    if (st === 'prete') return { titre: 'Station prête', ligne: 'Tous les éléments bloquants sont en place.' };
    if (st === 'presque') return { titre: 'Presque prête', ligne: s.inconnusBloquants + ' ' + (s.inconnusBloquants > 1 ? 'étapes à vérifier' : 'étape à vérifier') + ' par le créateur.' };
    return { titre: s.bloquantsRestants > 0 ? 'Bloquant : ' + s.bloquantsRestants : 'Mise en route en cours', ligne: '' };
  }
  const phraseEtapes = s => s.nFait + ' ' + (s.nFait > 1 ? 'étapes' : 'étape') + ' sur ' + s.nTotal;

  // ── Badges : nexus-badge-etat.js, sans emoji, sens écrit. `inconnu` reste en neutre (arbitrage 4). ──
  function badge(B, l) {
    const lib = x => ({ libelle: x });
    if (!B) return '<span class="mer-badge-texte">' + esc({ fait: 'Fait', a_faire: l.classe === 'bloquant' ? 'Bloquant' : 'À faire', partiel: 'Partiel', inconnu: 'Inconnu' }[l.etat]) + '</span>';
    if (l.etat === 'fait') return B.gravite('conforme', lib('Fait'));
    if (l.etat === 'partiel') return B.gravite('a-verifier', lib('Partiel'));
    if (l.etat === 'a_faire') return l.classe === 'bloquant' ? B.gravite('critique', lib('Bloquant')) : B.traitement('en-attente', lib('À faire'));
    return B.neutre('Inconnu');
  }

  function actionHtml(l, ctx) {
    const e = ETAPES[l.cle] || INCONNUE;
    if (l.etat === 'fait' || e.info) return '';
    if (e.lien && (!e.lien.createurSeulement || ctx.estCreateur)) return '<a class="mer-action" href="' + esc(e.lien.href) + '">' + esc(e.lien.texte) + '</a>';
    return '<span class="mer-geste">' + GESTE + '</span>';
  }

  function ligneHtml(l, ctx) {
    const e = ETAPES[l.cle] || INCONNUE;
    const nouveau = ctx.nouveaux.indexOf(l.cle) !== -1;
    const premier = nouveau && ctx.nouveaux[0] === l.cle;
    const mentions = [];
    if (l.etat === 'partiel' && l.classe === 'bloquant') mentions.push('<span class="mer-mention">' + MESSAGES.bloqueOuverture + '</span>');
    // Pas de redite : si le détail dit déjà « à vérifier par le créateur », la consigne n'est pas répétée.
    if (l.etat === 'inconnu' && !DIT_VERIFIER.test(l.detail)) mentions.push('<span class="mer-consigne">' + A_VERIFIER + '</span>');
    if (nouveau) mentions.push('<span class="mer-nouveau">' + MESSAGES.nouveau + '</span>');
    return '<li class="mer-ligne' + (premier ? ' mer-surligne' : '') + '" data-cle="' + esc(l.cle) + '" data-etat="' + l.etat + '" data-classe="' + esc(l.classe) + '">'
      + '<div class="mer-ligne-tete"><span class="mer-libelle">' + esc(e.libelle) + (ctx.etiquetteTheme ? ' <span class="mer-theme-nom">' + esc(l.theme) + '</span>' : '') + '</span><span class="mer-badge-zone">' + badge(ctx.badges, l) + '</span></div>'
      + '<p class="mer-detail">' + esc(l.detail) + '</p>'
      + (mentions.length ? '<p class="mer-mentions">' + mentions.join(' ') + '</p>' : '')
      + actionHtml(l, ctx) + '</li>';
  }

  // Un thème est une section .psec de la maison (un seul niveau de chevron). Il s'ouvre s'il contient un bloquant non fait.
  // Rien n'est animé sur une étape Bloquant ni Inconnu : un thème qui en porte une n'a pas la cascade (classe m-in absente).
  const sensible = l => l.etat === 'inconnu' || (l.classe === 'bloquant' && l.etat !== 'fait');
  function psecHtml(nom, compte, i, ouvert, corps, extra, anime) {
    return '<section id="' + idTheme(i) + '" class="psec mer-theme' + (anime ? ' m-in' : '') + (ouvert ? ' open' : '') + (extra ? ' ' + extra : '') + '" style="--i:' + i + '" data-theme-nom="' + esc(nom) + '">'
      + '<button type="button" class="psec-head" aria-expanded="' + (ouvert ? 'true' : 'false') + '"><span class="psec-headtext"><span class="psec-title">' + esc(nom) + '</span></span>'
      + '<span class="mer-theme-compte">' + esc(compte) + '</span><span class="psec-chevron">\u25BE</span></button>'
      + '<div class="psec-body"><ul class="mer-liste">' + corps + '</ul></div></section>';
  }
  function themeHtml(t, i, ctx) {
    const ouvert = t.lignes.some(l => l.classe === 'bloquant' && l.etat !== 'fait');
    return psecHtml(t.nom, t.nFait + ' sur ' + t.nTotal, i, ouvert, t.lignes.map(l => ligneHtml(l, ctx)).join(''), '', !t.lignes.some(sensible));
  }

  function facultatifHtml(m, i, ctx) {
    if (!m.facultatif.length) return '';
    return psecHtml('Facultatif', 'hors compte', i, false, m.facultatif.map(l => ligneHtml(l, Object.assign({}, ctx, { etiquetteTheme: true }))).join(''), 'mer-facultatif', !m.facultatif.some(sensible));
  }

  // « À faire en premier » : les premières lignes REÇUES (ordre de rang de la fonction) qui sont bloquantes et pas faites. Aucun tri, aucun décompte :
  // slice(0, 3) borne l'affichage, il ne compte rien. « Presque prête » : les bloquants inconnus à vérifier ; sinon les bloquants à faire ou partiels.
  const MAX_PREMIERES = 3;
  function premieres(m) {
    const st = statut(m.synthese);
    if (st === 'prete') return [];
    const voulu = l => l.classe === 'bloquant' && (st === 'presque' ? l.etat === 'inconnu' : (l.etat === 'a_faire' || l.etat === 'partiel'));
    return m.recues.filter(voulu).slice(0, MAX_PREMIERES);
  }
  function premiersHtml(m, ctx) {
    const l = premieres(m);
    if (!l.length) return '';
    const titre = statut(m.synthese) === 'presque' ? 'À vérifier en premier' : 'À faire en premier';
    return '<div class="mer-premiers" data-bloc="premiers"><p class="mer-premiers-titre">' + titre + '</p><ul class="mer-liste mer-liste-premiers">'
      + l.map(x => { const e = ETAPES[x.cle] || INCONNUE;
        return '<li class="mer-premier" data-cle="' + esc(x.cle) + '"><div class="mer-ligne-tete"><span class="mer-libelle">' + esc(e.libelle) + '</span><span class="mer-badge-zone">' + badge(ctx.badges, x) + '</span></div>' + actionHtml(x, ctx) + '</li>'; }).join('')
      + '</ul></div>';
  }

  // Sommaire des thèmes (écran large) : « n sur N » lu dans theme_n_fait et theme_n_total, liens d'ancre vers chaque thème.
  const idTheme = i => 'mer-th-' + i;
  function sommaireHtml(m) {
    return '<nav class="card mer-sommaire" aria-label="Thèmes de la mise en route"><div class="section-label">Thèmes</div><ul class="mer-sommaire-liste">'
      + m.themes.map((t, i) => '<li><a class="mer-sommaire-lien" href="#' + idTheme(i + 1) + '"><span>' + esc(t.nom) + '</span><span class="mer-theme-compte">' + t.nFait + ' sur ' + t.nTotal + '</span></a></li>').join('')
      + '</ul></nav>';
  }

  // Synthèse : le chiffre officiel est écrit dès le premier rendu (data-count, NEXUS Reveal) ; la barre est une longueur CSS (--n sur --N), jamais un calcul de la page.
  function syntheseHtml(s, m, ctx) {
    const p = phraseStatut(s), st = statut(s);
    return '<section class="card mer-synthese" id="merSynthese" data-statut="' + st + '" data-ind aria-label="Synthèse de la mise en route">'
      + '<div class="section-label">Mise en route</div>'
      + '<p class="mer-grand"><span data-count="' + s.nFait + '" data-dec="0">' + s.nFait + '</span> ' + (s.nFait > 1 ? 'étapes' : 'étape') + ' sur ' + s.nTotal + '</p>'
      + '<div class="mer-barre" role="img" aria-label="' + esc(phraseEtapes(s)) + '"><span class="mer-barre-plein" data-bar="x" style="--n:' + s.nFait + ';--N:' + s.nTotal + '"></span></div>'
      + '<p class="mer-statut" data-statut-texte="' + st + '">' + esc(p.titre) + '</p>'
      + (p.ligne ? '<p class="mer-statut-ligne">' + esc(p.ligne) + '</p>' : '') + (m ? premiersHtml(m, ctx) : '') + '</section>';
  }

  function pageHtml(m, ctx) {
    if (!m.accesLisible) {
      return '<section class="card mer-etat" data-etat-page="acces" role="status"><p>' + esc(ctx.estCreateur ? MESSAGES.accesCreateur : MESSAGES.accesGerant) + '</p><p class="mer-detail">' + esc(m.acces.detail) + '</p></section>';
    }
    return '<div class="mer-page"><div class="mer-gauche">' + syntheseHtml(m.synthese, m, ctx) + cloture(m, ctx) + sommaireHtml(m) + '</div><div class="mer-parcours">' + m.themes.map((t, i) => themeHtml(t, i + 1, ctx)).join('') + facultatifHtml(m, 8, ctx) + '</div></div>';
  }

  // Cartes des écrans d'entrée (Paramètres Station) : même lecture, aucune ligne détaillée.
  function carteHtml(m) {
    if (!m.accesLisible) return '';
    const s = m.synthese, p = phraseStatut(s);
    return '<div class="section-label">Mise en route</div>'
      + '<p class="mer-carte-grand" data-statut="' + statut(s) + '">' + esc(phraseEtapes(s)) + '</p>'
      + '<p class="mer-carte-ligne">' + esc(p.titre) + (p.ligne ? ' · ' + esc(p.ligne) : '') + '</p>'
      + '<a class="btn btn-secondary" href="' + PAGE + '">Ouvrir la mise en route</a>';
  }
  function carteErreurHtml() {
    return '<div class="section-label">Mise en route</div><p class="mer-carte-ligne">Lecture impossible pour le moment.</p><a class="btn btn-secondary" href="' + PAGE + '">Ouvrir la mise en route</a>';
  }
  function ligneDiscreteHtml() { return 'Station prête · <a href="' + PAGE + '">Voir la mise en route</a>'; }


  // ── Clôture de la mise en route (décision du gérant du 18/12, Guardian 7846635630) ─────────────────────────────────────────────
  // La page ne sert qu'à OUVRIR une station. L'état « close » est PERSISTANT : sites.mise_en_route_close_le (timestamptz, null = en cours).
  // Il n'est jamais déduit de `prete` : une étape peut se dégrader après l'ouverture sans rouvrir la page.
  // Lecture : un seul select sous RLS, sans calcul. Règle la plus sûre quand la colonne n'existe pas encore (Production avant la migration), qu'elle est illisible
  // ou que la ligne du site n'est pas visible : ERREUR de lecture. Jamais « close » inventé, jamais un parcours montré à tort.
  const COLONNE_CLOS = 'mise_en_route_close_le';
  const dateValide = v => typeof v === 'string' && v.length >= 10 && !isNaN(Date.parse(v));
  async function lireClos(client, site) {
    try {
      const r = await client.from('sites').select(COLONNE_CLOS + ', fuseau_horaire').eq('site_id', site);
      if (!r || r.error || !Array.isArray(r.data) || r.data.length !== 1) return { etat: 'erreur' };
      const ligne = r.data[0];
      if (!ligne || typeof ligne !== 'object' || !(COLONNE_CLOS in ligne)) return { etat: 'erreur' };
      const v = ligne[COLONNE_CLOS];
      if (v === null) return { etat: 'ouverte' };
      if (!dateValide(v)) return { etat: 'erreur' };
      return { etat: 'close', le: v, fuseau: typeof ligne.fuseau_horaire === 'string' ? ligne.fuseau_horaire : null };
    } catch (e) { return { etat: 'erreur' }; }
  }
  // Date de clôture : jour du site (son fuseau). Sans fuseau lisible, la date est donnée en UTC et le dit, plutôt que de supposer un fuseau.
  function dateCloture(iso, fuseau) {
    const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const d = new Date(iso);
    const parties = tz => { const f = new Intl.DateTimeFormat('fr-FR', { timeZone: tz, day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d); const g = t => +f.find(p => p.type === t).value; return [g('day'), g('month'), g('year')]; };
    let tz = 'UTC', suffixe = ' (UTC)';
    if (fuseau) { try { parties(fuseau); tz = fuseau; suffixe = ''; } catch (e) { /* fuseau illisible : UTC, dit */ } }
    const [j, m, a] = parties(tz);
    return (j === 1 ? '1er' : String(j)) + ' ' + mois[m - 1] + ' ' + a + suffixe;
  }
  // Écriture : un update simple, filtré par site, qui doit rendre exactement une ligne. Aucune fonction DEFINER, aucun rpc.
  async function clore(client, site, maintenant) {
    try {
      const r = await client.from('sites').update({ [COLONNE_CLOS]: maintenant }).eq('site_id', site).is(COLONNE_CLOS, null).select(COLONNE_CLOS);
      if (!r || r.error || !Array.isArray(r.data) || r.data.length !== 1) return { etat: 'refuse' };
      return { etat: 'ok' };
    } catch (e) { return { etat: 'refuse' }; }
  }
  const CLOTURE = {
    titre: 'Clore la mise en route', bouton: 'Clore la mise en route',
    pourquoiPresque: 'Disponible quand le créateur a vérifié les étapes inconnues.', pourquoiBloque: 'Disponible quand toutes les étapes bloquantes sont faites.',
    question: 'Clore la mise en route de cette station ? Cet écran ne sera plus accessible : les réglages restent modifiables dans Paramètres Station.',
    confirmer: 'Confirmer la clôture', annuler: 'Annuler',
    refus: 'Clôture impossible : l\u2019écriture a été refusée ou aucune station n\u2019a été modifiée. Rien n\u2019est clos.',
  };
  // Seul le créateur voit le bloc ; le gérant lit seulement l'état. Actif seulement quand la fonction dit `prete` (aucun recalcul ici).
  function cloture(m, ctx) {
    if (!ctx.estCreateur) return '';
    const st = statut(m.synthese), actif = st === 'prete';
    const pourquoi = actif ? '' : (st === 'presque' ? CLOTURE.pourquoiPresque : CLOTURE.pourquoiBloque);
    return '<section class="card mer-cloture" id="merCloture" aria-label="' + CLOTURE.titre + '"><div class="section-label">Clôture</div>'
      + '<button type="button" class="mer-btn" id="merClore"' + (actif ? '' : ' disabled aria-disabled="true"') + '>' + CLOTURE.bouton + '</button>'
      + (pourquoi ? '<p class="mer-detail" id="merCloturePourquoi">' + pourquoi + '</p>' : '')
      + '<div class="mer-confirme" id="merConfirme" hidden><p class="mer-detail">' + CLOTURE.question + '</p>'
      + '<button type="button" class="mer-btn" id="merConfirmer">' + CLOTURE.confirmer + '</button> <button type="button" class="mer-btn mer-btn-sec" id="merAnnuler">' + CLOTURE.annuler + '</button></div>'
      + '<p class="mer-detail mer-cloture-msg" id="merClotureMsg" role="status"></p></section>';
  }
  // Vue d'une station close : aucune étape, un renvoi vers Paramètres Station.
  function closeHtml(clos) {
    return '<section class="card mer-etat" data-etat-page="close" role="status"><div class="section-label">Mise en route</div><p>Mise en route close le ' + esc(dateCloture(clos.le, clos.fuseau)) + '.</p>'
      + '<p class="mer-detail">Les réglages de la station se modifient dans Paramètres Station.</p><a class="mer-action" href="NEXUS-Parametres-Station-v1.html">Ouvrir Paramètres Station</a></section>';
  }
  const ligneOuverteHtml = clos => 'Station ouverte le ' + esc(dateCloture(clos.le, clos.fuseau));
  const ligneCloseAdminHtml = clos => 'Mise en route close le ' + esc(dateCloture(clos.le, clos.fuseau)) + '.';

  // ── Mémoire de la dernière visite : navigateur seulement, jamais en base. Toute exception équivaut à « première visite ». ──
  function lireVu(stockage, site) {
    try {
      const brut = stockage ? stockage.getItem(CLE_VU + site) : null;
      const o = brut ? JSON.parse(brut) : null;
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch (e) { return null; }
  }
  function ecrireVu(stockage, site, lignes) {
    try {
      if (!stockage) return false;
      const o = {};
      lignes.forEach(l => { o[l.cle] = l.etat; });
      stockage.setItem(CLE_VU + site, JSON.stringify(o));
      return true;
    } catch (e) { return false; }
  }
  // Étapes passées à « fait » depuis la visite précédente, dans l'ordre du parcours. Première visite ou clé nouvelle : rien.
  function nouveauxFaits(vu, m) {
    if (!vu) return [];
    return lignesDuModele(m).filter(l => l.etat === 'fait' && typeof vu[l.cle] === 'string' && vu[l.cle] !== 'fait').map(l => l.cle);
  }
  function lignesDuModele(m) { return [].concat.apply([], m.themes.map(t => t.lignes)).concat(m.facultatif); }

  return { INCONNUE, FONCTION, THEMES, ETATS, CLASSES, ETAPES, MESSAGES, CLE_ACCES, CLE_VU, PAGE, GESTE, A_VERIFIER,
    lire, modele, statut, phraseStatut, phraseEtapes, badge, actionHtml, ligneHtml, themeHtml, facultatifHtml, syntheseHtml, pageHtml, carteHtml, carteErreurHtml, ligneDiscreteHtml,
    COLONNE_CLOS, CLOTURE, lireClos, dateCloture, clore, cloture, closeHtml, ligneOuverteHtml, ligneCloseAdminHtml, premieres, premiersHtml, sommaireHtml, lireVu, ecrireVu, nouveauxFaits, lignesDuModele, esc };
});
