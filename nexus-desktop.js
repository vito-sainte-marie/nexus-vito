// NEXUS — nexus-desktop.js
// Vue bureau (02/08/2026, demande de Frédéric) : "par défaut, NEXUS reste en
// vue mobile — un bouton permet de passer en vue bureau si on travaille sur
// ordinateur." Le mobile reste donc TOUJOURS le comportement par défaut,
// sur tous les appareils, tant que ce choix n'a pas été fait explicitement.
//
// PILOTE (02/08/2026) : n'est inclus pour l'instant QUE sur NEXUS-Verify-v1
// (écran choisi avec Frédéric pour valider le style avant de généraliser à
// tout NEXUS). À inclure sur une nouvelle page : <script src="nexus-desktop.js?v=20260904-0104"></script>
// après nexus-auth.js, plus un peu de CSS spécifique à l'écran (voir le
// bloc "Vue bureau" dans le <style> de NEXUS-Verify-v1.html) pour que son
// contenu se réorganise en plusieurs colonnes — ce fichier pose la coquille
// commune (bascule + barre latérale), pas la mise en page de chaque écran.
//
// Choix technique : préférence stockée en localStorage (par appareil), pas
// en base — c'est un réglage d'affichage, pas une donnée métier. Se
// souvient du choix sur CET ordinateur, indépendamment du compte qui se
// connecte dessus.
// ------------------------------------------------------------

const NEXUS_DESKTOP_KEY = 'nexus_vue_bureau';

function nexusEstVueBureau() {
  try { return localStorage.getItem(NEXUS_DESKTOP_KEY) === 'on'; } catch (e) { return false; }
}

