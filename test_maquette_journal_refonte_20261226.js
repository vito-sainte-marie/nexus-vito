// Maquette Journal, refonte (Guardian 8093917967 et 8094031911, 26/12/2026) : lecture statique du fichier HTML.
// Ce n'est PAS un rendu : aucune apparence n'est jugée ici.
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
const css = s => s.slice(s.indexOf('<style>'), s.indexOf('</style>'));
const corps = s => s.slice(s.indexOf('</style>'));
function cadre(src, etiq) {
  const j = src.indexOf('<span class="etiq">' + etiq + '</span>');
  assert.ok(j > 0, 'cadre ' + etiq);
  return src.slice(src.lastIndexOf('<div class="cadre th', j), j);
}
function synthese(src) {
  const c = cadre(src, 'Jour 390'); const s = c.slice(c.indexOf('<div class="synth">'), c.indexOf('<div class="puces">'));
  const o = {};
  (s.match(/<span class="lb">[^<]*<\/span><span class="chiffre">[^<]*<\/span>/g) || []).forEach(l => { const m = l.match(/lb">([^<]*)<.*chiffre">([^<]*)</); o[m[1]] = m[2]; });
  return o;
}
function nbEvenements(src, cat) { return (cadre(src, 'Jour 390').match(new RegExp('<span class="c">' + cat + '</span>', 'g')) || []).length; }

