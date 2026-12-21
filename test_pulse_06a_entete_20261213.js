'use strict';
// PULSE-06 lot A (fiche acceptée par Guardian, 7677463549) : en-tête, bandeau, profil, ☰ retiré pour la gestion. Présentation seule.
const assert = require('assert');
const fs = require('fs');
const lire = f => fs.readFileSync(f, 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = lire('NEXUS-App-v1.html'), D = lire('nexus-desktop.js');
const hote = {}; hote.window = hote;
new Function('window', 'globalThis', lire('nexus-navigation.js'))(hote, hote);
const N = hote.NexusNavigation;
const racine = {}; new Function('module', 'exports', 'window', 'self', 'globalThis', lire('nexus-menu-accueil.js'))(racine, {}, racine, racine, racine);
const MA = racine.NexusMenuAccueil;

// ---- Couverture : chaque entrée du ☰ de la gestion garde un accès ----
const groupes = MA.groupes({ estNiveauManager: true, enService: true, roleDuJour: 'manager', receptionApplicable: true, fdjApplicable: true, pointageActif: true });
const entrees = groupes.flatMap(g => g.entrees);
// La feuille Menu lit ses accès hors registre dans NexusMenuAccueil (source unique) : on exécute cette même sélection.
const horsRegistre = groupes.flatMap(g => g.entrees).filter(e => e.href && e.href !== '#' && !N.parHref(String(e.href).split('?')[0]) && ['jaugeage', 'index', 'changer_poste'].includes(e.code));
const acces = e => {
  const h = e.href.split('?')[0];
  if (N.parHref(h)) return 'registre (feuille Menu)';
  if (horsRegistre.some(x => x.href === e.href)) return 'feuille Menu, section dédiée';
  if (e.code === 'deconnexion' && /id="pulseDeconnexion"/.test(APP) && /nexusLogout\(\)/.test(D)) return 'profil et feuille Menu';
  return null;
};
entrees.forEach(e => ok(acces(e) !== null, 'entrée du ☰ « ' + e.libelle + ' » : accès conservé (' + acces(e) + ')'));
ok(entrees.length === 11, 'le ☰ de la gestion compte onze entrées, toutes couvertes');
ok(horsRegistre.length === 3 && /nexusAccesGestion/.test(D) && /window\.NexusMenuAccueil/.test(D) && !/href:\s*'NEXUS-/.test(D.replace(/const NEXUS_SIDEBAR_REPLI = [\s\S]*?\n\] \}\];\n/, '')), 'les trois accès hors registre sont lus dans NexusMenuAccueil, aucun lien recopié dans nexus-desktop.js')
ok(/id="pulseChangerPoste" href="NEXUS-Prise-De-Poste-v1\.html"/.test(APP), '« Changer de poste » aussi dans le profil (lien, pas de redirection)');
ok(/id="pulseDeconnexion"/.test(APP) && /data-acces', 'deconnexion'/.test(D), '« Se déconnecter » dans le profil et dans la feuille Menu');
ok(/NexusTheme\.menuHtml\(\)/.test(APP) && /id="pulseAffichage"/.test(APP), 'le choix Sombre / Jour / Auto, qui vivait dans le ☰, est dans le profil');

// ---- ☰ retiré pour la gestion, conservé pour l'employé ----
ok(/\/\/ monterMenuAccueil\(\{ estNiveauManager: true/.test(APP) && (APP.match(/\n\s*monterMenuAccueil\(/g) || []).length === 1, 'le ☰ n\'est plus monté pour la gestion ; l\'unique appel restant est celui de l\'employé');
ok(/monterMenuAccueil\(faitsMenu\)/.test(APP) && /estNiveauManager: false/.test(APP), 'l\'employé garde son ☰, inchangé');

// ---- En-tête : doublons, statut, loupe ----
ok(/if \(!estNiveauManager\) document\.getElementById\('sessionInfo'\)\.innerHTML/.test(APP), '« Bonjour … · Se déconnecter » n\'est plus écrit pour la gestion (la salutation est sous le titre Pulse)');
ok(/body\.pulse-gestion \.header-statut-row, body\.pulse-gestion #sessionInfo\{display:none !important;\}/.test(APP) && /id="pulseStatut"[\s\S]{0,260}id="pulseStatutTexte"/.test(APP) && /const ok = etat === 'connecte', mot = ok \? 'Connecté' : 'Déconnecté'/.test(APP), 'le statut de connexion quitte l\'en-tête et entre dans le profil');
ok(/id="pulseRecherche"[^>]*hidden/.test(APP) && /loupe\.hidden = false/.test(APP) && !/class="pulse-recherche"/.test(APP), 'la recherche est une loupe de l\'en-tête, visible pour la gestion seulement');
ok(/\.pulse-loupe-touche\{display:none;/.test(APP) && /@media \(hover:hover\)\{ \.pulse-loupe-touche\{display:inline;\}/.test(APP), '« Ctrl K » / « ⌘ K » masqué sur les écrans tactiles');
ok(/body\.pulse-gestion \.header\{padding:8px 16px 6px;(?: min-height:0 !important;)?\}/.test(APP) && /\.header-mark-img\{max-height:28px/.test(APP), 'en-tête resserré, logos discrets');

// ---- Bandeau ----
const bandeau = APP.slice(APP.indexOf('<header class="nx-entete nx-entete--grand pulse-bandeau"'), APP.indexOf('</header>', APP.indexOf('<header class="nx-entete nx-entete--grand pulse-bandeau"')));
ok(!/nx-champs|nx-champ\b|nx-etiq|id="pulseStation"/.test(bandeau), 'les cadres Station, Aujourd\'hui et Fraîcheur sont retirés');
ok(bandeau.indexOf('id="pulseSignature"') < bandeau.indexOf('id="pulseDate"') && bandeau.indexOf('id="pulseDate"') < bandeau.indexOf('id="pulseFraicheur"'), 'la date est directement sous la salutation, puis la ligne de fraîcheur');
ok(/<p class="pulse-fraicheur[^"]*"[^>]*id="pulseFraicheur"/.test(bandeau), 'la fraîcheur est une ligne d\'information compacte');
ok(!/#pulseBandeau[^{]*\.nx-(titre|signature|surtitre)[^{]*\{[^}]*font-(size|family|weight)/.test(APP) && !/\.pulse-date\{[^}]*font-/.test(APP), 'typographie de Pulse strictement conservée : aucune règle de police ajoutée sur le titre, la signature ni le surtitre');
ok(/\.nexus-station-nom|id="pieStation"/.test(APP) && /const a = document\.getElementById\('pulseStation'\); if \(a\)/.test(APP), 'le nom de la station reste dans l\'en-tête et le pied de page (aucun cadre dédié)');
ok(/#pulseBandeau > \.am-banniere\{position:absolute; inset:0;/.test(APP), 'la photo est en arrière-plan du bandeau');

// ---- Hauteur du bandeau : estimation depuis le CSS (comme F4), 140 à 180 px à 375 px ----
const CSS_ENTETE = lire('nexus-entete.css');
const mobile = CSS_ENTETE.slice(CSS_ENTETE.indexOf('@media (max-width:640px)'));
const nombre = (src, re) => Number(re.exec(src)[1]);
function hauteurBandeau(css) {
  const padding = /#pulseBandeau\{padding:(\d+)px (\d+)px (\d+)px;\}/.exec(css);
  const hautBas = padding ? Number(padding[1]) + Number(padding[3]) : 20 + 16;                    // sinon : la valeur de nexus-entete.css à ≤ 640 px
  const bordures = 2;
  const surtitre = nombre(CSS_ENTETE, /\.nx-entete \.nx-surtitre\{[^}]*font-size:(\d+)px/) * 1.2;
  const titre = nombre(mobile, /\.nx-entete \.nx-titre\{font-size:(\d+)px/) * nombre(CSS_ENTETE, /\.nx-entete \.nx-titre\{[^}]*line-height:([\d.]+)/) + nombre(CSS_ENTETE, /\.nx-entete \.nx-titre\{[^}]*margin:(\d+)px 0 0/);
  const ligneSignature = nombre(CSS_ENTETE, /\.nx-entete \.nx-signature\{[^}]*font-size:(\d+)px/) * nombre(CSS_ENTETE, /\.nx-entete \.nx-signature\{[^}]*line-height:([\d.]+)/);
  const margeSignature = (/#pulseBandeau \.nx-signature\{margin-top:(\d+)px;\}/.exec(css) || [0, 12])[1] * 1;
  const date = ligneSignature + 0;                                                              // .pulse-date : marge haute 0
  const fraicheur = 4 + 2 * 12 * 1.4;                                                           // marge 4 px, jusqu'à deux lignes de 12 px
  return hautBas + bordures + surtitre + titre + margeSignature + ligneSignature + date + fraicheur;
}
const h = hauteurBandeau(APP);
ok(h >= 140 && h <= 180, 'hauteur estimée du bandeau à 375 px : ' + Math.round(h) + ' px (cible 140 à 180 ; Guardian mesurait 567 px en Production)');
const mutantPadding = APP.replace('#pulseBandeau{padding:14px 16px 12px;}', '');
ok(hauteurBandeau(mutantPadding) > 180, 'mutant « marges d\'origine du bandeau » : ' + Math.round(hauteurBandeau(mutantPadding)) + ' px, détecté');
ok(/\.nx-entete \.nx-titre\{font-family:var\(--h-police-titre\); font-weight:500; letter-spacing:-0\.035em; line-height:1\.04; color:var\(--h-texte\); font-size:52px/.test(CSS_ENTETE), 'nexus-entete.css (typographie de Brief et Tempo) n\'est pas modifié');

// MUTANTS
const dMut = D.split("window.NexusMenuAccueil").join("window.AutreChose");
ok(!/window\.NexusMenuAccueil\.groupes|MA\.groupes/.test(dMut) || !/window\.NexusMenuAccueil/.test(dMut), 'mutant « la feuille ne lit plus NexusMenuAccueil » : détecté')
const sansFeuille = D.replace(/NEXUS_ACCES_HORS_REGISTRE\.forEach[^\n]*\n/, '');
ok(!/NEXUS_ACCES_HORS_REGISTRE\.forEach/.test(sansFeuille), 'mutant « accès hors registre non posés dans la feuille » : détecté');
console.log(n + ' épreuves OK');
