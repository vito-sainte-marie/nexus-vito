'use strict';
// Génère commande-echue-2026-12-30.html (maquette de la fiche COMMANDE-ECHUE). Les nombres sortent du VRAI moteur de production, règle proposée appliquée
// à une copie EN MÉMOIRE (via commande-echue-calculs.js) ; le script échoue si un cas ne produit pas ce que la fiche affirme.
// Valeurs fictives : « Station A (fictive) ». Usage : node docs/conception/maquettes/commande-echue-generer-maquette.js
const fs = require('fs'), path = require('path');
const C = require('./commande-echue-calculs.js');
const Mav = C.chargerMoteur(false), Map = C.chargerMoteur(true);
const R = C.cas(Mav, Map);
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const ech = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const jj = C.jjmm;
const ETAT = { securite: 'Sécurité', moment_ideal: 'Moment idéal', a_anticiper: 'À anticiper', confortable: 'Confortable', non_calculable: 'Non calculable' };
const resume = r => ETAT[r.etat] + ', ' + (r.volume > 0 ? 'commande de ' + fmt(r.volume) + ' L' : 'aucune commande') + ', rupture estimée le ' + jj(r.ruptureLe) + '.';
const alerte = (dateISO, volume) => 'SP95 · ' + fmt(volume) + ' L prévus le ' + jj(dateISO) + '. Vérifiez si le camion est passé avant de commander à nouveau.';
const ligneLiv = (dateISO, volume, suite) => 'Livraison prévue le ' + jj(dateISO) + ' · ' + suite + ' · SP95 · ' + fmt(volume) + ' L';

// Garde de cohérence : la fiche affirme ces faits, le moteur doit les produire.
if (!(R.c1.avant.comptee && !R.c1.apres.comptee && R.c1.apres.volume > 0 && R.c1.avant.volume === 0)) throw new Error('cas 1 incohérent');
if (!(R.c2a.avant.stockPrevuL > R.c2a.apres.stockPrevuL)) throw new Error('cas 2a incohérent');
if (!(R.c3.apres.motif === 'livraison_apres_scenario' && R.c3.apres.ruptureLe < C.VEN)) throw new Error('cas 3 incohérent');
if (!(R.c5.matinAvant.comptee && R.c5.matinApres.comptee && !R.c5.soirApres.comptee)) throw new Error('cas 5 incohérent');

function carte(titre, etatLib, avis, lignes, hyps, reco) {
  let h = '<div class="card"><div class="section-label">' + ech(titre) + '</div>';
  h += '<div class="etat">' + ech(etatLib) + '</div>';
  avis.forEach(a => { h += '<div class="avis ' + (a[0] || '') + '" role="status">' + ech(a[1]) + '</div>'; });
  lignes.forEach(l => { h += '<div class="ligne"><span class="lbl">' + ech(l[0]) + '</span><span class="val">' + ech(l[1]) + '</span></div>'; });
  if (hyps) {
    h += '<div class="deux"><div class="deux-titre">Deux cas, une seule commande à passer</div>';
    h += '<div class="hyp"><span class="rep">Avec la livraison</span><span class="txt">' + ech(hyps[0]) + '</span></div>';
    h += '<div class="ou">ou</div>';
    h += '<div class="hyp"><span class="rep">Sans la livraison</span><span class="txt">' + ech(hyps[1]) + '</span></div></div>';
  }
  h += '<div class="reco">' + ech(reco) + '</div></div>';
  return h;
}
const base = [['Ventes prévues', fmt(3000) + ' L par jour'], ['Capacité de la cuve', fmt(28000) + ' L']];
const nom = 'Station A (fictive) · mardi 12/01 · Sans plomb (SP95)';
const c1 = R.c1, c2a = R.c2a, c2c = R.c2c, c3 = R.c3, c4 = R.c4, c5 = R.c5;

