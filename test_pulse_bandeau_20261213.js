// PULSE-02 : bandeau de Pulse (présentation seulement). Titre aux classes de Brief et Tempo, aucune règle de titre ajoutée,
// libellé « Pulse » dans le menu de gestion, routes et identifiants inchangés, nom de station du commerce courant, date de données du module partagé.
const fs = require('fs'), path = require('path'), assert = require('assert');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const app = lire('NEXUS-App-v1.html'), desk = lire('nexus-desktop.js'), ico = lire('nexus-icones.js'), brief = lire('NEXUS-Brief-v1.html');
let n = 0; const ok = m => { n++; console.log('OK ' + m); };

// 1. Mêmes classes de titre que Brief (variante standard), aucune classe ni règle de titre propre à Pulse.
assert(/<header class="nx-entete nx-entete--standard pulse-bandeau" id="pulseBandeau"/.test(app)); assert(/<h1 class="nx-titre nx-in"[^>]*>Pulse<\/h1>/.test(app));
// Brief porte nx-entete--direction (surcharge 56 px / 700 dans nexus-brief-zones.css), Tempo nx-entete--grand ; les deux partagent la classe de titre .nx-titre.
assert(/class="header nx-entete nx-entete--direction"/.test(brief) && /class="nx-titre nx-in"/.test(brief));
assert(/class="header nx-entete nx-entete--grand"/.test(lire('NEXUS-Tempo-v2.html')) && /nx-titre nx-in/.test(lire('NEXUS-Tempo-v2.html')));
ok('le titre Pulse porte .nx-titre, la classe de titre commune à Brief et Tempo, dans la variante standard de la feuille partagée');
const styleApp = (app.match(/<style[\s\S]*?<\/style>/g) || []).join('\n');
assert(!/\.nx-titre\s*[{,]/.test(styleApp) && !/\.pulse-titre|\.pulse-bandeau\s+\.nx-titre|\.pulse-bandeau\s+h1/.test(styleApp), 'aucune règle de titre ajoutée dans la page');
assert(!/font-family:[^;]*Manrope/.test(styleApp.split('PULSE-02')[1] || ''), 'aucune police de titre redéfinie');
ok('aucune règle de titre ajoutée dans la page');
assert(/href="nexus-entete\.css\?v=/.test(app) && /href="nexus-mouvement\.css\?v=/.test(app)); ok('la feuille partagée nexus-entete.css est chargée');

// 2. Le bandeau n'existe que dans la zone manager et gérant.
const i = app.indexOf('id="pulseBandeau"'); const avant = app.slice(0, i); const debut = avant.lastIndexOf('data-role="');
assert(avant.slice(debut, debut + 22) === 'data-role="manager" st', 'bandeau dans une zone data-role="manager"');
ok('le bandeau est dans la zone data-role="manager" (zone Employé intacte)');

// 3. Libellés visibles : Pulse pour la gestion ; routes, identifiants et fils employé inchangés.
assert(/<span class="nexus-sidebar-titre">Pulse<\/span>/.test(desk) && /title="Retour à Pulse"/.test(desk)); assert(!/>Accueil<\/span>/.test(desk));
assert(/'mod-accueil':\s+\{ libelle: 'Pulse' \}/.test(ico)); assert(/href="NEXUS-App-v1\.html"/.test(desk) && /mod-accueil/.test(desk));
['nexus-fil-debut-quart.js', 'nexus-fil-fin-quart.js', 'nexus-fil-caisse.js'].forEach(f => assert(/Quitter et revenir à l.{1,2}Accueil/.test(lire(f)), f + ' doit garder son libellé employé'));
assert(/Accueil/.test(lire('nexus-menu-accueil.js')), "le menu de l'employé garde son libellé");
ok('menu de gestion : Pulse ; route, identifiant mod-accueil, fils et menu employé inchangés');

// 4. Station du commerce courant, plus de nom codé en dur ; slogan promotionnel retiré pour la gestion ; date des données du module partagé.
assert(!/<footer>NEXUS · Vito Sainte-Marie Usine<\/footer>/.test(app) && /id="pieStation"/.test(app)); ok('pied de page : nom du commerce courant');
assert(/taglineRole'\); if \(t\) t\.style\.display = 'none'/.test(app)); ok('slogan promotionnel retiré pour manager et gérant');
assert(/NexusDateDonnees\.recente\(axes\)/.test(app) && /nexus-date-donnees\.js\?v=/.test(app)); assert(!/dateFinPaire[^\n]*sort\(\)/.test(app)); ok('la fraîcheur vient du module partagé, sans copie de la règle');
assert(/Fraîcheur inconnue/.test(app)); ok("repli « Fraîcheur inconnue » (jamais « à jour » sans date)");
// 5. Aucune lecture ajoutée : le bandeau ne contient aucun appel réseau.
const corps = app.slice(app.indexOf('function majBandeauPulse'), app.indexOf('function majBandeauPulse') + 1800);
assert(!/nexusClient|\.from\(|\.rpc\(|fetch\(/.test(corps)); ok('le bandeau ne lit rien : aucune lecture ajoutée');
console.log(n + ' épreuves OK');
