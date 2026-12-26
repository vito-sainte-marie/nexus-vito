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
function boutons(src, etiq) {
  const c = cadre(src, etiq || 'Jour 390'); const o = [];
  const re = /<button type="button" class="puce[^"]*" aria-pressed="(true|false)"><span class="lb">([^<]*)<\/span><span class="n[^"]*">([^<]*)<\/span><\/button>/g; let m;
  while ((m = re.exec(c))) o.push({ presse: m[1], libelle: m[2], valeur: m[3] });
  return o;
}
function puces(src, etiq) { const o = {}; boutons(src, etiq).forEach(b => { o[b.libelle] = b.valeur; }); return o; }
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
t('la synthèse, ce sont les puces : aucun bloc de lignes de synthèse, aucun chiffre affiché deux fois', () => {
  assert.ok(!/class="synth"|class="lg1|\.synth\{|\.lg1/.test(H), 'bloc de synthèse en lignes');
  ['Jour 390', 'Jour 320', 'Nuit 390', 'Jour 1280'].forEach(e => {
    const c = cadre(H, e);
    assert.strictEqual((c.match(/class="n"/g) || []).length, 5, e + ' : cinq chiffres, une fois chacun');
  });
  assert.ok(!/Total|Valeur décidée/.test(corps(H)));
});
t('cinq puces avec leur chiffre : chaque catégorie égale le nombre de faits listés, Tout égale tous les faits listés', () => {
  ['Jour 390', 'Jour 320', 'Nuit 390', 'Jour 1280'].forEach(e => {
    const p = puces(H, e);
    assert.deepStrictEqual(Object.keys(p), ['Tout', 'Décisions', 'Missions', 'Pointages', 'Signaux traités'], e);
    assert.strictEqual(Number(p['Décisions']), nbEvenements(H, 'Décision', e), e);
    assert.strictEqual(Number(p['Missions']), nbEvenements(H, 'Mission', e), e);
    assert.strictEqual(Number(p['Pointages']), nbEvenements(H, 'Pointage', e), e);
    assert.strictEqual(Number(p['Signaux traités']), nbEvenements(H, 'Signal traité', e), e);
    assert.strictEqual(Number(p['Tout']), (cadre(H, e).match(/<div class="ev">/g) || []).length, e + ' Tout');
  });
  assert.deepStrictEqual(puces(H), { Tout: '10', Décisions: '2', Missions: '2', Pointages: '4', 'Signaux traités': '2' });
});
t('rectangles : colonnes égales (1fr), Tout sur toute la largeur sur téléphone, cinq colonnes sur bureau', () => {
  const c = css(H);
  assert.ok(/\.puces\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(c), 'deux colonnes égales sur téléphone');
  assert.ok(/\.puce\.tout\{grid-column:1 \/ -1\}/.test(c), 'Tout sur toute la largeur');
  assert.ok(/\.d \.puces\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)\}/.test(c), 'cinq colonnes égales sur bureau');
  assert.ok(/\.d \.puce\.tout\{grid-column:auto\}/.test(c));
  assert.ok(!/\.puces\{[^}]*\bauto\b/.test(c) && !/\.d \.puces\{[^}]*\bauto\b/.test(c), 'aucune largeur dépendant du contenu');
  assert.ok(!/overflow-x:auto|overflow-x:scroll/.test(c));
});
t('rectangles : rayon 12 px, hauteur minimale 56 px, texte qui ne déborde pas', () => {
  const c = css(H); const r = c.match(/\.puce\{[^}]*\}/)[0];
  assert.ok(/border-radius:12px/.test(r) && /min-height:56px/.test(r) && /min-width:0/.test(r), r);
  const lb = c.match(/\.puce \.lb\{[^}]*\}/)[0];
  assert.ok(/overflow-wrap:anywhere/.test(lb) && /min-width:0/.test(lb), lb);
  assert.ok(!/\.puce[^{]*\{[^}]*white-space:nowrap/.test(c), 'nowrap sur un rectangle');
});
t('rectangles : bouton à état aria-pressed sur chacun, un seul actif par cadre, style actif teinté et bordé', () => {
  ['Jour 390', 'Nuit 390', 'Jour 320', 'Nuit 320', 'Jour 1280', 'Nuit 1280', 'Filtre Pointages', 'Source en erreur'].forEach(e => {
    const b = boutons(H, e);
    assert.strictEqual(b.length, 5, e);
    assert.strictEqual(b.filter(x => x.presse === 'true').length, 1, e + ' : un seul actif');
  });
  assert.ok(!/<a class="puce/.test(H));
  assert.ok(/\.puce\[aria-pressed="true"\]\{background:color-mix\(in srgb,var\(--nbe-accent\) 14%,var\(--t-panel\)\);border-color:var\(--nbe-accent\)/.test(css(H)));
});
t('chiffres en Plex Mono, tabulaires', () => {
  assert.ok(/\.puce \.n\{font:600 20px\/1\.2 var\(--t-mono\);font-variant-numeric:tabular-nums/.test(css(H)));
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
  assert.ok(/<span class="lb">Pointages<\/span><span class="n nd">Indisponible<\/span>/.test(e));
  assert.ok(e.includes('<b>Source indisponible :</b> pointages'));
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
garde('mutant : le bloc de synthèse en lignes est réintroduit', H, c => !/class="synth"/.test(corps(c)), '<div class="puces">', '<div class="synth"><div class="lg1"><span class="lb">Décisions</span><span class="chiffre">2</span></div></div><div class="puces">');
garde('mutant : le bloc de synthèse en lignes est réintroduit', H, c => !/class="synth"/.test(corps(c)), '<div class="puces">', '<div class="synth"><div class="lg1"><span class="lb">Décisions</span><span class="chiffre">2</span></div></div><div class="puces">');
garde('mutant : un total additionne les catégories', H, c => !/Total/.test(corps(c)), '<div class="puces">', '<div class="puces"><button type="button" class="puce" aria-pressed="false"><span class="lb">Total</span><span class="n">10</span></button>');
garde('mutant : une puce de catégorie est fausse', H, c => Number(puces(c)['Pointages']) === nbEvenements(c, 'Pointage'), '<span class="lb">Pointages</span><span class="n">4</span>', '<span class="lb">Pointages</span><span class="n">5</span>');
garde('mutant : « Tout » ne correspond plus aux faits listés', H, c => Number(puces(c)['Tout']) === (cadre(c, 'Jour 390').match(/<div class="ev">/g) || []).length, '<span class="lb">Tout</span><span class="n">10</span>', '<span class="lb">Tout</span><span class="n">12</span>');
const GEO = c => /\.puces\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css(c)) && /\.d \.puces\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)\}/.test(css(c)) && !/\.puces\{[^}]*\bauto\b/.test(css(c)) && !/\.d \.puces\{[^}]*\bauto\b/.test(css(c));
garde('mutant : largeurs inégales sur téléphone (auto)', H, GEO, '.puces{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))', '.puces{display:grid;grid-template-columns:repeat(2,auto)');
garde('mutant : largeurs inégales sur bureau (auto)', H, GEO, '.d .puces{grid-template-columns:repeat(5,minmax(0,1fr))}', '.d .puces{grid-template-columns:repeat(5,auto)}');
garde('mutant : cinq colonnes à 390 et 320', H, c => /\.puces\{display:grid;grid-template-columns:repeat\(2,/.test(css(c)), '.puces{display:grid;grid-template-columns:repeat(2,', '.puces{display:grid;grid-template-columns:repeat(5,');
garde('mutant : quatre colonnes à 1280', H, c => /\.d \.puces\{grid-template-columns:repeat\(5,/.test(css(c)), '.d .puces{grid-template-columns:repeat(5,', '.d .puces{grid-template-columns:repeat(4,');
garde('mutant : « Tout » ne prend plus toute la largeur', H, c => /\.puce\.tout\{grid-column:1 \/ -1\}/.test(css(c)), '.puce.tout{grid-column:1 / -1}', '.puce.tout{grid-column:auto}');
garde('mutant : nowrap sur le libellé', H, c => !/\.puce[^{]*\{[^}]*white-space:nowrap/.test(css(c)), '.puce .lb{font:600 13px/1.3', '.puce .lb{white-space:nowrap;font:600 13px/1.3');
garde('mutant : libellé sans retour à la ligne possible', H, c => /\.puce \.lb\{[^}]*overflow-wrap:anywhere/.test(css(c)), 'overflow-wrap:anywhere}', '}');
garde('mutant : rayon faux', H, c => /\.puce\{[^}]*border-radius:12px/.test(css(c)), 'min-height:56px;padding:8px 12px;border:1px solid var(--t-line);border-radius:12px', 'min-height:56px;padding:8px 12px;border:1px solid var(--t-line);border-radius:22px');
garde('mutant : hauteur de 44 px', H, c => /\.puce\{[^}]*min-height:56px/.test(css(c)), 'min-width:0;min-height:56px', 'min-width:0;min-height:44px');
garde('mutant : aria-pressed absent', H, c => boutons(c).length === 5, '<button type="button" class="puce" aria-pressed="false"><span class="lb">Décisions', '<button type="button" class="puce"><span class="lb">Décisions');
garde('mutant : style actif retiré', H, c => /\.puce\[aria-pressed="true"\]\{background/.test(css(c)), '.puce[aria-pressed="true"]{background', '.puce[aria-pressed="x"]{background');
garde('mutant : deux rectangles actifs', H, c => boutons(c).filter(b => b.presse === 'true').length === 1, '<button type="button" class="puce" aria-pressed="false"><span class="lb">Décisions', '<button type="button" class="puce" aria-pressed="true"><span class="lb">Décisions');
garde('mutant : source en erreur affichée comme zéro', H, c => /<span class="lb">Pointages<\/span><span class="n nd">Indisponible<\/span>/.test(cadre(c, 'Source en erreur')), '<span class="lb">Pointages</span><span class="n nd">Indisponible</span>', '<span class="lb">Pointages</span><span class="n">0</span>');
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
garde('mutant : deux ordres de lecture', H, c => !/Du matin au soir/.test(c), 'Du plus récent au plus ancien</div><div class="chrono"><div class="ev"><span class="h">14:10', 'Du matin au soir</div><div class="chrono"><div class="ev"><span class="h">14:10');
garde('mutant : limite sans date', H, c => cadre(c, 'Limite des 90 jours').includes('Le Journal remonte jusqu\'au 27/09.'), 'Le Journal remonte jusqu\'au 27/09.', 'Le Journal remonte à 90 jours.');
garde('mutant : emoji dans un rectangle', H, c => !/[\u{1F300}-\u{1FAFF}]/u.test(nu(c)), '<span class="lb">Missions</span>', '<span class="lb">🏆 Missions</span>');
garde('mutant : bloc Conseiller ajouté', H, c => !/conseiller/i.test(corps(c).replace(/Bloc C \(Conseiller\) écarté/, '')), '<details class="aide">', '<div class="conseiller">Conseiller</div><details class="aide">');
garde('mutant : nom réel de station', H, c => !/Vito/i.test(nu(c)), '<div class="idj">Station A</div>', '<div class="idj">Station Vito</div>');
garde('mutant : chiffres de rectangle en police proportionnelle', H, c => /\.puce \.n\{font:600 20px\/1\.2 var\(--t-mono\)/.test(css(c)), '.puce .n{font:600 20px/1.2 var(--t-mono)', '.puce .n{font:600 20px/1.2 var(--t-sans)');
garde('mutant : repli du bandeau absent supprimé', H, c => /\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(c)), '.eh.sans-ban .ph{background-image:none}', '');
garde('mutant : tiret cadratin', H, c => !/—/.test(nu(c)), 'Le Journal remonte jusqu\'au 27/09.', 'Le Journal remonte — jusqu\'au 27/09.');
console.log(n + ' épreuves OK');
