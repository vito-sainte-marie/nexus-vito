// MODULES-RETRAIT (17/12/2026) : retrait RÉVERSIBLE de trois modules du menu NEXUS (Centre d'Intelligence, Scanner NEXUS, Scanner Stock), décision du gérant.
// Règles gardées (référentiel NEXUS-REFERENTIEL-CONCEPTION v1.3, section 12.4 « un seul calcul, une seule voix » ; section 12.10 « règle, épreuve, mutants ») :
//  R1  le drapeau `retire: true` sort le module du menu, de la recherche, des raccourcis et des suggestions ; son entrée, son id et sa page restent ;
//  R2  les favoris enregistrés ne sont ni effacés ni réécrits ; un module retiré n'est ni affiché ni compté dans les 8 ;
//  R3  retirer le drapeau restitue exactement l'état d'avant ;
//  R4  plus aucun lien actif ne mène vers une page retirée (cartes et liens redirigés, ou supprimés) ; les dettes sont nommées ;
//  R5  Tempo dit « Historique arrêté le <date> », sans extrapoler ;
//  R6  un message du Conseiller de plus de 14 jours n'est plus affiché comme actuel : UN seul calcul, dans chargerMessagesAdvisor ;
//  R7  les quatre moteurs partagés ne sont ni retirés ni débranchés ;
//  R8  la Documentation dit « module retiré » et porte l'écart 49 / 71.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const j = x => JSON.stringify(x);
const RETIRES = [
  { id: 'mod-centre-intelligence', href: 'NEXUS-Centre-Intelligence-v1.html' },
  { id: 'mod-scanner', href: 'NEXUS-Scanner-v1.html' },
  { id: 'mod-scanner-stock', href: 'NEXUS-Scanner-Stock-v1.html' },
];
function chargerNav(src) { const ctx = { console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.NexusNavigation; }
function chargerFav(srcNav, srcFav) { const ctx = { console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(srcNav, ctx); vm.runInContext(srcFav || lire('nexus-favoris.js'), ctx); return { N: ctx.NexusNavigation, F: ctx.NexusFavoris }; }
const SRC_NAV = lire('nexus-navigation.js');
const N = chargerNav(SRC_NAV);
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };

// ---------- R1. Registre : retire, entrée gardée, absent des quatre vues ----------
RETIRES.forEach(r => {
  const m = N.parId(r.id);
  ok(m && m.retire === true && m.href === r.href && m.acces === 'gestion', r.id + ' : retire: true, entrée, href et accès gardés (adresse directe accessible, droits inchangés)');
  ok(!N.groupesMenu().some(g => g.items.some(i => i.href === r.href)), r.id + ' : absent du menu');
  ok(!N.indexRecherche().some(i => i.href === r.href), r.id + ' : absent de la recherche universelle');
  ok(!(r.href in N.catalogueRaccourcis()), r.id + ' : absent du catalogue de raccourcis');
  ok(fs.existsSync(path.join(D, r.href)), r.id + ' : la page existe toujours');
});
ok(N.estRetire(N.parId('mod-scanner')) && !N.estRetire(N.parId('mod-produits')), 'estRetire : vrai pour un module retiré, faux pour les autres');
// Suggestions : une intention ne propose plus un module retiré (la recherche d'intention passe par l'index, dérivé du registre).
ok(N.INTENTIONS.every(i => i.cibles.filter(c => !N.parId(c).retire).every(c => N.indexRecherche().some(x => x.href === N.parId(c).href))), 'chaque destination non retirée d\'une intention reste dans l\'index ; aucune destination retirée n\'y est');

// ---------- R3. Retirer le drapeau restitue exactement l'état d'avant ----------
const SANS_DRAPEAU = SRC_NAV.replace(/retire:true,retireLe:'2026-12-17',/g, '');
ok(SANS_DRAPEAU !== SRC_NAV && (SRC_NAV.match(/retire:true,retireLe:'2026-12-17',/g) || []).length === 3, 'exactement trois entrées portent le drapeau et sa date');
{ const A = chargerNav(SANS_DRAPEAU);
  const hrefsMenu = g => g.flatMap(x => x.items.map(i => i.href));
  ok(RETIRES.every(r => hrefsMenu(A.groupesMenu()).includes(r.href) && A.indexRecherche().some(i => i.href === r.href) && r.href in A.catalogueRaccourcis()), 'sans le drapeau : les trois modules reviennent au menu, à la recherche et aux raccourcis');
  const sansLes3 = (liste, cle) => liste.filter(x => !RETIRES.some(r => r.href === cle(x)));
  ok(j(N.groupesMenu()) === j(A.groupesMenu().map(g => ({ ...g, items: sansLes3(g.items, i => i.href) })).filter(g => g.items.length)), 'sans le drapeau, le menu est exactement le menu actuel plus les trois entrées (même ordre, mêmes champs)');
  ok(j(N.indexRecherche()) === j(sansLes3(A.indexRecherche(), i => i.href)), 'sans le drapeau, l\'index est exactement l\'index actuel plus les trois entrées');
  ok(j(N.catalogueRaccourcis()) === j(Object.fromEntries(Object.entries(A.catalogueRaccourcis()).filter(([h]) => !RETIRES.some(r => r.href === h)))), 'sans le drapeau, le catalogue est exactement le catalogue actuel plus les trois entrées'); }

// ---------- R2. Favoris : jamais effacés ni réécrits ----------
{ const { N: NN, F } = chargerFav(SRC_NAV);
  const brut = ['mod-brief', 'mod-scanner', 'mod-capital', 'mod-centre-intelligence', 'mod-cockpit', 'mod-scanner-stock'];
  const r = F.normaliser(brut, NN, false);
  ok(j(r.ids) === j(['mod-brief', 'mod-capital', 'mod-cockpit']) && j(r.conserves) === j(['mod-scanner', 'mod-centre-intelligence', 'mod-scanner-stock']) && r.ignores === 0, 'favoris retirés : non affichés, non ignorés, conservés dans l\'ordre de la base');
  ok(F.eligibles(NN, false).some(m => m.id === 'mod-scanner') && !F.affichables(NN, false).some(m => m.id === 'mod-scanner'), 'un module retiré reste éligible (jamais éjecté) mais n\'est plus proposé');
  ok(j(F.fusionner(brut, r.ids, r.conserves)) === j(brut), 'enregistrer sans rien changer réécrit EXACTEMENT la liste d\'origine (mêmes rangs)');
  ok(j(F.fusionner(brut, ['mod-capital'], r.conserves)) === j(['mod-capital', 'mod-scanner', 'mod-centre-intelligence', 'mod-scanner-stock']), 'retirer des favoris affichés ne perd aucun favori retiré');
  ok(j(F.fusionner(brut, [], r.conserves)) === j(['mod-scanner', 'mod-centre-intelligence', 'mod-scanner-stock']), 'tout décocher garde les favoris retirés');
  ok(j(F.fusionner(['mod-brief'], ['mod-brief'], [])) === j(['mod-brief']), 'sans module retiré, l\'enregistrement est inchangé');
  { const lignes = []; const c = { from() { return { upsert: async (row) => { lignes.push(row); return { error: null }; } }; } };
    F.ecrire(c, 'u1', F.fusionner(brut, r.ids, r.conserves), r.conserves.length); }
  const A = chargerFav(SANS_DRAPEAU);
  const r2 = A.F.normaliser(brut, A.N, false);
  ok(j(r2.ids) === j(brut) && r2.conserves.length === 0, 'drapeau retiré : les favoris d\'avant reviennent à l\'identique, à leur rang');
  const page = lire('NEXUS-Parametres-Station-v1.html');
  ok(/NexusFavoris\.affichables\(/.test(page) && /NexusFavoris\.fusionner\(lecture\.favoris, selection, conserves\)/.test(page) && /conserves\.length\)/.test(page), 'la page Paramètres propose les affichables et enregistre la fusion (retirés conservés à leur rang)');
  ok(!/NexusFavoris\.ecrire\(nexusClient, employee\.id, selection\)/.test(page), 'plus d\'écriture directe de la sélection affichée');
  mutantTue('une préférence est effacée (la page enregistre la sélection seule)', () => assert.ok(!/NexusFavoris\.ecrire\(nexusClient, employee\.id, selection\)/.test(page.replace('NexusFavoris.fusionner(lecture.favoris, selection, conserves), conserves.length', 'selection'))));
  mutantTue('un favori retiré est ignoré par normaliser', () => { const m = chargerFav(SRC_NAV, lire('nexus-favoris.js').replace("if (permis.get(id).retire) { conserves.push(id); return; }", "if (permis.get(id).retire) { ignores++; return; }")); const x = m.F.normaliser(brut, m.N, false); assert.deepStrictEqual(x.conserves, ['mod-scanner', 'mod-centre-intelligence', 'mod-scanner-stock']); });
  mutantTue('un favori retiré est encore affiché', () => { const m = chargerFav(SRC_NAV, lire('nexus-favoris.js').replace("if (permis.get(id).retire) { conserves.push(id); return; }", "")); assert.deepStrictEqual(m.F.normaliser(brut, m.N, false).ids, ['mod-brief', 'mod-capital', 'mod-cockpit']); });
  mutantTue('la fusion perd le rang des favoris retirés', () => { const m = chargerFav(SRC_NAV, lire('nexus-favoris.js').replace("if (r < rang.length && rang[r].i <= res.length)", "if (false)")); assert.deepStrictEqual(m.F.fusionner(brut, ['mod-brief', 'mod-capital', 'mod-cockpit'], ['mod-scanner', 'mod-centre-intelligence', 'mod-scanner-stock']), brut); });
}

// ---------- Mutants du registre ----------
mutantTue('un module retiré reste dans la recherche', () => { const M = chargerNav(SRC_NAV.replace('MODULES.filter(m => !m.retire && m.recherche)', 'MODULES.filter(m => m.recherche)')); assert.ok(!M.indexRecherche().some(i => i.href === 'NEXUS-Scanner-v1.html')); });
mutantTue('un module retiré reste dans le menu', () => { const M = chargerNav(SRC_NAV.replace('MODULES.filter(m => !m.retire && m.groupe === nom)', 'MODULES.filter(m => m.groupe === nom)')); assert.ok(!M.groupesMenu().some(g => g.items.some(i => i.href === 'NEXUS-Scanner-v1.html'))); });
mutantTue('un module retiré reste dans les raccourcis', () => { const M = chargerNav(SRC_NAV.replace('MODULES.filter(m => !m.retire && m.raccourci)', 'MODULES.filter(m => m.raccourci)')); assert.ok(!('NEXUS-Scanner-Stock-v1.html' in M.catalogueRaccourcis())); });
mutantTue('restauration incomplète : un module garde son drapeau', () => { const M = chargerNav(SANS_DRAPEAU.replace("{id:'mod-scanner',", "{id:'mod-scanner',retire:true,")); assert.ok(RETIRES.every(r => M.groupesMenu().some(g => g.items.some(i => i.href === r.href)))); });
mutantTue('le module retiré disparaît du registre (retrait destructif)', () => { const M = chargerNav(SRC_NAV.replace(/\{id:'mod-scanner',retire:true[^\n]*\n/, '')); assert.ok(M.parHref('NEXUS-Scanner-v1.html')); });

// ---------- R4. Liens profonds et cartes ----------
const C = (() => { const c = { console }; c.window = c; c.globalThis = c; vm.createContext(c); vm.runInContext(lire('nexus-conseiller.js'), c); return c.NexusConseiller || c.window.NexusConseiller; })();
if (C && C.normaliserMarge) {
  const m = C.normaliserMarge({ candidate_id: 'LIVE-R5-a', etat: 'E', impact_eur: 5, article: 'Chips & Co', categorie: 'Épicerie', recommandation: 'R', situation: 'S', impact: 'I', analyse: 'A' });
  ok(m.cible === 'NEXUS-Produits-v1.html?article=Chips%20%26%20Co' && m.libelleActionSecondaire === 'Ouvrir Produits', 'carte Marge+ : « Ouvrir Produits », cible Produits avec ?article= (paramètre que Produits lit déjà)');
  const s = C.normaliserStockRayon({ categorie: 'Boissons', nbAVerifier: 3, nbASurveiller: 1, nbReferences: 10, risqueEur: 200 });
  ok(s.cible === 'NEXUS-Inventaire-Manager-v1.html' && s.libelleAction === 'Ouvrir le contrôle inventaire', 'carte stock : « Ouvrir le contrôle inventaire », Contrôle inventaire sans paramètre (aucun écran de comptage ne lit un rayon)');
}
const produits = lire('NEXUS-Produits-v1.html');
ok(/new URLSearchParams\(window\.location\.search\)\.get\('article'\)/.test(produits), 'Produits lit bien ?article= (la cible de la carte Marge+ a un récepteur)');
ok(!/location\.search\)\.get\('(categorie|rayon)'\)/.test(lire('NEXUS-Inventaire-Manager-v1.html')), 'Contrôle inventaire ne lit aucun paramètre de rayon (cible sans paramètre, rien d\'inventé)');
{ const g = {}; new Function('window', lire('nexus-pulse-etats.js'))(g); const PE = g.NexusPulseEtats || {}; const src = lire('nexus-pulse-etats.js');
  ok(/marge: \{ href: 'NEXUS-Produits-v1\.html', libelle: 'Voir Produits' \}/.test(src), 'Pulse, état Marge : « Voir Produits », vers Produits'); void PE; }
ok(/marge:\s+\{ id: 'marge',[^}]*cible: 'NEXUS-Produits-v1\.html'/.test(lire('nexus-secteurs-catalogue.js')), 'secteur Marge : cible Produits');
// ÉCART DÉCLARÉ (CAPITAL-REFONTE, 26/12/2026, décision du gérant) : la refonte de Capital retire la barre d'onglets du bas (l'onglet « Produits » avec son pictogramme mod-produits y était).
// L'intention reste vérifiée : aucun lien vers Scanner, et la sortie vers Produits est le lien « Voir dans Produits » du bloc des opportunités, écrit par nexus-capital-valeur.js.
{ const cap = lire('NEXUS-Capital-v1.html'), capMod = lire('nexus-capital-valeur.js');
  ok(/<a class="lien" href="NEXUS-Produits-v1\.html">Voir dans Produits<\/a>/.test(capMod) && !/NEXUS-Scanner-v1\.html/.test(cap) && !/NEXUS-Scanner-v1\.html/.test(capMod), 'Capital : sortie vers Produits (lien « Voir dans Produits »), plus de lien Scanner');
  ok(!/class="tabbar"|class="tab"|🧭/.test(cap), 'Capital : plus de barre d\'onglets ni d\'emoji');
  mutantTue('le lien de Capital repart vers Scanner', () => assert.ok(!/NEXUS-Scanner-v1\.html/.test(capMod.replace('href="NEXUS-Produits-v1.html">Voir dans Produits', 'href="NEXUS-Scanner-v1.html">Voir dans Produits')))); }
ok(!/lien-scanner-nexus/.test(produits) && !/NEXUS-Scanner-v1\.html/.test(produits) && /data-marge-plus="repere"/.test(produits), 'Produits : le lien du repère Marge+ vers Scanner disparaît, le repère reste');
ok(!/NEXUS-Centre-Intelligence-v1\.html|Voir plus loin/.test(lire('NEXUS-Scanner-v1.html')) && !/NEXUS-Centre-Intelligence-v1\.html|centre-link/.test(lire('NEXUS-Journal-v1.html')), 'Scanner et Journal : les liens vers le Centre d\'Intelligence disparaissent');
{ const app = lire('NEXUS-App-v1.html');
  RETIRES.forEach(r => ok(new RegExp('<a class="nav-item"[^>]*data-retire="' + r.id + '"[^>]*href="' + r.href + '"').test(app), 'App : la tuile ' + r.id + ' porte data-retire (masquée, non supprimée)'));
  ok(/masquerRetires\(document\)/.test(app), 'App : les tuiles retirées sont masquées au chargement');
  // Comportement du masquage
  const els = RETIRES.map(r => ({ id: r.id, hidden: false, style: { set: [] }, attrs: {}, getAttribute: function (k) { return k === 'data-retire' ? this.id : null; }, setAttribute: function (k, v) { this.attrs[k] = v; } }));
  els.forEach(e => { e.style.setProperty = (k, v) => e.style.set.push([k, v]); });
  const autre = { id: 'mod-produits', hidden: false, style: { setProperty() { throw new Error('non retiré touché'); } }, getAttribute: () => 'mod-produits', setAttribute() {} };
  const racine = { querySelectorAll: () => els.concat([autre]) };
  ok(N.masquerRetires(racine) === 3 && els.every(e => e.hidden === true && e.style.set.some(([k, v]) => k === 'display' && v === 'none')), 'masquerRetires cache les trois tuiles retirées et ne touche à aucune autre');
  mutantTue('une tuile retirée reste visible en dur dans App', () => assert.ok(RETIRES.every(r => new RegExp('data-retire="' + r.id + '"').test(app.replace('data-retire="mod-scanner"', '')))));
}
// Plus aucun lien actif vers une page retirée, hors liste nommée (pages elles-mêmes, droits, registre, dettes).
{ const AUTORISE = new Set(['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'NEXUS-Documentation-v1.html', 'NEXUS-Home-Concept-v1.html', 'NEXUS-Missions-v1.html', 'NEXUS-Scanner-Stock-v1.html', 'NEXUS-Scanner-v1.html', 'NEXUS-Centre-Intelligence-v1.html',
    'nexus-auth.js', 'nexus-navigation.js', 'nexus-forfait.js', 'nexus-scanner-stock-v3.js', 'nexus-brief-donnees.js', 'nexus-conseiller-donnees.js', 'nexus-conseiller.js', 'nexus-stock.js']);
  const re = /NEXUS-(Scanner-Stock|Scanner|Centre-Intelligence)-v1\.html/;
  const hors = fs.readdirSync(D).filter(f => /^(NEXUS-.*\.html|nexus-.*\.js|index\.html|presentation\.html)$/.test(f)).filter(f => re.test(lire(f)) && !AUTORISE.has(f));
  ok(hors.length === 0, 'aucune page ni script actif hors liste nommée ne cite une page retirée' + (hors.length ? ' : ' + hors.join(', ') : ''));
  // Dans les fichiers autorisés, les seules citations ACTIVES (href, cible) restent : tuiles masquées d'App, fiches de Documentation, dette Home-Concept, droits.
  const brief = lire('NEXUS-Brief-v1.html'); const href = /href="NEXUS-(Scanner-Stock|Scanner|Centre-Intelligence)-v1\.html"/;
  ok(!href.test(brief) && !href.test(lire('NEXUS-Missions-v1.html')), 'Brief et Missions : aucun href vers une page retirée (seuls des noms d\'écran ou des commentaires)');
  const cons = lire('nexus-conseiller.js'); ok(!/cible:[^\n]*NEXUS-(Scanner-Stock|Scanner|Centre-Intelligence)-v1\.html/.test(cons), 'nexus-conseiller.js : aucune cible vers une page retirée');
  const hc = lire('NEXUS-Home-Concept-v1.html'); ok(RETIRES.every(r => hc.includes('href="' + r.href + '"')), 'DETTE NOMMÉE : NEXUS-Home-Concept-v1.html (page de concept) cite encore les trois pages retirées, laissée telle quelle (décision de Guardian)');
  mutantTue('un lien profond vers une page retirée est réintroduit dans Journal', () => assert.ok(!re.test(lire('NEXUS-Journal-v1.html') + '<a href="NEXUS-Centre-Intelligence-v1.html">'))); }

// ---------- R5. Tempo : « Historique arrêté le » ----------
{ const t = lire('NEXUS-Tempo-v1.html');
  ok(/Historique arrêté le \$\{fmtDateCourt\(etatStockActuel\.date\)\}\. Aucun calcul plus récent n'est enregistré ; les chiffres ci-dessus sont ceux de ce dernier calcul\./.test(t), 'Tempo : texte « Historique arrêté le <date du dernier calcul> » (français, sans tiret cadratin, sans extrapolation)');
  ok(!/Historique arrêté le[^\n]*—/.test(t), 'Tempo : pas de tiret cadratin dans la nouvelle note');
  ok(/function stockRetire\(\) \{ return !!\(window\.NexusNavigation && NexusNavigation\.estRetire && NexusNavigation\.estRetire\(NexusNavigation\.parId\('mod-scanner-stock'\)\)\); \}/.test(t) && /<script src="nexus-navigation\.js\?v=[^"]+"><\/script>/.test(t), 'Tempo : la note dépend du drapeau du registre, chargé avant le script de la page');
  ok(/État Scanner Stock au \$\{fmtDateCourt\(etatStockActuel\.date\)\} — dernier calcul connu, pas une moyenne\./.test(t), 'Tempo : le texte d\'origine reste quand le module n\'est pas retiré (retour arrière)');
  ok(/fetchAllRows\(\(\) => nexusClient\.from\('stock_sante_historique'\)/.test(t), 'Tempo : la lecture de stock_sante_historique est inchangée (aucune donnée supprimée)');
  mutantTue('Tempo affiche toujours « arrêté » (condition retirée)', () => assert.ok(/stockRetire\(\)\s*\? 'arrete' : 'actuel'/.test(t.replace("${stockRetire() ? 'arrete' : 'actuel'}", "arrete"))));
  mutantTue('Tempo extrapole la date du jour', () => assert.ok(!/Historique arrêté le \$\{new Date/.test(t.replace('Historique arrêté le ${fmtDateCourt(etatStockActuel.date)}', 'Historique arrêté le ${new Date().toLocaleDateString()}')))); }

// ---------- R6. Messages du Conseiller : un seul calcul d'âge ----------
{ const don = lire('nexus-conseiller-donnees.js');
  const charger = (src) => { const c = { console, Date, Promise }; c.window = c; c.globalThis = c; vm.createContext(c); vm.runInContext(src, c); return c.NexusConseillerDonnees || c.window.NexusConseillerDonnees; };
  const JOUR = 86400000, MAINTENANT = Date.UTC(2026, 11, 17, 12, 0, 0);
  const il_y_a = (jours) => new Date(MAINTENANT - jours * JOUR).toISOString();
  const lignes = [
    { id: 'm13', priority: 'haute', confidence_level: 'B', message_text: 'message de 13 jours', generated_at: il_y_a(13), advisor_rules: { code: 'R-A', domain: 'caisse', name: 'A' } },
    { id: 'm15', priority: 'haute', confidence_level: 'B', message_text: 'message de 15 jours', generated_at: il_y_a(15), advisor_rules: { code: 'R-B', domain: 'caisse', name: 'B' } },
    { id: 'm14', priority: 'haute', confidence_level: 'B', message_text: 'message de 14 jours', generated_at: il_y_a(14), advisor_rules: { code: 'R-C', domain: 'caisse', name: 'C' } },
    { id: 'm148', priority: 'haute', confidence_level: 'B', message_text: 'message de 148 jours', generated_at: il_y_a(148), advisor_rules: { code: 'R-D', domain: 'caisse', name: 'D' } },
  ];
  const faux = (rows) => { const q = { filtres: [], from(t) { q.t = t; return q; }, select() { return q; }, eq(k, v) { q.filtres.push([k, v]); return q; }, not() { return q; }, order() { return Promise.resolve({ data: rows, error: null }); } }; return q; };
  (async () => {
    const API = charger(don);
    ok(API.AGE_MAX_MESSAGE_ADVISOR_JOURS === 14, 'constante exportée AGE_MAX_MESSAGE_ADVISOR_JOURS = 14');
    const client = faux(lignes);
    const vus = (await API.chargerMessagesAdvisor(client, 'site-x', { maintenant: MAINTENANT })).map(m => m.id);
    ok(vus.includes('m13') && !vus.includes('m15'), 'un message de 13 jours est affiché, un message de 15 jours ne l\'est pas');
    ok(vus.includes('m14') && !vus.includes('m148'), 'exactement 14 jours : encore affiché ; 148 jours : masqué');
    ok(client.filtres.some(([k, v]) => k === 'site_id' && v === 'site-x'), 'le filtre site_id existant est inchangé');
    // Aucune suppression ni écriture : la fonction ne fait que lire.
    ok(!/\.(update|delete|insert|upsert)\(/.test(don.slice(don.indexOf('async function chargerMessagesAdvisor'), don.indexOf('async function chargerMessagesAdvisor') + 1500)), 'chargerMessagesAdvisor ne fait que lire (aucune donnée supprimée ni modifiée)');
    // Un seul calcul : ni App, ni Brief, ni leurs lecteurs ne portent le seuil ou un calcul d'âge.
    const AUTRES = ['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'nexus-app-donnees.js', 'nexus-brief-donnees.js', 'nexus-conseiller.js'];
    AUTRES.forEach(f => { const s = lire(f); ok(!/AGE_MAX_MESSAGE_ADVISOR_JOURS/.test(s) && !/generated_at[^\n]{0,60}(<|>|Date\.parse|getTime)/.test(s.replace(/new Date\(message\.generated_at\)\.toLocaleDateString/g, '')), f + ' : aucun seuil ni calcul d\'âge des messages (un seul calcul, dans chargerMessagesAdvisor)'); });
    ok(/chargerMessagesAdvisor\(client, siteId\);?\s*\}/.test(lire('nexus-brief-donnees.js')) && /NexusConseillerDonnees\.chargerMessagesAdvisor\(nexusClient, SITE_HOME\)/.test(lire('NEXUS-App-v1.html')), 'App et Brief passent par la fonction partagée, sans option ni seuil');
    // Mutants
    const sans = don.replace("(data || []).filter(m => !(Date.parse(m.generated_at) < limite)).forEach(", "(data || []).forEach(");
    ok(sans !== don, 'mutation appliquée : filtre retiré');
    const v1 = (await charger(sans).chargerMessagesAdvisor(faux(lignes), 's', { maintenant: MAINTENANT })).map(m => m.id);
    ok(v1.includes('m15') && v1.includes('m148'), 'mutant tué : sans filtre, le message de 15 jours est affiché (l\'épreuve le détecte)');
    const trente = don.replace('AGE_MAX_MESSAGE_ADVISOR_JOURS = 14;', 'AGE_MAX_MESSAGE_ADVISOR_JOURS = 30;');
    const v2 = (await charger(trente).chargerMessagesAdvisor(faux(lignes), 's', { maintenant: MAINTENANT })).map(m => m.id);
    ok(v2.includes('m15'), 'mutant tué : seuil 30 jours, le message de 15 jours est affiché (l\'épreuve le détecte)');
    const app = lire('NEXUS-App-v1.html');
    mutantTue('le seuil est écrit en dur dans App', () => assert.ok(!/AGE_MAX_MESSAGE_ADVISOR_JOURS|14 \* 86400000/.test(app.replace('const candidatsAdvisor = messagesAdvisor.map', 'const AGE = 14 * 86400000; const candidatsAdvisor = messagesAdvisor.filter(m => Date.now() - Date.parse(m.generated_at) < AGE).map'))));
    mutantTue('le filtre d\'âge est écrit dans la page Brief', () => assert.ok(!/generated_at[^\n]{0,60}(<|>|Date\.parse|getTime)/.test(lire('NEXUS-Brief-v1.html').replace('.filter(m => m.message_text && m.message_text.trim().length >= 12)', '.filter(m => Date.parse(m.generated_at) > Date.now() - 14 * 86400000)'))));
    mutantTue('le seuil est exporté mais plus utilisé (filtre sans effet)', () => assert.ok(/!\(Date\.parse\(m\.generated_at\) < limite\)/.test(don.replace('!(Date.parse(m.generated_at) < limite)', 'true'))));
    // ---------- R7. Quatre moteurs partagés ----------
    garde7();
    // ---------- R8. Documentation ----------
    garde8();
    console.log(n + ' épreuves OK');
  })().catch(e => { console.error(e); process.exit(1); });
}

function garde7() {
  const QUATRE = ['nexus-stock.js', 'nexus-stock-moteur.js', 'nexus-scanner-stock-v3.js', 'nexus-marge.js'];
  QUATRE.forEach(f => ok(fs.existsSync(path.join(D, f)) && lire(f).length > 500, 'moteur partagé présent : ' + f));
  const charge = (page, moteur) => new RegExp('<script[^>]*src="' + moteur.replace('.', '\\.') + '(\\?[^"]*)?"').test(lire(page));
  ok(charge('NEXUS-Brief-v1.html', 'nexus-stock.js') && charge('NEXUS-Brief-v1.html', 'nexus-marge.js'), 'Brief charge nexus-stock.js et nexus-marge.js');
  ['NEXUS-Produits-v1.html', 'NEXUS-Capital-v1.html', 'NEXUS-Tempo-v1.html', 'NEXUS-App-v1.html'].forEach(p => ok(charge(p, 'nexus-marge.js'), p + ' charge nexus-marge.js'));
  const auth = lire('nexus-auth.js');
  ok(/nexus-stock-moteur\.js/.test(auth) && /NexusPage\.est\('NEXUS-Scanner-v1\.html'\)\)\{const s=document\.createElement\('script'\);s\.src=NexusBuild\.versionner\('nexus-scanner-stock-v3\.js'\)/.test(auth), 'nexus-auth.js charge toujours nexus-stock-moteur.js et nexus-scanner-stock-v3.js (page Scanner NEXUS)');
  ok(/<script[^>]*nexus-stock\.js/.test(lire('NEXUS-Scanner-Stock-v1.html')), 'la page Scanner Stock charge toujours nexus-stock.js (adresse directe fonctionnelle)');
  ok(/<script[^>]*nexus-marge\.js/.test(lire('NEXUS-Scanner-v1.html')), 'la page Scanner NEXUS charge toujours nexus-marge.js (adresse directe fonctionnelle)');
  mutantTue('nexus-marge.js n\'est plus chargé par Produits', () => assert.ok(/<script[^>]*src="nexus-marge\.js/.test(lire('NEXUS-Produits-v1.html').replace(/<script[^>]*src="nexus-marge\.js[^>]*><\/script>/, ''))));
  mutantTue('nexus-stock.js n\'est plus chargé par Brief', () => assert.ok(/<script[^>]*src="nexus-stock\.js/.test(lire('NEXUS-Brief-v1.html').replace(/<script[^>]*src="nexus-stock\.js[^>]*><\/script>/, ''))));
  mutantTue('nexus-scanner-stock-v3.js n\'est plus injecté pour Scanner NEXUS', () => assert.ok(/nexus-scanner-stock-v3\.js/.test(auth.replace('nexus-scanner-stock-v3.js', ''))));
  mutantTue('le moteur est confondu : nexus-stock.js remplacé par nexus-stock-moteur.js dans Brief', () => assert.ok(!/src="nexus-stock-moteur\.js/.test(lire('NEXUS-Brief-v1.html').replace('src="nexus-stock.js', 'src="nexus-stock-moteur.js'))));
}

function garde8() {
  const doc = lire('NEXUS-Documentation-v1.html');
  ['cin', 'scanner', 'scanner-stock'].forEach(id => ok(new RegExp("id: '" + id + "', module: '[a-z-]+', groupe: '[a-z]+', retire: 'Module retiré du menu le 17/12/2026\\.").test(doc), 'Documentation : la fiche ' + id + ' porte « Module retiré du menu le 17/12/2026 »'));
  ok(/\$\{m\.retire \?/.test(doc), 'Documentation : la mention est affichée dans la fiche');
  const parcours = doc.slice(doc.indexOf('const PARCOURS'), doc.indexOf('const MOTEURS'));
  ok(!/id: '(cin|scanner|scanner-stock)'/.test(parcours), 'Documentation : les trois modules retirés sortent des parcours suggérés');
  ok(/76 références négatives par libellé/.test(doc) && /49 après exclusion par nom et par catégorie \(46 lignes du 16\/12 et 3 d'anciens relevés\)/.test(doc) && /26 cartes prépayées et 1 acompte/.test(doc) && /72 références négatives, dont 1 service déclaré, soit 71/.test(doc) && /VENTE-COMMISSION/.test(doc), 'Documentation : l\'écart 49 / 71 est inscrit (76, 49, 27 exclues, Optima 72 moins 1 service, VENTE-COMMISSION)');
  ok(!/Écart de stock négatif[^\n]*—/.test(doc), 'Documentation : pas de tiret cadratin dans la note de l\'écart');
  mutantTue('la Documentation ne dit plus « retiré »', () => assert.ok(/module: 'mod-scanner', groupe: 'piloter', retire:/.test(doc.replace("module: 'mod-scanner', groupe: 'piloter', retire:", "module: 'mod-scanner', groupe: 'piloter', retir:"))));
}
