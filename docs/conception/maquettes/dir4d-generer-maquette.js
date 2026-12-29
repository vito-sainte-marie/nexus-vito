'use strict';
// Génère dir4d-messages-couverture-2026-12-30.html (maquette de la fiche DIR-4d). Les nombres des messages sortent du VRAI moteur de production
// (via dir4d-calculs.js), pas de valeurs écrites à la main ; le script échoue si un cas ne produit pas le message attendu.
// Valeurs fictives : « Station A (fictive) ». Usage : node docs/conception/maquettes/dir4d-generer-maquette.js
const fs = require('fs'), path = require('path');
const C = require('./dir4d-calculs.js');
const M = C.chargerMoteur();
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const ech = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const jj = C.jjmm;

// Cas 1 : cuve 12 000 L, 4 500 L/j, pont de 4 jours (25/12 férié, 28/12 fermé), dernier créneau le 23/12, stock 7 500 L.
const o1 = { stock: 7500, cap: 12000, ventes: () => 4500, feries: ['2026-12-25'], fermes: ['2026-12-28'] };
const r1 = C.evaluer(M, o1, '2026-12-23'); const c1 = C.couverturePont(M, r1);
// Cas 2a : cuve 15 000 L, stock 13 000 L, 2 500 L/j, veille du dernier créneau avant Noël : le camion minimum ne rentre pas, la livraison suivante arrive à temps.
const o2 = { stock: 13000, cap: 15000, ventes: () => 2500, feries: ['2026-12-25'] };
const r2 = C.evaluer(M, o2, '2026-12-23'); const i2 = C.commandeImpossible(M, o2, '2026-12-23', r2);
// Cas 2b : même cuve, stock 15 000 L, 4 000 L/j, 28/12 fermé : la livraison suivante arrive après la rupture estimée.
const o3 = { stock: 15000, cap: 15000, ventes: () => 4000, feries: ['2026-12-25'], fermes: ['2026-12-28'] };
const r3 = C.evaluer(M, o3, '2026-12-23'); const i3 = C.commandeImpossible(M, o3, '2026-12-23', r3);
if (!c1 || c1.manqueCouverturePontL <= 0 || r1.ev.etat !== 'securite') throw new Error('cas 1 incohérent');
if (!i2 || i2.tropTard || r2.volume !== 0 || !i3 || !i3.tropTard || r3.volume !== 0) throw new Error('cas 2 incohérent');

const msg1 = 'Couverture du pont insuffisante : il manque environ ' + fmt(c1.manqueCouverturePontL) + ' L pour tenir jusqu\'au ' + jj(c1.jusquAuISO) + '. La cuve ne peut recevoir que ' + fmt(c1.capaciteL) + ' L.';
const msg2 = i => 'Commande impossible aujourd\'hui : la cuve ne pourra recevoir que ' + fmt(i.capaciteDisponibleL) + ' L le ' + jj(i.livraisonLe) + ', sous le minimum de commande de ' + fmt(i.minimumCamionL) + ' L. Prochaine possibilité : commande du ' + jj(i.prochaine.commandeLe) + ', livraison le ' + jj(i.prochaine.livraisonLe) + '.';
const suite2 = i => i.tropTard
  ? 'Trop tard pour éviter la rupture : rupture estimée le ' + jj(i.ruptureEstimeeLe) + ', avant cette livraison.'
  : 'Pas de rupture attendue avant cette livraison.';

