'use strict';
// Génère marge-stock-carburant-2026-12-30.html : maquette de la rubrique « Marge et stock carburant » (fiche marge-stock-carburant-fiche.md).
// Reproduit la maquette cible du gérant décrite par Guardian (comment 8203452866). Aucune donnée réelle : « Station A (fictive) », cas de recette fictif.
// Les CHIFFRES viennent de la fonction de référence marge-stock-carburant-calculs.js (le script échoue si le cas de recette ne tombe pas juste).
// Le CSS vient de NEXUS-Carburants-Pilotage-v1.html : jetons (:root, Jour), pastille de pompe, boutons de période, carte d'accordéon.
// Aucune couleur en dur dans les règles propres à la rubrique : tout passe par var(--...). Les règles « proposé » sont marquées.
// Usage : node docs/conception/maquettes/marge-stock-carburant-generer.js
const fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..', '..', '..');
const page = fs.readFileSync(path.join(racine, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8').split('\n');
const C = require('./marge-stock-carburant-calculs.js');

// ---- chiffres : cas de recette de Guardian ----
const mk = (l, v, c) => [{ litres: l, prixVente: v, cout: c }];
const R = C.analyser({
  go: { ref: mk(70000, 1764, 1600), per: mk(70000, 1754, 1610) },
  sp95: { ref: mk(80000, 1775, 1650), per: mk(88000, 1765, 1630) },
  gnr: { ref: mk(2000, 1200, 1060), per: mk(2000, 1200, 1100) },
});
// exemple AVEC UNE PART ESTIMÉE : 10 000 L de GO de décembre reposent sur une livraison reçue pendant le quart ; mêmes valeurs, seule la mention change
const RE = C.analyser({
  go: { ref: mk(70000, 1764, 1600), per: [C.intervalleDepuisCas({ litres: 10000, prixVente: 1754, cout: 1610 }, 'livraison_dans_le_quart'), { litres: 60000, prixVente: 1754, cout: 1610 }] },
  sp95: { ref: mk(80000, 1775, 1650), per: mk(88000, 1765, 1630) },
  gnr: { ref: mk(2000, 1200, 1060), per: mk(2000, 1200, 1100) },
});
const eur = (f) => Math.round(f.euros() * 1e6) / 1e6;
if (!RE.etats.totalEstime || RE.etats.couvertureConfirmee !== 150000 / 160000 || R.etats.totalEstime || eur(RE.margePer) !== 22160) throw new Error('état estimé rompu');
if (eur(R.margePer) !== 22160 || eur(R.margeRef) !== 21760 || eur(R.variation) !== 400 || eur(R.ecartReference) !== -240) throw new Error('cas de recette rompu');
// ---- écran « à confirmer » : prix de vente retrouvés (fonction pure, données fictives) ----
const quartsFictifs = [];
for (let j = 1; j <= 28; j++) for (let q = 1; q <= 2; q++) {
  const go = 800 + ((j * 137 + q * 311) % 700), sp = 1000 + ((j * 211 + q * 97) % 900);
  quartsFictifs.push({ date: '2026-12-' + String(j).padStart(2, '0'), quart: q, go_l: go, sp95_l: sp, gnr_l: 0, montant: Math.round((go * 1.754 + sp * 1.765) * 100) / 100 });
}
quartsFictifs[10].montant += 300;   // faute de frappe fictive : signalée, jamais corrigée
quartsFictifs[20].gnr_l = 40;       // un quart qui vend du GNR : hors méthode
const DED = C.deduirePrixDuMois(quartsFictifs);
if (DED.statut !== 'deduit' || DED.prix.go !== 1.754 || DED.prix.sp95 !== 1.765 || DED.ecartes.length !== 2) throw new Error('déduction fictive rompue');
function confirmation(id) {
  const t = (x) => x.toFixed(3).replace('.', ',') + ' €/L';
  return '<div class="accordion-card rub" id="' + id + '"><div class="rub-corps"><h3 class="surtitre">Prix de vente de décembre 2026 retrouvés</h3>'
    + '<p class="expl">NEXUS a retrouvé ces prix à partir des quarts du mois (litres et montant de la piste). <b>Rien n\'est enregistré tant que vous n\'avez pas confirmé.</b></p>'
    + '<table class="tab conf"><thead><tr><th scope="col">Carburant</th><th scope="col">Prix retrouvé</th></tr></thead><tbody>'
    + '<tr><th scope="row"><span class="pastille" style="--c:var(--carb-id-go)"></span>GO</th><td class="num">' + nw(t(DED.prix.go)) + '</td></tr>'
    + '<tr><th scope="row"><span class="pastille" style="--c:var(--carb-id-sp95)"></span>SP95</th><td class="num">' + nw(t(DED.prix.sp95)) + '</td></tr>'
    + '<tr><th scope="row"><span class="pastille" style="--c:var(--carb-id-gnr)"></span>GNR</th><td class="num nul">Non retrouvé</td></tr></tbody></table>'
    + '<p class="expl">' + DED.qualite.utilises + ' quarts utilisés, ' + DED.qualite.ecartes + ' écartés : <span class="nw">le 11/12, quart 1</span> (montant très éloigné, à vérifier dans Verify, non corrigé) ; <span class="nw">le 21/12, quart 1</span> (vend du GNR : hors de cette déduction seulement, ses litres comptent dans la marge). Écart maximal des quarts utilisés : moins de 1 centime. Le GNR a un prix à saisir.</p>'
    + '<div class="boutons"><button type="button" class="btn-conf">Confirmer ces prix</button><button type="button" class="btn-non">Ne rien enregistrer</button></div></div></div>';
}
const FEN = C.fenetres('mois', '2026-12-29');
if (C.libelleDates(FEN.refDebut, FEN.refFin) !== 'du 1er au 28 nov. 2026') throw new Error('dates de référence');

// ---- formats (espaces ordinaires + nowrap : aucun espace insécable dans le fichier) ----
const grp = (n) => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const virg = (x, d) => x.toFixed(d).replace('.', ',');
const nw = (s) => '<span class="nw">' + s + '</span>';
const euro = (n) => nw((n < 0 ? '−' : '') + grp(n) + ' €');
const sgn = (n) => (n === 0 ? '0 €' : (n > 0 ? '+' : '−') + grp(n) + ' €');
const cls = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : 'nul');
const L = (n) => nw(grp(n) + ' L');
const NOM = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };

