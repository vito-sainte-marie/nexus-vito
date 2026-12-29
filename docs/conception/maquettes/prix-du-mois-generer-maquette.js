'use strict';
// Génère prix-du-mois-carte-pulse-2026-12-30.html : maquette de la carte « Rappel du 1er du mois » de l'Accueil avec le champ prix d'achat.
// Le CSS de la carte (conseiller-*, prix-*) et les jetons Nuit sont LUS dans NEXUS-App-v1.html, les jetons Jour dans nexus-theme.js (cssJour) :
// rien n'est recopié à la main. Le script échoue si un de ces morceaux a disparu. Les règles propres à la nouvelle disposition sont marquées « proposé ».
// Valeurs fictives : « Station A (fictive) ». Usage : node docs/conception/maquettes/prix-du-mois-generer-maquette.js
const fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..', '..', '..');
const app = fs.readFileSync(path.join(racine, 'NEXUS-App-v1.html'), 'utf8');
const theme = require(path.join(racine, 'nexus-theme.js'));
const C = require('./prix-du-mois-calculs.js');
const calc = C.calculer();
if (calc.egalite.sql !== 'T-dec-2' || calc.reception.creeeLe5 !== 'T-aout' || calc.reception.creeeLe12ParRattrapage !== 'T-dec-1' || calc.moisSansSaisie.decembreSansSaisie.duMois !== false) throw new Error('calculs de référence incohérents');

const lignes = app.split('\n');
function bloc(debut, fin) { // lignes [debut, fin] (1-based) lues telles quelles
  return lignes.slice(debut - 1, fin).join('\n');
}
function ligneCommencant(prefixe) {
  const l = [...lignes].reverse().find(x => x.trim().startsWith(prefixe));
  if (!l) throw new Error('CSS introuvable dans NEXUS-App-v1.html : ' + prefixe);
  return l.trim();
}
const iRoot = lignes.findIndex(l => l.trim() === ':root{');
if (iRoot < 0) throw new Error(':root introuvable');
let iFinRoot = iRoot; while (lignes[iFinRoot].trim() !== '}') iFinRoot++;
const racineNuit = lignes.slice(iRoot, iFinRoot + 1).join('\n');
const cssReel = [
  '.conseiller-card{', '.conseiller-head{', '.conseiller-avatar{', '.conseiller-name{', '.conseiller-sub{', '.conseiller-text{', '.conseiller-text b{',
  '.prix-row{', '.prix-row label{', '.prix-ancien{', '.prix-nouveau{', '.conseiller-btn{', '.conseiller-btn:active{', '.conseiller-saved{',
].map(ligneCommencant).join('\n  ');

const ech = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const nom = 'Station A (fictive)';