const cartesHTML = () =>
  '<div class="entete">' + nom + '</div>'
  + carte('1 : réception à vérifier', 'Badge : À confirmer',
      [['orange', alerte(C.LUN, 15000)], ['', ligneLiv(C.LUN, 15000, 'Réception à vérifier')], ['', 'Ces ' + fmt(15000) + ' L ne sont pas comptés dans le stock prévu.']],
      [['Jaugeage de 07:50', fmt(7000) + ' L']].concat(base),
      [resume(c1.hypB), resume(c1.apres)],
      'Commande conseillée : à décider après vérification de la réception')
  + carte('2a : camion passé, déjà dans le jaugeage', 'Confortable avant, ' + ETAT[c2a.apres.etat] + ' après',
      [['', 'Réception enregistrée le 12/01 à 06:10 : ' + fmt(15000) + ' L. Le jaugeage de 07:50 les contient déjà : ils sont comptés une fois.']],
      [['Jaugeage de 07:50 (réception comprise)', fmt(20500) + ' L'], ['Stock prévu à la livraison du ' + jj(c2a.apres.livraisonLe), fmt(c2a.apres.stockPrevuL) + ' L'], ['Avant la règle (litres comptés deux fois)', fmt(c2a.avant.stockPrevuL) + ' L']],
      null, 'Commande conseillée : ' + (c2a.apres.volume > 0 ? fmt(c2a.apres.volume) + ' L' : 'aucune'))
  + carte('2c : camion passé, réception non rapprochée', ETAT[c2c.apres.etat],
      [['', 'Commande du ' + jj(C.LUN) + ' non rapprochée de la réception du 12/01 : les litres sont comptés une seule fois.']],
      [['Jaugeage de 10:00 (réception comprise)', fmt(20500) + ' L'], ['Stock prévu à la livraison du ' + jj(c2c.apres.livraisonLe), fmt(c2c.apres.stockPrevuL) + ' L'], ['Avant la règle (litres comptés deux fois)', fmt(c2c.avant.stockPrevuL) + ' L']],
      null, 'Commande conseillée : ' + (c2c.apres.volume > 0 ? fmt(c2c.apres.volume) + ' L' : 'aucune'))
  + carte('3 : camion non passé, nouvelle date annoncée', ETAT[c3.apres.etat],
      [['rouge', 'Nouvelle date de livraison : vendredi ' + jj(C.VEN) + ' (annoncée par le fournisseur). Rupture estimée le ' + jj(c3.apres.ruptureLe) + ', avant cette livraison.']],
      [['Jaugeage de 07:50', fmt(7000) + ' L']].concat(base),
      null, 'Commande conseillée : ' + fmt(c3.apres.volume) + ' L')
  + carte('4 : livraison partielle', ETAT[c4.apres.etat],
      [['orange', 'Reçu le 12/01 : ' + fmt(9000) + ' L sur ' + fmt(15000) + ' L. Reste ' + fmt(6000) + ' L prévus le ' + jj(C.LUN) + ' : réception à vérifier. Le reste n\'est pas compté.']],
      [['Jaugeage de 07:45', fmt(5500) + ' L'], ['Reçu à 09:20 (BL)', fmt(9000) + ' L'], ['Stock prévu à la livraison du ' + jj(c4.apres.livraisonLe), fmt(c4.apres.stockPrevuL) + ' L']],
      null, 'Commande conseillée : ' + (c4.apres.volume > 0 ? fmt(c4.apres.volume) + ' L' : 'aucune'))
  + carte('5a : livraison prévue aujourd\'hui, 09:00', ETAT[c5.matinApres.etat],
      [['', 'Livraison prévue aujourd\'hui · SP95 · ' + fmt(15000) + ' L. Comptée comme aujourd\'hui, rien à signaler avant 20:00.']],
      [['Jaugeage de 07:50', fmt(7000) + ' L']].concat(base),
      null, 'Commande conseillée : ' + (c5.matinApres.volume > 0 ? fmt(c5.matinApres.volume) + ' L' : 'aucune'))
  + carte('5b : livraison prévue aujourd\'hui, 20:30', 'Badge : À confirmer',
      [['orange', alerte(C.AUJ, 15000)], ['', ligneLiv(C.AUJ, 15000, 'Réception à vérifier')], ['', 'Ces ' + fmt(15000) + ' L ne sont pas comptés dans le stock prévu.']],
      [['Jaugeage de 07:50', fmt(7000) + ' L']].concat(base),
      [resume(c5.soirAvant), resume(c5.soirApres)],
      'Commande conseillée : à décider après vérification de la réception');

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
  .entete{font-family:var(--mono); font-size:11px; color:var(--text-mid); margin-bottom:10px; overflow-wrap:anywhere;}
  .section-label{font-family:var(--mono); font-size:11px; letter-spacing:.08em; text-transform:uppercase; color:var(--text-mid); margin-bottom:10px; overflow-wrap:anywhere;}
  .etat{font-weight:700; font-size:13px; margin-bottom:8px;}
  .avis{font-size:12.5px; line-height:1.45; font-weight:600; margin-bottom:8px; overflow-wrap:anywhere;}
  .avis.orange{color:var(--amber);} .avis.rouge{color:var(--red); font-weight:700;}
  .ligne{display:flex; justify-content:space-between; gap:12px; font-size:12.5px; border-top:1px solid var(--hairline); padding:6px 0;}
  .lbl{color:var(--text-mid); overflow-wrap:anywhere;} .val{font-variant-numeric:tabular-nums; font-weight:600; text-align:right; flex:none;}
  .deux{border-top:1px solid var(--hairline); margin-top:4px; padding-top:8px;}
  .deux-titre{font-size:12.5px; font-weight:700; margin-bottom:6px;}
  .hyp{display:flex; flex-direction:column; gap:2px; font-size:12.5px; line-height:1.45; background:var(--panel-raised); border-radius:8px; padding:8px 10px;}
  .hyp .rep{font-family:var(--mono); font-size:11px; color:var(--text-mid);} .hyp .txt{overflow-wrap:anywhere;}
  .ou{text-align:center; font-size:12px; color:var(--text-mid); padding:4px 0;}
  .reco{font-size:14px; font-weight:700; margin-top:10px; overflow-wrap:anywhere;}
