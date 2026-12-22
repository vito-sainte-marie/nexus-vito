// GNR-RELEVES-PISTE (20/12/2026) : le GNR se relève comme les autres index sur la pompe 5 du site pilote.
// Chaque règle a son épreuve ET ses mutants : une copie modifiée d'un fichier source doit faire échouer l'épreuve.
// Aucun navigateur : ces épreuves lisent le code et exécutent la logique pure ; elles ne jugent jamais l'apparence.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { mod: lire('nexus-releves-piste.js'), page: lire('NEXUS-Releves-Piste-v1.html'), app: lire('NEXUS-App-v1.html') };
let nEp = 0, nMut = 0;
const echecs = [];

function charger(src) {
  const m = { exports: {} };
  vm.runInNewContext(src, { module: m, window: undefined, console }, { filename: 'mutant-module.js' });
  return m.exports;
}
const plat = x => JSON.parse(JSON.stringify(x));
// Bloc de la retenue d'appui de la page, exécuté seul avec un faux `rendre` et une horloge simulée.
function retenue(src) {
  const a = src.indexOf("  // ---- RETENUE D'APPUI"), b = src.indexOf("  // ---- FIN DE LA RETENUE D'APPUI ----");
  assert.ok(a > 0 && b > a, 'bloc de retenue introuvable');
  const bloc = src.slice(a, b);
  const timers = []; let maintenant = 0, rendus = 0; const ecouteurs = {};
  const ctx = vm.createContext({ rendre: () => { rendus++; },
    document: { addEventListener: (t, f) => { ecouteurs[t] = f; } },
    setTimeout: (f, ms) => { timers.push({ f, t: maintenant + ms }); return timers.length; },
    clearTimeout: id => { if (timers[id - 1]) timers[id - 1].annule = true; } });
  vm.runInContext(bloc + '\nthis.__t={rendreSiLibre};', ctx);
  return { rendreSiLibre: ctx.__t.rendreSiLibre, ecouteurs, rendus: () => rendus,
    avancer: ms => { maintenant += ms; timers.filter(x => !x.annule && !x.fait && x.t <= maintenant).forEach(x => { x.fait = true; x.f(); }); } };
}

