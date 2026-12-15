// Épreuve d'identité du moteur de Cockpit, incrément 0 du lot « moteur de dépendances » (fiche
// docs/conception/cockpit/refonte-ux/fiche-moteur-dependances-actions.md, §3 ; décision Guardian 7735297779 ; request-38).
//
// Ce qu'elle prouve : sur des jeux FICTIFS et un jour FIXE (2026-12-14), les fonctions pures qui fabriquent
// les plans de Cockpit rendent, à l'octet près, ce qu'elles rendaient sur production dbd88a3b (référence
// `test_moteur_dependances_identite_20261215.avant.json`, figée dans un commit séparé, sans aucun code moteur).
// Comparé : chaque plan entier (candidate_id, ruleId, rang, etat, impact_eur, decision, pourquoi, preuve,
// limites, urgence, nature, libelleAction, cible…), son palier et son groupe (classerPlan), l'ordre de
// ordonnerPlans sur la concaténation des moteurs comme dans Cockpit, la ligne « À venir » (ordonnerAVenir),
// les candidats Produits bruts (paire fraîche et paire ancienne) et les alertes Dates courtes (cinq cas
// de calculerAlertes, tournées lues et non lues). Le champ `sources` est RETIRÉ avant comparaison : il est
// absent aujourd'hui ; quand un incrément l'ajoutera, cette épreuve vérifiera sa conformité au schéma de la
// fiche (§1, règles 1 à 5 ; A1, A2, A6) et que son ajout ne change aucun autre octet (A2 : `date_lecture`
// n'influence ni l'ordre, ni les montants, ni les libellés).
//
// Ce qu'elle NE mesure PAS : les chargeurs réels (requêtes Supabase, filtrage par site, pagination ; seul
// chargerAlertesDatesCourtes passe ici, avec un client simulé en mémoire), le moteur Stock (candidatDepuisEtat),
// les signaux de risque (hors lot, A3), le rendu HTML de Cockpit, le jour de la station (fuseau), les autres
// écrans (Brief, Pulse), ni la PRÉSENCE de `sources` sur les moteurs touchés (à ajouter avec l'incrément qui
// les touche). Le mutant manuel qui démontre qu'elle rougit est décrit dans la PR de l'incrément 0.
//
// Incrément 1 (request-44, A2 : `date_lecture` capturée dans les chargeurs) : la même identité à l'octet est exigée sous DEUX horloges
// injectées très éloignées (2026 et 2031) : l'heure de lecture n'atteint ni l'ordre, ni les montants, ni les libellés, ni les paliers.
// La capture elle-même (date prise à la fin réelle de chaque lecture, une par source, non énumérable) est éprouvée dans
// test_moteur_date_lecture_20261215.js, sur les chargeurs réels et un client simulé.
//
// RÈGLE DE MISE À JOUR : la référence ne se régénère (node outils/fixtures/moteur-dependances-identite-20261215.js)
// QUE dans le commit qui change délibérément une règle, un seuil, un libellé ou un ordre, et ce commit le dit.
// Jamais dans le lot « moteur de dépendances » : s'il fait rougir cette épreuve, on corrige le code, pas la référence.
'use strict';
const fs = require('fs'), path = require('path');
const outil = require('./outils/fixtures/moteur-dependances-identite-20261215.js');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

