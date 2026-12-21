// PULSE-PROFIL-DECONNEXION (21/12/2026) : « Se déconnecter » atteignable dans le panneau Profil de Pulse.
// Aucun navigateur : on lit le CSS et le DOM écrits, on exécute la géométrie et les écouteurs dans un vm avec de faux éléments.
// Chaque règle a son épreuve ET ses mutants (copie modifiée de la source qui doit faire échouer l'épreuve).
const assert = require('assert'); const fs = require('fs'); const vm = require('vm');
const T = require('./nexus-theme.js');
const SRC = { app: fs.readFileSync('NEXUS-App-v1.html', 'utf8'), entete: fs.readFileSync('nexus-entete.css', 'utf8') };
const echecs = []; let nMut = 0;
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const rapport = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const bloc = (html, de, a) => { const i = html.indexOf(de), j = html.indexOf(a, i); assert.ok(i > 0 && j > i, 'bloc ' + de); return html.slice(i, j); };

// faux DOM pour le bloc PANNEAU PROFIL
function monter(app, vw, vh, rSommaire) {
  const code = bloc(app, '  // ---- PANNEAU PROFIL', '  // ---- FIN DU PANNEAU PROFIL ----');
  const ecout = { doc: {}, win: {}, d: {} }; const focus = [];
  const style = {}; const sommaire = { getBoundingClientRect: () => rSommaire, focus: () => focus.push('summary') };
  const panneau = { style };
  const interne = { id: 'interne' }; const d = { open: true, querySelector: q => q === 'summary' ? sommaire : q === '.pulse-panneau' ? panneau : null, contains: e => e === interne || e === sommaire || e === panneau, addEventListener: (t, f) => { ecout.d[t] = f; } };
  const win = { innerWidth: vw, innerHeight: vh, addEventListener: (t, f) => { ecout.win[t] = f; } };
  const doc = { getElementById: id => id === 'pulseTech' ? d : null, addEventListener: (t, f) => { ecout.doc[t] = f; } };
  vm.runInNewContext(code, { document: doc, window: win }, { filename: 'panneau.js' });
  return { d, style, ecout, focus, interne, win };
}
function epreuves(S) {
  const E = []; const ep = (n, f) => E.push([n, f]); const h = S.app;
  const regle = (sel) => { const m = h.match(new RegExp('(?:^|\\n)\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : null; };

  ep('P1 le bandeau coupe ce qui dépasse (nexus-entete.css) : le panneau n\'en dépend donc pas, il est fixe au viewport', () => {
    assert.ok(/\.nx-entete\{[^}]*overflow:hidden/.test(S.entete), 'cause : overflow:hidden de .nx-entete');
    const r = regle('#pulseBandeau .pulse-panneau'); assert.ok(r, 'règle du panneau'); assert.ok(/position:fixed/.test(r));
    assert.ok(!/#pulseBandeau \.pulse-tech\[open\]\{[^}]*position:absolute/.test(h), 'plus de panneau absolu coupé');
    assert.ok(!/(^|\n)\s*#pulseBandeau\{[^}]*(transform|filter|contain)/.test(h)); });
  ep('P1 le bandeau passe au-dessus du contenu qui le suit (le panneau reste dans son contexte d\'empilement)', () => {
    const r = [...h.matchAll(/(?:^|\n)\s*#pulseBandeau\{([^}]*)\}/g)].map(m => m[1]).join(';'); assert.ok(/z-index:(\d+)/.test(r) && Number(/z-index:(\d+)/.exec(r)[1]) >= 10); });
  ep('P2 « Se déconnecter » est dans le panneau, avec son identifiant et le même appel', () => {
    const p = bloc(h, '<div class="pulse-panneau"', '</details>'); assert.ok(/id="pulseDeconnexion"/.test(p) && />Se déconnecter</.test(p));
    assert.ok(/e\.target\.closest\('#pulseDeconnexion'\); if \(t\) \{ e\.preventDefault\(\); nexusLogout\(\); \}/.test(h));
    assert.strictEqual((h.match(/id="pulseDeconnexion"/g) || []).length, 1); });
  ep('P3 ordre : statut, affichage, liens (actions), déconnexion seule et séparée, puis détails techniques', () => {
    const p = bloc(h, '<div class="pulse-panneau"', '</details>');
    const pos = ['id="pulseStatut"', 'id="pulseAffichage"', 'class="pulse-profil-liens"', 'id="pulseParametres"', 'id="pulseVueBureau"', 'class="pulse-profil-sortie"', 'id="pulseDeconnexion"', 'class="pulse-profil-tech"', 'id="pulseTechListe"'].map(x => p.indexOf(x));
    assert.ok(pos.every(x => x >= 0)); for (let i = 1; i < pos.length; i++) assert.ok(pos[i] > pos[i - 1], 'ordre rompu à l\'élément ' + i);
    const liens = bloc(p, 'class="pulse-profil-liens"', '</p>'); assert.ok(!/pulseDeconnexion/.test(liens));
    ['pulseParametres', 'pulseChangerPoste', 'pulseProgression', 'pulseVueBureau'].forEach(id => assert.ok(liens.includes('id="' + id + '"'), id)); });
  ep('P3 la déconnexion est séparée (trait) et épinglée en bas du panneau défilant : jamais hors fenêtre', () => {
    const r = regle('.pulse-panneau .pulse-profil-sortie'); assert.ok(r && /border-top:1px solid var\(--hairline\)/.test(r) && /position:sticky/.test(r) && /bottom:0/.test(r) && /background:var\(--panel\)/.test(r));
    const p = regle('#pulseBandeau .pulse-panneau'); assert.ok(/overflow-y:auto/.test(p) && /max-height:calc\(100vh - 24px\)/.test(p)); });
  ep('P3 la déconnexion a une couleur d\'action (celle des autres liens), jamais une couleur d\'alerte, sans valeur en dur', () => {
    const r = regle('.pulse-profil-sortie button'); assert.ok(r && /color:var\(--cyan\)/.test(r) && !/#[0-9a-fA-F]{3,8}|--red|--danger|--alerte|--amber|rgb/.test(r));
    const l = regle('.pulse-profil-liens a, .pulse-profil-liens button'); assert.ok(/color:var\(--cyan\)/.test(l)); assert.ok(/min-height:44px/.test(r)); });
  ep('P3 les détails techniques sont en petit et lisibles (≥ 4,5:1 en Jour et en Sombre), l\'action aussi', () => {
    const t = regle('.pulse-panneau .pulse-profil-tech'); assert.ok(/font-size:11px/.test(t)); const jeton = (/color:var\((--[a-z-]+)\)/.exec(t) || [])[1]; assert.strictEqual(jeton, '--text-mid');
    const J = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT); const NU = T.SOMBRE || {};
    [['Jour', J], ['Sombre', NU]].forEach(([n, th]) => { assert.ok(th['--panel'] && th['--text-mid'] && th['--cyan'], n);
      assert.ok(rapport(th['--text-mid'], th['--panel']) >= 4.5, 'technique ' + n); assert.ok(rapport(th['--cyan'], th['--panel']) >= 4.5, 'action ' + n); }); });
  ep('P4 géométrie : à 375×812 et 1280×800 le panneau tient dans la fenêtre, sans déborder', () => {
    [[375, 812, { right: 367, bottom: 56, left: 300 }], [1280, 800, { right: 1272, bottom: 56, left: 1200 }], [375, 812, { right: 380, bottom: 300, left: 330 }], [320, 568, { right: 312, bottom: 400, left: 250 }]].forEach(([vw, vh, r]) => {
      const m = monter(S.app, vw, vh, r); const g = m.win.NexusPulseProfil ? null : null; m.ecout.d.toggle(); const L = parseFloat(m.style.left), W = parseFloat(m.style.width), Tp = parseFloat(m.style.top), H = parseFloat(m.style.maxHeight);
      assert.ok(L >= 12 - 1e-9 && L + W <= vw - 12 + 1e-9, `horizontal ${vw}: ${L}+${W}`); assert.ok(Tp >= r.bottom, 'sous le bouton'); assert.ok(Tp + H <= vh - 12 + 1e-9 || H === 120, `vertical ${vh}: ${Tp}+${H}`); assert.ok(W <= 320); }); });
  ep('P4 le bouton de déconnexion est dans la fenêtre : le bas du panneau (où il est épinglé) est visible', () => {
    [[375, 812, { right: 367, bottom: 56 }], [1280, 800, { right: 1272, bottom: 56 }]].forEach(([vw, vh, r]) => { const m = monter(S.app, vw, vh, r); m.ecout.d.toggle();
      const bas = parseFloat(m.style.top) + parseFloat(m.style.maxHeight); assert.ok(bas <= vh && parseFloat(m.style.top) < vh - 44, 'bas ' + bas); }); });
  ep('P1 le panneau est ancré sous Profil, aligné à droite sur lui', () => {
    const m = monter(S.app, 1280, 800, { right: 1272, bottom: 56 }); m.ecout.d.toggle(); assert.strictEqual(parseFloat(m.style.left) + parseFloat(m.style.width), 1268, 'bord droit = celui de Profil, borné à 12 px du bord'); assert.strictEqual(parseFloat(m.style.top), 62); });
  ep('P5 Échap ferme le panneau et rend le focus à « Profil » ; fermé, Échap ne fait rien', () => {
    const m = monter(S.app, 375, 812, { right: 367, bottom: 56 }); m.ecout.doc.keydown({ key: 'Enter' }); assert.strictEqual(m.d.open, true);
    m.ecout.doc.keydown({ key: 'Escape' }); assert.strictEqual(m.d.open, false); assert.deepStrictEqual(m.focus, ['summary']);
    m.ecout.doc.keydown({ key: 'Escape' }); assert.deepStrictEqual(m.focus, ['summary']); });
  ep('P5 un appui dehors ferme et rend le focus à « Profil » ; un appui dedans ne ferme pas ; un appui sur un autre bouton garde son focus', () => {
    const m = monter(S.app, 375, 812, { right: 367, bottom: 56 }); m.ecout.doc.pointerdown({ target: m.interne }); assert.strictEqual(m.d.open, true);
    m.ecout.doc.pointerdown({ target: { closest: () => null } }); assert.strictEqual(m.d.open, false); assert.deepStrictEqual(m.focus, ['summary']);
    const n = monter(S.app, 375, 812, { right: 367, bottom: 56 }); n.ecout.doc.pointerdown({ target: { closest: () => ({}) } }); assert.strictEqual(n.d.open, false); assert.deepStrictEqual(n.focus, []); });
  ep('P5 l\'écouteur de clic dehors est en capture ; le placement suit le redimensionnement et le défilement', () => {
    assert.ok(/document\.addEventListener\('pointerdown', e => \{[\s\S]*?\}, true\);/.test(h)); assert.ok(/window\.addEventListener\('resize', placer\)/.test(h) && /window\.addEventListener\('scroll', placer/.test(h)); });
  ep('P6 rien d\'autre ne change : mêmes liens, mêmes destinations, même bascule de vue', () => {
    ['id="pulseChangerPoste" href="NEXUS-Prise-De-Poste-v1.html"', 'id="pulseProgression" href="NEXUS-Progression-v1.html"'].forEach(x => assert.ok(h.includes(x)));
    assert.ok(/NEXUS-Parametres-Station-v1\.html/.test(h) && /nexusBasculerVueBureau\(\)/.test(h)); });
  ep('P8 les liens du panneau n\'ont pas de soulignement au repos, comme les boutons ; la règle reste dans le panneau', () => {
    assert.ok(/\n  \.pulse-panneau \.pulse-profil-liens a\{text-decoration:none;\}/.test(h));
    assert.ok(/\n  \.pulse-panneau \.pulse-profil-liens a:hover\{text-decoration:underline;\}/.test(h));
    const decl = [...h.matchAll(/(?:^|\n)\s*([^{}\n@\/][^{}\n]*)\{[^}]*text-decoration:none[^}]*\}/g)].map(m => m[1].trim());
    decl.filter(x => /(^|[ ,])a(\b|:|$)/.test(x) && /pulse-profil-liens/.test(x)).forEach(x => assert.ok(/^\.pulse-panneau /.test(x), 'hors du panneau : ' + x));
    assert.ok(!/(^|\n)\s*a\s*\{[^}]*text-decoration:none/.test(h), 'pas de règle globale sur a'); });
  ep('P7 aucune couleur en dur, aucun emoji dans les règles et le balisage ajoutés', () => {
    const ajout = bloc(h, '#pulseBandeau{z-index:40;}', '  body.pulse-gestion .nexus-build-estampille') + bloc(h, '<div class="pulse-panneau"', '</details>');
    assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(ajout)); assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(ajout)); assert.ok(!/—/.test(ajout)); });
  return E;
}
async function jouer(S) { const rouges = []; for (const [n, f] of epreuves(S)) { try { await f(); } catch (e) { rouges.push(n + ' :: ' + String(e.message).split('\n')[0].slice(0, 90)); } } return rouges; }
(async () => {
  const vertes = await jouer(SRC); const nbEp = epreuves(SRC).length;
  if (vertes.length) { echecs.push('épreuves rouges : ' + vertes.join(' | ')); vertes.forEach(v => console.log('ÉCHEC ' + v)); }
  const mut = async (nom, de, vers, fichier) => { fichier = fichier || 'app'; if (SRC[fichier].indexOf(de) < 0) { echecs.push('ancre absente : ' + nom); console.log('ÉCHEC ancre absente : ' + nom); return; }
    const S = Object.assign({}, SRC); S[fichier] = SRC[fichier].replace(de, vers); let r; try { r = await jouer(S); } catch (e) { r = ['(exception)']; } nMut++;
    if (!r.length) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom + ' [' + r[0].slice(0, 40) + ']'); };
  const P = '#pulseBandeau .pulse-panneau{position:fixed;';
  await mut('P1 panneau coupé : redevient absolu dans le bandeau', P, '#pulseBandeau .pulse-panneau{position:absolute;');
  await mut('P1 panneau coupé : ancien panneau absolu rétabli', '#pulseBandeau{z-index:40;}', '#pulseBandeau{z-index:40;}\n  #pulseBandeau .pulse-tech[open]{position:absolute; top:0; right:0;}\n');
  await mut('P1 le bandeau ne passe plus au-dessus', '#pulseBandeau{z-index:40;}', '#pulseBandeau{}');
  await mut('P1 un transform sur le bandeau devient le bloc conteneur du panneau', '#pulseBandeau{z-index:40;}', '#pulseBandeau{z-index:40; transform:translateZ(0);}');
  await mut('P2 déconnexion absente du panneau', '<p class="pulse-profil-sortie"><button type="button" id="pulseDeconnexion">Se déconnecter</button></p>', '');
  await mut('P2 déconnexion sortie du panneau (après le détails)', '<p class="pulse-profil-sortie"><button type="button" id="pulseDeconnexion">Se déconnecter</button></p>\n          <div class="pulse-profil-tech">', '<div class="pulse-profil-tech">');
  await mut('P2 la déconnexion n\'appelle plus nexusLogout', "e.preventDefault(); nexusLogout(); }", "e.preventDefault(); }");
  await mut('P3 déconnexion avant les autres actions', '<div id="pulseAffichage"></div>', '<p class="pulse-profil-sortie"><button type="button" id="pulseDeconnexion">Se déconnecter</button></p><div id="pulseAffichage"></div>');
  await mut('P3 détails techniques avant les actions', '<p class="pulse-statut" id="pulseStatut">', '<div class="pulse-profil-tech"><ul id="pulseTechListe"></ul></div><p class="pulse-statut" id="pulseStatut">');
  await mut('P3 déconnexion non séparée (pas de trait)', 'padding:0 16px; border-top:1px solid var(--hairline); background:var(--panel);}', 'padding:0 16px; background:var(--panel);}');
  await mut('P3 déconnexion non épinglée : peut sortir de la fenêtre', 'position:sticky; bottom:0;', '');
  await mut('P3 panneau sans défilement ni hauteur maximale', 'max-height:calc(100vh - 24px); overflow-y:auto;', '');
  await mut('P3 déconnexion en couleur d\'alerte', '.pulse-profil-sortie button{display:inline-flex; align-items:center; min-height:44px; padding:0; border:0; background:none; font:inherit; color:var(--cyan);', '.pulse-profil-sortie button{display:inline-flex; align-items:center; min-height:44px; padding:0; border:0; background:none; font:inherit; color:var(--red);');
  await mut('P3 déconnexion en couleur écrite en dur', '.pulse-profil-sortie button{display:inline-flex; align-items:center; min-height:44px; padding:0; border:0; background:none; font:inherit; color:var(--cyan);', '.pulse-profil-sortie button{display:inline-flex; align-items:center; min-height:44px; padding:0; border:0; background:none; font:inherit; color:#C0392B;');
  await mut('P3 détails techniques trop pâles (--text-dim)', '.pulse-panneau .pulse-profil-tech{padding:0 0 8px; font-size:11px; color:var(--text-mid);}', '.pulse-panneau .pulse-profil-tech{padding:0 0 8px; font-size:11px; color:var(--text-dim);}');
  await mut('P3 détails techniques en gros', '.pulse-panneau .pulse-profil-tech{padding:0 0 8px; font-size:11px; color:var(--text-mid);}', '.pulse-panneau .pulse-profil-tech{padding:0 0 8px; font-size:14px; color:var(--text-mid);}');
  await mut('P4 panneau plus large que l\'écran (largeur non bornée)', 'const largeur = Math.min(LARGEUR, vw - 2 * MARGE);', 'const largeur = LARGEUR;');
  await mut('P4 panneau qui déborde à gauche (pas de marge)', 'Math.max(MARGE, Math.min(r.right - largeur, vw - largeur - MARGE))', 'r.right - largeur');
  await mut('P4 hauteur non bornée à la fenêtre', 'hauteurMax: Math.max(120, vh - haut - MARGE)', 'hauteurMax: 2000');
  await mut('P1 panneau posé sur le bouton Profil au lieu de dessous', 'const haut = r.bottom + ECART;', 'const haut = 0;');
  await mut('P5 plus de fermeture à Échap', "e.key === 'Escape' && d.open", "e.key === 'Escape' && false");
  await mut('P5 Échap ferme sans rendre le focus', 'fermer(true); });', 'fermer(false); });');
  await mut('P5 plus de fermeture au clic dehors', 'if (!d.open || d.contains(e.target)) return;', 'return;');
  await mut('P5 le clic dedans ferme aussi', 'if (!d.open || d.contains(e.target)) return;', 'if (!d.open) return;');
  await mut('P5 le clic dehors ne rend pas le focus', 'fermer(!actif);', 'fermer(false);');
  await mut('P5 le clic dehors vole le focus d\'un autre bouton', 'fermer(!actif);', 'fermer(true);');
  await mut('P5 clic dehors non écouté en capture', "      fermer(!actif);\n    }, true);", "      fermer(!actif);\n    }, false);");
  await mut('P6 un lien du profil change de destination', 'id="pulseProgression" href="NEXUS-Progression-v1.html"', 'id="pulseProgression" href="NEXUS-Autre-v1.html"');
  await mut('P8 un lien du panneau est souligné au repos', '.pulse-panneau .pulse-profil-liens a{text-decoration:none;}', '.pulse-panneau .pulse-profil-liens a{text-decoration:underline;}');
  await mut('P8 la règle de soulignement est retirée', '.pulse-panneau .pulse-profil-liens a{text-decoration:none;}\n', '');
  await mut('P8 le soulignement est supprimé hors du panneau', '.pulse-panneau .pulse-profil-liens a{text-decoration:none;}', '.pulse-profil-liens a{text-decoration:none;}');
  await mut('P8 règle globale sur a ajoutée', '.pulse-panneau .pulse-profil-liens a{text-decoration:none;}', '.pulse-panneau .pulse-profil-liens a{text-decoration:none;}\n  a{text-decoration:none;}');
  await mut('P8 le survol ne souligne plus les liens', '.pulse-panneau .pulse-profil-liens a:hover{text-decoration:underline;}', '.pulse-panneau .pulse-profil-liens a:hover{text-decoration:none;}');
  await mut('P7 emoji dans le panneau', '>Se déconnecter</button></p>', '>Se déconnecter ⚠</button></p>');
  console.log((echecs.length ? 'ÉCHEC ' : 'OK ') + nbEp + ' épreuves, ' + nMut + ' mutants');
  if (echecs.length) { echecs.forEach(e => console.log(' - ' + e)); process.exit(1); }
})();