t('fichier autonome : aucune image liée, aucun script, aucune adresse', () => {
  assert.ok(!/<img\b|<script|<link\b|@import|https?:\/\/|src=/.test(H));
  assert.ok(!/url\((?!data:image\/webp;base64,)/.test(H), 'url non embarquée');
});
t('bandeau embarqué : quatre images (Jour et Nuit, 800 et 1200)', () => {
  assert.strictEqual((H.match(/--ban:url\(data:image\/webp;base64,/g) || []).length, 4);
});
t('repli : le cadre « Bandeau absent » n\'a pas d\'image et garde le fond du panneau', () => {
  const c = cadre(H, 'Bandeau absent');
  assert.ok(c.includes('class="eh sans-ban"'));
  assert.ok(/\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(H)));
  assert.ok(/\.eh\{position:relative;background:var\(--t-panel\)/.test(css(H)));
});
t('titre posé à gauche, hors de la moitié droite du bandeau (mobile 56 %, bureau 520 px)', () => {
  assert.ok(/\.eh \.corps\{[^}]*max-width:56%/.test(css(H)));
  assert.ok(/\.eh \.ph\{[^}]*background-position:100% 50%/.test(css(H)));
  assert.ok(/aspect-ratio:3\/1/.test(css(H)));
});
t('cadres : Jour et Nuit à 320, 390 et 1280, et neuf états', () => {
  ['Jour 320', 'Nuit 320', 'Jour 390', 'Nuit 390', 'Jour 1280', 'Nuit 1280'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
  ['Chargement', 'Jour sans fait', 'Filtre Pointages', 'Filtre Missions, catégorie vide', 'Jour passé, ordre chronologique', 'Limite des 90 jours', 'Source en erreur', 'Fuseau introuvable', 'Bandeau absent'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
});
t('synthèse : quatre catégories, chaque chiffre égale le nombre de faits listés, aucun total', () => {
  const s = synthese(H);
  assert.deepStrictEqual(Object.keys(s), ['Décisions', 'Missions', 'Pointages', 'Signaux traités']);
  assert.strictEqual(Number(s['Décisions']), nbEvenements(H, 'Décision'));
  assert.strictEqual(Number(s['Missions']), nbEvenements(H, 'Mission'));
  assert.strictEqual(Number(s['Pointages']), nbEvenements(H, 'Pointage'));
  assert.strictEqual(Number(s['Signaux traités']), nbEvenements(H, 'Signal traité'));
  assert.ok(!/Total|Valeur décidée/.test(corps(H)));
});
t('chiffres en Plex Mono, tabulaires', () => {
  assert.ok(/\.lg1 \.chiffre\{font:600 16px var\(--t-mono\);font-variant-numeric:tabular-nums/.test(css(H)));
});
t('navigation par jour sur une ligne : flèches de 44 px, date flexible à largeur minimale nulle', () => {
  assert.ok(/\.nav \.fl\{flex:0 0 44px;width:44px;height:44px/.test(css(H)));
  assert.ok(/\.nav \.dt\{flex:1;min-width:0;height:44px/.test(css(H)));
  assert.ok(/\.nav\{display:flex;align-items:center/.test(css(H)) && !/\.nav\{[^}]*flex-wrap/.test(css(H)));
});
t('puces de texte : cinq, cibles de 44 px, sans emoji', () => {
  const c = cadre(H, 'Jour 390');
  assert.deepStrictEqual((c.match(/<a class="puce[^"]*" href="#">([^<]*)</g) || []).map(x => x.replace(/.*">/, '').replace('<', '')), ['Tout', 'Décisions', 'Missions', 'Pointages', 'Signaux traités']);
  assert.ok(/\.puce\{[^}]*min-height:44px/.test(css(H)));
});
t('messages de catégorie vide et de jour vide, mots exacts', () => {
  assert.ok(H.includes('Aucun fait enregistré ce jour'));
  assert.ok(H.includes('Aucune mission terminée ce jour'));
  assert.ok(H.includes('Non disponible :</b> les pointages n\'ont pas pu être lus'));
  assert.ok(H.includes('le fuseau de la station est introuvable'));
});
t('aide discrète : la phrase sur le Journal, aucun bloc Conseiller', () => {
  assert.ok(H.includes('Le Journal n\'analyse rien et ne juge rien.'));
  assert.ok(!/conseiller/i.test(corps(H).replace(/Bloc C \(Conseiller\) écarté/, '')));
});
t('ordre annoncé : récent d\'abord le jour courant, du matin au soir un jour passé', () => {
  assert.ok(cadre(H, 'Jour 390').includes('Du plus récent au plus ancien'));
  assert.ok(cadre(H, 'Jour passé, ordre chronologique').includes('Du matin au soir'));
});
t('règles de vocabulaire : ni tiret cadratin, ni espace insécable, ni emoji, ni capitales forcées', () => {
  assert.ok(!/—|\u00A0|\u202F/.test(H.replace(/base64,[A-Za-z0-9+\/=]+/g, '')));
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(H.replace(/base64,[A-Za-z0-9+\/=]+/g, '')));
  assert.ok(!/text-transform:uppercase/.test(css(H)));
});
t('données fictives : aucun nom réel de station ou d\'employé', () => {
  const sans = H.replace(/base64,[A-Za-z0-9+\/=]+/g, '');
  assert.ok(!/Sainte-Marie|ViTO|Vito|Decenium/i.test(sans));
  assert.ok(sans.includes('Station A') && sans.includes('Employé A'));
});
t('aucune couleur en dur hors des deux blocs de thème', () => {
  const sans = css(H).replace(/base64,[A-Za-z0-9+\/=]+/g, '').replace(/\.th-nuit\{[^}]*\}/, '').replace(/\.th-jour\{--t-bg[^}]*\}/, '');
  const trouve = (sans.match(/#[0-9A-Fa-f]{6}\b/g) || []).filter(c => !/^(#E8ECF0|#0F172A|#475569|#B45309|#fff)$/i.test(c));
  assert.deepStrictEqual(trouve, []);
});

// Mutants
garde('mutant : un total additionne les catégories', H, c => !/Total/.test(corps(c)), '<div class="synth">', '<div class="synth"><a class="lg1" href="#"><span class="lb">Total</span></a>');
garde('mutant : un chiffre de la synthèse ne correspond plus à la liste', H, c => { const s = synthese(c); return Number(s['Pointages']) === nbEvenements(c, 'Pointage'); }, '<span class="lb">Pointages</span><span class="chiffre">4</span>', '<span class="lb">Pointages</span><span class="chiffre">5</span>');
garde('mutant : image liée', H, c => !/<img\b|src=/.test(c), '<header class="eh">', '<header class="eh"><img src="assets/journal/journal-banniere-jour-800.webp">');
garde('mutant : un bandeau lié par chemin au lieu d\'être embarqué', H, c => (c.match(/--ban:url\(data:image\/webp;base64,/g) || []).length === 4, '--ban:url(data:image/webp;base64,', '--ban:url(assets/x.webp);--y:url(data:image/webp;base64,');
garde('mutant : le titre passe sur la moitié droite', H, c => /\.eh \.corps\{[^}]*max-width:56%/.test(css(c)), 'max-width:56%', 'max-width:90%');
garde('mutant : la date perd son minimum nul', H, c => /\.nav \.dt\{flex:1;min-width:0/.test(css(c)), '.nav .dt{flex:1;min-width:0', '.nav .dt{flex:1');
garde('mutant : flèche de 40 px', H, c => /\.nav \.fl\{flex:0 0 44px;width:44px;height:44px/.test(css(c)), '.nav .fl{flex:0 0 44px;width:44px;height:44px', '.nav .fl{flex:0 0 40px;width:40px;height:40px');
garde('mutant : la navigation passe sur deux lignes', H, c => !/\.nav\{[^}]*flex-wrap/.test(css(c)), '.nav{display:flex;align-items:center', '.nav{display:flex;flex-wrap:wrap;align-items:center');
garde('mutant : emoji dans une puce', H, c => !/[\u{1F300}-\u{1FAFF}]/u.test(c.replace(/base64,[A-Za-z0-9+\/=]+/g, '')), '>Missions</a>', '>🏆 Missions</a>');
garde('mutant : bloc Conseiller ajouté', H, c => !/conseiller/i.test(corps(c).replace(/Bloc C \(Conseiller\) écarté/, '')), '<details class="aide">', '<div class="conseiller">Conseiller</div><details class="aide">');
garde('mutant : nom réel de station', H, c => !/Vito/i.test(c.replace(/base64,[A-Za-z0-9+\/=]+/g, '')), 'Station A · samedi 26 décembre 2026', 'Station Vito · samedi 26 décembre 2026');
garde('mutant : chiffres en police proportionnelle', H, c => /\.lg1 \.chiffre\{font:600 16px var\(--t-mono\)/.test(css(c)), '.lg1 .chiffre{font:600 16px var(--t-mono)', '.lg1 .chiffre{font:600 16px var(--t-sans)');
garde('mutant : catégorie vide sans message', H, c => c.includes('Aucune mission terminée ce jour'), 'Aucune mission terminée ce jour', '');
garde('mutant : repli du bandeau absent supprimé', H, c => /\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(c)), '.eh.sans-ban .ph{background-image:none}', '');
garde('mutant : tiret cadratin', H, c => !/—/.test(c.replace(/base64,[A-Za-z0-9+\/=]+/g, '')), 'Le Journal remonte à 90 jours.', 'Le Journal remonte à 90 jours — au plus.');
console.log(n + ' épreuves OK');
