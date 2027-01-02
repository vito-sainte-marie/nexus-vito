#!/usr/bin/env node
'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, incrément 1 : TABLEAU du coût des ventes par mois et par carburant, calculé à partir du stock du 1er.
// OUTIL DE LECTURE SEULE, SANS AUCUNE CONNEXION : il ne se connecte à aucune base, n'ouvre aucun réseau, n'exécute aucune commande.
// Il lit UN fichier JSON, l'INSTANTANÉ, que Guardian produit par des requêtes de lecture seule, FILTRÉES PAR SITE, et qu'il garde HORS DU DÉPÔT.
// Il applique la fonction pure coutDesVentesDuMois (nexus-carburant-cout-couches.js) : aucune seconde formule de coût ici.
//
// USAGE
//   node outils/tableau-cout-stock-debut-mois.js <instantane.json> [--sortie <tableau.txt>] [--json <detail.json>]
//   node outils/tableau-cout-stock-debut-mois.js --aide
//
// FORMAT DE L'INSTANTANÉ : docs/conception/marge-cout-stock-debut-mois-instantane.md (champs, types, unités, origine des colonnes).
// Exemple FICTIF (Station A, fictive) : docs/conception/marge-cout-stock-debut-mois-exemple-fictif.json.
// Un instantané mal formé est REFUSÉ avec un message clair (code de sortie 2) : rien n'est calculé à moitié.
//
// CE QUE L'OUTIL NE FAIT PAS : il n'écrit rien en base, ne branche aucun écran, ne lit pas les déclarations d'origine d'un écart (E = 0 : lot suivant),
// La mesure à la livraison (jaugeage_avant_l, facultative) ne sert qu'au CONTRÔLE de la chaîne du GNR : jamais au calcul du coût.
// L'assemblage (validation, entrées d'un mois, série de mois) vit dans nexus-carburant-cout-instantane.js, PARTAGÉ avec le chargement en mémoire de l'écran.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../nexus-carburant-cout-couches.js');
const I = require('../nexus-carburant-cout-instantane.js');
const { FORMAT, validerInstantane, lireInstantane, entreesDuMois, calculer } = I;


