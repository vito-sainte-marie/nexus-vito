'use strict';
// MULTISITE-C1, écran « Mise en route » (fiche 7828091553, arbitrages 7828638476, consigne du gérant 7839289095).
// Règle -> épreuve -> mutants (règle 12.10). Chaque mutant est une altération du vrai code, qui doit rougir l'épreuve visée.
// Limite assumée : aucun navigateur ici. Le rendu, le contraste perçu et le CLS se jugent en recette (Guardian, 375 et 1280, Jour et Nuit) ;
// ici on lit le DOM produit, le code et les styles écrits.
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const COLONNES_SITES = require('./outils/schema-sites.js').colonnesSites();
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
function charger(src) { const mod = { exports: {} }; vm.runInNewContext(src, { module: mod, console, JSON, Math, Array, Object, Promise, String, Number, isFinite }); return mod.exports; }
const JS = lire('nexus-mise-en-route.js'), HTML = lire('NEXUS-Mise-En-Route-v1.html');
const M = charger(JS);
// Un mutant doit changer le code ET rougir l'épreuve : on rejoue l'épreuve sur le code altéré.
async function mutant(nom, de, vers, epreuve) {
  ok(JS.includes(de), 'ancre du mutant « ' + nom + ' » présente');
  let tue = false;
  try { await epreuve(charger(JS.replace(de, vers))); } catch (e) { tue = true; }
  ok(tue, 'mutant tué : ' + nom);
}
const L = (cle, theme, classe, etat, extra) => Object.assign({ cle, theme, classe, etat, detail: 'Texte fixe.', rang: 1, theme_n_fait: 1, theme_n_total: 2, n_fait: 3, n_total: 19, n_bloquants_restants: 2, n_inconnus_bloquants: 0, prete: false }, extra || {});
const ACCES = L('acces_site', 'Accès', 'bloquant', 'fait');
const LIGNES = [ACCES, L('site_fiche', 'Identité', 'bloquant', 'a_faire'), L('station_horaires', 'Identité', 'bloquant', 'partiel'), L('equipe_auth', 'Équipe', 'bloquant', 'inconnu'),
  L('carburant_cuves', 'Carburants', 'bloquant', 'fait'), L('carburant_commande', 'Carburants', 'dégradé', 'a_faire'), L('import_sheets', 'Imports', 'optionnel', 'a_faire')];
const CLIENT = (data, error) => ({ appels: [], rpc(nom, args) { this.appels.push([nom, args]); return Promise.resolve({ data, error: error || null }); } });
const B = { gravite: (g, o) => '<b data-g="' + g + '">' + o.libelle + '</b>', traitement: (g, o) => '<b data-t="' + g + '">' + o.libelle + '</b>', neutre: l => '<b data-neutre>' + l + '</b>' };
const ctx = (extra) => Object.assign({ estCreateur: false, badges: B, nouveaux: [] }, extra || {});
const sansComm = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');

