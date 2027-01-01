/* SCRIPT DE MAQUETTE v3 (pas du code de production). Quatre rôles : ?ordre=actuel|variante pose data-ordre (l ordre est porté par le CSS) ; puis
   1. thème : ?theme=jour|nuit pose data-theme sur <html>, comme le fait nexus-theme.js (valeurs « jour » et « sombre ») ;
   2. état : ?etat=replie|deplie ouvre ou ferme les composants repliables (classe etat-deplie sur <html>, puis attribut open) ;
   3. barre latérale : reconstruit la navigation RÉELLE (registre nexus-navigation.js) avec le balisage de nexus-desktop.js.
   Aucune donnée, aucun réseau, aucun accès Supabase. */
(function () {
  var q = new URLSearchParams(location.search);
  var theme = q.get('theme') === 'jour' ? 'jour' : 'sombre';
  var etat = q.get('etat') === 'deplie' ? 'deplie' : 'replie';
  var cadre = q.get('cadre') || '';
  var ordre = q.get('ordre') === 'variante' ? 'variante' : 'actuel';
  var h = document.documentElement;
  h.setAttribute('data-theme', theme);
  if (etat === 'deplie') h.classList.add('etat-deplie');
  if (cadre) h.setAttribute('data-cadre', cadre);
  h.setAttribute('data-ordre', ordre);
  var RACINE = '../../../../../';
  function echapper(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  var SANS_ICONE = ['mod-objectifs-station']; /* absent de assets/icones/v2 : emplacement neutre (demande d icône dans le dossier) */
  function icone(item) {
    if (item.module && SANS_ICONE.indexOf(item.module) !== -1) return '<span class="icone-manquante" aria-hidden="true"></span>';
    if (item.module) return '<img src="' + RACINE + 'assets/icones/v2/' + item.module + '/' + item.module + '-24.svg" width="16" height="16" alt="" aria-hidden="true">';
    return '<span class="nexus-sidebar-emoji" style="font-size:15px;">' + (item.emoji || '•') + '</span>';
  }
  function barre() {
    var cible = document.getElementById('nexus-sidebar-principal');
    if (!cible) return;
    var groupes = (window.NexusNavigation && window.NexusNavigation.groupesMenu) ? window.NexusNavigation.groupesMenu() : [];
    var g = groupes.map(function (grp) {
      return '<div class="nexus-sidebar-group">' + echapper(grp.nom) + '</div>' + grp.items.map(function (it) {
        var actif = it.href === 'NEXUS-Cockpit-v2.html';
        return '<a class="nexus-sidebar-link' + (actif ? ' active' : '') + '" href="#"' + (actif ? ' aria-current="page"' : '') + '>' + icone(it) + '<span class="nexus-sidebar-titre">' + echapper(it.label) + '</span></a>';
      }).join('');
    }).join('');
    cible.innerHTML =
      '<a class="nexus-sidebar-brand" href="#"><img src="' + RACINE + 'assets/avatar/nexus-avatar-64.png" width="30" height="30" alt="NEXUS"><span>NEXUS</span></a>'
      + '<div class="nexus-sidebar-scroll"><a class="nexus-sidebar-link" href="#" style="margin-bottom:8px;"><img src="' + RACINE + 'assets/icones/v2/mod-accueil/mod-accueil-24.svg" width="16" height="16" alt="" aria-hidden="true"><span class="nexus-sidebar-titre">Pulse</span></a>' + g + '</div>'
      + '<div class="nexus-sidebar-foot"><button type="button" class="nexus-sidebar-toggle">📱 Repasser en vue mobile</button></div>';
  }
  /* marges de la barre mobile : même règle que nexusBarreMarges (conteneur plus étroit que la fenêtre) */
  function aligner() {
    var c = document.querySelector('.cockpit-cadre'); if (!c || document.body.classList.contains('nexus-desktop')) return;
    var r = c.getBoundingClientRect(), w = document.documentElement.clientWidth, g = Math.max(0, Math.round(r.left)), d = Math.max(0, Math.round(w - r.right));
    if (g + d < 2) { g = 0; d = 0; }
    h.style.setProperty('--nx-barre-gauche', g + 'px'); h.style.setProperty('--nx-barre-droite', d + 'px');
  }
  document.addEventListener('DOMContentLoaded', function () {
    barre(); aligner(); window.addEventListener('resize', aligner);
    if (etat === 'deplie') {
      document.querySelectorAll('details[data-deplie]').forEach(function (d) { d.open = true; });
      document.querySelectorAll('[data-axe-ouvert]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
      document.querySelectorAll('.panneau-axe[data-axe-ouvert]').forEach(function (p) { p.hidden = false; });
      var p = document.querySelector('[popover][data-deplie]');
      if (p && p.showPopover) { try { p.showPopover(); } catch (e) {} }
    }
    document.querySelectorAll('button[data-axe]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ouvert = b.getAttribute('aria-expanded') === 'true';
        document.querySelectorAll('button[data-axe]').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
        document.querySelectorAll('.panneau-axe').forEach(function (x) { x.hidden = true; });
        if (!ouvert) { b.setAttribute('aria-expanded', 'true'); var pn = document.getElementById(b.getAttribute('aria-controls')); if (pn) pn.hidden = false; }
      });
    });
  });
})();
