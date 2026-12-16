#!/usr/bin/env node
// Maquettes PA-6 : génère les pages statiques (vue, assortiment, simulateur, bandeau) à partir de fragments-pa3.json.
// fragments-pa3.json = fragments de DOM lus sur la page de PA-3 (tête 96ebb5a1159174c137ae297c5f93004fcd1ecf09) servie sur le banc fictif :
// valeurs fictives (« Article fictif 004 », « Station fictive Alpha »), moteur réel, aucune lecture de base. Aucune ligne de page n'est modifiée.
'use strict';
const fs = require('fs'), path = require('path');
const P = JSON.parse(fs.readFileSync(path.join(__dirname, 'fragments-pa3.json'), 'utf8'));
const R = '../../../../', ICO = R + 'assets/icones/v2/';
const ESP = [
  { id: 'vue', fichier: 'vue.html', icone: 'optima-constater', int: 'Constater', nom: "Vue d'ensemble", q: 'Où en suis-je ?', fin: 'Voir où en sont vos achats et vos stocks.' },
  { id: 'assortiment', fichier: 'assortiment.html', icone: 'optima-decider', int: 'Décider', nom: 'Assortiment', q: 'Quels produits privilégier ?', fin: 'Analyser chaque référence et préparer vos décisions.' },
  { id: 'simulateur', fichier: 'simulateur.html', icone: 'optima-anticiper', int: 'Anticiper', nom: 'Simulateur', q: 'Combien commander ?', fin: 'Vérifier les conséquences d\'une commande avant de la passer.' },
];
const NB_EXAMINER = 13, NB_LISTE = P.refs.length;
const img = (ic) => '<picture class="opt-nuit"><source media="(max-width:699px)" srcset="' + ICO + ic + '/' + ic + '-24.svg"><img src="' + ICO + ic + '/' + ic + '@2x.webp" alt="" width="40" height="40"></picture>'
  + '<picture class="opt-jour"><source media="(max-width:699px)" srcset="' + ICO + ic + '/' + ic + '-24-jour.svg"><img src="' + ICO + ic + '/' + ic + '-jour@2x.webp" alt="" width="40" height="40"></picture>';
const nav = (actif) => '<nav class="opt-nav" role="tablist" aria-label="Pilotage des achats">' + ESP.map((e) => {
  const a = e.id === actif;
  return '<a class="opt-carte carte-op" role="tab" href="' + e.fichier + '" id="tab-' + e.id + '" aria-controls="pan-' + e.id + '" aria-selected="' + a + '"' + (a ? ' aria-current="page"' : '') + ' data-onglet="' + e.id + '">'
    + '<span class="opt-pic">' + img(e.icone) + '</span>'
    + '<span class="opt-l1"><span class="opt-int">' + e.int + '</span>' + (a ? '<span class="opt-ici">Vous êtes ici</span>' : '')
    + (e.id === 'assortiment' ? '<span class="opt-compteur" data-compteur="examiner">' + NB_EXAMINER + ' à examiner</span>' : '') + '</span>'
    + '<span class="opt-l2"><b>' + e.nom + '</b> · ' + e.q + '</span><span class="opt-fin">' + e.fin + '</span></a>';
}).join('') + '</nav>';
const actifMobile = (actif) => { const e = ESP.find((x) => x.id === actif); return '<div class="opt-actif-mobile"><b>' + e.nom + ' · ' + e.q + '</b><p>' + e.fin + '</p></div>'; };
const INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5M12 8h.01"></path></svg>';
const horizons = '<div class="ach-m1-horizons" role="group" aria-label="Horizon de financement"><span class="ach-ctx-lib">Horizon</span><button type="button" class="ach-m1-h" aria-pressed="false">15&nbsp;j</button><button type="button" class="ach-m1-h" aria-pressed="true">30&nbsp;j</button><button type="button" class="ach-m1-h" aria-pressed="false">45&nbsp;j</button><button type="button" class="ach-m1-h" aria-pressed="false">60&nbsp;j</button><label class="m-sr" for="mqHor">Horizon libre, en jours</label><input class="ach-champ ach-m1-libre" id="mqHor" type="number" value="30"></div>';
const champs = '<span class="opt-champ-en-ligne"><label class="ach-ctx-lib" for="mqPer">Période</label><select class="ach-champ" id="mqPer"><option>Du 01/11/2026 au 10/11/2026</option></select></span>'
  + '<span class="opt-champ-en-ligne"><label class="ach-ctx-lib" for="mqCat">Catégorie</label><select class="ach-champ" id="mqCat"><option>Toutes les catégories</option></select></span>';
