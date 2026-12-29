'use strict';
// DIR-3 : générateur de la maquette « Brief : périodes et titres justes ».
// Usage : node docs/conception/maquettes/dir3-generer-maquette.js   (écrit dir3-brief-periodes-titres-2026-12-29.html à côté de ce fichier)
//
// Règle de la maquette (leçon de #766) : tout texte « Aujourd'hui » est la sortie RÉELLE des moteurs de l'arbre de travail
// (nexus-secteurs-moteur.js, nexus-lectures-brief.js, nexus-date-donnees.js), alimentés par des entrées fictives (« Station A (fictive) »).
// Les textes « Proposé » sont produits par les fonctions pures de ce fichier, qui écrivent la règle de la fiche : ce sont ELLES que le lot de code
// reprendra dans les moteurs. Aucune lecture de base, aucun réseau, aucune horloge (les dates sont des constantes fictives).
const fs = require('fs'), path = require('path');
global.window = global;
const RACINE = path.join(__dirname, '..', '..', '..');
['nexus-boussole-moteur.js', 'nexus-carburant-moteur.js', 'nexus-secteurs-moteur.js', 'nexus-lectures-brief.js', 'nexus-date-donnees.js'].forEach(f => require(path.join(RACINE, f)));
const S = global.NexusSecteursMoteur, L = global.NexusLecturesBrief, DD = global.NexusDateDonnees;

// ---------- utilitaires de texte ----------
// Les espaces fines des milliers (U+202F) et insécables sont écrites en espace ordinaire ; les tirets des anciens textes sont transcrits par une virgule.
const net = t => String(t == null ? '' : t).replace(/[\u202f\u00a0]/g, ' ').replace(/ [\u2014\u2013] /g, ', ').replace(/[\u2014\u2013]/g, '-');
const E = t => net(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const nombre = n => net(Math.round(n).toLocaleString('fr-FR'));
const pct = x => (x >= 0 ? '+' : '\u2212') + Math.abs(x * 100).toFixed(1).replace('.', ',') + ' %';
const jjmm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const jjmmaaaa = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const liste = noms => noms.length <= 1 ? noms.join('') : noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1];

// ---------- entrées fictives ----------
const entree = (id, label) => ({ id, label, icone: '*', cible: 'NEXUS-' + label + '.html' });
const ENTREES = [entree('carburants', 'Carburants'), entree('commerce', 'Boutique'), entree('marge', 'Marge'), entree('fdj', 'FDJ'), entree('operations', 'Opérations')];
const JOUR = '2026-12-28';
// Carburants : 7 jours au 28/12. Fenêtre actuelle sans un quart (18 quarts) contre 21 quarts pour les 7 jours précédents.
const LITRES = { actuel: 38940, reference: 46350 };
const evolCarb = (LITRES.actuel - LITRES.reference) / LITRES.reference;
const carb = (statuts, evolution, aucunReleve, quarts) => ({
  controle: { aucunReleve: !!aucunReleve, parCarburant: aucunReleve ? null : { go: { statut: statuts[0], ecart: statuts[0] === 'Sous contrôle' ? 5 : -340 }, sp95: { statut: statuts[1], ecart: -10 }, gnr: { statut: statuts[2], ecart: 0 } } },
  volumeSemaine: LITRES.actuel, evolution, produitMoteur: null, fraicheur: { mode: 'jour' },
  ventesFenetre: { debut: '2026-12-22', fin: JOUR, nbQuartsLitrage: quarts, dernierLitrageLe: JOUR, comparaisonPartielle: false },
});
const CARB = {
  corriger: carb(['À corriger', 'Sous contrôle', 'Sous contrôle'], 0.01, false, 21),
  confirmer: carb(['À surveiller', 'Sous contrôle', 'Sous contrôle'], 0.01, false, 21),
  recul18: carb(['Sous contrôle', 'Sous contrôle', 'Sous contrôle'], evolCarb, false, 18),
  recul21: carb(['Sous contrôle', 'Sous contrôle', 'Sous contrôle'], evolCarb, false, 21),
};
// Boutique : CA de 7 jours (15 au 21/12) contre 7 jours précédents ; dernière donnée au 21/12 (les ventes boutique s'arrêtent huit jours avant la situation).
const CA = { actuel: 18400, reference: 20909 };
const facteurs = ev => ({ margeReelle: null, margeOfficielle: null, cibleMarge: null, evolutionReelle: ev, dateFinPaire: '2026-12-21', caPaireActuelleTotal: CA.actuel, paireActuelle: { debut: '2026-12-15', fin: '2026-12-21' }, periodeEnCours: false });
const evolCa = (CA.actuel - CA.reference) / CA.reference;
// FDJ : 12 quarts contrôlés contre 14 (2 quarts par jour attendus, un jour manquant).
const FDJ = { actuel: 9100, reference: 11375, quartsActuel: 12, quartsReference: 14 };
const evolFdj = (FDJ.actuel - FDJ.reference) / FDJ.reference;
const fdjResume = ev => ({ nbQuartsControles: FDJ.quartsActuel, caGrattage: FDJ.actuel, evolutionCa: ev, jeuMoteur: null, nbEcarts: 0, fraicheur: { mode: 'jour' } });
const OPS = { constatTempo: { totalJours: 10, detailOperations: 5, dernierJourExploitableLe: JOUR }, controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, risqueStockTotal: 0, phrasesRisqueCaisse: [] };
const construire = d => S.construireSecteurs(ENTREES, { ...OPS, jourStation: JOUR, ...d });

