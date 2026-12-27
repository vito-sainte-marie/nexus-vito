'use strict';
// SUIVI-PAGES-CONSULTEES, incrément 3 : épreuve de l'écran « Pages consultées » (page, module, lexique, lien de Paramètres Station). Le module est exécuté avec un faux
// client ; la page est lue en texte. Ce que cette épreuve NE prouve PAS : l'apparence, la géométrie à 375 x 812 et 1280 x 800, le défilement, Jour et Nuit : recette de Guardian
// (aucun navigateur côté auteur). Les contrastes sont CALCULÉS sur les jetons de la page. Règle 12.10 : mutants. Sites, comptes et pages : fictifs.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const PAGE = 'NEXUS-Pages-Consultees-v1.html';
const nu = s => s.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
function etat() {
  const pages = {}; for (const f of fs.readdirSync(__dirname)) if (/^NEXUS-.*\.html$/.test(f)) pages[f] = lire(f);
  return { pages, nav: lire('nexus-navigation.js'), desktop: lire('nexus-desktop.js'), mod: lire('nexus-pages-consultees.js'), lex: lire('nexus-vocabulaire-pages-consultees.js'), auth: lire('nexus-auth.js') };
}
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const chargerModule = (E, ctx) => { const g = {}; new Function('window', 'globalThis', E.lex + '\n' + E.mod + '\nreturn 0;')(undefined, g); return g; };

// Faux client : rpc, from(...).select().eq().gte().lt().order().limit() ; enregistre tout.
function faux(o) {
  o = o || {}; const j = { rpc: [], from: [], chaine: [], ecritures: [] };
  const chain = { select(c) { j.chaine.push(['select', c]); return chain; }, eq(a, b) { j.chaine.push(['eq', a, b]); return chain; }, gte(a, b) { j.chaine.push(['gte', a, b]); return chain; }, lt(a, b) { j.chaine.push(['lt', a, b]); return chain; },
    order(a, b) { j.chaine.push(['order', a, b]); return chain; }, limit(x) { j.chaine.push(['limit', x]); return Promise.resolve(o.detailErreur ? { error: { code: 'X' }, data: null } : { error: null, data: o.lignes || [] }); },
    insert() { j.ecritures.push('insert'); return chain; }, update() { j.ecritures.push('update'); return chain; }, delete() { j.ecritures.push('delete'); return chain; }, upsert() { j.ecritures.push('upsert'); return chain; } };
  return { j, client: { rpc: (nom, args) => { j.rpc.push([nom, args]); return o.rpcLeve ? Promise.reject(new Error('x')) : Promise.resolve(o.rpcErreur ? { error: { code: 'P0001' }, data: null } : { error: null, data: o.modele }); }, from: t => { j.from.push(t); return chain; } } };
}
const MODELE = { site: 'site-test-a', jours: 30, fuseau: 'Europe/Paris', du: '2026-11-22', au: '2026-12-21', borne_du: '2026-11-21T23:00:00+00:00', borne_au: '2026-12-21T23:00:00+00:00', depuis: '2026-11-01T08:00:00+00:00', couverte: true, ouvert: 2, total: 4,
  personnes: [{ employee_id: 'id-b', nom: 'Zoé <test>', jours: 3, pages: 2, derniere: '2026-12-21T06:42:00+00:00' }, { employee_id: 'id-a', nom: 'Alice test', jours: 0, pages: 0, derniere: null }, { employee_id: 'id-c', nom: 'Bruno test', jours: 1, pages: 1, derniere: '2026-12-18T12:05:00+00:00' }, { employee_id: 'id-d', nom: 'Chloé test', jours: 0, pages: 0, derniere: null }] };

