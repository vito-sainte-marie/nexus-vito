// PULSE-03b : Mes favoris (preferences_utilisateur), grisé Professional, barre inférieure mobile.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
function charger(src) { const ctx = { console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(lire('nexus-navigation.js'), ctx); vm.runInContext(src || lire('nexus-favoris.js'), ctx); return ctx; }
const ctx = charger(); const F = ctx.NexusFavoris, N = ctx.NexusNavigation;

// 1. Limite, éligibilité, tolérance aux identifiants inconnus
ok(F.MAX_FAVORIS === 8, 'limite de 8 favoris');
ok(F.eligibles(N, false).every(m => m.acces !== 'createur') && F.eligibles(N, true).some(m => m.acces === 'createur'), 'les entrées créateur ne sont proposées qu\'au créateur');
{ const r = F.normaliser(['mod-brief', 'mod-inconnu', 'mod-brief', 42, 'mod-cockpit'], N, false); ok(JSON.stringify(r.ids) === '["mod-brief","mod-cockpit"]' && r.ignores === 3, 'identifiant inconnu, doublon ou non textuel : ignoré et compté, jamais affiché'); }
ok(F.normaliser(['mod-admin'], N, false).ids.length === 0 && F.normaliser(['mod-admin'], N, true).ids.length === 1, 'favori créateur retiré pour un non-créateur (rôle perdu), gardé pour le créateur');
ok(F.normaliser(null, N, false).modules.length === 0 && F.normaliser('x', N, false).modules.length === 0, 'valeur absente ou illisible : liste vide');
{ const dix = N.MODULES.filter(m => m.acces === 'gestion').slice(0, 10).map(m => m.id); ok(F.normaliser(dix, N, false).ids.length === 8, 'plus de 8 en base : seuls les 8 premiers sont gardés'); }
// 2. Ajout, retrait, limite atteinte, ordre
{ let ids = []; for (const m of N.MODULES.filter(m => m.acces === 'gestion').slice(0, 8)) ids = F.basculer(ids, m.id).ids;
  ok(ids.length === 8, 'huit ajouts acceptés');
  const autre = N.MODULES.find(m => m.acces === 'gestion' && !ids.includes(m.id)).id; const r = F.basculer(ids, autre); ok(r.plein === true && r.ids.length === 8 && JSON.stringify(r.ids) === JSON.stringify(ids), 'limite atteinte : refus signalé (plein), liste inchangée');
  const r2 = F.basculer(ids, ids[0]); ok(r2.ids.length === 7 && r2.plein === false, 'retirer un favori fonctionne même quand la liste est pleine'); }
ok(JSON.stringify(F.deplacer(['a', 'b', 'c'], 'b', -1)) === '["b","a","c"]' && JSON.stringify(F.deplacer(['a', 'b'], 'a', -1)) === '["a","b"]' && JSON.stringify(F.deplacer(['a', 'b'], 'b', 1)) === '["a","b"]', 'réordonner : déplace d\'un cran, sans sortir de la liste');
// 3. Verrou : Professional sur un site Essential seulement
ok(F.verrouille(N.parId('mod-paye'), false) && !F.verrouille(N.parId('mod-paye'), true) && !F.verrouille(N.parId('mod-verify'), false) && !F.verrouille(N.parId('mod-paye'), null), 'Professional verrouillé sur Essential ; Professional, Essential et forfait inconnu : rien ne change');
// 4. Lecture et écriture : table, propriétaire, erreurs
function client(reponse) { const appels = []; const q = { select(c) { appels.push(['select', c]); return q; }, eq(k, v) { appels.push(['eq', k, v]); return q; }, maybeSingle: async () => reponse, upsert: async (row, opt) => { appels.push(['upsert', row, opt]); return reponse; } }; return { appels, from(t) { appels.push(['from', t]); return q; } }; }
(async () => {
  const c1 = client({ data: { favoris: ['mod-brief'] }, error: null }); const l = await F.lire(c1, 'u1');
  ok(JSON.stringify(l.favoris) === '["mod-brief"]' && c1.appels[0][1] === 'preferences_utilisateur' && c1.appels.some(a => a[0] === 'eq' && a[1] === 'user_id' && a[2] === 'u1'), 'lecture : table preferences_utilisateur, filtrée sur l\'utilisateur');
  ok((await F.lire(client({ data: null, error: null }), 'u1')).favoris.length === 0, 'aucune ligne : liste vide (état « Configurer mes favoris »)');
  ok((await F.lire(client({ data: null, error: { message: 'x' } }), 'u1')).erreur !== null, 'erreur de lecture : signalée (jamais un favori inventé)');
  const c2 = client({ error: null }); await F.ecrire(c2, 'u1', ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
  const up = c2.appels.find(a => a[0] === 'upsert'); ok(up[1].user_id === 'u1' && up[1].favoris.length === 8 && up[2].onConflict === 'user_id', 'écriture : upsert sur user_id, coupée à 8');

  // 5. Mutants sur le module
  function mutant(nom, de, vers, verifie) { const src = lire('nexus-favoris.js'); const mut = src.replace(de, vers); assert.notStrictEqual(mut, src, 'mutation sans effet : ' + nom); let rouge = false; try { verifie(charger(mut).NexusFavoris); } catch (e) { rouge = true; } ok(rouge, 'mutant tué : ' + nom); }
  const verif = (f) => { assert.strictEqual(f.normaliser(['mod-inconnu'], N, false).ids.length, 0); assert.strictEqual(f.normaliser(['mod-admin'], N, false).ids.length, 0); assert.strictEqual(f.basculer(new Array(8).fill('x'), 'y').plein, true); assert.strictEqual(f.verrouille(N.parId('mod-verify'), false), false); };
  mutant('un identifiant inconnu est affiché', /!permis\.has\(id\)/, 'false', verif);
  mutant('limite de favoris retirée', /if \(liste\.length >= MAX_FAVORIS\) return/, 'if (false) return', verif);
  mutant('le créateur seul n\'est plus requis', /\(m\.acces === 'createur' && !!estCreateur\)/, '(m.acces === \'createur\')', verif);
  mutant('tout module est verrouillé', /module\.forfait === 'professional' && forfaitProfessional === false/, 'forfaitProfessional === false', verif);

  // 6. Câblage : Pulse et Paramètres
  const app = lire('NEXUS-App-v1.html'), par = lire('NEXUS-Parametres-Station-v1.html');
  ok(!/from\('station_config'\)\.select\('raccourcis'\)/.test(app) && !/chargerRaccourcisHome/.test(app.replace(/\/\/[^\n]*/g, '')), 'Pulse : plus aucune lecture de station_config.raccourcis');
  ok(!/raccourcis: SELECTION|select\('raccourcis'\)|raccourcis: null/.test(par), 'Paramètres : plus aucune lecture ni écriture de station_config.raccourcis');
  ok(/Configurer mes favoris/.test(app) && /NEXUS-Parametres-Station-v1\.html#mes-favoris/.test(app), 'Pulse : état vide « Configurer mes favoris » vers #mes-favoris');
  ok(/id="mes-favoris"/.test(par) && /Réglages personnels, propres à votre compte/.test(par) && /<span class="psec-title">Personnalisation<\/span>/.test(par), 'Paramètres : section « Personnalisation », réglages personnels, ancre #mes-favoris');
  ok(/chargerFavorisHome\(employee\.id\)/.test(app) && /favorisLus/.test(app), 'Pulse : une lecture preferences_utilisateur à la place de la lecture station_config (une requête pour une requête)');
  ok(!/innerHTML = [^;]*\$\{m\.libelle\}/.test(app) && /echap\(m\.libelle\)/.test(app) && /echap\(m\.libelle\)/.test(par), 'libellés échappés dans Pulse et Paramètres');
  ok(/Vos favoris sont indisponibles/.test(app) && /Réessayer/.test(app), 'erreur de lecture : message et bouton Réessayer');
  ok(/aria-disabled/.test(app) && /MENTION_FORFAIT/.test(app), 'favori Professional sur Essential : grisé avec la mention du forfait');
  ok(/limite de \$\{MAX\} atteinte/.test(par), 'éditeur : message clair à la limite');

  // 7. Barre inférieure mobile : fonctions pures
  const d = vm.createContext({ console, document: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }); d.window = d; vm.runInContext(lire('nexus-navigation.js'), d);
  vm.runInContext(lire('nexus-desktop.js') + '\nthis.__b = { nexusBarreMobileVisible, nexusBarreMobileEntrees, NEXUS_BARRE_SANS_BARRE };', d);
  const B = d.__b; const NN = d.NexusNavigation;
  const estPro = f => f === 'professional';
  const e = B.nexusBarreMobileEntrees(NN, 'professional', estPro);
  ok(JSON.stringify(e.map(x => x.libelle)) === '["Pulse","Cockpit","Tempo","Équipe"]' && e.every(x => !x.verrouille) && e[3].href === 'NEXUS-Planning-v1.html', 'barre : Pulse, Cockpit, Tempo, Équipe (Planning), site Professional : rien de grisé');
  const es = B.nexusBarreMobileEntrees(NN, 'essential', estPro); ok(es.find(x => x.id === 'tempo').verrouille && es.find(x => x.id === 'equipe').verrouille && !es.find(x => x.id === 'cockpit').verrouille && !es.find(x => x.id === 'pulse').verrouille, 'site Essential : Tempo et Équipe (modules Professional) grisés, Pulse et Cockpit non');
  ok(B.nexusBarreMobileEntrees(NN, null, estPro).every(x => !x.verrouille), 'forfait illisible : rien de grisé');
  ok(B.nexusBarreMobileVisible('NEXUS-Cockpit-v2.html', NN) && B.nexusBarreMobileVisible('NEXUS-App-v1.html', NN), 'barre visible sur Pulse et sur les pages de gestion');
  ok(['NEXUS-Inventaire-v1.html', 'NEXUS-FDJ-v1.html', 'NEXUS-Carburant-Reception-v1.html', 'NEXUS-Missions-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'NEXUS-Pointage-v1.html', 'NEXUS-Mon-Planning-v1.html', 'NEXUS-Progression-v1.html'].every(p => !B.nexusBarreMobileVisible(p, NN)), 'barre absente des pages de saisie et des pages employé');
  ok(!B.nexusBarreMobileVisible('NEXUS-Cockpit-v2.html', null), 'registre absent : pas de barre');
  const dsk = lire('nexus-desktop.js');
  ok(/nexusRoleGestion\(\)\.then\(\(gestion\) => \{ gestionPage = !!gestion; return gestion \? nexusInstallerBarreMobile\(\) : null; \}\)/.test(dsk), 'barre : gestion seulement, vue mobile seulement');
  ok(/aria-current/.test(dsk) && /safe-area-inset-bottom/.test(dsk) && /min-height:56px/.test(dsk), 'barre : page courante, zone de sécurité, cibles de 56 px');
  // Charte : aucun emoji fonctionnel (relevé de Guardian sur #540)
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u2B50\u23F1\u2600-\u27BF]/u;
  const blocBarre = dsk.slice(dsk.indexOf('const NEXUS_BARRE_ENTREES'), dsk.indexOf('function nexusInitVueBureau'));
  ok(!EMOJI.test(blocBarre), 'barre inférieure et feuille Menu : aucun emoji, icônes du registre');
  const vide = app.slice(app.indexOf("const LIEN_MES_FAVORIS"), app.indexOf('function renderOutilsGrid'));
  const videRender = app.slice(app.indexOf('function renderOutilsGrid'), app.indexOf('const parHref = new Map'));
  ok(!EMOJI.test(vide + videRender) && /NexusIcones\.img\('mod-parametres', 56/.test(videRender), 'état vide « Configurer mes favoris » : icône du registre (mod-parametres), pas d\'emoji');
  console.log(n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
