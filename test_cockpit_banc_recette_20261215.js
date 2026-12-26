// Banc de recette du Cockpit (request-33, Guardian 7734170193) : outils/recette/cockpit-banc/.
// Le banc sert la VRAIE page NEXUS-Cockpit-v2.html avec un client Supabase SIMULÉ et des jeux de données fictifs.
// Ce test prouve, sans réseau ni secret :
//   1. les jeux de données sont complets, fictifs, marqués « données de test », et un jeu d'un AUTRE site est glissé dans chaque table filtrée par site ;
//   2. aucun fichier du banc ne contient d'adresse Supabase, de clé, ni d'écriture sur disque ; le serveur est en lecture seule et n'écoute que 127.0.0.1 ;
//   3. la réécriture au vol remplace l'unique balise du CDN Supabase de la vraie page, sans que le fichier de la page soit touché ;
//   4. le banc n'est PAS dans l'artefact public composé pour GitHub Pages (outils/ est exclu) ;
//   5. SI Playwright et un arbre construit sont disponibles : la vraie page se charge avec chaque jeu, sans erreur de script, sans requête hors du serveur local ni vers Supabase,
//      sans écriture, avec le nombre d'urgences annoncé, sans donnée de l'autre site, et chaque rôle est traité par la garde réelle (l'employé est renvoyé vers l'Accueil).
//      Sinon la partie 5 est annoncée « SAUTÉ » : elle n'est jamais comptée verte.
// Le test ne fige aucun ?v= et tourne à l'identique dans l'arbre construit.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const BANC = path.join(__dirname, 'outils', 'recette', 'cockpit-banc');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const lire = (f) => fs.readFileSync(f, 'utf8');
const D = require(path.join(BANC, 'donnees.js'));
const S = require(path.join(BANC, 'serveur.js'));