// ---------- Points 1 et 4 : couverture et titre carburant (règle proposée) ----------
// Règle de couverture : deux fenêtres sont comparables seulement si elles ont la même couverture (même nombre de quarts, même durée en jours).
function couvertureCarburants(quartsActuel, quartsReference) {
  return { actuelle: quartsActuel, reference: quartsReference, comparable: quartsActuel === quartsReference };
}
// Titre du frein carburant : le motif réel, jamais un titre unique. Le statut vient du moteur, inchangé ; seule la présentation change.
function titreCarburantPropose(statut, couverture) {
  if (statut === 'À corriger') return 'Écart carburant à corriger';
  if (statut === 'À confirmer') return 'Relevé carburant à confirmer';
  if (statut === 'À relancer') return couverture.comparable ? 'Ventes carburant en recul' : 'Ventes carburant : périodes non comparables';
  return null;
}
function phraseVolumes(unite, actuel, reference, couvActuel, couvReference, libActuel, libReference) {
  return `${libActuel} : ${nombre(actuel)} ${unite} sur ${couvActuel}. ${libReference} : ${nombre(reference)} ${unite} sur ${couvReference}.`;
}
function detailCarburantPropose(statut, couverture, detailMoteur) {
  if (statut !== 'À relancer') return detailMoteur;
  const v = phraseVolumes('L', LITRES.actuel, LITRES.reference, `${couverture.actuelle} quarts`, `${couverture.reference} quarts`, '7 jours au 28/12', '7 jours précédents');
  return couverture.comparable ? `${v} Évolution : ${pct(evolCarb)}, mêmes couvertures. ${detailMoteur}` : `${v} Couvertures différentes : aucune évolution n'est établie.`;
}