// ---------- le tableau : une ligne par mois et par carburant ----------
const NOMS = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
const ETATS = { calcule: 'calculé', estime: 'estimé', non_calculable: 'non calculable' };
const groupe = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fE = (x) => { if (x === null || x === undefined) return 'n. d.'; const [e, c] = Math.abs(x).toFixed(2).split('.'); return (x < 0 ? '−' : x > 0 ? '+' : '') + groupe(e) + ',' + c + ' €'; };
const fL = (x) => { if (x === null || x === undefined) return 'n. d.'; const [e, c] = String(Math.round(Math.abs(x) * 1000) / 1000).split('.'); return (x > 0 ? '+' : x < 0 ? '−' : '') + groupe(e) + (c ? ',' + c : '') + ' L'; };
const fD = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
function ligneTableau(l) {
  const s = l.resultat.synthese, ee = s.effetEcart, et = s.effetTarif, so = s.soldeAExpliquer, cv = s.couverture;
  const motifs = s.etat === 'non_calculable' ? [s.libelleMotif || s.motifs[0]] : (s.libellesCauses || []);
  const couvert = cv.de ? fD(cv.de) + ' au ' + fD(cv.a) + ' (' + cv.joursCouverts + '/' + cv.joursAttendus + ' jours)' : 'aucun jour couvert';
  let ecart = 'aucun écart calculé';
  if (ee && ee.disponible) {
    if (ee.intervalle) ecart = 'écart entre ' + fL(ee.ecartL.min) + ' et ' + fL(ee.ecartL.max) + (ee.phrase ? ' ; ' + ee.phrase.texte : '');
    else ecart = fL(ee.ecartL) + ' (' + (ee.ecartPct === null ? 'n. d.' : String(ee.ecartPct).replace('.', ',') + ' %') + ')' + (ee.jaugeageAVerifier ? ' ; ' + C.LIBELLE_JAUGEAGE : '') + (ee.phrase ? ' ; ' + ee.phrase.texte : '')
      + (l.carburant === 'gnr' && typeof ee.niveauAttenduL === 'number' ? ' ; stock attendu ' + fL(ee.niveauAttenduL) + ' pour un niveau mesuré de ' + fL(ee.niveauMesureL) : '');   // GNR (décision du gérant du 01/01, question 19) : le stock attendu s\'affiche à côté du calcul sur le niveau mesuré
  } else if (ee && ee.motif) ecart = 'écart non déterminé (' + ee.motif + ')';
  // contrôle du GNR : jaugeage juste avant chaque livraison comparé au stock de la chaîne (jamais dans le coût)
  (s.controleJaugeAvantLivraison || []).forEach((k) => { ecart += ' ; contrôle avant la livraison du ' + fD(k.date) + ' : jaugé ' + fL(k.jaugeAvantL) + ', chaîne ' + fL(k.stockChaineL) + ', écart ' + fL(k.ecartL) + (k.approximatif ? ' (ventes le jour de la livraison : approximatif)' : ''); });
  return {
    mois: l.mois, carburant: NOMS[l.carburant], etat: ETATS[s.etat], motifs: motifs.join(' ; ') || '-', couvert,
    confirmation: s.confirmationCout ? fL(s.confirmationCout.litresConfirmes).replace(/^\+/, '') + ' sur ' + fL(s.confirmationCout.litresVendus).replace(/^\+/, '') : 'n. d.',
    causesQuantite: (s.causesQuantite || []).length ? s.causesQuantite.map((c) => C.LIBELLES_CAUSES[c] || c).join(' ; ') : 'aucune',
    sourceTarif: et && et.disponible ? et.sourceTarif.libelle : '-', effetTarif: et && et.disponible ? fE(et.margeEur) + ' de marge (' + fE(et.coutEur) + ' sur le coût)' : 'non disponible',
    ecart, litresAExpliquer: l.resultat.litresAExpliquer === null || l.resultat.litresAExpliquer === undefined ? 'n. d.' : fL(l.resultat.litresAExpliquer),
    solde: so && so.litres !== null ? fL(so.litres) + ' (nouveau : ' + fL(so.ecartNouveauL) + ')' : 'n. d.' + (so && so.motif ? ' (' + so.motif + ')' : ''),
    manquantes: s.ventesManquantes.jours.length ? s.ventesManquantes.jours.map(fD).join(', ') + ' : marge partielle' : 'aucune',
  };
}
const COLONNES = [['mois', 'Mois'], ['carburant', 'Carburant'], ['etat', 'État'], ['motifs', 'Motifs'], ['couvert', 'Dates couvertes'], ['confirmation', 'Part confirmée du coût d\'achat'], ['causesQuantite', 'Causes de quantité ou de stock (à part)'], ['sourceTarif', 'Source du tarif'], ['effetTarif', 'Effet des changements de tarif'],
  ['ecart', 'Écart de jauge et effet possible'], ['litresAExpliquer', 'Litres à vérifier'], ['solde', 'Solde à expliquer'], ['manquantes', 'Dates manquantes']];
function tableau(calcul) {
  const out = ['Tableau du coût des ventes à partir du stock du 1er. Site : ' + calcul.site + '. Lecture seule, aucune valeur écrite en base.', ''];
  calcul.lignes.forEach((l) => {
    const t = ligneTableau(l);
    out.push(COLONNES.map(([k, nom]) => nom + ' : ' + t[k]).join('\n  ').replace(/^/, '- '));
    out.push('');
  });
  if (calcul.ignores.length) out.push('Mois ignorés : ' + calcul.ignores.map((i) => i.mois + ' (' + i.motif + ')').join(', '), '');
  Object.keys(calcul.cumuls).forEach((c) => {
    const x = calcul.cumuls[c];
    out.push('Cumul de l\'effet des changements de tarif, ' + NOMS[c] + ' : ' + fE(x.coutEur.oppose().euros()) + ' de marge sur ' + x.moisCalcules + ' mois calculé(s) (addition des mois, chacun au tarif de son mois)' + (x.moisSansEffetTarif.length ? ' ; sans tarif : ' + x.moisSansEffetTarif.join(', ') : '') + '.');
  });
  return out.join('\n') + '\n';
}
const enJson = (calcul) => JSON.stringify({ format: 'nexus-cout-stock-debut-mois/sortie-1', site: calcul.site, ignores: calcul.ignores, cumuls: Object.fromEntries(Object.keys(calcul.cumuls).map((c) => [c, { coutEur: calcul.cumuls[c].coutEur.euros(), margeEur: calcul.cumuls[c].coutEur.oppose().euros(), moisCalcules: calcul.cumuls[c].moisCalcules }])),
  lignes: calcul.lignes.map((l) => ({ mois: l.mois, carburant: l.carburant, statut: l.resultat.statut, motif: l.resultat.motif, synthese: l.resultat.synthese })) }, (k, v) => (k === 'exact' ? undefined : v), 2);