function carteGauche(X, est) {
  const tag = (b, mot) => (b ? '<span class="est">' + (mot || 'estimée') + '</span>' : '');
  const lignes = ['go', 'sp95', 'gnr'].map(c => {
    const p = X.parCarburant[c].per, m = eur(p.marge), l = Number(p.V);
    return '<tr><th scope="row"><span class="pastille" style="--c:var(--carb-id-' + c + ')"></span>' + NOM[c] + '</th><td>' + L(l) + '</td><td>' + nw(virg(m * 100 / l, 1) + ' ct') + '</td><td>' + euro(m) + tag(est && X.parCarburant[c].per.estimee, 'estimée') + '</td></tr>';
  }).join('');
  return '<section class="carte" aria-labelledby="{id}-g"><h3 class="surtitre" id="{id}-g">Marge brute sur les ventes</h3>'
    + '<div class="grand"><span class="gros num">' + euro(eur(X.margePer)) + '</span>' + tag(est && X.etats.totalEstime, 'estimée') + '<span class="ct num">' + nw(virg(X.ctParLitre, 2) + ' ct/L') + '</span>' + tag(est && X.etats.ctEstime, 'estimée') + '</div>'
    + '<div class="ligne2"><span class="num">' + L(Number(X.litresPer)) + ' vendus</span><span class="ambre num">' + nw('−' + grp(-eur(X.ecartReference)) + ' €') + ' par rapport à 14 ct/L' + tag(est && X.etats.ecartReferenceEstime, 'estimé') + '</span></div>' + (est ? '<div class="couv">Part confirmée : ' + L(Number(X.etats.litresConfirmes)) + ' sur ' + L(Number(X.etats.litresTotal)) + ' (' + virg(X.etats.couvertureConfirmee * 100, 1) + ' %)</div>' : '')
    + '<div class="filet"></div>'
    + '<table class="tab"><thead><tr><th scope="col">Carburant</th><th scope="col">Ventes</th><th scope="col">Marge/L</th><th scope="col">Marge</th></tr></thead><tbody>' + lignes + '</tbody></table>'
    + '<a class="lien" href="#">Détail des marges <span aria-hidden="true">›</span></a></section>';
}
function carteDroite(id, X, est) {
  const tag = (b, mot) => (b ? '<span class="est">' + (mot || 'estimé') + '</span>' : '');
  const col = (cle, k, i) => {
    const v = eur(X.parCarburant[cle].effets[k]);
    return '<td class="' + cls(v) + ' num">' + nw(sgn(v)) + tag(est && X.parCarburant[cle].effetsEstimes && X.parCarburant[cle].effetsEstimes[k], 'estimé') + '</td>';
  };
  const lignes = ['go', 'sp95', 'gnr'].map(c => '<tr><th scope="row"><span class="pastille" style="--c:var(--carb-id-' + c + ')"></span>' + NOM[c] + '</th>' + col(c, 'vente') + col(c, 'achat') + col(c, 'volume') + '</tr>').join('');
  const aide = (k, t, txt) => '<th scope="col"><button type="button" class="aide" aria-expanded="false" aria-describedby="' + id + '-a-' + k + '">' + t + '<span class="i" aria-hidden="true">i</span></button>'
    + '<span class="bulle" role="tooltip" id="' + id + '-a-' + k + '">' + txt + '</span></th>';
  return '<section class="carte" aria-labelledby="{id}-d"><h3 class="surtitre" id="{id}-d">Variation de la marge</h3>'
    + '<div class="grand"><span class="gros num pos">' + nw(sgn(eur(X.variation))) + '</span>' + tag(est && X.etats.variationEstimee, 'estimé') + '</div>'
    + '<div class="ligne2"><span>Du 1er au 28 nov. 2026 : <span class="num">' + euro(eur(X.margeRef)) + '</span></span></div>' + (est ? '<div class="couv">Variation estimée : une part du coût de décembre est estimée</div>' : '')
    + '<div class="filet"></div>'
    + '<table class="tab"><thead><tr><th scope="col">Carburant</th>'
    + aide('v', 'Vente', 'Effet du prix de vente sur la marge, en euros : litres vendus × (prix de vente de la période − prix de vente de référence).')
    + aide('a', 'Achat', 'Effet du coût d\'achat sur la marge, en euros : litres vendus × (coût moyen de référence − coût moyen de la période).')
    + aide('o', 'Volume', 'Effet des litres vendus en plus ou en moins, en euros : écart de litres × marge par litre de référence.')
    + '</tr></thead><tbody>' + lignes + '</tbody></table>'
    + '<a class="lien" href="#">Expliquer l\'écart <span aria-hidden="true">›</span></a></section>';
}
function rubrique(id, est) {
  const X = est ? RE : R;
  const barre = ['Mois', '3 mois', '6 mois', '12 mois', 'Année civile'].map((t, i) => '<button type="button" class="periode-btn' + (i === 0 ? ' actif' : '') + '" aria-pressed="' + (i === 0) + '">' + t + '</button>').join('');
  return '<div class="accordion-card rub" id="' + id + '">'
    + '<div class="rub-tete"><span class="carb-icon-circle rub-icone" aria-hidden="true"></span><div class="accordion-titles"><span class="accordion-titre">Marge et stock carburant</span><span class="accordion-sous">Marge sur les ventes et évolution par carburant</span></div><button type="button" class="chevron-btn" aria-label="Replier la rubrique" aria-expanded="true"><span class="accordion-chevron" aria-hidden="true">⌄</span></button></div>'
    + '<div class="filet-plein"></div>'
    + '<div class="rub-corps"><div class="barre"><div class="periode-bar rub-periodes" role="group" aria-label="Période">' + barre + '</div><div class="dates num">1–28 déc. 2026 · Données fictives</div></div>'
    + '<div class="deux' + (est ? ' est-actif' : '') + '">' + (carteGauche(X, est) + carteDroite(id, X, est)).replace(/\{id\}/g, id) + '</div>'
    + '<p class="aide-rub">Prix sans taxe : la marge est la différence entre le prix de vente et le coût d\'achat, avant remises fournisseur.</p>'
    + '<a class="pied" href="#"><span>Tarifs et coût moyen du stock</span><span aria-hidden="true">›</span></a></div></div>';
}

