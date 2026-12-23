// ------------------------------------------------------------
// NEXUS — registre unique des icônes de modules v2 (07/11/2026, kit « nexus-icones-modules-v1.1 »)
// ------------------------------------------------------------
// Source de vérité des 43 icônes de modules (lot 1 : Verify, Inventaire, Contrôle inventaire, FDJ, Missions,
// Planning, Paye, Carburants ; lot 2, kit « nexus-icones-modules-lot2-v1.1 » : Carburants Performance, Capital,
// Brief, Réception carburant, Assignations, FDJ Performance, Comptes Clients, Résultats, Journal, Progression,
// Paramètres, Produits ; lot 3, kit « nexus-icones-modules-lot3-v1.1 » : Accueil, Cockpit, Rapport, Scanner,
// Radar, Tempo, Campagnes, Scanner stock, Évaluations, Boîte de réception, Imports, Rappels ; lot 4, kit « nexus-icones-modules-lot4-v1.1 » : Administration, Aide, Apprentissage,
// Centre d'intelligence, Coach FDJ, Évolution, Pointage, Prise de poste, Rayon, Traçabilité ; familles Catégories (11, kit « nexus-icones-categories-v1.1 ») et Rôles (5, kit « nexus-icones-roles-v1.0 »), 08/11/2026). Chaque surface (barre d'accueil, menu bureau, raccourcis, Documentation,
// tuiles employé) passe par ici ; aucune ne connaît les chemins du kit.
//
// Pour chaque identifiant : version détaillée (WebP @1x/@2x/@3x, via srcset), version simplifiée
// (SVG « -24 », jusqu'à 24 px) et libellé accessible.
//
// RETOUR ARRIÈRE SANS REVERT : ICONES_V2 = false. Chaque surface garde alors exactement son icône
// actuelle (png, emoji, filtre) : img() rend l'ancien balisage fourni par la surface, et appliquer()
// ne touche à rien. Ce fichier ne fait aucun calcul, aucun accès Supabase.
//
// Inclure dans une page : <script src="nexus-icones.js?v=20260904-0104"></script> (avant nexus-desktop.js).
// ------------------------------------------------------------