// ---------- Point 3 : « renseignés » ----------
function fiabiliteProposee(secteurs, lectures) {
  const renseignes = secteurs.filter(s => s.confiance === 'RÉEL'), non = secteurs.filter(s => s.confiance !== 'RÉEL');
  const n = renseignes.length;
  const tete = `${n} secteur${n > 1 ? 's' : ''} renseigné${n > 1 ? 's' : ''}` + (non.length ? `. Non renseigné${non.length > 1 ? 's' : ''} : ${liste(non.map(s => s.label))}` : '');
  // Même suite que le texte actuel (dates, dimensions non mesurées) : on ne remplace que la première phrase.
  const reste = lectures.fiabilite.resume.replace(/^[^.]*\.\s?/, '');
  return `${tete}.${reste ? ' ' + reste : ''}`;
}
function performanceProposee(secteurs, lectures) {
  const l = lectures.performance;
  if (!l.mesures) return lectures.performance.resume;
  const noms = secteurs.filter(s => l.nonMesurees.includes(s.id)).map(s => s.label);
  const corps = l.lignes.map(x => x.nom + ' ' + x.texte).join(' ; ');
  return `${l.mesures} secteur${l.mesures > 1 ? 's' : ''} renseigné${l.mesures > 1 ? 's' : ''} : ${corps}.${noms.length ? ` Non renseigné${noms.length > 1 ? 's' : ''} : ${liste(noms)}.` : ''}`;
}

// ---------- Point 5 : verdict et lecture sans conclusion injustifiée ----------
function verdictPropose(secteurs) {
  const reels = secteurs.filter(s => s.confiance === 'RÉEL'), non = secteurs.filter(s => s.confiance !== 'RÉEL');
  const aTraiter = reels.filter(s => ['À corriger', 'À confirmer', 'À relancer', 'À surveiller', 'Sous la cible', 'En repli'].includes(s.statut));
  if (aTraiter.length) return null; // inchangé : le moteur actuel écrit déjà un constat par statut
  if (!non.length) return "Rien à corriger ni à surveiller dans les 5 secteurs renseignés.";
  const n = reels.length;
  return `${n} secteur${n > 1 ? 's' : ''} renseigné${n > 1 ? 's' : ''} (${liste(reels.map(s => s.label))}) : rien à corriger ni à surveiller. Non renseigné${non.length > 1 ? 's' : ''} : ${liste(non.map(s => s.label))}. Aucune lecture d'ensemble n'est possible.`;
}
function lectureDirecteurPropose(secteurs, actuelle) {
  const ops = secteurs.find(s => s.id === 'operations');
  if (/globalement stable/.test(actuelle) && ops) return "Opérations est à corriger : la récurrence des écarts opérationnels fragilise la fiabilité des données remontées. Une correction de procédure limiterait ce bruit.";
  if (/évolue normalement/.test(actuelle)) {
    const non = secteurs.filter(s => s.confiance !== 'RÉEL');
    return non.length ? `Aucune lecture croisée possible : ${secteurs.length - non.length} secteur${secteurs.length - non.length > 1 ? 's' : ''} renseigné${secteurs.length - non.length > 1 ? 's' : ''}, non renseigné${non.length > 1 ? 's' : ''} : ${liste(non.map(s => s.label))}.` : actuelle;
  }
  return actuelle;
}

// ---------- Point 6 : priorité (ordre) et preuve (confiance) ----------
const niveauConfianceActuel = p => (p.validable && !p.limites) ? 'Élevé' : 'Moyen'; // copie de NEXUS-Brief-v1.html, function niveauConfiance
function niveauPreuvePropose(p) {
  if (!p.preuve || p.confiance === 'C' || p.confiance === 'D') return 'a_verifier';
  if (p.limites || p.confiance === 'B') return 'moyenne';
  return 'elevee';
}
const LIB_PREUVE = { elevee: 'Confiance élevée', moyenne: 'Confiance moyenne', a_verifier: 'À vérifier sur place' };
// Décisions fictives, dans l'ordre d'affichage (le rang n'entre dans aucun calcul de preuve).
const DECISIONS = [
  { teaser: 'Faites compter le rayon Boissons : un écart de mouvement de stock reste inexpliqué.', validable: false, preuve: null, limites: "NEXUS n'a aujourd'hui aucun comptage physique en base pour l'affirmer." },
  { teaser: "Contrôlez le prix d'achat de la Boisson A 2 L : sa marge est inférieure de 11,6 points à celle du rayon.", validable: true, preuve: 'Marge 18,4 % contre 30,0 % sur 14 jours, 62 ventes.', limites: null },
  { teaser: 'Allez voir un employé : un écart de 40 € reste non justifié au quart du matin.', validable: false, preuve: 'Écart de 40,00 € au quart du matin du 27/12.', limites: "Attribution par quart (employé seul sur le quart), ne remplace pas une vérification directe." },
];