// ---- Schéma de `sources` (fiche §1) : vérifié seulement là où le champ existe ; jamais fabriqué ici.
const CLES = ['cle', 'date_donnee', 'date_lecture', 'disponibilite', 'fraicheur', 'nature', 'referentiel', 'source'];
function ecartsSources(sources) {
  const e = [];
  if (!Array.isArray(sources)) return ['sources n’est pas un tableau'];
  sources.forEach((s, i) => {
    const ici = (m) => e.push('entrée ' + i + ' : ' + m);
    if (!s || typeof s !== 'object' || Array.isArray(s)) return ici('pas un objet');
    const cles = Object.keys(s).sort();
    if (cles.join() !== CLES.join()) ici('clés ' + cles.join(',') + ' au lieu de ' + CLES.join(','));   // règle 5 : rien d'autre (ni montant, ni nom, ni texte libre)
    if (typeof s.cle !== 'string' || !s.cle) ici('cle absente');
    if (typeof s.source !== 'string' || !s.source) ici('source absente');
    if (!['determinante', 'complementaire'].includes(s.nature)) ici('nature ' + s.nature);
    if (!(s.date_donnee === null || (typeof s.date_donnee === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date_donnee)))) ici('date_donnee ' + s.date_donnee);
    if (!(s.date_lecture === null || (typeof s.date_lecture === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(s.date_lecture) && !isNaN(Date.parse(s.date_lecture))))) ici('date_lecture ' + s.date_lecture);   // A2 : horodatage ISO
    if (!['lue', 'non_lue', 'partielle'].includes(s.disponibilite)) ici('disponibilite ' + s.disponibilite);
    if (s.disponibilite === 'non_lue' && s.nature !== 'complementaire') ici('déterminante non lue');   // règle 4
    if (![null, 'fraiche', 'ancienne', 'inconnue'].includes(s.fraicheur)) ici('fraicheur ' + s.fraicheur);
    const refOk = s.referentiel === null || (s.referentiel && typeof s.referentiel === 'object' && Object.keys(s.referentiel).sort().join() === 'jours,nom'
      && typeof s.referentiel.nom === 'string' && !!s.referentiel.nom && typeof s.referentiel.jours === 'number' && isFinite(s.referentiel.jours));
    if (!refOk) ici('referentiel ' + JSON.stringify(s.referentiel));
    if (s.referentiel === null && s.fraicheur !== null) ici('fraicheur sans référentiel');   // règle 2 et A1
  });
  return e;
}
// Parcourt l'instantané complet (avec `sources`) et rend [chemin, sources] pour chaque objet qui porte le champ.
function trouverSources(x, chemin, out) {
  if (Array.isArray(x)) x.forEach((v, i) => trouverSources(v, chemin + '[' + i + ']', out));
  else if (x && typeof x === 'object') Object.keys(x).forEach((k) => { if (k === 'sources') out.push([chemin, x[k]]); else trouverSources(x[k], chemin + '.' + k, out); });
  return out;
}
function premiereDifference(a, b) {
  const la = a.split('\n'), lb = b.split('\n');
  for (let i = 0; i < Math.max(la.length, lb.length); i++) if (la[i] !== lb[i]) return 'ligne ' + (i + 1) + '\n    référence : ' + la[i] + '\n    obtenu    : ' + lb[i];
  return 'aucune';
}