const ligne2Mode1 = '<span data-releve="1"><b>Relevé du 11/11/2026, il y a 9 jours</b> : pas le stock d\'aujourd\'hui</span><span>·</span><span data-historique="1">Analyse historique</span><span>·</span><span data-observation="1">Ventes observées du 14/10 au 10/11/2026 (28&nbsp;j) <span class="ach-fiab" data-niveau="estime">Estimé</span></span><span>·</span><button type="button" class="ach-lien" data-perimetre="1">Voir le périmètre analysé</button>';
const ligne2Mode2 = '<span>Dernière actualisation le 11/11/2026</span><span>·</span><span>Fiabilité de l\'import de la période : <span class="ach-fiab" data-niveau="mesure">Mesuré</span></span><span>·</span><span data-delais="commun">Délai fournisseur supposé de 30&nbsp;jours</span><button type="button" class="ach-delai-info" aria-label="Pourquoi ce délai fournisseur ?">' + INFO + '</button>';
const bandeau = (mode) => {
  const l1 = champs + (mode === 1 ? horizons : ''), l2 = mode === 1 ? ligne2Mode1 : ligne2Mode2;
  const court = mode === 1 ? 'Station fictive Alpha · 01/11 au 10/11/2026 · Relevé il y a 9 jours' : 'Station fictive Alpha · 01/11 au 10/11/2026 · Actualisé le 11/11/2026';
  return '<section class="opt-bandeau carte-op" aria-label="Contexte" data-mode="' + mode + '"><div class="opt-b-desktop"><div class="opt-b1">' + l1 + '</div><div class="opt-b2">' + l2 + '</div></div>'
    + '<details class="opt-b-mobile"><summary><span class="opt-s-txt">' + court + '</span><span class="opt-s-lib">Contexte</span></summary><div class="opt-b-panneau"><div class="opt-b1">' + l1 + '</div><div class="opt-b2">' + l2 + '</div></div></details></section>';
};
const BULLE = '<details class="opt-bulle"><summary aria-label="Règle de la liste">' + INFO + '</summary><p>Références dont le besoin résiduel est supérieur à zéro, classées par valeur immobilisée décroissante.</p></details>';
const liste = () => '<section class="opt-liste" aria-label="À examiner"><div class="opt-liste-tete"><h2>À examiner</h2><span class="opt-liste-nb" data-nb-liste="1">' + NB_LISTE + ' références sur ' + NB_EXAMINER + '</span>' + BULLE + '</div>'
  + '<div class="carte-op"><ol class="opt-lignes" data-a-examiner="1">' + P.refs.map((r, i) => '<li class="opt-ligne" data-ref="' + r.ref + '"><span class="opt-nom"><span class="opt-rang">' + (i + 1) + '</span>' + r.lib + '</span>'
    + '<span class="opt-fait"><span class="ach-fait-lib">Valeur immobilisée</span><span class="ach-fait-val">' + r.val + '</span></span><span class="opt-fait"><span class="ach-fait-lib">Besoin résiduel</span><span class="ach-fait-val">' + r.besoin + '</span></span>'
    + '<a class="ach-btn" href="assortiment.html?ref=' + r.ref + '" data-examiner="' + r.ref + '">Examiner</a></li>').join('') + '</ol></div>'
  + '<div class="opt-action"><a class="ach-btn" href="assortiment.html" data-examiner-tous="1">Examiner les références concernées</a></div></section>';
