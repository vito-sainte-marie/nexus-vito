// Maquette Journal, refonte (Guardian 8093917967, 8094031911, revue 8094440777, 26/12/2026) : lecture statique du fichier HTML.
// Ce n'est PAS un rendu : aucune apparence n'est jugée ici, seulement ce qui se calcule sur le texte et la feuille de style.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
function garde(nom, src, regle, litteral, remplacement) {
  t(nom, () => {
    assert.ok(regle(src), 'la garde doit passer sur la source');
    assert.ok(src.indexOf(litteral) >= 0, 'littéral introuvable : ' + litteral);
    assert.ok(!regle(src.replace(litteral, remplacement)), 'la garde doit rougir sur la source mutée');
  });
}
const H = fs.readFileSync(path.join(__dirname, 'docs/conception/maquettes/journal-refonte-2026-12-26.html'), 'utf8');
const nu = s => s.replace(/base64,[A-Za-z0-9+\/=]+/g, '');
const css = s => s.slice(s.indexOf('<style>'), s.indexOf('</style>'));
const corps = s => s.slice(s.indexOf('</style>'));
function cadre(src, etiq) {
  const j = src.indexOf('<span class="etiq">' + etiq + '</span>');
  assert.ok(j > 0, 'cadre ' + etiq);
  return src.slice(src.lastIndexOf('<div class="cadre th', j), j);
}
function synthese(src, etiq) {
  const c = cadre(src, etiq || 'Jour 390'); const s = c.slice(c.indexOf('<div class="synth">'), c.indexOf('<div class="puces">'));
  const o = {};
  (s.match(/<span class="lb">[^<]*<\/span><span class="chiffre">[^<]*<\/span>/g) || []).forEach(l => { const m = l.match(/lb">([^<]*)<.*chiffre">([^<]*)</); o[m[1]] = m[2]; });
  return o;
}
function puces(src, etiq) {
  const c = cadre(src, etiq || 'Jour 390'); const o = {};
  (c.match(/<a class="puce[^"]*" href="#">[^<]*<span class="n">[^<]*<\/span><\/a>/g) || []).forEach(p => { const m = p.match(/href="#">([^<]*?) <span class="n">([^<]*)</); o[m[1]] = m[2]; });
  return o;
}
function nbEvenements(src, cat, etiq) { return (cadre(src, etiq || 'Jour 390').match(new RegExp('<span class="c">' + cat + '</span>', 'g')) || []).length; }

t('fichier autonome : aucune image liée, aucun script, aucune adresse', () => {
  assert.ok(!/<img\b|<script|<link\b|@import|https?:\/\/|src=/.test(H));
  assert.ok(!/url\((?!data:image\/webp;base64,)/.test(H), 'url non embarquée');
});
t('bandeau embarqué : quatre images (Jour et Nuit, 800 et 1200)', () => {
  assert.strictEqual((H.match(/--ban:url\(data:image\/webp;base64,/g) || []).length, 4);
});
t('repli : le cadre « Bandeau absent » n\'a pas d\'image et garde le fond du panneau', () => {
  assert.ok(cadre(H, 'Bandeau absent').includes('class="eh sans-ban"'));
  assert.ok(/\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(H)));
  assert.ok(/\.eh\{position:relative;background:var\(--t-panel\)/.test(css(H)));
});
t('titre : au plus 50 % de la largeur, image calée à droite, ratio 3 pour 1', () => {
  assert.ok(/\.eh \.corps\{[^}]*max-width:50%/.test(css(H)));
  assert.ok(/\.eh \.ph\{[^}]*background-position:100% 50%/.test(css(H)));
  assert.ok(/aspect-ratio:3\/1/.test(css(H)));
});
t('sous 360 px (cadres 320) : le sous-titre quitte le bandeau et passe dessous', () => {
  assert.ok(/\.m320 \.sstitre\.in\{display:none\}/.test(css(H)));
  assert.ok(/\.m320 \.sstitre\.sous\{display:block/.test(css(H)));
  assert.ok(/\.sstitre\.sous\{display:none\}/.test(css(H)), 'masqué par défaut');
  const c = cadre(H, 'Jour 320');
  assert.ok(c.indexOf('class="sstitre sous"') > c.indexOf('</header>'), 'sous-titre hors de l\'en-tête');
  assert.ok(c.indexOf('class="sstitre in"') < c.indexOf('</header>'));
});
t('cadres : Jour et Nuit à 320, 390 et 1280, et dix états', () => {
  ['Jour 320', 'Nuit 320', 'Jour 390', 'Nuit 390', 'Jour 1280', 'Nuit 1280'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
  ['Chargement', 'Jour sans fait', 'Filtre Pointages', 'Filtre Missions, catégorie vide', 'Jour passé', 'Limite des 90 jours', 'Source en erreur', 'Fuseau introuvable', 'Comptes désactivé et inconnu', 'Bandeau absent'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
});
t('synthèse : quatre lignes en lecture seule, chaque chiffre égale le nombre de faits listés, aucun total', () => {
  const s = synthese(H);
  assert.deepStrictEqual(Object.keys(s), ['Décisions', 'Missions', 'Pointages', 'Signaux traités']);
  assert.strictEqual(Number(s['Décisions']), nbEvenements(H, 'Décision'));
  assert.strictEqual(Number(s['Missions']), nbEvenements(H, 'Mission'));
  assert.strictEqual(Number(s['Pointages']), nbEvenements(H, 'Pointage'));
  assert.strictEqual(Number(s['Signaux traités']), nbEvenements(H, 'Signal traité'));
  assert.ok(!/<a class="lg1|\.lg1 \.ch\b|\.lg1\.sel/.test(corps(H) + css(H)), 'lignes de synthèse cliquables');
  assert.ok(!/Total|Valeur décidée/.test(corps(H)));
});
t('une seule commande de filtre : cinq puces avec leur chiffre, égaux à la synthèse', () => {
  ['Jour 390', 'Jour 320', 'Nuit 390', 'Jour 1280'].forEach(e => {
    const p = puces(H, e), s = synthese(H, e);
    assert.deepStrictEqual(Object.keys(p), ['Tout', 'Décisions', 'Missions', 'Pointages', 'Signaux traités'], e);
    ['Décisions', 'Missions', 'Pointages', 'Signaux traités'].forEach(k => assert.strictEqual(p[k], s[k], e + ' ' + k));
    assert.strictEqual(Number(p['Tout']), ['Décisions', 'Missions', 'Pointages', 'Signaux traités'].reduce((a, k) => a + Number(s[k]), 0), e + ' Tout');
  });
  assert.deepStrictEqual(puces(H), { Tout: '10', Décisions: '2', Missions: '2', Pointages: '4', 'Signaux traités': '2' });
});
t('puces : passent à la ligne, aucun défilement horizontal, cibles de 44 px', () => {
  assert.ok(/\.puces\{display:flex;flex-wrap:wrap/.test(css(H)));
  assert.ok(!/overflow-x:auto|overflow-x:scroll/.test(css(H)));
  assert.ok(/\.puce\{[^}]*min-height:44px/.test(css(H)));
});
t('chiffres en Plex Mono, tabulaires', () => {
  assert.ok(/\.lg1 \.chiffre\{font:600 16px var\(--t-mono\);font-variant-numeric:tabular-nums/.test(css(H)));
  assert.ok(/\.puce \.n\{font:600 13px var\(--t-mono\)/.test(css(H)));
});
t('navigation par jour sur une ligne : flèches de 44 px, date flexible, forme courte sous 360 px', () => {
  assert.ok(/\.nav \.fl\{flex:0 0 44px;width:44px;height:44px/.test(css(H)));
  assert.ok(/\.nav \.dt\{flex:1;min-width:0;height:44px/.test(css(H)));
  assert.ok(/\.nav\{display:flex;align-items:center/.test(css(H)) && !/\.nav\{[^}]*flex-wrap/.test(css(H)));
  assert.ok(/\.m320 \.nav \.dt \.long\{display:none\}/.test(css(H)) && /\.m320 \.nav \.dt \.court\{display:inline\}/.test(css(H)));
  const c = cadre(H, 'Jour 320');
  assert.ok(c.includes('<span class="long">Samedi 26 décembre</span><span class="court">Sam. 26 déc.</span>'));
  assert.ok(/<div class="rel">Aujourd'hui<\/div>/.test(c), '« Aujourd\'hui » sous la date');
});
t('la ligne de station ne répète pas la date', () => {
  ['Jour 390', 'Jour 320', 'Jour 1280', 'Jour passé', 'Limite des 90 jours'].forEach(e => {
    const c = cadre(H, e);
    assert.ok(c.includes('<div class="idj">Station A</div>'), e);
    assert.ok(!/Station A ·/.test(c), e);
  });
});
t('messages exacts : jour vide, catégorie vide, source indisponible, limite des 90 jours', () => {
  assert.ok(H.includes('Aucun fait enregistré ce jour'));
  assert.ok(H.includes('Aucune mission terminée ce jour'));
  const e = cadre(H, 'Source en erreur');
  assert.ok(e.includes('<span class="lb">Pointages</span><span class="chiffre">Source indisponible</span>'));
  assert.ok(/Pointages <span class="n">indisponible<\/span>/.test(e));
  assert.ok(!/Aucun pointage/.test(e), 'jamais « aucun » pour une source en erreur');
  assert.ok(cadre(H, 'Limite des 90 jours').includes('Le Journal remonte jusqu\'au 27/09.'));
  assert.ok(H.includes('le fuseau de la station est introuvable'));
});
t('comptes : « (compte désactivé) » discret, « Compte inconnu » sans ligne, jamais « supprimé »', () => {
  const c = cadre(H, 'Comptes désactivé et inconnu');
  assert.ok(c.includes('<span class="desact">(compte désactivé)</span>'));
  assert.ok(c.includes('<b>Compte inconnu</b>'));
  assert.ok(/\.desact\{font-weight:400;color:var\(--t-mid\)/.test(css(H)));
  assert.ok(!/supprimé/i.test(nu(H).replace(/jamais « Employé supprimé »/g, '')));
});
t('valeur de décision : unité et mot « estimés »', () => {
  assert.ok(cadre(H, 'Jour 390').includes('+120 € estimés'));
  assert.ok(!/\+120 €</.test(H));
});
t('aide discrète : la phrase sur le Journal, aucun bloc Conseiller', () => {
  assert.ok(H.includes('Le Journal n\'analyse rien et ne juge rien.'));
  assert.ok(!/conseiller/i.test(corps(H).replace(/Bloc C \(Conseiller\) écarté/, '')));
});
t('un seul ordre : du plus récent au plus ancien, dans tous les cadres', () => {
  assert.ok(!/Du matin au soir/.test(H));
  ['Jour 390', 'Jour passé', 'Limite des 90 jours', 'Jour 1280'].forEach(e => assert.ok(cadre(H, e).includes('Du plus récent au plus ancien'), e));
  const c = cadre(H, 'Jour passé'); const h = (c.match(/<span class="h">(\d\d:\d\d)<\/span>/g) || []).map(x => x.slice(-12, -7));
  assert.deepStrictEqual(h, h.slice().sort().reverse());
});
t('règles de vocabulaire : ni tiret cadratin, ni espace insécable, ni emoji, ni capitales forcées', () => {
  assert.ok(!/—|\u00A0|\u202F/.test(nu(H)));
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(nu(H)));
  assert.ok(!/text-transform:uppercase/.test(css(H)));
});
t('données fictives : aucun nom réel de station ou d\'employé', () => {
  assert.ok(!/Sainte-Marie|ViTO|Vito|Decenium/i.test(nu(H)));
  assert.ok(nu(H).includes('Station A') && nu(H).includes('Employé A'));
});
t('aucune couleur en dur hors des deux blocs de thème', () => {
  const sans = nu(css(H)).replace(/\.th-nuit\{[^}]*\}/, '').replace(/\.th-jour\{--t-bg[^}]*\}/, '');
  const trouve = (sans.match(/#[0-9A-Fa-f]{6}\b/g) || []).filter(c => !/^(#E8ECF0|#0F172A|#475569|#B45309|#fff)$/i.test(c));
  assert.deepStrictEqual(trouve, []);
});

// Mutants : chacun doit faire rougir la garde correspondante.
garde('mutant : un total additionne les catégories', H, c => !/Total/.test(corps(c)), '<div class="synth">', '<div class="synth"><div class="lg1"><span class="lb">Total</span></div>');
garde('mutant : une ligne de synthèse redevient cliquable', H, c => !/<a class="lg1/.test(corps(c)), '<div class="lg1"><span class="lb">Décisions', '<a class="lg1" href="#"><span class="lb">Décisions');
garde('mutant : un chiffre de puce ne correspond plus à la synthèse', H, c => { const p = puces(c), s = synthese(c); return p['Pointages'] === s['Pointages']; }, 'Pointages <span class="n">4</span>', 'Pointages <span class="n">5</span>');
garde('mutant : les puces défilent horizontalement', H, c => !/overflow-x:auto/.test(css(c)), '.puces{display:flex;flex-wrap:wrap;', '.puces{display:flex;overflow-x:auto;');
garde('mutant : les puces ne passent plus à la ligne', H, c => /\.puces\{display:flex;flex-wrap:wrap/.test(css(c)), '.puces{display:flex;flex-wrap:wrap;', '.puces{display:flex;');
garde('mutant : puce de 40 px', H, c => /\.puce\{[^}]*min-height:44px/.test(css(c)), 'gap:6px;min-height:44px;padding:0 14px', 'gap:6px;min-height:40px;padding:0 14px');
garde('mutant : image liée', H, c => !/<img\b|src=/.test(c), '<header class="eh">', '<header class="eh"><img src="assets/journal/journal-banniere-jour-800.webp">');
garde('mutant : un bandeau lié par chemin au lieu d\'être embarqué', H, c => (c.match(/--ban:url\(data:image\/webp;base64,/g) || []).length === 4, '--ban:url(data:image/webp;base64,', '--ban:url(assets/x.webp);--y:url(data:image/webp;base64,');
garde('mutant : le titre dépasse 50 %', H, c => /\.eh \.corps\{[^}]*max-width:50%/.test(css(c)), 'max-width:50%', 'max-width:56%');
garde('mutant : le sous-titre reste dans le bandeau à 320', H, c => /\.m320 \.sstitre\.in\{display:none\}/.test(css(c)), '.m320 .sstitre.in{display:none}', '');
garde('mutant : le sous-titre de dessous n\'apparaît pas à 320', H, c => /\.m320 \.sstitre\.sous\{display:block/.test(css(c)), '.m320 .sstitre.sous{display:block', '.m320 .sstitre.sous{display:none');
garde('mutant : la date longue reste à 320', H, c => /\.m320 \.nav \.dt \.long\{display:none\}/.test(css(c)), '.m320 .nav .dt .long{display:none}', '');
garde('mutant : la date perd son minimum nul', H, c => /\.nav \.dt\{flex:1;min-width:0/.test(css(c)), '.nav .dt{flex:1;min-width:0', '.nav .dt{flex:1');
garde('mutant : flèche de 40 px', H, c => /\.nav \.fl\{flex:0 0 44px;width:44px;height:44px/.test(css(c)), '.nav .fl{flex:0 0 44px;width:44px;height:44px', '.nav .fl{flex:0 0 40px;width:40px;height:40px');
garde('mutant : la navigation passe sur deux lignes', H, c => !/\.nav\{[^}]*flex-wrap/.test(css(c)), '.nav{display:flex;align-items:center', '.nav{display:flex;flex-wrap:wrap;align-items:center');
garde('mutant : la date est répétée sur la ligne de station', H, c => !/Station A ·/.test(cadre(c, 'Jour 390')), '<div class="idj">Station A</div>', '<div class="idj">Station A · samedi 26 décembre 2026</div>');
garde('mutant : « Employé supprimé »', H, c => !/supprimé/i.test(nu(c).replace(/jamais « Employé supprimé »/g, '')), '<b>Compte inconnu</b>', '<b>Employé supprimé</b>');
garde('mutant : valeur sans « estimés »', H, c => cadre(c, 'Jour 390').includes('+120 € estimés'), '+120 € estimés</span>', '+120 €</span>');
garde('mutant : source en erreur affichée « Aucun pointage »', H, c => !/Aucun pointage/.test(cadre(c, 'Source en erreur')), '<span class="chiffre">Source indisponible</span>', '<span class="chiffre">Aucun pointage</span>');
garde('mutant : deux ordres de lecture', H, c => !/Du matin au soir/.test(c), 'Du plus récent au plus ancien</div><div class="chrono"><div class="ev"><span class="h">14:10', 'Du matin au soir</div><div class="chrono"><div class="ev"><span class="h">14:10');
garde('mutant : limite sans date', H, c => cadre(c, 'Limite des 90 jours').includes('Le Journal remonte jusqu\'au 27/09.'), 'Le Journal remonte jusqu\'au 27/09.', 'Le Journal remonte à 90 jours.');
garde('mutant : emoji dans une puce', H, c => !/[\u{1F300}-\u{1FAFF}]/u.test(nu(c)), '>Missions <span', '>🏆 Missions <span');
garde('mutant : bloc Conseiller ajouté', H, c => !/conseiller/i.test(corps(c).replace(/Bloc C \(Conseiller\) écarté/, '')), '<details class="aide">', '<div class="conseiller">Conseiller</div><details class="aide">');
garde('mutant : nom réel de station', H, c => !/Vito/i.test(nu(c)), '<div class="idj">Station A</div>', '<div class="idj">Station Vito</div>');
garde('mutant : chiffres en police proportionnelle', H, c => /\.lg1 \.chiffre\{font:600 16px var\(--t-mono\)/.test(css(c)), '.lg1 .chiffre{font:600 16px var(--t-mono)', '.lg1 .chiffre{font:600 16px var(--t-sans)');
garde('mutant : repli du bandeau absent supprimé', H, c => /\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(c)), '.eh.sans-ban .ph{background-image:none}', '');
garde('mutant : tiret cadratin', H, c => !/—/.test(nu(c)), 'Le Journal remonte jusqu\'au 27/09.', 'Le Journal remonte — jusqu\'au 27/09.');
console.log(n + ' épreuves OK');
