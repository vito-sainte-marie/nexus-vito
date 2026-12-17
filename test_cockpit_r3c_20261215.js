'use strict';
// Cockpit, lot « correctifs de recette et R3c » (décision du gérant 7748978631, request-53). Présentation seule : aucun calcul, seuil, qualification ni priorité modifiés. Données fictives uniquement.
// Points éprouvés ici : A2 (libellé du montant d'un signal, par domaine, d'après la définition du moteur), B8 (cinq libellés de date), B10 (« d'ici N jours » lu depuis SEUIL_PROCHE_JOURS).
// B9 (la constante de 21 jours) est éprouvée dans test_cockpit_4a_compteurs_20261214.js ; A1/B7 et A4 dans test_cockpit_precedent_320_20261215.js ; la géométrie réelle dans la partie 6 du banc de recette.
const fs = require('fs'), path = require('path'), os = require('os');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0; const ok = (c, m) => { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); };
const CK = lire('NEXUS-Cockpit-v2.html'), MOT = lire('nexus-risques-moteur.js').split('\n');
// ---- A2 : le libellé est celui de la définition du moteur, domaine par domaine
const ligne = (a, b) => MOT.slice(a - 1, b).join('\n');
ok(/manques/.test(ligne(325, 331)) && /impactMesureEur: impact/.test(ligne(325, 331)), 'A2 : caisse, l\'impact mesuré du moteur est le cumul des manques (nexus-risques-moteur.js, l. 325-331) : « Manques cumulés »');
ok(/soldeApresCompensationEur/.test(ligne(365, 375)) && /manque/.test(ligne(365, 375)) && /impactMesureEur: manque/.test(ligne(365, 375)), 'A2 : FDJ, l\'impact mesuré est le solde mensuel négatif après compensation (l. 365-375) : « Solde négatif après compensation »');
ok(/deltaPoints \/ 100\) \* input\.caActuel/.test(ligne(440, 440)), 'A2 : marge, l\'impact mesuré est la perte de marge estimée, (points perdus / 100) × CA actuel (l. 440) : « Perte de marge estimée »');
const MAP = /const LIBELLE_MONTANT_SIGNAL = \{ caisse: 'Manques cumulés', fdj: 'Solde négatif après compensation', marge: 'Perte de marge estimée' \};/;
const pts = {
  libelles: (c) => MAP.test(c) && !/LIBELLE_MONTANT_SIGNAL\s*=\s*\{[^}]*(carburant|inventaire|equipe)/.test(c),
  rendu: (c) => /libMontant = LIBELLE_MONTANT_SIGNAL\[s\.domaine\] \|\| '';/.test(c) && /\$\{montant \? `<span class="urg-montant">\$\{montantHtml\(valeur, \{ decimales: 2 \}\)\}<\/span>\$\{libMontant \?/.test(c),
  cinq: (c) => ['aucune donnée enregistrée', 'date non renseignée', 'données indisponibles', 'lecture impossible', 'chargement en cours'].every((l) => c.includes(`'${l}'`) || c.includes(`(${l})`) || c.includes(`${l}`)) && /Date non établie : \$\{sansDate\.join\(', '\)\}\./.test(c),
  motifs: (c) => /if \(k === 'stock'\) return STOCK_EN_COURS \|\| stockEnAttente\(\) \? 'chargement en cours' : 'date non renseignée';/.test(c) && /NB_CAISSE_LUS === 0 \? 'aucune donnée enregistrée' : 'date non renseignée';/.test(c) && !/return[^;\n]*'données indisponibles'/.test(c) && /\(RISQUES_QUALIFIES_SITE \|\| \[\]\)\.length === 0 \? 'aucune donnée enregistrée' : 'date non renseignée'/.test(c) && /SOURCES_NON_LUES\.has\(k\)\)\.map\(k => `\$\{NOM_SOURCE_DATE\[k\]\} \(données indisponibles\)`\)/.test(c),
};
for (const [k, g] of Object.entries(pts)) ok(g(CK), 'point « ' + k + ' » : en place');
const MUT = [
  ['libelles', 'carburant reçoit un libellé de montant (impact nul dans le moteur)', (c) => c.replace("marge: 'Perte de marge estimée' };", "marge: 'Perte de marge estimée', carburant: 'Écart carburant' };")],
  ['libelles', 'le libellé de la caisse est celui de la marge', (c) => c.replace("caisse: 'Manques cumulés'", "caisse: 'Perte de marge estimée'")],
  ['rendu', 'le libellé n\'est plus rendu', (c) => c.replace('${libMontant ? `<span class="urg-montant-lib">${libMontant}${aideMontant}</span>` : \'\'}', '')],
  ['rendu', 'le libellé est deviné pour tout domaine', (c) => c.replace("LIBELLE_MONTANT_SIGNAL[s.domaine] || ''", "LIBELLE_MONTANT_SIGNAL[s.domaine] || 'Montant'")],
  ['motifs', 'une caisse sans écart devient « date non renseignée »', (c) => c.replace("NB_CAISSE_LUS === 0 ? 'aucune donnée enregistrée'", "NB_CAISSE_LUS === 0 ? 'date non renseignée'")],
  ['motifs', 'un stock en cours de lecture devient « données indisponibles »', (c) => c.replace("STOCK_EN_COURS || stockEnAttente() ? 'chargement en cours' : 'date non renseignée'", "STOCK_EN_COURS || stockEnAttente() ? 'données indisponibles' : 'date non renseignée'")],
  ['motifs', 'un stock LU sans date est dit « données indisponibles »', (c) => c.replace("STOCK_EN_COURS || stockEnAttente() ? 'chargement en cours' : 'date non renseignée'", "STOCK_EN_COURS || stockEnAttente() ? 'chargement en cours' : 'données indisponibles'")],
  ['motifs', 'une source non lue n\'est plus dite « données indisponibles »', (c) => c.replace('(données indisponibles)`)', '(aucune donnée enregistrée)`)')],
  ['cinq', 'les sources sans date ne sont plus dites', (c) => c.replace("if (sansDate.length) meta.push(`Date non établie : ${sansDate.join(', ')}.`);", '')],
];
for (const [k, nom, f] of MUT) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!pts[k](c2), 'mutant détecté : ' + nom); }
// ---- B10 : « d'ici N jours » est lu depuis SEUIL_PROCHE_JOURS (même valeur qu'avant : 14)
function alertes(dir) {
  const src = path.join(dir, 'nexus-dates-courtes-donnees.js'); delete require.cache[require.resolve(src)];
  const M = require(src), dj = (k) => new Date(Date.UTC(2026, 11, 14 + k, 12)).toISOString().slice(0, 10);
  const rpc = { dernier_releve: '2026-12-13T10:00:00Z', liste: [{ cle_article: 'A', libelle: 'Produit A', jours_restants: 3, age_jours: 1, date_limite: dj(3) }] };
  const a = M.calculerAlertes(rpc, '2026-12-12T10:00:00Z', '2026-12-14').find((x) => x.id === 'DATES-COURTES-PROCHES' || /ECHEANCE/.test(String(x.cle || x.id || '')) || /date limite d/.test(x.decision));
  return { M, a };
}
{ const { M, a } = alertes(__dirname);
  ok(a && M.SEUIL_PROCHE_JOURS === 14 && a.decision.includes('d’ici ' + M.SEUIL_PROCHE_JOURS + ' jours') && a.pourquoi.includes('dans les ' + M.SEUIL_PROCHE_JOURS + ' prochains jours'), 'B10 : « d’ici 14 jours » et « les 14 prochains jours » sont lus depuis SEUIL_PROCHE_JOURS (valeur inchangée : 14)'); }
const src = lire('nexus-dates-courtes-donnees.js');
ok(!/d’ici 14 jours|dans les 14 prochains jours/.test(src), 'B10 : aucun « 14 » recopié dans les phrases');
for (const [nom, a, b] of [['la valeur du seuil change, la phrase doit suivre', 'SEUIL_PROCHE_JOURS = 14,', 'SEUIL_PROCHE_JOURS = 13,'], ['la phrase recopie 14 pendant que le seuil change', null, null]]) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r3c-')); let s2 = src.replace('SEUIL_PROCHE_JOURS = 14,', 'SEUIL_PROCHE_JOURS = 13,');
  if (b === null) s2 = s2.replace('à date limite d’ici ${SEUIL_PROCHE_JOURS} jours.', 'à date limite d’ici 14 jours.');
  fs.writeFileSync(path.join(tmp, 'nexus-dates-courtes-donnees.js'), s2);
  const { M, a: al } = alertes(tmp); fs.rmSync(tmp, { recursive: true, force: true });
  const cohérent = al && al.decision.includes('d’ici ' + M.SEUIL_PROCHE_JOURS + ' jours');
  ok(b === 'SEUIL_PROCHE_JOURS = 13,' ? cohérent : !cohérent, 'mutant « ' + nom + ' » : ' + (b ? 'la phrase suit le seuil (13)' : 'l\'écart est détecté'));
}
console.log('\n' + n + ' épreuves');