// La règle des quarts attendus est CELLE DE L'ÉCRAN, par le même code : nexus-carburants-p0-fixes.js (qualifierJourVentes), lu tel quel dans un bac à sable sans réseau ni document.
// Chargée seulement si l'instantané porte `quarts_attendus` (le chargeur de l'écran l'écrit toujours).
function chargerQualification() {
  const ctx = { console, setInterval() { return 0; }, clearInterval() {}, setTimeout() { return 0; }, clearTimeout() {} }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'nexus-carburants-p0-fixes.js'), 'utf8'), ctx, { filename: 'nexus-carburants-p0-fixes.js' });
  return ctx.NexusCarburantsQualification;
}

// ---------- ligne de commande ----------
const AIDE = 'Usage : node outils/tableau-cout-stock-debut-mois.js <instantane.json> [--sortie <tableau.txt>] [--json <detail.json>]\n'
  + 'Lecture seule, sans connexion. Format de l\'instantané : docs/conception/marge-cout-stock-debut-mois-instantane.md\n';
function main(argv, io) {
  io = io || { lire: (f) => fs.readFileSync(f, 'utf8'), ecrire: (f, t) => fs.writeFileSync(f, t, 'utf8'), sortie: (t) => process.stdout.write(t), erreur: (t) => process.stderr.write(t) };
  const args = argv.slice(), opts = {}; let entree = null;
  while (args.length) {
    const a = args.shift();
    if (a === '--aide' || a === '-h') { io.sortie(AIDE); return 0; }
    if (a === '--sortie' || a === '--json') { const v = args.shift(); if (!v) { io.erreur('option ' + a + ' sans valeur\n'); return 2; } opts[a.slice(2)] = v; }
    else if (a.startsWith('--')) { io.erreur('option inconnue : ' + a + '\n' + AIDE); return 2; }
    else if (entree === null) entree = a;
    else { io.erreur('un seul fichier d\'entrée est attendu\n'); return 2; }
  }
  if (!entree) { io.erreur('aucun fichier d\'instantané donné\n' + AIDE); return 2; }
  for (const k of ['sortie', 'json']) if (opts[k] && path.resolve(opts[k]) === path.resolve(entree)) { io.erreur('refus : le fichier de sortie est le fichier d\'entrée\n'); return 2; }
  let texte;
  try { texte = io.lire(entree); } catch (e) { io.erreur('lecture impossible : ' + e.message + '\n'); return 2; }
  const lu = lireInstantane(texte);
  if (!lu.ok) { io.erreur('Instantané refusé (' + lu.erreurs.length + ' erreur(s)) :\n' + lu.erreurs.map((e) => ' - ' + e).join('\n') + '\n'); return 2; }
  const calcul = calculer(lu.instantane, lu.instantane.quarts_attendus ? { qualifier: chargerQualification().qualifierJourVentes } : undefined), t = tableau(calcul);
  io.sortie(t);
  if (opts.sortie) io.ecrire(opts.sortie, t);
  if (opts.json) io.ecrire(opts.json, enJson(calcul));
  return 0;
}

module.exports = { FORMAT, validerInstantane, lireInstantane, entreesDuMois, calculer, tableau, ligneTableau, enJson, main };
if (require.main === module) process.exit(main(process.argv.slice(2)));
