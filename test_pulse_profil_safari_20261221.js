// PULSE-PROFIL-SAFARI (21/12/2026) : le panneau Profil sort du bandeau (`.nx-entete{overflow:hidden; isolation:isolate; border-radius:16px}`, nexus-entete.css,
// partagé, NON modifié) et devient enfant direct de <body> au montage. Hypothèse de Guardian : sous WebKit (Safari iOS), un descendant `fixed` d'un ancêtre
// `overflow:hidden` arrondi et composité peut être coupé. Ce test ne reproduit PAS WebKit (indisponible ici) : il garde la structure et les comportements.
// Aucun navigateur : le script du panneau et la feuille de style de la page sont lus et exécutés dans un vm avec de faux éléments.
// Chaque règle a ses mutants : une copie modifiée de la source qui doit faire échouer l'épreuve.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { app: lire('NEXUS-App-v1.html'), desk: lire('nexus-desktop.js'), rech: lire('nexus-recherche-fenetre.js'), station: lire('nexus-station.js'), auth: lire('nexus-auth.js') };
const bloc = (h, de, a) => { const i = h.indexOf(de), j = h.indexOf(a, i); assert.ok(i > 0 && j > i, 'bloc ' + de); return h.slice(i, j); };
const faux = (extra) => { const attrs = {}, ecout = {}; return Object.assign({ attrs, ecout, hidden: false, style: {}, getAttribute: (k) => attrs[k], setAttribute: (k, v) => { attrs[k] = String(v); }, addEventListener: (t, f) => { ecout[t] = f; }, getBoundingClientRect: () => ({}) }, extra || {}); };