// Valeurs fictives du mois précédent (nov. 2026) et du mois saisi (déc. 2026).
const F = [
  { cle: 'sp95', lib: 'Sans plomb (SP)', vAnc: '1,640', aAnc: '1,310' },
  { cle: 'go', lib: 'Gasoil (GO)', vAnc: '1,520', aAnc: '1,190' },
  { cle: 'gnr', lib: 'Gasoil non routier (GNR)', vAnc: '1,180', aAnc: '0,960' },
];
function champ(id, etiquette, ancien, valeur, etat) {
  const cls = 'pm-champ' + (etat ? ' ' + etat : '');
  return '<div class="' + cls + '"><label for="' + id + '">' + ech(etiquette) + '</label>'
    + '<input class="prix-nouveau pm-input" type="text" inputmode="decimal" id="' + id + '" value="' + ech(valeur || '') + '" placeholder="0,000" aria-describedby="' + id + '_i">'
    + '<div class="pm-indice" id="' + id + '_i">Mois précédent : ' + ech(ancien) + '</div></div>';
}
function carte(id, titre, etat) {
  // etat : 'saisie' (avertissement de variation sur GO), 'refus' (achat manquant), 'ok' (enregistré)
  const val = {
    sp95: { v: '1,712', a: '1,368' }, go: { v: '1,805', a: '1,190' }, gnr: { v: '1,236', a: '1,008' },
  };
  if (etat === 'refus') { val.sp95.a = ''; val.go.a = ''; val.gnr.a = '1,008'; }
  let h = '<div class="legende-etat">' + ech(titre) + '</div><div class="conseiller-card" id="' + id + '">';
  h += '<div class="conseiller-head"><div class="conseiller-avatar" aria-hidden="true"></div><div><div class="conseiller-name">CONSEILLER NEXUS</div><div class="conseiller-sub">Rappel du 1ᵉʳ du mois</div></div></div>';
  h += '<div class="conseiller-text">Les prix de <b>décembre 2026</b> ne sont pas encore enregistrés. Ils servent à Verify, à l\'analyse économique des carburants et à la valeur des réceptions à venir. Prix de vente et prix d\'achat, en €/L, pour chaque carburant :</div>';
  F.forEach(f => {
    const v = val[f.cle];
    const etV = (etat === 'saisie' && f.cle === 'go') ? 'pm-avert' : '';
    const etA = (etat === 'refus' && !v.a) ? 'pm-erreur' : '';
    h += '<div class="pm-carburant"><div class="pm-titre">' + ech(f.lib) + '</div><div class="pm-grille">'
      + champ(id + '_v_' + f.cle, 'Prix de vente', f.vAnc, v.v, etV)
      + champ(id + '_a_' + f.cle, 'Prix d\'achat', f.aAnc, v.a, etA) + '</div></div>';
  });
  if (etat === 'saisie') h += '<div class="pm-message pm-message-avert" role="status">Le prix de vente du gasoil passe de 1,520 à 1,805 (+18,8 %). Vérifiez la saisie, puis enregistrez de nouveau pour confirmer.</div>';
  if (etat === 'refus') h += '<div class="pm-message pm-message-erreur" role="alert">Indiquez le prix d\'achat du sans plomb et du gasoil. Rien n\'est enregistré tant qu\'il en manque un.</div>';
  h += '<button class="conseiller-btn" type="button">' + (etat === 'saisie' ? 'Confirmer et enregistrer les prix du mois' : 'Enregistrer les prix du mois') + '</button>';
  if (etat === 'ok') h += '<div class="conseiller-saved pm-saved" role="status">✓ Prix de décembre 2026 enregistrés le 10/12. Les réceptions déjà saisies ce mois-ci gardent leur prix.</div>';
  h += '<div class="pm-pied">Chaque enregistrement ajoute une ligne datée au 1ᵉʳ décembre 2026. Une correction ajoute une nouvelle ligne, rien n\'est réécrit.</div>';
  return h + '</div>';
}
function cadre(theme, taille, idp) {
  return '<div class="cadre ' + taille + '" data-theme="' + theme + '"><div class="phone"><div class="entete">' + nom + ' · Accueil · jeudi 10/12</div>'
    + carte(idp + '1', 'État 1 : saisie, avertissement de variation sur le gasoil', 'saisie')
    + carte(idp + '2', 'État 2 : refus, prix d\'achat manquant', 'refus')
    + carte(idp + '3', 'État 3 : enregistré', 'ok') + '</div></div>';
}
const cssPropose = `
  /* proposé : disposition « vente et achat côte à côte » ; la carte, les jetons et les champs sont ceux de NEXUS-App-v1.html */
  .pm-carburant{margin-bottom:12px;}
  .pm-titre{font-size:12px; font-weight:600; color:var(--text); margin-bottom:6px;}
  .pm-grille{display:grid; grid-template-columns:1fr 1fr; gap:10px;}
  .pm-champ label{display:block; font-size:11.5px; color:var(--text-mid); margin-bottom:4px;}
  .pm-input{width:100%; min-height:44px; font-size:15px;}
  .pm-indice{font-family:var(--mono); font-size:10.5px; color:var(--text-dim); margin-top:4px;}
  .pm-avert .pm-input{border-color:var(--amber);} .pm-erreur .pm-input{border-color:var(--red); background:var(--red-dim);}
  .pm-message{font-size:12.5px; line-height:1.5; padding:9px 10px; border-radius:var(--r-sm); margin:4px 0 10px; overflow-wrap:anywhere;}
  .pm-message-avert{background:var(--amber-dim); color:var(--amber);} .pm-message-erreur{background:var(--red-dim); color:var(--red);}
  .pm-saved{display:block; line-height:1.5;}
  .pm-pied{font-size:11px; line-height:1.5; color:var(--text-mid); margin-top:10px;}
`;
const css = `
  ${racineNuit}
  ${theme.cssJour().replace(/:root\[data-theme="jour"\]/, '[data-theme="jour"]').replace(/:root\[data-theme="sombre"\]\{color-scheme:dark\}/, '')}
  *{box-sizing:border-box; margin:0; padding:0;}
  html,body{background:#06090c; font-family:var(--sans); color:#EDF1F5;}
  body{padding:16px; min-width:1320px;}
  h1.maq-titre{font-size:16px; font-weight:700; margin:0 0 4px;}
  p.maq-note{font-size:12.5px; line-height:1.5; max-width:940px; color:#C3CBD5; margin:0 0 14px;}
  .maq-grille{display:flex; flex-wrap:wrap; gap:24px; align-items:flex-start; margin-bottom:24px;}
  .maq-legende{font-family:var(--mono); font-size:11px; color:#C3CBD5; margin:0 0 6px;}
  .cadre{background:var(--bg); color:var(--text); border:1px solid var(--hairline); padding-bottom:16px;}
  .cadre.etroit{width:390px;} .cadre.large{width:1280px;}
  .phone{width:100%; max-width:560px; margin:0 auto;} .cadre.large .phone{max-width:560px;}
  .entete{font-family:var(--mono); font-size:11px; color:var(--text-mid); padding:12px 20px 0;}
  .legende-etat{font-family:var(--mono); font-size:10.5px; color:var(--text-mid); padding:12px 20px 0;}
  .conseiller-avatar{background:var(--panel-raised);}
  ${cssReel}
  ${cssPropose}
`;
const style = css;
let h = '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Maquette PRIX-DU-MOIS-HISTORISES : carte du rappel du 1er du mois (30/12/2026)</title>\n'
  + '<!--\n  Maquette de la fiche PRIX-DU-MOIS-HISTORISES. Aucune donnée réelle : « Station A (fictive) », valeurs inventées. Le CSS de la carte et les jetons Nuit sont lus dans\n'
  + '  NEXUS-App-v1.html, les jetons Jour dans nexus-theme.js. Généré par prix-du-mois-generer-maquette.js. Maquette seulement : aucune page n\'est modifiée.\n-->\n'
  + '<style>' + style + '</style>\n</head>\n<body>\n'
  + '<h1 class="maq-titre">Rappel du 1er du mois : prix de vente et prix d\'achat, pour chaque carburant</h1>\n'
  + '<p class="maq-note">La carte existante gagne un champ « Prix d\'achat » à côté du prix de vente. Le mois précédent reste visible sous chaque champ. Trois états : avertissement de variation (non bloquant, à confirmer), refus quand un prix d\'achat manque, confirmation. Aucun nom de personne n\'est affiché.</p>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 390 px</div>' + cadre('sombre', 'etroit', 'n3') + '</div><div><div class="maq-legende">Jour, 390 px</div>' + cadre('jour', 'etroit', 'j3') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 1 280 px</div>' + cadre('sombre', 'large', 'n12') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Jour, 1 280 px</div>' + cadre('jour', 'large', 'j12') + '</div></div>\n';
h += '</body>\n</html>\n';
const sortie = path.join(__dirname, 'prix-du-mois-carte-pulse-2026-12-30.html');
fs.writeFileSync(sortie, h);
console.log('écrit', sortie, h.length, 'octets');