// ---- CSS : jetons et composants LUS dans la page de Pilotage ----
const iRoot = page.findIndex(l => l.trim() === ':root{'); if (iRoot < 0) throw new Error(':root introuvable');
let iFin = iRoot; while (page[iFin].trim() !== '}') iFin++;
const racineNuit = page.slice(iRoot, iFin + 1).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const lire = (pref) => { const l = page.find(x => x.trim().startsWith(pref)); if (!l) throw new Error('introuvable dans Pilotage : ' + pref); return l.trim(); };
const jour = page.filter(l => /^\s*:root\[data-theme="jour"\]\{--(bg|carb-id-go)/.test(l)).map(l => l.trim().replace(':root[data-theme="jour"]', '[data-theme="jour"]'));
if (jour.length !== 2) throw new Error('jetons Jour introuvables');
const lignesReelles = ['.accordion-card{', '.accordion-titles{', '.accordion-titre{', '.accordion-sous{', '.accordion-chevron{', '.periode-btn{', '.periode-btn.actif{'].map(lire);
const iBtn = page.findIndex(l => l.trim() === '.periode-btn{');
const btnCorps = page.slice(iBtn, iBtn + 5).map(l => l.trim()).join(' ');
const iIcone = page.findIndex(l => l.trim() === '.carb-icon-circle{');
const icone = page.slice(iIcone, iIcone + 14).map(l => l.trim()).join('\n  ');
const cssReel = [lignesReelles[0], lignesReelles[1], lignesReelles[2], lignesReelles[3], lignesReelles[4], btnCorps, lignesReelles[6], icone].join('\n  ');

const cssPropose = `
  /* proposé : tout ce qui suit est propre à la rubrique ; jetons uniquement, aucune couleur en dur */
  .rub{margin:0; max-width:100%;}
  .rub-tete{display:flex; align-items:center; gap:12px; padding:14px;}
  .rub-icone{width:40px; height:40px; border-radius:12px; --carb-couleur:var(--cyan);}
  .rub-icone::before{inset:8px;}
  .chevron-btn{background:none; border:0; color:var(--text-dim); min-width:44px; min-height:44px; cursor:pointer; font-size:15px;}
  .filet-plein{height:1px; background:var(--hairline);}
  .rub-corps{padding:14px;}
  .barre{display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px 12px; margin-bottom:12px;}
  .rub-periodes{padding:0; flex:1 1 auto; min-width:0; display:flex; flex-wrap:wrap; gap:8px;}
  .rub-periodes .periode-btn{min-height:36px; border-radius:10px;} /* proposé : l'image du gérant montre des angles arrondis de 10 px, pas la pastille de 20 px de la page */
  .dates{font-size:12px; color:var(--text-mid); margin-left:auto;}
  .num{font-family:var(--sans); font-variant-numeric:tabular-nums;}
  .nw{white-space:nowrap;}
  .deux{display:grid; grid-template-columns:1fr; gap:12px;}
  .cadre.large .deux{grid-template-columns:1fr 1fr; grid-template-rows:auto;}
  .carte{background:transparent; border:1px solid var(--hairline); border-radius:14px; padding:14px; min-width:0; display:grid; grid-template-rows:auto auto auto auto 1fr auto; row-gap:8px;}
  .surtitre{font-size:11px; font-weight:600; letter-spacing:0.12em; text-transform:uppercase; color:var(--text-mid);}
  .grand{display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; min-height:38px;}
  .gros{font-size:30px; line-height:1.1; font-weight:700; color:var(--text);}
  .gros.pos{color:var(--green);}
  .ct{font-size:14px; color:var(--text-mid);}
  .ligne2{display:flex; flex-wrap:wrap; justify-content:space-between; gap:4px 12px; font-size:12.5px; color:var(--text-mid); min-height:36px; align-items:flex-start;}
  .ambre{color:var(--amber);}
  .filet{height:1px; background:var(--hairline);}
  .tab{width:100%; border-collapse:collapse; font-size:12.5px; table-layout:fixed;}
  .tab th,.tab td{padding:8px 4px; text-align:right; border-bottom:1px solid var(--hairline); font-variant-numeric:tabular-nums; color:var(--text);}
  .tab thead th{height:32px; padding-top:0; padding-bottom:0; vertical-align:middle; font-size:11px; font-weight:600; color:var(--text-mid); position:relative;}
  .tab th:first-child,.tab td:first-child{text-align:left;}
  .tab tbody tr{height:40px;}
  .tab tbody th{font-weight:600; font-size:12.5px;}
  .tab tbody tr:last-child th,.tab tbody tr:last-child td{border-bottom:0;}
  .tab td.pos{color:var(--green);} .tab td.neg{color:var(--red-texte);} .tab td.nul{color:var(--text-mid);}
  .pastille{display:inline-block; width:10px; height:10px; border-radius:50%; background:var(--c); margin-right:6px; vertical-align:baseline;}
  .aide{background:none; border:0; color:inherit; font:inherit; display:inline-flex; align-items:center; gap:3px; cursor:help; min-height:32px; padding:0 2px; justify-content:flex-end; width:100%; position:relative;}
  .aide::before{content:''; position:absolute; left:0; right:0; top:-6px; bottom:-6px;} /* cible tactile de 44 px sans hauteur visible en plus */
  .aide .i{display:inline-flex; align-items:center; justify-content:center; width:13px; height:13px; border-radius:50%; border:1px solid var(--text-dim); color:var(--text-dim); font-size:9px; font-style:normal; flex:none;}
  .aide:focus-visible,.lien:focus-visible,.pied:focus-visible,.periode-btn:focus-visible,.chevron-btn:focus-visible{outline:2px solid var(--cyan); outline-offset:2px;}
  .bulle{display:none; position:absolute; z-index:5; top:100%; right:0; width:min(240px, 78vw); padding:9px 10px; border-radius:10px; background:var(--panel); border:1px solid var(--hairline); color:var(--text); font-size:12px; font-weight:400; line-height:1.45; letter-spacing:0; text-align:left; box-shadow:0 6px 18px rgba(0,0,0,0.25);}
  .tab thead th:hover .bulle,.tab thead th:focus-within .bulle,.tab thead th.ouvert .bulle{display:block;}
  .lien{align-self:end; color:var(--cyan); font-size:13px; font-weight:600; text-decoration:none; min-height:44px; display:flex; align-items:center;}
  .pied{display:flex; justify-content:space-between; align-items:center; margin-top:14px; padding:0 4px; min-height:48px; border-top:1px solid var(--hairline); color:var(--text-mid); text-decoration:none; font-size:13px; font-weight:600;}
  .est{display:inline-block; margin-left:6px; padding:1px 6px; border:1px solid var(--amber); border-radius:8px; color:var(--amber); font-size:10.5px; font-weight:600; line-height:1.4; white-space:nowrap; vertical-align:middle;}
  .tab td .est{display:block; margin:2px 0 0 auto; width:max-content;}
  .est-actif .tab tbody tr{height:56px;} .est-actif .ligne2{min-height:36px;}
  .couv{font-size:12px; color:var(--text-mid); min-height:18px;}
  .aide-rub{font-size:11.5px; line-height:1.5; color:var(--text-mid); margin-top:10px;}
  .pied span:last-child{color:var(--cyan);}
  .expl{font-size:12.5px; line-height:1.5; color:var(--text-mid); margin:8px 0;} .expl b{color:var(--text);}
  .conf td.num{text-align:right;} .boutons{display:flex; flex-wrap:wrap; gap:8px; margin-top:12px;}
  .btn-conf,.btn-non{min-height:44px; padding:0 14px; border-radius:10px; font:inherit; font-size:13px; font-weight:600; cursor:pointer;}
  .btn-conf{background:var(--cyan); color:var(--bg); border:1px solid var(--cyan);} .btn-non{background:transparent; color:var(--text); border:1px solid var(--hairline);}
`;
const css = `
  ${racineNuit}
  ${jour.join('\n  ')}
  *{box-sizing:border-box; margin:0; padding:0;}
  html,body{background:#06090c; font-family:var(--sans); color:#EDF1F5;}
  body{padding:16px; min-width:1320px;}
  h1.maq-titre{font-size:16px; font-weight:700; margin:0 0 4px;}
  p.maq-note{font-size:12.5px; line-height:1.5; max-width:940px; color:#C3CBD5; margin:0 0 14px;}
  .maq-grille{display:flex; flex-wrap:wrap; gap:24px; align-items:flex-start; margin-bottom:24px;}
  .maq-legende{font-family:var(--mono); font-size:11px; color:#C3CBD5; margin:0 0 6px;}
  .cadre{background:var(--bg); color:var(--text); border:1px solid var(--hairline); padding:12px 0 16px;}
  .cadre .entete{font-family:var(--mono); font-size:11px; color:var(--text-mid); padding:0 12px 8px;}
  .cadre .rub{margin:0 12px;}
  .cadre.t320{width:320px;} .cadre.t390{width:390px;} .cadre.large{width:1280px;}
  .cadre.large .rub{margin:0 20px;}
  ${cssReel}
  ${cssPropose}
`;
const cadre = (theme, taille, idp, est) => '<div class="cadre ' + taille + '" data-theme="' + theme + '"><div class="entete">Station A (fictive) · Carburants Pilotage' + (est ? ' · exemple avec une part estimée' : '') + '</div>' + rubrique(idp, est) + '</div>';
let h = '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Maquette MARGE-STOCK-CARBURANT : rubrique Marge et stock carburant (30/12/2026)</title>\n'
  + '<!--\n  Maquette de la fiche MARGE-STOCK-CARBURANT. Aucune donnée réelle : « Station A (fictive) », cas de recette fictif de Guardian. Chiffres produits par marge-stock-carburant-calculs.js.\n'
  + '  Jetons, boutons de période, pastille de pompe et carte lus dans NEXUS-Carburants-Pilotage-v1.html. Généré par marge-stock-carburant-generer.js. Aucune page n\'est modifiée.\n-->\n'
  + '<style>' + css + '</style>\n</head>\n<body>\n'
  + '<h1 class="maq-titre">Marge et stock carburant : marge sur les ventes et variation de la marge</h1>\n'
  + '<p class="maq-note">Cas de recette fictif (28 premiers jours de décembre contre les 28 premiers jours de novembre). Aucune simulation de baisse de prix. Les colonnes Vente, Achat et Volume s\'expliquent au survol, au clavier (focus) et au toucher. En réel : dates exactes de la période, sans la mention « Données fictives ».</p>\n';
[['320 px', 't320'], ['390 px', 't390']].forEach(([t, k]) => {
  h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, ' + t + '</div>' + cadre('sombre', k, 'n' + k) + '</div><div><div class="maq-legende">Jour, ' + t + '</div>' + cadre('jour', k, 'j' + k) + '</div></div>\n';
});
h += '<h1 class="maq-titre">Exemple avec une part estimée : la mention « estimée » est écrite à côté de chaque chiffre concerné (10 000 L de GO reposent sur une livraison reçue pendant le quart)</h1>\n';
[['390 px', 't390'], ['320 px', 't320']].forEach(([t, k]) => {
  h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, ' + t + '</div>' + cadre('sombre', k, 'en' + k, true) + '</div><div><div class="maq-legende">Jour, ' + t + '</div>' + cadre('jour', k, 'ej' + k, true) + '</div></div>\n';
});
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 1 280 px, avec une part estimée</div>' + cadre('sombre', 'large', 'enl', true) + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Jour, 1 280 px, avec une part estimée</div>' + cadre('jour', 'large', 'ejl', true) + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 1 280 px</div>' + cadre('sombre', 'large', 'nl') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Jour, 1 280 px</div>' + cadre('jour', 'large', 'jl') + '</div></div>\n';
h += '<h1 class="maq-titre">Écran « à confirmer » : prix de vente retrouvés à partir des quarts (aucune écriture automatique)</h1>\n';
[['390 px', 't390'], ['320 px', 't320']].forEach(([t, k]) => {
  const c2 = (th, id) => '<div class="cadre ' + k + '" data-theme="' + th + '"><div class="entete">Station A (fictive) · Prix du mois</div>' + confirmation(id) + '</div>';
  h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, ' + t + '</div>' + c2('sombre', 'cn' + k) + '</div><div><div class="maq-legende">Jour, ' + t + '</div>' + c2('jour', 'cj' + k) + '</div></div>\n';
});
h += '<script>document.querySelectorAll(".aide").forEach(function(b){b.addEventListener("click",function(){var th=b.parentNode,o=th.classList.toggle("ouvert");b.setAttribute("aria-expanded",o);});});</script>\n</body>\n</html>\n';
const sortie = path.join(__dirname, 'marge-stock-carburant-2026-12-30.html');
fs.writeFileSync(sortie, h);
console.log('écrit', sortie, h.length, 'octets');