// Exécute le script « PANNEAU PROFIL » avec de faux éléments ; le panneau naît dans le <details> (parentNode = details) comme dans le balisage.
function monter(app, ouvert) {
  const code = bloc(app, '  // ---- PANNEAU PROFIL', '  // ---- FIN DU PANNEAU PROFIL ----');
  const ecout = { doc: {}, win: {} }; const focus = [];
  const sommaire = faux({ getBoundingClientRect: () => ({ right: 367, bottom: 56 }), focus: () => focus.push('summary') });
  const details = faux({ open: !!ouvert });
  const f1 = faux({ id: 'f1', focus: () => focus.push('f1') }), f2 = faux({ id: 'f2', focus: () => focus.push('f2') }), f3 = faux({ id: 'f3', focus: () => focus.push('f3') });
  const interne = { id: 'interne' };
  const panneau = faux({ parentNode: details, hidden: false, contains: (e) => e === interne || e === f1 || e === f2 || e === f3, querySelectorAll: () => [f1, f2, f3] });
  details.querySelector = (q) => (q === 'summary' ? sommaire : q === '.pulse-panneau' ? panneau : null);
  details.contains = (e) => e === sommaire || e === details;
  const body = { appendChild: (n) => { n.parentNode = body; } };
  const el = { pulseTech: details, pulsePanneau: panneau, pulseFermer: faux(), pulseTechBascule: faux(), pulseTechCorps: faux({ hidden: true }) };
  el.pulseTechBascule.attrs['aria-expanded'] = 'false';
  const doc = { body, getElementById: (id) => el[id] || null, addEventListener: (t, f) => { ecout.doc[t] = f; } };
  vm.runInNewContext(code, { document: doc, window: { innerWidth: 375, innerHeight: 812, addEventListener: (t, f) => { ecout.win[t] = f; } } }, { filename: 'panneau.js' });
  return { details, panneau, body, sommaire, ecout, focus, interne, f1, f2, f3, fermer: el.pulseFermer };
}
// Ancêtres du panneau après le montage : <body> puis <html>. On lit les règles de la page dont le sélecteur est html ou body (seuls, ou avec classes/pseudo-classes).
function reglesAncetres(app) {
  const css = [...app.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sels = m[1].split(',').map((x) => x.trim());
    if (sels.some((x) => /^(html|body)([.#:][^\s>+~]*)*$/.test(x))) out.push({ sel: m[1].trim(), decl: m[2] });
  }
  return out;
}
const INTERDITS = /(^|;)\s*(overflow(-x|-y)?\s*:\s*(hidden|auto|scroll|clip)|transform\s*:\s*(?!none)|filter\s*:\s*(?!none)|backdrop-filter\s*:|isolation\s*:\s*isolate|contain\s*:\s*(?!none)|will-change\s*:|perspective\s*:)/i;
const ids = ['pulseTech', 'pulseSession', 'pulsePanneau', 'pulseFermer', 'pulseAffichage', 'pulseParametres', 'pulseChangerPoste', 'pulseProgression', 'pulseVueBureau', 'pulseTechBascule', 'pulseTechCorps', 'pulseTechListe', 'pulseTechRefs', 'pulseDeconnexion', 'pulseAvatar', 'pulseIdentite', 'pulseStatut', 'pulseStatutTexte', 'pulseSessionTexte', 'pulsePastille', 'pulsePastilleMenu'];
// z-index lus dans le code (aucune valeur inventée) : { nom : valeur }
function couches(S) {
  const z = (src, motif) => { const m = new RegExp(motif + '[^\\n]*?z-index: *(\\d+)').exec(src); assert.ok(m, 'z-index introuvable : ' + motif); return Number(m[1]); };
  return {
    barreMobile: z(S.desk, 'nexus-barre-mobile\\{position:fixed'), basculeVue: z(S.desk, 'body\\.nexus-barre-mobile \\.nexus-vue-bureau-flottant\\{'),
    feuilleMenu: z(S.desk, "fond\\.style\\.cssText = 'position:fixed;inset:0;"), fenetreRecherche: z(S.rech, '\\.nx-rech-fond\\{'),
    toastMenu: z(S.desk, '#nexus-sb-toast\\{'), calqueSite: z(S.station, "calque\\.style\\.cssText = 'position:fixed; inset:0;"), messageGarde: z(S.auth, "bandeau\\.style\\.cssText = 'position:fixed;top:12px;"),
  };
}

function epreuves(S) {
  const E = []; const ep = (n, f) => E.push([n, f]); const h = S.app;
  const regle = (sel) => { const m = h.match(new RegExp('(?:^|\\n)\\s*' + sel.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : null; };
  ep('A1 au montage le panneau devient enfant direct de <body>, masqué tant que le menu est fermé, affiché à l\'ouverture', () => {
    const m = monter(S.app, false); assert.strictEqual(m.panneau.parentNode, m.body, 'enfant direct de body'); assert.strictEqual(m.panneau.hidden, true, 'masqué menu fermé');
    m.details.open = true; m.details.ecout.toggle(); assert.strictEqual(m.panneau.hidden, false, 'visible menu ouvert'); assert.strictEqual(m.panneau.parentNode, m.body);
    assert.ok(parseFloat(m.panneau.style.top) >= 56 && m.panneau.style.left !== undefined, 'placé sous le bouton');
    m.details.open = false; m.details.ecout.toggle(); assert.strictEqual(m.panneau.hidden, true); });
  ep('A2 à l\'ouverture, aucun ancêtre du panneau (body, html) avec overflow ≠ visible, transform, filter, isolation, contain ; le bandeau n\'en est plus un', () => {
    const m = monter(S.app, true); assert.strictEqual(m.panneau.parentNode, m.body);
    const regles = reglesAncetres(S.app); assert.ok(regles.length >= 1, 'règles body/html lues : ' + regles.length);
    regles.forEach((r) => assert.ok(!INTERDITS.test(r.decl), 'ancêtre fautif : ' + r.sel + ' { ' + r.decl.trim() + ' }'));
    assert.ok(/\.nx-entete\{[^}]*overflow:hidden/.test(lire('nexus-entete.css')), 'le bandeau garde son overflow:hidden (feuille partagée non touchée)');
    assert.ok(!/id="pulsePanneau"/.test(bloc(h, '<body', '<details class="pulse-tech"')), 'le panneau n\'est pas ailleurs avant le bandeau'); });
  ep('A3 ids et ARIA inchangés : mêmes ids une seule fois, aria-label du menu, bascule technique aria-expanded/aria-controls, bouton de session', () => {
    ids.forEach((id) => assert.strictEqual((h.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id));
    assert.ok(/<div class="pulse-panneau" id="pulsePanneau" aria-label="Menu du profil">/.test(h)); assert.ok(/<summary class="pulse-session" id="pulseSession" aria-label="Session : en attente\. Ouvrir le menu du profil">/.test(h));
    assert.ok(/id="pulseTechBascule" aria-expanded="false" aria-controls="pulseTechCorps"/.test(h)); assert.ok(/id="pulseTechCorps" hidden>/.test(h));
    assert.ok(/aria-label="Fermer le menu du profil"/.test(h)); assert.ok(/<details class="pulse-tech" id="pulseTech">/.test(h)); });
  ep('A4 Échap ferme et rend le focus au bouton « Connecté » (#pulseSession) ; le panneau est masqué aussitôt', () => {
    const m = monter(S.app, true); m.ecout.doc.keydown({ key: 'Escape' }); assert.strictEqual(m.details.open, false); assert.strictEqual(m.panneau.hidden, true); assert.deepStrictEqual(m.focus, ['summary']);
    m.ecout.doc.keydown({ key: 'Escape' }); assert.deepStrictEqual(m.focus, ['summary'], 'fermé : rien'); });
  ep('A5 clic dehors ferme (focus rendu sauf sur une autre cible), un clic DANS le panneau ne le ferme pas (il n\'est plus dans le <details>)', () => {
    let m = monter(S.app, true); m.ecout.doc.pointerdown({ target: m.interne }); assert.strictEqual(m.details.open, true, 'dans le panneau : reste ouvert');
    m.ecout.doc.pointerdown({ target: m.f2 }); assert.strictEqual(m.details.open, true, 'sur un bouton du panneau : reste ouvert');
    m.ecout.doc.pointerdown({ target: m.sommaire }); assert.strictEqual(m.details.open, true, 'sur le bouton de session : géré par le <details>');
    m.ecout.doc.pointerdown({ target: { closest: () => null } }); assert.strictEqual(m.details.open, false); assert.strictEqual(m.panneau.hidden, true); assert.deepStrictEqual(m.focus, ['summary']);
    m = monter(S.app, true); m.ecout.doc.pointerdown({ target: { closest: () => ({}) } }); assert.strictEqual(m.details.open, false); assert.deepStrictEqual(m.focus, [], 'autre contrôle visé : son focus est gardé'); });
  ep('A6 croix de fermeture : ferme, masque, rend le focus', () => {
    const m = monter(S.app, true); m.fermer.ecout.click(); assert.strictEqual(m.details.open, false); assert.strictEqual(m.panneau.hidden, true); assert.deepStrictEqual(m.focus, ['summary']); });
  ep('A7 clavier : l\'ordre de tabulation d\'avant est gardé (le panneau n\'est plus voisin du bouton dans le DOM)', () => {
    let m = monter(S.app, true); let arrete = 0; m.sommaire.ecout.keydown({ key: 'Tab', shiftKey: false, preventDefault: () => arrete++ }); assert.strictEqual(arrete, 1); assert.deepStrictEqual(m.focus, ['f1'], 'Tab depuis le bouton : premier contrôle du panneau');
    m = monter(S.app, true); arrete = 0; m.panneau.ecout.keydown({ key: 'Tab', shiftKey: true, target: m.f1, preventDefault: () => arrete++ }); assert.deepStrictEqual(m.focus, ['summary'], 'Maj+Tab sur le premier : retour au bouton');
    m = monter(S.app, true); m.panneau.ecout.keydown({ key: 'Tab', shiftKey: false, target: m.f3, preventDefault() {} }); assert.strictEqual(m.details.open, false); assert.deepStrictEqual(m.focus, ['summary'], 'Tab sur le dernier : le menu se ferme, focus au bouton');
    m = monter(S.app, true); arrete = 0; m.panneau.ecout.keydown({ key: 'Tab', shiftKey: false, target: m.f2, preventDefault: () => arrete++ }); assert.strictEqual(arrete, 0, 'au milieu : Tab normal'); });
  ep('C1 aucune règle du panneau ne dépend plus du bandeau : aucun sélecteur visant le panneau ou son contenu ne passe par #pulseBandeau, .nx-entete, .pulse-tech ou .pulse-actions', () => {
    const css = bloc(h, '<style', '</style>').replace(/\/\*[\s\S]*?\*\//g, ''); let nb = 0;
    for (const m of css.matchAll(/([^{}@]+)\{[^{}]*\}/g)) { m[1].split(',').map((x) => x.trim()).forEach((sel) => {
      if (/#pulsePanneau|\.pulse-panneau|\.pp-|#pulseAffichage|\.pulse-profil-(liens|sortie)/.test(sel)) { nb++; assert.ok(!/#pulseBandeau|\.nx-entete|\.pulse-tech|\.pulse-actions/.test(sel), 'sélecteur encore sous le bandeau : ' + sel); } }); }
    assert.ok(nb >= 30, 'sélecteurs du panneau lus : ' + nb);
    const r = regle('#pulsePanneau'); assert.ok(r && /position:fixed/.test(r) && /color:var\(--text\)/.test(r) && /font-size:12px/.test(r), 'taille et couleur héritées de .pulse-tech posées sur le panneau');
    assert.ok(/#pulsePanneau\[hidden\]\{display:none;\}/.test(h) && !/display:/.test(r), 'masquage par [hidden], jamais écrasé par un display du panneau'); });
  ep('C2 le script ne cherche plus le panneau par descendance du bandeau seule : id d\'abord, appartenance au panneau prise en compte pour le clic dehors', () => {
    const code = bloc(h, '  // ---- PANNEAU PROFIL', '  // ---- FIN DU PANNEAU PROFIL ----');
    assert.ok(/document\.getElementById\('pulsePanneau'\)/.test(code)); assert.ok(/document\.body\.appendChild\(p\)/.test(code)); assert.ok(/p\.contains\(e\.target\)/.test(code)); assert.ok(/d\.addEventListener\('toggle', \(\) => \{ p\.hidden = !d\.open; placer\(\); \}\)/.test(code)); });
  ep('Z1 z-index du panneau : au-dessus de tout le contenu de Pulse (bandeau, barre du bas, bascule de vue), sous toutes les fenêtres modales (valeurs lues dans le code)', () => {
    const c = couches(S); const r = regle('#pulsePanneau'); const z = Number((/z-index:(\d+)/.exec(r) || [])[1]); assert.ok(z, 'z-index du panneau');
    assert.ok(z > 40, 'au-dessus du bandeau (40)'); assert.ok(z > c.barreMobile && z > c.basculeVue, 'au-dessus de la barre du bas (' + c.barreMobile + ') et de la bascule de vue (' + c.basculeVue + ') : ' + z);
    ['feuilleMenu', 'fenetreRecherche', 'toastMenu', 'calqueSite', 'messageGarde'].forEach((k) => assert.ok(z < c[k], 'sous ' + k + ' (' + c[k] + ') : ' + z));
    assert.deepStrictEqual([c.barreMobile, c.basculeVue, c.feuilleMenu, c.fenetreRecherche, c.toastMenu, c.calqueSite, c.messageGarde], [8000, 8100, 9000, 9000, 9100, 99999, 99999]); });
  return E;
}
function jouer(S) { const r = []; for (const [n, f] of epreuves(S)) { try { f(); } catch (e) { r.push(n.split(' ')[0] + ' :: ' + String(e.message).split('\n')[0].slice(0, 120)); } } return r; }

const echecs = []; const rouges = jouer(SRC); const nb = epreuves(SRC).length; let nMut = 0;
rouges.forEach((r) => { echecs.push('épreuve rouge : ' + r); console.log('ÉCHEC ' + r); });
function mut(nom, cle, de, vers) {
  const S = Object.assign({}, SRC); if (S[cle].indexOf(de) < 0) { echecs.push('ancre absente : ' + nom); console.log('ÉCHEC ancre absente : ' + nom); return; }
  S[cle] = S[cle].replace(de, vers); nMut++; let r; try { r = jouer(S); } catch (e) { r = ['(exception)']; }
  if (!r.length) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom + ' [' + r[0].slice(0, 44) + ']');
}
mut('panneau laissé dans le bandeau', 'app', 'if (document.body && p.parentNode !== document.body) document.body.appendChild(p);', '');
mut('panneau déplacé ailleurs que sous body', 'app', 'document.body.appendChild(p);', 'd.parentNode.appendChild(p);');
mut('ancêtre en overflow:hidden', 'app', '  #pulseBandeau{z-index:40;}\n', '  #pulseBandeau{z-index:40;}\n  body{overflow:hidden;}\n');
mut('ancêtre avec transform', 'app', '  #pulseBandeau{z-index:40;}\n', '  #pulseBandeau{z-index:40;}\n  body.pulse-gestion{transform:translateZ(0);}\n');
mut('ancêtre avec filter', 'app', '  #pulseBandeau{z-index:40;}\n', '  #pulseBandeau{z-index:40;}\n  html{filter:none;}\n  body{filter:blur(0px);}\n');
mut('ancêtre avec isolation', 'app', '  #pulseBandeau{z-index:40;}\n', '  #pulseBandeau{z-index:40;}\n  body{isolation:isolate;}\n');
mut('focus non rendu (Échap)', 'app', "document.addEventListener('keydown', e => { if (e.key === 'Escape' && d.open) fermer(true); });", "document.addEventListener('keydown', e => { if (e.key === 'Escape' && d.open) fermer(false); });");
mut('focus non rendu (croix)', 'app', "fermerBtn.addEventListener('click', () => fermer(true));", "fermerBtn.addEventListener('click', () => fermer(false));");
mut('Échap supprimé', 'app', "if (e.key === 'Escape' && d.open) fermer(true);", '');
mut('panneau jamais masqué à la fermeture', 'app', 'd.open = false; p.hidden = true;', 'd.open = false;');
mut('panneau masqué au montage retiré', 'app', 'p.hidden = !d.open; if (document.body', 'if (document.body');
mut('panneau jamais affiché à l\'ouverture', 'app', "d.addEventListener('toggle', () => { p.hidden = !d.open; placer(); });", "d.addEventListener('toggle', () => { placer(); });");
mut('un clic dans le panneau le ferme', 'app', ' || p.contains(e.target)) return;', ') return;');
mut('plus de fermeture au clic dehors', 'app', 'if (!d.open || d.contains(e.target) || p.contains(e.target)) return;', 'return;');
mut('règle du panneau de nouveau sous le bandeau', 'app', '#pulsePanneau{position:fixed;', '#pulseBandeau #pulsePanneau{position:fixed;');
mut('règle interne de nouveau sous le bandeau', 'app', '.pulse-panneau .pp-entree:hover, .pulse-panneau .pp-entree:active{', '#pulseBandeau .pulse-panneau .pp-entree:hover, #pulseBandeau .pulse-panneau .pp-entree:active{');
mut('taille de texte héritée perdue', 'app', 'box-sizing:border-box; font-size:12px;', 'box-sizing:border-box; font-size:inherit;');
mut('panneau avec display écrasant hidden', 'app', '#pulsePanneau{position:fixed; z-index:8200; box-sizing:border-box;', '#pulsePanneau{position:fixed; display:block; z-index:8200; box-sizing:border-box;');
mut('règle [hidden] retirée', 'app', '  #pulsePanneau[hidden]{display:none;}\n', '');
mut('z-index sous la barre du bas', 'app', 'z-index:8200;', 'z-index:5;');
mut('z-index sous la bascule de vue', 'app', 'z-index:8200;', 'z-index:8050;');
mut('z-index au-dessus des fenêtres modales', 'app', 'z-index:8200;', 'z-index:9500;');
mut('z-index au-dessus d\'un calque d\'alerte', 'app', 'z-index:8200;', 'z-index:100000;');
mut('id du panneau renommé', 'app', 'id="pulsePanneau" aria-label="Menu du profil"', 'id="pulsePanneauProfil" aria-label="Menu du profil"');
mut('aria-label du panneau perdu', 'app', 'id="pulsePanneau" aria-label="Menu du profil"', 'id="pulsePanneau"');
mut('aria-controls de la bascule perdu', 'app', 'id="pulseTechBascule" aria-expanded="false" aria-controls="pulseTechCorps"', 'id="pulseTechBascule" aria-expanded="false"');
mut('id du bouton de session renommé', 'app', '<summary class="pulse-session" id="pulseSession"', '<summary class="pulse-session" id="pulseSessionBouton"');
mut('Tab depuis le bouton non repris', 'app', "if (e.key === 'Tab' && !e.shiftKey && d.open) {", "if (false) {");
mut('Tab sur le dernier contrôle ne ferme pas', 'app', 'else if (!e.shiftKey && e.target === f[f.length - 1]) { e.preventDefault(); fermer(true); }', '');
mut('Maj+Tab sur le premier contrôle non repris', 'app', 'if (e.shiftKey && e.target === f[0]) { e.preventDefault(); s.focus(); }', 'if (false) {}');
console.log((echecs.length ? 'ÉCHEC ' : 'OK ') + nb + ' épreuves, ' + nMut + ' mutants');
if (echecs.length) { echecs.forEach((e) => console.log(' - ' + e)); process.exit(1); }
