// PULSE-PROFIL-PREMIUM (21/12/2026), reprise de PULSE-PROFIL-DECONNEXION (#688) : bouton de session et menu Profil de Pulse.
// Aucun navigateur : on lit le CSS et le balisage écrits, on exécute la géométrie, les écouteurs, l'état de session et le panneau
// technique dans un vm avec de faux éléments. Les contrastes sont calculés sur les jetons réels (page pour Sombre, nexus-theme.js pour Jour).
// Chaque règle a son épreuve ET ses mutants : une copie modifiée de la source qui doit faire échouer l'épreuve.
const assert = require('assert'); const fs = require('fs'); const vm = require('vm');
const T = require('./nexus-theme.js');
const SRC = { app: fs.readFileSync('NEXUS-App-v1.html', 'utf8'), entete: fs.readFileSync('nexus-entete.css', 'utf8'), icones: fs.readFileSync('nexus-icones.js', 'utf8') };
const echecs = []; let nMut = 0;
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const rapport = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hexDe = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const melange = (frontHex, alpha, fondHex) => { const f = [1, 3, 5].map(i => parseInt(frontHex.substr(i, 2), 16)), b = [1, 3, 5].map(i => parseInt(fondHex.substr(i, 2), 16)); return hexDe(f.map((v, i) => v * alpha + b[i] * (1 - alpha))); };
const bloc = (html, de, a) => { const i = html.indexOf(de), j = html.indexOf(a, i); assert.ok(i > 0 && j > i, 'bloc ' + de); return html.slice(i, j); };

// jetons réels : Sombre = :root de la page ; Jour = nexus-theme.js (JOUR + JOUR_COMPLEMENT)
function jetons(app) {
  const racine = {}; const m = /:root\{([^}]*)\}/.exec(app); m[1].split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) racine[d.slice(0, i).trim()] = d.slice(i + 1).trim().replace(/\s*\/\*.*$/, ''); });
  return { Sombre: racine, Jour: Object.assign({}, racine, T.JOUR, T.JOUR_COMPLEMENT) };
}
const rgbVersHex = s => hexDe(s.split(',').map(Number));

// faux DOM minimal
function faux(extra) { const attrs = {}; const ecout = {}; return Object.assign({ attrs, ecout, hidden: false, style: {}, getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = String(v); }, addEventListener: (t, f) => { ecout[t] = f; }, getBoundingClientRect: () => ({}) }, extra || {}); }

// ---- Panneau : placement, fermeture, bascule technique ----
function monter(app, vw, vh, rSommaire) {
  const code = bloc(app, '  // ---- PANNEAU PROFIL', '  // ---- FIN DU PANNEAU PROFIL ----');
  const ecout = { doc: {}, win: {} }; const focus = [];
  const style = {}; const sommaire = faux({ getBoundingClientRect: () => rSommaire, focus: () => focus.push('summary') });
  const interneP = { id: 'interneP' }; const panneau = faux({ style, hidden: true, parentNode: null, contains: e => e === interneP, querySelectorAll: () => [] });
  const body = { appendChild: n => { n.parentNode = body; } };
  const interne = { id: 'interne' };
  const fermer = faux(); const bascule = faux(); const corps = faux({ hidden: true }); bascule.attrs['aria-expanded'] = 'false';
  const d = faux({ open: true, querySelector: q => q === 'summary' ? sommaire : q === '.pulse-panneau' ? panneau : null, contains: e => e === interne || e === sommaire });
  const win = { innerWidth: vw, innerHeight: vh, addEventListener: (t, f) => { ecout.win[t] = f; } };
  const el = { pulsePanneau: panneau, pulseTech: d, pulseFermer: fermer, pulseTechBascule: bascule, pulseTechCorps: corps };
  const doc = { body, getElementById: id => el[id] || null, addEventListener: (t, f) => { ecout.doc[t] = f; } };
  vm.runInNewContext(code, { document: doc, window: win }, { filename: 'panneau.js' });
  return { d, style, ecout, focus, interne, win, fermer, bascule, corps, sommaire, panneau, body, interneP };
}
// ---- Session ----
function sessionVm(app, nexusClient) {
  const code = bloc(app, '  // ---- SESSION DU PROFIL', '  // ---- FIN DE LA SESSION DU PROFIL ----');
  const el = {}; ['pulsePastille', 'pulseSessionTexte', 'pulseSession'].forEach(id => { el[id] = faux({ className: 'pulse-pastille pulse-pastille--attente', textContent: 'Session' }); });
  const ctx = { document: { getElementById: id => el[id] || null }, console };
  if (nexusClient) ctx.nexusClient = nexusClient;
  vm.runInNewContext(code, ctx); return { el, ctx };
}
const attendre = () => new Promise(r => setImmediate(r));
// ---- Informations techniques ----
function techniques(app, nb, dates, recalcul) {
  const m = /function majBandeauTechnique\(\) \{[\s\S]*?\n  \}\n/.exec(app); assert.ok(m, 'majBandeauTechnique');
  let liste = '', refs = '';
  const doc = { getElementById: id => id === 'pulseTechListe' ? { set innerHTML(v) { liste = v; } } : id === 'pulseTechRefs' ? { set innerHTML(v) { refs = v; } } : null };
  const PULSE_TECH = { recalcul: recalcul === undefined ? null : recalcul, dates: dates || [] };
  new Function('window', 'PULSE_TECH', 'document', 'NexusDateDonnees', m[0] + '; majBandeauTechnique();')({ NEXUS_BUILD: nb }, PULSE_TECH, doc, { formater: d => d.split('-').reverse().join('/') });
  return { liste, refs };
}