// REV-0 : la bascule vit dans le bloc « Affichage ». Quatre pages gelées gardent le bouton flottant, le pied de la barre latérale et le bouton de la feuille « Menu »
// tels qu'avant jusqu'à la fin du gel (aucune de ces pages n'est modifiée ; un test fige cette liste).
const NEXUS_PAGES_GELEES_VUE = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html'];
function nexusPageGeleeVue() {
  try { return NEXUS_PAGES_GELEES_VUE.indexOf(window.location.pathname.split('/').pop()) !== -1; } catch (e) { return false; }
}
// Pages sans nexus-theme.js : bloc « Affichage » réduit à son titre et à la ligne de bascule (jamais de bouton de thème sans module de thème).
function nexusBlocAffichageReduitHtml() {
  const vers = nexusEstVueBureau() ? 'mobile' : 'bureau';
  return '<div class="nexus-selecteur-theme nexus-affichage-reduit"><div class="mm-groupe" data-groupe="theme"><div class="mm-titre">Affichage</div>'
    + '<div class="mm-vue"><button type="button" class="mm-vue-btn" data-vue-bascule aria-label="Passer en vue ' + vers + '">Vue ' + vers + '</button></div></div></div>';
}
function nexusBrancherAffichage(conteneur) {
  if (!conteneur) return;
  if (window.NexusTheme && typeof window.NexusTheme.brancherMenu === 'function') { window.NexusTheme.brancherMenu(conteneur); return; }
  conteneur.querySelectorAll('[data-vue-bascule]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); nexusBasculerVueBureau(); }));
}

// Décision pure du bouton flottant (testée sans navigateur) : vrai quand une ligne du bloc « Affichage » le remplace sur cette page.
function nexusBoutonFlottantInutile(barrePosee, gestion, page) {
  const nom = page || (typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : '');
  if (NEXUS_PAGES_GELEES_VUE.indexOf(nom) !== -1) return false;
  return !!barrePosee || (!!gestion && nom === 'NEXUS-App-v1.html');
}
function nexusBasculerVueBureau() {
  try {
    const actuel = nexusEstVueBureau();
    localStorage.setItem(NEXUS_DESKTOP_KEY, actuel ? 'off' : 'on');
  } catch (e) {}
  window.location.reload();
}

// Navigation reprise du menu "☰ Menu" de NEXUS-App-v1.html (mêmes écrans,
// mêmes icônes, mêmes libellés — 02/08/2026). Les entrées réservées au
// créateur (Administration multi-site, Debug créateur) et les badges
// Professional/Preview de App-v1 ne sont volontairement pas repris ici pour
// ce pilote : la barre latérale montre la navigation, pas l'habillage
// commercial des forfaits — à revoir ensemble si on généralise.
// Descriptions au survol (24/08/2026, demande de Frédéric — "un
// micro-tooltip très court, une phrase maximum, répond instantanément à
// 'à quoi sert-il ?'") : `desc` sur chaque item ci-dessous, consommé par le
// tooltip générique installé par nexusInstallerTooltipsSidebar(). Objectif
// explicite : un nouveau manager doit comprendre la navigation sans
// formation lourde, particulièrement à l'approche du 2e site pilote. Les
// phrases fournies par Frédéric sont reprises littéralement ; celles qu'il
// n'a pas couvertes (Rapport NEXUS, Comptes Clients, Boîte de réception,
// Paramètres Comptes Clients, Comprendre NEXUS, Imports, Paramètres,
// Paramètres Inventaire, Paramètres FDJ, Rappels, FDJ, Accueil) suivent le
// même registre (une phrase, verbe d'action, jamais un titre).
// PULSE-03a : le menu vient du registre canonique (nexus-navigation.js). Registre absent : menu minimal, jamais un menu vide muet.
const NEXUS_SIDEBAR_REPLI = [{ nom: 'Piloter', items: [
  { label: 'Cockpit', href: 'NEXUS-Cockpit-v2.html', emoji: '🧭', desc: 'Le brief du matin, en un coup d\'œil.' },
  { label: 'Paramètres', href: 'NEXUS-Parametres-Station-v1.html', emoji: '⚙️', desc: 'Réglages de la station.' },
] }];
// Le registre est chargé à la demande (nexusChargerScript) quand la page ne le porte pas : les 57 pages qui chargent ce script n'ont pas à le déclarer.
function nexusGroupesMenu() { return (typeof window !== 'undefined' && window.NexusNavigation) ? window.NexusNavigation.groupesMenu(nexusEmployeMenu) : NEXUS_SIDEBAR_REPLI; }

// Échappement minimal pour les attributs data-* — les libellés/descriptions
// ci-dessus sont tous des constantes internes (jamais une saisie
// utilisateur), donc ce n'est pas une protection XSS à proprement parler,
// juste de quoi ne pas casser le HTML si une description contient un
// guillemet double un jour.
function nexusEchapperAttribut(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function nexusConstruireSidebarHTML(groupes) {
  const lesGroupes = Array.isArray(groupes) ? groupes : nexusGroupesMenu();
  const pageActuelle = window.location.pathname.split('/').pop();
  const lienIcone = (item) => {
    const ancien = item.icon
      ? `<img src="${item.icon}" alt="">`
      : `<span class="nexus-sidebar-emoji" style="font-size:15px;">${item.emoji || '•'}</span>`;
    // Icônes de modules v2 (07/11/2026) : via le registre nexus-icones.js ; ICONES_V2 = false → ancien rendu.
    return (item.module && window.NexusIcones)
      ? window.NexusIcones.img(item.module, 16, { decoratif: true, ancien })
      : ancien;
  };
  const groupesHTML = lesGroupes.map(g => `
    <div class="nexus-sidebar-group">${g.nom}</div>
    ${g.items.map(item => `
      <a class="nexus-sidebar-link${item.href === pageActuelle ? ' active' : ''}" href="${item.href}"${item.desc ? ` data-tooltip="${nexusEchapperAttribut(item.label)}" data-tooltip-desc="${nexusEchapperAttribut(item.desc)}"` : ''}>
        ${lienIcone(item)}
        <span class="nexus-sidebar-titre">${item.label}</span>
      </a>
    `).join('')}
  `).join('');

  return `
    <div class="nexus-sb-barre">
      <button type="button" class="nexus-sb-pli" aria-controls="nexus-sidebar-principal" aria-expanded="true" aria-label="Réduire le menu" title="Réduire le menu (Ctrl+\\)">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M8 3 3.5 8 8 13M13 3 8.5 8 13 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button type="button" class="nexus-sb-masque" aria-controls="nexus-sidebar-principal" aria-expanded="true" aria-label="Masquer le menu" title="Masquer le menu (Maj+Ctrl+\\)">
        <svg viewBox="0 0 18 16" width="16" height="14" aria-hidden="true" focusable="false"><rect x="1.25" y="1.75" width="15.5" height="12.5" rx="2.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6.25 1.75v12.5M12.25 5.5 10 8l2.25 2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
    <a class="nexus-sidebar-brand" href="NEXUS-App-v1.html" title="Retour à Pulse">
      <img src="assets/avatar/nexus-avatar-64.png" srcset="assets/avatar/nexus-avatar-64.png 64w, assets/avatar/nexus-avatar-96.png 96w, assets/avatar/nexus-avatar-128.png 128w" sizes="30px" width="30" height="30" alt="NEXUS">
      <span>NEXUS</span>
    </a>
    <div class="nexus-sidebar-scroll">
      <a class="nexus-sidebar-link${pageActuelle === 'NEXUS-App-v1.html' ? ' active' : ''}" href="NEXUS-App-v1.html" style="margin-bottom:8px;">
        ${window.NexusIcones ? window.NexusIcones.img('mod-accueil', 16, { decoratif: true, ancien: '<img src="assets/icons/icon-home.png" alt="">' }) : '<img src="assets/icons/icon-home.png" alt="">'}
        <span class="nexus-sidebar-titre">Pulse</span>
      </a>
      ${groupesHTML}
    </div>
    ${nexusPageGeleeVue() ? `<div class="nexus-sidebar-foot">
      <button type="button" class="nexus-sidebar-toggle" onclick="nexusBasculerVueBureau()">📱 Repasser en vue mobile</button>
    </div>` : ''}
  `;
}

// Feuille de style de la coquille bureau — injectée en JS pour rester
// centralisée dans ce seul fichier plutôt que copiée dans chaque écran
// NEXUS (même logique que nexus-auth.js : un seul endroit à corriger).
const NEXUS_DESKTOP_CSS = `
  body.nexus-desktop{justify-content:flex-start !important; align-items:stretch;}
  body.nexus-desktop .menu-btn{display:none !important;}
  body.nexus-desktop > .phone, body.nexus-desktop > .app{
    max-width:none !important; flex:1; min-width:0;
    border-left:none !important;
  }
  .nexus-sidebar{
    width:230px; flex-shrink:0; background:#0d131a; border-right:1px solid #242e38;
    display:flex; flex-direction:column; min-height:100vh; position:sticky; top:0; align-self:flex-start;
    font-family:'IBM Plex Sans',sans-serif;
  }
  .nexus-sidebar-brand{display:flex; align-items:center; gap:10px; padding:20px 18px 16px; text-decoration:none; cursor:pointer;}
  .nexus-sidebar-brand img{width:30px; height:30px; border-radius:8px; object-fit:cover;}
  .nexus-sidebar-brand span{font-family:'IBM Plex Mono',monospace; font-size:13px; font-weight:700; color:#EDF1F5; letter-spacing:0.03em;}
  .nexus-sidebar-scroll{flex:1; overflow-y:auto; padding:0 10px 16px;}
  /* Curseur de défilement dédié au menu — le menu défile déjà indépendamment
     du contenu principal (overflow-y:auto ci-dessus, sur
     .nexus-sidebar-scroll uniquement, jamais sur body). Premier essai
     (13/08/2026) : styler le curseur natif du navigateur (scrollbar-width/
     ::-webkit-scrollbar). Insuffisant en pratique — sur macOS et plusieurs
     navigateurs, le curseur natif reste invisible au repos (barres overlay
     auto-masquées par l'OS, indépendamment de la couleur CSS), donc Frédéric
     ne voyait toujours rien tant qu'il ne scrollait pas activement. Corrigé
     (13/08/2026, v2) : curseur natif masqué, remplacé par un vrai petit
     curseur custom (.nexus-sidebar-curseur-*), positionné/dimensionné en JS
     (nexusInstallerCurseurSidebar ci-dessous) pour rester calé exactement
     sur .nexus-sidebar-scroll, toujours visible dès que le menu dépasse la
     hauteur d'écran, déplaçable à la souris comme un vrai curseur. */
  .nexus-sidebar-scroll{ scrollbar-width:none; }
  .nexus-sidebar-scroll::-webkit-scrollbar{ display:none; }
  .nexus-sidebar-curseur-track{
    position:absolute; right:3px; width:4px; border-radius:3px;
    background:rgba(255,255,255,0.05); z-index:5;
  }
  .nexus-sidebar-curseur-thumb{
    width:100%; border-radius:3px; background:rgba(79,195,217,0.5);
    cursor:pointer; touch-action:none;
  }
  .nexus-sidebar-curseur-thumb:hover, .nexus-sidebar-curseur-thumb.glisse{ background:rgba(79,195,217,0.85); }
  /* PULSE-07 (D3, plan 12) : titres de catégories en Plex Sans 600, casse normale, sans interlettrage, texte secondaire de la barre (--text-mid : contraste d'au moins 4,5:1, éprouvé en Nuit et en Jour). */
  .nexus-sidebar-group{font-family:'IBM Plex Sans',sans-serif; font-size:12px; font-weight:600; letter-spacing:0; text-transform:none; color:#8A96A5; padding:14px 10px 6px;}
  /* Lisibilité au survol (07/11/2026, Guardian 6715088867) : la rangée a une HAUTEUR RÉSERVÉE (44 px, 48 px sur grand écran),
     donc agrandir l'icône (16 → 24 px) et le titre (→ 16 px, semi-gras) au survol ou au focus clavier ne déplace aucune autre rangée.
     L'icône v2 ≤ 24 px est déjà le -24.svg simplifié : le passage à 24 px ne l'agrandit pas à partir d'un 16 px flou. */
  .nexus-sidebar-link{display:flex; align-items:center; gap:10px; height:44px; box-sizing:border-box; padding:0 10px; border-radius:8px; color:#8A96A5; text-decoration:none; font-size:12.5px; line-height:1.2; margin-bottom:2px;
    transition:background-color 150ms ease, color 150ms ease, font-size 150ms ease;}
  .nexus-sidebar-link > .nexus-sidebar-titre{display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; min-width:0;}
  .nexus-sidebar-link:hover, .nexus-sidebar-link:focus-visible{background:#222D3A; color:#EDF1F5; font-size:16px; font-weight:600;}
  .nexus-sidebar-link:focus-visible{outline:2px solid #4FC3D9; outline-offset:-2px;}
  .nexus-sidebar-link.active{background:rgba(79,195,217,0.12); color:#4FC3D9; font-weight:600;}
  .nexus-sidebar-link img{width:16px; height:16px; flex-shrink:0; opacity:0.85; transition:width 150ms ease, height 150ms ease, opacity 150ms ease;}
  .nexus-sidebar-link .nexus-sidebar-emoji{display:inline-block; flex-shrink:0; width:16px; text-align:center; transition:font-size 150ms ease;}
  .nexus-sidebar-link:hover img, .nexus-sidebar-link:focus-visible img{width:24px; height:24px; opacity:1;}
  .nexus-sidebar-link:hover .nexus-sidebar-emoji, .nexus-sidebar-link:focus-visible .nexus-sidebar-emoji{font-size:22px !important; width:24px;}
  .nexus-sidebar-link.active img{opacity:1;}
  /* Grands écrans (iMac) : tailles de base plus larges même sans survol. */
  @media (min-width:1600px){
    .nexus-sidebar{width:270px;}
    .nexus-sidebar-link{height:48px; font-size:15px; line-height:1.3;}
    .nexus-sidebar-link img{width:20px; height:20px;}
    .nexus-sidebar-link .nexus-sidebar-emoji{font-size:18px !important; width:20px;}
    .nexus-sidebar-link:hover, .nexus-sidebar-link:focus-visible{font-size:16px;}
  }
  /* Mouvement réduit : pas d'animation, seulement le changement d'état. */
  @media (prefers-reduced-motion:reduce){
    .nexus-sidebar-link, .nexus-sidebar-link img, .nexus-sidebar-link .nexus-sidebar-emoji{transition:none;}
  }
  /* Effet de loupe façon Dock macOS (07/11/2026, Guardian 6715331183) : l'échelle de l'icône et du titre dépend de la DISTANCE
     du pointeur (en lignes), calculée en JS au mousemove (nexusEchelleLoupe). transform: scale() ne touche pas à la mise en page :
     la hauteur des lignes reste fixe. Actif seulement quand la classe .nexus-sidebar-loupe est posée (souris + mouvement autorisé) ;
     elle remplace alors l'agrandissement simple du survol par le transform. Le focus clavier garde l'agrandissement simple. */
  .nexus-sidebar-loupe .nexus-sidebar-link img, .nexus-sidebar-loupe .nexus-sidebar-link .nexus-sidebar-emoji{
    transform:scale(var(--nl-icone, 1)); transform-origin:left center; transition:transform 120ms ease-out, opacity 120ms ease-out;}
  .nexus-sidebar-loupe .nexus-sidebar-link > .nexus-sidebar-titre{
    transform:translateX(var(--nl-dec, 0px)) scale(var(--nl-titre, 1)); transform-origin:left center; transition:transform 120ms ease-out;}
  /* Plus prononcé (Guardian 6715419690) : marge à droite réservée pour que le titre agrandi (x1,25 + décalage) ne soit jamais coupé,
     et interligne élargi de 4 px sur TOUTES les lignes tant que le pointeur est dans le menu (classe .nexus-sidebar-loupe-actif). */
  .nexus-sidebar-loupe .nexus-sidebar-link{padding-right:46px; transition:background-color .15s ease, color .15s ease, font-size .15s ease, margin-bottom 120ms ease-out;}
  .nexus-sidebar-loupe-actif .nexus-sidebar-link{margin-bottom:6px;}
  .nexus-sidebar-loupe .nexus-sidebar-link:hover{font-size:12.5px;}
  .nexus-sidebar-loupe .nexus-sidebar-link:hover img{width:16px; height:16px;}
  .nexus-sidebar-loupe .nexus-sidebar-link:hover .nexus-sidebar-emoji{font-size:15px !important; width:16px;}
  @media (min-width:1600px){
    .nexus-sidebar-loupe .nexus-sidebar-link:hover{font-size:15.0px;}
    .nexus-sidebar-loupe .nexus-sidebar-link:hover img{height:20px; width:20px;}
    .nexus-sidebar-loupe .nexus-sidebar-link:hover .nexus-sidebar-emoji{font-size:18px !important; width:20px;}
  }
  @media (prefers-reduced-motion:reduce), (hover:none){
    .nexus-sidebar-loupe .nexus-sidebar-link img, .nexus-sidebar-loupe .nexus-sidebar-link .nexus-sidebar-emoji, .nexus-sidebar-loupe .nexus-sidebar-link > .nexus-sidebar-titre{transform:none; transition:none;}
  }
  .nexus-sidebar-foot{padding:14px 16px 18px; border-top:1px solid #242e38;}
  .nexus-sidebar-toggle{width:100%; padding:8px 10px; border-radius:8px; border:1px solid rgba(79,195,217,0.3); background:rgba(79,195,217,0.08); color:#4FC3D9; font-family:'IBM Plex Sans',sans-serif; font-size:12px; font-weight:600; text-align:center; cursor:pointer; -webkit-tap-highlight-color:transparent;}
  .nexus-sidebar-toggle:active{background:rgba(79,195,217,0.16);}
  .nexus-affichage-reduit{padding:14px 4px 18px; border-top:1px solid #242e38;}
  .nexus-affichage-reduit .mm-titre{font-size:11px; letter-spacing:.08em; text-transform:uppercase; opacity:.65; margin:0 0 4px; padding:0 12px;}
  .nexus-affichage-reduit .mm-vue{padding:0 12px 8px;}
  .nexus-affichage-reduit .mm-vue-btn{width:100%; min-height:44px; border-radius:8px; border:1px solid var(--hairline,#26303b); background:none; color:inherit; font:inherit; font-size:14px; text-align:left; padding:0 12px; cursor:pointer;}
  .nexus-affichage-reduit .mm-vue-btn:focus-visible{outline:2px solid var(--cyan,#4fc3d9); outline-offset:2px;}
  body.nexus-menu-rail .nexus-affichage-reduit{display:none;}

  /* Menu repliable (07/11/2026, Guardian 6715363735) : « le rideau de verre et le filament ». Trois états posés en classe sur <body> :
     (rien) = ouvert ; .nexus-menu-rail = rail d'icônes de 68 px ; .nexus-menu-cache = menu masqué, seul reste le filament lumineux.
     Seuls transform / opacity / filtre sont animés (plus la largeur du menu, pour que le contenu suive). Les sélecteurs passent par l'identifiant
     #nexus-sidebar-principal pour l'emporter sur la loupe sans toucher à ses règles. */
  .nexus-sb-barre{display:flex; justify-content:flex-end; padding:8px 10px 0;}
  .nexus-sb-pli{width:28px; height:24px; display:flex; align-items:center; justify-content:center; border:0; border-radius:6px; background:transparent; color:#7C8A99; cursor:pointer; transition:color 150ms ease, background-color 150ms ease, rotate 260ms ease; -webkit-tap-highlight-color:transparent;}
  .nexus-sb-pli:hover, .nexus-sb-pli:focus-visible{color:#4FC3D9; background:rgba(79,195,217,0.1);}
  .nexus-sb-pli:focus-visible{outline:2px solid #4FC3D9; outline-offset:1px;}
  body.nexus-menu-rail .nexus-sb-pli{rotate:180deg;}
  /* Bouton « Masquer le menu » (Guardian 6715691902) : visible seulement en rail, sous le bouton qui rouvre. */
  .nexus-sb-masque{display:none; width:28px; height:24px; align-items:center; justify-content:center; border:0; border-radius:6px; background:transparent; color:#7C8A99; cursor:pointer; transition:color .15s ease, background-color .15s ease; -webkit-tap-highlight-color:transparent;}
  .nexus-sb-masque:hover, .nexus-sb-masque:focus-visible{color:#4FC3D9; background:rgba(79,195,217,0.1);}
  .nexus-sb-masque:focus-visible{outline:2px solid #4FC3D9; outline-offset:1px;}
  body.nexus-menu-rail .nexus-sb-masque{display:flex;}
  #nexus-sidebar-principal{transition:width 420ms cubic-bezier(.2,.9,.25,1.15);}
  #nexus-sidebar-principal::after{content:""; position:absolute; inset:0; pointer-events:none; opacity:0; background:rgba(13,19,26,0.15); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px);}
  #nexus-sidebar-principal.nexus-sb-bouge{will-change:width; overflow:hidden;}
  #nexus-sidebar-principal.nexus-sb-bouge::after{animation:nexus-sb-rideau 420ms ease both;}
  @keyframes nexus-sb-rideau{0%{opacity:0;} 40%{opacity:1;} 100%{opacity:0;}}
  #nexus-sidebar-principal .nexus-sidebar-link > .nexus-sidebar-titre{
    max-width:200px; transition:transform 120ms ease-out, opacity 220ms ease, max-width 260ms ease, translate 260ms cubic-bezier(.2,.9,.25,1.15);
    transition-delay:0ms, calc(120ms + min(var(--nl-i, 0), 24) * 12ms), 0ms, calc(120ms + min(var(--nl-i, 0), 24) * 12ms);}
  #nexus-sidebar-principal .nexus-sidebar-link img, #nexus-sidebar-principal .nexus-sidebar-link .nexus-sidebar-emoji{
    transition:transform 120ms ease-out, opacity 220ms ease, scale 260ms ease, width 150ms ease, height 150ms ease;}
  body.nexus-menu-rail #nexus-sidebar-principal, body.nexus-menu-rail #nexus-sidebar-principal.nexus-sidebar{width:68px; overflow:hidden;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-scroll{padding:0 6px 16px;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link{justify-content:center; gap:0; padding:0;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link > .nexus-sidebar-titre{max-width:0; opacity:0; translate:-6px 0; transition-delay:0ms;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link img, body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link .nexus-sidebar-emoji{transform-origin:center center;}
  /* Pastille d'alerte en rail : en surimpression sur le coin haut droit de l'icône (le titre est masqué par sa classe, pas par sa position). */
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link{position:relative;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link .nexus-sidebar-dot{position:absolute; left:calc(50% + 6px); top:4px; margin:0; box-sizing:content-box; width:8px; height:8px; border:2px solid #0D131A;}
[data-theme="jour"] body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link .nexus-sidebar-dot{border-color:#F4F7F9;}
  body.nexus-sidebar-loupe.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link .nexus-sidebar-dot{translate:calc((min(var(--nl-icone, 1), 1.9) - 1) * 10px) calc((min(var(--nl-icone, 1), 1.9) - 1) * -10px);}
  /* Icônes du rail à 28 px (Guardian 6715519682) : le -24.svg est vectoriel, la loupe se centre sur cette base. */
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link img{width:28px; height:28px;}
  body.nexus-sidebar-loupe.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link img{transform:scale(min(var(--nl-icone, 1), 1.9));}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-link .nexus-sidebar-emoji{font-size:24px !important; width:28px;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-brand{justify-content:center; padding:6px 0 14px;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-brand span{display:none;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sb-barre{flex-direction:column; align-items:center; gap:4px; padding:8px 0 0;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-group{font-size:0; height:1px; padding:0; margin:10px 14px; background:#242e38;}
  body.nexus-menu-rail #nexus-sidebar-principal .nexus-sidebar-foot{display:none;}
  body.nexus-menu-cache #nexus-sidebar-principal, body.nexus-menu-cache #nexus-sidebar-principal.nexus-sidebar{width:0; border-right-width:0; overflow:hidden; visibility:hidden; transition:width 420ms cubic-bezier(.2,.9,.25,1.15), visibility 0s linear 440ms;}
  /* Menu masqué : la barre de boutons du panneau inerte disparaît tout à fait (Guardian 6715997121). */
  body.nexus-menu-cache #nexus-sidebar-principal .nexus-sb-barre{visibility:hidden; transition:visibility 0s linear 440ms;}
  body.nexus-menu-cache #nexus-sidebar-principal .nexus-sidebar-link{opacity:0; scale:.85; transition:opacity 180ms ease, scale 180ms ease; transition-delay:calc(min(var(--nl-i, 0), 24) * 12ms);}
  .nexus-sb-pastille{position:fixed; z-index:95; pointer-events:none; opacity:0; translate:-6px 0; padding:7px 13px; border-radius:10px; border:1px solid rgba(79,195,217,0.4); background:rgba(20,27,34,0.62); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px); color:#EDF1F5; font-family:'IBM Plex Sans',sans-serif; font-size:13px; font-weight:600; white-space:nowrap; box-shadow:0 6px 20px rgba(0,0,0,0.35); transition:opacity 140ms ease, translate 180ms ease;}
  .nexus-sb-pastille.show{opacity:1; translate:0 0;}
  .nexus-sb-filament{display:none; position:fixed; z-index:90; left:0; top:0; bottom:0; width:28px; padding:0; border:0; background:transparent; cursor:pointer; align-items:center; -webkit-tap-highlight-color:transparent; }
  body.nexus-menu-cache .nexus-sb-filament{display:flex;}
  /* Panneau de verre du filament (Guardian 6715519682) : 24 px de large sur toute la hauteur, flouté, liseré cyan, chevron centré ;
     il sort de la gauche en 180 ms (transform + opacity seulement). */
  .nexus-sb-filament::before{content:""; position:absolute; left:0; top:0; bottom:0; width:24px; background:rgba(20,27,34,0.55); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px); border-right:1px solid rgba(79,195,217,0.7); transform:translateX(-100%); opacity:0; transition:transform 180ms ease, opacity 180ms ease;}
  .nexus-sb-fil{position:absolute; left:0; top:0; bottom:0; width:3px; background:linear-gradient(180deg, #4FC3D9, rgba(79,195,217,0)); opacity:.35; animation:nexus-sb-souffle 4s ease-in-out infinite; overflow:hidden; transition:filter 180ms ease;}
  .nexus-sb-fil::after{content:""; position:absolute; left:0; right:0; top:-30%; height:30%; background:linear-gradient(180deg, transparent, #EAFBFF, transparent); opacity:0;}
  .nexus-sb-filament.nexus-sb-eclat .nexus-sb-fil::after{animation:nexus-sb-eclat 900ms ease-out 1 both;}
  @keyframes nexus-sb-souffle{0%,100%{opacity:.35;} 50%{opacity:.7;}}
  @keyframes nexus-sb-eclat{0%{top:-30%; opacity:1;} 100%{top:100%; opacity:0;}}
  /* Bouton chevron toujours visible en état caché : 24 × 24 px, entièrement dans l'écran, collé au filament, en haut (Guardian 6715519682). */
  .nexus-sb-chev{position:absolute; left:4px; top:12px; width:24px; height:24px; display:flex; align-items:center; justify-content:center; box-sizing:border-box; border-radius:8px; border:1px solid rgba(79,195,217,0.5); background:rgba(20,27,34,0.7); color:#4FC3D9; font-size:16px; line-height:1; opacity:.9; transition:opacity 180ms ease, background-color 180ms ease;}
  .nexus-sb-filament:focus-visible{outline:2px solid #4FC3D9; outline-offset:-2px;}
  .nexus-sb-filament:focus-visible .nexus-sb-chev{opacity:1;}
  /* En état caché, le contenu de la page s'écarte de 16 px : le bouton ☰ de l'en-tête reste à au moins 16 px du filament et du chevron. */
  body.nexus-desktop.nexus-menu-cache > .phone, body.nexus-desktop.nexus-menu-cache > .app{margin-left:16px;}
  @media (hover:hover){
    .nexus-sb-filament:hover::before{transform:none; opacity:1;}
    .nexus-sb-filament:hover .nexus-sb-fil{animation:none; opacity:1; filter:drop-shadow(0 0 5px #4FC3D9);}
    .nexus-sb-filament:hover .nexus-sb-chev{opacity:1; background:rgba(79,195,217,0.18);}
  }
  @media (hover:none){
    .nexus-sb-filament{width:32px;}
  }
  [data-theme="jour"] .nexus-sb-pastille{background:rgba(255,255,255,0.72); color:#0F172A; border-color:rgba(11,114,133,0.45); box-shadow:0 6px 20px rgba(15,23,42,0.18);}
  [data-theme="jour"] .nexus-sb-pli, [data-theme="jour"] .nexus-sb-masque{color:#475569;}
  [data-theme="jour"] .nexus-sb-pli:hover, [data-theme="jour"] .nexus-sb-pli:focus-visible, [data-theme="jour"] .nexus-sb-masque:hover, [data-theme="jour"] .nexus-sb-masque:focus-visible{color:#0B7285; background:rgba(11,114,133,0.1);}
  [data-theme="jour"] .nexus-sb-fil{background:linear-gradient(180deg, #0B7285, rgba(11,114,133,0));}
  [data-theme="jour"] .nexus-sb-chev{color:#0B7285;}
  @media (prefers-reduced-motion:reduce) and (min-width:0px){
    #nexus-sidebar-principal, #nexus-sidebar-principal .nexus-sidebar-link > .nexus-sidebar-titre, #nexus-sidebar-principal .nexus-sidebar-link img, #nexus-sidebar-principal .nexus-sidebar-link .nexus-sidebar-emoji, body.nexus-menu-cache #nexus-sidebar-principal .nexus-sidebar-link{transition:opacity 120ms linear; transition-delay:0ms;}
    body.nexus-menu-cache #nexus-sidebar-principal{transition:opacity 120ms linear, visibility 0s linear 120ms;}
    #nexus-sidebar-principal.nexus-sb-bouge::after, .nexus-sb-fil, .nexus-sb-filament.nexus-sb-eclat .nexus-sb-fil::after{animation:none;}
    .nexus-sb-fil{opacity:.55;}
    .nexus-sb-pastille, .nexus-sb-filament, .nexus-sb-chev, .nexus-sb-pli, .nexus-sb-masque{transition:opacity 120ms linear;}
    .nexus-sb-filament::before{transform:none; transition:opacity 120ms linear;}
    .nexus-sb-pli{rotate:0deg !important;}
  }

  /* Bouton flottant "passer en vue bureau" — jamais affiché sous 900px de
     large : un vrai téléphone ne le verra donc jamais, seul un écran
     d'ordinateur peut le déclencher. C'est le remplaçant du bouton "au
     login" demandé initialement : NEXUS-Login-v1.html n'existe pas dans ce
     dossier de travail (lien mort déjà présent dans index.html avant ce
     chantier) donc la bascule ne peut pas vivre là — ce bouton flottant,
     présent sur chaque écran équipé de nexus-desktop.js, couvre le même
     besoin sans dépendre de cette page manquante.
  */
  .nexus-vue-bureau-flottant{display:none;}
  @media (min-width:900px){
    .nexus-vue-bureau-flottant{
      display:flex; align-items:center; gap:8px; position:fixed; right:18px; bottom:18px; z-index:80;
      background:#141B22; border:1px solid rgba(79,195,217,0.35); color:#4FC3D9;
      font-family:'IBM Plex Mono',monospace; font-size:11.5px; font-weight:600;
      padding:10px 16px; border-radius:30px; cursor:pointer; box-shadow:0 6px 20px rgba(0,0,0,0.4);
      -webkit-tap-highlight-color:transparent;
    }
    .nexus-vue-bureau-flottant:hover{background:#1A222C;}
  }

  /* Mise en colonnes générique (02/08/2026) — un seul wrapper réutilisable
     sur tous les écrans NEXUS plutôt que du CSS dupliqué dans chaque
     <style> : chaque écran enveloppe sa pile de blocs dans
     <div class="desktop-grid">...</div> (purement additif, aucun effet en
     mobile) pour obtenir une vraie mise en colonnes en vue bureau, comme
     NEXUS Verify. Un écran peut ensuite affiner (ex: .app-top-row de
     NEXUS-App-v1 pour la paire Conseiller/État global) sans toucher à ce
     comportement par défaut.
     Règle générique sur "> *" (02/08/2026) et non seulement "> .card" : les
     écrans NEXUS n'utilisent pas tous la même convention pour leurs blocs
     (.card sur certains écrans, .section sur d'autres) — cette règle
     s'applique donc à n'importe quel enfant direct du conteneur, quelle que
     soit sa classe, pour couvrir tous les écrans avec un seul wrapper. */
  body.nexus-desktop .desktop-grid{column-count:2; column-gap:20px; column-fill:balance;}
  body.nexus-desktop .desktop-grid > *{break-inside:avoid; -webkit-column-break-inside:avoid; page-break-inside:avoid;}

  /* Point rouge clignotant (09/08/2026, demande de Frédéric) — voir
     nexusVerifierAlertesFdj() plus bas : signale une alerte NEXUS FDJ non
     vue directement sur son lien de la barre latérale, comme une
     notification. Le clignotement (halo qui pulse) doit rester discret,
     pas une animation agressive. */
  .nexus-sidebar-dot{
    width:8px; height:8px; border-radius:50%; background:#F0575A; flex-shrink:0;
    margin-left:auto; animation:nexusSidebarDotPulse 1.6s infinite;
  }
  @keyframes nexusSidebarDotPulse{
    0%{box-shadow:0 0 0 0 rgba(240,87,90,0.55);}
    70%{box-shadow:0 0 0 6px rgba(240,87,90,0);}
    100%{box-shadow:0 0 0 0 rgba(240,87,90,0);}
  }

  /* Micro-tooltip au survol du menu (24/08/2026, demande de Frédéric) —
     "répond instantanément à 'à quoi sert-il ?'", volontairement discret :
     pas de gros titre, pas de bouton, une phrase maximum + une ligne
     secondaire "Cliquez pour ouvrir". Apparition retardée (voir le
     setTimeout de nexusInstallerTooltipsSidebar), disparition immédiate
     (pas de transition sur la sortie — seule l'entrée est adoucie). */
  .nexus-tooltip{
    position:fixed; z-index:200; width:240px; background:#141B22;
    border:1px solid rgba(79,195,217,0.25); border-radius:10px; padding:10px 12px;
    box-shadow:0 8px 24px rgba(0,0,0,0.45); font-family:'IBM Plex Sans',sans-serif;
    pointer-events:none; opacity:0; transform:translateY(2px);
    transition:opacity 0.12s ease, transform 0.12s ease;
  }
  .nexus-tooltip.show{opacity:1; transform:translateY(0);}
  .nexus-tooltip-title{font-family:'IBM Plex Mono',monospace; font-size:11px; font-weight:700; color:#EDF1F5; margin-bottom:4px;}
  .nexus-tooltip-desc{font-size:12px; line-height:1.4; color:#B7C0CA;}
  .nexus-tooltip-cta{font-family:'IBM Plex Mono',monospace; font-size:9.5px; color:#4FC3D9; margin-top:6px; letter-spacing:0.02em;}

  /* Mode Jour (Guardian #160, 6630497855) : la barre latérale posait ses couleurs en
     dur et restait sombre sur une page claire. Surcharges présentation seule, toutes
     sous [data-theme="jour"] : sans ce réglage (Sombre, et les pages qui ne chargent
     pas nexus-theme.js) rien ne s'applique et les valeurs ci-dessus restent seules.
     Palette = JOUR de nexus-theme.js ; contrastes mesurés par
     test_nexus_desktop_theme_jour_20261104.js. */
  [data-theme="jour"] .nexus-sidebar{background:#FFFFFF; border-right-color:#D5DCE3;}
  [data-theme="jour"] .nexus-sidebar-brand span{color:#0F172A;}
  [data-theme="jour"] .nexus-sidebar-group{color:#475569;}
  [data-theme="jour"] .nexus-sidebar-groupe-bouton:hover{color:#0F172A;}
  [data-theme="jour"] .nexus-sidebar-link{color:#475569;}
  [data-theme="jour"] .nexus-sidebar-link:hover, [data-theme="jour"] .nexus-sidebar-link:focus-visible{background:#E3E9EE; color:#0F172A;}
  [data-theme="jour"] .nexus-sidebar-link:focus-visible{outline-color:#0B7285;}
  [data-theme="jour"] .nexus-sidebar-link.active{background:#EAF4F6; color:#0B7285;}
  [data-theme="jour"] .nexus-sidebar-foot{border-top-color:#D5DCE3;}
  [data-theme="jour"] .nexus-sidebar-toggle{border-color:rgba(11,114,133,0.35); background:#EAF4F6; color:#0B7285;}
  [data-theme="jour"] .nexus-sidebar-toggle:active{background:#CFE8EE;}
  [data-theme="jour"] .nexus-sidebar-curseur-track{background:rgba(15,23,42,0.06);}
  [data-theme="jour"] .nexus-sidebar-curseur-thumb{background:rgba(11,114,133,0.5);}
  [data-theme="jour"] .nexus-sidebar-curseur-thumb:hover, [data-theme="jour"] .nexus-sidebar-curseur-thumb.glisse{background:rgba(11,114,133,0.85);}
  [data-theme="jour"] .nexus-sidebar-dot{background:#B91C1C;}
  @media (min-width:900px){
    [data-theme="jour"] .nexus-vue-bureau-flottant{background:#FFFFFF; border-color:rgba(11,114,133,0.4); color:#0B7285; box-shadow:0 6px 20px rgba(15,23,42,0.18);}
    [data-theme="jour"] .nexus-vue-bureau-flottant:hover{background:#EEF2F5;}
  }
  [data-theme="jour"] .nexus-tooltip{background:#FFFFFF; border-color:#D5DCE3; box-shadow:0 8px 24px rgba(15,23,42,0.18);}
  [data-theme="jour"] .nexus-tooltip-title{color:#0F172A;}
  [data-theme="jour"] .nexus-tooltip-desc{color:#475569;}
  [data-theme="jour"] .nexus-tooltip-cta{color:#0B7285;}
`;

// Alerte NEXUS FDJ (09/08/2026, demande de Frédéric) : "envoie au manager
// une alerte avec un point rouge scintillant sur la capsule FDJ dans son
// bureau" — dès qu'un employé corrige un stock initial hérité du quart
// précédent (voir fdj_alertes, NEXUS-FDJ-v1.html), ce stock final du quart
// précédent est potentiellement faux et mérite l'attention du manager. Ce
// script tourne indépendamment de la page qui l'a chargé (nexus-desktop.js
// n'a pas accès à l'`employee` déjà résolu par nexusRequireAuth() de la
// page) : lecture directe et légère de la session — jamais bloquant, une
// erreur réseau laisse simplement le point éteint plutôt que de gêner la
// navigation.
async function nexusVerifierAlertesFdj() {
  try {
    if (typeof nexusClient === 'undefined') return;
    const { data: { session } } = await nexusClient.auth.getSession();
    if (!session) return;
    // Lot 4b-quinquies : la fiche est déjà lue par le menu (nexusRoleGestion) : on la reprend ; absente (menu non installé), lecture directe d'avant.
    let employee = nexusEmployeMenu && nexusEmployeMenu.site_id ? nexusEmployeMenu : null;
    if (!employee) {
      const { data: lu, error: eEmp } = await nexusClient.from('employees').select('site_id').eq('id', session.user.id).maybeSingle();
      if (eEmp || !lu) return;
      employee = lu;
    }
    const { count, error } = await nexusClient.from('fdj_alertes')
      .select('id', { count: 'exact', head: true }).eq('site', employee.site_id).eq('vue', false).eq('resolue_automatiquement', false);
    if (error) { console.error('Vérification alertes FDJ (sidebar):', error); return; }
    if (!count) return;
    const lien = document.querySelector('.nexus-sidebar-link[href="NEXUS-FDJ-Manager-v1.html"]');
    if (!lien) return;
    const dot = document.createElement('span');
    dot.className = 'nexus-sidebar-dot';
    dot.title = `${count} alerte${count > 1 ? 's' : ''} FDJ à examiner`;
    lien.appendChild(dot);
  } catch (e) { console.error('Vérification alertes FDJ (sidebar):', e); }
}

// Point « achats » du menu Campagnes (lot C4). Il appelle le MÊME moteur (nexus-campagne-achats.js) avec les MÊMES données que la page
// Achats : il s'allume de D7 - 7 à D7 inclus tant qu'une recommandation fiable n'est pas couverte (NexusCampagneAchats.etatAchats).
// Seule la fenêtre de dates (la précondition de l'alerte) est testée avant de charger les scripts, pour ne rien charger hors période.
// Jamais bloquant ; rien n'est envoyé à un fournisseur.
function nexusChargerScript(src) {
  return new Promise((ok, ko) => {
    if (document.querySelector('script[data-nexus-dyn="' + src + '"]')) return ok();
    const s = document.createElement('script');
    s.src = NexusBuild.versionner(src.split('?')[0]); s.dataset.nexusDyn = src; s.onload = () => ok(); s.onerror = () => ko(new Error(src));
    document.head.appendChild(s);
  });
}
async function nexusVerifierAlerteAchats() {
  try {
    if (typeof nexusClient === 'undefined') return;
    const { data: { session } } = await nexusClient.auth.getSession();
    if (!session) return;
    // Lot 4b-quinquies : même fiche que le menu (rôle et site déjà lus) ; absente, lecture directe d'avant.
    const employee = nexusEmployeMenu && nexusEmployeMenu.site_id && nexusEmployeMenu.role
      ? nexusEmployeMenu
      : (await nexusClient.from('employees').select('site_id, role').eq('id', session.user.id).maybeSingle()).data;
    if (!employee || !['manager', 'gerant'].includes(employee.role)) return;
    const lien = document.querySelector('.nexus-sidebar-link[href="NEXUS-Campagne-v2.html"]');
    if (!lien) return;
    const d = new Date();
    const jour = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const { data: camps } = await nexusClient.from('campagnes_nexus').select('id, date_debut, date_fin').eq('site', employee.site_id).gte('date_fin', jour);
    // Délai de commande du site (dernière version des réglages d'achat), comme le moteur ; 7 jours à défaut.
    // Lot 4b-quinquies : le délai ne sert qu'à juger une campagne : sans campagne à venir, aucune lecture des réglages.
    if (!(camps || []).length) return;
    const { data: regs } = await nexusClient.from('campagne_achats_reglages').select('version, delai_commande_jours').eq('site', employee.site_id);
    const dernier = (regs || []).reduce((m, r) => (!m || r.version > m.version ? r : m), null);
    const delai = dernier && Number(dernier.delai_commande_jours) >= 0 ? Number(dernier.delai_commande_jours) : 7;
    const proches = (camps || []).filter(c => {
      const f = new Date(c.date_fin + 'T00:00:00Z');
      const d7 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0) - delai * 86400000;
      const j = Math.round((d7 - new Date(jour + 'T00:00:00Z').getTime()) / 86400000);
      return j >= 0 && j <= 7;
    });
    if (!proches.length) return;
    for (const src of ['nexus-import-moteur.js?v=20260904-0104', 'nexus-import-donnees.js?v=20260904-0104', 'nexus-campagne-ventes.js?v=20261114-1900', 'nexus-campagne-stock.js?v=20261114-1900', 'nexus-campagne-achats.js?v=20261115-1200']) await nexusChargerScript(src);
    const A = window.NexusCampagneAchats, D = window.NexusImportDonnees;
    let actif = false;
    for (const c of proches) {
      const donnees = await A.chargerDonnees(nexusClient, employee.site_id, c, D.chargerAliasProduits);
      if (A.etatAchats({ campagne: c, donnees, aujourdhui: jour }).alerte.actif) { actif = true; break; }
    }
    if (!actif || lien.querySelector('.nexus-sidebar-dot')) return;
    const dot = document.createElement('span');
    dot.className = 'nexus-sidebar-dot';
    dot.title = 'Achats de promotion à préparer';
    lien.appendChild(dot);
  } catch (e) { console.error('Vérification achats (sidebar):', e); }
}

// Curseur de défilement custom du menu (13/08/2026, v2 — voir commentaire
// CSS .nexus-sidebar-curseur-track ci-dessus pour le pourquoi). Piste
// positionnée en JS pour rester calée exactement sur .nexus-sidebar-scroll
// (offsetTop/clientHeight, relatifs à .nexus-sidebar qui est "positioned"
// via position:sticky) quel que soit le nombre d'items du menu — jamais de
// coordonnées codées en dur qui casseraient si le menu change de longueur.
function nexusInstallerCurseurSidebar() {
  const scrollEl = document.querySelector('.nexus-sidebar-scroll');
  const sidebar = document.querySelector('.nexus-sidebar');
  if (!scrollEl || !sidebar) return;

  const track = document.createElement('div');
  track.className = 'nexus-sidebar-curseur-track';
  const thumb = document.createElement('div');
  thumb.className = 'nexus-sidebar-curseur-thumb';
  track.appendChild(thumb);
  sidebar.appendChild(track);

  function positionnerTrack() {
    track.style.top = `${scrollEl.offsetTop}px`;
    track.style.height = `${scrollEl.clientHeight}px`;
  }

  function majThumb() {
    const { scrollHeight, clientHeight, scrollTop } = scrollEl;
    if (scrollHeight <= clientHeight + 1) { track.style.display = 'none'; return; } // rien à faire défiler : pas de curseur
    track.style.display = 'block';
    const trackHeight = track.clientHeight;
    const thumbHeight = Math.max(24, (clientHeight / scrollHeight) * trackHeight);
    const maxThumbTop = trackHeight - thumbHeight;
    const thumbTop = maxThumbTop > 0 ? maxThumbTop * (scrollTop / (scrollHeight - clientHeight)) : 0;
    thumb.style.height = `${thumbHeight}px`;
    thumb.style.transform = `translateY(${thumbTop}px)`;
  }

  function rafraichir() { positionnerTrack(); majThumb(); }

  scrollEl.addEventListener('scroll', majThumb, { passive: true });
  window.addEventListener('resize', rafraichir);
  window.addEventListener('load', rafraichir);
  setTimeout(rafraichir, 0); // laisse le temps aux icônes de se mettre en page avant la 1ère mesure
  rafraichir();

  // Glisser le curseur (souris/tactile/stylet via Pointer Events) pour
  // scroller le menu — clic sur la piste hors curseur : saute directement à
  // cet endroit, comme n'importe quelle scrollbar.
  function deplacerVers(clientY, decalage) {
    const rectTrack = track.getBoundingClientRect();
    const maxThumbTop = rectTrack.height - thumb.offsetHeight;
    if (maxThumbTop <= 0) return;
    const thumbTop = Math.max(0, Math.min(maxThumbTop, clientY - rectTrack.top - decalage));
    scrollEl.scrollTop = (thumbTop / maxThumbTop) * (scrollEl.scrollHeight - scrollEl.clientHeight);
  }
  let decalagePrise = 0;
  thumb.addEventListener('pointerdown', (e) => {
    thumb.classList.add('glisse');
    decalagePrise = e.clientY - thumb.getBoundingClientRect().top;
    thumb.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  thumb.addEventListener('pointermove', (e) => { if (thumb.hasPointerCapture(e.pointerId)) deplacerVers(e.clientY, decalagePrise); });
  thumb.addEventListener('pointerup', () => thumb.classList.remove('glisse'));
  track.addEventListener('pointerdown', (e) => { if (e.target !== thumb) deplacerVers(e.clientY, thumb.offsetHeight / 2); });
}

// Micro-tooltip au survol du menu (24/08/2026, demande de Frédéric) — un
// seul élément tooltip partagé, repositionné à chaque survol plutôt que
// d'en dupliquer un par lien (plus léger, et un seul endroit à ajuster si
// le style change demain). Délai d'apparition 300-400ms (ici 350ms, au
// milieu de la fourchette demandée) ; disparition immédiate dès que la
// souris quitte le lien, sans attendre — c'est cette dissymétrie qui rend
// le tooltip "discret" plutôt qu'intrusif.
function nexusInstallerTooltipsSidebar() {
  const liens = document.querySelectorAll('.nexus-sidebar-link[data-tooltip]');
  if (!liens.length) return;

  const tooltip = document.createElement('div');
  tooltip.className = 'nexus-tooltip';
  tooltip.innerHTML = `
    <div class="nexus-tooltip-title"></div>
    <div class="nexus-tooltip-desc"></div>
    <div class="nexus-tooltip-cta">Cliquez pour ouvrir</div>
  `;
  document.body.appendChild(tooltip);
  const titreEl = tooltip.querySelector('.nexus-tooltip-title');
  const descEl = tooltip.querySelector('.nexus-tooltip-desc');

  let minuteur = null;
  function masquer() {
    if (minuteur) { clearTimeout(minuteur); minuteur = null; }
    tooltip.classList.remove('show');
  }
  function positionner(lien) {
    const r = lien.getBoundingClientRect();
    const marge = 10;
    let left = r.right + marge;
    // Rabat à gauche si jamais 240px ne tiennent pas à droite — la vue
    // bureau n'existe qu'à partir de 900px de large donc ça ne devrait
    // jamais arriver en pratique, garde-fou seulement.
    if (left + 240 > window.innerWidth) left = Math.max(8, r.left - 240 - marge);
    let top = r.top + (r.height / 2) - 10;
    top = Math.max(8, Math.min(top, window.innerHeight - 90));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  liens.forEach(lien => {
    lien.addEventListener('mouseenter', () => {
      if (document.body.classList.contains('nexus-menu-rail')) return; // en rail, la pastille de verre remplace l'info-bulle
      minuteur = setTimeout(() => {
        titreEl.textContent = lien.dataset.tooltip;
        descEl.textContent = lien.dataset.tooltipDesc;
        tooltip.querySelector('.nexus-tooltip-cta').style.display = lien.getAttribute('aria-disabled') === 'true' ? 'none' : '';
        positionner(lien);
        tooltip.classList.add('show');
      }, 350);
    });
    lien.addEventListener('mouseleave', masquer);
    lien.addEventListener('click', masquer);
  });

  // Un tooltip resté affiché pendant un défilement du menu ne suivrait pas
  // la souris et se retrouverait mal placé — plus honnête de le masquer
  // tout de suite que d'essayer de le repositionner en continu pour une
  // info aussi secondaire.
  const scrollEl = document.querySelector('.nexus-sidebar-scroll');
  if (scrollEl) scrollEl.addEventListener('scroll', masquer, { passive: true });
}

// Effet de loupe façon Dock (07/11/2026, Guardian 6715331183). Fonction PURE : distance au pointeur (en lignes) -> échelle de l'icône.
// Ancres (Guardian 6715419690) : 0 ligne = x2,2 ; 1 = x1,6 ; 2 = x1,25 ; 3 = x1,08 ; 3,5 lignes et au-delà = x1. Entre deux ancres,
// interpolation en cosinus (courbe lisse). Le titre grossit moins : x1,25 au maximum, ~x1,1 sur les lignes voisines (nexusEchelleTitreLoupe).
function nexusEchelleLoupe(distanceLignes) {
  const ANCRES = [2.2, 1.6, 1.25, 1.08, 1];
  const POSITIONS = [0, 1, 2, 3, 3.5];
  const d = Math.max(0, Number(distanceLignes) || 0);
  if (d >= POSITIONS[POSITIONS.length - 1]) return 1;
  let i = 0;
  while (d >= POSITIONS[i + 1]) i++;
  const e = (1 - Math.cos(Math.PI * (d - POSITIONS[i]) / (POSITIONS[i + 1] - POSITIONS[i]))) / 2;
  return ANCRES[i] + (ANCRES[i + 1] - ANCRES[i]) * e;
}
function nexusEchelleTitreLoupe(echelleIcone) {
  return 1 + 0.25 * Math.pow(Math.max(0, echelleIcone - 1) / 1.2, 1.3);
}

// Installe la loupe sur le menu. Pas d'effet (et pas de classe) pour un écran tactile ou un utilisateur qui demande moins de mouvement :
// l'agrandissement simple du survol et du focus suffit alors. Mise à jour par requestAnimationFrame, mesurée sur le pointeur dans tout
// le menu (pas seulement la ligne survolée) ; le défilement relance le calcul avec la dernière position du pointeur.
function nexusInstallerLoupeSidebar() {
  const scrollEl = document.querySelector('.nexus-sidebar-scroll');
  const sidebar = document.querySelector('.nexus-sidebar');
  if (!scrollEl || !sidebar || !window.matchMedia) return;
  const mqSouris = window.matchMedia('(hover:hover) and (pointer:fine)');
  const mqCalme = window.matchMedia('(prefers-reduced-motion:reduce)');
  if (!mqSouris.matches || mqCalme.matches) return;
  sidebar.classList.add('nexus-sidebar-loupe');
  let y = null, planifie = false;
  const liens = () => scrollEl.querySelectorAll('.nexus-sidebar-link');
  function appliquer() {
    planifie = false;
    const tous = liens();
    if (!tous.length) return;
    sidebar.classList.toggle('nexus-sidebar-loupe-actif', y !== null);
    // Pas entre deux lignes = hauteur + interligne (2 px au repos, 6 px tant que le pointeur est dans le menu).
    const pas = tous[0].offsetHeight + (y !== null ? 6 : 2);
    tous.forEach(lien => {
      let echelle = 1, titre = 1, dec = 0;
      if (y !== null) {
        const r = lien.getBoundingClientRect();
        echelle = nexusEchelleLoupe(Math.abs(y - (r.top + r.height / 2)) / pas);
        titre = nexusEchelleTitreLoupe(echelle);
        const icone = lien.querySelector('img, .nexus-sidebar-emoji');
        // Écart constant entre l'icône agrandie (origine à gauche) et le titre : on pousse le titre de (échelle - 1) x largeur de l'icône.
        dec = icone ? Math.max(0, (echelle - 1) * icone.offsetWidth) : 0;
      }
      const cle = echelle.toFixed(3) + '|' + dec.toFixed(1);
      if (lien._nlCle === cle) return;
      lien._nlCle = cle;
      lien.style.setProperty('--nl-icone', echelle.toFixed(3));
      lien.style.setProperty('--nl-titre', titre.toFixed(3));
      lien.style.setProperty('--nl-dec', dec.toFixed(1) + 'px');
    });
  }
  function planifier() {
    if (planifie) return;
    planifie = true;
    requestAnimationFrame(appliquer);
  }
  scrollEl.addEventListener('mousemove', e => { y = e.clientY; planifier(); }, { passive: true });
  scrollEl.addEventListener('scroll', () => { if (y !== null) planifier(); }, { passive: true });
  scrollEl.addEventListener('mouseleave', () => { y = null; planifier(); });
}

// Repli si une icône PNG du menu ne charge pas (24/08/2026 — constat de
// Frédéric : plusieurs icônes du menu bureau manquantes dans
// assets/icons/, ex. icon-home.png, icon-journal-nexus.png,
// icon-capital.png, icon-scanner.png, icon-radar.png, icon-produits.png,
// icon-scanner-stock.png, icon-nexus-verify.png, icon-missions.png,
// icon-assignations.png, icon-planner.png, icon-evaluation.png,
// icon-resultats-equipe.png, icon-import.png, icon-rappels.png — gap
// préexistant du pack d'icônes, pas causé par le renommage v2.235).
// N'invente PAS une icône de remplacement dans le pack visuel NEXUS (ce
// serait fabriquer une fausse précision, Article 5) : remplace juste
// l'image cassée par une puce neutre, pour que le menu reste propre en
// attendant que les fichiers manquants soient fournis.
function nexusInstallerReplisIconesSidebar() {
  document.querySelectorAll('.nexus-sidebar-link img').forEach(img => {
    img.addEventListener('error', () => {
      const puce = document.createElement('span');
      puce.className = 'nexus-sidebar-emoji';
      puce.style.fontSize = '15px';
      puce.textContent = '•';
      img.replaceWith(puce);
    }, { once: true });
  });
}

// ---- Menu repliable (07/11/2026, Guardian 6715363735) ----
// Trois états, mémorisés par personne : 'ouvert', 'rail' (icônes seules), 'cache' (filament seul). Chaque contrôle fait ce qu'il montre
// (Guardian 6715691902) : « pli » ouvert ↔ rail ; « masquer » → caché ; « afficher » (filament) → ouvert ; ⌘/Ctrl+\ ouvert ↔ rail ;
// ⌘/Ctrl+Maj+\ caché ↔ ouvert. Plus de cycle à trois temps.
const NEXUS_MENU_ETATS = ['ouvert', 'rail', 'cache'];
const NEXUS_MENU_CLE = 'nexus_menu_etat_v1';
function nexusEtatMenuSuivant(etat, action) {
  const e = NEXUS_MENU_ETATS.indexOf(etat) >= 0 ? etat : 'ouvert';
  if (action === 'pli' || action === 'raccourci') return e === 'ouvert' ? 'rail' : 'ouvert';
  if (action === 'masquer') return 'cache';
  if (action === 'afficher') return 'ouvert';
  if (action === 'raccourci-maj') return e === 'cache' ? 'ouvert' : 'cache';
  return e;
}
// Lecture / écriture tolérantes : localStorage peut manquer ou lever (navigation privée, données bloquées) ; valeur inconnue = ouvert.
function nexusLireEtatMenu(stockage) {
  try {
    const v = (stockage || window.localStorage).getItem(NEXUS_MENU_CLE);
    return NEXUS_MENU_ETATS.indexOf(v) >= 0 ? v : 'ouvert';
  } catch (e) { return 'ouvert'; }
}
function nexusEcrireEtatMenu(etat, stockage) {
  try { (stockage || window.localStorage).setItem(NEXUS_MENU_CLE, etat); return true; } catch (e) { return false; }
}
// ⌘+\ (Mac) ou Ctrl+\ (ailleurs), avec ou sans Maj ; ignoré dans un champ de saisie ou avec Alt.
function nexusRaccourciMenuValide(ev) {
  if (!ev || (ev.key !== '\\' && !(ev.shiftKey && (ev.key === '|' || ev.code === 'Backslash'))) || ev.altKey || !(ev.metaKey || ev.ctrlKey)) return false;
  const c = ev.target;
  const nom = c && c.tagName ? String(c.tagName).toUpperCase() : '';
  if (nom === 'INPUT' || nom === 'TEXTAREA' || nom === 'SELECT' || (c && c.isContentEditable)) return false;
  return true;
}
function nexusAppliquerEtatMenu(etat, animer) {
  const corps = document.body;
  const menu = document.getElementById('nexus-sidebar-principal');
  if (!menu) return;
  if (animer) {
    menu.classList.add('nexus-sb-bouge');
    clearTimeout(menu._nexusFinBouge);
    menu._nexusFinBouge = setTimeout(() => menu.classList.remove('nexus-sb-bouge'), 460);
  }
  corps.classList.toggle('nexus-menu-rail', etat === 'rail');
  corps.classList.toggle('nexus-menu-cache', etat === 'cache');
  const cache = etat === 'cache';
  menu.inert = cache; // liens hors de l'ordre de tabulation et du lecteur d'écran quand le menu est masqué
  const pli = document.querySelector('.nexus-sb-pli');
  if (pli) { // ouvert : « Réduire » (‹‹) ; rail : « Ouvrir » (››)
    const rail = etat === 'rail';
    pli.setAttribute('aria-expanded', rail || cache ? 'false' : 'true');
    pli.setAttribute('aria-label', rail ? 'Ouvrir le menu' : 'Réduire le menu');
    pli.title = (rail ? 'Ouvrir le menu' : 'Réduire le menu') + ' (Ctrl+\\)';
  }
  const masque = document.querySelector('.nexus-sb-masque');
  if (masque) masque.setAttribute('aria-expanded', cache ? 'false' : 'true');
  const fil = document.querySelector('.nexus-sb-filament');
  if (fil) fil.setAttribute('aria-expanded', cache ? 'false' : 'true');
  if (fil && cache && animer) {
    fil.classList.remove('nexus-sb-eclat'); void fil.offsetWidth; fil.classList.add('nexus-sb-eclat');
  }
}
function nexusInstallerPliMenuSidebar() {
  const menu = document.getElementById('nexus-sidebar-principal');
  if (!menu) return;
  menu.querySelectorAll('.nexus-sidebar-link').forEach((l, i) => l.style.setProperty('--nl-i', String(i)));

  const fil = document.createElement('button');
  fil.type = 'button';
  fil.className = 'nexus-sb-filament';
  fil.setAttribute('aria-controls', 'nexus-sidebar-principal');
  fil.setAttribute('aria-expanded', 'false');
  fil.setAttribute('aria-label', 'Afficher le menu');
  fil.title = 'Afficher le menu (Maj+Ctrl+\\)';
  fil.innerHTML = '<span class="nexus-sb-fil"></span><span class="nexus-sb-chev" aria-hidden="true">›</span>'; // un seul bouton d'affichage
  document.body.appendChild(fil);

  let etat = nexusLireEtatMenu();
  nexusAppliquerEtatMenu(etat, false);
  function aller(action, depuis) {
    etat = nexusEtatMenuSuivant(etat, action);
    nexusEcrireEtatMenu(etat);
    nexusAppliquerEtatMenu(etat, true);
    // Le focus reste sur le bouton qui vient d'agir (ou sur le filament quand le menu disparaît).
    const cible = etat === 'cache' ? fil : (depuis === 'fil' || depuis === 'clavier') ? menu.querySelector('.nexus-sb-pli') : null;
    if (cible) cible.focus();
  }
  menu.querySelector('.nexus-sb-pli').addEventListener('click', () => aller('pli', 'pli')); // ouvert → rail, rail → ouvert
  menu.querySelector('.nexus-sb-masque').addEventListener('click', () => aller('masquer', 'masque'));
  fil.addEventListener('click', () => aller('afficher', 'fil')); // depuis le filament, un clic ouvre le menu (pas le rail)
  document.addEventListener('keydown', ev => {
    if (!nexusRaccourciMenuValide(ev)) return;
    ev.preventDefault();
    aller(ev.shiftKey ? 'raccourci-maj' : 'raccourci', 'clavier');
  });

  // Pastille de verre : en rail, le titre apparaît à droite de l'icône (survol souris ou focus clavier).
  const pastille = document.createElement('div');
  pastille.className = 'nexus-sb-pastille';
  pastille.setAttribute('aria-hidden', 'true');
  document.body.appendChild(pastille);
  function montrer(lien) {
    if (!document.body.classList.contains('nexus-menu-rail')) return;
    const t = lien.querySelector('.nexus-sidebar-titre');
    if (!t) return;
    pastille.textContent = t.textContent.trim() + (lien.getAttribute('aria-disabled') === 'true' ? ' · Professional' : '');
    const r = lien.getBoundingClientRect();
    pastille.style.left = (r.right + 8) + 'px';
    pastille.style.top = (r.top + r.height / 2 - 17) + 'px';
    pastille.classList.add('show');
  }
  const cacher = () => pastille.classList.remove('show');
  menu.addEventListener('mouseover', ev => { const l = ev.target.closest && ev.target.closest('.nexus-sidebar-link'); if (l) montrer(l); });
  menu.addEventListener('mouseout', cacher);
  menu.addEventListener('focusin', ev => { const l = ev.target.closest && ev.target.closest('.nexus-sidebar-link'); if (l) montrer(l); });
  menu.addEventListener('focusout', cacher);
  const defil = menu.querySelector('.nexus-sidebar-scroll');
  if (defil) defil.addEventListener('scroll', cacher, { passive: true });
}

// Vrai pour le manager, le gérant et le créateur ; faux pour tout autre cas (employé, session absente, erreur).
// Lot 4b-quinquies : une page qui a DÉJÀ lu la fiche de l'employé (nexusRequireAuth) la publie dans `window.NEXUS_EMPLOYE_PAGE` (promesse). Le menu en reprend le rôle et le site au lieu de relire
// la même ligne `employees` (jusqu'à quatre lectures identiques en vue bureau). Garde-fous : promesse absente, refusée, ou consultation d'un autre site par le créateur (le site de la page n'est alors pas
// celui de la fiche) : lecture directe d'avant, inchangée. Aucune page qui ne publie rien n'est touchée.
async function nexusEmployeDeLaPage() {
  try {
    if (typeof window === 'undefined' || !window.NEXUS_EMPLOYE_PAGE || typeof window.NEXUS_EMPLOYE_PAGE.then !== 'function') return undefined;
    const e = await window.NEXUS_EMPLOYE_PAGE;
    if (!e) return null;                                   // redirection de connexion en cours : aucune fiche, aucune lecture
    if (e.consultation_externe) return undefined;
    return { role: e.role_reel || e.role, est_createur: e.est_createur, site_id: e.site_id };
  } catch (err) { return undefined; }
}
async function nexusRoleGestion() {
  try {
    if (typeof nexusClient === 'undefined') return false;
    const { data: { session } } = await nexusClient.auth.getSession();
    if (!session) return false;
    const dePage = await nexusEmployeDeLaPage();
    if (dePage === null) return false;
    const e = dePage !== undefined ? dePage : (await nexusClient.from('employees').select('role, est_createur, site_id').eq('id', session.user.id).maybeSingle()).data;
    nexusEmployeMenu = e || null;
    return !!e && (e.role === 'manager' || e.role === 'gerant' || e.est_createur === true);
  } catch (err) { return false; }
}
// Gestion : la liste complète. Sinon : les entrées de l'Accueil établies sur les FAITS RÉELS de l'employé
// (service du jour, forfait, réglages de la station : nexus-menu-faits.js), rendues au format du bureau.
// Un fait illisible retire son entrée ; employé hors service : aucune entrée (comme le menu ☰ de l'Accueil).
async function nexusEmployeConnecte() {
  try {
    if (typeof nexusClient === 'undefined') return null;
    const { data: { session } } = await nexusClient.auth.getSession();
    if (!session) return null;
    const { data: e } = await nexusClient.from('employees').select('id, role, est_createur, site_id').eq('id', session.user.id).maybeSingle();
    return e || null;
  } catch (err) { return null; }
}
async function nexusGroupesPourRole(gestion) {
  if (gestion) {
    try { if (!window.NexusNavigation) await nexusChargerScript('nexus-navigation.js'); } catch (e) { /* registre illisible : menu minimal */ }
    return nexusGroupesMenu();
  }
  try {
    await nexusChargerScript('nexus-menu-accueil.js');
    await nexusChargerScript('nexus-menu-faits.js');
    if (typeof NexusForfait === 'undefined') await nexusChargerScript('nexus-forfait.js');
    const employee = await nexusEmployeConnecte();
    const f = await window.NexusMenuFaits.faits(employee, {
      client: nexusClient,
      serviceCourant: (e) => nexusServiceCourant(e),
      forfait: typeof NexusForfait === 'undefined' ? null : NexusForfait,
    });
    return window.NexusMenuFaits.groupesLateraux(window.NexusMenuAccueil, f).map((g) => ({
      nom: g.titre,
      items: g.entrees.map((e) => ({ label: e.libelle, href: e.href, module: window.NexusMenuAccueil.ICONE[e.code], emoji: '•' })),
    }));
  } catch (err) { return []; }
}

// PULSE-03a (b) : recherche universelle (⌘ K, Ctrl K), gestion seulement. Rien n'est chargé ni lu avant la première ouverture :
// registre, moteur, fenêtre, puis forfait, brief et pointage de la station (lectures déjà faites par l'accueil, une fois par ouverture).
let nexusRechercheContexte = null;
async function nexusOuvrirRecherche() {
  if (window.NexusRechercheFenetre && window.NexusRechercheFenetre.estOuverte()) return;
  try {
    if (!window.NexusNavigation) await nexusChargerScript('nexus-navigation.js');
    if (!window.NexusRecherche) await nexusChargerScript('nexus-recherche.js');
    if (!window.NexusRechercheFenetre) await nexusChargerScript('nexus-recherche-fenetre.js');
    if (typeof NexusForfait === 'undefined') await nexusChargerScript('nexus-forfait.js');
    if (!nexusRechercheContexte) {
      const employee = await nexusEmployeConnecte();
      if (!employee) return;
      const siteId = employee.site_id;
      const forfait = await NexusForfait.chargerForfait(siteId);
      const brief = await NexusForfait.chargerBriefNexusInclus(siteId);
      let pointageActif = true; let pointageRequisManager = false;
      try {
        const cols = ['pointage_actif', 'manager_pointage_requis'];   // lecture partagée de la page si elle est chargée (accueil), sinon lecture directe d'avant
        const { data } = await (window.NexusStationConfig ? window.NexusStationConfig.colonnes(nexusClient, siteId, cols) : nexusClient.from('station_config').select(cols.join(', ')).eq('site', siteId).maybeSingle());
        pointageActif = !(data && data.pointage_actif === false);
        pointageRequisManager = !!(data && data.manager_pointage_requis === true);
      } catch (e) { /* lecture impossible : pointage proposé, comme l'accueil */ }
      nexusRechercheContexte = {
        employee, estNiveauManager: true, forfaitProfessional: forfait === null ? true : NexusForfait.estProfessional(forfait),
        briefNexusInclus: brief, pointageRequisManager, roleDuJour: null, pointageActif,
      };
    }
    window.NexusRechercheFenetre.ouvrir(nexusRechercheContexte);
  } catch (err) { console.error('Recherche NEXUS indisponible :', err); }
}
if (typeof window !== 'undefined') window.nexusOuvrirRecherche = nexusOuvrirRecherche;
let nexusRaccourciRechercheInstalle = false;
function nexusInstallerRechercheUniverselle(sidebar) {
  const barre = sidebar.querySelector('.nexus-sb-barre');
  if (barre && !barre.querySelector('.nexus-sb-recherche')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'nexus-sb-recherche'; b.setAttribute('aria-label', 'Rechercher un module (Ctrl K)');
    b.setAttribute('data-tooltip', 'Rechercher'); b.setAttribute('data-tooltip-desc', 'Ctrl K ou ⌘ K');
    b.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" focusable="false" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.7 12.7 17 17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; // tracé fixe, sans donnée : jamais d'emoji fonctionnel
    b.addEventListener('click', nexusOuvrirRecherche);
    barre.insertBefore(b, barre.firstChild);
  }
  if (nexusRaccourciRechercheInstalle) return;
  nexusRaccourciRechercheInstalle = true;
  document.addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !ev.altKey && String(ev.key).toLowerCase() === 'k') { ev.preventDefault(); nexusOuvrirRecherche(); }
  });
}

// PULSE-03a (c) : menu en accordéon et modules Professional grisés. Greffé sur le menu une fois construit (les gabarits du menu ne changent pas).
let nexusEmployeMenu = null;
const NEXUS_MENU_GROUPES_CLE = 'nexus_menu_groupes_v1';
const NEXUS_MENU_FORFAIT_CLE = 'nexus_menu_forfait_v1';
const NEXUS_MENTION_FORFAIT = 'Disponible avec le forfait Professional';
function nexusLireGroupesOuverts(stockage) {
  try { const v = JSON.parse(stockage.getItem(NEXUS_MENU_GROUPES_CLE)); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch (e) { return []; }
}
function nexusEcrireGroupesOuverts(stockage, noms) {
  try { stockage.setItem(NEXUS_MENU_GROUPES_CLE, JSON.stringify(noms)); } catch (e) { /* stockage refusé : le menu reste utilisable */ }
}

// Fonctions pures de l'accordéon et des verrous (éprouvées sans navigateur).
// Groupes ouverts : celui de la page active, plus ceux que la personne a ouverts (mémoire locale). Sans page active (Pulse), tout est replié.
function nexusGroupesAOuvrir(noms, nomActif, memo) {
  return noms.filter(n => n === nomActif || (memo || []).indexOf(n) !== -1);
}
// Hrefs à verrouiller : modules Professional du registre, seulement si le forfait est lu et n'est pas Professional.
function nexusHrefsAVerrouiller(hrefs, parHref, forfait, estProfessional) {
  if (forfait === null || forfait === undefined || estProfessional(forfait)) return [];
  return hrefs.filter(h => { const m = parHref(h); return !!m && m.forfait === 'professional'; });
}
// Sélecteur Sombre / Jour / Auto dans le menu partagé (barre latérale et feuille « Menu »), demande du gérant du 14/12/2026 (Guardian 409, 7704698553).
// Une seule implémentation : NexusTheme.menuHtml / brancherMenu (nexus-theme.js), la même que celle du menu de Pulse. Sur une page sans nexus-theme.js,
// `NexusTheme` n'existe pas : rien n'est montré, jamais un réglage sans effet.
function nexusSelecteurThemeHtml() {
  if (typeof window === 'undefined') return '';
  const gelee = nexusPageGeleeVue();
  if (!window.NexusTheme || typeof window.NexusTheme.menuHtml !== 'function') return gelee ? '' : nexusBlocAffichageReduitHtml();
  return '<div class="nexus-selecteur-theme">' + (gelee ? window.NexusTheme.menuHtml() : window.NexusTheme.menuHtml({ vue: true })) + '</div>';
}
function nexusInstallerSelecteurTheme(sidebar) {
  try {
    const html = nexusSelecteurThemeHtml();
    if (!html || !sidebar || sidebar.querySelector('.nexus-selecteur-theme')) return;
    sidebar.insertAdjacentHTML('beforeend', html);
    nexusBrancherAffichage(sidebar.querySelector('.nexus-selecteur-theme'));
  } catch (e) { /* le menu reste utilisable sans le sélecteur */ }
}
function nexusInstallerAccordeonSidebar(sidebar) {
  const defil = sidebar.querySelector('.nexus-sidebar-scroll');
  if (!defil) return;
  const stockage = (typeof localStorage !== 'undefined') ? localStorage : { getItem: () => null, setItem: () => {} };
  const memo = nexusLireGroupesOuverts(stockage);
  const titres = Array.prototype.slice.call(defil.querySelectorAll(':scope > .nexus-sidebar-group'));
  const boutons = [];
  const sauver = () => nexusEcrireGroupesOuverts(stockage, boutons.filter(b => b.getAttribute('aria-expanded') === 'true').map(b => b.dataset.groupe));
  titres.forEach((t, i) => {
    const nom = t.textContent.trim();
    const bloc = document.createElement('div');
    bloc.className = 'nexus-sidebar-items'; bloc.id = 'nexus-sb-groupe-' + i; bloc.setAttribute('role', 'group'); bloc.setAttribute('aria-label', nom);
    let suivant = t.nextElementSibling;
    while (suivant && !suivant.classList.contains('nexus-sidebar-group')) { const x = suivant; suivant = suivant.nextElementSibling; bloc.appendChild(x); }
    t.parentNode.insertBefore(bloc, t.nextSibling);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'nexus-sidebar-group nexus-sidebar-groupe-bouton'; b.dataset.groupe = nom; b.setAttribute('aria-controls', bloc.id);
    const n = document.createElement('span'); n.textContent = nom;
    const ch = document.createElement('span'); ch.className = 'nexus-sb-chevron'; ch.setAttribute('aria-hidden', 'true'); ch.textContent = '▾';
    b.appendChild(n); b.appendChild(ch);
    t.parentNode.replaceChild(b, t);
    const actif = bloc.querySelector('.nexus-sidebar-link.active');
    if (actif) actif.setAttribute('aria-current', 'page');
    const regler = (ouvert) => { b.setAttribute('aria-expanded', ouvert ? 'true' : 'false'); if (ouvert) bloc.removeAttribute('hidden'); else bloc.setAttribute('hidden', ''); };
    regler(nexusGroupesAOuvrir([nom], actif ? nom : null, memo).length === 1);
    b.addEventListener('click', () => { regler(b.getAttribute('aria-expanded') !== 'true'); sauver(); window.dispatchEvent(new Event('resize')); });
    b.addEventListener('keydown', (ev) => {
      const k = boutons.indexOf(b); let cible = null;
      if (ev.key === 'ArrowDown') cible = boutons[k + 1]; else if (ev.key === 'ArrowUp') cible = boutons[k - 1];
      else if (ev.key === 'Home') cible = boutons[0]; else if (ev.key === 'End') cible = boutons[boutons.length - 1];
      if (cible) { ev.preventDefault(); cible.focus(); }
    });
    boutons.push(b);
  });
}
// Forfait lu pour l'affichage seulement (la barrière reste la garde de page) : mémorisé 5 minutes dans la session pour ne pas ajouter une lecture à chaque page.
async function nexusForfaitDuMenu(siteId) {
  try {
    const brut = sessionStorage.getItem(NEXUS_MENU_FORFAIT_CLE); const v = brut ? JSON.parse(brut) : null;
    if (v && v.site === siteId && typeof v.f === 'string' && Date.now() - v.t < 300000) return v.f;
  } catch (e) { /* mémo illisible : on lit */ }
  const f = await NexusForfait.chargerForfait(siteId);
  if (f !== null) { try { sessionStorage.setItem(NEXUS_MENU_FORFAIT_CLE, JSON.stringify({ site: siteId, f, t: Date.now() })); } catch (e) { /* ignoré */ } }
  return f;
}
function nexusVerrouillerLien(a) {
  a.dataset.hrefVerrouille = a.getAttribute('href'); a.removeAttribute('href');
  a.classList.add('nexus-sidebar-verrou'); a.setAttribute('aria-disabled', 'true'); a.setAttribute('role', 'link'); a.setAttribute('tabindex', '0');
  a.dataset.tooltipDesc = NEXUS_MENTION_FORFAIT; if (!a.dataset.tooltip) a.dataset.tooltip = (a.textContent || '').trim();
  a.setAttribute('aria-label', (a.textContent || '').trim() + ' : ' + NEXUS_MENTION_FORFAIT);
}
function nexusMontrerToastForfait() {
  let t = document.getElementById('nexus-sb-toast');
  if (!t) { t = document.createElement('div'); t.id = 'nexus-sb-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = NEXUS_MENTION_FORFAIT; t.classList.add('show');
  clearTimeout(t._minuteur); t._minuteur = setTimeout(() => t.classList.remove('show'), 3500);
}
async function nexusAppliquerVerrousForfait(sidebar) {
  try {
    if (!nexusEmployeMenu || !nexusEmployeMenu.site_id || !window.NexusNavigation) return;
    if (typeof NexusForfait === 'undefined') await nexusChargerScript('nexus-forfait.js');
    const forfait = await nexusForfaitDuMenu(nexusEmployeMenu.site_id);
    if (forfait === null || NexusForfait.estProfessional(forfait)) return;   // Professional, ou lecture impossible : rien ne change
    const liens = Array.prototype.slice.call(sidebar.querySelectorAll('.nexus-sidebar-link[href]'));
    const aVerrouiller = nexusHrefsAVerrouiller(liens.map(a => a.getAttribute('href')), (h) => window.NexusNavigation.parHref(h), forfait, (f) => NexusForfait.estProfessional(f));
    liens.forEach((a) => { if (aVerrouiller.indexOf(a.getAttribute('href')) !== -1) nexusVerrouillerLien(a); });
    if (!sidebar.dataset.verrouEcoute) {
      sidebar.dataset.verrouEcoute = '1';
      const declencher = (ev) => { const a = ev.target.closest && ev.target.closest('.nexus-sidebar-verrou'); if (a) { ev.preventDefault(); nexusMontrerToastForfait(); } };
      sidebar.addEventListener('click', declencher);
      sidebar.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') declencher(ev); });
    }
  } catch (err) { /* forfait illisible : le menu reste tel quel */ }
}

// PULSE-03b : barre inférieure mobile (gestion seulement) : Pulse, Cockpit, Tempo, Équipe (Planning), Menu. Un module Professional est grisé sur un site Essential
// (même règle que le menu bureau). Absente des pages de saisie et des pages que l'employé utilise (liste ci-dessous, établie à partir du registre).
const NEXUS_PULSE_HREF = 'NEXUS-App-v1.html';
const NEXUS_BARRE_SANS_BARRE = ['mod-inventaire', 'mod-fdj', 'mod-reception-carburant', 'mod-missions', 'mod-dates-courtes-releve'];
const NEXUS_BARRE_ENTREES = [
  { id: 'pulse', libelle: 'Pulse', pulse: true, icone: 'mod-accueil', module: null },
  { id: 'cockpit', libelle: 'Cockpit', icone: 'mod-cockpit', module: 'mod-cockpit' },
  { id: 'tempo', libelle: 'Tempo', icone: 'mod-tempo', module: 'mod-tempo' },
  { id: 'equipe', libelle: 'Équipe', icone: 'mod-planning', module: 'mod-planning' },
];
// La barre s'affiche sauf sur les pages de saisie et sur celles que l'employé utilise (accès « tous » dans le registre).
function nexusBarreMobileVisible(page, registre) {
  if (!registre) return false;
  const m = registre.parHref(page);
  if (m && m.acces === 'tous') return false;
  return !NEXUS_BARRE_SANS_BARRE.some(id => { const x = registre.parId(id); return x && x.href === page; });
}
// Entrées de la barre, avec leur état : verrouillé si le module est Professional et le site ne l'est pas (forfait illisible : rien ne change).
function nexusBarreMobileEntrees(registre, forfait, estProfessional) {
  return NEXUS_BARRE_ENTREES.map(e => {
    const m = e.module ? registre.parId(e.module) : null;
    const href = e.pulse ? NEXUS_PULSE_HREF : (m && m.href);
    const verrou = !!m && m.forfait === 'professional' && forfait !== null && forfait !== undefined && !estProfessional(forfait);
    return { id: e.id, libelle: e.libelle, href, icone: e.icone, verrouille: verrou, actif: false };
  });
}
// Accès du menu hamburger de l'Accueil (nexus-menu-accueil.js) absents du registre de navigation : repris dans la feuille « Menu » (PULSE-06, A).
// Ils sont lus dans NexusMenuAccueil (source unique) : aucun lien n'est recopié ici, donc aucune dérive possible.
let nexusAccesGestion = { terrain: [], poste: null };
async function nexusChargerAccesGestion() {
  try {
    if (!window.NexusMenuAccueil) await nexusChargerScript('nexus-menu-accueil.js');
    const N = window.NexusNavigation, MA = window.NexusMenuAccueil; if (!MA || !N) return;
    const gs = MA.groupes({ estNiveauManager: true, enService: false, roleDuJour: 'manager', receptionApplicable: true, fdjApplicable: false, pointageActif: false });
    const toutes = gs.flatMap(g => g.entrees).filter(e => e.href && e.href !== '#' && !N.parHref(String(e.href).split('?')[0]));
    nexusAccesGestion = {
      terrain: toutes.filter(e => e.code === 'jaugeage' || e.code === 'index'),
      poste: toutes.find(e => e.code === 'changer_poste') || null,
    };
  } catch (e) { /* la feuille garde ses entrées du registre */ }
}
// PULSE-06 (D) : marges de la barre mobile. En vue mobile forcée sur un ordinateur, le contenu est dans un conteneur plus étroit que la fenêtre
// (ex. .app{max-width:520px} centré) : la barre prend sa largeur et sa position. Sur un vrai téléphone le conteneur occupe la fenêtre : marges nulles,
// barre pleine largeur (les zones de sécurité iOS restent portées par env(safe-area-inset-*)). Fonction pure, éprouvée sans navigateur.
function nexusBarreMarges(largeurFenetre, rectConteneur) {
  if (!rectConteneur || !(rectConteneur.width > 0) || !(largeurFenetre > 0)) return { gauche: 0, droite: 0 };
  const gauche = Math.max(0, Math.round(rectConteneur.left)), droite = Math.max(0, Math.round(largeurFenetre - rectConteneur.right));
  if (gauche + droite < 2) return { gauche: 0, droite: 0 };      // conteneur = fenêtre (téléphone) : pleine largeur
  return { gauche, droite };
}
function nexusAlignerBarreMobile() {
  const c = document.querySelector('.app');
  const m = nexusBarreMarges(document.documentElement.clientWidth, c ? c.getBoundingClientRect() : null);
  document.documentElement.style.setProperty('--nx-barre-gauche', m.gauche + 'px');
  document.documentElement.style.setProperty('--nx-barre-droite', m.droite + 'px');
}
async function nexusInstallerBarreMobile() {
  try {
    if (document.getElementById('nexus-barre-mobile')) return;
    if (!window.NexusNavigation) await nexusChargerScript('nexus-navigation.js');
    const page = window.location.pathname.split('/').pop() || 'index.html';
    if (!nexusBarreMobileVisible(page, window.NexusNavigation)) return;
    if (typeof NexusForfait === 'undefined') await nexusChargerScript('nexus-forfait.js');
    let forfait = null;
    if (nexusEmployeMenu && nexusEmployeMenu.site_id) forfait = await nexusForfaitDuMenu(nexusEmployeMenu.site_id);
    const entrees = nexusBarreMobileEntrees(window.NexusNavigation, forfait, (f) => NexusForfait.estProfessional(f));
    await nexusChargerAccesGestion();
    const style = document.createElement('style');
    style.textContent = `
    #nexus-barre-mobile{position:fixed; left:var(--nx-barre-gauche,0px); right:var(--nx-barre-droite,0px); bottom:0; z-index:8000; display:flex; background:var(--panel,#10161d); border-top:1px solid var(--hairline,#26303b); padding-bottom:env(safe-area-inset-bottom);}
    #nexus-barre-mobile a,#nexus-barre-mobile button{flex:1; min-width:0; min-height:56px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; border:0; background:none; color:var(--text-mid,#8A96A5); font:inherit; font-size:11px; text-decoration:none; cursor:pointer;}
    #nexus-barre-mobile .nx-bm-emoji{font-size:18px; line-height:1;}
    #nexus-barre-mobile [aria-current="page"]{color:var(--cyan,#4fc3d9); font-weight:600;}
    #nexus-barre-mobile [aria-disabled="true"]{opacity:.45; cursor:not-allowed;}
    #nexus-barre-mobile button{position:relative;}
    #nexus-barre-mobile .nx-bm-pastille{display:none; position:absolute; top:6px; left:calc(50% + 8px); width:9px; height:9px; border-radius:50%; background:var(--red,#e5484d); border:2px solid var(--panel,#0b0f14);}
    #nexus-barre-mobile :focus-visible{outline:2px solid var(--cyan,#4fc3d9); outline-offset:-3px;}
    body.nexus-barre-mobile{padding-bottom:calc(64px + env(safe-area-inset-bottom));}
    /* Recette du 13/12 (F4) : le bouton « Vue bureau » restait sous la barre (z-index 80 contre 8000). Au-dessus d'elle, jamais recouvert. */
    body.nexus-barre-mobile .nexus-vue-bureau-flottant{bottom:calc(64px + env(safe-area-inset-bottom) + 12px); z-index:8100; right:calc(var(--nx-barre-droite,0px) + 18px);}`;
    document.head.appendChild(style);
    const nav = document.createElement('nav'); nav.id = 'nexus-barre-mobile'; nav.setAttribute('aria-label', 'Navigation principale');
    entrees.forEach(e => {
      const a = document.createElement(e.verrouille ? 'button' : 'a');
      if (e.verrouille) { a.type = 'button'; a.setAttribute('aria-disabled', 'true'); a.setAttribute('aria-label', e.libelle + ' : ' + NEXUS_MENTION_FORFAIT); a.addEventListener('click', (ev) => { ev.preventDefault(); nexusMontrerToastForfait(); }); }
      else { a.href = e.href; if (e.href === page) a.setAttribute('aria-current', 'page'); }
      const em = document.createElement('span'); em.className = 'nx-bm-emoji'; em.setAttribute('aria-hidden', 'true');
      if (window.NexusIcones) em.innerHTML = window.NexusIcones.img(e.icone, 22, { decoratif: true, ancien: '' }); // icônes du registre, jamais d'emoji fonctionnel
      const lb = document.createElement('span'); lb.textContent = e.libelle;
      a.appendChild(em); a.appendChild(lb); nav.appendChild(a);
    });
    const menu = document.createElement('button'); menu.type = 'button'; menu.setAttribute('aria-haspopup', 'dialog');
    const me = document.createElement('span'); me.className = 'nx-bm-emoji'; me.setAttribute('aria-hidden', 'true');
    me.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22" focusable="false"><path d="M4 6h14M4 11h14M4 16h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const ml = document.createElement('span'); ml.textContent = 'Menu'; menu.appendChild(me); menu.appendChild(ml);
    menu.addEventListener('click', () => nexusOuvrirMenuMobile(forfait));
    // PULSE-06 (C) : l'alerte d'import Decenium (rappel système, seulement quand une intervention est nécessaire) vit désormais ici : pastille sur « Menu » + ligne dans la feuille.
    const pastille = document.createElement('span'); pastille.className = 'nx-bm-pastille'; pastille.setAttribute('aria-hidden', 'true'); menu.appendChild(pastille);
    const majPastille = () => { const r = window.NEXUS_IMPORT_RAPPEL; pastille.style.display = r ? 'block' : 'none'; menu.setAttribute('aria-label', r ? 'Menu : ' + r.texte : 'Menu'); };
    majPastille(); window.addEventListener('nexus:import-decenium', majPastille);
    nav.appendChild(menu);
    document.body.appendChild(nav); document.body.classList.add('nexus-barre-mobile');
    nexusAlignerBarreMobile(); window.addEventListener('resize', nexusAlignerBarreMobile); window.addEventListener('orientationchange', nexusAlignerBarreMobile);
  } catch (err) { /* barre indisponible : la page reste utilisable */ }
}
// Feuille « Menu » : toutes les catégories du registre, mêmes verrous que le menu bureau. Nœuds DOM seulement.
function nexusOuvrirMenuMobile(forfait) {
  if (document.getElementById('nexus-menu-mobile')) return;
  const N = window.NexusNavigation; if (!N) return;
  const retour = document.activeElement;
  const fond = document.createElement('div'); fond.id = 'nexus-menu-mobile'; fond.setAttribute('role', 'dialog'); fond.setAttribute('aria-modal', 'true'); fond.setAttribute('aria-label', 'Menu NEXUS');
  fond.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg,#0b0f14);color:var(--text,#fff);overflow:auto;padding:12px 16px calc(24px + env(safe-area-inset-bottom));';
  const tete = document.createElement('div'); tete.style.cssText = 'display:flex;align-items:center;justify-content:space-between;min-height:48px;';
  const titre = document.createElement('strong'); titre.textContent = 'Menu';
  const fermer = document.createElement('button'); fermer.type = 'button'; fermer.textContent = 'Fermer'; fermer.setAttribute('aria-label', 'Fermer le menu'); fermer.style.cssText = 'min-height:44px;min-width:44px;border:0;background:none;color:inherit;font:inherit;cursor:pointer;';
  tete.appendChild(titre); tete.appendChild(fermer); fond.appendChild(tete);
  const verrouilles = nexusHrefsAVerrouiller(N.MODULES.map(m => m.href), (h) => N.parHref(h), forfait, (f) => NexusForfait.estProfessional(f));
  const recherche = document.createElement('button'); recherche.type = 'button'; recherche.textContent = 'Rechercher un module'; recherche.style.cssText = 'width:100%;min-height:48px;margin:8px 0 4px;border:1px solid var(--hairline,#26303b);border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;padding:0 12px;cursor:pointer;';
  recherche.addEventListener('click', () => { fermerMenu(false); nexusOuvrirRecherche(); });
  fond.appendChild(recherche);
  if (window.NEXUS_IMPORT_RAPPEL) {
    const imp = document.createElement('a'); imp.id = 'nexus-menu-import'; imp.setAttribute('role', 'status'); imp.href = 'NEXUS-Parametres-Rappels-v1.html';
    imp.textContent = '● ' + window.NEXUS_IMPORT_RAPPEL.texte;
    imp.style.cssText = 'display:flex;align-items:center;min-height:48px;margin:4px 0;padding:0 12px;border:1px solid var(--red,#e5484d);border-radius:10px;color:var(--red,#e5484d);text-decoration:none;font:inherit;';
    fond.appendChild(imp);
  }
  // Bascule vue bureau / vue mobile : une ligne du bloc « Affichage » (REV-0). Les pages gelées gardent le bouton à part, comme avant.
  if (nexusPageGeleeVue()) {
    const bascule = document.createElement('button'); bascule.type = 'button'; bascule.id = 'nexus-menu-vue-bureau';
    bascule.textContent = nexusEstVueBureau() ? 'Passer en vue mobile' : 'Passer en vue bureau';
    bascule.style.cssText = 'width:100%;min-height:48px;margin:4px 0;border:1px solid var(--hairline,#26303b);border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;padding:0 12px;cursor:pointer;';
    bascule.addEventListener('click', nexusBasculerVueBureau);
    fond.appendChild(bascule);
  }
  const selecteurHtml = nexusSelecteurThemeHtml();
  if (selecteurHtml) { const zone = document.createElement('div'); zone.innerHTML = selecteurHtml; const bloc = zone.firstChild; fond.appendChild(bloc); nexusBrancherAffichage(bloc); }
  // PULSE-06 (A) : le menu hamburger de l'accueil n'existe plus pour la gestion. Ce que la feuille ne couvrait pas (accès hors registre)
  // y est : Jaugeage et Relevés d'index (« Terrain »), Changer de poste, Se déconnecter. Mêmes liens que le menu hamburger (NexusMenuAccueil).
  const styleLigne = 'display:flex;align-items:center;width:100%;min-height:48px;padding:0 4px;border:0;border-top:1px solid var(--hairline,#26303b);background:none;color:inherit;font:inherit;text-align:left;text-decoration:none;cursor:pointer;';
  if (nexusAccesGestion.terrain.length) {
    const hTerrain = document.createElement('div'); hTerrain.textContent = 'Terrain'; hTerrain.style.cssText = 'font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65;margin:16px 0 4px;'; fond.appendChild(hTerrain);
    nexusAccesGestion.terrain.forEach(e => { const a = document.createElement('a'); a.href = e.href; a.textContent = e.libelle; a.setAttribute('data-acces', e.code); a.style.cssText = styleLigne; fond.appendChild(a); });
  }
  N.groupesMenu(nexusEmployeMenu).forEach(g => {
    const h = document.createElement('div'); h.textContent = g.nom; h.style.cssText = 'font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65;margin:16px 0 4px;'; fond.appendChild(h);
    g.items.forEach(it => {
      const lock = verrouilles.indexOf(it.href) !== -1;
      const a = document.createElement(lock ? 'button' : 'a'); a.textContent = it.label;
      a.style.cssText = 'display:flex;align-items:center;width:100%;min-height:48px;padding:0 4px;border:0;border-top:1px solid var(--hairline,#26303b);background:none;color:inherit;font:inherit;text-align:left;text-decoration:none;cursor:pointer;';
      if (lock) { a.type = 'button'; a.setAttribute('aria-disabled', 'true'); a.style.opacity = '.45'; a.setAttribute('aria-label', it.label + ' : ' + NEXUS_MENTION_FORFAIT); a.addEventListener('click', () => nexusMontrerToastForfait()); }
      else a.href = it.href;
      fond.appendChild(a);
    });
  });
  const hCompte = document.createElement('div'); hCompte.textContent = 'Mon compte'; hCompte.style.cssText = 'font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65;margin:16px 0 4px;'; fond.appendChild(hCompte);
  if (nexusAccesGestion.poste) { const poste = document.createElement('a'); poste.href = nexusAccesGestion.poste.href; poste.textContent = nexusAccesGestion.poste.libelle; poste.setAttribute('data-acces', 'changer_poste'); poste.style.cssText = styleLigne; fond.appendChild(poste); }
  const sortie = document.createElement('button'); sortie.type = 'button'; sortie.textContent = 'Se déconnecter'; sortie.setAttribute('data-acces', 'deconnexion'); sortie.style.cssText = styleLigne;
  sortie.addEventListener('click', () => { if (typeof nexusLogout === 'function') nexusLogout(); });
  fond.appendChild(sortie);
  function fermerMenu(rendreFocus) { document.removeEventListener('keydown', clavier, true); if (fond.parentNode) fond.parentNode.removeChild(fond); if (rendreFocus && retour && retour.focus) retour.focus(); }
  function clavier(ev) { if (ev.key === 'Escape') { ev.preventDefault(); fermerMenu(true); } }
  fermer.addEventListener('click', () => fermerMenu(true));
  document.addEventListener('keydown', clavier, true);
  document.body.appendChild(fond); fermer.focus();
}
function nexusInitVueBureau() {
  const style = document.createElement('style');
  style.textContent = NEXUS_DESKTOP_CSS;
  document.head.appendChild(style);
  const styleRecherche = document.createElement('style');
  styleRecherche.textContent = '.nexus-sb-recherche{min-width:32px; min-height:32px; border:0; border-radius:8px; background:transparent; color:inherit; cursor:pointer; font-size:15px;} .nexus-sb-recherche:focus-visible{outline:2px solid var(--cyan,#4fc3d9);} body.pulse-gestion .nexus-sb-recherche{display:none;}';
  document.head.appendChild(styleRecherche);
  const styleAccordeon = document.createElement('style');
  styleAccordeon.textContent = `
  .nexus-sidebar-groupe-bouton{display:flex; width:100%; box-sizing:border-box; align-items:center; justify-content:space-between; min-height:32px; border:0; background:none; cursor:pointer; text-align:left;}
  .nexus-sidebar-groupe-bouton:hover{color:#EDF1F5;}
  .nexus-sidebar-groupe-bouton:focus-visible{outline:2px solid #4fc3d9; outline-offset:-2px;}
  .nexus-sb-chevron{font-size:10px; transition:rotate .18s ease;}
  .nexus-sidebar-groupe-bouton[aria-expanded="false"] .nexus-sb-chevron{rotate:-90deg;}
  .nexus-sidebar-items[hidden]{display:none;}
  body.nexus-menu-rail .nexus-sidebar-items[hidden]{display:block;}
  body.nexus-menu-rail .nexus-sidebar-groupe-bouton{display:block; min-height:0; pointer-events:none;}
  body.nexus-menu-rail .nexus-sb-chevron{display:none;}
  .nexus-sidebar-verrou{opacity:.45; cursor:not-allowed;}
  #nexus-sb-toast{position:fixed; left:50%; bottom:24px; translate:-50% 12px; z-index:9100; padding:10px 16px; border-radius:10px; background:#1b2430; color:#fff; font-size:13px; opacity:0; pointer-events:none; transition:opacity .2s ease, translate .2s ease;}
  #nexus-sb-toast.show{opacity:1; translate:-50% 0;}
  @media (prefers-reduced-motion: reduce){.nexus-sb-chevron,#nexus-sb-toast{transition:none;}}`;
  document.head.appendChild(styleAccordeon);

  if (nexusEstVueBureau()) {
    document.body.classList.add('nexus-desktop');
    const sidebar = document.createElement('div');
    sidebar.className = 'nexus-sidebar';
    sidebar.id = 'nexus-sidebar-principal';
    // Lot GARDE-GESTION-EMPLOYE-20261124 : le menu suit le rôle réel. Avant de le connaître, seul « Accueil » est offert ;
    // un employé (ou une erreur de lecture) reçoit la liste de l'Accueil, jamais les écrans de gestion.
    sidebar.innerHTML = nexusConstruireSidebarHTML([]);
    document.body.insertBefore(sidebar, document.body.firstChild);
    let estGestion = false;
    nexusRoleGestion().then((gestion) => { estGestion = gestion; return nexusGroupesPourRole(gestion); }).then((groupes) => {
      sidebar.innerHTML = nexusConstruireSidebarHTML(groupes);
      if (estGestion) nexusInstallerRechercheUniverselle(sidebar);
      nexusInstallerSelecteurTheme(sidebar);
      if (estGestion) nexusInstallerAccordeonSidebar(sidebar);
      nexusInstallerCurseurSidebar();
      nexusInstallerTooltipsSidebar();
      nexusInstallerReplisIconesSidebar();
      nexusInstallerLoupeSidebar();
      nexusInstallerPliMenuSidebar();
      nexusVerifierAlertesFdj();
      nexusVerifierAlerteAchats();
      if (estGestion) nexusAppliquerVerrousForfait(sidebar);
    });
  } else {
    // Recette du 14/12/2026 (décalage de mise en page 0,0091 sur Pulse) : le bouton flottant est posé APRÈS la barre mobile. Posé avant, il montait de
    // « bottom:18px » à « bottom:calc(64px + …) » quand la barre arrivait : un déplacement compté comme décalage. Il naît donc à sa place finale.
    const poserBoutonVueBureau = () => {
      const bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.className = 'nexus-vue-bureau-flottant';
      bouton.innerHTML = '🖥️ Vue bureau';
      bouton.addEventListener('click', nexusBasculerVueBureau);
      document.body.appendChild(bouton);
    };
    // REV-0 : le bouton flottant ne reste que là où aucune ligne « Vue bureau » du bloc « Affichage » n'est atteignable depuis la page. Il disparaît donc : (a) quand la barre
    // inférieure est posée (sa feuille « Menu » porte la ligne) ; (b) sur Pulse pour la gestion (profil et menu ☰ portent la ligne). Il reste pour un employé (aucune barre,
    // aucun profil sur Pulse), sur toutes les autres pages, et sur les quatre pages gelées. Preuve : test_rev0_vue_bureau_navigateur_20261229.js.
    let gestionPage = false;
    nexusRoleGestion().then((gestion) => { gestionPage = !!gestion; return gestion ? nexusInstallerBarreMobile() : null; }).catch(() => {}).then(() => {
      if (nexusBoutonFlottantInutile(!!document.getElementById('nexus-barre-mobile'), gestionPage)) return;
      poserBoutonVueBureau();
    });
  }
}

document.addEventListener('DOMContentLoaded', nexusInitVueBureau);