function carte(titre, etatLib, lignes, messages, volume) {
  let h = '<div class="card"><div class="section-label">' + ech(titre) + '</div>';
  h += '<div class="etat">' + ech(etatLib) + '</div>';
  messages.forEach(m => { h += '<div class="manque" role="status">' + ech(m) + '</div>'; });
  lignes.forEach(l => { h += '<div class="ligne"><span class="lbl">' + ech(l[0]) + '</span><span class="val">' + ech(l[1]) + '</span></div>'; });
  h += '<div class="reco">Commande recommandée : ' + ech(volume) + '</div></div>';
  return h;
}
const L1 = [['Stock', fmt(o1.stock) + ' L'], ['Ventes prévues', fmt(4500) + ' L par jour'], ['Capacité de la cuve', fmt(o1.cap) + ' L'], ['Besoin pour tenir jusqu\'au ' + jj(c1.jusquAuISO), fmt(c1.besoinL) + ' L']];
const L2 = [['Stock', fmt(o2.stock) + ' L'], ['Ventes prévues', fmt(2500) + ' L par jour'], ['Capacité de la cuve', fmt(o2.cap) + ' L']];
const L3 = [['Stock', fmt(o3.stock) + ' L'], ['Ventes prévues', fmt(4000) + ' L par jour'], ['Capacité de la cuve', fmt(o3.cap) + ' L']];
const nom = 'Station A (fictive)';
function cadre(theme, taille, contenu) { return '<div class="cadre ' + taille + '" data-theme="' + theme + '"><div class="phone">' + contenu + '</div></div>'; }
function cartes(theme, taille) {
  return cadre(theme, taille,
    '<div class="entete">' + nom + ' · mercredi 23/12 · Sans plomb (SP95)</div>'
    + carte('Message 1 : couverture du pont', 'Sécurité', L1, [msg1], fmt(r1.volume) + ' L')
    + carte('Message 2a : commande impossible, livraison suivante à temps', 'Moment idéal', L2, [msg2(i2), suite2(i2)], '0 L')
    + carte('Message 2b : commande impossible, trop tard', 'Moment idéal', L3, [msg2(i3), suite2(i3)], '0 L'));
}
const css = `
  :root,[data-theme="sombre"]{--bg:#0B0F14; --panel:#141B22; --panel-raised:#1A222C; --hairline:#242E38; --text:#EDF1F5; --text-mid:#8A96A5; --red:#F87171; --amber:#F5A623; --mono:'IBM Plex Mono',monospace; --sans:'IBM Plex Sans',sans-serif;}
  [data-theme="jour"]{--bg:#F4F6F8; --panel:#FFFFFF; --panel-raised:#EEF2F5; --hairline:#D5DCE3; --text:#17202A; --text-mid:#4A5663; --red:#B42318; --amber:#A66A00;}
  *{box-sizing:border-box; margin:0; padding:0;}
  html,body{background:#06090c; font-family:var(--sans); color:#EDF1F5;}
  body{padding:16px; min-width:1320px;}
  h1.maq-titre{font-size:16px; font-weight:700; margin:0 0 4px;}
  p.maq-note{font-size:12.5px; line-height:1.5; max-width:940px; color:#C3CBD5; margin:0 0 14px;}
  .maq-grille{display:flex; flex-wrap:wrap; gap:24px; align-items:flex-start; margin-bottom:24px;}
  .maq-legende{font-family:var(--mono); font-size:11px; color:#C3CBD5; margin:0 0 6px;}
  .cadre{background:var(--bg); color:var(--text); border:1px solid var(--hairline);}
  .cadre.etroit{width:390px;} .cadre.large{width:1280px;}
  .phone{width:100%; max-width:560px; margin:0 auto; padding:16px;} .cadre.large .phone{max-width:860px;}
  .card{background:var(--panel); border:1px solid var(--hairline); border-radius:12px; padding:16px; margin-bottom:12px;}
  .entete{font-family:var(--mono); font-size:11px; color:var(--text-mid); margin-bottom:10px;}
  .section-label{font-family:var(--mono); font-size:11px; letter-spacing:.08em; text-transform:uppercase; color:var(--text-mid); margin-bottom:10px;}
  .etat{font-weight:700; font-size:13px; margin-bottom:8px;}
  .manque{font-size:12.5px; line-height:1.45; font-weight:700; color:var(--red); margin-bottom:8px; overflow-wrap:anywhere;}
  .ligne{display:flex; justify-content:space-between; gap:12px; font-size:12.5px; border-top:1px solid var(--hairline); padding:6px 0;}
  .lbl{color:var(--text-mid);} .val{font-variant-numeric:tabular-nums; font-weight:600; text-align:right;}
  .reco{font-size:15px; font-weight:700; margin-top:8px;}
`;
let h = '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Maquette DIR-4d : messages de couverture du pont (30/12/2026)</title>\n'
  + '<!--\n  Maquette de la fiche DIR-4d. Aucune donnée réelle : « Station A (fictive) », valeurs inventées. Les nombres sortent du vrai moteur de production\n'
  + '  (docs/conception/maquettes/dir4d-calculs.js) ; le moteur n\'est pas modifié. Généré par dir4d-generer-maquette.js. Jetons de la charte seulement.\n-->\n'
  + '<style>' + css + '</style>\n</head>\n<body>\n'
  + '<h1 class="maq-titre">Deux messages que la carte « Commande carburant » ne dit pas aujourd\'hui</h1>\n'
  + '<p class="maq-note">Message 1 : le pont dépasse ce que la cuve peut recevoir. Message 2 : le camion minimum ne rentre pas dans la cuve, la commande proposée est de 0 L. L\'état et le volume affichés ne changent pas, le message est ajouté en tête de la carte.</p>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 390 px</div>' + cartes('sombre', 'etroit') + '</div><div><div class="maq-legende">Jour, 390 px</div>' + cartes('jour', 'etroit') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 1 280 px</div>' + cartes('sombre', 'large') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Jour, 1 280 px</div>' + cartes('jour', 'large') + '</div></div>\n';
h += '</body>\n</html>\n';
if (/[\u00a0\u202f\u2014\u2013]/.test(h)) throw new Error('caractère interdit dans la maquette');
fs.writeFileSync(path.join(__dirname, 'dir4d-messages-couverture-2026-12-30.html'), h);
console.log('maquette écrite : ' + h.length + ' caractères');
console.log(msg1); console.log(msg2(i2)); console.log(suite2(i2)); console.log(msg2(i3)); console.log(suite2(i3));
console.log(JSON.stringify({ c1, volume1: r1.volume, i2, i3 }));
