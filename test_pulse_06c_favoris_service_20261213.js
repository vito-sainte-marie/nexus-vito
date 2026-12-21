'use strict';
// PULSE-06 lot C (fiche acceptée) : favoris compacts, bouton de service réduit, Ma progression au profil, redondances retirées. Présentation seule.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8'), D = fs.readFileSync('nexus-desktop.js', 'utf8');
const regle = (sel, src) => { const e = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return [...(src || APP).matchAll(new RegExp('^\\s*' + e + '\\{([^}]*)\\}', 'gm'))].map(x => x[1]).join(';'); };

// ---- Favoris ----
const min = Number(/#outilsGrid\{grid-template-columns:repeat\(auto-fill, minmax\((\d+)px, 1fr\)\)/.exec(APP)[1]);
const colonnes = (w) => Math.floor((w - 40 + 8) / (min + 8));   // marge de page 20 px de chaque côté, écart 8 px
[[375, 3], [390, 3], [430, 4], [320, 3]].forEach(([w, a]) => ok(colonnes(w) === a, 'favoris à ' + w + ' px : ' + colonnes(w) + ' colonnes (3 à 4 attendues sur téléphone)'));
const carte = regle('#outilsGrid .outil-card'), icone = regle('#outilsGrid .outil-card .outil-icon');
ok(/min-height:88px/.test(carte) && Number(/min-height:(\d+)px/.exec(carte)[1]) >= 44, 'zone tactile : 88 px de haut, 44 px exigés');
ok(/width:40px; height:40px/.test(icone), 'icône compacte de 40 px (registre officiel, iconeRaccourciHTML inchangé)');
ok(/\.outil-desc\{position:absolute;[^}]*clip:rect/.test(APP.replace(/\s+/g, ' ').replace('#outilsGrid .outil-card .outil-desc{', '.outil-desc{')) , 'la description reste dans la page pour les lecteurs d\'écran, sans occuper de place');
const vide = regle('#outilsGrid .outil-card.outil-vide-carte');
ok(/grid-column:1 \/ -1/.test(vide) && /min-height:56px/.test(vide), 'sans favori : bandeau compact pleine largeur');
ok(/href="' \+ LIEN_MES_FAVORIS \+ '"/.test(APP) && /Configurer mes favoris/.test(APP), 'le bandeau vide mène aux Paramètres (« Mes favoris »)');
ok(/NexusFavoris\.normaliser\(favorisIds/.test(APP) && /chargerFavorisHome\(/.test(APP) && /Vos favoris sont indisponibles/.test(APP), 'lecture, persistance et état d\'erreur des favoris inchangés');
ok(/\.outil-icon\{width:72px/.test(APP), 'les icônes agrandies de la recette du 08/11 restent la règle de base (autres usages)');

// ---- Bouton de service ----
const service = regle('body:has(.am-marqueur) .ap-poste.am-poste');
ok(/height:auto; min-height:60px/.test(service) && Number(/min-height:(\d+)px/.exec(service)[1]) >= 56 && Number(/min-height:(\d+)px/.exec(service)[1]) <= 64, 'bouton de service : de 104 px à 60 px (cible 56 à 64), zone tactile conservée');
ok(/Commencer mon service<\/span>/.test(APP) && /Changer de rôle \/ refaire ma prise de poste/.test(APP) && /id="cheminService" href="NEXUS-Prise-De-Poste-v1\.html"/.test(APP), 'libellés et destination de la prise de poste inchangés (aucune règle touchée)');
// ---- Ma progression ----
ok(/id="pulseProgression" href="NEXUS-Progression-v1\.html">[\s\S]{0,200}<span class="pp-libelle">Ma progression<\/span>/.test(APP) && !/Ma progression et mes séries/.test(APP) && !/afficherMaProgressionManager|id="maProgressionManager"/.test(APP), '« Ma progression » : entrée du profil, plus de teaser sous le bouton de service');
ok(/id="maProgressionMini"/.test(APP), 'l\'employé garde son teaser Ma progression');

// ---- Redondances ----
ok(!/<a class="intention-demarrage"/.test(APP) && /data-brief-nexus="1">Voir tout dans Brief/.test(APP), '« Vous ne savez pas où commencer ? » retiré ; « Voir tout dans Brief → » reste');
ok(/id="plusBloc"/.test(APP) && /plusBloc\.style\.setProperty\('display', 'none', 'important'\)/.test(APP), '« Explorer NEXUS » n\'est plus affiché pour la gestion');
const hote = {}; hote.window = hote; new Function('window', 'globalThis', fs.readFileSync('nexus-navigation.js', 'utf8'))(hote, hote);
const N = hote.NexusNavigation;
const dansFeuille = new Set(N.groupesMenu().flatMap(g => g.items.map(i => i.href)));
// Les pages réservées au créateur (Admin Sites, Debug créateur) ne sont pas dans la feuille : elles restent atteignables par la recherche (loupe, ⌘ K, « Rechercher un module » de la feuille).
const parRecherche = new Set(N.indexRecherche().map(i => i.href));
const explorer = [...APP.matchAll(/<a class="nav-item"[^>]*href="(NEXUS-[A-Za-z0-9-]+\.html)"/g)].map(m => m[1]).filter(h => N.parHref(h) && N.parHref(h).explorer && !N.parHref(h).retire);   // MODULES-RETRAIT : un module retiré n'est plus dans la feuille (écart déclaré) ; ses tuiles sont masquées par data-retire
ok(['mod-centre-intelligence', 'mod-scanner', 'mod-scanner-stock'].every(id => N.parId(id).retire && new RegExp('<a class="nav-item"[^>]*data-retire="' + id + '"').test(APP)), 'MODULES-RETRAIT : les trois tuiles d\'Explorer des modules retirés portent data-retire (masquées, non supprimées)');
const manquants = [...new Set(explorer)].filter(h => !dansFeuille.has(h) && !parRecherche.has(h));
ok(explorer.length > 20 && manquants.length === 0, 'couverture : les ' + new Set(explorer).size + ' destinations d\'Explorer NEXUS sont dans la feuille « Menu » ou, pour le créateur seul, dans la recherche' + (manquants.length ? ' (manquent : ' + manquants.join(', ') + ')' : ''));

// ---- Alerte d'import Decenium ----
ok(/window\.NEXUS_IMPORT_RAPPEL = IMPORT_DECENIUM_RAPPEL \? \{ texte: IMPORT_DECENIUM_RAPPEL\.texte \} : null;/.test(APP) && /dispatchEvent\(new CustomEvent\('nexus:import-decenium'\)\)/.test(APP), 'la page publie l\'alerte d\'import (texte de la règle existante, seulement quand une intervention est nécessaire)');
ok(/nx-bm-pastille/.test(D) && /addEventListener\('nexus:import-decenium', majPastille\)/.test(D) && /id = 'nexus-menu-import'/.test(D) && /if \(window\.NEXUS_IMPORT_RAPPEL\)/.test(D), 'l\'alerte est visible dans la barre (pastille sur « Menu ») et dans la feuille (ligne)');
ok(/pastille\.style\.display = r \? 'block' : 'none'/.test(D), 'sans alerte, aucune pastille');

// ---- Estampille de build ----
ok(/'Génération : ' \+ nb\.id/.test(APP) && /body\.pulse-gestion \.nexus-build-estampille\{display:none !important;\}/.test(APP), 'l\'estampille de build est une ligne des informations techniques du profil, plus du pied de page (gestion)');
ok(!/NEXUS_BUILD/.test(D), 'nexus-build.js (fichier généré) n\'est pas modifié et nexus-desktop.js ne le lit pas');

// ---- Missions : précision de lecture demandée par Guardian (7677268129), sans calcul nouveau ----
const P = fs.readFileSync('nexus-pulse-priorites.js', 'utf8');
ok(/' obligatoire' \+ pl\(e\.missionsRestantes, '', 's'\) \+ ' pas encore faite'/.test(P) && !/catalogue du jour/.test(P), 'la ligne des missions dit « obligatoires » (décision du gérant du 13/12 : missions dues aujourd\'hui, voir test_missions_dues_20261213)');
// MUTANTS
const mut = (m, re, rep, test) => { const M = APP.replace(re, rep); assert.notStrictEqual(M, APP, 'mutant sans effet : ' + m); ok(test(M), 'mutant « ' + m + ' » : détecté'); };
mut('favoris en 2 colonnes', /minmax\(88px, 1fr\)\); gap:8px;\}\n  #outilsGrid \.outil-card\{/, 'minmax(150px, 1fr)); gap:8px;}\n  #outilsGrid .outil-card{', (M) => Math.floor((375 - 40 + 8) / (Number(/#outilsGrid\{grid-template-columns:repeat\(auto-fill, minmax\((\d+)px/.exec(M)[1]) + 8)) < 3);
mut('bouton de service de 104 px', /body:has\(\.am-marqueur\) \.ap-poste\.am-poste\{height:auto; min-height:60px;/, 'body:has(.am-marqueur) .ap-poste.am-poste{height:auto; min-height:104px;', (M) => Number(/body:has\(\.am-marqueur\) \.ap-poste\.am-poste\{height:auto; min-height:(\d+)px/.exec(M)[1]) > 64);
mut('Explorer de nouveau affiché', /plusBloc\.style\.setProperty\('display', 'none', 'important'\)/, 'void 0', (M) => !/plusBloc\.style\.setProperty/.test(M));
mut('teaser Ma progression rétabli', /<a id="pulseProgression" href="NEXUS-Progression-v1\.html">/, '<a id="maProgressionManager" href="NEXUS-Progression-v1.html">', (M) => /id="maProgressionManager"/.test(M));
const sansMenu = new Set([...dansFeuille, ...parRecherche].filter(h => h !== explorer[0]));
ok([...new Set(explorer)].some(h => !sansMenu.has(h)), 'mutant « un module d\'Explorer absent de la feuille » : détecté');
console.log(n + ' épreuves OK');
