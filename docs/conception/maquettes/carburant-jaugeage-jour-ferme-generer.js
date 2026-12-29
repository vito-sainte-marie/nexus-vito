'use strict';
// Génère carburant-jaugeage-jour-ferme-2026-12-30.html (maquette de la fiche CARBURANT-JAUGEAGE-JOUR-FERME).
// Les chiffres d'écart et de statut sortent du VRAI moteur (nexus-carburant-moteur.js, calculerCarburant), pas d'une valeur écrite à la main.
// La règle de dérivation ci-dessous est un PROTOTYPE de la fiche : ce n'est pas du code livré. Valeurs fictives : « Station A (fictive) ».
// Usage : node docs/conception/maquettes/carburant-jaugeage-jour-ferme-generer.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RACINE = path.join(__dirname, '..', '..', '..');
const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RACINE, 'nexus-carburant-moteur.js'), 'utf8'), ctx);
const M = ctx.NexusCarburantMoteur;

const CARBURANTS = [['go', 'Gazole'], ['sp95', 'Sans plomb 95'], ['gnr', 'GNR']];
// Relevé du 31/12 (ouverture), ventes du 31/12 (audits), relevé du 02/01 à 06:10 (ouverture). Aucune vente ni livraison le 01/01.
const R31 = { go: 18400, sp95: 12600, gnr: 9800 };
const V31 = { go: 1250, sp95: 1480, gnr: 310 };
const R02 = { go: 17120, sp95: 11090, gnr: 9480 };