(function (global) {
  const ICONES_V2 = true;
  const BASE = 'assets/icones/v2/';
  const SEUIL_SIMPLIFIE = 24; // px : jusqu'à cette taille, version simplifiée

  const MODULES = {
    'mod-verify':              { libelle: 'Verify' },
    'mod-inventaire':          { libelle: 'Inventaire' },
    'mod-controle-inventaire': { libelle: 'Contrôle inventaire' },
    'mod-fdj':                 { libelle: 'FDJ' },
    'mod-missions':            { libelle: 'Missions' },
    'mod-planning':            { libelle: 'Planning' },
    'mod-paye':                { libelle: 'Paye' },
    'mod-carburants':          { libelle: 'Carburants' },
    'mod-carburants-performance': { libelle: 'Carburants Performance' },
    'mod-capital':             { libelle: 'Capital NEXUS' },
    'mod-objectifs-station':   { libelle: 'Objectifs de la station' },
    'mod-brief':               { libelle: 'Brief NEXUS' },
    'mod-reception-carburant': { libelle: 'Réception carburant' },
    'mod-assignations':        { libelle: 'Assignations' },
    'mod-fdj-operations':      { libelle: 'FDJ Opérations' },
    'mod-fdj-performance':     { libelle: 'FDJ Performance' },
    'mod-comptes-clients':     { libelle: 'Comptes Clients' },
    'mod-resultats':           { libelle: 'Résultats' },
    'mod-journal':             { libelle: 'Journal' },
    'mod-progression':         { libelle: 'Progression' },
    'mod-parametres':          { libelle: 'Paramètres' },
    'mod-produits':            { libelle: 'Produits' },
    'mod-dates-courtes':       { libelle: 'Dates courtes' },
    'mod-accueil':             { libelle: 'Pulse' },
    'mod-cockpit':             { libelle: 'Cockpit' },
    'mod-rapport':             { libelle: 'Rapport NEXUS' },
    'mod-scanner':             { libelle: 'Scanner NEXUS' },
    'mod-radar':               { libelle: 'Radar du Manager' },
    'mod-tempo':               { libelle: 'Tempo' },
    'mod-campagnes':           { libelle: 'Campagnes' },
    'mod-scanner-stock':       { libelle: 'Scanner Stock' },
    'mod-evaluations':         { libelle: 'Évaluations' },
    'mod-boite-reception':     { libelle: 'Boîte de réception' },
    'mod-imports':             { libelle: 'Imports' },
    'mod-rappels':             { libelle: 'Rappels' },
    'mod-admin':               { libelle: 'Administration' },
    'mod-aide':                { libelle: 'Aide' },
    'mod-apprentissage':       { libelle: 'Apprentissage' },
    'mod-centre-intelligence': { libelle: "Centre d'intelligence" },
    'mod-coach-fdj':           { libelle: 'Coach FDJ' },
    'mod-evolution':           { libelle: 'Évolution' },
    'mod-pointage':            { libelle: 'Pointage' },
    'mod-prise-de-poste':      { libelle: 'Prise de poste' },
    'mod-rayon':               { libelle: 'Rayon' },
    'mod-tracabilite':         { libelle: 'Traçabilité' },
    'act-calculatrice':        { libelle: 'Calculatrice' },
    'ps-personnalisation':     { libelle: 'Personnalisation' },
    'ps-integrations':         { libelle: 'Intégrations' },
    'ps-professional':         { libelle: 'Forfait Professional' },
    'act-fermeture':           { libelle: 'Retirer' },
    'mod-optima':              { libelle: 'Optima' },
    // Fournies par le gérant le 22/12/2026 (kit v2, mêmes formats) : Contrôle catalogue (article, code-barres, coche) et Pages consultées (écran, œil).
    'mod-controle-catalogue':  { libelle: 'Contrôle catalogue' },
    'mod-pages-consultees':    { libelle: 'Pages consultées' },
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function chemins(id) {
    if (!MODULES[id]) return null;
    const d = BASE + id + '/' + id;
    return {
      detail1x: d + '@1x.webp',
      detail2x: d + '@2x.webp',
      detail3x: d + '@3x.webp',
      simplifie: d + '-24.svg',
      srcset: d + '@1x.webp 1x, ' + d + '@2x.webp 2x, ' + d + '@3x.webp 3x',
    };
  }

  // Attributs <img> d'un module pour une taille d'affichage (px). decoratif : un libellé visible suit
  // l'icône → alt="" et aria-hidden="true". Sinon alt = libellé accessible.
  function attributs(id, taille, opts) {
    const c = chemins(id);
    if (!c) return null;
    const o = opts || {};
    const t = Number(taille) > 0 ? Number(taille) : SEUIL_SIMPLIFIE;
    const a = t <= SEUIL_SIMPLIFIE
      ? { src: c.simplifie }
      : { src: c.detail1x, srcset: c.srcset };
    a.width = t; a.height = t;
    a.alt = o.decoratif ? '' : MODULES[id].libelle;
    if (o.decoratif) a['aria-hidden'] = 'true';
    return a;
  }

  // Balisage <img>. ICONES_V2 = false (ou id inconnu) : l'ancien balisage fourni par la surface, tel quel.
  function img(id, taille, opts) {
    const o = opts || {};
    const a = ICONES_V2 ? attributs(id, taille, o) : null;
    if (!a) return o.ancien || '';
    return '<img ' + Object.keys(a).map(k => k + '="' + esc(a[k]) + '"').join(' ') + '>';
  }

  // Pour le balisage statique : <img data-nexus-icone="mod-x" data-nexus-taille="24" …ancien src…> ou
  // n'importe quel conteneur. Le HTML statique porte déjà le NOUVEAU fichier (aucun ancien PNG n'est téléchargé) ;
  // l'ancien rendu est gardé en data-nexus-ancien-src / -alt / -style / -emoji. ICONES_V2 = false : appliquer() restaure l'ancien.
  function appliquer(racine) {
    const doc = racine || (typeof document !== 'undefined' ? document : null);
    if (!doc || !doc.querySelectorAll) return 0;
    let n = 0;
    doc.querySelectorAll('[data-nexus-icone]').forEach(el => {
      const id = el.getAttribute('data-nexus-icone');
      const estImg = String(el.tagName).toUpperCase() === 'IMG';
      if (!ICONES_V2) { // retour arrière : on restaure l'ancien rendu gardé dans data-nexus-ancien-*
        if (estImg) {
          if (el.hasAttribute('data-nexus-ancien-src')) el.setAttribute('src', el.getAttribute('data-nexus-ancien-src'));
          ['srcset', 'width', 'height', 'aria-hidden'].forEach(k => el.removeAttribute(k));
          if (el.hasAttribute('data-nexus-ancien-alt')) el.setAttribute('alt', el.getAttribute('data-nexus-ancien-alt'));
          if (el.hasAttribute('data-nexus-ancien-style')) el.setAttribute('style', el.getAttribute('data-nexus-ancien-style'));
        } else if (el.hasAttribute('data-nexus-ancien-emoji')) {
          el.textContent = el.getAttribute('data-nexus-ancien-emoji');
        } else return;
        n++; return;
      }
      const taille = el.getAttribute('data-nexus-taille');
      const deco = el.getAttribute('data-nexus-decoratif') === '1';
      const a = attributs(id, taille, { decoratif: deco });
      if (!a) return;
      if (estImg) { Object.keys(a).forEach(k => el.setAttribute(k, a[k])); }
      else { el.innerHTML = img(id, taille, { decoratif: deco }); }
      el.removeAttribute('style'); n++;
    });
    return n;
  }

  // ---- Familles « catégories » (11) et « rôles » (5), 08/11/2026 -------------------------------------
  // Même registre, deux familles de plus, chacune avec son interrupteur. Une variante Jour (tuile vitrée
  // glacier) existe pour chaque icône ; elle est choisie d'après html[data-theme] et suit le changement
  // de thème (observateur plus bas). Jusqu'à 24 px : SVG simplifié (-24 / -24-jour), au-delà : WebP @1x/@2x/@3x.
  const ICONES_CATEGORIES_V2 = true;
  const ICONES_ROLES_V2 = true;

  const CATEGORIES = {
    'cat-gaz':             { libelle: 'Gaz' },
    'cat-glacons':         { libelle: 'Glaçons' },
    'cat-huiles':          { libelle: 'Huiles' },
    'cat-boissons':        { libelle: 'Boissons' },
    'cat-lave-glace':      { libelle: 'Lave-glace et liquide de refroidissement' },
    'cat-viennoiserie':    { libelle: 'Viennoiserie' },
    'cat-pains':           { libelle: 'Pains et sandwichs' },
    'cat-journaux':        { libelle: 'Journaux' },
    'cat-cbd':             { libelle: 'CBD' },
    'cat-cigarettes':      { libelle: 'Cigarettes' },
    'cat-petits-articles': { libelle: 'Petits articles caisse' },
    // Dix-huit familles ajoutées avec #345 : sans entrée ici, imgCategorie rendait '' et la vignette restait vide.
    // Une épreuve (test_icones_registre_familles_20261121.js) exige que chaque identifiant de NexusRayonsFamilles.PRETES figure ici.
    'cat-confiserie':      { libelle: 'Confiserie' },
    'cat-biscuits':        { libelle: 'Biscuits et gâteaux' },
    'cat-chips':           { libelle: 'Chips et snacks' },
    'cat-jus':             { libelle: 'Jus et sodas' },
    'cat-eaux':            { libelle: 'Eaux' },
    'cat-bieres':          { libelle: 'Bières et cidres' },
    'cat-alcools':         { libelle: 'Alcools' },
    'cat-tabac':           { libelle: 'Tabac' },
    'cat-feuilles':        { libelle: 'Feuilles et filtres' },
    'cat-vape':            { libelle: 'Vape' },
    'cat-cartes':          { libelle: 'Cartes et recharges' },
    'cat-glaces':          { libelle: 'Glaces' },
    'cat-epicerie':        { libelle: 'Épicerie' },
    'cat-hygiene':         { libelle: 'Hygiène et beauté' },
    'cat-entretien':       { libelle: 'Entretien' },
    'cat-auto':            { libelle: 'Auto et moto' },
    'cat-electricite':     { libelle: 'Électricité' },
    'cat-bricolage':       { libelle: 'Bricolage' },
  };

  const ROLES = {
    'role-caissiere': { libelle: 'Caissière' },
    'role-pompiste':  { libelle: 'Pompiste' },
    'role-renfort':   { libelle: 'Renfort' },
    'role-manager':   { libelle: 'Manager' },
    'role-gerant':    { libelle: 'Gérant' },
  };

  // Pictogrammes dédiés des trois espaces d'Optima (décision du gérant, #409 comm. 7779516029) : une entrée par
  // identifiant. Ils ne remplacent aucune icône partagée ; la page d'Optima les choisit dans sa propre table de cartes.
  const OPTIMA = {
    'optima-constater': { libelle: 'Constater' },
    'optima-decider':   { libelle: 'Décider' },
    'optima-anticiper': { libelle: 'Anticiper' },
  };

  const FAMILLES = {
    cat:  { registre: CATEGORIES, actif: () => ICONES_CATEGORIES_V2 },
    role: { registre: ROLES,      actif: () => ICONES_ROLES_V2 },
    optima: { registre: OPTIMA,   actif: () => true },
  };

  function normaliser(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  // Nom de catégorie (inventaire_categories.nom) → identifiant, sans accents ni casse. Ordre significatif :
  // « Lave-glace » passe avant « glaçons ». Nom inconnu → null (la surface garde son pictogramme).
  // La table est dans nexus-rayons-familles.js (données, chargée avant ce fichier). Une famille sans image : null.
  function idCategorie(nom) {
    const T = globalThis.NexusRayonsFamilles;
    if (!T || !normaliser(nom)) return null;
    return T.familleAffichable(nom);
  }

  // Code de rôle ou de poste (shifts.role, employees.role) → identifiant. « caissier » (masculin écrit par la
  // base) vaut « caissiere ». polyvalent, vacataire, etc. : null, la surface garde son rendu.
  const CODES_ROLE = { pompiste: 'role-pompiste', caissiere: 'role-caissiere', caissier: 'role-caissiere',
    renfort: 'role-renfort', manager: 'role-manager', gerant: 'role-gerant' };
  function idRole(code) {
    const c = normaliser(code);
    return Object.prototype.hasOwnProperty.call(CODES_ROLE, c) ? CODES_ROLE[c] : null;
  }

  function themeJour() {
    return typeof document !== 'undefined' && document.documentElement
      && document.documentElement.getAttribute('data-theme') === 'jour';
  }

  function cheminsFamille(id, jour) {
    const d = BASE + id + '/' + id + (jour ? '-jour' : '');
    return {
      detail1x: d + '@1x.webp', detail2x: d + '@2x.webp', detail3x: d + '@3x.webp',
      simplifie: BASE + id + '/' + id + '-24' + (jour ? '-jour' : '') + '.svg',
      srcset: d + '@1x.webp 1x, ' + d + '@2x.webp 2x, ' + d + '@3x.webp 3x',
    };
  }

  function attributsFamille(fam, id, taille, opts) {
    const reg = FAMILLES[fam].registre;
    if (!Object.prototype.hasOwnProperty.call(reg, id)) return null;
    const o = opts || {};
    const t = Number(taille) > 0 ? Number(taille) : SEUIL_SIMPLIFIE;
    const jour = typeof o.jour === 'boolean' ? o.jour : themeJour();
    const c = cheminsFamille(id, jour);
    const a = SEUIL_SIMPLIFIE >= t ? { src: c.simplifie } : { src: c.detail1x, srcset: c.srcset };
    a.width = t; a.height = t;
    a.alt = o.decoratif ? '' : reg[id].libelle;
    if (o.decoratif) a['aria-hidden'] = 'true';
    a['data-nexus-icone-fam'] = fam;
    a['data-nexus-icone-id'] = id;
    a['data-nexus-taille'] = String(t);
    return a;
  }

  function imgFamille(fam, id, taille, opts) {
    const o = opts || {};
    const a = FAMILLES[fam].actif() ? attributsFamille(fam, id, taille, o) : null;
    if (!a) return o.ancien || '';
    return '<img ' + Object.keys(a).map(k => k + '="' + esc(a[k]) + '"').join(' ') + '>';
  }

  const attributsCategorie = (id, taille, opts) => attributsFamille('cat', id, taille, opts);
  const attributsRole = (id, taille, opts) => attributsFamille('role', id, taille, opts);
  const imgCategorie = (id, taille, opts) => imgFamille('cat', id, taille, opts);
  const imgRole = (id, taille, opts) => imgFamille('role', id, taille, opts);
  const attributsOptima = (id, taille, opts) => attributsFamille('optima', id, taille, opts);
  const imgOptima = (id, taille, opts) => imgFamille('optima', id, taille, opts);

  // Changement de thème : nexus-theme.js ne diffuse aucun événement, il pose html[data-theme]. On observe cet
  // attribut et on réécrit src / srcset des icônes de catégorie et de rôle déjà dans la page.
  function rafraichirTheme(racine) {
    const doc = racine || (typeof document !== 'undefined' ? document : null);
    if (!doc || !doc.querySelectorAll) return 0;
    let n = 0;
    doc.querySelectorAll('img[data-nexus-icone-fam]').forEach(el => {
      const fam = el.getAttribute('data-nexus-icone-fam');
      if (!FAMILLES[fam]) return;
      const a = attributsFamille(fam, el.getAttribute('data-nexus-icone-id'), el.getAttribute('data-nexus-taille'),
        { decoratif: el.getAttribute('aria-hidden') === 'true' });
      if (!a) return;
      el.setAttribute('src', a.src);
      if (a.srcset) el.setAttribute('srcset', a.srcset); else el.removeAttribute('srcset');
      n++;
    });
    return n;
  }
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined' && document.documentElement) {
    new MutationObserver(() => rafraichirTheme()).observe(document.documentElement,
      { attributes: true, attributeFilter: ['data-theme'] });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => appliquer());
    else appliquer();
  }

  // ── Pictogrammes en SVG en ligne (trait, currentColor) ──────────────────────────────────────────
  // Tracés Lucide (https://lucide.dev), licence ISC, voir docs/licences_icones.md. viewBox 24, trait arrondi.
  // La couleur vient du texte parent (currentColor) : aucune couleur ici, tout passe par les jetons --t-* du CSS.
  const SVG_LIGNE = {
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'clipboard-check': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    'clipboard-list': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    'list-checks': '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    'lock-keyhole': '<rect width="18" height="11" x="3" y="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>'
  };
  // svg(nom, taille, classe) : pictogramme décoratif (aria-hidden). taille en px (18 à 28), classe CSS facultative.
  function svg(nom, taille, classe) {
    const d = SVG_LIGNE[nom];
    if (!d) return '';
    const t = Number(taille) > 0 ? Number(taille) : 20;
    const c = String(classe || '').replace(/[^a-zA-Z0-9_ -]/g, '');
    return '<svg class="nexus-icone-svg' + (c ? ' ' + c : '') + '" width="' + t + '" height="' + t + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>';
  }

  global.NexusIcones = { ICONES_V2, ICONES_CATEGORIES_V2, ICONES_ROLES_V2, MODULES, CATEGORIES, ROLES, OPTIMA, SEUIL_SIMPLIFIE,
    chemins, attributs, img, appliquer, idCategorie, idRole, attributsCategorie, attributsRole, imgCategorie, imgRole, attributsOptima, imgOptima, rafraichirTheme, svg, SVG_LIGNE };
})(typeof window !== 'undefined' ? window : globalThis);
