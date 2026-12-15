// Lot « moteur de dépendances », incrément 4 (fiche docs/conception/cockpit/refonte-ux/fiche-moteur-dependances-actions.md ;
// GO de Guardian 7746142873, option 1) : la carte Caisse (R-CAISSE-ECART) déclare sa dépendance dans `sources`.
//
// Ce qu'elle prouve, sur des écarts FICTIFS (audits, quarts et personnes inventés, montants ronds) :
//   - le normaliseur normaliserCaissePersonne pose UNE entrée `ecart_caisse` : source v_caisse_ecart_a_traiter, nature determinante,
//     disponibilite 'lue', fraîcheur et référentiel null (aucun référentiel de fraîcheur pour les écarts), huit clés exactement ;
//   - `date_donnee` est `c.date` TELLE QUE la vue la donne (identité ; aucune conversion de fuseau : éprouvé sous un fuseau à UTC+14,
//     où une conversion par Date décale le jour) ; date absente ou non textuelle : null, jamais reconstruite depuis le texte ni inventée ;
//   - l'entrée ne porte ni montant, ni nom, ni quart, ni texte libre (fiche §1, règle 5) ;
//   - le moteur pose TOUJOURS `date_lecture: null`, même si la ligne porte des dates de lecture ; seul chargerCandidatsCaisse la recopie
//     (date de lecture de la vue, la même pour toutes les cartes du chargement) ; `raw` n'est pas touché ; lecture en panne : aucune carte ;
//   - le remappage du Brief (NEXUS-Brief-v1.html, dédoublonnage) appelle le normaliseur seul : `date_lecture` y reste null, et le Brief ne lit
//     ni `sources` ni aucune fraîcheur ;
//   - témoin : retirer la ligne `sources` du normaliseur laisse toutes les autres clés de la carte identiques, octet pour octet.
// Ce qu'elle NE mesure PAS : le rendu du Cockpit (aucun écran ne lit encore `sources`), une vraie lecture de la vue, le jour réel de la station.
// La règle « aucun lecteur de la date hors des chargeurs » est éprouvée par test_moteur_date_lecture_20261215.js ; l'identité à l'octet des autres
// champs sur la référence `.avant.json` par test_moteur_dependances_identite_20261215.js.
'use strict';
process.env.TZ = 'Pacific/Kiritimati'; // UTC+14 : toute conversion du jour par Date le décale (posé avant tout usage de Date)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const MODS = ['nexus-periodes.js', 'nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-classement.js', 'nexus-conseiller-donnees.js'];
const CLES = 'cle,date_donnee,date_lecture,disponibilite,fraicheur,nature,referentiel,source';
// Écarts fictifs (forme de v_caisse_ecart_a_traiter) : critique et anomalie, personne nommée ou non, jours de fin et de début d'année.
const CAISSE = [
  { audit_id: 'AUDIT-1', site: 'site-fictif', date: '2026-12-31', quart: 'QUART-MATIN', statut: 'critique', cote_dominant: 'piste', montant_dominant: 80, ecart_total: 90, employee_nom: 'EMPLOYE-1' },
  { audit_id: 'AUDIT-2', site: 'site-fictif', date: '2027-01-01', quart: 'QUART-SOIR', statut: 'anomalie', cote_dominant: 'boutique', montant_dominant: 30, ecart_total: 30, employee_nom: null },
  { audit_id: 'AUDIT-3', site: 'site-fictif', date: '2026-12-13', quart: 'QUART-MIDI', statut: 'anomalie', cote_dominant: null, montant_dominant: null, ecart_total: 20, employee_nom: 'EMPLOYE-2' },
];

function contexte(sources) {
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, Intl, setTimeout, encodeURIComponent });
  g.window = g; g.globalThis = g; g.location = { search: '' };
  MODS.forEach((f) => vm.runInContext(sources[f], g, { filename: f }));
  return g;
}
const copie = (x) => JSON.parse(JSON.stringify(x));
const horsSources = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === 'sources' && Array.isArray(v) ? undefined : v)));
// Client fictif : la vue rend `lignes` (ou une panne).
const client = (lignes, panne) => { const b = {}; ['select', 'eq', 'order'].forEach((k) => { b[k] = () => b; });
  b.range = () => Promise.resolve(panne ? { data: null, error: { message: 'panne simulée' } } : { data: copie(lignes), error: null }); return { from: () => b }; };

