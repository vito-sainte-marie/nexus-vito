// Cockpit, lot 1, incrément 1c : chargement premium (Reveal), référentiel v1.2 § 11.
// Squelettes à la forme finale dès le HTML, ligne cyan et lueur de chargement, plus de logo tournant ni de phrase de préparation,
// réserves de hauteur dès le HTML, urgences jamais animées, états partiel et erreur par section, aucune écriture à l'ouverture.
// Le test ne fige aucun ?v= (le build les réécrit) et tourne à l'identique dans l'arbre construit.
// Limite assumée : aucun navigateur ici. Le décalage de mise en page (CLS) et le rendu se mesurent avec nexus-mesure-reveal.js dans un vrai navigateur.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const CK0 = lire('NEXUS-Cockpit-v2.html'), ST0 = lire('nexus-cockpit-stock-v3.js');
const sansCommentaires = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const bloc = (s, debut, fin) => { const i = s.indexOf(debut); if (i < 0) return ''; const j = s.indexOf(fin, i + debut.length); return j < 0 ? '' : s.slice(i, j); };

// Faux éléments : le vrai nexus-skeleton.js tourne dessus.
function faux(id) {
  const attrs = {};
  return { id, style: {}, offsetHeight: 0, isConnected: true, attrs,
    getAttribute: (k) => (k in attrs ? attrs[k] : null), setAttribute: (k, v) => { attrs[k] = String(v); },
    querySelectorAll: () => [], querySelector: () => null, appendChild() {}, classList: { add() {}, remove() {} } };
}

// La sortie de l'attente, rejouée avec le vrai composant.
function elementFaux() {
  const e = faux(''); e.children = []; e.className = ''; e.textContent = ''; e.innerHTML = '';
  e.appendChild = (c) => { e.children.push(c); return c; }; e.addEventListener = () => {}; e.insertBefore = () => {};
  return e;
}
global.document = { createElement: () => elementFaux(), body: elementFaux() };
async function jouerSortie(CK, scenario) {
  const code = bloc(CK, '(function sortirDeLAttente()', '})();') + '})();';
  if (code.length < 30) return null;
  const racine = faux('cockpitGroupes'), entete = faux('nexus-header');
  const NexusSkeleton = require('./nexus-skeleton.js');
  const ctx = {
    window: { NexusSkeleton }, location: { reload() { ctx.recharge = true; } }, recharge: false,
    document: { getElementById: (id) => (id === 'cockpitGroupes' ? racine : id === 'nexus-header' ? entete : null) },
    SOURCES_NON_LUES: new Set(scenario.nonLues || []), CHARGEMENT_PARTIEL: !!scenario.partiel,
    CHARGEMENT_COCKPIT: scenario.echec ? Promise.reject(new Error('lecture')) : Promise.resolve(), console,
  };
  ctx.CHARGEMENT_COCKPIT.catch(() => {});
  vm.createContext(ctx);
  try { vm.runInContext(code, ctx); } catch (e) { return null; }
  await new Promise((r) => setTimeout(r, 60));
  return { racine: racine.getAttribute('data-state'), entete: entete.getAttribute('data-state'), busyRacine: racine.getAttribute('aria-busy'), recharge: ctx.recharge };
}