(async () => {
  // ---- 1. Jeux de données
  ok(D.NOMS.length === 12 && D.NOMS.includes('maj-absence') && D.NOMS.includes('stock-lent'), 'douze jeux, dont « stock-lent » et « maj-absence » : ' + D.NOMS.join(', '));
  ok(['0', '1', '5', '15', '40'].every((a) => D.ALIAS[a] && D.NOMS.includes(D.ALIAS[a])), 'les alias numériques 0, 1, 5, 15 et 40 désignent un jeu');
  const MAINTENANT = Date.UTC(2026, 11, 15, 12, 0, 0);
  const jeux = D.NOMS.map((nom) => D.construire(nom, MAINTENANT));
  ok(jeux.every((j) => j && j.libelle && j.tables && j.rpc && j.erreurs && j.latences), 'chaque jeu porte libellé, tables, RPC, erreurs et latences');
  ok(D.construire('inconnu', MAINTENANT) === null, 'un jeu inconnu rend null (la page du banc refuse et le dit)');
  const visees = Object.fromEntries(jeux.map((j) => [j.nom, j.urgencesVisees]));
  const attendues = Object.fromEntries(jeux.map((j) => [j.nom, j.urgencesAttendues]));
  ok(visees.zero === 0 && visees.un === 1 && visees.cinq === 5 && visees.quinze === 15 && visees.quarante === 40, 'urgences visées : 0, 1, 5, 15 et 40');
  const brut = JSON.stringify(jeux);
  ok(!/supabase|eyJ|sb_publishable|sb_secret|service_role|@[a-z0-9-]+\.[a-z]{2,}|\bhttps?:\/\//i.test(brut), 'aucun jeu ne contient d’adresse, de clé, de courriel ni de domaine');
  ok(jeux.every((j) => j.site === D.SITE && j.autreSite === D.AUTRE_SITE && j.tables.v_caisse_ecart_a_traiter.some((r) => r.site === D.AUTRE_SITE) && j.tables.rappels.some((r) => r.site === D.AUTRE_SITE) && j.tables.nexus_risk_signals.some((r) => r.site_id === D.AUTRE_SITE)),
    'chaque jeu glisse des lignes d’un AUTRE site (caisse, rappels, signaux) : si la page les affiche, un filtre par site manque');
  ok(D.MARQUE === 'données de test' && jeux.every((j) => j.tables.sites.every((s) => /Fictive/.test(s.nom_entreprise))), 'les noms de site sont fictifs, le banc se déclare « données de test »');
  const cinq = jeux.find((j) => j.nom === 'cinq');
  const domaines = new Set(cinq.tables.nexus_risk_signals.filter((r) => r.site_id === D.SITE).map((r) => r.domaine));
  ok(domaines.size === 3 && cinq.tables.v_caisse_ecart_a_traiter.some((r) => r.site === D.SITE && r.statut === 'critique') && cinq.rpc.nexus_stock_lire_etat.length === 1, 'cinq urgences : une caisse, trois signaux de domaines distincts, une rupture de stock');
  ok(cinq.tables.rappels.length > 1 && cinq.rpc.dates_courtes_prevention_pertes.liste.length >= 3, 'même densité que le Cockpit : rappels et dates courtes en plus des urgences');
  const mont = jeux.find((j) => j.nom === 'montants').tables.v_caisse_ecart_a_traiter.map((r) => r.ecart_total);
  ok(mont.some((m) => m >= 1000000) && mont.some((m) => m % 1 !== 0 && m < 1), 'jeu « montants » : un million et plus, et des montants décimaux inférieurs à 1');
  const long = jeux.find((j) => j.nom === 'libelles');
  ok(long.tables.rappels.concat(long.tables.products).concat(long.rpc.nexus_stock_lire_etat.map((e) => ({ texte: e.designation }))).some((r) => String(r.texte || r.article).length > 120), 'jeu « libelles » : des libellés de plus de 120 caractères');
  ok(Object.keys(jeux.find((j) => j.nom === 'source-indisponible').erreurs).length >= 2 && Object.keys(jeux.find((j) => j.nom === 'erreur-lecture').erreurs).length >= 2, 'jeux « source-indisponible » et « erreur-lecture » : au moins deux erreurs simulées');
  ok(jeux.find((j) => j.nom === 'donnees-anciennes').rpc.import_cadence_etat.ventes.etat === 'en_retard', 'jeu « donnees-anciennes » : import des ventes en retard');
  ok(Object.keys(jeux.find((j) => j.nom === 'stock-lent').latences).length >= 1 && D.construire('cinq', MAINTENANT, { lent: 1234 }).latences['rpc:nexus_stock_lire_etat'] === 1234, 'jeu « stock-lent » : latence sur le stock, réglable par le paramètre lent');
  ok(Object.keys(D.ROLES).sort().join() === 'createur,employe,gerant,manager' && D.ROLES.gerant.role === 'gerant' && D.ROLES.manager.role === 'manager' && D.ROLES.employe.role !== 'manager' && D.ROLES.employe.role !== 'gerant' && D.ROLES.employe.est_createur === false && D.ROLES.createur.est_createur === true,
    'quatre rôles : gérant, manager, employé (ni manager ni gérant ni créateur), créateur');

  // ---- 2. Sources du banc : aucune adresse Supabase, aucune clé, lecture seule
  const fichiers = ['donnees.js', 'amorce.js', 'serveur.js', 'README.md'].map((f) => [f, lire(path.join(BANC, f))]);
  for (const [f, src] of fichiers) {
    ok(!/[a-z0-9]{20}\.supabase\.co|\.supabase\.co|eyJ[A-Za-z0-9_-]{10,}|sb_publishable_|sb_secret_|service_role/i.test(src), f + ' : aucune adresse de projet Supabase, aucune clé');
  }
  const navig = fichiers.filter(([f]) => f === 'donnees.js' || f === 'amorce.js');
  ok(navig.every(([f, src]) => !/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//.test(src.replace(/\/\/.*$/gm, ''))), 'les scripts servis au navigateur n’émettent aucune requête et ne nomment aucune adresse');
  const srv = lire(path.join(BANC, 'serveur.js')).replace(/\/\/.*$/gm, '');
  ok(!/writeFile|appendFile|unlink|rmSync|rmdir|renameSync|mkdirSync|copyFile|createWriteStream/.test(srv), 'le serveur n’écrit rien sur le disque');
  ok(/listen\(opts\.port \|\| 0, '127\.0\.0\.1'/.test(srv) && /req\.method !== 'GET'/.test(srv), 'le serveur n’écoute que 127.0.0.1 et refuse tout sauf GET');
  ok(S.CONFIG_BANC.indexOf('supabase.co') < 0 && /banc-recette\.invalid/.test(S.CONFIG_BANC) && /environnement: 'test'/.test(S.CONFIG_BANC), 'la configuration servie ne porte ni URL ni clé réelle (adresse .invalid)');

  // ---- 3. Réécriture au vol de la vraie page
  const page = path.join(__dirname, 'NEXUS-Cockpit-v2.html');
  const html = lire(page);
  const cdn = html.match(/<script\b[^>]*src=["']https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"']*["'][^>]*><\/script>/g) || [];
  ok(cdn.length === 1, 'la vraie page charge UNE balise du CDN Supabase : c’est elle que le banc remplace');
  const avant = fs.statSync(page).mtimeMs, sha = require('crypto').createHash('sha256').update(html).digest('hex');
  const rec = S.reecrire(html, false, 'abc123def456');
  ok(rec.indexOf('cdn.jsdelivr.net/npm/@supabase') < 0 && /\/__banc\/donnees\.js\?v=abc123def456/.test(rec) && /\/__banc\/amorce\.js\?v=abc123def456/.test(rec), 'la page réécrite n’appelle plus le CDN Supabase et charge donnees.js puis amorce.js, épinglés');
  ok(rec.indexOf('donnees.js') < rec.indexOf('amorce.js') && rec.indexOf('amorce.js') < rec.indexOf('nexus-auth.js'), 'le client simulé est posé AVANT nexus-auth.js, qui appelle supabase.createClient');
  ok(S.reecrire('<link href="https://fonts.googleapis.com/css2?x"><p>a</p>', true, 'x') === '<p>a</p>' && /fonts\.googleapis/.test(S.reecrire('<link href="https://fonts.googleapis.com/css2?x">', false, 'x')), '--hors-ligne retire les polices Google, sinon elles restent');
  ok(sha === require('crypto').createHash('sha256').update(lire(page)).digest('hex') && fs.statSync(page).mtimeMs === avant, 'la réécriture ne touche pas le fichier de la page');

  // ---- 4. Le banc n'est pas dans l'artefact public
  const composer = path.join(__dirname, '.github', 'deploiement', 'composer-artefact-public.js');
  if (!fs.existsSync(composer)) {
    console.log('  SAUTÉ  composer-artefact-public.js absent de cet arbre : la partie 4 n’est pas vérifiable ici');
  } else {
    const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'banc-artefact-'));
    const sortie = path.join(dest, '_site');
    cp.execFileSync(process.execPath, [composer, '--source=' + __dirname, '--destination=' + sortie], { stdio: 'pipe' });
    const tous = []; (function marcher(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) marcher(p); else tous.push(path.relative(sortie, p)); } })(sortie);
    ok(tous.length > 100 && tous.includes('NEXUS-Cockpit-v2.html'), 'l’artefact public est composé (' + tous.length + ' fichiers) et contient la vraie page');
    ok(!tous.some((f) => /cockpit-banc|(^|\/)amorce\.js$/.test(f)) && !tous.some((f) => f.split(path.sep)[0] === 'outils'), 'le banc (outils/recette/cockpit-banc) n’est PAS dans l’artefact public');
    ok(!tous.some((f) => /\.(js|html)$/.test(f) && lire(path.join(sortie, f)).indexOf('__BANC') >= 0), 'aucun fichier de l’artefact public ne porte le client simulé (window.__BANC)');
    fs.rmSync(dest, { recursive: true, force: true });
  }

  // ---- 5. Chargement réel de la page avec chaque jeu (Playwright + arbre construit)
  let pw = null;
  for (const tentative of [() => require('playwright'), () => require(path.join(cp.execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright'))]) { try { pw = tentative(); break; } catch (e) { /* suivant */ } }
  const construit = fs.existsSync(path.join(__dirname, 'nexus-build.js')) && fs.existsSync(path.join(__dirname, 'nexus-page.js'));
  let nav = null;
  if (pw && construit) { try { nav = await pw.chromium.launch(); } catch (e) { console.log('  SAUTÉ  Chromium ne se lance pas : ' + String(e.message).split('\n')[0]); } }
  if (!nav) {
    console.log('  SAUTÉ  partie 5 (chargement de la vraie page avec chaque jeu) : ' + (!pw ? 'Playwright introuvable' : !construit ? 'arbre non construit (outils/build-isole.sh)' : 'navigateur indisponible') + '. Elle n’est PAS comptée verte.');
  } else {
    const srv5 = await S.demarrer({ dir: __dirname, horsLigne: true });
    try {
    const base = 'http://127.0.0.1:' + srv5.port + '/NEXUS-Cockpit-v2.html';
    const ouvrir = async (query, viewport) => {
      const ctx = await nav.newContext({ viewport: viewport || { width: 390, height: 844 } }), p = await ctx.newPage();
      const rapport = { erreursScript: [], erreursConsole: [], hors: [] };
      p.on('pageerror', (e) => rapport.erreursScript.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error') rapport.erreursConsole.push(m.text()); });
      p.on('request', (r) => { if (!/^http:\/\/127\.0\.0\.1:/.test(r.url()) && !/^(data|blob):/.test(r.url())) rapport.hors.push(r.url()); });
      await p.goto(base + query, { waitUntil: 'load' });
      return { p, ctx, rapport };
    };
    const lireUrgences = async (p) => p.evaluate(() => { const k = document.querySelector('.compteur-lien[data-cible="urgences"]'); if (k) { const m2 = /Urgences : (\d+)/.exec(k.getAttribute('aria-label') || ''); return m2 ? Number(m2[1]) : null; } const t = document.body.innerText, m = /Vos priorités opérationnelles : (\d+)(?: \((?:(\d+) urgences?)?)?/.exec(t); return m ? (m[2] ? Number(m[2]) : 0) : null; });
    const jeuxVerifies = D.NOMS.map((nom) => ['?jeu=' + nom + '&role=manager&marque=0', nom]);
    const resultats = await Promise.all(jeuxVerifies.map(async ([query, nom]) => {
      const o = await ouvrir(query);
      const attendu = attendues[nom];
      // Fiabilité sous charge (correctif de recette 15/12) : on n'attend plus un délai, on attend l'ÉTAT OBSERVABLE de fin de lecture de la page : l'en-tête et la racine sont sortis de « wait » / « loading »
      // (data-state posé par le composant de chargement une fois la première lecture terminée) ET plus aucune case « lecture du stock en cours » (.urg-attente) ET le compteur Urgences n'est plus annoncé « provisoire, stock en lecture » (aria-label) : le compteur ne bouge plus après cet état.
      // Cause du faux rouge d'avant : une fenêtre fixe de 25 s et une relecture à 700 ms ; avec onze pages ouvertes en parallèle la lecture différée du stock (ou des dates courtes) n'était pas finie, le compteur était lu en cours de route (39 au lieu de 40, 1 au lieu de 2). Le plafond de 120 s ne sert que de filet : il n'ajoute aucun délai quand la page est prête.
      let urg = null;
      await o.p.waitForFunction(() => { const r = document.getElementById('cockpitGroupes'), h = document.getElementById('nexus-header'); const st = (e) => e && e.getAttribute('data-state'); return !!r && !!h && st(r) && st(r) !== 'wait' && st(r) !== 'loading' && st(h) === 'ready' && !document.querySelector('.urg-attente') && (() => { const k = document.querySelector('.compteur-lien[data-cible="urgences"]'); return !!k && !/provisoire/.test(k.getAttribute('aria-label') || ''); })(); }, null, { timeout: 120000, polling: 100 }).catch(() => {});
      urg = await lireUrgences(o.p).catch(() => null);
      const txt = await o.p.evaluate(() => document.body.innerText);
      const b = await o.p.evaluate(() => ({ ecritures: window.__BANC.ecritures, inconnues: window.__BANC.inconnues, sansFiltre: window.__BANC.lectures.filter((l) => l.type === 'from' && !l.filtreSite).map((l) => l.nom) }));
      await o.ctx.close();
      return { nom, attendu, urg, txt, b, rapport: o.rapport };
    }));
    for (const r of resultats) {
      const simulees = (j) => (j === 'source-indisponible' || j === 'erreur-lecture');
      ok(r.rapport.erreursScript.length === 0, 'jeu ' + r.nom + ' : aucune erreur de script (' + (r.rapport.erreursScript[0] || 'aucune') + ')');
      const inattendues = r.rapport.erreursConsole.filter((m) => !(simulees(r.nom) && /simulée|Lecture impossible|Stock Engine|Dates courtes|journal des décisions|source /i.test(m)));
      ok(inattendues.length === 0, 'jeu ' + r.nom + ' : aucune erreur console hors celles que le jeu simule' + (inattendues[0] ? ' — ' + inattendues[0].slice(0, 120) : ''));
      ok(r.rapport.hors.length === 0 && !r.rapport.hors.some((u) => /supabase/i.test(u)), 'jeu ' + r.nom + ' : aucune requête hors du serveur local (ni Supabase, ni CDN, ni polices)');
      ok(r.b.ecritures.length === 0 && r.b.inconnues.length === 0, 'jeu ' + r.nom + ' : aucune écriture tentée, aucune table ni RPC inconnue du banc' + (r.b.inconnues[0] ? ' — ' + r.b.inconnues.join(',') : ''));
      ok(r.urg === r.attendu, 'jeu ' + r.nom + ' : la page annonce ' + r.attendu + ' urgence(s) (lu : ' + r.urg + ')');
      ok(!/D’UN AUTRE SITE|audit-autre-site|7777/.test(r.txt), 'jeu ' + r.nom + ' : aucune donnée de l’autre site affichée');
      ok(r.b.sansFiltre.every((t) => t === 'employees'), 'jeu ' + r.nom + ' : toute lecture de table est filtrée par site, sauf la fiche de l’employé lue par son identifiant' + (r.b.sansFiltre.filter((t) => t !== 'employees').length ? ' — ' + r.b.sansFiltre.filter((t) => t !== 'employees').join(',') : ''));
    }
    ok(/[Rr]upture/.test(resultats.find((r) => r.nom === 'cinq').txt) && resultats.find((r) => r.nom === 'cinq').txt.indexOf('FDJ') >= 0 && /marge/i.test(resultats.find((r) => r.nom === 'cinq').txt), 'jeu cinq : caisse, stock, FDJ et marge visibles dans le texte de la vraie page');
    ok(resultats.find((r) => r.nom === 'montants').txt.length > 0 && /1\s?234\s?567|1234567/.test(resultats.find((r) => r.nom === 'montants').txt), 'jeu montants : le montant d’un million et plus est rendu par la vraie page');

    // Rôles : la garde réelle (nexusRequireGestion) renvoie l'employé vers l'Accueil.
    for (const [role, reste] of [['gerant', true], ['manager', true], ['createur', true], ['employe', false]]) {
      const o = await ouvrir('?jeu=cinq&role=' + role + '&marque=0');
      await o.p.waitForTimeout(2500);
      const url = new URL(o.p.url());
      ok(reste ? /NEXUS-Cockpit-v2\.html$/.test(url.pathname) : /NEXUS-App-v1\.html$/.test(url.pathname), 'rôle ' + role + (reste ? ' : le Cockpit reste affiché' : ' : renvoyé vers l’Accueil par la garde réelle (' + url.pathname.split('/').pop() + ')'));
      ok(o.rapport.erreursScript.length === 0 && o.rapport.hors.length === 0, 'rôle ' + role + ' : aucune erreur de script, aucune requête hors du serveur local');
      await o.ctx.close();
    }
    // Paramètre invalide : le banc refuse et le dit, il ne retombe sur aucun jeu.
    { const o = await ouvrir('?jeu=nexiste-pas'); await o.p.waitForTimeout(800);
      ok(o.rapport.erreursScript.some((m) => /jeu inconnu/.test(m)), 'un jeu inconnu est refusé par un message nommé (jamais un repli silencieux)'); await o.ctx.close(); }
    // ---- 6. Géométrie des cartes d'urgence (jeu montants), lue avec getBoundingClientRect : aucune intersection entre cartes, « Voir le détail » entièrement visible, aucun débordement horizontal.
    // C'est de la géométrie lue, pas un jugement d'apparence. Applicable seulement si la page porte les cartes V3 (`urg-voir`) : sinon annoncée « SAUTÉ », jamais comptée verte.
    { const sonde = await ouvrir('?jeu=montants&role=manager&marque=0'); const v3 = await sonde.p.evaluate(() => document.documentElement.outerHTML.indexOf('urg-voir') >= 0 || [...document.scripts].some((x) => x.textContent.indexOf('urg-voir') >= 0)); await sonde.ctx.close();
      if (!v3) console.log('  SAUTÉ  partie 6 (géométrie des cartes d’urgence) : la page ne porte pas encore les cartes V3 (urg-voir). Elle n’est PAS comptée verte.');
      else {
        for (const w of [320, 375, 390, 430, 768, 1024, 1280, 1440]) {
          const ctx = await nav.newContext({ viewport: { width: w, height: 900 } }); if (w >= 1280) await ctx.addInitScript(() => { try { localStorage.setItem('nexus_vue_bureau', 'on'); } catch (e) { /* sans stockage */ } });
          const p = await ctx.newPage(); await p.goto(base + '?jeu=montants&role=manager&marque=0', { waitUntil: 'load' });
          await p.waitForFunction(() => document.querySelectorAll('.urg-carte').length >= 5, null, { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(700);
          const g = await p.evaluate(() => { window.scrollTo(0, 0); const cs = [...document.querySelectorAll('.urg-carte')], R = cs.map((c) => c.getBoundingClientRect()), inter = [];
            for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5) inter.push([i, j]); }
            const voir = cs.map((c, i) => { const v = c.querySelector('.urg-voir'); if (!v) return 'absent'; c.scrollIntoView({ block: 'center' }); const vr = v.getBoundingClientRect(), cr = c.getBoundingClientRect(); if (vr.bottom > cr.bottom + .5 || vr.right > cr.right + .5 || vr.left < cr.left - .5) return 'hors carte'; const e = document.elementFromPoint((vr.left + vr.right) / 2, (vr.top + vr.bottom) / 2); return c.contains(e) ? null : 'recouvert'; }).filter(Boolean);
            return { n: cs.length, inter, voir, deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth }; });
          // En-tête : le bouton « Précédent » (libellé complet ou chevron) ne recouvre ni le surtitre, ni le titre, ni le bouton Menu (rectangles du TEXTE, vue mobile : jusqu'à 1024 px).
          const h = await p.evaluate(() => { const rt = (e) => { const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(); return { l: t.left, r: t.right, t: t.top, b: t.bottom }; }; const bt = document.querySelector('.nexus-retour-btn'); if (!bt || getComputedStyle(bt).display === 'none') return { absent: true }; const B = bt.getBoundingClientRect(); const cible = ['.nx-surtitre', '.nx-titre', '.menu-btn', '.greet'].map((q) => document.querySelector(q)).filter(Boolean).map((e) => ({ q: e.className, ...rt(e) })); return { absent: false, rec: cible.filter((c) => B.left < c.r - .5 && c.l < B.right - .5 && B.top < c.b - .5 && c.t < B.bottom - .5).map((c) => c.q) }; });
          ok(h.absent || h.rec.length === 0, 'en-tête à ' + w + ' px : « Précédent » ne recouvre ni le surtitre, ni le titre, ni Menu, ni le nom de « Bonjour » (rectangles du texte)' + (h.absent ? ' (bouton absent en vue bureau)' : '') + (h.rec && h.rec.length ? ' — ' + h.rec.join(',') : ''));
          ok(g.n >= 5 && g.inter.length === 0 && g.voir.length === 0 && !g.deborde, 'géométrie à ' + w + ' px (jeu montants) : ' + g.n + ' cartes, aucune intersection, « Voir le détail » entièrement visible, aucun débordement horizontal' + (g.inter.length ? ' — intersections ' + JSON.stringify(g.inter) : '') + (g.voir.length ? ' — ' + g.voir.join(',') : ''));
          await ctx.close();
        }
      } }
    // ---- 7. Concordance des montants (GO du gérant 7746809779, « un seul calcul, une seule voix ») : pour CHAQUE carte d'urgence affichée, le montant du DOM est égal au champ source au centime près
    // (signal : impact_mesure_eur ; plan : impact_eur) ; un champ absent n'affiche AUCUN chiffre (jamais « 0,00 € »). Applicable si la page porte `data-source-id` ; sinon « SAUTÉ ».
    const lireConcordance = async (adresse, jeu) => {
      const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 } }); await ctx.addInitScript(() => { try { localStorage.setItem('nexus_vue_bureau', 'on'); } catch (e) { /* sans stockage */ } });
      const p = await ctx.newPage(); await p.goto(adresse + '?jeu=' + jeu + '&role=manager&marque=0', { waitUntil: 'load' });
      await p.waitForFunction(() => document.querySelectorAll('.urg-carte').length >= 1, null, { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(700);
      const r = await p.evaluate(() => { const lire = (t) => Number(String(t).replace(/[^0-9,.-]/g, '').replace(',', '.')); const sortie = { n: 0, ecarts: [], sansChamp: 0, avecChamp: 0 };
        for (const c of document.querySelectorAll('.urg-carte')) { const id = c.getAttribute('data-source-id'); const sig = RISQUES_QUALIFIES_SITE.find((x) => x.id === id), pl = PLANS_ACTION.find((x) => x.candidate_id === id);
          const champ = sig ? sig.impact_mesure_eur : pl ? pl.impact_eur : undefined; const m = c.querySelector('.urg-montant .mnt'); const attendu = (champ === null || champ === undefined || champ === '' || Number(champ) === 0) ? null : Number(champ);
          sortie.n++; if (attendu === null) { sortie.sansChamp++; if (c.querySelector('.urg-montant')) sortie.ecarts.push(id + ' : un chiffre est affiché sans champ source'); } else { sortie.avecChamp++; const aff = m ? lire(m.getAttribute('aria-label') || m.textContent) : null; if (aff === null || Math.abs(aff - attendu) >= 0.005) sortie.ecarts.push(id + ' : affiché ' + aff + ' pour le champ ' + attendu); } }
        return sortie; });
      await ctx.close(); return r;
    };
    { const sonde7 = await ouvrir('?jeu=montants&role=manager&marque=0'); const v7 = await sonde7.p.evaluate(() => document.documentElement.outerHTML.indexOf('data-source-id') >= 0); await sonde7.ctx.close();
      if (!v7) console.log('  SAUTÉ  partie 7 (concordance des montants) : la page ne porte pas data-source-id. Elle n’est PAS comptée verte.');
      else {
        for (const jeu of ['cinq', 'quinze', 'montants']) { const r7 = await lireConcordance(base, jeu); ok(r7.n >= 1 && r7.ecarts.length === 0, 'concordance (jeu ' + jeu + ') : ' + r7.n + ' cartes, ' + r7.avecChamp + ' avec champ, ' + r7.sansChamp + ' sans champ (aucun chiffre), aucun écart' + (r7.ecarts.length ? ' — ' + r7.ecarts.slice(0, 3).join(' ; ') : '')); }
        const rm = await lireConcordance(base, 'montants'); ok(rm.sansChamp >= 1 && rm.avecChamp >= 1, 'le jeu montants porte des cartes avec champ (dont des centimes non nuls) et au moins une carte SANS champ');
        // mutants de la page : arrondi à l'euro ; valeur absente rendue « 0,00 € ». Chacun doit être DÉTECTÉ par la même lecture.
        const mutants7 = [['arrondi à l\'euro', (h) => h.replace("valeur = montantStructure(s.impact_mesure_eur);", "valeur = montantStructure(s.impact_mesure_eur); if (valeur !== null) valeur = Math.round(valeur);")], ['valeur absente rendue 0,00 €', (h) => h.replace("valeur = montantStructure(s.impact_mesure_eur); montant = valeur === null ? '' : 'structure';", "valeur = montantStructure(s.impact_mesure_eur) || 0; montant = 'structure';")]];
        for (const [nom, f] of mutants7) {
          const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'banc-mut-')); fs.cpSync(__dirname, tmp, { recursive: true });
          const pf = path.join(tmp, 'NEXUS-Cockpit-v2.html'), h0 = fs.readFileSync(pf, 'utf8'), h1 = f(h0); ok(h1 !== h0, 'mutant de la page appliqué : ' + nom); fs.writeFileSync(pf, h1);
          const srvM = await S.demarrer({ dir: tmp, horsLigne: true });
          try { const rM = await lireConcordance('http://127.0.0.1:' + srvM.port + '/NEXUS-Cockpit-v2.html', 'montants'); ok(rM.ecarts.length > 0, 'mutant détecté par la concordance : ' + nom + ' (' + rM.ecarts.length + ' écart(s))'); } finally { await srvM.fermer(); fs.rmSync(tmp, { recursive: true, force: true }); }
        }
      } }
    // ---- 8. CLS (Cumulative Layout Shift) lu par PerformanceObserver (`layout-shift` sans entrée récente de l'utilisateur), rien d'autre : aucune apparence n'est jugée ici.
    // Applicable seulement si la page porte la garde de R4 (`data-synthese="attente"`) ; sinon « SAUTÉ », jamais comptée verte. Valeur attendue 0. TOLÉRANCE 0,001, justifiée : une seule ligne de texte (15 px)
    // qui bouge à 390 px mesure déjà 0,0049, cinq fois la tolérance ; elle n'absorbe donc que du bruit de sous-pixel, jamais un vrai saut.
    const TOLERANCE_CLS = 0.001;
    const lireCls = async (adresse, jeu, w, theme, opts) => {
      const o = opts || {}, ctx = await nav.newContext({ viewport: { width: w, height: w >= 1280 ? 900 : 844 } });
      await ctx.addInitScript(({ th, bureau }) => { try { localStorage.setItem('nexus_theme', th); if (bureau) localStorage.setItem('nexus_vue_bureau', 'on'); } catch (e) { /* sans stockage */ }
        window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) { window.__clsErr = String(e); } }, { th: theme, bureau: w >= 1280 });
      const p = await ctx.newPage(); if (o.cpu) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: o.cpu }); }
      await p.goto(adresse + '?jeu=' + jeu + '&role=manager&marque=0', { waitUntil: 'load' });
      const attendu = jeu === 'zero' ? 0 : jeu === 'quinze' ? 15 : 5; // le CLS se lit APRÈS l'arrivée du stock (le jeu stock-lent le sert à 5 s) : on attend le nombre final de cartes, pas un délai
      await p.waitForFunction((n) => { const r = document.getElementById('cockpitGroupes'); const st = r && r.getAttribute('data-state'); return st && st !== 'wait' && st !== 'loading' && !document.querySelector('.urg-attente') && document.querySelectorAll('.urg-carte').length === n; }, attendu, { timeout: 90000 }).catch(() => {});
      await p.waitForTimeout(o.attente || 2500);
      const r = await p.evaluate(() => ({ cls: window.__cls, err: window.__clsErr || null, cartes: document.querySelectorAll('.urg-carte').length, theme: document.documentElement.getAttribute('data-theme') }));
      await ctx.close(); return r;
    };
    { const sonde = await ouvrir('?jeu=cinq&role=manager&marque=0'); const r4 = await sonde.p.evaluate(() => [...document.scripts].some((x) => x.textContent.indexOf('data-synthese') >= 0) || !!document.querySelector('[data-synthese]')); await sonde.ctx.close();
      if (!r4) console.log('  SAUTÉ  partie 8 (CLS) : la page ne porte pas encore la garde de stabilité de R4 (data-synthese). Elle n’est PAS comptée verte.');
      else {
        const grille = []; for (const jeu of ['zero', 'cinq', 'quinze', 'montants', 'stock-lent']) for (const w of [320, 390, 1280]) for (const th of ['sombre', 'jour']) grille.push([jeu, w, th]);
        const sorties = []; const file = grille.slice();
        await Promise.all(Array.from({ length: 4 }, async () => { while (file.length) { const [jeu, w, th] = file.shift(); const r = await lireCls(base, jeu, w, th); sorties.push({ jeu, w, th, ...r }); } }));
        const pires = sorties.filter((x) => !(x.cls <= TOLERANCE_CLS) || x.err || x.theme !== (x.th === 'sombre' ? 'sombre' : 'jour'));
        ok(sorties.length === 30 && pires.length === 0, 'CLS lu par PerformanceObserver : 0 (tolérance ' + TOLERANCE_CLS + ') à 320, 390 et 1280 px, Nuit et Jour, jeux zero, cinq, quinze, montants et stock-lent (30 combinaisons, maximum ' + Math.max(...sorties.map((x) => x.cls)).toFixed(4) + ')' + (pires.length ? ' — hors tolérance : ' + pires.slice(0, 4).map((x) => x.jeu + '/' + x.w + '/' + x.th + '=' + x.cls.toFixed(4)).join(', ') : ''));
        ok(sorties.every((x) => x.cartes === (x.jeu === 'zero' ? 0 : x.jeu === 'quinze' ? 15 : 5)), 'la mesure porte sur une page réellement chargée (nombre de cartes d\'urgence attendu dans chaque combinaison)');
        const lourd = await lireCls(base, 'quinze', 390, 'jour', { cpu: 6 }); ok(lourd.cls <= TOLERANCE_CLS, 'CLS sous charge (processeur ralenti ×6, jeu quinze, 390 px) : ' + lourd.cls.toFixed(4));
        // Mutants de la page / du bandeau d'environnement : chacun doit sortir de la tolérance.
        const muts8 = [
          ['le bandeau d\'environnement se pose de nouveau après le premier rendu', 'nexus-bandeau-environnement.js', (h) => h.replace('  poser();\n', "  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', poser, { once: true }); } else { poser(); }\n"), 'cinq', 390, 1],
          ['le titre provisoire repasse sur deux lignes', 'NEXUS-Cockpit-v2.html', (h) => h.replace("'Provisoire : stock en lecture'", "'Vos priorités opérationnelles : en cours, comptes provisoires (stock en lecture)'"), 'montants', 390, 1],
          ['la garde « rien de visible sous la synthèse avant son rendu » est retirée', 'NEXUS-Cockpit-v2.html', (h) => h.split('[data-synthese="attente"]').join('[data-synthese="jamais"]'), 'quinze', 390, 6],
        ];
        for (const [nom, fichier, f, jeu, w, cpu] of muts8) {
          const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'banc-mut-')); fs.cpSync(__dirname, tmp, { recursive: true });
          const pf = path.join(tmp, fichier), h0 = fs.readFileSync(pf, 'utf8'), h1 = f(h0); ok(h1 !== h0, 'mutant appliqué : ' + nom); fs.writeFileSync(pf, h1);
          const srvM = await S.demarrer({ dir: tmp, horsLigne: true });
          try { let pire = 0; for (let i = 0; i < 3 && !(pire > TOLERANCE_CLS); i++) { const rM = await lireCls('http://127.0.0.1:' + srvM.port + '/NEXUS-Cockpit-v2.html', jeu, w, 'sombre', { cpu }); pire = Math.max(pire, rM.cls); } ok(pire > TOLERANCE_CLS, 'mutant détecté par le CLS : ' + nom + ' (' + pire.toFixed(4) + ')'); } finally { await srvM.fermer(); fs.rmSync(tmp, { recursive: true, force: true }); }
        }
      } }
    // ---- 9. Relecture au retour (R4). Lecture seule, même chemin que les gestes. Le temps est simulé DANS la page (Date décalée, visibilité et pagehide/pageshow déclenchés) : aucune attente réelle de 30 s.
    // Applicable seulement si la page porte `brancherRelectureAuRetour` ; sinon « SAUTÉ ».
    const ouvrirRelecture = async (adresse, lentMs) => {
      const ctx = await nav.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addInitScript(() => { const R = Date; window.__decalage = 0; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + window.__decalage); } static now() { return R.now() + window.__decalage; } };
        window.__vis = (v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; });
      const p = await ctx.newPage(); await p.goto(adresse + '?jeu=maj-absence&role=manager&marque=0&lent=' + lentMs, { waitUntil: 'load' });
      await p.waitForFunction(() => { const r = document.getElementById('cockpitGroupes'); const st = r && r.getAttribute('data-state'); return st && st !== 'wait' && st !== 'loading' && !document.querySelector('.urg-attente') && document.querySelectorAll('.urg-carte').length >= 5; }, null, { timeout: 90000 });
      await p.waitForTimeout(600); return { p, ctx };
    };
    const etatPage = (p) => p.evaluate(() => ({ cartes: document.querySelectorAll('.urg-carte').length, lectures: window.__BANC.lectures.length, ecritures: window.__BANC.ecritures.length, heure: (/lues à (\d\d:\d\d)/.exec(document.querySelector('.brief-date').textContent) || [])[1] || null, etat: document.getElementById('cockpitGroupes').getAttribute('data-state'), y: window.scrollY }));
    const absence = async (p, ms, ouApres) => { await p.evaluate((x) => { window.__vis('hidden'); if (x) window.__BANC.apresAbsence(); window.__decalage += 0; }, !!ouApres); await p.evaluate((d) => { window.__decalage += d; }, ms); await p.evaluate(() => window.__vis('visible')); };
    const sonder = async (p, duree) => { const vus = new Set(); let minCartes = 1e9; const fin = Date.now() + duree; while (Date.now() < fin) { const e = await etatPage(p); vus.add(e.etat); minCartes = Math.min(minCartes, e.cartes); await p.waitForTimeout(40); } return { vus: [...vus], minCartes }; };
    { const sonde = await ouvrir('?jeu=cinq&role=manager&marque=0'); const r9 = await sonde.p.evaluate(() => [...document.scripts].some((x) => x.textContent.indexOf('brancherRelectureAuRetour') >= 0)); await sonde.ctx.close();
      if (!r9) console.log('  SAUTÉ  partie 9 (relecture au retour) : la page ne porte pas encore la relecture de R4. Elle n’est PAS comptée verte.');
      else {
        const regle = async (adresse, nom) => {
          const { p, ctx } = await ouvrirRelecture(adresse, 1500);
          try {
            // Quatre cas, dans une même page (jamais deux relectures en moins de 60 s, jamais avant 30 s d'absence).
            await p.evaluate(() => { window.__decalage += 120000; });             // la dernière lecture date de plus de 60 s
            const a0 = await etatPage(p);
            await absence(p, 20000, false); await p.waitForTimeout(1800); const a1 = await etatPage(p);
            ok(a1.lectures === a0.lectures, nom + ' : une absence de 20 s ne relit rien');
            await absence(p, 29000, false); await p.waitForTimeout(1800); const a2 = await etatPage(p);
            ok(a2.lectures === a0.lectures, nom + ' : une absence de 29 s ne relit rien (borne : 30 s)');
            await p.evaluate(() => window.scrollTo(0, 260)); const y0 = (await etatPage(p)).y;
            await p.evaluate(() => { window.__vis('hidden'); window.__BANC.apresAbsence(); window.__decalage += 125000; }); await p.evaluate(() => window.__vis('visible'));
            const obs = await sonder(p, 6500); const a3 = await etatPage(p);
            ok(a3.lectures > a0.lectures && a3.cartes === 15 && a3.ecritures === 0, nom + ' : 125 s d\'absence relisent (lectures ' + a0.lectures + ' > ' + a3.lectures + ', cartes 5 > ' + a3.cartes + ') sans AUCUNE écriture');
            ok(obs.vus.includes('refresh') && a3.etat === 'ready', nom + ' : l\'état « refresh » apparaît puis la page revient à « ready » (états vus : ' + obs.vus.join(', ') + ')');
            ok(obs.minCartes >= 5 && Math.abs(a3.y - y0) <= 2, nom + ' : l\'écran n\'est jamais vidé (au moins ' + obs.minCartes + ' cartes pendant la relecture) et le défilement est conservé (' + y0 + ' > ' + a3.y + ')');
            ok(a3.heure && a3.heure !== a0.heure, nom + ' : l\'heure de lecture est mise à jour (' + a0.heure + ' > ' + a3.heure + ')');
            await absence(p, 45000, false); await p.waitForTimeout(1800); const a4 = await etatPage(p);
            ok(a4.lectures === a3.lectures, nom + ' : pas deux relectures en moins de 60 s (absence de 45 s juste après)');
            await p.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.__decalage += 125000; window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
            await p.waitForTimeout(3500); const a5 = await etatPage(p);
            ok(a5.lectures > a4.lectures && a5.ecritures === 0, nom + ' : un retour depuis le cache arrière (pageshow persisté) après 125 s relit aussi');
          } finally { await ctx.close(); }
        };
        await regle(base, 'relecture');
        const muts9 = [
          ['la relecture part dès 1 s d\'absence', (h) => h.replace('const RELECTURE_ABSENCE_MIN_MS = 30000', 'const RELECTURE_ABSENCE_MIN_MS = 1000')],
          ['deux relectures à moins de 60 s', (h) => h.replace('RELECTURE_ECART_MIN_MS = 60000', 'RELECTURE_ECART_MIN_MS = 1000')],
          ['l\'état « refresh » n\'est plus posé', (h) => h.replace("if (window.NexusSkeleton) window.NexusSkeleton.setState(racine, 'refresh');", '')],
        ];
        for (const [nom, f] of muts9) {
          const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'banc-mut-')); fs.cpSync(__dirname, tmp, { recursive: true });
          const pf = path.join(tmp, 'NEXUS-Cockpit-v2.html'), h0 = fs.readFileSync(pf, 'utf8'), h1 = f(h0); ok(h1 !== h0, 'mutant de la page appliqué : ' + nom); fs.writeFileSync(pf, h1);
          const srvM = await S.demarrer({ dir: tmp, horsLigne: true }); let rouge = false; const log = console.log, codeAvant = process.exitCode; console.log = () => {};
          try { await regle('http://127.0.0.1:' + srvM.port + '/NEXUS-Cockpit-v2.html', 'mutant'); } catch (e) { rouge = true; } finally { console.log = log; process.exitCode = codeAvant; await srvM.fermer(); fs.rmSync(tmp, { recursive: true, force: true }); }
          ok(rouge, 'mutant détecté par la relecture : ' + nom);
        }
      } }
    ok(srv5.journal.every((l) => /^GET /.test(l)), 'le serveur n’a reçu que des requêtes GET');
    } finally { await nav.close(); await srv5.fermer(); }
  }
  console.log('\n' + n + ' vérification(s) passée(s).');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