function fmt(n, dec) {
  const v = Math.abs(n).toFixed(dec || 0).split('.');
  const entier = v[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (n < 0 ? '-' : '') + entier + (v[1] ? ',' + v[1] : '');
}
const ech = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// PROTOTYPE de la règle (option a, valeur dérivée). Entrées déjà lues par la page ; aucune écriture.
function deriver({ ferme, ventesJour, livraisonJour, releveSuivant }) {
  if (!ferme) return { etat: 'non_ferme' };
  if (ventesJour || livraisonJour) return { etat: 'refus_activite' };
  if (!releveSuivant) return { etat: 'attente_releve' };
  return { etat: 'derive', niveaux: releveSuivant.niveaux, le: releveSuivant.le };
}

function ligneCarburant(cle, nom, niveau, ventes) {
  const r = M.calculerCarburant({ dernierReel: R31[cle], reelDuJour: niveau, livraison: 0, mouvement: 0, ventes });
  return { nom, niveau, ventes, ecart: r.ecart, statut: r.statut };
}

function carte(titre, sous, lignes, note, sansEcart) {
  let h = '<div class="card"><div class="section-label">' + ech(titre) + '</div>';
  if (sous) h += '<div class="bandeau">' + sous + '</div>';
  lignes.forEach(l => {
    h += '<div class="carb"><div class="carb-nom">' + ech(l.nom) + '</div><div class="carb-grille">'
      + '<span class="lbl">Niveau</span><span class="val">' + (l.niveau == null ? 'en attente' : fmt(l.niveau) + ' L') + '</span>'
      + (sansEcart
        ? '<span class="lbl">Ventes du jour</span><span class="val">aucune vente ce jour</span></div></div>'
        : '<span class="lbl">' + (l.libVentes || 'Ventes du jour') + '</span><span class="val">' + (l.ventes == null ? 'à saisir' : fmt(l.ventes) + ' L') + '</span>'
          + '<span class="lbl">Écart</span><span class="val">' + (l.ecart == null ? 'non calculé' : (l.ecart > 0 ? '+' : '') + fmt(l.ecart) + ' L') + '</span>'
          + '<span class="lbl">Statut</span><span class="val">' + (l.statut ? ech(l.statut) : 'non calculé') + '</span></div></div>');
  });
  if (note) h += '<div class="note">' + note + '</div>';
  return h + '</div>';
}

// Cas 1 : jour non travaillé, relevé du 02/01 présent, aucune vente ni livraison le 01/01.
const rel = { niveaux: R02, le: '02/01 à 06:10' };
const d1 = deriver({ ferme: true, ventesJour: 0, livraisonJour: 0, releveSuivant: rel });
if (d1.etat !== 'derive') throw new Error('prototype incohérent');
const lignes1 = CARBURANTS.map(([c, n]) => ligneCarburant(c, n, d1.niveaux[c], 0));
// Contrôle de cohérence annoncé dans la fiche : l'écart du 02/01 (fenêtre 31/12 inclus, 02/01 exclu) est le même que celui dérivé du 01/01.
const lignes2 = CARBURANTS.map(([c, n]) => { const r = M.calculerCarburant({ dernierReel: R31[c], reelDuJour: R02[c], livraison: 0, mouvement: 0, ventes: V31[c] + 0 }); return { cle: c, ecart: r.ecart }; });
CARBURANTS.forEach(([c], i) => {
  const r1 = M.calculerCarburant({ dernierReel: R31[c], reelDuJour: R02[c], livraison: 0, mouvement: 0, ventes: V31[c] });
  if (r1.ecart !== lignes2[i].ecart) throw new Error('écart différent');
});
const lignesJ1 = CARBURANTS.map(([c, n]) => { const r = M.calculerCarburant({ dernierReel: R31[c], reelDuJour: R02[c], livraison: 0, mouvement: 0, ventes: V31[c] }); return { nom: n, niveau: R02[c], ventes: 0, ecart: r.ecart, statut: r.statut }; });

const bandeauDerive = '<b>Jour non travaillé</b> : niveau repris du relevé du 02/01 à 06:10. Rien n\'est enregistré pour le 01/01.';
const noteEcart = 'Aucun écart n\'est affiché le 01/01 : l\'écart de la période (ventes du 31/12) se lit une seule fois, sur la carte du 02/01.';

// Cas 2 : ventes enregistrées malgré la fermeture : on ne dérive rien.
const d2 = deriver({ ferme: true, ventesJour: 420, livraisonJour: 0, releveSuivant: rel });
const lignes2b = CARBURANTS.map(([c, n]) => ({ nom: n, niveau: null, ventes: c === 'go' ? 420 : 0, ecart: null, statut: null }));
const bandeauRefus = '<b class="alerte">Ventes enregistrées un jour non travaillé</b> : le niveau du 01/01 n\'est pas repris. Saisissez le jaugeage du 01/01 ou corrigez la fermeture.';

// Cas 3 : relevé du 02/01 absent.
const d3 = deriver({ ferme: true, ventesJour: 0, livraisonJour: 0, releveSuivant: null });
const lignes3 = CARBURANTS.map(([c, n]) => ({ nom: n, niveau: null, ventes: 0, ecart: null, statut: null }));
const bandeauAttente = '<b>Jour non travaillé</b> : le niveau sera repris du relevé du 02/01, pas encore saisi.';
if (d2.etat !== 'refus_activite' || d3.etat !== 'attente_releve') throw new Error('prototype incohérent');

function cadre(theme, taille, contenu) {
  return '<div class="cadre ' + taille + '" data-theme="' + theme + '"><div class="phone">' + contenu + '</div></div>';
}
function attente(theme, taille) {
  return '<div class="card"><div class="section-label">Jaugeages en attente</div>'
    + '<div class="a-traiter">0 jaugeage en attente</div><div class="note">Le 01/01 n\'y figure plus : c\'est un jour non travaillé.</div></div>';
}
function avant() {
  return '<div class="card"><div class="section-label">Aujourd\'hui</div><div class="a-traiter ambre">1 jaugeage en attente</div>'
    + '<div class="puce">01/01</div><div class="note">Ces jours n\'ont pas encore de relevé enregistré, les écarts se recalculent automatiquement une fois complétés.</div></div>';
}

const nom = 'Station A (fictive)';
function cas(theme, taille) {
  return cadre(theme, taille,
    '<div class="entete">' + nom + ' · jeudi 01/01 · jour non travaillé</div>'
    + avant().replace('Aujourd\'hui', 'Aujourd\'hui, comme en production') + '<div class="sep"></div>'
    + attente(theme, taille)
    + carte(nom + ' · 01/01 (jour non travaillé)', bandeauDerive, lignesJ1, noteEcart, true)
    + carte(nom + ' · 02/01 (relevé de 06:10)', null, lignesJ1.map(l => Object.assign({}, l, { ventes: null })).map((l, i) => Object.assign(l, { ventes: V31[CARBURANTS[i][0]], libVentes: 'Ventes depuis le 31/12' })), 'Ventes comptées depuis le relevé du 31/12 : le 31/12 et le 01/01 (aucune vente). L\'écart est calculé par le moteur et n\'apparaît qu\'ici.'));
}
function variantes(theme, taille) {
  return cadre(theme, taille,
    carte(nom + ' · 01/01 (ventes malgré la fermeture)', bandeauRefus, lignes2b, 'Aucune valeur dérivée : un jour avec ventes ou livraison n\'est pas un jour sans mouvement.')
    + '<div class="sep"></div>'
    + carte(nom + ' · 01/01 (relevé du 02/01 absent)', bandeauAttente, lignes3, 'Le jour reste « en attente » tant que le relevé du lendemain n\'existe pas.'));
}

const css = `
  :root,[data-theme="sombre"]{--bg:#0B0F14; --panel:#141B22; --panel-raised:#1A222C; --hairline:#242E38; --text:#EDF1F5; --text-mid:#8A96A5; --amber:#F5A623; --green:#34D399; --mono:'IBM Plex Mono',monospace; --sans:'IBM Plex Sans',sans-serif;}
  [data-theme="jour"]{--bg:#F4F6F8; --panel:#FFFFFF; --panel-raised:#EEF2F5; --hairline:#D5DCE3; --text:#17202A; --text-mid:#4A5663; --amber:#A66A00; --green:#0E7A55;}
  *{box-sizing:border-box; margin:0; padding:0;}
  html,body{background:#06090c; font-family:var(--sans); color:#EDF1F5;}
  body{padding:16px; min-width:1320px;}
  h1.maq-titre{font-size:16px; font-weight:700; margin:0 0 4px;}
  p.maq-note{font-size:12.5px; line-height:1.5; max-width:940px; color:#C3CBD5; margin:0 0 14px;}
  .maq-grille{display:flex; flex-wrap:wrap; gap:24px; align-items:flex-start; margin-bottom:24px;}
  .maq-legende{font-family:var(--mono); font-size:11px; color:#C3CBD5; margin:0 0 6px; max-width:520px;}
  .cadre{background:var(--bg); color:var(--text); border:1px solid var(--hairline);}
  .cadre.etroit{width:390px;} .cadre.large{width:1280px;}
  .phone{width:100%; max-width:560px; margin:0 auto; padding:16px;}
  .cadre.large .phone{max-width:860px;}
  .card{background:var(--panel); border:1px solid var(--hairline); border-radius:12px; padding:16px; margin-bottom:12px;}
  .entete{font-family:var(--mono); font-size:11px; color:var(--text-mid); margin-bottom:10px;}
  .section-label{font-family:var(--mono); font-size:11px; letter-spacing:.08em; text-transform:uppercase; color:var(--text-mid); margin-bottom:10px;}
  .bandeau{background:var(--panel-raised); border:1px solid var(--hairline); border-radius:8px; padding:8px 10px; font-size:12.5px; line-height:1.45; margin-bottom:10px;}
  .alerte{color:var(--amber);}
  .a-traiter{font-weight:600; font-size:13px; margin-bottom:6px;} .a-traiter.ambre{color:var(--amber);}
  .puce{display:inline-block; font-family:var(--mono); font-size:12px; border:1px solid var(--amber); color:var(--amber); border-radius:999px; padding:8px 14px; margin-bottom:8px;}
  .carb{border-top:1px solid var(--hairline); padding:8px 0;} .carb:first-of-type{border-top:0;}
  .carb-nom{font-weight:600; font-size:13px; margin-bottom:4px;}
  .carb-grille{display:grid; grid-template-columns:1fr auto; gap:2px 12px; font-size:12.5px;}
  .lbl{color:var(--text-mid);} .val{font-family:var(--sans); font-variant-numeric:tabular-nums; font-weight:600; text-align:right;}
  .note{font-size:12px; line-height:1.5; color:var(--text-mid); margin-top:8px;}
  .sep{height:8px;}
  .cadre.large .carb-grille{grid-template-columns:repeat(4, 1fr auto);}
`;

let h = '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Maquette CARBURANT-JAUGEAGE-JOUR-FERME (30/12/2026)</title>\n'
  + '<!--\n  Maquette de la fiche CARBURANT-JAUGEAGE-JOUR-FERME, option (a) : valeur DÉRIVÉE, rien d\'écrit. Aucune donnée réelle : « Station A (fictive) », valeurs inventées.\n'
  + '  Les écarts et les statuts sont calculés par le vrai moteur (nexus-carburant-moteur.js, calculerCarburant) ; la règle de dérivation est un prototype de la fiche, pas du code livré.\n'
  + '  Généré par docs/conception/maquettes/carburant-jaugeage-jour-ferme-generer.js. Jetons de la charte seulement.\n-->\n'
  + '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">\n<style>' + css + '</style>\n</head>\n<body>\n'
  + '<h1 class="maq-titre">Jour non travaillé : le jaugeage du lendemain matin tient lieu de niveau (option a, rien d\'écrit)</h1>\n'
  + '<p class="maq-note">Exemple fictif : le 01/01 est un jour non travaillé (fermeture saisie), le relevé du 02/01 est fait à 06:10. Sans cette règle, le 01/01 reste « 1 jaugeage en attente ». Avec elle, la page affiche le niveau du relevé du 02/01 et « aucune vente ce jour » (pas d\'écart le 01/01 : il se lit une seule fois, le 02/01, calculé par le moteur), et la liste des jaugeages en attente ne contient plus le 01/01. Les cartes du bas montrent les deux cas où l\'on ne dérive rien.</p>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 390 px : cas nominal</div>' + cas('sombre', 'etroit') + '</div>'
  + '<div><div class="maq-legende">Jour, 390 px : cas nominal</div>' + cas('jour', 'etroit') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 1 280 px : cas nominal</div>' + cas('sombre', 'large') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Jour, 1 280 px : cas nominal</div>' + cas('jour', 'large') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 390 px : cas où l\'on ne dérive rien</div>' + variantes('sombre', 'etroit') + '</div>'
  + '<div><div class="maq-legende">Jour, 390 px : cas où l\'on ne dérive rien</div>' + variantes('jour', 'etroit') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Nuit, 1 280 px : cas où l\'on ne dérive rien</div>' + variantes('sombre', 'large') + '</div></div>\n';
h += '<div class="maq-grille"><div><div class="maq-legende">Jour, 1 280 px : cas où l\'on ne dérive rien</div>' + variantes('jour', 'large') + '</div></div>\n';
h += '</body>\n</html>\n';

if (/[\u00a0\u202f\u2014]/.test(h)) throw new Error('caractère interdit dans la maquette');
fs.writeFileSync(path.join(__dirname, 'carburant-jaugeage-jour-ferme-2026-12-30.html'), h);
console.log('maquette écrite : ' + h.length + ' caractères');
console.log(JSON.stringify(lignesJ1.map(l => [l.nom, l.niveau, l.ecart, l.statut])));