(async () => {
  const brut = fs.readFileSync(path.join(__dirname, outil.REFERENCE), 'utf8');
  const ref = JSON.parse(brut);
  // ---- La référence est bien celle d'avant le lot, et elle couvre les cas de la fiche (une référence vide ne prouverait rien).
  ok(ref.jour === '2026-12-14' && outil.JOUR === ref.jour, 'jour fixe de la référence : 2026-12-14, passé en argument');
  ok(trouverSources(ref, '', []).length === 0, 'la référence ne contient aucun champ `sources` (figée avant le lot)');
  ok(brut === outil.serialiser(ref), 'la référence est sérialisée de façon stable (clés triées), donc comparable à l’octet');
  const regles = new Set(ref.cockpit_plans.map((p) => p.ruleId || p.rule_id));
  ['R4-RENFORT-A', 'R3-HAUSSE', 'R2-BAISSE', 'R-CAISSE-ECART', 'R-STOCK-REEL-RUPTURE', 'RAPPEL-MANUEL', 'DC-PERIMES', 'DC-ECHEANCE-14J', 'DC-CONTROLE-ANCIEN']
    .forEach((r) => ok(regles.has(r), 'la référence couvre la règle ' + r));
  const ids = ref.cockpit_ordre;
  ok(ids.includes('STOCK-REEL-RUPTURE-AGREGE-RECENT') && ids.includes('STOCK-REEL-RUPTURE-AGREGE-ANCIEN'), 'rupture récente et rupture ancienne présentes');
  ok(ref.cockpit_a_venir.length >= 1 && ref.cockpit_plans.some((p) => Array.isArray(p.rappelsSuivants)), 'rappel lointain (« À venir ») et série de rappels présents');
  ok(ref.cockpit_plans.some((p) => p.classement.palier === 'P1') && ref.cockpit_plans.some((p) => p.classement.palier === 'P2') && ref.cockpit_plans.some((p) => p.classement.palier === 'P3') && ref.cockpit_plans.some((p) => p.classement.hors), 'paliers P1, P2, P3 et hors Cockpit présents');
  ok(ref.produits_paire_ancienne.length > 0 && ref.produits_paire_ancienne.every((c) => c.rule_id === 'R4-RENFORT-A'), 'paire ancienne : seule la règle R4 parle');
  ok(ref.dates_courtes_tournees_non_lues.incomplet === true && ref.dates_courtes_tournees_lues.incomplet === false, 'Dates courtes : tournées non lues (incomplet) et lues');

  // ---- Identité : le code courant, `sources` retiré, rend les mêmes octets que la référence.
  const courant = outil.serialiser(await outil.executer(__dirname));
  if (courant !== brut) console.error('  première différence : ' + premiereDifference(brut, courant));
  ok(courant === brut, 'identité à l’octet : plans, libellés, montants, paliers, groupes et ordre inchangés (champ `sources` retiré)');
  const deuxieme = outil.serialiser(await outil.executer(__dirname));
  ok(deuxieme === courant, 'deux exécutions successives rendent les mêmes octets (aucune dépendance à l’horloge)');
  // Incrément 1 (A2) : l'horloge injectée change l'heure de lecture de chargerAlertesDatesCourtes, jamais un octet de l'instantané.
  const horlogeA = { ms: Date.UTC(2026, 11, 14, 6, 0, 0) }, horlogeB = { ms: Date.UTC(2031, 6, 1, 23, 59, 59) };
  const sousA = outil.serialiser(await outil.executer(__dirname, { horloge: horlogeA }));
  const sousB = outil.serialiser(await outil.executer(__dirname, { horloge: horlogeB }));
  if (sousA !== brut) console.error('  première différence (horloge A) : ' + premiereDifference(brut, sousA));
  if (sousB !== brut) console.error('  première différence (horloge B) : ' + premiereDifference(brut, sousB));
  ok(sousA === brut && sousB === brut, 'A2 : sous deux horloges injectées (2026 et 2031), mêmes octets que la référence : l’heure de lecture n’influence ni l’ordre, ni les montants, ni les libellés');

  // ---- `sources` : absent à ce stade ; s'il apparaît, il doit suivre le schéma de la fiche (jamais fabriqué ici).
  const complet = await outil.executer(__dirname, { garderSources: true });
  const trouves = trouverSources(complet, '', []);
  if (!trouves.length) ok(true, '`sources` absent du code courant : ignoré (incrément 0, rien n’est fabriqué)');
  else {
    const fautes = [];
    trouves.forEach(([chemin, s]) => ecartsSources(s).forEach((m) => fautes.push(chemin + ' : ' + m)));
    if (fautes.length) console.error('  ' + fautes.slice(0, 20).join('\n  '));
    ok(fautes.length === 0, '`sources` présent sur ' + trouves.length + ' objet(s) : conforme au schéma de la fiche (clés, natures, dates, disponibilité, fraîcheur, référentiel)');
  }
  // L'instrument du schéma refuse bien ce qu'il doit refuser (sinon la branche ci-dessus serait infalsifiable).
  const bonne = { cle: 'ventes_periode', source: 'products', nature: 'determinante', date_donnee: '2026-12-13', date_lecture: '2026-12-14T10:00:00.000Z', disponibilite: 'lue', fraicheur: null, referentiel: null };
  ok(ecartsSources([bonne]).length === 0 && ecartsSources([]).length === 0, 'schéma : une entrée conforme et un tableau vide sont acceptés');
  const mauvaises = [
    Object.assign({}, bonne, { montant: 10 }), Object.assign({}, bonne, { nature: 'autre' }), Object.assign({}, bonne, { date_donnee: '13/12/2026' }),
    Object.assign({}, bonne, { date_lecture: 'hier' }), Object.assign({}, bonne, { disponibilite: 'non_lue' }), Object.assign({}, bonne, { fraicheur: 'fraiche' }),
    Object.assign({}, bonne, { referentiel: { nom: 'X' } }), Object.assign({}, bonne, { cle: '' }),
  ];
  ok(mauvaises.every((m) => ecartsSources([m]).length > 0) && ecartsSources({}).length > 0, 'schéma : clé en trop, nature, dates, déterminante non lue, fraîcheur sans référentiel, référentiel incomplet et clé vide sont refusés');

  console.log(n + ' assertions vérifiées.');
})().catch((e) => { if (!process.exitCode) { console.error(e); process.exitCode = 1; } });