async function controles(sources) {
  const echecs = [], verifies = [];
  const verif = (c, m) => { verifies.push(m); if (!c) echecs.push(m); };
  const g = contexte(sources), C = g.NexusConseiller, D = g.NexusConseillerDonnees;
  const cartes = copie(CAISSE).map((c) => C.normaliserCaissePersonne(c));
  const entrees = cartes.map((c) => c.sources || []);
  // 1. Une entrée, huit clés, valeurs de la fiche
  verif(entrees.every((e) => Array.isArray(e) && e.length === 1 && Object.keys(e[0]).sort().join() === CLES), 'chaque carte Caisse porte `sources` : une entrée, huit clés exactement (schéma §1)');
  verif(entrees.every(([s]) => s.cle === 'ecart_caisse' && s.source === 'v_caisse_ecart_a_traiter' && s.nature === 'determinante' && s.disponibilite === 'lue'),
    'entrée ecart_caisse : source v_caisse_ecart_a_traiter, déterminante, lue');
  verif(entrees.every(([s]) => s.fraicheur === null && s.referentiel === null), 'fraîcheur et référentiel null (aucun référentiel de fraîcheur pour les écarts de caisse)');
  // 2. date_donnee = c.date, à l'identique, sans conversion de fuseau
  verif(entrees.every(([s], i) => s.date_donnee === CAISSE[i].date), 'date_donnee = `c.date` de la vue, à l\'identique (31/12 et 01/01 inclus, sous UTC+14)');
  const sansDate = [Object.assign({}, CAISSE[0], { date: null }), Object.assign({}, CAISSE[1], { date: undefined }), Object.assign({}, CAISSE[2], { date: 20261213 })].map((c) => C.normaliserCaissePersonne(c));
  verif(sansDate.every((c) => c.sources.length === 1 && c.sources[0].date_donnee === null), 'date absente ou non textuelle : date_donnee null (jamais reconstruite depuis le texte ni inventée)');
  // 3. Ni montant, ni nom, ni quart, ni texte libre
  const texteEntrees = JSON.stringify(entrees);
  const interdits = ['EMPLOYE', 'QUART-', 'AUDIT-', 'piste', 'boutique', 'critique', 'anomalie', '80', '90', '30', '20'];
  verif(interdits.every((x) => texteEntrees.indexOf(x) < 0 || (/^\d+$/.test(x) && !new RegExp('[^0-9-]' + x + '[^0-9-]').test(texteEntrees.replace(/"\d{4}-\d{2}-\d{2}"/g, '""')))),
    'l\'entrée ne porte ni montant, ni nom, ni quart, ni statut, ni texte libre (règle 5)');
  // 4. Le moteur ne lit pas la date
  verif(entrees.every(([s]) => s.date_lecture === null), 'moteur : date_lecture toujours null');
  const porteuse = copie(CAISSE[0]); Object.defineProperty(porteuse, 'dates_lecture', { value: { v_caisse_ecart_a_traiter: '2026-12-14T10:00:00.000Z' }, enumerable: false });
  porteuse.date_lecture = '2026-12-14T10:00:00.000Z';
  verif(C.normaliserCaissePersonne(porteuse).sources[0].date_lecture === null, 'ligne portant des dates de lecture : le moteur les ignore (date_lecture null)');
  // 5. Recopie par chargerCandidatsCaisse seulement
  const avant = Date.now();
  const lu = await D.chargerCandidatsCaisse(client(CAISSE), 'site-fictif');
  const dl = lu.dates_lecture && lu.dates_lecture.v_caisse_ecart_a_traiter;
  verif(typeof dl === 'string' && Date.parse(dl) >= avant - 1000, 'chargeur : la date de lecture de la vue est posée (ISO)');
  verif(lu.normalises.length === CAISSE.length && lu.normalises.every((c) => c.sources.length === 1 && c.sources[0].date_lecture === dl),
    'chargeur : chaque carte reçoit la date de lecture de la vue dans son entrée `sources`');
  verif(JSON.stringify(horsSources(lu.normalises)) === JSON.stringify(horsSources(cartes)) && JSON.stringify(lu.normalises.map((c) => Object.assign({}, c.sources[0], { date_lecture: null }))) === JSON.stringify(entrees.map((e) => e[0])),
    'chargeur : aucune autre clé de la carte ni de l\'entrée ne change');
  verif(JSON.stringify(lu.raw) === JSON.stringify(CAISSE), 'chargeur : `raw` intact (aucune entrée ni date ajoutée)');
  const enPanne = await D.chargerCandidatsCaisse(client(CAISSE, true), 'site-fictif');
  verif(enPanne.normalises.length === 0 && enPanne.dates_lecture.v_caisse_ecart_a_traiter === null, 'lecture en panne : aucune carte, date null');
  const corps = sources['nexus-conseiller-donnees.js'];
  const iF = corps.indexOf('async function chargerCandidatsCaisse('), iFin = corps.indexOf('\n  }\n', iF);
  const recopies = corps.split("if (s.source === 'v_caisse_ecart_a_traiter') s.date_lecture").length - 1;
  const iR = corps.indexOf("if (s.source === 'v_caisse_ecart_a_traiter') s.date_lecture");
  verif(recopies === 1 && iR > iF && iR < iFin, 'la recopie vit dans chargerCandidatsCaisse, et nulle part ailleurs dans le chargeur');
  // 6. Brief : remappage par le normaliseur seul, date_lecture null, aucune fraîcheur lue
  const brief = sources['NEXUS-Brief-v1.html'];
  // (les seules mentions de fraîcheur du Brief sont celles des carburants, `a.fraicheur` : aucune ne passe par `sources`)
  verif(brief.indexOf('.map(NexusConseiller.normaliserCaissePersonne)') >= 0 && !/dates?_lecture|\.sources\b|\bsources\s*\[/.test(brief),
    'Brief : remappage par le normaliseur seul, ni date de lecture ni `sources` lues (donc aucune fraîcheur de la carte Caisse)');
  const remappe = lu.raw.filter((c) => c.quart !== 'QUART-SOIR').map(C.normaliserCaissePersonne);
  verif(remappe.length === 2 && remappe.every((c) => c.sources[0].date_lecture === null), 'Brief : les cartes remappées gardent date_lecture null');
  return { echecs, verifies };
}
function variante(base, remplacements) {
  const s = Object.assign({}, base);
  Object.keys(remplacements).forEach((f) => remplacements[f].forEach(([a, b]) => { if (s[f].indexOf(a) < 0) throw new Error('ancre absente dans ' + f + ' : ' + a); s[f] = s[f].split(a).join(b); }));
  return s;
}

(async () => {
  const sources = {}; MODS.forEach((f) => { sources[f] = lire(f); });
  sources['NEXUS-Brief-v1.html'] = lire('NEXUS-Brief-v1.html');
  console.log('Incrément 4 : dépendance de la carte Caisse');
  ok(new Date('2026-12-31T00:00:00').toISOString().slice(0, 10) === '2026-12-30', 'fuseau d\'épreuve actif : une conversion par Date décale le jour');
  const R = await controles(sources);
  R.verifies.forEach((m) => ok(R.echecs.indexOf(m) < 0, m));

  console.log('Témoin : `sources` ne change aucune autre clé de la carte');
  const temoin = variante(sources, { 'nexus-conseiller.js': [['      sources: sourcesCaisse(c),\n', '']] });
  const ga = contexte(sources), gt = contexte(temoin);
  const a = copie(CAISSE).map((c) => ga.NexusConseiller.normaliserCaissePersonne(c)), t = copie(CAISSE).map((c) => gt.NexusConseiller.normaliserCaissePersonne(c));
  ok(t.every((c) => !('sources' in c)) && a.every((c) => 'sources' in c), 'témoin bien neutralisé (aucune entrée `sources`)');
  let egal = true; try { assert.deepStrictEqual(horsSources(copie(a)), copie(t)); } catch (e) { egal = false; }
  ok(egal && JSON.stringify(horsSources(copie(a))) === JSON.stringify(copie(t)), 'sans `sources`, cartes identiques (deepStrictEqual et JSON)');
  const la = await ga.NexusConseillerDonnees.chargerCandidatsCaisse(client(CAISSE), 'site-fictif'), lt = await gt.NexusConseillerDonnees.chargerCandidatsCaisse(client(CAISSE), 'site-fictif');
  ok(JSON.stringify(horsSources(copie(la.normalises))) === JSON.stringify(copie(lt.normalises)) && JSON.stringify(la.raw) === JSON.stringify(lt.raw), 'chargeur : sans `sources`, mêmes cartes et même `raw`');

  console.log('Mutants : l\'épreuve doit rougir');
  const ENTREE = "date_donnee: typeof c.date === 'string' ? c.date : null,";
  const mutants = [
    ['conversion de fuseau du jour', { 'nexus-conseiller.js': [[ENTREE, "date_donnee: typeof c.date === 'string' ? new Date(c.date + 'T00:00:00').toISOString().slice(0, 10) : null,"]] }],
    ['date absente inventée (jour courant)', { 'nexus-conseiller.js': [[ENTREE, "date_donnee: typeof c.date === 'string' ? c.date : new Date().toISOString().slice(0, 10),"]] }],
    ['date reprise de la cible (texte)', { 'nexus-conseiller.js': [[ENTREE, "date_donnee: String(c.date),"]] }],
    ['fraîcheur rendue', { 'nexus-conseiller.js': [["      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: null }];", "      date_lecture: null, disponibilite: 'lue', fraicheur: 'fraiche', referentiel: null }];"]] }],
    ['référentiel inventé', { 'nexus-conseiller.js': [["      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: null }];", "      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: { nom: 'DELAIS_SANS_MESURE_JOURS', jours: 14 } }];"]] }],
    ['montant dans l\'entrée', { 'nexus-conseiller.js': [["      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: null }];", "      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: null, montant: c.ecart_total }];"]] }],
    ['nature complémentaire', { 'nexus-conseiller.js': [["nature: 'determinante', date_donnee: typeof c.date", "nature: 'complementaire', date_donnee: typeof c.date"]] }],
    ['date de lecture lue par le moteur', { 'nexus-conseiller.js': [["      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: null }];", "      date_lecture: c.date_lecture || null, disponibilite: 'lue', fraicheur: null, referentiel: null }];"]] }],
    ['normaliseur sans `sources`', { 'nexus-conseiller.js': [['      sources: sourcesCaisse(c),\n', '']] }],
    ['recopie retirée du chargeur', { 'nexus-conseiller-donnees.js': [["if (s.source === 'v_caisse_ecart_a_traiter') s.date_lecture = dates.v_caisse_ecart_a_traiter;", 'void s;']] }],
    ['recopie aussi sur `raw`', { 'nexus-conseiller-donnees.js': [['    return poserDatesLecture({ raw: data || [], normalises }, dates);', '    (data || []).forEach(r => { r.sources = []; });\n    return poserDatesLecture({ raw: data || [], normalises }, dates);']] }],
    ['Brief lit la fraîcheur', { 'NEXUS-Brief-v1.html': [['.map(NexusConseiller.normaliserCaissePersonne);', '.map(NexusConseiller.normaliserCaissePersonne).filter(c => c.sources[0].fraicheur !== \'ancienne\');']] }],
  ];
  for (const [nom, r] of mutants) {
    let echecs; try { echecs = (await controles(variante(sources, r))).echecs; } catch (e) { echecs = ['levée : ' + e.message]; }
    ok(echecs.length > 0, 'mutant « ' + nom + ' » : rouge (' + echecs.length + ' contrôle(s), dont « ' + echecs[0] + ' »)');
  }
  console.log(n + ' épreuves');
})().catch((e) => { console.error(e); process.exitCode = 1; });