// ---------- calculs réels ----------
const sectCorriger = construire({ carburants: CARB.corriger, facteurs: facteurs(0.02), fdjResume: fdjResume(0.02) });
const sectConfirmer = construire({ carburants: CARB.confirmer, facteurs: facteurs(0.02), fdjResume: fdjResume(0.02) });
const sectRecul18 = construire({ carburants: CARB.recul18, facteurs: facteurs(evolCa), fdjResume: fdjResume(evolFdj) });
const sectRecul21 = construire({ carburants: CARB.recul21, facteurs: facteurs(evolCa), fdjResume: fdjResume(evolFdj) });
const sectVides = construire({ carburants: null, facteurs: null, fdjResume: null });
const sectOpsCorriger = construire({ carburants: carb(['Sous contrôle', 'Sous contrôle', 'Sous contrôle'], 0.02, false, 21), facteurs: facteurs(0.03), fdjResume: fdjResume(0.02), nbCritiquesCaisse: 1, phrasesRisqueCaisse: ['1 écart de 12,00 € au quart du matin.'] });
const par = (ss, id) => ss.find(s => s.id === id);

// ---------- rendu ----------
const carte = (titre, corps, type) => `<div class="carte ${type}"><div class="tete"><span class="nom">${E(titre)}</span><span class="tag ${type}">${type === 'avant' ? "Aujourd'hui (moteur réel)" : 'Proposé'}</span></div>${corps}</div>`;
const lg = (a, b) => `<div class="lg"><span>${E(a)}</span><b>${E(b)}</b></div>`;
const p = t => `<p class="txt">${E(t)}</p>`;
const paire = (avant, apres) => `<div class="paire">${avant}${apres}</div>`;