function epreuves(S) {
  const E = []; const ep = (n, f) => E.push([n, f]); const h = S.app;
  const regle = (sel) => { const m = h.match(new RegExp('(?:^|\\n)\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); return m ? m[1] : null; };
  const panneauHtml = () => bloc(h, '<summary class="pulse-session"', '</details>');
  const cssNouveau = () => bloc(h, '/* PULSE-PROFIL-PREMIUM', "  body.pulse-gestion .nexus-build-estampille{display:none");

  // ---------- cause et panneau non coupé (conservés de #688) ----------
  ep('P1 le bandeau coupe ce qui dépasse (nexus-entete.css) : le panneau est donc fixe au viewport, au-dessus du contenu suivant', () => {
    assert.ok(/\.nx-entete\{[^}]*overflow:hidden/.test(S.entete), 'cause : overflow:hidden de .nx-entete');
    const r = regle('#pulsePanneau'); assert.ok(r && /position:fixed/.test(r));
    assert.ok(!/#pulseBandeau \.pulse-tech\[open\]\{[^}]*position:absolute/.test(h));
    const bandeau = [...h.matchAll(/(?:^|\n)\s*#pulseBandeau\{([^}]*)\}/g)].map(m => m[1]).join(';');
    assert.ok(Number((/z-index:(\d+)/.exec(bandeau) || [0, 0])[1]) >= 10, 'z-index du bandeau'); assert.ok(!/transform|filter|contain/.test(bandeau)); });

  // ---------- géométrie à 320, 375, 430, 1280 ----------
  ep('P2 géométrie : à 320, 375, 430 et 1280 le panneau est dans la fenêtre, sous le bouton, aligné à droite, sans déborder', () => {
    [[320, 568, { right: 312, bottom: 56 }], [375, 812, { right: 367, bottom: 56 }], [430, 932, { right: 422, bottom: 56 }], [1280, 800, { right: 1272, bottom: 56 }], [375, 812, { right: 380, bottom: 300 }]].forEach(([vw, vh, r]) => {
      const m = monter(S.app, vw, vh, r); m.d.ecout.toggle();
      const L = parseFloat(m.style.left), W = parseFloat(m.style.width), Tp = parseFloat(m.style.top), H = parseFloat(m.style.maxHeight);
      assert.ok(L >= 12 - 1e-9 && L + W <= vw - 12 + 1e-9, `horizontal ${vw}`); assert.ok(W <= 320 && W >= 200); assert.ok(Tp >= r.bottom, 'sous le bouton');
      assert.ok(Tp + H <= vh - 12 + 1e-9 || H === 120, `vertical ${vh}: ${Tp}+${H}`); assert.ok(Tp < vh - 44, 'le bas du panneau existe dans la fenêtre'); }); });
  ep('P2 ancré sous le bouton, bord droit sur celui du bouton (borné à 12 px du bord)', () => {
    const m = monter(S.app, 1280, 800, { right: 1272, bottom: 56 }); m.d.ecout.toggle(); assert.strictEqual(parseFloat(m.style.left) + parseFloat(m.style.width), 1268); assert.strictEqual(parseFloat(m.style.top), 62); });
  ep('P2 la déconnexion reste dans la fenêtre même si le panneau défile : épinglée en bas, panneau borné à la hauteur de la fenêtre', () => {
    const r = regle('.pulse-panneau .pulse-profil-sortie'); assert.ok(r && /position:sticky/.test(r) && /bottom:0/.test(r) && /border-top:1px solid var\(--hairline\)/.test(r) && /background:var\(--panel\)/.test(r));
    const p = regle('#pulsePanneau'); assert.ok(/overflow-y:auto/.test(p) && /max-height:calc\(100vh - 24px\)/.test(p) && /width:min\(320px, calc\(100vw - 24px\)\)/.test(p)); });

  // ---------- fermeture ----------
  ep('P3 Échap ferme et rend le focus au bouton ; fermé, Échap ne fait rien', () => {
    const m = monter(S.app, 375, 812, { right: 367, bottom: 56 }); m.ecout.doc.keydown({ key: 'Enter' }); assert.strictEqual(m.d.open, true);
    m.ecout.doc.keydown({ key: 'Escape' }); assert.strictEqual(m.d.open, false); assert.deepStrictEqual(m.focus, ['summary']); m.ecout.doc.keydown({ key: 'Escape' }); assert.deepStrictEqual(m.focus, ['summary']); });
  ep('P3 un appui dehors ferme et rend le focus ; dedans non ; sur un autre bouton le focus de ce bouton est gardé', () => {
    const m = monter(S.app, 375, 812, { right: 367, bottom: 56 }); m.ecout.doc.pointerdown({ target: m.interne }); assert.strictEqual(m.d.open, true);
    m.ecout.doc.pointerdown({ target: { closest: () => null } }); assert.strictEqual(m.d.open, false); assert.deepStrictEqual(m.focus, ['summary']);
    const n = monter(S.app, 375, 812, { right: 367, bottom: 56 }); n.ecout.doc.pointerdown({ target: { closest: () => ({}) } }); assert.strictEqual(n.d.open, false); assert.deepStrictEqual(n.focus, []); });
  ep('P3 le bouton de fermeture (croix) ferme le menu et rend le focus', () => {
    const m = monter(S.app, 375, 812, { right: 367, bottom: 56 }); assert.ok(m.fermer.ecout.click, 'écouteur de la croix'); m.fermer.ecout.click(); assert.strictEqual(m.d.open, false); assert.deepStrictEqual(m.focus, ['summary']); });
  ep('P3 clic dehors en capture ; le placement suit redimensionnement et défilement', () => {
    assert.ok(/document\.addEventListener\('pointerdown', e => \{[\s\S]*?\}, true\);/.test(h)); assert.ok(/window\.addEventListener\('resize', placer\)/.test(h) && /window\.addEventListener\('scroll', placer/.test(h)); });

  // ---------- bouton de session ----------
  ep('S1 le bouton est « Connecté » avec une pastille ronde verte, ouvre le menu et n\'appelle jamais nexusLogout : seul #pulseDeconnexion le fait', () => {
    assert.ok(/<summary class="pulse-session" id="pulseSession"/.test(h)); const s = bloc(h, '<summary class="pulse-session"', '</summary>'); assert.ok(!/nexusLogout|onclick|href=/.test(s));
    const ligne = h.split('\n').find(l => l.includes("e.target.closest('#pulseDeconnexion'); if (t)")); assert.ok(ligne);
    let appels = 0; const g = { nexusLogout: () => { appels++; }, nexusBasculerVueBureau() {}, window: { location: {} }, document: { addEventListener: (t, f) => { g.h = f; } } };
    vm.runInNewContext(ligne, g); g.h({ target: { closest: sel => sel === '#pulseSession' ? {} : null }, preventDefault() {} }); assert.strictEqual(appels, 0, 'le bouton de session ne déconnecte pas');
    g.h({ target: { closest: sel => sel === '#pulseDeconnexion' ? {} : null }, preventDefault() {} }); assert.strictEqual(appels, 1);
    assert.ok(/\.pulse-pastille\{[^}]*border-radius:50%[^}]*background:var\(--green\)/.test(h)); });
  ep('S2 l\'état vient de la session d\'authentification réelle (auth.getSession puis onAuthStateChange), pas d\'une variable visuelle', async () => {
    const hs = [];
    const vivant = { auth: { getSession: async () => ({ data: { session: { user: { id: 'u' } } } }), onAuthStateChange: f => { hs.push(f); } } };
    let v = sessionVm(S.app, vivant); await attendre();
    assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Connecté'); assert.strictEqual(v.el.pulsePastille.className, 'pulse-pastille');
    hs[0]('SIGNED_OUT', null); assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Déconnecté'); assert.ok(/pulse-pastille--hors/.test(v.el.pulsePastille.className)); assert.ok(/déconnecté/.test(v.el.pulseSession.attrs['aria-label']));
    hs[0]('SIGNED_IN', { user: {} }); assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Connecté');
    // Jamais « Déconnecté » avant la déconnexion effective : un événement sans session qui n'est pas SIGNED_OUT ne change rien.
    for (const evt of ['TOKEN_REFRESHED', 'INITIAL_SESSION', 'USER_UPDATED']) { hs[0](evt, null); assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Connecté', evt + ' sans session ne dit pas Déconnecté'); assert.strictEqual(v.el.pulsePastille.className, 'pulse-pastille'); }
    // « Connecté » n'est écrit qu'une fois dans le profil : le panneau ne porte plus de second statut.
    const hh = S.app; assert.ok((hh.match(/id="pulseSessionTexte"/g) || []).length === 1 && !/id="pulseStatutTexte"|id="pulsePastilleMenu"/.test(hh));
    const hm = []; const mort = { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: f => { hm.push(f); } } }; v = sessionVm(S.app, mort); await attendre();
    assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Déconnecté');
    hm[0]('INITIAL_SESSION', null); assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Déconnecté', 'un événement sans session ne fabrique pas « Connecté »');
    const casse = { auth: { getSession: async () => { throw new Error('x'); }, onAuthStateChange() {} } }; v = sessionVm(S.app, casse); await attendre(); assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Session', 'lecture impossible : rien de fabriqué');
    v = sessionVm(S.app, null); await attendre(); assert.strictEqual(v.el.pulseSessionTexte.textContent, 'Session'); });
  ep('S2 le balisage de départ n\'affirme aucun état (« Session », pastille d\'attente) ; montrerSession n\'est appelée qu\'avec une valeur de sessionActive', () => {
    const s = bloc(h, '<summary class="pulse-session"', '</summary>'); assert.ok(/pulse-pastille--attente/.test(s) && />Session</.test(s) && !/Connecté|Déconnecté/.test(s));
    const code = bloc(h, '  // ---- SESSION DU PROFIL', '  // ---- FIN DE LA SESSION DU PROFIL ----'); const appels = code.match(/montrerSession\(/g) || []; assert.strictEqual(appels.length, 4);
    assert.strictEqual((code.match(/montrerSession\(sessionActive\(/g) || []).length, 1); assert.ok(/evenement === 'SIGNED_OUT'\) montrerSession\(false\)/.test(code) && (code.match(/montrerSession\(false\)/g) || []).length === 1); assert.ok(/function sessionActive\(session\) \{ return !!\(session && session\.user\); \}/.test(code)); assert.ok(!/etat\s*===\s*'/.test(code), 'aucune comparaison de chaîne d\'état');
    assert.ok(/\.pulse-pastille\.pulse-pastille--hors[^{]*\{[^}]*background:var\(--text-mid\); animation:none;/.test(h)); });

  // ---------- libellés ----------
  ep('L1 libellés renommés : anciens absents, nouveaux présents', () => {
    ['Paramètres station', 'Changer de poste', 'Ma progression', 'Vue bureau', 'Informations techniques', 'Apparence', 'Se déconnecter'].forEach(x => assert.ok(panneauHtml().includes('>' + x + '<'), x));
    ['Paramètres de la station', 'Ma progression et mes séries', 'Profil et informations techniques'].forEach(x => assert.ok(!h.includes(x), 'ancien : ' + x));
    assert.ok(!/<summary[^>]*>[\s\S]*?Profil[\s\S]*?<\/summary>/.test(h)); const th = fs.readFileSync('nexus-theme.js', 'utf8'); ['Sombre', 'Jour', 'Auto'].forEach(x => assert.ok(th.includes("'" + x + "'"), x)); });
  ep('L2 structure de la maquette : tête (avatar, identité, session, croix), Apparence, quatre entrées dans l\'ordre, informations techniques, déconnexion', () => {
    const p = panneauHtml();
    const pos = ['class="pp-tete"', 'id="pulseAvatar"', 'id="pulseIdentite"', 'id="pulseFermer"', '>Apparence<', 'id="pulseAffichage"', 'id="pulseParametres"', 'id="pulseChangerPoste"', 'id="pulseProgression"', 'id="pulseVueBureau"', 'id="pulseTechBascule"', 'id="pulseTechListe"', 'id="pulseTechRefs"', 'class="pulse-profil-sortie"', 'id="pulseDeconnexion"'].map(x => p.indexOf(x));
    assert.ok(pos.every(x => x >= 0), JSON.stringify(pos)); for (let i = 1; i < pos.length; i++) assert.ok(pos[i] > pos[i - 1], 'ordre rompu à ' + i);
    assert.ok(/aff\.innerHTML = NexusTheme\.menuHtml\(\); NexusTheme\.brancherMenu\(aff\);/.test(h)); });
  ep('L2 le sélecteur reste celui de nexus-theme.js : ni balisage ni style copiés dans Pulse ; pictogrammes ajoutés après coup, Apparence en titre', () => {
    assert.ok(!/data-theme-reglage=/.test(h), 'balisage copié'); assert.ok(!/\.mm-theme-btn\s*\{/.test(h), 'style copié'); assert.ok(!/NexusTheme\.CSS/.test(h));
    assert.ok(/aff\.querySelectorAll\('\[data-theme-reglage\]'\)\.forEach\(b => \{ const x = pict\[b\.getAttribute\('data-theme-reglage'\)\]; if \(x\) b\.insertAdjacentHTML\('afterbegin', x\); \}\);/.test(h));
    const r = regle('#pulseAffichage .mm-theme'); assert.ok(/grid-template-columns:repeat\(3, minmax\(0, 1fr\)\)/.test(r) && /gap:8px/.test(r)); assert.ok(/#pulseAffichage \.mm-titre\{display:none;\}/.test(h)); });
  ep('L3 mêmes liens, mêmes destinations, même bascule de vue ; nexusLogout inchangé', () => {
    assert.ok(/id="pulseChangerPoste" href="NEXUS-Prise-De-Poste-v1\.html"/.test(h) && /id="pulseProgression" href="NEXUS-Progression-v1\.html"/.test(h));
    assert.ok(/closest\('#pulseParametres'\); if \(pa\) window\.location\.href = 'NEXUS-Parametres-Station-v1\.html'/.test(h) && /closest\('#pulseVueBureau'\); if \(vb\) \{ e\.preventDefault\(\); nexusBasculerVueBureau\(\); \}/.test(h));
    assert.ok(/e\.target\.closest\('#pulseDeconnexion'\); if \(t\) \{ e\.preventDefault\(\); nexusLogout\(\); \}/.test(h)); assert.strictEqual((h.match(/id="pulseDeconnexion"/g) || []).length, 1);
    assert.ok(/async function nexusLogout\(\)\{await nexusClient\.auth\.signOut\(\);window\.location\.href="index\.html";\}/.test(fs.readFileSync('nexus-auth.js', 'utf8'))); });

  // ---------- entrées ----------
  ep('E1 chaque entrée : tuile d\'icône, libellé, chevron ; pas de soulignement (repos ni survol) ; espacement uniforme', () => {
    const liens = bloc(h, 'class="pulse-profil-liens"', '<div class="pp-tech">'); const entrees = liens.match(/<(?:a|button)[^>]*class="pp-entree"[\s\S]*?<\/(?:a|button)>/g) || []; assert.strictEqual(entrees.length, 4);
    entrees.forEach(e => assert.ok(/class="pp-tuile"/.test(e) && /class="pp-libelle"/.test(e) && /class="pp-chevron"/.test(e) && /<path d="m9 18 6-6-6-6"\/>/.test(e)));
    assert.ok(/\.pulse-panneau \.pp-entree\{[^}]*text-decoration:none/.test(h)); assert.ok(/\.pulse-panneau \.pp-entree:hover, \.pulse-panneau \.pp-entree:active\{[^}]*text-decoration:none/.test(h));
    const lien = regle('.pulse-panneau .pulse-profil-liens'); assert.ok(/gap:6px/.test(lien) && /flex-direction:column/.test(lien));
    assert.ok(!/(^|\n)\s*a\s*\{[^}]*text-decoration:none/.test(h), 'pas de règle globale sur a');
    [...h.matchAll(/(?:^|\n)\s*([^{}\n@\/][^{}\n]*)\{[^}]*text-decoration:none[^}]*\}/g)].map(m => m[1].trim()).filter(x => /pulse-profil-liens a|\ba:/.test(x)).forEach(x => assert.ok(/^\.pulse-panneau /.test(x), 'hors du panneau : ' + x)); });
  ep('E2 zones tactiles d\'au moins 44 px : session, croix, thème, entrées, bascule technique, déconnexion', () => {
    const min = sel => { const r = regle(sel); assert.ok(r, sel); const m = /min-height:(\d+)px/.exec(r) || /(?:^|;)\s*height:(\d+)px/.exec(r); assert.ok(m, 'hauteur ' + sel); return Number(m[1]); };
    ['#pulseBandeau .pulse-tech summary.pulse-session', '.pp-fermer', '#pulseAffichage [data-theme-reglage]', '.pulse-panneau .pp-entree', '.pp-tech-bascule', '.pp-sortie'].forEach(sel => assert.ok(min(sel) >= 44, sel));
    assert.ok(/\.pp-fermer\{[^}]*width:44px/.test(h)); });

  // ---------- icônes ----------
  ep('I1 icônes : seuls des identifiants du registre nexus-icones.js ; aucun emoji ni ✕ ; Lune et Soleil du registre ; croix, écran, ⓘ, chevron en SVG de trait', () => {
    const modules = new Set([...S.icones.matchAll(/'(mod-[a-z-]+)':\s*\{ libelle/g)].map(m => m[1])); const ids = [...panneauHtml().matchAll(/data-pp-icone="([^"]*)"/g)].map(m => m[1]);
    assert.deepStrictEqual(ids, ['mod-parametres', 'mod-prise-de-poste', 'mod-progression', '']); ids.filter(Boolean).forEach(i => assert.ok(modules.has(i), 'absent du registre : ' + i));
    assert.ok(/'sun':/.test(S.icones) && /'moon':/.test(S.icones)); assert.ok(/NexusIcones\.svg\('moon', 22\)/.test(h) && /NexusIcones\.svg\('sun', 22\)/.test(h));
    const zone = panneauHtml() + cssNouveau() + bloc(h, '  // ---- APPARENCE ET IDENTITÉ', '  // ---- FIN DE L\'APPARENCE');
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2715}\u{2716}\u{00D7}]/u.test(zone), 'emoji ou croix en caractère'); assert.ok(!/—/.test(zone));
    const x = bloc(h, 'id="pulseFermer"', '</button>'); assert.ok(/<svg[\s\S]*<path d="M18 6 6 18"\/><path d="m6 6 12 12"\/><\/svg>/.test(x)); assert.ok(/<circle cx="12" cy="12" r="10"\/><path d="M12 16v-4"\/>/.test(panneauHtml())); });

  ep('I2 la tuile de « Vue bureau » contient le pictogramme Écran, le même SVG que « Auto » (défini une seule fois) ; les autres tuiles ne changent pas', () => {
    const code = bloc(h, '  function monterProfil(employee) {', '  // ---- FIN DE L\'APPARENCE');
    const defs = code.match(/const ECRAN_SVG = '(<svg[^']*<\/svg>)';/g) || []; assert.strictEqual(defs.length, 1, 'une seule définition de l\'écran'); assert.ok(/<rect width="20" height="14" x="2" y="3" rx="2"\/><path d="M8 21h8"\/><path d="M12 17v4"\/>/.test(defs[0]));
    assert.strictEqual((h.match(/rx="2"\/><path d="M8 21h8"/g) || []).length, 1, 'aucun second écran dessiné');
    assert.ok(/auto: ECRAN_SVG/.test(code)); assert.ok(/#pulseVueBureau \.pp-tuile'\); if \(tuileBureau && !tuileBureau\.firstChild\) tuileBureau\.innerHTML = ECRAN_SVG;/.test(code));
    const ids = [...panneauHtml().matchAll(/data-pp-icone="([^"]*)"/g)].map(m => m[1]); assert.deepStrictEqual(ids, ['mod-parametres', 'mod-prise-de-poste', 'mod-progression', '']);
    const tuiles = {}; const mk = id => ({ firstChild: null, innerHTML: '', getAttribute: () => id });
    const bureau = mk(''); const autres = ['mod-parametres', 'mod-prise-de-poste', 'mod-progression'].map(mk);
    const doc = { getElementById: () => null, querySelector: q => q === '#pulseVueBureau .pp-tuile' ? bureau : null, querySelectorAll: q => q === '[data-pp-icone]' ? [...autres, bureau] : [] };
    const sandbox = { document: doc, NexusIcones: { img: id => '<img ' + id + '>' } }; vm.runInNewContext(code + '\nmonterProfil(null);', sandbox);
    assert.ok(/^<svg/.test(bureau.innerHTML) && /<rect/.test(bureau.innerHTML), 'tuile Vue bureau non vide, en SVG');
    assert.deepStrictEqual(autres.map(x => x.innerHTML), ['<img mod-parametres>', '<img mod-prise-de-poste>', '<img mod-progression>']); });

  // ---------- informations techniques ----------
  ep('T1 repliées par défaut (aria-expanded=false, corps masqué) ; la bascule déplie et replie', () => {
    const b = bloc(h, 'id="pulseTechBascule"', '</button>'); assert.ok(/aria-expanded="false"/.test(b) && /aria-controls="pulseTechCorps"/.test(b)); assert.ok(/id="pulseTechCorps" hidden>/.test(h));
    const m = monter(S.app, 375, 812, { right: 367, bottom: 56 }); m.bascule.ecout.click(); assert.strictEqual(m.bascule.attrs['aria-expanded'], 'true'); assert.strictEqual(m.corps.hidden, false);
    m.bascule.ecout.click(); assert.strictEqual(m.bascule.attrs['aria-expanded'], 'false'); assert.strictEqual(m.corps.hidden, true); });
  ep('T2 complètes : heure (HH:MM), chaque date de source, « Ventes » pour Commerce seulement, version, références complètes', () => {
    const nb = { environnement: 'production', commit: 'abcdef0123456789abcdef0123456789abcdef01', commitCourt: 'abcdef0', id: '3fa91c0b', construitLe: '2026-12-13T09:00:00Z', coherent: true };
    let r = techniques(S.app, nb, [{ nom: 'Carburants', date: '2026-12-20' }, { nom: 'Commerce', date: '2026-12-14' }], '14:32:07');
    ['Page actualisée à 14:32', 'Carburants au 20/12/2026', 'Ventes au 14/12/2026', 'Version NEXUS : abcdef0'].forEach(t => assert.ok(r.liste.includes(t), t)); assert.ok(!r.liste.includes('14:32:07') && !r.liste.includes('Commerce'));
    ['Environnement : production', 'Commit : abcdef0123456789abcdef0123456789abcdef01', 'Génération : 3fa91c0b', 'Construit le : 2026-12-13T09:00:00Z'].forEach(t => assert.ok(r.refs.includes(t), t)); assert.ok(!r.refs.includes('mélangées'));
    r = techniques(S.app, nb, [{ nom: 'Carburants', date: '2026-12-20' }], '09:05:00'); assert.ok(r.liste.includes('Carburants au 20/12/2026') && !r.liste.includes('Ventes'));
    r = techniques(S.app, nb, [], null); assert.ok(r.liste.includes('Aucune date de données lue') && !r.liste.includes('Page actualisée'));
    r = techniques(S.app, undefined, [{ nom: 'Commerce', date: '2026-12-01' }], '23:59:59'); assert.ok(r.liste.includes('Ventes au 01/12/2026') && !r.liste.includes('Version NEXUS') && r.refs === '');
    r = techniques(S.app, { id: '20260904-0104', commit: 'b2190e5', coherent: false }, [], null); assert.ok(r.liste.includes('Version NEXUS : b2190e5') && r.refs.includes('Génération : 20260904-0104') && r.refs.includes('Attention : générations mélangées') && r.refs.includes('Environnement : build')); });

  // ---------- déconnexion ----------
  ep('D1 « Se déconnecter » : bouton distinct pleine largeur, dernier du menu, après les informations techniques, séparé par un trait', () => {
    const p = panneauHtml(); assert.ok(p.indexOf('id="pulseDeconnexion"') > p.indexOf('id="pulseTechRefs"')); assert.ok(/id="pulseDeconnexion">Se déconnecter<\/button><\/div>\s*<\/div>\s*$/.test(p));
    const r = regle('.pp-sortie'); assert.ok(/width:100%/.test(r) && /display:flex/.test(r) && /min-height:48px/.test(r)); assert.ok(/class="pp-sortie" id="pulseDeconnexion"/.test(p)); });
  ep('D2 rouge atténué par les jetons du thème (--red, --red-rgb) : bord et texte, fond clair ; jamais la couleur d\'action ni une valeur en dur', () => {
    const r = regle('.pp-sortie'); assert.ok(/border:1px solid rgba\(var\(--red-rgb\),\.4\)/.test(r) && /background:rgba\(var\(--red-rgb\),\.06\)/.test(r) && /color:var\(--red\)/.test(r)); assert.ok(!/#[0-9a-fA-F]{3,8}\b|--cyan/.test(r));
    assert.ok(/--red-rgb/.test(h.match(/:root\{[^}]*\}/)[0]) && T.JOUR_COMPLEMENT['--red-rgb']); });

  // ---------- mouvement ----------
  ep('M1 pastille : cycle de 3 s, très légère (échelle ≤ 1,3), `transform` seul dans le keyframe', () => {
    assert.ok(/--pp-cycle:3s/.test(h.match(/:root\{[^}]*\}/)[0])); assert.ok(/\.pulse-pastille\{[^}]*animation:pulse-pastille var\(--pp-cycle\) ease-in-out infinite/.test(h));
    const k = /@keyframes pulse-pastille\{(.*)\}\s*\n/.exec(h); assert.ok(k, 'keyframes'); const props = [...k[1].matchAll(/([a-z-]+):/g)].map(m => m[1]); assert.deepStrictEqual([...new Set(props)], ['transform']);
    const echelles = [...k[1].matchAll(/scale\(([\d.]+)\)/g)].map(m => Number(m[1])); assert.ok(echelles.length >= 2 && Math.max(...echelles) <= 1.3 && Math.min(...echelles) >= 1); });
  ep('M2 survol : élévation de 2 px, transition de 180 ms, `transform` seul ; réservé aux appareils qui survolent (@media (hover: hover)) ; retour tactile discret par le fond', () => {
    const racine = h.match(/:root\{[^}]*\}/)[0]; assert.ok(/--pp-duree:180ms/.test(racine) && /--pp-elevation:-2px/.test(racine));
    assert.ok(/@media \(hover: hover\)\{ #pulseBandeau \.pulse-session:hover\{transform:translateY\(var\(--pp-elevation\)\);/.test(h));
    assert.ok(/summary\.pulse-session\{[^}]*transition:transform var\(--pp-duree\) ease, background-color var\(--pp-duree\) ease/.test(h)); assert.ok(/#pulseBandeau \.pulse-session:active\{background:var\(--panel-raised\);\}/.test(h)); });
  ep('M3 aucune propriété de dimension animée : toutes les transitions et animations du menu portent sur transform ou la couleur de fond', () => {
    const c = cssNouveau(); const props = [...c.matchAll(/transition:([^;}]*)/g)].map(m => m[1]); assert.ok(props.length >= 8);
    props.forEach(t => t.split(',').forEach(x => assert.ok(/^\s*(none|(transform|background-color)\s+var\(--pp-duree\) ease)\s*$/.test(x), 'transition : ' + x)));
    assert.ok(!/transition:\s*all/.test(c)); assert.deepStrictEqual([...new Set([...c.matchAll(/animation:\s*([a-z-]+)/g)].map(m => m[1]))].filter(x => x !== 'none'), ['pulse-pastille']); });
  ep('M4 prefers-reduced-motion : ni pulsation ni élévation, ni rotation du chevron animée', () => {
    const m = /@media \(prefers-reduced-motion: reduce\)\{([\s\S]*?)\n  \}/.exec(cssNouveau()); assert.ok(m, 'media'); const c = m[1];
    assert.ok(/\.pulse-pastille\{animation:none;\}/.test(c) && /\.pulse-session:hover\{transform:none;/.test(c) && /\.pp-chevron[^{]*\{transition:none;\}/.test(c)); });

  // ---------- contrastes sur les jetons réels ----------
  ep('C1 contrastes ≥ 4,5:1 en Jour et en Sombre : textes, action, thème actif, avatar, rouge atténué (repos et survol) ; pastilles ≥ 3:1', () => {
    const J = jetons(S.app); ['Jour', 'Sombre'].forEach(n => { const t = J[n]; const panel = t['--panel'], raised = t['--panel-raised'];
      const ok = (a, b, seuil, nom) => assert.ok(rapport(a, b) >= seuil, `${n} ${nom} : ${rapport(a, b).toFixed(2)}`);
      ok(t['--text'], panel, 4.5, 'texte/panneau'); ok(t['--text'], raised, 4.5, 'texte/survol'); ok(t['--text-mid'], panel, 4.5, 'secondaire/panneau'); ok(t['--text-mid'], raised, 4.5, 'secondaire/survol');
      ok(t['--cyan'], panel, 4.5, 'cyan/panneau'); ok(t['--cyan'], melange(rgbVersHex(t['--cyan-rgb']), .1, panel), 4.5, 'thème actif');
      ok(t['--on-green'], t['--green'], 4.5, 'avatar'); ok(t['--red'], melange(rgbVersHex(t['--red-rgb']), .06, panel), 4.5, 'déconnexion repos'); ok(t['--red'], melange(rgbVersHex(t['--red-rgb']), .12, panel), 4.5, 'déconnexion survol');
      ok(t['--green'], panel, 3, 'pastille verte'); ok(t['--text-mid'], panel, 3, 'pastille grise'); }); });
  ep('C2 les textes du menu n\'utilisent que ces jetons (secondaire = --text-mid, jamais --text-dim)', () => {
    const c = cssNouveau(); assert.ok(!/--text-dim/.test(c)); assert.ok(/\.pp-tech-corps\{[^}]*color:var\(--text-mid\)/.test(c) && /\.pp-titre\{[^}]*color:var\(--text-mid\)/.test(c) && /\.pp-avatar\{[^}]*background:var\(--green\)[^}]*color:var\(--on-green\)/.test(c)); });
  ep('C3 aucune couleur en dur dans les règles, le balisage et le script ajoutés', () => {
    const zone = cssNouveau() + panneauHtml() + bloc(h, '  // ---- SESSION DU PROFIL', '  // ---- FIN DE L\'APPARENCE'); assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\((?!var)/.test(zone), 'couleur en dur'); });

  // ---------- identité ----------
  ep('N1 initiales de l\'avatar : jeux de noms fictifs qui diffèrent', () => {
    const m = /function initialesProfil\(nom\) \{[^\n]*\}/.exec(h); assert.ok(m); const f = new Function(m[0] + '; return initialesProfil;')();
    assert.strictEqual(f('Alice Martin'), 'AM'); assert.strictEqual(f('Jean Pierre Durand'), 'JD'); assert.strictEqual(f('  Zoé  '), 'Z'); assert.strictEqual(f(''), 'NX'); assert.strictEqual(f(null), 'NX'); assert.strictEqual(f('émile zola'), 'ÉZ'); });
  return E;
}
async function jouer(S) { const rouges = []; for (const [n, f] of epreuves(S)) { try { await f(); } catch (e) { rouges.push(n + ' :: ' + String(e.message).split('\n')[0].slice(0, 90)); } } return rouges; }
(async () => {
  const vertes = await jouer(SRC); const nbEp = epreuves(SRC).length;
  if (vertes.length) { echecs.push('épreuves rouges : ' + vertes.join(' | ')); vertes.forEach(v => console.log('ÉCHEC ' + v)); }
  const mut = async (nom, de, vers) => { if (SRC.app.indexOf(de) < 0) { echecs.push('ancre absente : ' + nom); console.log('ÉCHEC ancre absente : ' + nom); return; }
    const S = Object.assign({}, SRC); S.app = SRC.app.replace(de, vers); let r; try { r = await jouer(S); } catch (e) { r = ['(exception)']; } nMut++;
    if (!r.length) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom + ' [' + r[0].slice(0, 40) + ']'); };
  await mut('P1 panneau coupé : redevient absolu', '#pulsePanneau{position:fixed;', '#pulsePanneau{position:absolute;');
  await mut('P1 bandeau sans z-index', '  #pulseBandeau{z-index:40;}', '  #pulseBandeau{}');
  await mut('P1 transform sur le bandeau', '  #pulseBandeau{z-index:40;}', '  #pulseBandeau{z-index:40; transform:translateZ(0);}');
  await mut('P2 largeur non bornée', 'const largeur = Math.min(LARGEUR, vw - 2 * MARGE);', 'const largeur = LARGEUR;');
  await mut('P2 débord à gauche', 'Math.max(MARGE, Math.min(r.right - largeur, vw - largeur - MARGE))', 'r.right - largeur');
  await mut('P2 hauteur non bornée', 'hauteurMax: Math.max(120, vh - haut - MARGE)', 'hauteurMax: 2000');
  await mut('P2 panneau sur le bouton', 'const haut = r.bottom + ECART;', 'const haut = 0;');
  await mut('P2 déconnexion non épinglée', 'position:sticky; bottom:0;', '');
  await mut('P2 panneau sans défilement ni hauteur max', 'max-height:calc(100vh - 24px); overflow-y:auto;', '');
  await mut('P3 plus de fermeture à Échap', "e.key === 'Escape' && d.open", "e.key === 'Escape' && false");
  await mut('P3 Échap sans retour du focus', 'fermer(true); });', 'fermer(false); });');
  await mut('P3 plus de fermeture au clic dehors', 'if (!d.open || d.contains(e.target) || p.contains(e.target)) return;', 'return;');
  await mut('P3 le clic dedans ferme', 'if (!d.open || d.contains(e.target) || p.contains(e.target)) return;', 'if (!d.open) return;');
  await mut('P3 clic dehors sans focus', 'fermer(!actif);', 'fermer(false);');
  await mut('P3 clic dehors vole le focus', 'fermer(!actif);', 'fermer(true);');
  await mut('P3 la croix ne ferme plus', "fermerBtn.addEventListener('click', () => fermer(true));", "fermerBtn.addEventListener('click', () => {});");
  await mut('P3 la croix ferme sans focus', "fermerBtn.addEventListener('click', () => fermer(true));", "fermerBtn.addEventListener('click', () => fermer(false));");
  await mut('P3 clic dehors hors capture', "      fermer(!actif);\n    }, true);", "      fermer(!actif);\n    }, false);");
  await mut('S1 le bouton de session déconnecte', "e.target.closest('#pulseDeconnexion'); if (t)", "e.target.closest('#pulseDeconnexion, #pulseSession'); if (t)");
  await mut('S1 déconnexion directe sur le bouton (attribut)', '<summary class="pulse-session" id="pulseSession"', '<summary class="pulse-session" onclick="nexusLogout()" id="pulseSession"');
  await mut('S2 état fabriqué : toujours connecté', 'function sessionActive(session) { return !!(session && session.user); }', 'function sessionActive(session) { return true; }');
  await mut('S2 état lu d\'une variable visuelle', "montrerSession(sessionActive(r && r.data && r.data.session));", 'montrerSession(true);');
  await mut('S2 plus de suivi de la session (onAuthStateChange)', "nexusClient.auth.onAuthStateChange((evenement, session) => { if (evenement === 'SIGNED_OUT') montrerSession(false); else if (sessionActive(session)) montrerSession(true); });", '');
  await mut('S2 tout événement sans session dit Déconnecté', "if (evenement === 'SIGNED_OUT') montrerSession(false);", "if (!sessionActive(session)) montrerSession(false);");
  await mut('S2 second statut dans le panneau', '<div class="pp-id"><p class="pp-nom" id="pulseIdentite">Mon profil</p>', '<div class="pp-id"><p class="pp-nom" id="pulseIdentite">Mon profil</p><span id="pulseSessionTexte">Connecté</span>');
  await mut('S2 événement sans lecture de la session', 'else if (sessionActive(session)) montrerSession(true);', 'else montrerSession(true);');
  await mut('S2 balisage de départ affirme « Connecté »', '<span id="pulseSessionTexte">Session</span>', '<span id="pulseSessionTexte">Connecté</span>');
  await mut('S2 la lecture impossible fabrique un état', '    } catch (e) {}\n  })();\n  // ---- FIN DE LA SESSION DU PROFIL', "    } catch (e) { montrerSession(true); }\n  })();\n  // ---- FIN DE LA SESSION DU PROFIL");
  await mut('S2 le mot « Déconnecté » devient « Connecté »', "const mot = ok ? 'Connecté' : 'Déconnecté';", "const mot = 'Connecté';");
  await mut('S2 pastille grise absente pour Déconnecté', "className = 'pulse-pastille' + (ok ? '' : ' pulse-pastille--hors')", "className = 'pulse-pastille'");
  await mut('L1 ancien libellé Paramètres', '<span class="pp-libelle">Paramètres station</span>', '<span class="pp-libelle">Paramètres de la station</span>');
  await mut('L1 ancien libellé Progression', '<span class="pp-libelle">Ma progression</span>', '<span class="pp-libelle">Ma progression et mes séries</span>');
  await mut('L1 le bouton redit « Profil »', '<span id="pulseSessionTexte">Session</span>', '<span id="pulseSessionTexte">Session</span>Profil');
  await mut('L2 déconnexion avant les informations techniques', '<div class="pp-tech">', '<div class="pulse-profil-sortie"><button type="button" class="pp-sortie" id="pulseDeconnexion0">Se déconnecter</button></div><div class="pp-tech">');
  await mut('L2 section Apparence renommée', '<p class="pp-titre">Apparence</p>', '<p class="pp-titre">Affichage</p>');
  await mut('L2 Pulse recopie le balisage du sélecteur', '<div id="pulseAffichage"></div>', '<div id="pulseAffichage"><button data-theme-reglage="jour">Jour</button></div>');
  await mut('L2 Pulse recopie le style du sélecteur', '  #pulseAffichage .mm-titre{display:none;}', '  .mm-theme-btn{flex:1;}\n  #pulseAffichage .mm-titre{display:none;}');
  await mut('L2 plus de pictogrammes sur Sombre, Jour, Auto', "if (x) b.insertAdjacentHTML('afterbegin', x);", '');
  await mut('L2 le sélecteur n\'est plus celui du thème', 'aff.innerHTML = NexusTheme.menuHtml(); NexusTheme.brancherMenu(aff);', "aff.innerHTML = ''; NexusTheme.brancherMenu(aff);");
  await mut('L3 un lien change de destination', 'id="pulseProgression" href="NEXUS-Progression-v1.html"', 'id="pulseProgression" href="NEXUS-Autre-v1.html"');
  await mut('L3 la bascule de vue est perdue', "if (vb) { e.preventDefault(); nexusBasculerVueBureau(); }", "if (vb) { e.preventDefault(); }");
  await mut('L3 la déconnexion perd nexusLogout', "e.preventDefault(); nexusLogout(); }", "e.preventDefault(); }");
  await mut('E1 entrée soulignée au repos', 'font-size:15px; text-align:left; text-decoration:none; cursor:pointer;', 'font-size:15px; text-align:left; text-decoration:underline; cursor:pointer;');
  await mut('E1 entrée soulignée au survol', '{background:var(--panel-raised); text-decoration:none; opacity:1;}', '{background:var(--panel-raised); text-decoration:underline; opacity:1;}');
  await mut('E1 règle globale sur a', '  .pp-libelle{flex:1; min-width:0;}', '  a{text-decoration:none;}\n  .pp-libelle{flex:1; min-width:0;}');
  await mut('E1 espacement des entrées non uniforme', 'flex-direction:column; flex-wrap:nowrap; gap:6px;', 'flex-direction:column; flex-wrap:nowrap; gap:0;');
  await mut('E1 une entrée sans chevron', '<span class="pp-libelle">Vue bureau</span><svg class="pp-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg>', '<span class="pp-libelle">Vue bureau</span>');
  await mut('E2 entrée trop basse', 'min-height:52px; padding:6px 8px 6px 6px;', 'min-height:36px; padding:6px 8px 6px 6px;');
  await mut('E2 bouton de thème trop bas', '#pulseAffichage [data-theme-reglage]{display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; min-height:64px;', '#pulseAffichage [data-theme-reglage]{display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; min-height:30px;');
  await mut('E2 croix trop petite', '.pp-fermer{flex:none; display:inline-flex; align-items:center; justify-content:center; width:44px; height:44px;', '.pp-fermer{flex:none; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px;');
  await mut('E2 bouton de session trop bas', 'summary.pulse-session{display:inline-flex; align-items:center; gap:8px; min-height:44px;', 'summary.pulse-session{display:inline-flex; align-items:center; gap:8px; min-height:30px;');
  await mut('E2 déconnexion trop basse', 'width:100%; min-height:48px;', 'width:100%; min-height:30px;');
  await mut('I1 icône inventée pour Vue bureau', '<span class="pp-tuile" data-pp-icone="" aria-hidden="true">', '<span class="pp-tuile" data-pp-icone="mod-vue-bureau" aria-hidden="true">');
  await mut('I1 emoji dans une tuile', '<span class="pp-tuile" data-pp-icone="" aria-hidden="true"></span>', '<span class="pp-tuile" data-pp-icone="" aria-hidden="true">🖥</span>');
  await mut('I1 croix en caractère', 'aria-label="Fermer le menu du profil"><svg', 'aria-label="Fermer le menu du profil">✕<svg');
  await mut('I1 Lune dessinée à la main au lieu du registre', "NexusIcones.svg('moon', 22)", "'<svg></svg>'");
  await mut('I2 tuile Vue bureau vidée', "if (tuileBureau && !tuileBureau.firstChild) tuileBureau.innerHTML = ECRAN_SVG;", '');
  await mut('I2 second SVG écran au tracé différent', "tuileBureau.innerHTML = ECRAN_SVG;", "tuileBureau.innerHTML = '<svg viewBox=\"0 0 24 24\"><rect width=\"18\" height=\"12\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M9 20h6\"/></svg>';");
  await mut('I2 une autre tuile modifiée par le correctif', "t.innerHTML = NexusIcones.img(i, 24, { decoratif: true, ancien: '' }); });", "t.innerHTML = ECRAN_SVG; });");
  await mut('T1 dépliées par défaut', 'id="pulseTechCorps" hidden>', 'id="pulseTechCorps">');
  await mut('T1 aria-expanded vrai au départ', 'id="pulseTechBascule" aria-expanded="false"', 'id="pulseTechBascule" aria-expanded="true"');
  await mut('T1 la bascule ne déplie pas', 'corps.hidden = ouvert; });', '});');
  await mut('T2 heure avec secondes', "'Page actualisée à ' + PULSE_TECH.recalcul.slice(0, 5)", "'Page actualisée à ' + PULSE_TECH.recalcul");
  await mut('T2 Commerce non renommé', "(d.nom === 'Commerce' ? 'Ventes' : d.nom)", 'd.nom');
  await mut('T2 toutes les sources nommées Ventes', "(d.nom === 'Commerce' ? 'Ventes' : d.nom)", "'Ventes'");
  await mut('T2 commit complet perdu', "refs.push('Commit : ' + (nb.commit || nb.commitCourt));", "refs.push('Commit : ' + nb.commitCourt);");
  await mut('T2 génération perdue', "refs.push('Génération : ' + nb.id);", '');
  await mut('T2 date de construction perdue', "if (nb.construitLe) refs.push('Construit le : ' + nb.construitLe);", '');
  await mut('T2 avertissement des générations perdu', "if (nb.coherent === false) refs.push('Attention : générations mélangées');", '');
  await mut('T2 version NEXUS perdue', "li.push('Version NEXUS : ' + (nb.commitCourt || nb.commit));", '');
  await mut('T2 date de source perdue', "PULSE_TECH.dates.forEach(d => li.push(", "PULSE_TECH.dates.slice(0, 0).forEach(d => li.push(");
  await mut('D1 déconnexion plus étroite', '.pp-sortie{display:flex; align-items:center; justify-content:center; box-sizing:border-box; width:100%;', '.pp-sortie{display:flex; align-items:center; justify-content:center; box-sizing:border-box; width:auto;');
  await mut('D1 déconnexion non séparée', 'padding:10px 16px 14px; border-top:1px solid var(--hairline); background:var(--panel);}', 'padding:10px 16px 14px; background:var(--panel);}');
  await mut('D2 déconnexion en couleur d\'action', 'background:rgba(var(--red-rgb),.06); color:var(--red); font:inherit; font-size:15px; font-weight:600;', 'background:rgba(var(--red-rgb),.06); color:var(--cyan); font:inherit; font-size:15px; font-weight:600;');
  await mut('D2 déconnexion en rouge écrit en dur', 'background:rgba(var(--red-rgb),.06); color:var(--red); font:inherit;', 'background:rgba(var(--red-rgb),.06); color:#B91C1C; font:inherit;');
  await mut('D2 déconnexion sans bord rouge', 'border:1px solid rgba(var(--red-rgb),.4); border-radius:8px;', 'border:1px solid var(--hairline); border-radius:8px;');
  await mut('D2 fond de déconnexion plein rouge', 'background:rgba(var(--red-rgb),.06); color:var(--red);', 'background:var(--red); color:var(--red);');
  await mut('M1 cycle de 2 s', '--pp-cycle:3s;', '--pp-cycle:2s;');
  await mut('M1 pulsation forte', '50%{transform:scale(1.25);}', '50%{transform:scale(2);}');
  await mut('M1 la pastille change de dimension', '50%{transform:scale(1.25);}', '50%{transform:scale(1.25); width:12px;}');
  await mut('M2 élévation de 6 px', '--pp-elevation:-2px;', '--pp-elevation:-6px;');
  await mut('M2 transition de 300 ms', '--pp-duree:180ms;', '--pp-duree:300ms;');
  await mut('M2 survol sans media hover', '@media (hover: hover){ #pulseBandeau .pulse-session:hover', '@media all{ #pulseBandeau .pulse-session:hover');
  await mut('M2 plus de retour tactile', '  #pulseBandeau .pulse-session:active{background:var(--panel-raised);}\n', '');
  await mut('M3 transition sur la largeur', 'transition:transform var(--pp-duree) ease, background-color var(--pp-duree) ease;}\n  #pulseBandeau .pulse-session:active', 'transition:transform var(--pp-duree) ease, width var(--pp-duree) ease;}\n  #pulseBandeau .pulse-session:active');
  await mut('M3 transition « all »', 'color:var(--text-mid); cursor:pointer; transition:background-color var(--pp-duree) ease;}\n  .pp-fermer:hover', 'color:var(--text-mid); cursor:pointer; transition:all var(--pp-duree) ease;}\n  .pp-fermer:hover');
  await mut('M4 plus de règle de mouvement réduit', '@media (prefers-reduced-motion: reduce){\n    .pulse-pastille{animation:none;}', '@media print{\n    .pulse-pastille{animation:none;}');
  await mut('M4 mouvement réduit sans arrêt de la pulsation', '    .pulse-pastille{animation:none;}\n    #pulseBandeau .pulse-tech summary.pulse-session', '    #pulseBandeau .pulse-tech summary.pulse-session');
  await mut('M4 mouvement réduit garde l\'élévation', '#pulseBandeau .pulse-session:hover{transform:none; transition:background-color var(--pp-duree) ease;}', '#pulseBandeau .pulse-session:hover{transition:background-color var(--pp-duree) ease;}');
  await mut('C1 informations techniques en --text-dim', '.pp-tech-corps{padding:0 0 4px; font-size:12px; line-height:1.4; color:var(--text-mid);}', '.pp-tech-corps{padding:0 0 4px; font-size:12px; line-height:1.4; color:var(--text-dim);}');
  await mut('C2 titre de section en --text-dim', 'text-transform:uppercase; color:var(--text-mid);}', 'text-transform:uppercase; color:var(--text-dim);}');
  await mut('C1 avatar sans le jeton « sur vert »', 'background:var(--green); color:var(--on-green); font-size:15px;', 'background:var(--green); color:var(--green-dim); font-size:15px;');
  await mut('C3 couleur en dur dans le menu', '.pp-nom{margin:0; font-size:15px; font-weight:600; line-height:1.3; color:var(--text);', '.pp-nom{margin:0; font-size:15px; font-weight:600; line-height:1.3; color:#EDF1F5;');
  await mut('C3 rgba en dur dans le menu', 'background:rgba(var(--cyan-rgb),.1); color:var(--cyan);}\n  .pp-tuile img', 'background:rgba(11,114,133,.1); color:var(--cyan);}\n  .pp-tuile img');
  await mut('N1 initiales sur le prénom et le deuxième mot', "(m[0][0] + (m.length > 1 ? m[m.length - 1][0] : ''))", "(m[0][0] + (m.length > 1 ? m[1][0] : ''))");
  await mut('N1 pas de repli sans nom', ": 'NX'; }", ": ''; }");
  console.log((echecs.length ? 'ÉCHEC ' : 'OK ') + nbEp + ' épreuves, ' + nMut + ' mutants');
  if (echecs.length) { echecs.forEach(e => console.log(' - ' + e)); process.exit(1); }
})();
