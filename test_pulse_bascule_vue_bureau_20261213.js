'use strict';
// Recette du 13/12 (F4, régression bloquante) : avec la barre inférieure, le bouton flottant « Vue bureau » était recouvert
// (z-index 80, bottom 18 px, contre la barre : z-index 8000, bottom 0). La bascule doit être atteignable par au moins deux chemins.
const assert = require('assert');
const fs = require('fs');
const lire = f => fs.readFileSync(f, 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const D = lire('nexus-desktop.js'), APP = lire('NEXUS-App-v1.html');

// ---- géométrie : on lit les nombres dans le code, on compare les rectangles ----
function geometrie(src) {
  const barre = /#nexus-barre-mobile\{[^}]*z-index:(\d+)/.exec(src);
  const hauteurBarre = Number(/body\.nexus-barre-mobile\{padding-bottom:calc\((\d+)px/.exec(src)[1]);
  const flottantBase = /\.nexus-vue-bureau-flottant\{\s*display:flex;[^}]*bottom:(\d+)px;\s*z-index:(\d+)/.exec(src);
  const relevee = /body\.nexus-barre-mobile \.nexus-vue-bureau-flottant\{bottom:calc\((\d+)px \+ env\(safe-area-inset-bottom\) \+ (\d+)px\);\s*z-index:(\d+)/.exec(src);
  return {
    zBarre: Number(barre[1]), hauteurBarre,
    bottomBase: Number(flottantBase[1]), zBase: Number(flottantBase[2]),
    bottomAvecBarre: relevee ? Number(relevee[1]) + Number(relevee[2]) : null, zAvecBarre: relevee ? Number(relevee[3]) : null,
  };
}
const HAUTEUR_FENETRE = 800, HAUTEUR_BOUTON = 40;
function recouvert(g, avecRegleBarre) {
  const bottom = avecRegleBarre && g.bottomAvecBarre != null ? g.bottomAvecBarre : g.bottomBase;
  const z = avecRegleBarre && g.zAvecBarre != null ? g.zAvecBarre : g.zBase;
  const boutonHaut = HAUTEUR_FENETRE - bottom - HAUTEUR_BOUTON, boutonBas = HAUTEUR_FENETRE - bottom;
  const barreHaut = HAUTEUR_FENETRE - g.hauteurBarre;
  const chevauche = boutonBas > barreHaut;                  // les deux rectangles se recouvrent
  return chevauche && z <= g.zBarre;                         // et la barre est au-dessus : le bouton est inatteignable
}
const g = geometrie(D);
ok(g.zBarre === 8000 && g.hauteurBarre === 64 && g.bottomBase === 18 && g.zBase === 80, 'les valeurs d\'origine : barre z 8000 sur 64 px, bouton bottom 18 px z 80');
ok(recouvert(g, false) === true, 'sans la règle de correction : le bouton est recouvert par la barre (le défaut de la recette)');
ok(recouvert(g, true) === false, 'avec la barre installée : le bouton flottant n\'est pas recouvert (rectangle au-dessus de la barre)');
ok(g.bottomAvecBarre >= g.hauteurBarre && g.zAvecBarre > g.zBarre, 'bottom = hauteur de la barre + marge, z-index supérieur à celui de la barre');
const bar = /nexus-barre-mobile \.nexus-vue-bureau-flottant\{[^}]*\}/.exec(D);
ok(bar && /safe-area-inset-bottom/.test(bar[0]), 'la règle suit la zone sûre de l\'écran, comme la barre');
ok(D.indexOf(bar[0]) > D.indexOf('#nexus-barre-mobile{position:fixed'), 'la règle est posée avec le style de la barre : elle n\'existe que si la barre est installée');
// MUTANT « bouton recouvert » : on enlève la règle, la géométrie le voit.
const mutant = D.replace(/\n\s*\/\* Recette du 13\/12 \(F4\)[\s\S]*?z-index:8100;[^}]*\}/, '');
ok(!/nexus-barre-mobile \.nexus-vue-bureau-flottant/.test(mutant) && recouvert(geometrie(mutant), true) === true, 'mutant « bouton recouvert » : détecté');
// MUTANT « z-index insuffisant »
const mutantZ = D.replace('z-index:8100;', 'z-index:100;');
ok(recouvert({ ...geometrie(mutantZ), bottomAvecBarre: 20 }, true) === true, 'mutant « bouton au ras de la barre sous son z-index » : détecté');

// ---- les chemins de bascule (REV-0 : la bascule est une ligne du bloc « Affichage » ; le bouton flottant reste là où aucune ligne n'est atteignable) ----
const T = lire('nexus-theme.js');
ok(/bouton\.className = 'nexus-vue-bureau-flottant'/.test(D) && /bouton\.addEventListener\('click', nexusBasculerVueBureau\)/.test(D), 'chemin 1 : le bouton flottant existe encore, branché sur nexusBasculerVueBureau (employé, pages sans barre, pages gelées)');
const feuille = D.slice(D.indexOf('function nexusOuvrirMenuMobile'), D.indexOf('function nexusInitVueBureau'));
ok(/menuHtml\(\{ vue: true \}\)/.test(D) && /nexusSelecteurThemeHtml\(\)/.test(feuille), 'chemin 2 : la feuille « Menu » de la barre inférieure porte la ligne de bascule dans le bloc « Affichage » (même fonction)');
ok(/data-vue-bascule/.test(T) && /root\.nexusBasculerVueBureau\(\)/.test(T) && /Vue ' \+ vers/.test(T), 'la ligne dit où l\'on va (« Vue bureau » ou « Vue mobile ») et appelle la fonction de bascule');
ok(/menuHtml\(\{ vue: true \}\); NexusTheme\.brancherMenu\(aff\)/.test(APP) && /NexusMenuAccueil\.html\(gs\) \+ \(typeof NexusTheme !== 'undefined' \? NexusTheme\.menuHtml\(\{ vue: true \}\)/.test(APP), 'chemin 3 : le profil de Pulse (« Apparence ») et le menu ☰ portent la ligne dans le bloc');
ok(!/pulseVueBureau/.test(APP), 'plus d\'entrée à part dans les liens du profil');
const profil = APP.slice(APP.indexOf('<details class="pulse-tech"'), APP.indexOf('</details>', APP.indexOf('<details class="pulse-tech"')));
ok(/pulseAffichage/.test(profil) && /pulseDeconnexion/.test(profil), 'le bloc « Affichage » est dans le menu du profil, à côté de « Se déconnecter »');
ok((D.match(/function nexusBasculerVueBureau/g) || []).length === 1 && !/localStorage\.setItem\('nexus_vue_bureau'/.test(feuille + APP + T), 'aucun nouveau mécanisme : une seule fonction de bascule');
ok(feuille.includes('nexusSelecteurThemeHtml') && /nexusPageGeleeVue\(\)/.test(feuille), 'la feuille garde le bouton à part sur les pages gelées seulement');
console.log(n + ' épreuves OK');