(async () => {
  // R1 : l'écran n'écrit rien en base. Un seul appel, rpc mise_en_route_etat, en lecture.
  console.log('R1 lecture seule');
  const c = CLIENT(LIGNES); await M.lire(c, 'site-x');
  ok(c.appels.length === 1 && c.appels[0][0] === 'mise_en_route_etat' && c.appels[0][1].p_site === 'site-x', 'un seul appel : rpc mise_en_route_etat(p_site)');
  // Seule écriture permise depuis la décision du 18/12 : la clôture (fonction clore, un update de sites). Le reste de la page ne fait que lire.
  const sansClore = t => t.slice(0, t.indexOf('async function clore')) + t.slice(t.indexOf('const CLOTURE'));
  const code = sansClore(sansComm(JS)) + sansComm(HTML.slice(HTML.indexOf('<script>\n(function')));
  ok(!/\.(insert|update|upsert|delete)\s*\(|\.from\(\s*['"](?!sites['"])|\.rpc\(\s*['"](?!mise_en_route_etat['"])/.test(code), 'aucune écriture hors clôture, aucun autre rpc, aucune autre table que sites');
  await mutant('un second appel rpc', "const r = await client.rpc(FONCTION, { p_site: site });", "await client.rpc('ecrire_x', {}); const r = await client.rpc(FONCTION, { p_site: site });", async m => { const k = CLIENT(LIGNES); await m.lire(k, 's'); if (k.appels.length !== 1) throw new Error('2 appels'); });
  ok(!/\.(insert|upsert|delete)\(/.test(sansComm(JS)) && (sansComm(JS).match(/\.update\(/g) || []).length === 1, 'le module n\u2019écrit qu\u2019une fois : l\u2019update de la clôture');

  // R2 : aucun calcul dans la page. Synthèse, comptes de thème et « prête » viennent de la fonction.
  console.log('R2 pas de calcul local');
  const m = M.modele(LIGNES);
  ok(m.synthese.nFait === 3 && m.synthese.nTotal === 19 && m.synthese.prete === false, 'la synthèse reprend les colonnes de la fonction (3 sur 19)');
  ok(m.themes.find(t => t.nom === 'Identité').nFait === 1 && m.themes.find(t => t.nom === 'Identité').nTotal === 2, 'le compte d’un thème reprend theme_n_fait et theme_n_total');
  const corps = sansComm(JS);
  ok(!/\.sort\(/.test(corps), 'aucun tri dans le module');
  ok(!/\.length\s*[-+*/]|[-+*/]\s*\w+\.length|filter\([^)]*\)\.length/.test(corps), 'aucun décompte par la longueur d’une liste');
  const incoherent = M.modele(LIGNES.map(l => Object.assign({}, l, { prete: true, n_fait: 19, n_total: 19, n_bloquants_restants: 0 })));
  ok(M.statut(incoherent.synthese) === 'prete', 'prête vient de la colonne de la fonction, jamais d’un recalcul sur les lignes');
  await mutant('prête recalculée sur les lignes', "if (s.prete) return 'prete';", "if (s.prete || true) return 'prete';", mm => { if (mm.statut(M.modele(LIGNES).synthese) !== 'non_prete') throw new Error('prête à tort'); });
  await mutant('presque prête rendue sans inconnu', "if (s.inconnusBloquants > 0) return 'presque';", "return 'presque';", mm => { if (mm.statut({ prete: false, bloquantsRestants: 0, inconnusBloquants: 0 }) === 'presque') throw new Error('presque à tort'); });
  await mutant('presque prête quand des bloquants restent', "if (s.bloquantsRestants > 0) return 'non_prete';", "", mm => { if (mm.statut({ prete: false, bloquantsRestants: 2, inconnusBloquants: 1 }) !== 'non_prete') throw new Error('presque malgré des bloquants'); });
  ok(M.statut({ prete: false, bloquantsRestants: 0, inconnusBloquants: 2 }) === 'presque' && M.phraseStatut({ prete: false, bloquantsRestants: 0, inconnusBloquants: 2 }).titre === 'Presque prête', '« Presque prête » quand seul un bloquant est inconnu');

  // R3 : Facultatif hors compte ; l'accès n'est pas une étape de la liste.
  console.log('R3 facultatif et accès');
  ok(m.themes.map(t => t.nom).join() === 'Identité,Équipe,Carburants', 'thèmes dans l\u2019ordre reçu, sans l\u2019accès ni le facultatif');
  ok(m.facultatif.length === 1 && m.facultatif[0].cle === 'import_sheets', 'l’optionnel est sous « Facultatif »');
  ok(!m.themes.some(t => t.lignes.some(l => l.cle === 'acces_site' || l.classe === 'optionnel')), 'ni l’accès ni un optionnel dans les thèmes comptés');
  const html = M.pageHtml(m, ctx());
  ok(/data-theme-nom="Facultatif"[\s\S]*hors compte/.test(html), 'le bloc Facultatif porte « hors compte »');
  await mutant('optionnel versé dans les thèmes', "etapes.filter(l => l.classe !== 'optionnel')", "etapes", mm => { if (mm.modele(LIGNES).themes.some(t => t.lignes.some(l => l.classe === 'optionnel'))) throw new Error('optionnel compté'); });

  // R4 : badges. Inconnu jamais « à faire » ; consigne écrite ; bloquant partiel dit qu'il bloque l'ouverture ; aucun emoji.
  console.log('R4 badges et mentions');
  const ligne = (cle, etat, classe) => M.ligneHtml(L(cle, 'Équipe', classe, etat), ctx());
  ok(/data-neutre>Inconnu/.test(ligne('equipe_auth', 'inconnu', 'bloquant')) && ligne('equipe_auth', 'inconnu', 'bloquant').includes('À vérifier par le créateur'), 'inconnu : badge neutre « Inconnu » et consigne « À vérifier par le créateur »');
  ok(/data-g="critique">Bloquant/.test(ligne('site_fiche', 'a_faire', 'bloquant')), 'à faire bloquant : gravité critique, libellé « Bloquant »');
  ok(/data-t="en-attente">À faire/.test(ligne('carburant_commande', 'a_faire', 'dégradé')), 'à faire non bloquant : « À faire »');
  ok(/data-g="a-verifier">Partiel/.test(ligne('station_horaires', 'partiel', 'bloquant')) && ligne('station_horaires', 'partiel', 'bloquant').includes('Bloque l’ouverture'), 'bloquant partiel : « Partiel » et « Bloque l’ouverture »');
  ok(!ligne('carburant_commande', 'partiel', 'dégradé').includes('Bloque l’ouverture'), 'un partiel non bloquant ne dit pas qu’il bloque');
  ok(/data-g="conforme">Fait/.test(ligne('carburant_cuves', 'fait', 'bloquant')), 'fait : « Fait »');
  ok(!/<b[^>]*>À faire<\/b>/.test(ligne('equipe_auth', 'inconnu', 'bloquant')), 'un inconnu n’est jamais présenté « À faire »');
  await mutant('inconnu rendu « À faire »', "return B.neutre('Inconnu');", "return B.traitement('en-attente', lib('À faire'));", mm => { if (/À faire/.test(mm.ligneHtml(L('equipe_auth', 'Équipe', 'bloquant', 'inconnu'), ctx()))) throw new Error('inconnu à faire'); });
  await mutant('mention « Bloque l’ouverture » retirée', "if (l.etat === 'partiel' && l.classe === 'bloquant')", "if (false)", mm => { if (!mm.ligneHtml(L('station_horaires', 'Équipe', 'bloquant', 'partiel'), ctx()).includes('Bloque')) throw new Error('mention absente'); });
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B1B}\u{2B1C}]/u;
  ok(!EMOJI.test(JS) && !EMOJI.test(HTML.replace('\u2630 Menu', '')) && // \u2630 : glyphe texte du bouton Menu commun à toutes les pages, pas un emoji
     !EMOJI.test(M.pageHtml(m, ctx())), 'aucun emoji dans le module, la page, ni le rendu');

  // R5 : une action par étape, vers un écran qui existe ; sans écran, un geste réservé sans bouton ; rien sur une étape faite.
  console.log('R5 actions');
  const liens = [];
  Object.keys(M.ETAPES).forEach(k => { if (M.ETAPES[k].lien) liens.push(M.ETAPES[k].lien.href); });
  ok(liens.length >= 5 && liens.every(h => fs.existsSync(path.join(__dirname, h.split('#')[0]))), 'chaque lien d’action vise un écran présent dans le dépôt');
  const ancres = liens.filter(h => h.includes('#')).map(h => h.split('#'));
  ok(ancres.length >= 3 && ancres.every(([f, a]) => lire(f).includes('id="' + a + '"')), 'chaque ancre existe dans la page visée');
  ok((ligne('carburant_commande', 'a_faire', 'dégradé').match(/<a /g) || []).length === 0 && ligne('carburant_commande', 'a_faire', 'dégradé').includes('Geste réservé au créateur'), 'sans écran : « Geste réservé au créateur », aucun bouton');
  ok((ligne('carburant_cuves', 'a_faire', 'bloquant').match(/<a /g) || []).length === 1, 'une seule action sur une étape qui a un écran');
  ok(!/<a |mer-geste/.test(ligne('carburant_cuves', 'fait', 'bloquant')), 'aucune action sur une étape faite');
  ok(!/<a /.test(M.ligneHtml(L('site_fiche', 'Identité', 'bloquant', 'a_faire'), ctx())) && M.ligneHtml(L('site_fiche', 'Identité', 'bloquant', 'a_faire'), ctx()).includes('Geste réservé au créateur'), 'Admin Sites : geste réservé pour le gérant');
  ok(/<a [^>]*NEXUS-Admin-Sites-v1\.html/.test(M.ligneHtml(L('site_fiche', 'Identité', 'bloquant', 'a_faire'), ctx({ estCreateur: true }))), 'Admin Sites : lien pour le créateur');
  ok(!/<a |<button/.test(M.ligneHtml(L('acces_createur', 'Identité', 'optionnel', 'a_faire'), ctx())), 'l’accord du créateur est informatif, sans bouton');
  ok(M.ligneHtml(L('cle_future', 'Équipe', 'bloquant', 'a_faire'), ctx()).includes('cle_future') && /Geste réservé/.test(M.ligneHtml(L('cle_future', 'Équipe', 'bloquant', 'a_faire'), ctx())), 'une clé inconnue de l’écran s’affiche par sa clé, en geste réservé');
  await mutant('bouton sur un geste réservé', "return '<span class=\"mer-geste\">' + GESTE + '</span>';", "return '<a class=\"mer-action\" href=\"#\">Agir</a>';", mm => { if (/href="#"/.test(mm.ligneHtml(L('carburant_commande', 'Carburants', 'dégradé', 'a_faire'), ctx()))) throw new Error('bouton sans destination'); });
  await mutant('action sur une étape faite', "if (l.etat === 'fait' || e.info) return '';", "if (e.info) return '';", mm => { if (/<a /.test(mm.ligneHtml(L('carburant_cuves', 'Carburants', 'bloquant', 'fait'), ctx()))) throw new Error('action sur fait'); });
  ok(!/\?site=|URLSearchParams|location\.search/.test(sansComm(HTML) + sansComm(JS)), 'aucun paramètre ?site= : le site vient de nexusRequireAuth');

  // R6 : lecture en échec, fonction absente, réponse illisible : message lisible, jamais vide, jamais un « à faire » inventé.
  console.log('R6 erreur de lecture');
  const cas = [['erreur rpc (fonction absente)', CLIENT(null, { message: 'function does not exist' })], ['réponse non tableau', CLIENT({})], ['état inconnu', CLIENT([Object.assign({}, ACCES), L('x', 'Équipe', 'bloquant', 'bizarre')])],
    ['colonne de synthèse manquante', CLIENT([ACCES, Object.assign(L('y', 'Équipe', 'bloquant', 'a_faire'), { n_fait: undefined })])], ['ligne d’accès absente', CLIENT([L('site_fiche', 'Identité', 'bloquant', 'a_faire')])],
    ['exception réseau', { rpc: () => { throw new Error('réseau'); } }]];
  for (const [nom, cl] of cas) { const r = await M.lire(cl, 's'); ok(r.etat === 'erreur' && !r.modele, 'lecture illisible = erreur (' + nom + ')'); }
  const vide = await M.lire(CLIENT([]), 's'); ok(vide.etat === 'vide', 'tableau vide = état vide, jamais « prête »');
  ok(M.MESSAGES.erreur === 'Lecture impossible : réessayez. Aucune étape n’est affichée.' && HTML.includes('Réessayer'), 'message d’erreur lisible et bouton « Réessayer »');
  ok(/function erreur\(\)[\s\S]*?M\.MESSAGES\.erreur/.test(HTML) && /if \(lecture\.etat === 'erreur'\) \{ erreur\(\); return; \}/.test(HTML), 'la page affiche l’erreur et ne rend aucune étape');
  await mutant('erreur de lecture rendue en vide', "if (!r || r.error || !Array.isArray(r.data)) return { etat: 'erreur' };", "if (!r || r.error || !Array.isArray(r.data)) return { etat: 'vide' };", async mm => { const r = await mm.lire(CLIENT(null, { message: 'x' }), 's'); if (r.etat !== 'erreur') throw new Error('erreur masquée'); });
  await mutant('état inconnu ramené à « à faire »', "ETATS.indexOf(l.etat) !== -1 &&", "true &&", async mm => { const r = await mm.lire(CLIENT([ACCES, L('x', 'Équipe', 'bloquant', 'bizarre')]), 's'); if (r.etat !== 'erreur') throw new Error('état inventé accepté'); });
  await mutant('accès absent toléré', "if (!acces) return null;", "", mm => { if (mm.modele([L('site_fiche', 'Identité', 'bloquant', 'a_faire')]) !== null) throw new Error('sans accès accepté'); });
  const carte = M.carteErreurHtml();
  ok(/Lecture impossible/.test(carte) && /NEXUS-Mise-En-Route-v1\.html/.test(carte) && !/À faire|Bloquant/.test(carte), 'la carte de Paramètres Station dit l’échec, renvoie vers l’écran, sans compte ni badge');

  // R7 : accès. Créateur sans accord : aucune étape ; non-gérant : écran réservé.
  console.log('R7 accès');
  const sansAcces = M.modele([Object.assign({}, ACCES, { etat: 'inconnu' }), L('site_fiche', 'Identité', 'bloquant', 'inconnu')]);
  ok(sansAcces.accesLisible === false, 'accès non lisible repéré par la ligne acces_site');
  const pAcces = M.pageHtml(sansAcces, ctx({ estCreateur: true }));
  ok(pAcces.includes('Accord du site requis') && !/mer-ligne|psec|data-count/.test(pAcces), 'créateur sans accord : message et aucune étape');
  ok(M.carteHtml(sansAcces) === '', 'aucune carte de synthèse quand l’accès n’est pas lisible');
  ok(/employee\.role === 'gerant' \|\| employee\.est_createur === true/.test(HTML) && HTML.includes('Cet écran est réservé au gérant') === false && M.MESSAGES.reserve === 'Cet écran est réservé au gérant.', 'seuls le gérant et le créateur lisent ; les autres voient « réservé au gérant »');
  await mutant('accès toujours lisible', "accesLisible: acces.etat === 'fait'", "accesLisible: true", mm => { if (mm.modele([Object.assign({}, ACCES, { etat: 'inconnu' }), L('a', 'Équipe', 'bloquant', 'inconnu')]).accesLisible) throw new Error('accès forcé'); });

  // R8 : « déjà vu » dans le navigateur seulement, sous try/catch, écrit après l'affichage ; première visite sans surbrillance.
  console.log('R8 déjà vu');
  const mem = { d: {}, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = v; } };
  ok(M.lireVu(mem, 's') === null && M.nouveauxFaits(M.lireVu(mem, 's'), m).length === 0, 'première visite : aucune mise en évidence');
  M.ecrireVu(mem, 's', M.lignesDuModele(m));
  ok(Object.keys(mem.d).join() === 'nexus_mise_en_route_vu_v1:s', 'clé nexus_mise_en_route_vu_v1:<site>');
  const apres = M.modele(LIGNES.map(l => l.cle === 'site_fiche' ? Object.assign({}, l, { etat: 'fait' }) : l));
  ok(M.nouveauxFaits(M.lireVu(mem, 's'), apres).join() === 'site_fiche', 'une étape passée à « fait » depuis la dernière visite est repérée');
  ok(M.ligneHtml(L('site_fiche', 'Identité', 'bloquant', 'fait'), ctx({ nouveaux: ['site_fiche'] })).includes('Fait depuis votre dernière visite'), 'texte fixe « Fait depuis votre dernière visite »');
  ok((M.pageHtml(apres, ctx({ nouveaux: ['site_fiche'] })).match(/mer-surligne/g) || []).length === 1, 'une seule mise en évidence');
  const casse = { getItem() { throw new Error('refusé'); }, setItem() { throw new Error('refusé'); } };
  ok(M.lireVu(casse, 's') === null && M.ecrireVu(casse, 's', M.lignesDuModele(m)) === false, 'stockage refusé : aucune exception, première visite');
  ok(M.lireVu({ getItem: () => '{pas du json' }, 's') === null, 'valeur illisible : première visite');
  ok(!/supabase|rpc|\.from\(/.test(sansComm(JS).slice(sansComm(JS).indexOf('function lireVu'), sansComm(JS).indexOf('return { FONCTION'))), 'la mémoire de visite ne touche jamais la base');
  ok(HTML.indexOf('M.pageHtml(m, ctx)') < HTML.indexOf('M.ecrireVu(') && HTML.indexOf('M.ecrireVu(') < HTML.indexOf("sortir('ready', m.accesLisible);", HTML.indexOf('M.ecrireVu(')), 'la mémoire s’écrit après l’affichage');
  await mutant('lecture du stockage non protégée', "} catch (e) { return null; }\n  }\n  function ecrireVu", "} finally {}\n  }\n  function ecrireVu", mm => { mm.lireVu(casse, 's'); });

  // R9 : mouvement. Durées lues des jetons, cascade plafonnée, rien d'animé sur Bloquant ni Inconnu, reduced-motion.
  console.log('R9 mouvement');
  const css = HTML.slice(HTML.indexOf('<style>'), HTML.indexOf('</style>'));
  const sansVar = css.replace(/var\([^)]*\)/g, '');
  ok(!/(transition|animation)[^;{}]*\b\d*\.?\d+m?s\b/.test(sansVar.replace(/calc\([^;]*\)/g, '')) && !/cubic-bezier|\bease\b/.test(sansVar), 'aucune durée ni courbe en dur dans les styles de la page');
  ok(/animation:mer-surligne calc\(var\(--m-d-fade, 320ms\) \* 2\.5\)/.test(css), 'la mise en évidence dure 2,5 fois le jeton --m-d-fade (800 ms)');
  ok(/--d:min\(calc\(var\(--m-stagger, 60ms\) \* var\(--i, 0\)\), calc\(var\(--m-d-reveal, 300ms\) \* \.8\)\)/.test(css), 'la cascade est plafonnée à 80 % de --m-d-reveal (240 ms)');
  ok(/@media \(prefers-reduced-motion:reduce\)\{\*\{transition:none !important; animation:none !important;\}\}/.test(css), 'prefers-reduced-motion coupe toute animation');
  ok(!/@keyframes[^}]*\b(width|height|top|left|margin|padding)\b/.test(css), 'les keyframes n’animent aucune propriété de mise en page');
  const bloq = M.pageHtml(m, ctx());
  ok(!/class="psec mer-theme m-in[^"]*"[^>]*data-theme-nom="Identité"/.test(bloq) && !/class="psec mer-theme m-in[^"]*"[^>]*data-theme-nom="Équipe"/.test(bloq), 'un thème qui porte un Bloquant ou un Inconnu n’a pas la cascade');
  ok(/class="psec mer-theme m-in[^"]*"[^>]*data-theme-nom="Carburants"/.test(bloq), 'Carburants (bloquant fait, dégradé à faire) garde la cascade : seuls Bloquant non fait et Inconnu l\u2019excluent');
  const calme = M.pageHtml(M.modele([ACCES, L('carburant_cuves', 'Carburants', 'bloquant', 'fait'), L('carburant_commande', 'Carburants', 'dégradé', 'a_faire')]), ctx());
  ok(/m-in/.test(calme), 'un thème sans Bloquant ni Inconnu garde la cascade');
  await mutant('cascade sur un thème bloquant', "!t.lignes.some(sensible)", "true", mm => { if (/psec mer-theme m-in[^"]*"[^>]*data-theme-nom="Identité"/.test(mm.pageHtml(M.modele(LIGNES), ctx()))) throw new Error('animé malgré Bloquant'); });
  ok(/data-count="3" data-dec="0">3</.test(M.syntheseHtml(m.synthese)) && /data-bar="x"/.test(M.syntheseHtml(m.synthese)) && /data-ind/.test(M.syntheseHtml(m.synthese)), 'synthèse : Count Reveal pré-formaté, barre rattachée à son chiffre');
  ok(/nexus-reveal\.js\?v=/.test(HTML) && /NexusReveal\.init\(\)/.test(HTML), 'Reveal existant, aucun compteur propre');
  ok(!/setInterval|requestAnimationFrame|setTimeout/.test(sansComm(HTML) + sansComm(JS)), 'aucune animation écrite à la main dans la page');

  // R10 : thème, polices, rayons, composants de la maison, accessibilité, vocabulaire.
  console.log('R10 charte');
  ok(/<script src="nexus-theme\.js[^"]*"><\/script>/.test(HTML.slice(0, HTML.indexOf('<style>'))), 'nexus-theme.js synchrone dans le head, avant les styles');
  const styleHors = css.replace(/:root\{[^}]*\}/g, '').replace(/:root\[data-theme="jour"\]\{[^}]*\}/g, '');
  ok(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(styleHors.replace(/var\([^)]*\)/g, '')) && !/#[0-9a-fA-F]{3,8}\b/.test(JS), 'aucune couleur en dur hors des deux blocs de jetons');
  ok(/:root\[data-theme="jour"\]\{/.test(css), 'bloc Jour présent');
  ok(/IBM Plex Sans/.test(css) && /IBM Plex Mono/.test(css) && !/font-family:[^;]*(Arial|Helvetica|Roboto|Inter|Georgia)/i.test(css), 'IBM Plex Sans et Mono seulement');
  ok(/\.card\{[^}]*border-radius:12px/.test(css) && /\.psec-head\{[^}]*border-radius:12px/.test(css) && /\.mer-action\{[^}]*border-radius:8px/.test(css) && /\.mer-btn\{[^}]*border-radius:8px/.test(css), 'rayons 12 px (cartes) et 8 px (boutons)');
  ok(/class="header nx-entete nx-entete--grand nx-entete--photo"/.test(HTML) && /nexus-badge-etat\.js/.test(HTML) && /nexus-reveal\.js/.test(HTML) && /nexus-skeleton\.css/.test(HTML) && /nsk-sec/.test(HTML) && /data-state="wait"/.test(HTML), 'composants de la maison : en-tête photo (nx-entete--grand, comme Achats), badge, Reveal, Skeleton (état de chargement)');
  ok(/class="card mer-synthese"/.test(M.syntheseHtml(m.synthese)) && /section-label/.test(M.syntheseHtml(m.synthese)) && /class="psec[ "]/.test(html) && /psec-head/.test(html), 'cartes .card, .section-label et .psec de la maison');
  ok(!/<table|<details|<summary/.test(M.pageHtml(m, ctx()) + HTML), 'aucun tableau, un seul niveau de chevron (pas de details imbriqué)');
  ok(!/—/.test(JS + HTML + M.pageHtml(m, ctx())), 'aucun tiret cadratin dans les textes');
  ok(/min-height:44px/.test(css) && /\.mer-action\{[^}]*min-height:44px/.test(css) && /\.menu-btn\{[^}]*min-height:44px/.test(css), 'cibles d’au moins 44 px (boutons, actions, en-têtes de thème)');
  ok(!/\bélément/.test(M.pageHtml(m, ctx()) + HTML.replace(/<script[\s\S]*?<\/script>/g, '')), 'vocabulaire écran : « étapes », jamais « éléments »');
  ok(/aria-expanded/.test(html) && /role="img"/.test(M.syntheseHtml(m.synthese)), 'accordéon annoncé (aria-expanded) et barre nommée (role img, aria-label)');
  ok(/:focus-visible/.test(css), 'focus visible');

  // R11 : entrées. Paramètres Station et Admin Sites ; auth et banc.
  console.log('R11 entrées et registres');
  const PS = lire('NEXUS-Parametres-Station-v1.html'), AS = lire('NEXUS-Admin-Sites-v1.html');
  ok(PS.indexOf('id="cardMiseEnRoute"') > PS.indexOf('id="secGeneral"') && PS.indexOf('id="cardMiseEnRoute"') < PS.indexOf('id="cardIdentiteSite"'), 'carte « Mise en route » en tête de Général, avant « Site & forfait »');
  ok(/id="ligneMiseEnRoutePrete"/.test(PS) && /ligneDiscreteHtml/.test(PS), 'ligne discrète « Station prête » dans la carte « Site & forfait »');
  ok(M.ligneDiscreteHtml() === 'Station prête · <a href="NEXUS-Mise-En-Route-v1.html">Voir la mise en route</a>', 'texte de la ligne discrète');
  ok(/employee\.role === 'gerant' \|\| employee\.est_createur === true/.test(PS) && /lecture\.etat === 'erreur'/.test(PS), 'carte réservée au gérant et au créateur, erreur de lecture traitée');
  ok(/nexus-mise-en-route\.js\?v=[\w-]+/.test(PS) && /nexus-mise-en-route\.js\?v=[\w-]+/.test(HTML), '?v= posé sur le nouveau module dans les deux pages qui le chargent');
  ok(/id="btnMiseEnRoute"/.test(AS) && /nexus_site_consulte_createur', siteActif\.site_id\);\s*window\.location\.href = 'NEXUS-Mise-En-Route-v1\.html'/.test(AS) && /!siteActif\.acces_createur_autorise[\s\S]{0,200}Non habilité/.test(AS), 'Admin Sites : mécanisme de consultation existant, refus sans accord');
  const AUTH = lire('nexus-auth.js');
  ok(/NEXUS_PAGES_CONSULTATION = \[[\s\S]*'NEXUS-Mise-En-Route-v1\.html'[\s\S]*?\];/.test(AUTH), 'page classée en consultation (aucun service à ouvrir)');
  const versions = new Set(); fs.readdirSync(__dirname).filter(f => /^NEXUS-.*\.html$/.test(f)).forEach(f => { const x = lire(f).match(/nexus-auth\.js\?v=([\w-]+)/); if (x) versions.add(x[1]); });
  ok(versions.size === 1, 'nexus-auth.js modifié : toutes les pages qui le chargent portent le même ?v= (' + [...versions].join() + ')');

  // R12 : recette Guardian 7840242465. Prochaine étape visible, pas de redite, sommaire, badge à droite.
  console.log('R12 recette : premières étapes, redite, sommaire, alignement');
  const bl = (cle, etat, rang) => L(cle, 'Imports', 'bloquant', etat, { rang });
  const MQ = M.modele([ACCES, bl('import_premier', 'a_faire', 2), L('equipe_comptes', 'Équipe', 'dégradé', 'a_faire'), bl('station_ligne', 'partiel', 3), bl('equipe_auth', 'inconnu', 4), bl('carburant_cuves', 'a_faire', 5), bl('inventaire_zones', 'a_faire', 6), bl('site_fiche', 'fait', 7)]);
  ok(M.premieres(MQ).map(l => l.cle).join() === 'import_premier,station_ligne,carburant_cuves', 'À faire en premier : les trois premières bloquantes non faites, dans l\u2019ordre reçu');
  ok(M.premieres(MQ).length <= 3, 'au plus trois étapes');
  const bloc = M.syntheseHtml(MQ.synthese, MQ, ctx());
  ok(/À faire en premier/.test(bloc) && /data-cle="import_premier"/.test(bloc) && !/data-cle="equipe_auth"/.test(bloc) && !/data-cle="site_fiche"/.test(bloc), 'le bloc est dans la carte de synthèse, sans inconnu ni étape faite ni dégradé');
  ok(/Ouvrir Import/.test(bloc) && (bloc.match(/Ouvrir Paramètres Station/g) || []).length === 2 && M.syntheseHtml(MQ.synthese, M.modele([ACCES, bl('inventaire_zones', 'a_faire', 2)]), ctx()).includes('Geste réservé au créateur'), 'chaque étape du bloc a son action unique, ou « Geste réservé au créateur » sans écran')
  const PQ = M.modele([ACCES.n_bloquants_restants === 0 ? ACCES : Object.assign({}, ACCES, { n_bloquants_restants: 0, n_inconnus_bloquants: 2 }), Object.assign(bl('equipe_auth', 'inconnu', 4), { n_bloquants_restants: 0, n_inconnus_bloquants: 2 }), Object.assign(bl('objectifs_valider', 'inconnu', 5), { n_bloquants_restants: 0, n_inconnus_bloquants: 2 }), Object.assign(bl('site_fiche', 'a_faire', 6), { n_bloquants_restants: 0, n_inconnus_bloquants: 2 })]);
  ok(M.statut(PQ.synthese) === 'presque' && M.premieres(PQ).map(l => l.cle).join() === 'equipe_auth,objectifs_valider' && /À vérifier en premier/.test(M.syntheseHtml(PQ.synthese, PQ, ctx())), '« Presque prête » : le bloc liste les bloquants inconnus à vérifier');
  ok(M.premieres(M.modele([Object.assign({}, ACCES), Object.assign(bl('site_fiche', 'fait', 2), { prete: true })])).length === 0, 'station prête : aucun bloc');
  await mutant('tri local des premières étapes', ".filter(voulu).slice(0, MAX_PREMIERES)", ".filter(voulu).sort((a, b) => b.rang - a.rang).slice(0, MAX_PREMIERES)", mm => { if (mm.premieres(MQ.recues ? mm.modele(MQ.recues) : MQ).map(l => l.cle).join() !== 'import_premier,station_ligne,carburant_cuves') throw new Error('ordre changé'); });
  await mutant('plus de trois étapes', ".slice(0, MAX_PREMIERES)", "", mm => { if (mm.premieres(mm.modele(MQ.recues)).length > 3) throw new Error('plus de trois'); });
  await mutant('étape faite dans le bloc', "l.etat === 'a_faire' || l.etat === 'partiel'", "true", mm => { if (mm.premieres(mm.modele(MQ.recues.concat([]))).some(l => l.etat === 'fait' || l.etat === 'inconnu')) throw new Error('fait ou inconnu dans le bloc'); });
  const code12 = sansComm(JS).slice(sansComm(JS).indexOf('function premieres'), sansComm(JS).indexOf('function sommaireHtml'));
  ok(!/\.sort\(|\.length\s*[-+*\/]/.test(code12), 'ni tri ni décompte dans le bloc des premières étapes');
  // Redite
  const detInconnu = L('objectifs_valider', 'Équipe', 'bloquant', 'inconnu', { detail: 'Droit de valider les objectifs : à vérifier par le créateur' });
  const hi = M.ligneHtml(detInconnu, ctx());
  ok((hi.match(/à vérifier par le créateur/gi) || []).length === 1 && (hi.match(/Geste réservé au créateur/g) || []).length === 1, 'inconnu dont le détail dit déjà « à vérifier » : une seule mention, plus un seul « Geste réservé au créateur »');
  ok(M.ligneHtml(L('equipe_auth', 'Équipe', 'bloquant', 'inconnu', { detail: 'Lecture réservée.' }), ctx()).includes('À vérifier par le créateur'), 'détail muet : la consigne reste écrite');
  await mutant('consigne répétée malgré le détail', "!DIT_VERIFIER.test(l.detail)", "true", mm => { if ((mm.ligneHtml(detInconnu, ctx()).match(/à vérifier par le créateur/gi) || []).length !== 1) throw new Error('redite'); });
  // Sommaire
  const so = M.sommaireHtml(m);
  ok(/<nav class="card mer-sommaire"/.test(so) && /section-label/.test(so) && /href="#mer-th-1"/.test(so) && /Identité<\/span><span class="mer-theme-compte">1 sur 2/.test(so), 'sommaire : composants de la maison, ancres, « n sur N » lus dans la fonction');
  ok(M.pageHtml(m, ctx()).includes('id="mer-th-1"') && M.pageHtml(m, ctx()).includes('id="mer-th-3"'), 'chaque ancre du sommaire a sa cible');
  ok(/\.mer-gauche\{[^}]*position:sticky/.test(css.replace(/@media/g, '@media').replace(/\}\}/g, '}}')) , 'colonne gauche collante à l\u2019écran large');
  ok(/\.mer-sommaire\{display:none;\}/.test(css), 'sommaire absent du premier écran étroit');
  await mutant('sommaire avec un compte local', "t.nFait + ' sur ' + t.nTotal + '</span></a></li>'", "t.lignes.length + ' sur ' + t.nTotal + '</span></a></li>'", mm => { if (!/Identité<\/span><span class="mer-theme-compte">1 sur 2/.test(mm.sommaireHtml(mm.modele(LIGNES)))) throw new Error('compte local'); });
  // Alignement du badge
  ok(/\.mer-ligne-tete\{[^}]*display:flex[^}]*justify-content:space-between/.test(css) && !/\.mer-ligne-tete\{[^}]*flex-wrap:wrap/.test(css) && /\.mer-badge-zone\{[^}]*flex-shrink:0/.test(css) && /\.mer-libelle\{[^}]*min-width:0/.test(css), 'titre long : il passe à la ligne, le badge reste à droite');
  ok(/mer-badge-zone/.test(M.ligneHtml(detInconnu, ctx())), 'badge dans sa zone à droite');

  // R13 : en-tête photo (Guardian 7840420847), même construction que NEXUS-Achats-v1.html.
  console.log('R13 en-tête photo');
  const tailles = [800, 1200, 1600];
  const entete = h => { const m = h.match(/<header class="header nx-entete nx-entete--grand nx-entete--photo"[\s\S]*?<\/header>/); return m ? m[0] : ''; };
  const photoOk = h => { const e = entete(h); const img = (e.match(/<img [^>]*>/) || [''])[0];
    if (!img) return false;
    const srcset = (img.match(/srcset="([^"]*)"/) || [])[1] || '';
    return tailles.every(t => srcset.includes('assets/mise-en-route/mise-en-route-entete-' + t + '.webp ' + t + 'w'))
      && /src="assets\/mise-en-route\/mise-en-route-entete-1200\.webp"/.test(img) && /sizes="\(min-width:1100px\) 1100px, 100vw"/.test(img)
      && /width="1600" height="533"/.test(img) && /alt=""/.test(img) && !/loading="lazy"/.test(img) && /aria-hidden="true"/.test(e); };
  ok(photoOk(HTML), 'photo servie par srcset (800, 1200, 1600), dimensions posées, non différée, décorative');
  ok(tailles.every(t => fs.existsSync(path.join(__dirname, 'assets/mise-en-route/mise-en-route-entete-' + t + '.webp'))), 'les trois fichiers de la photo existent');
  const refAchats = lire('NEXUS-Achats-v1.html');
  ok(!/assets\/achats\//.test(HTML) && /assets\/achats\/achats-banniere/.test(refAchats), 'aucune photo d\u2019Achats copiée : la page sert ses propres fichiers');
  const mutHtml = (nom, de, vers) => { ok(HTML.includes(de), 'ancre du mutant « ' + nom + ' »'); ok(!photoOk(HTML.replace(de, vers)), 'mutant tué : ' + nom); };
  mutHtml('image sans srcset', ' srcset="assets/mise-en-route/mise-en-route-entete-800.webp 800w, assets/mise-en-route/mise-en-route-entete-1200.webp 1200w, assets/mise-en-route/mise-en-route-entete-1600.webp 1600w"', '');
  mutHtml('chemin d\u2019Achats copié', 'src="assets/mise-en-route/mise-en-route-entete-1200.webp"', 'src="assets/achats/achats-banniere-1200.webp"');
  mutHtml('image différée', 'width="1600" height="533"', 'width="1600" height="533" loading="lazy"');
  mutHtml('dimensions retirées', ' width="1600" height="533"', '');
  const PHOTO_CSS = lire('nexus-entete-photo.css');
  ok(/--nx-photo-texte:#EDF1F5/.test(PHOTO_CSS) && /\.nx-entete\.nx-entete--photo \.nx-titre\{color:var\(--nx-ph-t\);\}/.test(PHOTO_CSS) && /\.nx-entete\.nx-entete--photo \.nx-station\{color:var\(--nx-ph-m\);\}/.test(PHOTO_CSS), 'sur la photo (large), titre, œil et site en jetons de zone de la feuille partagée nexus-entete-photo.css ; le contraste résolu par thème et largeur est éprouvé dans test_mise_en_route_entete_contraste_20261218.js');
  ok(!/:root\[data-theme="jour"\]\{[^}]*--nx-photo/.test(HTML) && !/--nx-photo|--mer-photo/.test(HTML), 'la page ne redéfinit aucun jeton de la photo (feuille partagée seule, Jour compris)');
  ok(/nexus-entete-photo\.css\?v=[\w-]+/.test(HTML) && HTML.indexOf('href="nexus-entete-photo.css') > HTML.indexOf('href="nexus-entete.css'), 'feuille partagée chargée après nexus-entete.css');
  ok(/\.nx-entete\.nx-entete--photo > \.menu-btn\{position:absolute; top:10px; right:10px;/.test(PHOTO_CSS) && /@container \(min-width:900px\)\{[^]*\.nx-photo\{position:absolute; top:0; right:0;/.test(PHOTO_CSS) && /\.nx-entete\.nx-entete--photo\{container-type:inline-size; display:block; min-height:0; padding:0; background:var\(--h-panneau\);\}/.test(PHOTO_CSS) && !/@media/.test(PHOTO_CSS.replace(/\/\*[^]*?\*\//g, '')), 'bouton Menu posé sur la photo ; en-tête étroit (< 900 px de conteneur) : bande 3:1 puis texte dessous ; large (GRAND-ECRAN lot 1) : volet photo à droite, texte en haut à gauche ; disposition choisie par @container, jamais par @media de fenêtre');
  ok(!/class="retour"|id="merRetour"/.test(HTML) && /nexus-header-nav\.js/.test(HTML) && /href="NEXUS-App-v1\.html" class="menu-btn"/.test(HTML), 'un seul « Précédent » (celui de l\u2019en-tête partagé), menu conservé');

  // R14 : vocabulaire du gérant (point 5 de 7840242465, règle 18 de #663). Les titres sont portés par la page : aucun jargon visible.
  console.log('R14 jargon');
  const JARGON = [/\bworkers?\b/i, /\bocr\b/i, /\bworkflows?\b/i, /\bvalider\b(?! les objectifs)/i, /\brls\b/i, /\bjwt\b/i, /\bbatch(es)?\b/i, /\bcron\b/i, /\bsql\b/i, /\bjobs?\b/i, /\bauth\b/i, /\bapi\b/i, /\btokens?\b/i, /\bsupabase\b/i, /\bgithub\b/i, /\bbattement\b/i, /\bp_site\b/, /_/];
  const jargon = textes => { for (const t of textes) for (const r of JARGON) if (r.test(t)) throw new Error('jargon ' + r + ' : ' + t); };
  const titres = mm => Object.keys(mm.ETAPES).map(k => mm.ETAPES[k].libelle).concat([mm.INCONNUE.libelle]);
  ok(titres(M).length === 23, 'les 22 étapes de la liste (hors accès) et le titre neutre portent un libellé');
  jargon(titres(M)); ok(true, 'aucun titre de la table de libellés ne contient de terme technique');
  ok(M.ETAPES.import_worker_ocr.libelle === 'Lecteur de documents' && M.ETAPES.objectifs_valider.libelle === 'Droit de valider les objectifs', '« Lecteur de documents » et « Droit de valider les objectifs »');
  const messages = Object.keys(M.MESSAGES).map(k => M.MESSAGES[k]).concat([M.GESTE, M.A_VERIFIER]);
  jargon(messages); ok(true, 'aucun terme technique dans les messages de la page');
  // Texte rendu : tout le HTML visible d'une page complète (hors attributs) passe la même vérification.
  const tousLesEtats = Object.keys(M.ETAPES).map((k, i) => L(k, 'Équipe', i % 2 ? 'bloquant' : 'dégradé', ['a_faire', 'partiel', 'inconnu', 'fait'][i % 4], { detail: 'Un droit de valider les objectifs est accordé' }));
  const rendu = M.pageHtml(M.modele([ACCES].concat(tousLesEtats)), ctx({ estCreateur: true })).replace(/<[^>]*>/g, ' ');
  jargon(rendu.split(/\s{2,}/)); ok(true, 'le texte rendu pour les 23 étapes ne contient aucun terme technique ni clé à tiret bas');
  const mutJ = (nom, de, vers) => { ok(JS.includes(de), 'ancre du mutant « ' + nom + ' »'); let tue = false; try { jargon(titres(charger(JS.replace(de, vers)))); } catch (e) { tue = true; } ok(tue, 'mutant tué : ' + nom); };
  mutJ('« worker OCR » comme titre', "libelle: 'Lecteur de documents'", "libelle: 'Worker OCR'");
  mutJ('« valider » nu comme titre', "libelle: 'Droit de valider les objectifs'", "libelle: 'Premier droit valider'");
  mutJ('clé recopiée comme titre', "libelle: 'Zones d\u2019inventaire'", "libelle: 'inventaire_zones'");
  mutJ('« workflows » dans un titre', "libelle: 'Fériés et vacances'", "libelle: 'Fériés des workflows'");
  mutJ('« API » dans un titre', "libelle: 'Classeur des recettes'", "libelle: 'Classeur API des recettes'");
  await mutant('clé technique affichée pour une étape inconnue', "const INCONNUE = { libelle: 'Autre étape' };", "const INCONNUE = { libelle: 'cle_brute' };", mm => jargon(titres(mm)));

  // R15 : page réservée à l'ouverture (décision du gérant 18/12, Guardian 7846635630). État persistant, jamais déduit de « prête ».
  console.log('R15 clôture de la mise en route');
  // client factice : from(table).select(c).eq(k, v) ; from(table).update(o).eq().is().select(c) ; chaque appel est journalisé.
  const clientSites = (resultat, journal) => ({ from(table) { const j = { table, op: null, filtres: [] }; journal && journal.push(j);
    const chaine = { select(c) { if (!j.op) j.op = 'select'; j.colonnes = c; return chaine; }, update(o) { j.op = 'update'; j.valeurs = o; return chaine; }, eq(k, v) { j.filtres.push(['eq', k, v]); return chaine; }, is(k, v) { j.filtres.push(['is', k, v]); return chaine; },
      // MER-HOTFIX-1 : client STRICT sur `sites`, comme PostgREST : une colonne inconnue (select, update, filtre) refuse toute la requête.
      then(res, rej) { const inconnues = [].concat(j.colonnes ? String(j.colonnes).split(',').map(x => x.trim()).filter(x => x && x !== '*') : [], j.valeurs ? Object.keys(j.valeurs) : [], j.filtres.map(f => f[1])).filter(c => !COLONNES_SITES.has(c));
        const r = inconnues.length ? { data: null, error: { code: '42703', message: 'column sites.' + inconnues[0] + ' does not exist' } } : resultat; return Promise.resolve(r).then(res, rej); } }; return chaine; } });
  const LE = '2026-12-18T23:30:00.000Z';
  // Le client strict refuse bien une colonne inconnue (le défaut de Production : fuseau_horaire n'existe pas sur sites).
  ok((await M.lireClos(clientSites({ data: [{ mise_en_route_close_le: null, timezone: 'Europe/Paris' }], error: null }), 's')).etat === 'ouverte', 'client strict : la lecture de lireClos passe sur le schéma réel (colonnes mise_en_route_close_le et timezone)');
  await mutant('colonne inexistante dans le select (fuseau_horaire)', "select(COLONNE_CLOS + ', timezone')", "select(COLONNE_CLOS + ', fuseau_horaire')", async mm => { const x = await mm.lireClos(clientSites({ data: [{ mise_en_route_close_le: null }], error: null }), 's'); if (x.etat !== 'ouverte') throw new Error('refusé par le schéma : ' + x.etat); });
  ok((await M.lireClos(clientSites({ data: [{ mise_en_route_close_le: LE, timezone: 'Europe/Paris' }], error: null }), 's')).fuseau === 'Europe/Paris', 'le fuseau lu est celui de la colonne timezone');
  ok(M.closeHtml({ le: LE, fuseau: 'Europe/Paris' }).includes('close le 19 décembre 2026.') && !M.closeHtml({ le: LE, fuseau: 'Europe/Paris' }).includes('UTC'), 'fuseau lisible : date du site, sans « (UTC) »');
  await mutant('fuseau lu dans la mauvaise propriété', "typeof ligne.timezone === 'string' ? ligne.timezone : null", "typeof ligne.fuseau_horaire === 'string' ? ligne.fuseau_horaire : null", async mm => { const x = await mm.lireClos(clientSites({ data: [{ mise_en_route_close_le: LE, timezone: 'Europe/Paris' }], error: null }), 's'); if (x.fuseau !== 'Europe/Paris') throw new Error('fuseau perdu'); });
  const rOuverte = await M.lireClos(clientSites({ data: [{ mise_en_route_close_le: null, timezone: 'Europe/Paris' }], error: null }), 'site-x');
  const rClose = await M.lireClos(clientSites({ data: [{ mise_en_route_close_le: LE, timezone: 'Europe/Paris' }], error: null }), 'site-x');
  ok(rOuverte.etat === 'ouverte' && rClose.etat === 'close' && rClose.le === LE, 'lecture : colonne nulle = en cours ; renseignée = close');
  const jr = []; await M.lireClos(clientSites({ data: [{ mise_en_route_close_le: null }], error: null }, jr), 's1');
  ok(jr.length === 1 && jr[0].table === 'sites' && jr[0].op === 'select' && /mise_en_route_close_le/.test(jr[0].colonnes) && JSON.stringify(jr[0].filtres) === '[["eq","site_id","s1"]]', 'un seul select sur sites, filtré par site');
  // Règle la plus sûre : lecture impossible = ERREUR, jamais « close » inventé ni parcours montré à tort.
  const illisibles = [['colonne absente (Production avant la migration)', { data: null, error: { code: '42703', message: 'column does not exist' } }], ['ligne invisible sous RLS', { data: [], error: null }], ['réponse non tableau', { data: {}, error: null }],
    ['clé absente de la ligne', { data: [{ timezone: 'Europe/Paris' }], error: null }], ['date illisible', { data: [{ mise_en_route_close_le: 'pas une date' }], error: null }], ['deux lignes', { data: [{ mise_en_route_close_le: null }, { mise_en_route_close_le: null }], error: null }]];
  for (const [nom, rep] of illisibles) ok((await M.lireClos(clientSites(rep), 's')).etat === 'erreur', 'lecture de la clôture impossible = erreur (' + nom + ')');
  ok((await M.lireClos({ from() { throw new Error('réseau'); } }, 's')).etat === 'erreur', 'exception réseau = erreur');
  await mutant('colonne absente lue comme « en cours »', "if (!r || r.error || !Array.isArray(r.data) || r.data.length !== 1) return { etat: 'erreur' };\n      const ligne", "if (!r || !Array.isArray(r.data) || r.data.length !== 1) return { etat: 'ouverte' };\n      const ligne", async mm => { const x = await mm.lireClos(clientSites({ data: null, error: { code: '42703' } }), 's'); if (x.etat !== 'erreur') throw new Error('parcours montré à tort'); });
  await mutant('erreur lue comme « close »', "if (!r || r.error || !Array.isArray(r.data) || r.data.length !== 1) return { etat: 'erreur' };\n      const ligne", "if (!r || r.error || !Array.isArray(r.data) || r.data.length !== 1) return { etat: 'close', le: new Date().toISOString() };\n      const ligne", async mm => { const x = await mm.lireClos(clientSites({ data: null, error: { code: '42703' } }), 's'); if (x.etat !== 'erreur') throw new Error('close inventé'); });
  // La page : station close = renvoi, aucun parcours ; lecture de la clôture AVANT celle de la fonction ; jamais déduite de prête.
  const vueClose = M.closeHtml(rClose);
  ok(/Mise en route close le 19 décembre 2026/.test(vueClose) && /NEXUS-Parametres-Station-v1\.html/.test(vueClose) && !/mer-ligne|psec|data-count|mer-page/.test(vueClose), 'station close : « close le » (jour du site), renvoi vers Paramètres Station, aucun parcours');
  ok(/close le 18 décembre 2026 \(UTC\)/.test(M.closeHtml({ le: LE, fuseau: null })) && /close le 18 décembre 2026 \(UTC\)/.test(M.closeHtml({ le: LE, fuseau: 'Pas/Un_fuseau' })), 'sans fuseau lisible : la date est donnée en UTC et le dit');
  ok(M.dateCloture('2026-12-31T23:30:00.000Z', 'Europe/Paris') === '1er janvier 2027', 'date calculée dans le fuseau du site (jour suivant à Paris)');
  const iClos = HTML.indexOf('M.lireClos('), iFonc = HTML.indexOf('M.lire(nexusClient');
  ok(iClos > 0 && iClos < iFonc && /clos\.etat === 'erreur'\) \{ erreur\(\)/.test(HTML) && /clos\.etat === 'close'\) \{ corps\.innerHTML = M\.closeHtml\(clos\)/.test(HTML), 'la page lit la clôture d\u2019abord : erreur lisible, ou renvoi, avant tout parcours');
  ok(!/synthese\.prete[^;]*close|close[^;]*synthese\.prete/.test(sansComm(HTML) + sansComm(JS)), 'la clôture n\u2019est jamais déduite de « prête »');
  const regleClos = h => /clos\.etat === 'close'\) \{ corps\.innerHTML = M\.closeHtml\(clos\)/.test(h) && !/synthese\.prete[^;]*closeHtml|closeHtml[^;]*synthese\.prete/.test(h);
  ok(regleClos(HTML) && !regleClos(HTML.replace("if (clos.etat === 'close') {", "if (lecture.modele && lecture.modele.synthese.prete) {")), 'mutant tué : fermeture sur « prête » lu en direct, sans état persistant');
  // Bouton : créateur seulement ; actif seulement si la fonction dit prête.
  const pretM = M.modele([Object.assign({}, ACCES, { prete: true, n_bloquants_restants: 0 }), Object.assign(L('site_fiche', 'Identité', 'bloquant', 'fait'), { prete: true, n_bloquants_restants: 0 })]);
  const presqueM = PQ, nonM = MQ;
  const btn = (mm, c) => M.cloture(mm, ctx({ estCreateur: c }));
  ok(!/disabled/.test(btn(pretM, true).match(/<button[^>]*id="merClore"[^>]*>/)[0]), 'station prête : le bouton « Clore la mise en route » est actif pour le créateur');
  ok(/id="merClore" disabled aria-disabled="true"/.test(btn(presqueM, true)) && /vérifié les étapes inconnues/.test(btn(presqueM, true)), '« Presque prête » : bouton inactif et la page dit pourquoi');
  ok(/id="merClore" disabled/.test(btn(nonM, true)) && /étapes bloquantes sont faites/.test(btn(nonM, true)), 'étapes bloquantes restantes : bouton inactif et la page dit pourquoi');
  ok(btn(pretM, false) === '' && !/merClore/.test(M.pageHtml(pretM, ctx({ estCreateur: false }))), 'le gérant (non créateur) ne voit pas le bouton');
  ok(/merClore/.test(M.pageHtml(pretM, ctx({ estCreateur: true }))), 'le créateur voit le bouton dans la page');
  await mutant('bouton actif en « Presque prête »', "const st = statut(m.synthese), actif = st === 'prete';", "const st = statut(m.synthese), actif = st === 'prete' || st === 'presque';", mm => { if (!/id=\"merClore\" disabled/.test(mm.cloture(presqueM, ctx({ estCreateur: true })))) throw new Error('actif en presque prête'); });
  await mutant('bouton visible du gérant', "if (!ctx.estCreateur) return '';", "", mm => { if (mm.cloture(pretM, ctx({ estCreateur: false })) !== '') throw new Error('gérant voit le bouton'); });
  // Confirmation dans la page, jamais de boîte native ; écriture = update simple filtré par site, une ligne exigée.
  ok(/id="merConfirme" hidden/.test(btn(pretM, true)) && /merConfirmer/.test(btn(pretM, true)) && !/\b(alert|confirm|prompt)\s*\(/.test(sansComm(HTML) + sansComm(JS)), 'confirmation dans la page, aucun alert, confirm ni prompt');
  const jw = []; const rOk = await M.clore(clientSites({ data: [{ mise_en_route_close_le: LE }], error: null }, jw), 's2', LE);
  ok(rOk.etat === 'ok' && jw.length === 1 && jw[0].table === 'sites' && jw[0].op === 'update' && jw[0].valeurs.mise_en_route_close_le === LE && Object.keys(jw[0].valeurs).length === 1 && JSON.stringify(jw[0].filtres) === '[["eq","site_id","s2"],["is","mise_en_route_close_le",null]]', 'écriture : un update de la seule colonne, filtré par site (et seulement si en cours)');
  ok((await M.clore(clientSites({ data: [], error: null }), 's', LE)).etat === 'refuse', 'aucune ligne modifiée : refus lisible, rien de clos');
  ok((await M.clore(clientSites({ data: null, error: { message: 'permission denied' } }), 's', LE)).etat === 'refuse', 'écriture refusée par la politique : refus lisible');
  ok(M.CLOTURE.refus.includes('Rien n\u2019est clos'), 'le message de refus est lisible');
  ok(!/\.rpc\(/.test(sansComm(JS).slice(sansComm(JS).indexOf('async function clore'), sansComm(JS).indexOf('const CLOTURE'))), 'aucun rpc pour la clôture (pas de fonction DEFINER)');
  await mutant('écriture sans filtre de site', ".update({ [COLONNE_CLOS]: maintenant }).eq('site_id', site)", ".update({ [COLONNE_CLOS]: maintenant })", async mm => { const j2 = []; await mm.clore(clientSites({ data: [{}], error: null }, j2), 's', LE); if (!j2[0].filtres.some(f => f[1] === 'site_id')) throw new Error('sans filtre de site'); });
  await mutant('succès annoncé sans ligne modifiée', "r.data.length !== 1) return { etat: 'refuse' };\n      return { etat: 'ok' }", "r.data.length > 1) return { etat: 'refuse' };\n      return { etat: 'ok' }", async mm => { const x = await mm.clore(clientSites({ data: [], error: null }), 's', LE); if (x.etat !== 'refuse') throw new Error('succès sans ligne'); });
  // Confirmation par boîte native : mutant sur la page.
  const confirmNatif = HTML.replace("if (cible.id === 'merClore') { conf.hidden = false; msg.textContent = ''; return; }", "if (cible.id === 'merClore') { if (!confirm('Clore ?')) return; }");
  ok(confirmNatif !== HTML && /\bconfirm\s*\(/.test(confirmNatif), 'mutant tué : confirmation par confirm natif (la règle « aucun confirm » le voit)');
  // Entrées : carte de Paramètres Station et carte d'Admin Sites.
  const PS2 = lire('NEXUS-Parametres-Station-v1.html'), AS2 = lire('NEXUS-Admin-Sites-v1.html');
  ok(/lireClos\(nexusClient, employee\.site_id\)/.test(PS2) && /clos\.etat === 'close'\) \{ ligne\.innerHTML = NexusMiseEnRoute\.ligneOuverteHtml\(clos\); ligne\.hidden = false; return; \}/.test(PS2) && PS2.indexOf('lireClos(nexusClient') < PS2.indexOf('NexusMiseEnRoute.lire(nexusClient'), 'Paramètres Station : station close = pas de carte, ligne « Station ouverte le … » ; lecture impossible = carte d\u2019erreur');
  ok(M.ligneOuverteHtml(rClose) === 'Station ouverte le 19 décembre 2026', 'ligne discrète « Station ouverte le <date> »');
  const carteVisibleSurClose = PS2.replace("if (clos.etat === 'close') { ligne.innerHTML = NexusMiseEnRoute.ligneOuverteHtml(clos); ligne.hidden = false; return; }", '');
  ok(carteVisibleSurClose !== PS2 && !/clos\.etat === 'close'/.test(carteVisibleSurClose), 'mutant tué : carte visible sur une station close (la règle de retrait de la carte disparaît)');
  ok(/siteActif\.mise_en_route_close_le\s*\n?\s*\? `<div class="note" id="miseEnRouteClose"[^`]*ligneCloseAdminHtml/.test(AS2) && !/href=[^`]*Mise-En-Route/.test(AS2.slice(AS2.indexOf('id="cardMiseEnRoute"'), AS2.indexOf('id="cardMiseEnRoute"') + 900)), 'Admin Sites : station close = « Mise en route close le … » sans lien ni bouton');
  ok(M.ligneCloseAdminHtml(rClose) === 'Mise en route close le 19 décembre 2026.' && !/<a /.test(M.ligneCloseAdminHtml(rClose)), 'texte Admin Sites sans lien');
  const lienSurClose = AS2.replace(/\$\{siteActif\.mise_en_route_close_le\s*\n\s*\? `<div class="note" id="miseEnRouteClose"[^`]*`/, '${siteActif.mise_en_route_close_le ? `<a href="NEXUS-Mise-En-Route-v1.html">Ouvrir</a>`');
  ok(lienSurClose !== AS2 && /href="NEXUS-Mise-En-Route-v1\.html">Ouvrir/.test(lienSurClose), 'mutant tué : lien Admin Sites vers une station close (la règle « sans lien » le voit)');
  ok(/nexus-mise-en-route\.js\?v=[\w-]+/.test(AS2), '?v= du module posé sur Admin Sites');

  console.log('\n' + n + ' vérifications, mutants tués');
})().catch(e => { console.error(e.message); process.exit(1); });