`;
function cadre(theme, taille) { return '<div class="cadre ' + taille + '" data-theme="' + theme + '"><div class="phone">' + cartesHTML() + '</div></div>'; }
let h = '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Maquette COMMANDE-ECHUE : commande échue sans réception (30/12/2026)</title>\n'
  + '<!--\n  Maquette de la fiche COMMANDE-ECHUE. Aucune donnée réelle : « Station A (fictive) », valeurs inventées. Les nombres sortent du vrai moteur de production\n'
  + '  (docs/conception/maquettes/commande-echue-calculs.js), règle proposée appliquée à une copie en mémoire ; le moteur du dépôt n\'est pas modifié.\n'
  + '  Généré par commande-echue-generer-maquette.js. Jetons de la charte seulement.\n-->\n'
  + '<style>' + css + '</style>\n</head>\n<body>\n'
  + '<h1 class="maq-titre">Commande échue : ce que la carte dirait quand la livraison prévue est passée</h1>\n'
  + '<p class="maq-note">Sept cas rejoués dans le vrai moteur. Une commande échue n\'est plus ajoutée au stock prévu : la carte demande de vérifier la réception, et montre les deux résultats quand la décision en dépend. Les textes de la carte sont ceux de la fiche ; rien de ceci n\'est codé.</p>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 390 px</div>' + cadre('sombre', 'etroit') + '</div><div><div class="maq-legende">Jour, 390 px</div>' + cadre('jour', 'etroit') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 1 280 px</div>' + cadre('sombre', 'large') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Jour, 1 280 px</div>' + cadre('jour', 'large') + '</div></div>\n';
h += '</body>\n</html>\n';
if (/[\u00a0\u202f\u2014\u2013]/.test(h)) throw new Error('caractère interdit dans la maquette');
fs.writeFileSync(path.join(__dirname, 'commande-echue-2026-12-30.html'), h);
console.log('maquette écrite : ' + h.length + ' caractères');
console.log(ligneLiv(C.LUN, 15000, 'Réception à vérifier'));
console.log('Avec la livraison : ' + resume(c1.hypB)); console.log('Sans la livraison : ' + resume(c1.apres));