// ---- les épreuves, rejouables sur des sources mutées ----
function epreuves(S) {
  const R = charger(S.mod); const E = [];
  const ep = (nom, f) => E.push([nom, f]);
  const rel = (date, moment, valGnr, extra) => ({ date, moment, cree_le: (extra && extra.cree_le) || date + 'T20:00:00Z',
    valeurs: [{ pompe: 1, produit: 'SP', valeur_sept_chiffres: '0000100' }].concat(valGnr === null ? [] : [{ pompe: 5, produit: 'GNR', valeur_sept_chiffres: valGnr }]) });

  // 1. Pompe 5 GNR présente dans la saisie
  ep('G1 la pompe 5 porte le GNR seul, à la suite des quatre autres', () => assert.deepStrictEqual(plat(R.POMPES), [1, 2, 3, 4, 5]) || assert.deepStrictEqual(plat(R.ORDRE_PHYSIQUE[5]), ['GNR'])
    || assert.deepStrictEqual(plat(R.ORDRE_PHYSIQUE[1]), ['GO', 'SP']) || assert.strictEqual(R.CLE_GNR, '5-GNR'));
  ep('G1 la saisie compte cinq pompes sans le chiffre 4 écrit en dur (suivante, retour, envoi, titre)', () => {
    const h = S.page;
    assert.ok(/let DERNIERE_POMPE = 1;/.test(h) && /DERNIERE_POMPE = Math\.max\(\.\.\.D\.POMPES\)/.test(h));
    assert.ok(/Pompe \$\{pompe\} sur \$\{DERNIERE_POMPE\}/.test(h) && /pompe < DERNIERE_POMPE \? 'Pompe suivante'/.test(h) && /pompe = DERNIERE_POMPE; \} else pompe--/.test(h) && /synchroniser\(jusqua = DERNIERE_POMPE\)/.test(h));
    assert.ok(!/sur 4 ·|pompe < 4|jusqua = 4|pompe = 4;/.test(h)); });
  ep('G1 le GNR a sa classe de couleur dans la saisie, la revue et la recopie (pas celle du SP)', () => {
    const h = S.page; assert.ok((h.match(/p-\$\{pr\.toLowerCase\(\)\}/g) || []).length >= 3); assert.ok(!/pr === 'GO' \? 'p-go' : 'p-sp'/.test(h)); });
  ep('G1 la revue manque le GNR : valeur manquante bloquante ; avec 9 valeurs, plus rien', () => {
    const neuf = {}; R.POMPES.forEach(p => R.ORDRE_PHYSIQUE[p].forEach(pr => { neuf[`${p}-${pr}`] = '0000500'; }));
    const huit = Object.assign({}, neuf); delete huit['5-GNR'];
    const a = R.revueAnomalies(huit, {}, {}, 'fin_q1'), b = R.revueAnomalies(neuf, {}, {}, 'fin_q1');
    assert.ok(a.lignes.some(l => l.clef === '5-GNR' && l.code === 'MANQUANT' && l.bloquant) && !a.peutValider && b.peutValider && Object.keys(neuf).length === 9); });

  // 2. Recopie : 3e position et libellé « 1 GNR »
  ep('G2 recopie Decenium : 1 SP, 1 GO, GNR en troisième, puis 2 SP, 2 GO, 3 SP, 3 GO, 4 SP, 4 GO', () =>
    assert.deepStrictEqual(plat(R.ordreRecopieDecenium().map(l => l.pompe + l.produit)), ['1SP', '1GO', '5GNR', '2SP', '2GO', '3SP', '3GO', '4SP', '4GO']));
  ep('G2 le libellé du GNR donne les deux repères ; aucune autre ligne n\'en reçoit', () => {
    assert.strictEqual(R.libelleRecopie({ pompe: 5, produit: 'GNR' }), 'Pompe 5 · GNR → Decenium ligne 1 GNR');
    R.ordreRecopieDecenium().filter(l => l.produit !== 'GNR').forEach(l => assert.strictEqual(R.libelleRecopie(l), null));
    assert.strictEqual(R.libelleRecopie({ pompe: 2, produit: 'GNR' }), null); assert.strictEqual(R.libelleRecopie(null), null); });
  ep('G2 la page recopie le GNR comme les autres lignes : coche, valeur à six chiffres, libellé du module', () => {
    const h = S.page; assert.ok(/const rep = R\.libelleRecopie\(l, D\)/.test(h) && /esc\(rep\)/.test(h));
    assert.ok(!/produit === 'GNR'|class="ligne gnr"|hors service/.test(h)); });

  // 3. Référence = dernière fin de quart GNR
  ep('G3 aucune fin de quart GNR : aucune référence', () => {
    assert.strictEqual(R.referenceGnr([]), null); assert.strictEqual(R.referenceGnr(null), null);
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q2', null)]), null); });
  ep('G3 une seule fin de quart GNR', () => assert.deepStrictEqual(plat(R.referenceGnr([rel('2026-12-19', 'fin_q2', '0001234')])), { valeur: '0001234', date: '2026-12-19', moment: 'fin_q2' }));
  ep('G3 plusieurs, dont une plus récente, dans le désordre : la plus récente gagne', () => {
    const r = R.referenceGnr([rel('2026-12-18', 'fin_q2', '0001000'), rel('2026-12-20', 'fin_q1', '0001500'), rel('2026-12-19', 'fin_q2', '0001200')]);
    assert.strictEqual(r.valeur, '0001500'); });
  ep('G3 même jour : la fin de Q2 passe avant la fin de Q1 ; à moment égal, le dernier enregistré', () => {
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q2', '0001300'), rel('2026-12-19', 'fin_q1', '0001200')]).valeur, '0001300');
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q1', '0001200', { cree_le: '2026-12-19T09:00:00Z' }), rel('2026-12-19', 'fin_q1', '0001210', { cree_le: '2026-12-19T10:00:00Z' })]).valeur, '0001210'); });
  ep('G3 un début de quart n\'est jamais une référence, même plus récent', () =>
    assert.strictEqual(R.referenceGnr([rel('2026-12-18', 'fin_q2', '0001000'), rel('2026-12-20', 'debut_q1', '0009999')]).valeur, '0001000'));
  ep('G3 espaces autour acceptés, zéros de tête conservés, valeurs de moins ou plus de 7 chiffres ou vides écartées', () => {
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q2', ' 0001234 ')]).valeur, '0001234');
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q2', '123456')]), null);
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q2', '12345678')]), null);
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q2', '')]), null);
    assert.strictEqual(R.referenceGnr([rel('2026-12-19', 'fin_q2', null), rel('2026-12-17', 'fin_q2', '0000009')]).valeur, '0000009');
    assert.strictEqual(String(Number('0001234')).padStart(7, '0'), '0001234'); });
  ep('G3 la page lit la référence GNR dans les fins de quart enregistrées, la supprime d\'abord, ne la prend jamais d\'une constante', () => {
    const h = S.page; assert.ok(/delete precedents\[D\.CLE_GNR\]/.test(h) && /\.in\('moment', R\.MOMENTS_FIN\)/.test(h) && /\.eq\('carburant_index_valeurs\.produit', 'GNR'\)/.test(h) && /R\.referenceGnr\(/.test(h) && /precedents\[D\.CLE_GNR\] = Number\(ref\.valeur\)/.test(h)); });
  ep('G3 une référence GNR ancienne force la saisie complète, comme les autres compteurs', () =>
    assert.ok(/!\(k === D\.CLE_GNR && refGnrAncienne\)/.test(S.page) && /refGnrAncienne = R\.estDebut\(moment\) && R\.referenceAncienne\(ref\.date, date, moment\)/.test(S.page)));

  // 4. Premier relevé : sept chiffres
  ep('G4 sans référence, le début de quart exige les 7 chiffres : 2 chiffres, 6 chiffres, vide refusés', () => {
    ['', '12', '123456', '00 12'].forEach(s => { const r = R.evaluerDebut(null, R.nettoyerSaisie(s)); assert.strictEqual(r.ok, false, 'saisie « ' + s + ' »'); assert.strictEqual(r.raison, 'SEPT_CHIFFRES_REQUIS'); }); });
  ep('G4 sans référence, 7 chiffres acceptés, espaces et zéros de tête compris', () => {
    const a = R.evaluerDebut(null, R.nettoyerSaisie(' 000 1234 ')); assert.ok(a.ok && a.valeurSept === '0001234' && a.statut === 'indisponible');
    const b = R.evaluerDebut(undefined, '0000000'); assert.ok(b.ok && b.valeurSept === '0000000'); });
  ep('G4 avec une référence, le contrôle rapide à 2 chiffres reste possible (autres compteurs inchangés)', () =>
    assert.strictEqual(R.evaluerDebut('0001234', '34').statut, 'confirmee_deux_chiffres'));
  ep('G4 la phrase du premier relevé explique l\'absence de référence, et la page l\'affiche pour le GNR seul, sans constante', () => {
    assert.ok(/Premier relevé du GNR/.test(R.PHRASE_PREMIER_RELEVE_GNR) && /7 chiffres/.test(R.PHRASE_PREMIER_RELEVE_GNR) && !/[—–]/.test(R.PHRASE_PREMIER_RELEVE_GNR));
    assert.ok((S.page.match(/k === D\.CLE_GNR \? R\.PHRASE_PREMIER_RELEVE_GNR/g) || []).length === 2); });

  // 5. Complétude
  const valeurs = (recopiees) => { const v = {}; R.ordreRecopieDecenium().forEach(l => { const k = `${l.pompe}-${l.produit}`; v[k] = { id: k, recopiee: recopiees.indexOf(k) >= 0 || recopiees === 'tout' }; }); return v; };
  ep('G5 la complétude exige les neuf lignes, GNR comprise', () => {
    assert.strictEqual(R.recopieComplete(valeurs('tout')), true);
    const huit = valeurs('tout'); huit['5-GNR'].recopiee = false; assert.strictEqual(R.recopieComplete(huit), false);
    const sansGnr = valeurs('tout'); delete sansGnr['5-GNR']; assert.strictEqual(R.recopieComplete(sansGnr), false);
    const sansUne = valeurs('tout'); sansUne['3-GO'].recopiee = false; assert.strictEqual(R.recopieComplete(sansUne), false);
    assert.strictEqual(R.recopieComplete({}), false); assert.strictEqual(R.recopieComplete(null), false); });
  ep('G5 la page calcule la complétude par le module, sans écarter le GNR', () => {
    const h = S.page; assert.ok(/const tous = R\.recopieComplete\(serveur\.valeurs, D\);/.test(h) && !/produit !== 'GNR'/.test(h));
    assert.ok(/const complet = D\.POMPES\.every\(p => D\.ORDRE_PHYSIQUE\[p\]\.every\(pr => serveur\.valeurs\[`\$\{p\}-\$\{pr\}`\]\)\)/.test(h)); });

  // 6. La constante a disparu
  ep('G6 ni GNR_INDEX_REFERENCE, ni le chiffre figé, ni la pastille « hors service » dans aucun fichier servi', () => {
    const fichiers = fs.readdirSync(__dirname).filter(f => /\.(html|js)$/.test(f) && !/^test_/.test(f));
    const dans = fichiers.filter(f => f === 'nexus-releves-piste.js' ? /GNR_INDEX_REFERENCE|1191213/.test(S.mod) : f === 'NEXUS-Releves-Piste-v1.html' ? /GNR_INDEX_REFERENCE|1191213|hors service · référence/.test(S.page) : /GNR_INDEX_REFERENCE|1191213/.test(lire(f)));
    assert.deepStrictEqual(dans, []); assert.ok(fichiers.length > 50); assert.strictEqual(R.GNR_INDEX_REFERENCE, undefined); });

  // 7. Retenue d'appui
  ep('G7 une réécriture venue du serveur pendant un appui attend le relâchement (60 ms après), puis se joue une fois', () => {
    const r = retenue(S.page); r.ecouteurs.pointerdown(); r.rendreSiLibre(); r.rendreSiLibre(); assert.strictEqual(r.rendus(), 0);
    r.ecouteurs.pointerup(); r.avancer(30); assert.strictEqual(r.rendus(), 0); r.avancer(40); assert.strictEqual(r.rendus(), 1); });
  ep('G7 sans appui, la réécriture est immédiate ; un geste annulé (défilement) rend la main ; un appui jamais relâché la rend après 5 s', () => {
    const a = retenue(S.page); a.rendreSiLibre(); assert.strictEqual(a.rendus(), 1);
    const b = retenue(S.page); b.ecouteurs.pointerdown(); b.rendreSiLibre(); b.ecouteurs.pointercancel(); b.avancer(70); assert.strictEqual(b.rendus(), 1);
    const c = retenue(S.page); c.ecouteurs.pointerdown(); c.rendreSiLibre(); c.avancer(4900); assert.strictEqual(c.rendus(), 0); c.avancer(200); assert.strictEqual(c.rendus(), 1);
    const d = retenue(S.page); d.ecouteurs.pointerdown(); d.ecouteurs.pointerup(); d.avancer(70); d.rendreSiLibre(); assert.strictEqual(d.rendus(), 1); });
  ep('G7 les écouteurs d\'appui ne réécrivent jamais l\'écran, et les réponses du serveur (coche, tout sélectionner) passent par la retenue', () => {
    const h = S.page; const a = h.indexOf("  // ---- RETENUE D'APPUI"), b = h.indexOf("  // ---- FIN DE LA RETENUE D'APPUI ----");
    const ecoutes = (h.slice(a, b).match(/document\.addEventListener\('([a-z]+)'/g) || []).map(x => x.split("'")[1]).sort().join();
    assert.strictEqual(ecoutes, 'pointercancel,pointerdown,pointerup');
    assert.ok(!/document\.addEventListener\('pointerdown', \(\) => \{[^}]*\brendre\(\)/.test(h.slice(a, b)));
    assert.ok(/await chargerValeursServeur\(\); rendreSiLibre\(\); return;\s*\}\s*if \(a === 'jcamera'\)/.test(h) && /await chargerValeursServeur\(\); rendreSiLibre\(\);\s*\}\s*\}\);/.test(h)); });

  // 9. Recopie du GNR sur 7 chiffres (capture Decenium : « 1 GNR » porte 7 chiffres, SP et GO 6)
  ep('G9 le GNR reste sur 7 chiffres, zéros de tête compris, sans troncature ; la valeur de recopie est la valeur lue', () => {
    ['0000000', '0001234', '1191213', '0123456', '9999999'].forEach(v => { const c = plat(R.convertirSeptVersSix(v, '5-GNR'));
      assert.deepStrictEqual(c, { valeurDecenium: v, troncatureSansPerte: true, chiffreRetire: null, chiffres: 7 }); }); });
  ep('G9 SP et GO restent sur 6 chiffres, avec ou sans clé, y compris à la pompe 1', () => {
    ['1-SP', '1-GO', '2-SP', '4-GO'].forEach(k => { const c = R.convertirSeptVersSix('0123456', k); assert.strictEqual(c.valeurDecenium, '123456'); assert.strictEqual(c.chiffres, 6); assert.strictEqual(c.troncatureSansPerte, true); });
    const d = R.convertirSeptVersSix('1234567'); assert.strictEqual(d.valeurDecenium, '234567'); assert.strictEqual(d.troncatureSansPerte, false); assert.strictEqual(d.chiffres, 6);
    assert.strictEqual(R.convertirSeptVersSix('1234567', '5-SP').valeurDecenium, '234567'); });
  ep('G9 un GNR à 6 ou 8 chiffres, vide ou avec lettres n\'est jamais converti (refusé)', () => {
    ['123456', '12345678', '', 'abcdefg', ' 123456'].forEach(v => assert.strictEqual(R.convertirSeptVersSix(v, '5-GNR'), null));
    assert.strictEqual(R.estSeptChiffres('123456'), false); });
  ep('G9 la page convertit toujours avec la clé du compteur (envoi, correction tracée, aide à la saisie, recopie)', () => {
    const h = S.page; assert.strictEqual((h.match(/R\.convertirSeptVersSix\(/g) || []).length, 4);
    assert.strictEqual((h.match(/R\.convertirSeptVersSix\([^)]*, k, D\)/g) || []).length, 4);
    assert.ok(/valeur_decenium: c\.valeurDecenium, troncature_sans_perte: c\.troncatureSansPerte/.test(h) && /p_nouvelle_valeur_decenium: c\.valeurDecenium, p_troncature_sans_perte: c\.troncatureSansPerte/.test(h));
    assert.ok(/Decenium \(\$\{c\.chiffres\} chiffres\)/.test(h) && /recopiez les 7 chiffres/.test(h)); });
  ep('G9 le sous-titre de la recopie est celui de Guardian ; l\'ancien ne revient pas', () => {
    assert.ok(/Ordre Decenium : \$\{esc\(D\.ORDRE_DECENIUM\.map\(k => window\.NexusPompesConfiguration\.libelleLigneDecenium\(k, D\)\)\.join\(', '\)\)\}\. La coche/.test(S.page));
    assert.ok(!/pour chaque pompe, SP puis GO, puis GNR/.test(S.page)); });

  // 8. Contraste et version
  const hexDe = (nom) => (S.page.match(new RegExp('--' + nom + ':(#[0-9A-Fa-f]{6})')) || [])[1];
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rapport = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  ep('G8 le texte « GNR » d\'au moins 4,5 contre 1 sur les fonds de la page ; le bouton secondaire aussi ; les hex restent dans :root', () => {
    const jeton = (S.page.match(/\.p-gnr\{color:var\(--([a-z-]+)\)\}/) || [])[1]; const c = jeton && hexDe(jeton);
    assert.ok(c); ['bg', 'panel', 'raised'].forEach(f => assert.ok(rapport(c, hexDe(f)) >= 4.5, 'GNR sur ' + f));
    const b2 = (S.page.match(/\.btn2\{background:var\(--([a-z-]+)\);color:var\(--([a-z-]+)\)/) || []); assert.ok(rapport(hexDe(b2[2]), hexDe(b2[1])) >= 4.5);
    const horsRoot = S.page.replace(/:root\{[^}]*\}/g, ''); const ajoutes = (horsRoot.match(/\.p-gnr\{[^}]*\}/) || [''])[0]; assert.ok(!/#[0-9a-fA-F]{3,8}/.test(ajoutes)); });
  ep('G8 en Jour, le texte « GNR » est d\'au moins 4,5 contre 1 sur les fonds Jour de nexus-theme.js (valeur déclarée dans la page)', () => {
    const T = require('./nexus-theme.js'); const J = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT);
    const c = (S.page.match(/:root\[data-theme="jour"\]\{--gnr-texte:(#[0-9A-Fa-f]{6})\}/) || [])[1]; assert.ok(c);
    ['--bg', '--panel', '--raised'].forEach(f => assert.ok(rapport(c, J[f]) >= 4.5, 'GNR Jour sur ' + f)); });
  ep('G8 ?v= du module relevé sur les deux pages qui le chargent, à la même valeur', () => {
    const v = h => (h.match(/nexus-releves-piste\.js\?v=([0-9A-Za-z-]+)/) || [])[1];
    assert.ok(v(S.page) && v(S.page) === v(S.app) && v(S.page) !== '20261013-2212'); });
  return E;
}

async function jouer(S) { const rouges = []; for (const [nom, f] of epreuves(S)) { try { await f(); } catch (e) { rouges.push(nom); } } return rouges; }
(async () => {
  const vertes = await jouer(SRC);
  const nbEp = epreuves(SRC).length;
  if (vertes.length) { echecs.push('épreuves rouges sur les sources : ' + vertes.join(' | ')); console.log('ÉCHEC ' + vertes.join('\n  ')); }
  else console.log('OK ' + nbEp + ' épreuves vertes sur les sources');
  const mut = async (nom, fichier, de, vers, attendu) => {
    if (de instanceof RegExp ? !de.test(SRC[fichier]) : SRC[fichier].indexOf(de) < 0) { echecs.push('ancre absente : ' + nom); console.log('ÉCHEC ancre du mutant « ' + nom + ' » absente'); return; }
    const S = Object.assign({}, SRC); S[fichier] = SRC[fichier].replace(de, vers);
    let rouges; try { rouges = await jouer(S); } catch (e) { rouges = ['(exception)']; }
    nMut++;
    if (!(rouges.length > 0 && (!attendu || rouges.some(r => r.startsWith(attendu))))) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom + '  [' + rouges[0].slice(0, 50) + ']');
  };
  // 1 : pompe 5
  await mut('G1 la pompe 5 est retirée de la saisie', 'mod', "5: ['GNR'],\n  };\n  const POMPES = [1, 2, 3, 4, 5];", "};\n  const POMPES = [1, 2, 3, 4];", 'G1');
  await mut('G1 la pompe 5 est dans la saisie mais pas dans la liste des pompes', 'mod', 'const POMPES = [1, 2, 3, 4, 5];', 'const POMPES = [1, 2, 3, 4];', 'G1');
  await mut('G1 la pompe 5 porte aussi SP et GO', 'mod', "5: ['GNR'],", "5: ['GNR', 'SP'],", 'G1');
  await mut('G1 la saisie s\'arrête à la pompe 4 (bouton suivant)', 'page', "pompe < DERNIERE_POMPE ? 'Pompe suivante'", "pompe < 4 ? 'Pompe suivante'", 'G1');
  await mut('G1 le titre dit « sur 4 »', 'page', 'Pompe ${pompe} sur ${DERNIERE_POMPE}', 'Pompe ${pompe} sur 4', 'G1');
  await mut('G1 l\'envoi au serveur s\'arrête à la pompe 4', 'page', 'synchroniser(jusqua = DERNIERE_POMPE)', 'synchroniser(jusqua = 4)', 'G1');
  await mut('G1 le GNR prend la couleur du SP dans la saisie', 'page', "<label for=\"i${k}\"><span class=\"p-${pr.toLowerCase()}\">", "<label for=\"i${k}\"><span class=\"${pr === 'GO' ? 'p-go' : 'p-sp'}\">", 'G1');
  // 2 : recopie
  await mut('G2 le GNR est recopié en dernier', 'mod', "['1-SP', '1-GO', CLE_GNR, '2-SP', '2-GO', '3-SP', '3-GO', '4-SP', '4-GO']", "['1-SP', '1-GO', '2-SP', '2-GO', '3-SP', '3-GO', '4-SP', '4-GO', CLE_GNR]", 'G2');
  await mut('G2 le GNR est recopié en deuxième position', 'mod', "['1-SP', '1-GO', CLE_GNR, '2-SP',", "['1-SP', CLE_GNR, '1-GO', '2-SP',", 'G2');
  await mut('G2 le GNR est recopié avant 1 SP', 'mod', "['1-SP', '1-GO', CLE_GNR, '2-SP',", "[CLE_GNR, '1-SP', '1-GO', '2-SP',", 'G2');
  await mut('G2 le libellé perd la ligne « 1 GNR »', 'mod', "{ [CLE_GNR]: '1 GNR' }", "{ [CLE_GNR]: '5 GNR' }", 'G2');
  await mut('G2 le libellé perd la pompe 5', 'mod', "`Pompe ${ligne.pompe} · ${ligne.produit} → Decenium ligne ${l}`", "`${ligne.produit} → Decenium ligne ${l}`", 'G2');
  await mut('G2 la page n\'affiche pas le libellé du GNR', 'page', '${rep ? `<div class="conv">${esc(rep)}</div>` : \'\'}', "${''}", 'G2');
  // 3 : référence
  await mut('G3 la référence prend la plus ancienne', 'mod', 'if (!meilleur || cle > meilleur.cle)', 'if (!meilleur || cle < meilleur.cle)', 'G3');
  await mut('G3 un début de quart sert de référence', 'mod', 'if (!r || MOMENTS_FIN.indexOf(r.moment) < 0) return;', 'if (!r) return;', 'G3');
  await mut('G3 la fin de Q1 passe avant la fin de Q2 du même jour', 'mod', "r.moment === 'fin_q2' ? '2' : '1'", "r.moment === 'fin_q2' ? '1' : '2'", 'G3');
  await mut('G3 une valeur de 6 chiffres sert de référence', 'mod', '.filter(estSeptChiffres)[0]', '.filter(x => x.length >= 6)[0]', 'G3');
  await mut('G3 les espaces ne sont pas retirés', 'mod', '.map(x => String(x.valeur_sept_chiffres == null ? \'\' : x.valeur_sept_chiffres).trim())', '.map(x => String(x.valeur_sept_chiffres == null ? \'\' : x.valeur_sept_chiffres))', 'G3');
  await mut('G3 une constante revient sans fin de quart GNR', 'mod', 'return meilleur ? { valeur: meilleur.valeur, date: meilleur.date, moment: meilleur.moment } : null;', "return meilleur ? { valeur: meilleur.valeur, date: meilleur.date, moment: meilleur.moment } : { valeur: '1191213', date: null, moment: null };", 'G3');
  await mut('G3 la page garde une ancienne référence GNR', 'page', 'delete precedents[D.CLE_GNR];', '', 'G3');
  await mut('G3 la page lit aussi les débuts de quart', 'page', ".in('moment', R.MOMENTS_FIN)", ".in('moment', R.MOMENTS)", 'G3');
  await mut('G3 une référence GNR ancienne reste en contrôle rapide', 'page', ' && !(k === D.CLE_GNR && refGnrAncienne)', '', 'G3');
  // 4 : premier relevé
  await mut('G4 sans référence, 2 chiffres suffisent', 'mod', 'if (!estSeptChiffres(reference)) {', 'if (false) {', 'G4');
  await mut('G4 sans référence, 6 chiffres suffisent', 'mod', "return estSeptChiffres(s)\n        ? { statut: 'indisponible'", "return s.length >= 6\n        ? { statut: 'indisponible'", 'G4');
  await mut('G4 la phrase du premier relevé disparaît', 'mod', "Premier relevé du GNR : il n\\'y a pas encore de référence. Saisissez", "Saisissez", 'G4');
  await mut('G4 la page n\'explique pas le premier relevé (début)', 'page', "k === D.CLE_GNR ? R.PHRASE_PREMIER_RELEVE_GNR : 'Référence indisponible", "false ? '' : 'Référence indisponible", 'G4');
  // 5 : complétude
  await mut('G5 la complétude ignore le GNR (module)', 'mod', 'return ordreRecopieDecenium(disp).every(l =>', "return ordreRecopieDecenium(disp).filter(l => l.produit !== 'GNR').every(l =>", 'G5');
  await mut('G5 la page ignore le GNR dans la complétude', 'page', 'const tous = R.recopieComplete(serveur.valeurs, D);', "const tous = R.ordreRecopieDecenium().filter(l => l.produit !== 'GNR').every(l => serveur.valeurs[`${l.pompe}-${l.produit}`] && serveur.valeurs[`${l.pompe}-${l.produit}`].recopiee);", 'G5');
  await mut('G5 la validation n\'attend pas le GNR', 'page', 'const complet = D.POMPES.every(p => D.ORDRE_PHYSIQUE[p].every(pr => serveur.valeurs[`${p}-${pr}`]));', 'const complet = D.POMPES.every(p => D.ORDRE_PHYSIQUE[p].every(pr => pr === \'GNR\' || serveur.valeurs[`${p}-${pr}`]));', 'G5');
  // 6 : constante
  await mut('G6 la constante revient dans le module', 'mod', "  const MOMENTS = [", "  const GNR_INDEX_REFERENCE = 1191213;\n  const MOMENTS = [", 'G6');
  await mut('G6 la pastille « hors service » revient dans la page', 'page', "const tous = R.recopieComplete", "const pastilleHS = 'hors service · référence'; const tous = R.recopieComplete", 'G6');
  await mut('G6 le chiffre figé revient dans la page', 'page', 'let DERNIERE_POMPE', "const gnrFige = 1191213; let DERNIERE_POMPE", 'G6');
  // 7 : retenue
  await mut('G7 la réécriture ne tient pas compte de l\'appui', 'page', 'if (appuiEnCours) { rendreEnAttente = true; return; }', '', 'G7');
  await mut('G7 la réécriture en attente n\'est jamais jouée', 'page', 'if (rendreEnAttente) { rendreEnAttente = false; rendre(); }', '', 'G7');
  await mut('G7 le geste annulé ne rend pas la main', 'page', "  document.addEventListener('pointercancel', () => { clearTimeout(minuterieAppui); minuterieAppui = setTimeout(lacherAppui, 60); });\n", '', 'G7');
  await mut('G7 la réécriture est jouée dès le relâchement, avant le clic', 'page', "minuterieAppui = setTimeout(lacherAppui, 60); });\n  document.addEventListener('pointercancel'", "minuterieAppui = setTimeout(lacherAppui, 0); lacherAppui(); });\n  document.addEventListener('pointercancel'", 'G7');
  await mut('G7 la coche réécrit l\'écran sans retenue', 'page', "await chargerValeursServeur(); rendreSiLibre();\n    }\n  });", "await chargerValeursServeur(); rendre();\n    }\n  });", 'G7');
  await mut('G7 « Tout sélectionner » réécrit l\'écran sans retenue', 'page', "await chargerValeursServeur(); rendreSiLibre(); return;\n    }\n    if (a === 'jcamera')", "await chargerValeursServeur(); rendre(); return;\n    }\n    if (a === 'jcamera')", 'G7');
  await mut('G7 l\'appui lui-même réécrit l\'écran', 'page', "document.addEventListener('pointerdown', () => { appuiEnCours = true;", "document.addEventListener('pointerdown', () => { rendre(); appuiEnCours = true;", 'G7');
  // 8 : contraste, version
  await mut('G8 le GNR reprend l\'ancienne couleur sombre', 'page', '.p-gnr{color:var(--gnr-texte)}', '.p-gnr{color:var(--gnr)}', 'G8');
  await mut('G8 le texte du GNR est trop pâle', 'page', '--gnr-texte:#E8836A', '--gnr-texte:#6A3A30', 'G8');
  await mut('G8 une couleur écrite en dur dans la règle du GNR', 'page', '.p-gnr{color:var(--gnr-texte)}', '.p-gnr{color:#E8836A}', 'G8');
  await mut('G8 la page de l\'accueil garde l\'ancien ?v=', 'app', /nexus-releves-piste\.js\?v=[0-9A-Za-z-]+/, 'nexus-releves-piste.js?v=20261013-2212', 'G8');
  await mut('G8 le GNR est trop pâle en Jour', 'page', ':root[data-theme="jour"]{--gnr-texte:#B91C1C}', ':root[data-theme="jour"]{--gnr-texte:#F0A8A8}', 'G8');
  await mut('G8 le jeton du GNR n\'a pas de valeur Jour', 'page', ':root[data-theme="jour"]{--gnr-texte:#B91C1C}', '', 'G8');
  await mut('G9 la troncature s\'applique au GNR', 'mod', 'if (chiffres >= 7) return', 'if (false) return', 'G9');
  await mut('G9 le GNR garde 7 chiffres mais perd ses zéros de tête', 'mod', 'valeurDecenium: sept, troncatureSansPerte: true, chiffreRetire: null, chiffres: 7', "valeurDecenium: String(Number(sept)), troncatureSansPerte: true, chiffreRetire: null, chiffres: 7", 'G9');
  await mut('G9 le GNR est tronqué à 6 chiffres par un second chemin', 'mod', 'valeurDecenium: sept, troncatureSansPerte: true, chiffreRetire: null, chiffres: 7', 'valeurDecenium: sept.slice(1), troncatureSansPerte: true, chiffreRetire: null, chiffres: 7', 'G9');
  await mut('G9 SP et GO passent aussi sur 7 chiffres', 'mod', 'if (chiffres >= 7) return', 'if (cle) return', 'G9');
  await mut('G9 un GNR à 6 chiffres est accepté', 'mod', 'if (!estSeptChiffres(sept)) return null;\n    const chiffres', 'if (!/^[0-9]{6,7}$/.test(sept)) return null;\n    const chiffres', 'G9');
  await mut('G9 l\'envoi initial convertit sans la clé du compteur', 'page', "const c = R.convertirSeptVersSix(saisies[k], k, D);\n        const ligne", "const c = R.convertirSeptVersSix(saisies[k]);\n        const ligne", 'G9');
  await mut('G9 la correction tracée convertit sans la clé', 'page', "const c = R.convertirSeptVersSix(saisies[k], k, D);\n    const { error }", "const c = R.convertirSeptVersSix(saisies[k]);\n    const { error }", 'G9');
  await mut('G9 la recopie affiche le GNR sur 6 chiffres', 'page', "R.convertirSeptVersSix(v.valeur_sept_chiffres, k, D)", "R.convertirSeptVersSix(v.valeur_sept_chiffres)", 'G9');
  await mut('G9 l\'aide à la saisie dit 6 chiffres pour le GNR', 'page', "R.convertirSeptVersSix(v, k, D);\n      bloc +=", "R.convertirSeptVersSix(v);\n      bloc +=", 'G9');
  await mut('G9 l\'ancien sous-titre revient', 'page', 'Ordre Decenium : ${esc(D.ORDRE_DECENIUM.map(k => window.NexusPompesConfiguration.libelleLigneDecenium(k, D)).join(\', \'))}.', 'Ordre Decenium : pour chaque pompe, SP puis GO, puis GNR.', 'G9');
  await mut('G9 le sous-titre oublie la pompe 5', 'page', '${esc(D.ORDRE_DECENIUM.map(k => window.NexusPompesConfiguration.libelleLigneDecenium(k, D)).join(\', \'))}', '${esc(D.ORDRE_DECENIUM.map(k => k).join(\', \'))}', 'G9');
  console.log((echecs.length ? 'ÉCHEC ' : 'OK ') + nbEp + ' épreuves, ' + nMut + ' mutants');
  if (echecs.length) { echecs.forEach(e => console.log(' - ' + e)); process.exit(1); }
})();