function blocs() {
  const out = [];
  // 1. Couverture des périodes comparées (Carburants, FDJ, Boutique)
  const couv = couvertureCarburants(18, 21);
  const cA = par(sectRecul18, 'carburants'), cF = par(sectRecul18, 'fdj'), cC = par(sectRecul18, 'commerce');
  out.push(`<div><h3>1. Deux périodes qui n'ont pas la même couverture : aucune conclusion de baisse</h3>` + paire(
    carte('Carburants', lg('Performance', cA.lecture.performance.texte) + lg('Période', cA.lecture.performance.total.periode) + lg('Couverture', `litrage de ${cA.lecture.performance.total.quarts} quarts sur 7 jours`) + p(cA.changement), 'avant'),
    carte('Carburants', lg('Performance', 'évolution non établie') + lg('Période', cA.lecture.performance.total.periode) + lg('7 jours au 28/12', `${nombre(LITRES.actuel)} L, ${couv.actuelle} quarts`) + lg('7 jours précédents', `${nombre(LITRES.reference)} L, ${couv.reference} quarts`) + p("Couvertures différentes : aucune évolution n'est établie."), 'apres')) + paire(
    carte('FDJ', lg('Performance', cF.lecture.performance.texte) + lg('Période', cF.lecture.performance.total.periode), 'avant'),
    carte('FDJ', lg('Performance', 'évolution non établie') + lg('7 jours au 28/12', `${nombre(FDJ.actuel)} €, ${FDJ.quartsActuel} quarts contrôlés`) + lg('7 jours précédents', `${nombre(FDJ.reference)} €, ${FDJ.quartsReference} quarts contrôlés`) + p("Un jour manque : 12 quarts contre 14. Aucune évolution n'est établie."), 'apres')) +
    `<p class="note">Boutique : la comparaison se fait en ventes moyennes par jour sur deux périodes de durée connue (7 jours contre 7 jours). Aujourd'hui : ${E(cC.lecture.performance.texte)}. Un jour sans vente à l'intérieur d'une période n'est pas détectable (les lignes de produits sont agrégées par période) : la couverture de la Boutique est la durée en jours, dite telle quelle.</p></div>`);
  // 2. En-tête et cartes : période, couverture, dernière donnée
  const axesAv = sectRecul18.map(s => ({ ...s }));
  const recente = DD.recente(axesAv);
  const dateBoutique = par(sectRecul18, 'commerce').lecture.donnees.date;
  out.push(`<div><h3>2. En-tête et cartes : situation, période, couverture, dernière donnée</h3>` + paire(
    carte('En-tête (Zone 1)', lg('Station', 'Station A (fictive)') + lg('Période', '21 déc. - 27 déc.') + lg('Données au', DD.formater(recente).slice(0, 5)) + lg('Couverture', `Données : ${sectRecul18.filter(s => s.confiance === 'RÉEL').length} secteurs sur ${sectRecul18.length}`), 'avant'),
    carte('En-tête (Zone 1)', lg('Station', 'Station A (fictive)') + lg('Période', '21 déc. - 27 déc.') + lg('Situation', `Situation au ${DD.formater(recente)} · ventes boutique arrêtées au ${DD.formater(dateBoutique)}`) + lg('Couverture', `${sectRecul18.filter(s => s.confiance === 'RÉEL').length} secteurs renseignés`), 'apres')) + paire(
    carte('Carte Carburants (Zone 2)', lg('Résultat', nombre(LITRES.actuel) + ' L') + lg('Période', cA.lecture.performance.total.periode) + lg('Couverture', `litrage de ${cA.lecture.performance.total.quarts} quarts sur 7 jours`) + lg('Pied', 'Données au ' + jjmm(JOUR)), 'avant'),
    carte('Carte Carburants (Zone 2)', lg('Résultat', nombre(LITRES.actuel) + ' L') + lg('Période', cA.lecture.performance.total.periode) + lg('Couverture', '18 quarts, contre 21 les 7 jours précédents') + lg('Pied', 'Données au ' + jjmm(JOUR)), 'apres')) + paire(
    carte('Carte Boutique (Zone 2)', lg('Résultat', nombre(CA.actuel) + ' €') + lg('Période', par(sectRecul18, 'commerce').lecture.performance.total.periode) + lg('Couverture', 'non dite') + lg('Pied', 'Données au ' + jjmm(dateBoutique)), 'avant'),
    carte('Carte Boutique (Zone 2)', lg('Résultat', nombre(CA.actuel) + ' €') + lg('Période', par(sectRecul18, 'commerce').lecture.performance.total.periode) + lg('Couverture', '7 jours comparés à 7 jours') + lg('Pied', 'Données au ' + jjmm(dateBoutique)), 'apres')) + `</div>`);
  // 3. Renseignés
  const lectAv = L.construire(sectRecul18);
  const lectVide = L.construire(sectVides);
  out.push(`<div><h3>3. « N secteurs sur N » devient « N secteurs renseignés »</h3>` + paire(
    carte('Fiabilité des données', lg('Badge', `${lectAv.fiabilite.secteursMesures} sur ${lectAv.fiabilite.totalSecteurs} mesurés`) + p(lectAv.fiabilite.resume), 'avant'),
    carte('Fiabilité des données', lg('Badge', `${lectAv.fiabilite.secteursMesures} secteurs renseignés`) + p(fiabiliteProposee(sectRecul18, lectAv)), 'apres')) + paire(
    carte('Performance économique', p(lectAv.performance.resume), 'avant'),
    carte('Performance économique', p(performanceProposee(sectRecul18, lectAv)), 'apres')) + paire(
    carte('Un seul secteur renseigné', p(lectVide.fiabilite.resume), 'avant'),
    carte('Un seul secteur renseigné', p(fiabiliteProposee(sectVides, lectVide)), 'apres')) + `</div>`);
  // 4. Titre carburant : le motif réel
  const motifs = [['À corriger', sectCorriger, CARB.corriger.ventesFenetre.nbQuartsLitrage, 21], ['À confirmer', sectConfirmer, 21, 21], ['À relancer, couvertures égales', sectRecul21, 21, 21], ['À relancer, couvertures différentes', sectRecul18, 18, 21]];
  out.push(`<div><h3>4. Le titre carburant dit le motif réel (un titre unique pour trois motifs aujourd'hui)</h3>` + motifs.map(([nom, ss, qa, qr]) => {
    const c = par(ss, 'carburants'), cv = couvertureCarburants(qa, qr);
    return paire(
      carte(nom, lg('Titre', c.frein.titre) + p(c.frein.detail), 'avant'),
      carte(nom, lg('Titre', titreCarburantPropose(c.statut, cv)) + p(detailCarburantPropose(c.statut, cv, c.frein.detail)), 'apres'));
  }).join('') + `<p class="note">Statuts inchangés : ${motifs.map(([n, ss]) => par(ss, 'carburants').statut).join(', ')}. La phrase « Priorité : ... » du verdict reprend le titre du frein : elle suit sans autre changement.</p></div>`);
  // 5. Pas de verdict que les éléments ne justifient pas
  const vVide = S.construireVerdictDirection(sectVides), ldVide = S.construireLectureDirecteur(sectVides);
  const ldOps = S.construireLectureDirecteur(sectOpsCorriger), vOps = S.construireVerdictDirection(sectOpsCorriger);
  out.push(`<div><h3>5. Pas de verdict global que les éléments ne justifient pas</h3>` + paire(
    carte('Un secteur renseigné sur cinq', lg('Verdict', vVide) + p(ldVide), 'avant'),
    carte('Un secteur renseigné sur cinq', lg('Verdict', verdictPropose(sectVides)) + p(lectureDirecteurPropose(sectVides, ldVide)), 'apres')) + paire(
    carte('Opérations à corriger', lg('Verdict', vOps) + p(ldOps), 'avant'),
    carte('Opérations à corriger', lg('Verdict', vOps) + p(lectureDirecteurPropose(sectOpsCorriger, ldOps)), 'apres')) + `</div>`);
  // 6. Priorité et preuve
  out.push(`<div><h3>6. « Priorité » dit l'ordre, « Confiance » ou « À vérifier sur place » disent la preuve</h3>` + DECISIONS.map((d, i) => paire(
    carte('Décision ' + (i + 1), p((i === 0 ? '① PRIORITÉ' : '#' + (i + 1)) + ' · ' + d.teaser) + lg('Chip', 'Confiance : ' + niveauConfianceActuel(d)), 'avant'),
    carte('Décision ' + (i + 1), p('Priorité ' + (i + 1) + ' · ' + d.teaser) + lg('Chip', LIB_PREUVE[niveauPreuvePropose(d)]), 'apres'))).join('') + `<p class="note">La première décision de la liste n'a pas la meilleure preuve : l'ordre et la preuve sont deux informations séparées.</p></div>`);
  return out.join('');
}