const FILTRES = [['couverts', 'Couverts', 0, 0], ['partiellement_couverts', 'Partiellement couverts', 11], ['donnees_a_completer', 'Données à compléter', 1], ['prix_achat_a_completer', "Prix d'achat à compléter", 0], ['sans_vente_observee', 'Sans vente observée', 2], ['ruptures_identifiees', 'Ruptures identifiées', 3]];
const filtres = (avecRuptures) => '<div class="ach-filtres" role="group" aria-label="Filtres rapides"><button type="button" class="ach-filtre" data-filtre="toutes" aria-pressed="false">Toutes les références <span class="ach-filtre-n">(16)</span></button>'
  + FILTRES.filter((f) => avecRuptures || f[0] !== 'ruptures_identifiees').map((f) => '<button type="button" class="ach-filtre" data-filtre="' + f[0] + '" aria-pressed="false">' + f[1] + ' <span class="ach-filtre-n">(' + f[2] + ')</span></button>').join('') + '</div>';
const tableau = (ouvrir) => {
  const SEP = '<div class="ach-lg" role="row"'; const parts = P.tab.split(SEP); const tete = parts[0]; let rows = parts.slice(1).map((x) => SEP + x);
  const FERME = '</div>'; rows[rows.length - 1] = rows[rows.length - 1].replace(/<\/div>$/, '');
  // Un tableau de PA-3 classe les égalités dans un autre ordre que la liste courte : la maquette met la référence prioritaire (première de la liste) en tête.
  const k = rows.findIndex((r) => r.indexOf('data-ref="' + P.ligne1 + '"') >= 0); rows.unshift(rows.splice(k, 1)[0]);
  if (ouvrir) {
    let bloc = rows[0].replace('<div class="ach-lg"', '<div class="ach-lg ouvert"').replace('aria-expanded="false"', 'aria-expanded="true"');
    const zone = P.zoneRef.replace(/<h2>[^<]*<\/h2>/, '');
    const det = '<div class="ach-lg-det opt-detail-ref" id="achDeta-' + P.ligne1 + '" role="region" aria-label="Détail de Article fictif 004">' + P.detail.replace(/<button[^>]*data-voir[^>]*>[^<]*<\/button>/, '') + '<section class="ach-zone" aria-label="Graphique de la référence">' + zone.replace(/<button[^>]*data-simuler="[^"]*"[^>]*>([^<]*)<\/button>/, '<a class="ach-btn" href="simulateur.html" data-simuler="' + P.ligne1 + '" data-neutre="">$1</a>') + '</section></div>';
    rows[0] = bloc.replace(/<\/div>$/, det + '</div>');
  }
  return tete + rows.join('') + FERME;
};
const COUT = (titre, actif, contexte, corps, extra) => '<!DOCTYPE html>\n<html lang="fr" data-maquette="pa6">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>' + titre + ' · Maquette PA-6 (données fictives)</title>\n'
  + '<link rel="stylesheet" href="' + R + 'nexus-mouvement.css"><link rel="stylesheet" href="' + R + 'nexus-montant.css"><script src="' + R + 'nexus-theme.js"></script>\n<link rel="stylesheet" href="page-pa3.css"><link rel="stylesheet" href="maquette-ajouts.css"></head>\n'
  + '<body data-station="Station fictive Alpha" data-periode="01/11/2026-10/11/2026" data-categorie="Toutes les catégories" data-ref="' + (contexte.ref || '') + '" data-filtre="' + (contexte.filtre || '') + '" data-espace="' + actif + '">\n'
  + '<div class="mq-coque"><div class="app"><div class="mq-titre"><b>Optima</b><span>Pilotage des achats · <b class="mq-station" data-station="1">Station fictive Alpha</b> · maquette PA-6, données fictives</span></div>\n' + (actif ? nav(actif) + actifMobile(actif) : '') + '\n' + corps + (extra || '') + '\n</div></div></body></html>\n';