async function verifier(CK, ST) {
  const res = [];
  const v = (m, c) => res.push([m, !!c]);
  const C = sansCommentaires(CK), S = sansCommentaires(ST);
  const tete = CK.slice(0, CK.indexOf('<body'));

  // Composant et jetons.
  v('nexus-mouvement.css et nexus-skeleton.css chargés avec ?v=', /<link rel="stylesheet" href="nexus-mouvement\.css\?v=[^"]+">/.test(tete) && /<link rel="stylesheet" href="nexus-skeleton\.css\?v=[^"]+">/.test(tete));
  v('nexus-skeleton.js et nexus-reveal.js chargés avec ?v=, sans defer (la page les appelle dès son premier script)', /<script src="nexus-skeleton\.js\?v=[^"]+"><\/script>/.test(tete) && /<script src="nexus-reveal\.js\?v=[^"]+"><\/script>/.test(tete));
  v('les jetons --t-* du squelette sont définis dans :root de la page', ['--t-mid', '--t-cyan', '--t-panel', '--t-raised', '--t-line', '--t-text'].every((k) => new RegExp(':root\\{[^}]*' + k + ':var\\(--').test(CK)));

  // Ligne cyan et racine.
  v('ligne cyan .ch-ligne posée juste sous l\'en-tête', /id="nexus-header"[\s\S]*?<\/div>\s*<div class="ch-ligne" aria-hidden="true"><\/div>\s*<!--|id="nexus-header"[\s\S]*?<div class="ch-ligne" aria-hidden="true"><\/div>/.test(CK) && (CK.match(/class="ch-ligne"/g) || []).length === 1);
  v('la racine #cockpitGroupes porte nsk-sec, data-racine, data-state="wait" et aria-busy dès le HTML', /<div class="cockpit-pleine nsk-sec" id="cockpitGroupes" data-racine data-state="wait" data-synthese="attente" aria-busy="true" aria-label="Cockpit">\s*<div class="nsk-body">/.test(CK));
  v('une seule racine data-racine', (CK.match(/data-racine/g) || []).length === 1);

  // Squelettes à la forme finale, dès le HTML.
  const entete = bloc(CK, 'id="nexus-header"', '<div class="ch-ligne"');
  v('en-tête : squelette de l\'identité (logo, bonjour, station) dans la même structure que le rendu final', /class="header nx-entete nx-entete--grand cockpit-bandeau nsk-sec" id="nexus-header" data-state="wait" aria-busy="true"/.test(CK) && ['entete-texte', 'nx-surtitre', 'nx-titre', 'cockpit-id', 'logo-frame', 'greet', 'station', 'menu-btn'].every((k) => entete.includes('class="' + k) || entete.includes(k + '"') || entete.includes(' ' + k)) && (entete.match(/class="nsk /g) || []).length === 3);
  const gabaritFinal = bloc(CK, "header.innerHTML = `", '</a>`;');
  v('en-tête : le rendu final réutilise exactement les mêmes blocs que le squelette (pas de décalage à la substitution)', ['entete-texte', 'nx-surtitre', 'nx-titre', 'cockpit-id', 'logo-frame', 'class="id"', 'greet', 'station', 'menu-btn'].every((k) => gabaritFinal.includes(k) && entete.includes(k)));
  const mini = bloc(CK, 'id="briefMini"', '<div class="urgences"');
  v('synthèse : squelette (date, phrase, mention de date) dans #briefMini dès le HTML', /class="nsk ck-sq-date"/.test(mini) && /class="nsk ck-sq-phrase"/.test(mini) && /class="nsk ck-sq-meta"/.test(mini));
  v('tuiles des groupes déjà dans le HTML, quatre, avec leur compte provisoire', ['agir', 'organiser', 'developper', 'suivre'].every((g) => new RegExp('id="tuile-' + g + '"[^>]*>.*id="compte-' + g + '"').test(CK)));
  v('liste d\'actions : trois cartes fantômes à la hauteur d\'une carte, visibles seulement en wait et loading', (CK.match(/class="nsk ck-sq-carte"/g) || []).length === 3 && /\.ck-sq-carte\{[^}]*height:84px/.test(CK) && /\.ck-sq-liste\{display:none;/.test(CK) && /\.nsk-sec\[data-state="wait"\] \.ck-sq-liste, \.nsk-sec\[data-state="loading"\] \.ck-sq-liste\{display:block;\}/.test(CK));
  v('stock : squelette d\'une ligne dans le module, sans phrase de chargement', /class="ck-sq-stock"/.test(ST) && /setAttribute\('data-state','wait'\)/.test(ST) && !/Chargement de l’état du stock/.test(ST));
  v('stock : prêt au rendu, partiel sur moteur absent et sur erreur de lecture', /rendre\(section,rows\);\s*etat\(section,'ready'\)/.test(ST) && (ST.match(/etat\(section,'partial'\)/g) || []).length === 2 && /function etat\(section,st\)\{section\.setAttribute\('data-state',st\)/.test(ST));

  // Plus de logo tournant ni de phrase de préparation.
  v('plus de logo tournant : ni nexusSpin, ni plans-loading, ni logo cyan animé', !/nexusSpin|plans-loading|loading-dots|loadingDot|nexus-logo-cyan/.test(C) && !/nexusSpin|plans-loading|nexus-logo-cyan/.test(S));
  v('plus de phrase de préparation : ni liste de phrases ni « NEXUS prépare votre briefing » ni « Chargement de l\'état du stock »', !/PHRASES_CHARGEMENT|phraseChargementDuJour|NEXUS prépare votre briefing|NEXUS construit votre plan|Chargement de l’état du stock|Chargement de l'état du stock/.test(CK + ST));
  v('la page n\'écrit plus rien dans #briefMini avant l\'authentification', !/getElementById\('briefMini'\)\.innerHTML/.test(C));

  // Réserves de hauteur (décalage de mise en page 0).
  v('réserve : la racine garde 70 vh en wait et loading', /#cockpitGroupes\.nsk-sec\[data-state="wait"\], #cockpitGroupes\.nsk-sec\[data-state="loading"\]\{min-height:70vh;\}/.test(CK));
  v('réserve : le pied de page reste invisible tant que la racine charge', /body:has\(#cockpitGroupes\[data-state="wait"\], #cockpitGroupes\[data-state="loading"\]\) footer\{visibility:hidden;\}/.test(CK));
  v('réserve : la synthèse garde sa hauteur (mobile et bureau) après le chargement', /#briefMini\{min-height:160px;/.test(CK) && /body\.nexus-desktop #briefMini\{min-height:84px;\}/.test(CK));
  v('réserve : l\'en-tête garde sa hauteur de 176 px dès le HTML', /#nexus-header\.cockpit-bandeau\{[^}]*min-height:176px/.test(CK));
  v('aucune durée ni courbe en dur dans les ajouts de la page (jetons --m-* seulement)', !/\b\d+(\.\d+)?m?s\b[^;}]*(ease|linear|cubic)|cubic-bezier\(/.test(bloc(CK, '/* Réserves de hauteur dès le HTML', '.groupe-alerte, .groupe-alerte *{')));

  // Urgences et alertes critiques : jamais animées.
  v('urgences : aucune animation ni transition, sur la région et tout ce qu\'elle contient', /#urgencesSection, #urgencesSection \*\{animation:none !important;\}/.test(CK) && !/#urgencesSection[^{]*\{[^}]*transition:/.test(CK.replace(/@media[^{]*\{[\s\S]*?\n  \}/g, '')));
  v('alertes de tuile : aucune animation', /\.groupe-alerte, \.groupe-alerte \*\{animation:none !important; transition:none !important;\}/.test(CK));
  v('urgences : la région ne porte ni nsk, ni data-state, ni data-count', /<div class="urgences" id="urgencesSection"(?: data-texte-moteur)? role="region" aria-label="Urgences qualifiées" hidden><\/div>/.test(CK) && !/urgencesSection[^\n]*\b(nsk|data-count|data-bar)\b/.test(C));
  v('aucun compteur animé ni valeur recalculée : pas de data-count ni data-bar dans la page', !/data-count|data-bar/.test(C));

  // Réserve de la région Urgences : bornée (3 cartes), posée dès le HTML, sans trou quand elle est vide.
  v('urgences : espace réservé #urgencesReserve avant la région, aria-hidden', /<div class="urg-reserve" id="urgencesReserve" aria-hidden="true"><\/div>\s*<script>[\s\S]*?<\/script>\s*<div class="urgences" id="urgencesSection"/.test(CK));
  v('urgences : la réserve n\'existe qu\'en wait et loading, hauteur lue de --urg-reserve (0 par défaut : pas de trou), trois gabarits (2, 3 puis 4 colonnes)', /\.urg-reserve\{display:none;\}/.test(CK) && /\.nsk-sec\[data-state="wait"\] \.urg-reserve, \.nsk-sec\[data-state="loading"\] \.urg-reserve\{display:block; height:var\(--urg-reserve,0px\);\}/.test(CK) && /@media \(min-width:700px\)\{ \.nsk-sec\[data-state="wait"\] \.urg-reserve, \.nsk-sec\[data-state="loading"\] \.urg-reserve\{height:var\(--urg-reserve-moyen,var\(--urg-reserve,0px\)\);\} \}/.test(CK) && /@media \(min-width:1100px\)\{ \.nsk-sec\[data-state="wait"\] \.urg-reserve, \.nsk-sec\[data-state="loading"\] \.urg-reserve\{height:var\(--urg-reserve-large,var\(--urg-reserve,0px\)\);\} \}/.test(CK));
  const sc = (CK.match(/id="urgencesReserve"[\s\S]*?<script>([\s\S]*?)<\/script>/) || [, ''])[1];
  const calc = (hint) => { const st = {}; const ctx = { window: { innerWidth: 390 }, localStorage: { getItem: () => hint }, document: { getElementById: () => ({ style: { setProperty: (k, val) => { st[k] = val; } } }) }, JSON, Math, Number }; try { vm.runInNewContext(sc, ctx); } catch (e) { return { err: true }; } return st; };
  v('urgences : sans repère, sans urgence, sans hauteur mesurée ou à une autre largeur, aucune réserve (R4 : jamais une estimation)', Object.keys(calc(null)).length === 0 && Object.keys(calc('{"n":0,"h":150,"w":390}')).length === 0 && Object.keys(calc('pas du json')).length === 0 && Object.keys(calc('{"n":4}')).length === 0 && Object.keys(calc('{"n":4,"h":150,"w":800}')).length === 0);
  // 38 px de titre et de marge, cartes de 168 px (2 colonnes) ou 136 px (3 colonnes, puis une rangée de 4 au plus), écart de 8 px
  const r1 = calc('{"n":1,"h":150,"w":390}'), r4 = calc('{"n":4,"h":150,"w":390}'), r9 = calc('{"n":9,"h":150,"w":390}');
  v('urgences : avec une carte MESURÉE de 150 px à 390 px : 1 urgence = 188 px partout ; 4 = 4 rangées en 1 colonne (662 px), 2 en 3 colonnes (346 px), une seule en 4 (188 px)', r1['--urg-reserve'] === '188px' && r1['--urg-reserve-moyen'] === '188px' && r1['--urg-reserve-large'] === '188px' && r4['--urg-reserve'] === '662px' && r4['--urg-reserve-moyen'] === '346px' && r4['--urg-reserve-large'] === '188px');
  v('urgences : 9 = 9 rangées en 1 colonne, 3 en 3, 3 en 4 (toutes visibles : la hauteur croît avec leur nombre)', r9['--urg-reserve'] === '1452px' && r9['--urg-reserve-moyen'] === '504px' && r9['--urg-reserve-large'] === '504px');
  v('urgences : la réserve est bâtie sur la hauteur de carte MESURÉE (écart 8, titre 16 + 10 + 12, valeurs de la feuille de style), plus sur une estimation', /\.urg-grille\{[^}]*grid-auto-rows:auto; align-items:stretch; gap:8px;\}/.test(CK) && !/px\(1, 150\)/.test(CK) && /px\(1\)/.test(CK) && /\.urgences-titre\{height:16px;[^}]*margin-bottom:10px;\}/.test(CK) && /\.urgences\{margin:12px 20px 0; container-type:inline-size; container-name:urgences;\}/.test(CK) && /px = function \(cols\) \{ var rows = Math\.ceil\(n \/ cols\); return \(38 \+ rows \* ch \+ \(rows - 1\) \* 8\) \+ 'px'; \}/.test(sc));
  v('urgences : le repère est écrit au rendu (nombre, hauteur de carte mesurée et largeur seulement, aucun envoi)', /localStorage\.setItem\('nexus\.cockpit\.urgences', JSON\.stringify\(\{ n: nUrg, h: hMesuree \|\| hStockee, w: largeurEcran \}\)\)/.test(CK) && !/localStorage\.setItem\('nexus\.cockpit\.urgences'[^;]*(SITE_ACTUEL|employee)/.test(CK));

  // Sortie de l'attente et états.
  v('première lecture suivie par NexusSkeleton.charge (page, sans durée minimale, relance par rechargement)', /NexusSkeleton\.charge\(racine, \(\) => CHARGEMENT_COCKPIT, \{ page: true, min: 0, relancer: \(\) => location\.reload\(\) \}\)/.test(CK));
  v('le flux d\'ouverture est une promesse unique CHARGEMENT_COCKPIT', /const CHARGEMENT_COCKPIT = AUTH_COCKPIT\.then\(async employee => \{/.test(CK));
  v('état partiel : sources non lues ou lecture secondaire échouée', /if \(SOURCES_NON_LUES\.size \|\| CHARGEMENT_PARTIEL\) window\.NexusSkeleton\.setState\(racine, 'partial'\)/.test(CK) && /CHARGEMENT_PARTIEL = true;/.test(CK));
  v('lecture secondaire (services ouverts) : un échec n\'efface pas la page déjà rendue', /try \{\s*const errServices = await pServices;\s*if \(errServices\) throw errServices;\s*renderServicesOuverts\(employee\);\s*\} catch \(e\)/.test(CK));
  v('en-tête prêt dès qu\'il est écrit', /<\/a>`;\s*if \(window\.NexusSkeleton\) window\.NexusSkeleton\.setState\(header, 'ready'\);/.test(CK));
  const sortie = bloc(CK, '(function sortirDeLAttente()', '})();');
  v('aucune écriture à l\'ouverture : la sortie de l\'attente ne lit ni n\'écrit en base', sortie.length > 30 && !/\.from\(|\.rpc\(|\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(sortie));
  v('mouvement réduit : le composant gère déjà ligne fixe et squelette sans balayage (feuille du référentiel)', /prefers-reduced-motion/.test(lire('nexus-skeleton.css')) && /\.ch-ligne/.test(lire('nexus-skeleton.css')));

  // Comportement réel du composant sur la page.
  const A = await jouerSortie(CK, {});
  v('succès : la racine sort de l\'attente (ready), l\'en-tête aussi, plus de busy', A && A.racine === 'ready' && A.entete === 'ready' && A.busyRacine === 'false');
  const B = await jouerSortie(CK, { nonLues: ['ventes'] });
  v('source non lue : la racine est « partial », jamais « ready » muet', B && B.racine === 'partial' && B.entete === 'ready');
  const Cc = await jouerSortie(CK, { partiel: true });
  v('lecture secondaire échouée : la racine est « partial »', Cc && Cc.racine === 'partial');
  const D = await jouerSortie(CK, { echec: true });
  v('première lecture en échec : la racine passe en « error » (message et Réessayer du composant), l\'en-tête ne reste pas en attente', D && D.racine === 'error' && D.entete === 'ready');
  return res;
}

(async () => {
  console.log('Cockpit 1c : chargement premium (Reveal)');
  (await verifier(CK0, ST0)).forEach(([m, c]) => ok(c, m));

  // Mutants : chacun doit faire échouer au moins une épreuve.
  const MUT = [
    ['racine sans data-racine', (c) => c.replace('id="cockpitGroupes" data-racine ', 'id="cockpitGroupes" ')],
    ['ligne cyan retirée', (c) => c.replace('  <div class="ch-ligne" aria-hidden="true"></div>\n', '')],
    ['racine sans nsk-body', (c) => c.replace('aria-label="Cockpit">\n   <div class="nsk-body">', 'aria-label="Cockpit">\n   <div>')],
    ['logo tournant de retour', (c) => c.replace('.ck-sq-logo{', '@keyframes nexusSpin{to{transform:rotate(360deg);}} .ck-sq-logo{')],
    ['phrase de préparation de retour', (c) => c.replace('const CHARGEMENT_COCKPIT', 'const PHRASES_CHARGEMENT_COCKPIT = ["NEXUS prépare votre briefing"]; const CHARGEMENT_COCKPIT')],
    ['écriture dans #briefMini avant l\'authentification', (c) => c.replace('const CHARGEMENT_COCKPIT', 'document.getElementById(\'briefMini\').innerHTML = "x"; const CHARGEMENT_COCKPIT')],
    ['réserve de 70 vh retirée', (c) => c.replace('{min-height:70vh;}', '{}')],
    ['pied de page visible pendant le chargement', (c) => c.replace('footer{visibility:hidden;}', 'footer{}')],
    ['synthèse sans réserve de hauteur', (c) => c.replace('#briefMini{min-height:160px;', '#briefMini{')],
    ['squelette de synthèse retiré', (c) => c.replace('<span class="nsk ck-sq-phrase" data-k="para">&nbsp;</span>', '&nbsp;')],
    ['squelette de liste retiré', (c) => c.replace('<span class="nsk ck-sq-carte" data-k="block"></span>', '')],
    ['squelette d\'en-tête incomplet', (c) => c.replace('<span class="nsk ck-sq-greet" data-k="txt">&nbsp;</span>', '')],
    ['urgences animées', (c) => c.replace('#urgencesSection, #urgencesSection *{animation:none !important;}', '')],
    ['urgences en squelette', (c) => c.replace('id="urgencesSection" role="region"', 'id="urgencesSection" class="nsk" role="region"')],
    ['compteur animé ajouté', (c) => c.replace('<div class="synthese-phrase">', '<div class="synthese-phrase" data-count="3">')],
    ['relance par rechargement retirée', (c) => c.replace('relancer: () => location.reload()', 'relancer: null')],
    ['état partiel retiré', (c) => c.split("window.NexusSkeleton.setState(racine, 'partial')").join('void 0')],
    ['échec de la lecture secondaire non contenu', (c) => c.replace("catch (e) { console.error('Services ouverts :', e); CHARGEMENT_PARTIEL = true; }", 'catch (e) { throw e; }')],
    ['écriture dans la sortie de l\'attente', (c) => c.replace("if (!window.NexusSkeleton || !racine) {", "nexusClient.from('x').insert({}); if (!window.NexusSkeleton || !racine) {")],
    ['durée en dur dans la page', (c) => c.replace('.ck-sq-date{', '.ck-sq-date{transition:opacity 200ms ease;')],
    ['réserve des urgences retirée', (c) => c.replace('<div class="urg-reserve" id="urgencesReserve" aria-hidden="true"></div>', '')],
    ['réserve qui ignore le nombre d\'urgences', (c) => c.replace('var rows = Math.ceil(n / cols);', 'var rows = 1;')],
    ['réserve large à 3 colonnes seulement', (c) => c.replace('px(Math.min(n, 4))', 'px(3)')],
    ['réserve de carte estimée à 180 px au lieu de la hauteur mesurée', (c) => c.replace('rows * ch +', 'rows * 180 +')],
    ['réserve permanente (trou quand la région est vide)', (c) => c.replace('.urg-reserve{display:none;}', '.urg-reserve{display:block; height:var(--urg-reserve,300px);}')],
    ['réserve sans repère (toujours 3 cartes)', (c) => c.replace('if (n > 0 && ch > 0', 'if (true || ch > 0')],
    ['repère jamais écrit', (c) => c.replace("localStorage.setItem('nexus.cockpit.urgences', JSON.stringify({ n: nUrg, h: hMesuree || hStockee, w: largeurEcran }));", '')],
    ['scripts du composant absents', (c) => c.replace(/<script src="nexus-skeleton\.js[^"]*"><\/script>\n/, '')],
  ];
  for (const [nom, f] of MUT) {
    const c2 = f(CK0); if (c2 === CK0) throw new Error('mutant sans effet : ' + nom);
    ok((await verifier(c2, ST0)).some(([, v]) => !v), 'mutant « ' + nom + ' » : détecté');
  }
  const MUT_ST = [
    ['phrase de chargement du stock de retour', (s) => s.replace('<span class="ck-sq-stock" aria-hidden="true"></span>', '<div class="ncs-sub">Chargement de l’état du stock</div>')],
    ['stock jamais prêt', (s) => s.replace("rendre(section,rows);\n      etat(section,'ready');", 'rendre(section,rows);')],
    ['stock en erreur jamais partiel', (s) => s.replace("etat(section,'partial');\n    }\n  }", '\n    }\n  }')],
  ];
  for (const [nom, f] of MUT_ST) {
    const s2 = f(ST0); if (s2 === ST0) throw new Error('mutant Stock sans effet : ' + nom);
    ok((await verifier(CK0, s2)).some(([, v]) => !v), 'mutant « ' + nom + ' » : détecté');
  }
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e.message); process.exit(1); });