async function epreuve(E) {
  const e = [], c = (cond, m) => { if (!cond) e.push(m); };
  const page = E.pages[PAGE];
  if (!page) return ['page absente'];
  const G = chargerModule(E), M = G.NexusPagesConsultees, L = G.NexusVocabPagesConsultees;
  // --- Lecture : un seul appel à la fonction, arguments exacts ; aucune écriture.
  let f = faux({ modele: MODELE }); const r = await M.lireResume(f.client, 'site-test-a', 30);
  c(r.etat === 'ok' && f.j.rpc.length === 1 && f.j.rpc[0][0] === 'suivi_pages_resume' && JSON.stringify(f.j.rpc[0][1]) === '{"p_site":"site-test-a","p_jours":30}', 'un seul appel rpc suivi_pages_resume(p_site, p_jours)');
  c(f.j.from.length === 0 && f.j.ecritures.length === 0, 'aucune lecture de table ni écriture pour le résumé');
  for (const [nom, o] of [['rpc en erreur', { rpcErreur: true }], ['rpc qui rejette', { rpcLeve: true }], ['réponse vide', { modele: null }], ['réponse sans personnes', { modele: { site: 'x' } }]]) { const x = await M.lireResume(faux(o).client, 's', 7); c(x.etat === 'erreur', nom + ' : état erreur'); }
  // --- Rendu : ordre de la fonction conservé, aucun tri ni calcul dans la page.
  const h = M.pageHtml(MODELE, L), ordre = [...h.matchAll(/class="pc-nom">([^<]*)</g)].map(m => m[1]);
  c(JSON.stringify(ordre) === JSON.stringify(['Zoé &lt;test&gt;', 'Alice test', 'Bruno test', 'Chloé test']), 'ordre de la fonction conservé, noms échappés');
  c(h.includes(L.synthese(2, 4)) && L.synthese(2, 4) === '2 / 4 utilisateurs · ouverture enregistrée', 'en-tête lu de la fonction : « 2 / 4 utilisateurs · ouverture enregistrée »');
  c(L.synthese(1, 1) === '1 / 1 utilisateur · ouverture enregistrée', 'accord au singulier');
  c(h.includes(L.couverture(30, true, '')) && L.couverture(30, true, '10/12') === 'Sur les 30 derniers jours', 'période couverte : « Sur les 30 derniers jours »');
  c((h.match(/class="pc-voir"/g) || []).length === 2, 'un bouton « Voir » par personne qui a une ouverture, aucun pour les autres');
  c((h.match(new RegExp(L.ligne.aucune, 'g')) || []).length === 2, 'personne sans ouverture : phrase factuelle, deux fois');
  c(h.includes(L.ligne.jours(3)) && h.includes(L.ligne.jours(1)) && L.ligne.jours(1) === '1 jour avec une ouverture enregistrée', 'libellé « jours avec une ouverture enregistrée » (jamais « présence »)');
  c(!/présence|actif|inactif|classement|score|rang|peu |aucun effort/i.test(JSON.stringify(L).replace(/Aucune ouverture enregistrée sur la période/g, '').replace(/comptes actifs de la station, hors comptes de test/g, '')), 'lexique : aucun mot qui juge');
  const A = L.aide;
  c(/<details class="pc-aide"><summary>À savoir<\/summary>/.test(h) && [A.utilisateurs, A.retention, A.duree, A.minimum, A.tranche, A.premiere('01/11/2026')].every(s => h.includes(s.replace('’', '’'))), 'réserves dans une aide repliée : dénominateur, 90 jours, aucune durée, minimums, tranche de 5 minutes, première date');
  c(!/<p class="pc-portee">[^<]*(garde 90|minimums)/.test(h), 'aucune réserve dans le corps de la page, seulement dans l\'aide');
  c(h.includes(A.utilisateurs) && /comptes actifs de la station, hors comptes de test/.test(A.utilisateurs), 'le dénominateur est défini');
  c((h.match(/class="pc-periode"/g) || []).length === 3 && /data-jours="30" aria-pressed="true"/.test(h) && /data-jours="7" aria-pressed="false"/.test(h), 'trois périodes, la courante marquée');
  c(!/data-statut|class="pc-(rouge|vert|orange|alerte)|style="/.test(h), 'aucune mise en couleur ni style en ligne sur une personne');
  // dates mises en forme dans le fuseau de la station : 06:42 UTC = 07:42 à Paris (hiver).
  c(h.includes('21/12, 07:42'), 'date dans le fuseau de la station (21/12, 07:42)');
  // États.
  const vide = M.pageHtml({ ...MODELE, ouvert: 0, couverte: false, depuis: '2026-12-10T08:00:00+00:00' }, L);
  c(vide.includes('data-etat-page="vide"') && vide.includes(L.vide('10/12/2026')) && !vide.includes('class="pc-liste"') && !/personne n.a/i.test(vide), 'suivi non couvert et personne : « Le suivi a commencé le ... », jamais « personne n\'a ouvert »');
  const sansLigne = M.pageHtml({ ...MODELE, ouvert: 0, couverte: false, depuis: null }, L);
  c(sansLigne.includes(L.videSansLigne), 'aucune ligne du tout : phrase de mise en service');
  const partiel = M.pageHtml({ ...MODELE, couverte: false, depuis: '2026-12-10T08:00:00+00:00' }, L);
  c(partiel.includes('Depuis le 10/12') && !partiel.includes('Sur les 30 derniers jours') && partiel.includes('class="pc-liste"'), 'période partiellement couverte : « Depuis le 10/12 », jamais « 30 jours »');
  c(partiel.includes(L.aide.premiere('10/12/2026')), 'la première date disponible est dans l\'aide');
  const sansDepuis = M.pageHtml({ ...MODELE, depuis: null }, L);
  c(sansDepuis.includes(L.aide.aucunePremiere), 'aucune première date : phrase vraie dans l\'aide');
  // Ouvertures : même source que les jours ; le journal dit s'il est tronqué ; sans le nombre (fonction ancienne), la phrase reste vraie.
  const avecOuv = M.pageHtml({ ...MODELE, personnes: [{ employee_id: 'id-b', nom: 'Zoé', jours: 3, pages: 2, ouvertures: 7, derniere: '2026-12-21T06:42:00+00:00' }] }, L);
  c(avecOuv.includes('data-ouvertures="7"') && avecOuv.includes('7 ouvertures'), 'le nombre d\'ouvertures vient de la fonction');
  c(!h.includes('data-ouvertures') && !h.includes('class="pc-ouvertures"'), 'fonction ancienne (sans nombre) : rien d\'inventé');
  c(L.detail.limite(250, 100) === 'Les 100 plus récentes, sur 250 ouvertures de la période.' && L.detail.limite(7, 100) === '7 ouvertures sur la période.' && L.detail.limite(1, 100) === '1 ouverture sur la période.' && /Jusqu’à 100 ouvertures/.test(L.detail.limite(null, 100)), 'journal : tronqué dit tronqué, complet dit complet, inconnu reste vrai');
  c(M.erreurHtml(L).includes('role="status"') && M.erreurHtml(L).includes('id="pcReessayer"') && M.erreurHtml(L).includes(L.erreur), 'erreur : phrase discrète et « Réessayer »');
  // --- Détail : lecture simple, bornes de la fonction, limite 100, ordre décroissant.
  f = faux({ lignes: [{ page: 'NEXUS-Cockpit-v2', vue_le: '2026-12-21T06:42:00+00:00' }] }); const d = await M.lireDetail(f.client, MODELE, 'id-b');
  const ch = JSON.stringify(f.j.chaine);
  c(d.etat === 'ok' && f.j.from.join() === 'pages_consultees' && ch === JSON.stringify([['select', 'page, vue_le'], ['eq', 'site', 'site-test-a'], ['eq', 'employee_id', 'id-b'], ['gte', 'vue_le', MODELE.borne_du], ['lt', 'vue_le', MODELE.borne_au], ['order', 'vue_le', { ascending: false }], ['limit', 100]]), 'détail : select page, vue_le ; site, employé, bornes de la fonction ; ordre décroissant ; limite 100');
  c(!/count|sum\(|avg\(|group/i.test(ch), 'détail : aucun agrégat côté client');
  // Nom d'écran : le libellé du menu, jamais l'identifiant technique ; un identifiant inconnu reste affiché tel quel, en texte secondaire.
  const hd = M.detailHtml(L, d, 'Europe/Paris', 1);
  c(hd.includes('1 ouverture sur la période.') && M.detailHtml(L, d, 'Europe/Paris', 250).includes('sur 250 ouvertures'), 'le détail reprend le nombre d\'ouvertures de la fonction');
  c(hd.includes('<span class="pc-page">Cockpit</span>') && !hd.includes('NEXUS-Cockpit-v2'), 'détail : « Cockpit » (libellé du menu), pas l\'identifiant technique');
  const hi = M.detailHtml(L, { etat: 'ok', lignes: [{ page: 'NEXUS-Inconnue-v9', vue_le: '2026-12-21T06:42:00+00:00' }] }, 'Europe/Paris');
  c(hi.includes('<span class="pc-page pc-page--brut">NEXUS-Inconnue-v9</span>'), 'détail : un identifiant inconnu reste affiché tel quel, en texte secondaire');
  c(L.libellePage('NEXUS-Inconnue-v9') === null && L.libellePage('constructor') === null && L.libellePage('__proto__') === null && L.libellePage(undefined) === null, 'libellé : inconnu = null (jamais un champ hérité)');
  // Pages capturables : calculées ici (elles chargent nexus-auth.js et appellent nexusRequire*), non recopiées.
  const idDe = fn => fn.replace(/\.html$/, '');
  const titreDe = h => { const t = (h.match(/<title>([^<]*)<\/title>/) || [])[1]; return t === undefined ? null : t.trim().replace(/^NEXUS\s*[—·:]\s*/, '').replace(/\s*·\s*NEXUS$/, ''); };
  const capturables = Object.keys(E.pages).filter(fn => /nexus-auth\.js/.test(E.pages[fn]) && /nexusRequire[A-Za-z]*\(/.test(E.pages[fn])).sort();
  c(capturables.length >= 60, 'pages capturables : liste calculée non vide (' + capturables.length + ')');
  let reg; try { const g = {}; new Function('window', 'globalThis', E.nav + '\nreturn 0;')(g, g); reg = g.NexusNavigation; } catch (x) { reg = null; }
  c(!!reg, 'registre de navigation chargé');
  // Exceptions nommées : les modules retirés du registre ne sont plus nommés à l'utilisateur (test_libelles_modules_retires_20261217) ; leur identifiant reste affiché tel quel.
  const EXCEPTIONS = {}; for (const m of (reg ? reg.MODULES : []).filter(x => x.retire)) EXCEPTIONS[idDe(m.href)] = 'module retiré : ' + m.id;
  // RAYON-RETRAIT (27/12/2026, décision du gérant) : Rayon est le quatrième module retiré ; son libellé sort du lexique comme celui des trois autres (écart nommé).
  c(Object.keys(EXCEPTIONS).length === 4 && Object.keys(EXCEPTIONS).every(id => L.libellePage(id) === null), 'modules retirés : quatre pages sans libellé, identifiant affiché tel quel');
  const pulseBarre = /\{ id: 'pulse', libelle: 'Pulse'/.test(E.desktop) && /NEXUS_PULSE_HREF = 'NEXUS-App-v1\.html'/.test(E.desktop) && />Pulse\s*</.test(E.pages['NEXUS-App-v1.html']);
  c(pulseBarre, 'Pulse : le libellé existe dans la barre mobile de nexus-desktop.js et dans le titre de NEXUS-App-v1.html');
  for (const fn of capturables) {
    const id = idDe(fn), lib = L.libellePage(id), m = reg && reg.parHref(fn);
    if (EXCEPTIONS[id]) continue;
    if (!lib) { c(false, 'page sans libellé : ' + id); continue; }
    if (m) c(lib === m.libelle, id + ' : libellé du menu (« ' + m.libelle + ' »), trouvé « ' + lib + ' »');
    else if (id === 'NEXUS-App-v1') c(lib === 'Pulse', id + ' : Pulse');
    else c(lib === titreDe(E.pages[fn]) && Object.prototype.hasOwnProperty.call(L.pagesTitre, id.slice(6)), id + ' : titre de la page « ' + titreDe(E.pages[fn]) + ' », trouvé « ' + lib + ' »');
    c(!/^NEXUS-|-v\d/.test(lib), id + ' : le libellé n\'est pas un identifiant technique');
  }
  for (const id of Object.keys(L.pagesMenu).concat(Object.keys(L.pagesTitre))) c(capturables.includes('NEXUS-' + id + '.html'), 'lexique : « ' + id + ' » n\'est pas une page capturable (libellé inutile)');
  c(M.detailHtml(L, d, 'Europe/Paris').includes('Cockpit') && M.detailHtml(L, { etat: 'ok', lignes: [] }, 'Europe/Paris').includes(L.detail.vide) && M.detailHtml(L, { etat: 'erreur' }, 'Europe/Paris').includes(L.detail.erreur), 'détail : lignes, vide, erreur');
  c((await M.lireDetail(faux({ detailErreur: true }).client, MODELE, 'id-b')).etat === 'erreur', 'détail en erreur : état erreur');
  // --- Source : aucun calcul, aucun export, aucune écriture, texte seulement dans le lexique.
  const m = nu(E.mod), p = nu(page.slice(page.indexOf('<script>\n(function')));
  c(!/\.sort\(|\.reduce\(|Math\.|Date\.now|getTime|setDate|getDate\(|\.length\s*[<>]|\bparseInt\(|parseFloat\(/.test(m) && !/\.sort\(|\.reduce\(|Math\.|Date\.now|getTime|new Date\(/.test(p), 'aucun tri, somme, date ni calcul dans la page ni dans le module (règle 12.4)');
  c(!/\.insert\(|\.update\(|\.delete\(|\.upsert\(|\.rpc\((?!'suivi_pages_resume')|Blob|download|csv|text\/csv|window\.print|navigator\.clipboard/i.test(m + p), 'aucune écriture, aucun export, aucun autre appel de fonction');
  for (const phrase of ['Aucune ouverture enregistrée', 'ouverture enregistrée', 'Depuis le ', 'Le suivi garde', 'Réessayer', 'réservé au gérant', 'Qui a ouvert NEXUS']) c(!m.includes(phrase) && !page.includes(phrase), 'texte « ' + phrase + ' » seulement dans le lexique');
  c(/<script src="nexus-vocabulaire-pages-consultees\.js\?v=[0-9a-z-]+"><\/script>/.test(page) && !/nexus-vocabulaire\.js/.test(page), 'lexique à part chargé avec ?v=, sans le gros lexique');
  c(/employee\.role === 'gerant' \|\| employee\.est_createur === true/.test(p) && /L\.reserve/.test(p), 'accès réservé : gérant et créateur, phrase sinon');
  c(!/\bonclick=|style="[^"]*#/.test(page.replace(/<div class="nsk"[^>]*style="[^"]*"/g, '')), 'aucun gestionnaire en ligne ni couleur en ligne');
  // --- Charte : couleurs seulement dans les deux blocs de jetons ; contrastes calculés.
  const css = /<style>([\s\S]*?)<\/style>/.exec(page)[1], horsJetons = css.replace(/:root\{[^}]*\}/g, '').replace(/:root\[data-theme="jour"\]\{[^}]*\}/g, '');
  c(!/#[0-9A-Fa-f]{3,8}\b|rgba?\(/.test(horsJetons), 'aucune couleur en dur hors des deux blocs de jetons');
  const jet = (bloc, nom) => { const t = new RegExp(nom + ':(#[0-9A-Fa-f]{6})').exec(bloc); return t && t[1]; };
  const nuit = /:root\{([^}]*)\}/.exec(css)[1], jour = /:root\[data-theme="jour"\]\{([^}]*)\}/.exec(css)[1];
  for (const [bloc, nom] of [[nuit, 'Nuit'], [jour, 'Jour']]) for (const [t, fd] of [['--t-mid', '--t-panel'], ['--t-text', '--t-panel'], ['--t-cyan', '--t-panel'], ['--t-mid', '--t-bg'], ['--t-mid', '--t-raised'], ['--t-text', '--t-raised']]) {
    const a = jet(bloc, t) || jet(nuit, t), b = jet(bloc, fd) || jet(nuit, fd); if (!a || !b) { c(false, 'jeton ' + t + '/' + fd + ' introuvable ' + nom); continue; }
    const k = contraste(a, b); c(k >= 4.5, 'contraste ' + nom + ' ' + t + ' sur ' + fd + ' : ' + k.toFixed(2));
  }
  c(/min-height:44px/.test(css) && /\.pc-voir[^}]*min-height:44px/.test(css) && /\.pc-periode\{[^}]*min-height:44px/.test(css), 'cibles tactiles de 44 px (Voir, périodes)');
  c(/aria-expanded/.test(m) && /aria-controls/.test(m) && /role="region"/.test(m) && /key !== 'Escape'/.test(p) && /prefers-reduced-motion/.test(css), 'dépli accessible : aria-expanded, aria-controls, région nommée, Échap, mouvement réduit');
  c(!/@keyframes|animation:|transition:/.test(css.replace(/@media \(prefers-reduced-motion[^}]*\{[^}]*\}[^}]*\}/, '')), 'aucune animation écrite à la main');
  // --- Insertion dans le dispositif : page classée, un seul lien, hidden par défaut, gérant seulement.
  c(/NEXUS_PAGES_CONSULTATION = \[[\s\S]*?'NEXUS-Pages-Consultees-v1\.html'/.test(E.auth), 'page classée en consultation dans nexus-auth.js');
  const liens = Object.keys(E.pages).filter(x => x !== PAGE && E.pages[x].includes(PAGE));
  c(liens.length === 1 && liens[0] === 'NEXUS-Parametres-Station-v1.html' && (E.pages[liens[0]].match(/NEXUS-Pages-Consultees-v1\.html/g) || []).length === 1, 'un seul lien, depuis Paramètres Station : ' + liens.join(', '));
  const ps = E.pages['NEXUS-Parametres-Station-v1.html'], sec = ps.slice(ps.indexOf('id="secEquipe"'), ps.indexOf('</section>', ps.indexOf('id="secEquipe"')));
  c(sec.includes(PAGE) && /id="cardPagesConsultees" hidden/.test(sec), 'le lien est dans « Équipe et horaires », caché par défaut');
  c(/afficherLienPagesConsultees[\s\S]{0,300}employee\.role === 'gerant' \|\| employee\.est_createur === true/.test(ps), 'le lien n\'est montré qu\'au gérant et au créateur');
  c(!/NEXUS-Pages-Consultees-v1\.html/.test(E.auth) || /NEXUS_PAGES_CONSULTATION/.test(E.auth), 'nexus-auth.js ne cite la page que dans la liste de classement');
  return e;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const avecPage = (E, fn) => ({ ...E, pages: { ...E.pages, [PAGE]: fn(E.pages[PAGE]) } });
const avecPS = (E, fn) => ({ ...E, pages: { ...E.pages, 'NEXUS-Parametres-Station-v1.html': fn(E.pages['NEXUS-Parametres-Station-v1.html']) } });
const MUTANTS = [
  ['lecture hors fonction (select agrégé côté client)', E => ({ ...E, mod: rep(E.mod, "const r = await client.rpc('suivi_pages_resume', { p_site: site, p_jours: jours });", "const r = await client.from('pages_consultees').select('employee_id, count(*)');")})],
  ['argument de période modifié', E => ({ ...E, mod: rep(E.mod, '{ p_site: site, p_jours: jours }', '{ p_site: site, p_jours: jours + 1 }') })],
  ['tri par activité dans le module', E => ({ ...E, mod: rep(E.mod, 'const personnes = m.personnes;', 'const personnes = m.personnes.sort(function (a, b) { return b.jours - a.jours; });') })],
  ['somme locale', E => ({ ...E, mod: rep(E.mod, 'const personnes = m.personnes;', 'const personnes = m.personnes; const tot = personnes.reduce(function (s, p) { return s + p.jours; }, 0);') })],
  ['calcul de date dans la page', E => avecPage(E, h => rep(h, 'await charger(30);', 'await charger(30); const hier = new Date(Date.now() - 86400000);'))],
  ['période de détail recalculée', E => ({ ...E, mod: rep(E.mod, ".gte('vue_le', modele.borne_du)", ".gte('vue_le', new Date(Date.now() - 30 * 86400000).toISOString())") })],
  ['limite du détail à 1000', E => ({ ...E, mod: rep(E.mod, 'const LIMITE_DETAIL = 100;', 'const LIMITE_DETAIL = 1000;') })],
  ['détail sans filtre de personne', E => ({ ...E, mod: rep(E.mod, ".eq('employee_id', employeeId)", '') })],
  ['détail croissant', E => ({ ...E, mod: rep(E.mod, '{ ascending: false }', '{ ascending: true }') })],
  ['écriture ajoutée', E => ({ ...E, mod: rep(E.mod, "const r = await client.from('pages_consultees').select('page, vue_le')", "await client.from('pages_consultees').delete().eq('site', modele.site); const r = await client.from('pages_consultees').select('page, vue_le')") })],
  ['export CSV', E => avecPage(E, h => rep(h, "nexusRequireAuth().then(", "const csv = new Blob(['x'], { type: 'text/csv' });\n  nexusRequireAuth().then("))],
  ['texte recopié en dur dans le module', E => ({ ...E, mod: rep(E.mod, "return '<div class=\"pc-erreur\"", "return '<div class=\"pc-erreur\" data-x=\"Réessayer\"") })],
  ['texte recopié en dur dans la page', E => avecPage(E, h => rep(h, 'document.getElementById(\'pcSous\').textContent = L.sous;', "document.getElementById('pcSous').textContent = 'Qui a ouvert NEXUS, et quand.';"))],
  ['mot de présence dans le lexique', E => ({ ...E, lex: rep(E.lex, "' avec une ouverture enregistrée'", "' de présence'") })],
  ['mot qui juge dans le lexique', E => ({ ...E, lex: rep(E.lex, "aucune: 'Aucune ouverture enregistrée sur la période'", "aucune: 'Peu actif sur la période'") })],
  ['« 30 jours » affiché pour une période partielle', E => ({ ...E, lex: rep(E.lex, "(!couverte && depuisJM) ? 'Depuis le ' + depuisJM : 'Sur les ' + jours + ' derniers jours'", "'Sur les ' + jours + ' derniers jours'") })],
  ['dénominateur non défini', E => ({ ...E, lex: rep(E.lex, "Utilisateurs : les comptes actifs de la station, hors comptes de test.", "Utilisateurs.") })],
  ['réserve retirée de l\'aide', E => ({ ...E, lex: rep(E.lex, "retention: 'Le suivi garde 90 jours.',", "retention: '',") })],
  ['réserves hors de l\'aide (dans le corps)', E => ({ ...E, mod: rep(E.mod, "    h += aideHtml(m, L);\n", "    h += aideHtml(m, L) + '<p class=\"pc-portee\">' + esc(L.aide.minimum) + '</p>';\n") })],
  ['aide ouverte d\'office', E => ({ ...E, mod: rep(E.mod, '<details class=\"pc-aide\">', '<details class=\"pc-aide\" open>') })],
  ['journal tronqué sans le dire', E => ({ ...E, lex: rep(E.lex, "return n > plafond ? 'Les ' + plafond + ' plus récentes, sur ' + n + ' ouvertures de la période.' : ", "return n > plafond ? n + ' ouvertures sur la période.' : ") })],
  ['nombre d\'ouvertures inventé sans la fonction', E => ({ ...E, mod: rep(E.mod, "(p.ouvertures === null || p.ouvertures === undefined ? '' : '<span class=\"pc-ouvertures\">'", "(false ? '' : '<span class=\"pc-ouvertures\">'") })],
  ['nombre d\'ouvertures du détail perdu', E => ({ ...E, mod: rep(E.mod, 'L.detail.limite(ouvertures, LIMITE_DETAIL)', 'L.detail.limite(null, LIMITE_DETAIL)') })],
  ['cible de l\'aide réduite', E => avecPage(E, h => rep(h, '.pc-aide summary{display:flex; align-items:center; min-height:44px;', '.pc-aide summary{display:flex; align-items:center; min-height:20px;'))],
  ['ordre alphabétique cassé (inversion)', E => ({ ...E, mod: rep(E.mod, 'personnes.map(function (p, i) { return ligneHtml(L, p, m.fuseau, i); }).join', 'personnes.slice().reverse().map(function (p, i) { return ligneHtml(L, p, m.fuseau, i); }).join') })],
  ['nom non échappé', E => ({ ...E, mod: rep(E.mod, '<span class="pc-nom">\' + esc(p.nom)', '<span class="pc-nom">\' + p.nom') })],
  ['« Voir » même sans ouverture', E => ({ ...E, mod: rep(E.mod, "(aucune ? '' : '<button type=\"button\" class=\"pc-voir\"", "('<button type=\"button\" class=\"pc-voir\"") })],
  ['mise en couleur d\'une personne', E => ({ ...E, mod: rep(E.mod, '<li class="pc-ligne" data-employee=', '<li class="pc-ligne" data-statut="alerte" data-employee=') })],
  ['« personne n\'a ouvert » avant la mise en service', E => ({ ...E, mod: rep(E.mod, "m.ouvert === 0 && !m.couverte", "false") })],
  ['accès non réservé', E => avecPage(E, h => rep(h, "employee.role === 'gerant' || employee.est_createur === true", 'true'))],
  ['couleur en dur', E => avecPage(E, h => rep(h, '.pc-portee{font-size:12.5px; color:var(--t-mid);', '.pc-portee{font-size:12.5px; color:#999999;'))],
  ['jeton Nuit trop sombre (contraste)', E => avecPage(E, h => rep(h, '--t-mid:#9AA8B6;', '--t-mid:#3A4652;'))],
  ['jeton Jour trop clair (contraste)', E => avecPage(E, h => rep(h, '--t-mid:#475569;', '--t-mid:#B5BDC8;'))],
  ['cible tactile réduite', E => avecPage(E, h => rep(h, '.pc-periode{font:inherit; font-size:13px; font-weight:600; min-height:44px;', '.pc-periode{font:inherit; font-size:13px; font-weight:600; min-height:28px;'))],
  ['animation écrite à la main', E => avecPage(E, h => rep(h, '.pc-detail[hidden]{display:none;}', '.pc-detail[hidden]{display:none;} .pc-detail{transition:all 1s;}'))],
  ['gros lexique chargé', E => avecPage(E, h => rep(h, '<script src="nexus-header-nav.js', '<script src="nexus-vocabulaire.js?v=1"></script>\n<script src="nexus-header-nav.js'))],
  ['libellé retiré', E => ({ ...E, lex: rep(E.lex, "'Cockpit-v2': 'Cockpit',", '') })],
  ['libellé inventé, absent du menu', E => ({ ...E, lex: rep(E.lex, "'Cockpit-v2': 'Cockpit',", "'Cockpit-v2': 'Tableau de commande',") })],
  ['libellé de titre inventé', E => ({ ...E, lex: rep(E.lex, "'Debug-v1': 'Debug',", "'Debug-v1': 'Atelier du créateur',") })],
  ['module retiré nommé de nouveau', E => ({ ...E, lex: rep(E.lex, "      'Cockpit-v2': 'Cockpit',", "      'Cockpit-v2': 'Cockpit',\n      'Scanner-v1': 'Scanner NEXUS',") })],
  ['Pulse inventé', E => ({ ...E, lex: rep(E.lex, "'App-v1': 'Pulse',", "'App-v1': 'Accueil',") })],
  ['identifiant inconnu qui disparaît', E => ({ ...E, mod: rep(E.mod, "'<span class=\"pc-page pc-page--brut\">' + esc(l.page) + '</span>'", "''") })],
  ['identifiant inconnu sans texte secondaire', E => ({ ...E, mod: rep(E.mod, 'pc-page pc-page--brut', 'pc-page') })],
  ['identifiant technique affiché pour une page connue', E => ({ ...E, mod: rep(E.mod, 'esc(nom) + \'</span>\' :', 'esc(l.page) + \'</span>\' :') })],
  ['libellé non échappé', E => ({ ...E, lex: rep(E.lex, "'Debug-v1': 'Debug',", "'Debug-v1': '<b>Debug</b>',") })],
  ['lexique qui rend un champ hérité', E => ({ ...E, lex: rep(E.lex, 'Object.prototype.hasOwnProperty.call(p, id)', 'id in p') })],
  ['page capturable ajoutée sans libellé', E => ({ ...E, pages: { ...E.pages, 'NEXUS-Nouvelle-v1.html': '<title>NEXUS — Nouvelle</title><script src="nexus-auth.js"></script><script>nexusRequireAuth();</script>' } })],
  ['libellé du menu modifié dans le registre', E => ({ ...E, nav: rep(E.nav, "libelle:'Cockpit'", "libelle:'Cockpit du jour'") })],
  ['titre de page modifié (libellé périmé)', E => ({ ...E, pages: { ...E.pages, 'NEXUS-Debug-v1.html': rep(E.pages['NEXUS-Debug-v1.html'], '<title>NEXUS — Debug', '<title>NEXUS — Debug créateur') } })],
  ['page non classée', E => ({ ...E, auth: rep(E.auth, "  'NEXUS-Pages-Consultees-v1.html',\n", '') })],
  ['second lien depuis une autre page', E => ({ ...E, pages: { ...E.pages, 'NEXUS-Cockpit-v2.html': E.pages['NEXUS-Cockpit-v2.html'] + '\n<a href="NEXUS-Pages-Consultees-v1.html">x</a>' } })],
  ['lien retiré de Paramètres Station', E => avecPS(E, h => rep(h, 'href="NEXUS-Pages-Consultees-v1.html"', 'href="#"'))],
  ['lien visible par défaut', E => avecPS(E, h => rep(h, 'id="cardPagesConsultees" hidden', 'id="cardPagesConsultees"'))],
  ['lien montré à tous les rôles', E => avecPS(E, h => rep(h, "if (!window.NexusVocabPagesConsultees || !(employee.role === 'gerant' || employee.est_createur === true)) return;", 'if (!window.NexusVocabPagesConsultees) return;'))],
];
(async () => {
  const E0 = etat(), base = await epreuve(E0); ok(base.length === 0, 'écran, module, lexique et lien : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  for (const [nom, mut] of MUTANTS) { let tue; try { const E = mut(E0); tue = (await epreuve(E)).length > 0; } catch (x) { tue = !/ancre absente/.test(x.message); if (!tue) ok(false, x.message); } ok(tue, 'mutant tué : ' + nom); }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