const pages = {};
pages['vue.html'] = COUT('Vue d\'ensemble', 'vue', {}, bandeau(1) + '<div id="pan-vue" role="tabpanel" aria-labelledby="tab-vue"><h2 class="m-sr" tabindex="-1" id="opt-h2">Où en suis-je ?</h2>'
  + '<section class="ach-zone" aria-label="Indicateurs" style="margin-top:14px">' + P.kpis + '</section><p class="opt-diag carte-op" data-diagnostic="1">' + P.diag + '</p>' + liste() + '</div>');
const tete = '<div class="opt-filtre-herite carte-op" role="status" data-filtre-herite="1"><span>Filtre : références à examiner, ' + NB_EXAMINER + ' sur 16</span><button type="button" class="ach-lien">Retirer le filtre</button></div>';
// le fragment « filtres » contient déjà la barre d'outils (recherche, tri) : on retire sa rangée de filtres éventuelle avant d'ajouter la nôtre
const outilsPropres = () => P.filtres.replace(/<div class="ach-filtres"[\s\S]*?<\/div><\/div>/, '');
pages['assortiment.html'] = COUT('Assortiment', 'assortiment', { ref: P.ligne1, filtre: 'a_examiner' }, bandeau(1) + '<div id="pan-assortiment" role="tabpanel" aria-labelledby="tab-assortiment"><h2 class="m-sr" tabindex="-1">Quels produits privilégier ?</h2>' + tete
  + '<section class="ach-zone" aria-label="Assortiment" style="margin-top:14px"><div data-zone-tableau="a">' + outilsPropres() + filtres(true)
  + '<p class="ach-mention ach-compte" role="status">' + NB_EXAMINER + ' références. Références à examiner : besoin résiduel positif, par valeur décroissante.</p>' + tableau(true) + '</div></section>'
  + '</div>');
pages['assortiment-sans-ruptures.html'] = pages['assortiment.html'].replace(filtres(true), filtres(false)).replace('<title>Assortiment', '<title>Assortiment, sans le filtre Ruptures identifiées (compte non fourni par le moteur)');
const simEntete = (txt) => '<div class="opt-simu-entete carte-op" role="status" data-simu-entete="1"><span>' + txt + '</span></div>';
pages['simulateur.html'] = COUT('Simulateur', 'simulateur', { ref: P.ligne1 }, bandeau(1) + '<div id="pan-simulateur" role="tabpanel" aria-labelledby="tab-simulateur"><h2 class="m-sr" tabindex="-1">Combien commander ?</h2>'
  + simEntete('Simulation préremplie pour Article fictif 004. <a class="ach-lien" href="assortiment.html">Retour à la référence</a>') + P.simDepuisRef + '</div>');
pages['simulateur-direct.html'] = COUT('Simulateur, accès direct', 'simulateur', {}, bandeau(1) + '<div id="pan-simulateur" role="tabpanel" aria-labelledby="tab-simulateur"><h2 class="m-sr" tabindex="-1">Combien commander ?</h2>'
  + simEntete('Aucune référence choisie : valeurs d\'origine. <a class="ach-lien" href="assortiment.html" data-choisir-reference="1">Choisir une référence</a>') + P.simDirect + '</div>');
pages['bandeau-mode1.html'] = COUT('Bandeau, mode 1', '', {}, bandeau(1) + '<p class="opt-note">Banc de mise en page seulement : le bandeau avec les emplacements 4 à 8 du mode 1 (fiche 5.5).</p>');
pages['bandeau-mode2.html'] = COUT('Bandeau, mode 2', '', {}, bandeau(2) + '<p class="opt-note">Banc de mise en page seulement (jeu d\'essai) : le même bandeau avec l\'emplacement 9 (délai fournisseur) à la place des emplacements 4 à 8.</p>');
for (const [f, h] of Object.entries(pages)) fs.writeFileSync(path.join(__dirname, f), h);
console.log(Object.keys(pages).join('\n'));