const NUIT = '--bg:#0B0F14;--panel:#141B22;--panel-raised:#1A222C;--hairline:#242E38;--text:#EDF1F5;--text-mid:#8A96A5;--cyan:#4FC3D9;--green:#34D399;--green-dim:#153629;--green-text:#34D399;--amber:#F5A623;--amber-dim:#3A2E14;--amber-text:#F5A623;--red:#F0575A;--red-dim:#3A1D1F;--red-text:#F0575A';
const JOURV = '--bg:#F4F6F8;--panel:#FFFFFF;--panel-raised:#EEF2F5;--hairline:#D5DCE3;--text:#0F172A;--text-mid:#475569;--cyan:#0B7285;--green:#047857;--green-dim:#D1FAE5;--green-text:#064E3B;--amber:#B45309;--amber-dim:#FEF3C7;--amber-text:#78350F;--red:#B91C1C;--red-dim:#FEE2E2;--red-text:#7F1D1D';
const corpsBlocs = blocs();
const cadre = (titre, classe, vars) => `<h2>${titre}</h2><div class="jeu"><section class="th ${classe}" style="${vars}"><p class="etiq">STATION A (FICTIVE), 28/12/2026</p><div class="blocs">${corpsBlocs}</div></section></div>`;
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Brief : périodes et titres justes, maquette DIR-3</title><style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#E8ECF0;color:#0F172A;font:14px/1.45 'IBM Plex Sans',system-ui,sans-serif;padding:24px}
.page h1{font-size:22px;font-weight:600;margin:0 0 6px}.page h2{font-size:17px;font-weight:600;margin:36px 0 4px}.page p.n{color:#475569;max-width:980px;margin:0 0 8px}
.jeu{display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start;margin:10px 0 4px}
.th{--sans:'IBM Plex Sans',system-ui,sans-serif;--mono:'IBM Plex Mono',ui-monospace,monospace;background:var(--bg);color:var(--text);font-family:var(--sans);border:1px solid var(--hairline);border-radius:16px;padding:16px}
.m390{width:390px}.d{width:1280px;padding:20px 28px}
.etiq{font:600 10px/1 var(--mono);color:var(--text-mid);letter-spacing:.08em;margin:0 0 10px}
.blocs{display:flex;flex-direction:column;gap:22px}.d .blocs{display:grid;grid-template-columns:1fr 1fr;gap:26px;align-items:start}
.blocs h3{font:600 13px var(--sans);color:var(--text-mid);margin:0 0 6px}
.paire{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}.d .paire{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.carte{background:var(--panel-raised);border:1px solid var(--hairline);border-radius:12px;padding:12px 14px}
.carte.avant{border-style:dashed}
.carte .tete{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 6px}.carte .nom{font:600 14px var(--sans)}
.tag{font:700 10px var(--mono);padding:2px 8px;border-radius:20px;text-transform:uppercase}.tag.avant{color:var(--amber-text);background:var(--amber-dim)}.tag.apres{color:var(--green-text);background:var(--green-dim)}
.lg{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:5px 0;border-bottom:1px solid var(--hairline);font-size:13px}
.lg:last-of-type{border-bottom:none}.lg span:first-child{color:var(--text-mid);flex:none}.lg b{font-variant-numeric:tabular-nums;font-weight:600;text-align:right}
.txt{font-size:13px;line-height:1.5;margin:6px 0 0}.note{font-size:12px;color:var(--text-mid);margin:8px 0 0}
</style></head><body><div class="page">
<h1>Brief : périodes et titres justes</h1>
<p class="n">Maquette de la fiche <code>docs/conception/dir3-brief-periodes-titres-fiche.md</code> (29/12/2026). Chaque paire montre à gauche le texte d'aujourd'hui, produit par les vrais moteurs de l'arbre de travail avec des entrées fictives, et à droite le texte proposé. Valeurs fictives : Station A (fictive). Les tirets cadratins des textes actuels sont transcrits par une virgule. Fichier généré par <code>dir3-generer-maquette.js</code> (aucune lecture de base).</p>
${cadre('Nuit, 390 px', 'm390 nuit', NUIT)}${cadre('Jour, 390 px', 'm390 jour', JOURV)}${cadre('Nuit, 1 280 px', 'd nuit', NUIT)}${cadre('Jour, 1 280 px', 'd jour', JOURV)}
</div></body></html>`;
const sortie = path.join(__dirname, 'dir3-brief-periodes-titres-2026-12-29.html');
fs.writeFileSync(sortie, html);
if (/[\u2014\u2013\u00a0\u202f]/.test(html)) { console.error('Le fichier généré contient un tiret cadratin, demi-cadratin ou une espace insécable.'); process.exit(1); }
console.log('écrit : ' + sortie + ' (' + html.length + ' caractères)');
