// Lot « moteur de dépendances », incrément 5 (fiche docs/conception/cockpit/refonte-ux/fiche-moteur-dependances-actions.md ;
// arbitrages A6 et A7, GO de Guardian 7746653120 et 7746772201) : les rappels et les trois alertes Dates courtes déclarent leurs dépendances dans `sources`.
//
// Ce qu'elle prouve, sur des données FICTIVES (rappels, articles et tournées inventés) :
//   - RAPPELS : normaliserRappel pose UNE entrée `rappel_manuel` : source `rappels`, déterminante, `date_donnee` null (l'échéance reste dans
//     `dateEcheance`, sans être dupliquée), `lue`, fraîcheur et référentiel null, huit clés exactement ; le moteur pose toujours `date_lecture: null` ;
//     seul chargerCandidatsRappels recopie la date de lecture de `rappels` ; lecture en panne : aucun rappel ; `traites` intacts ;
//   - DC-PERIMES et DC-ECHEANCE-14J : deux entrées, `releve_dates` (RPC dates_courtes_prevention_pertes, déterminante, `date_donnee` = jour de
//     `dernier_releve`, fraîcheur et référentiel null : A1) et `tournees` (dates_courtes_tournees, complémentaire, jour de `terminee_le`) ;
//     tournées non lues : l'entrée complémentaire passe `non_lue`, sa date de lecture null ;
//   - DC-CONTROLE-ANCIEN : référentiel SEUIL_CONTROLE_JOURS = 15 ; `ancienne` SEULEMENT quand l'âge a vraiment été calculé (date de tournée et jour
//     de la station connus, âge >= 15) ; « Aucun contrôle enregistré » : `date_donnee` null et fraîcheur `inconnue` (une épreuve pour CHACUN des
//     deux cas) ; jour de la station inconnu : jamais `ancienne` ;
//   - `date_donnee` est la partie jour (AAAA-MM-JJ) de la valeur lue, sans conversion de fuseau (éprouvé sous UTC+14) ; calculerAlertes n'écrit
//     que `date_lecture: null` ; la recopie vit dans chargerAlertesDatesCourtes ; aucune entrée ne porte de libellé d'article ni de texte libre ;
//   - témoin : retirer `sources` des quatre constructeurs laisse toutes les autres clés identiques, octet pour octet (moteur et chargeurs).
// Ce qu'elle NE mesure PAS : la branche « tournée connue, âge non calculé » de sourcesControle (garde défensive : calculerAlertes n'émet pas
// le contrôle dans ce cas, et le chargeur le retire quand le jour est inconnu ; un mutant qui la viserait serait équivalent, il n'est pas compté),
// le rendu du Cockpit (aucun écran ne lit encore `sources`), une vraie lecture de la base, le jour réel de la station.
// La règle « aucun lecteur de la date hors des chargeurs » est éprouvée par test_moteur_date_lecture_20261215.js ; l'identité à l'octet des autres
// champs sur la référence `.avant.json` par test_moteur_dependances_identite_20261215.js.
'use strict';
process.env.TZ = 'Pacific/Kiritimati'; // UTC+14 : toute conversion du jour par Date le décale (posé avant tout usage de Date)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const MODS = ['nexus-periodes.js', 'nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-classement.js', 'nexus-conseiller-donnees.js', 'nexus-dates-courtes-donnees.js'];
const CLES = 'cle,date_donnee,date_lecture,disponibilite,fraicheur,nature,referentiel,source';
const JOUR = '2026-12-15';
// Rappels fictifs : en retard, à échéance, sans échéance, et un rappel fait (rendu à part dans `traites`).
const RAPPELS = [
  { id: 'RAPPEL-A', site: 'site-fictif', texte: 'TEXTE-RAPPEL-A', date_echeance: '2026-12-10', fait: false, created_at: '2026-12-01T08:00:00Z' },
  { id: 'RAPPEL-B', site: 'site-fictif', texte: 'TEXTE-RAPPEL-B', date_echeance: '2026-12-31', fait: false, created_at: '2026-12-02T08:00:00Z' },
  { id: 'RAPPEL-C', site: 'site-fictif', texte: 'TEXTE-RAPPEL-C', date_echeance: null, fait: false, created_at: '2026-12-03T08:00:00Z' },
  { id: 'RAPPEL-D', site: 'site-fictif', texte: 'TEXTE-RAPPEL-D', date_echeance: '2026-12-14', fait: true, fait_le: '2026-12-15T07:00:00Z', created_at: '2026-12-04T08:00:00Z' },
];
// Relevé fictif : un périmé, un à date proche.
const LISTE = [
  { cle_article: 'DC-1', libelle: 'ARTICLE-A', jours_restants: -2, age_jours: 3, date_limite: '2026-12-13' },
  { cle_article: 'DC-2', libelle: 'ARTICLE-B', jours_restants: 5, age_jours: 3, date_limite: '2026-12-20' },
];
const RPC = { dernier_releve: '2026-12-12T23:30:00+00:00', liste: LISTE };
const TOURNEE_ANCIENNE = '2026-11-20T23:30:00+00:00';   // 25 jours avant JOUR (partie jour), le soir : UTC+14 la décalerait au lendemain
const TOURNEE_RECENTE = '2026-12-10T08:00:00+00:00';

function contexte(sources, jour) {
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, Intl, setTimeout, encodeURIComponent });
  g.window = g; g.globalThis = g; g.location = { search: '' };
  MODS.forEach((f) => vm.runInContext(sources[f], g, { filename: f }));
  g.nexusAujourdhuiStation = async () => (jour === undefined ? JOUR : jour);
  g.NexusSiteRequis = undefined;
  return g;
}
const copie = (x) => JSON.parse(JSON.stringify(x));
const horsSources = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === 'sources' && Array.isArray(v) ? undefined : v)));
// Client fictif : `rappels` (paginé par range), le RPC des dates courtes et la dernière tournée (limit). `pannes` : { rappels, rpc, tournees }.
function client(opts) {
  const o = Object.assign({ rappels: RAPPELS, rpc: RPC, tournee: TOURNEE_ANCIENNE, pannes: {} }, opts || {});
  const erreur = { message: 'panne simulée' };
  return {
    from(table) {
      const b = {}; ['select', 'eq', 'order', 'neq', 'not', 'or'].forEach((k) => { b[k] = () => b; });
      b.range = () => Promise.resolve(o.pannes.rappels ? { data: null, error: erreur } : { data: copie(o.rappels), error: null });
      b.limit = () => Promise.resolve(o.pannes.tournees ? { data: null, error: erreur } : { data: o.tournee ? [{ etat: 'TERMINEE', terminee_le: o.tournee }] : [], error: null });
      if (table !== 'rappels' && table !== 'dates_courtes_tournees') throw new Error('table inattendue : ' + table);
      return b;
    },
    rpc: () => Promise.resolve(o.pannes.rpc ? { data: null, error: erreur } : { data: copie(o.rpc), error: null }),
  };
}
const regle = (alertes, id) => alertes.find((a) => a.ruleId === id);
const parCle = (a, cle) => (a && a.sources || []).filter((s) => s.cle === cle);

async function controles(sources) {
  const echecs = [], verifies = [];
  const verif = (c, m) => { verifies.push(m); if (!c) echecs.push(m); };
  const g = contexte(sources), C = g.NexusConseiller, D = g.NexusConseillerDonnees, DC = g.NexusDatesCourtesDonnees;

  // ---- Rappels ----------------------------------------------------------------------------------------
  const rappels = copie(RAPPELS).filter((r) => !r.fait).map((r) => C.normaliserRappel(r, JOUR));
  const er = rappels.map((c) => c.sources || []);
  verif(er.every((e) => Array.isArray(e) && e.length === 1 && Object.keys(e[0]).sort().join() === CLES), 'rappel : une entrée `sources`, huit clés exactement (schéma §1)');
  verif(er.every(([s]) => s.cle === 'rappel_manuel' && s.source === 'rappels' && s.nature === 'determinante' && s.disponibilite === 'lue'),
    'rappel : entrée rappel_manuel, source rappels, déterminante, lue');
  verif(er.every(([s]) => s.date_donnee === null && s.fraicheur === null && s.referentiel === null),
    'rappel : date_donnee, fraîcheur et référentiel null (saisie manuelle ; l\'échéance n\'est pas dupliquée)');
  verif(rappels.map((c) => c.dateEcheance).join() === '2026-12-10,2026-12-31,', 'rappel : l\'échéance reste dans `dateEcheance`, inchangée');
  verif(JSON.stringify(er).indexOf('TEXTE-RAPPEL') < 0 && JSON.stringify(er).indexOf('2026-12') < 0, 'rappel : l\'entrée ne porte ni texte libre ni échéance');
  verif(er.every(([s]) => s.date_lecture === null), 'rappel : le moteur pose date_lecture null');
  const porteur = copie(RAPPELS[0]); porteur.date_lecture = '2026-12-14T10:00:00.000Z';
  Object.defineProperty(porteur, 'dates_lecture', { value: { rappels: '2026-12-14T10:00:00.000Z' }, enumerable: false });
  verif(C.normaliserRappel(porteur, JOUR).sources[0].date_lecture === null, 'rappel : une ligne portant des dates de lecture ne change rien (moteur : null)');
  const deux = [C.normaliserRappel(copie(RAPPELS[0]), JOUR), C.normaliserRappel(copie(RAPPELS[1]), JOUR)];
  deux[0].sources[0].fraicheur = 'X';
  verif(deux[1].sources[0].fraicheur === null, 'rappel : chaque carte reçoit sa propre entrée (aucun objet partagé)');
  const avant = Date.now();
  const lus = await D.chargerCandidatsRappels(client(), 'site-fictif', { avecTraitesDuJour: true });
  const dl = lus.dates_lecture && lus.dates_lecture.rappels;
  verif(typeof dl === 'string' && Date.parse(dl) >= avant - 1000, 'chargeur rappels : la date de lecture de `rappels` est posée (ISO)');
  verif(lus.length === 3 && lus.every((c) => c.sources.length === 1 && c.sources[0].date_lecture === dl), 'chargeur rappels : chaque rappel reçoit la date de lecture dans son entrée');
  verif(JSON.stringify(horsSources(lus)) === JSON.stringify(horsSources(rappels)) && JSON.stringify(lus.map((c) => Object.assign({}, c.sources[0], { date_lecture: null }))) === JSON.stringify(er.map((e) => e[0])),
    'chargeur rappels : aucune autre clé de la carte ni de l\'entrée ne change');
  verif(Array.isArray(lus.traites) && JSON.stringify(lus.traites) === JSON.stringify(RAPPELS.filter((r) => r.fait)), 'chargeur rappels : `traites` intacts (aucune entrée `sources` sur les lignes brutes)');
  const panneR = await D.chargerCandidatsRappels(client({ pannes: { rappels: true } }), 'site-fictif');
  verif(panneR.length === 0 && panneR.dates_lecture.rappels === null, 'chargeur rappels en panne : aucun rappel, date null');
  const corps = sources['nexus-conseiller-donnees.js'];
  const iF = corps.indexOf('async function chargerCandidatsRappels('), iFin = corps.indexOf('\n  }\n', iF);
  const motif = "if (s.source === 'rappels') s.date_lecture = dates.rappels;";
  verif(corps.split(motif).length === 2 && corps.indexOf(motif) > iF && corps.indexOf(motif) < iFin, 'la recopie des rappels vit dans chargerCandidatsRappels, et nulle part ailleurs');

  // ---- Dates courtes : calcul pur -------------------------------------------------------------------------
  verif(DC.SEUIL_CONTROLE_JOURS === 15 && DC.SEUIL_PROCHE_JOURS === 14 && DC.SEUIL_RELEVE_JOURS === 7, 'seuils inchangés (15, 14, 7)');
  const calc = DC.calculerAlertes(copie(RPC), TOURNEE_ANCIENNE, JOUR);
  verif(calc.map((a) => a.ruleId).join() === 'DC-PERIMES,DC-ECHEANCE-14J,DC-CONTROLE-ANCIEN', 'calcul : les trois alertes sont rendues (périmé, date proche, contrôle ancien)');
  verif(calc.every((a) => a.sources.every((s) => Object.keys(s).sort().join() === CLES)), 'dates courtes : chaque entrée a huit clés exactement');
  verif(calc.every((a) => a.sources.every((s) => s.date_lecture === null && s.disponibilite === 'lue')), 'calculerAlertes n\'écrit que date_lecture null (disponibilité lue)');
  for (const id of ['DC-PERIMES', 'DC-ECHEANCE-14J']) {
    const a = regle(calc, id);
    const [rel] = parCle(a, 'releve_dates'), [tou] = parCle(a, 'tournees');
    verif(a.sources.length === 2 && rel && tou, id + ' : deux entrées, releve_dates et tournees');
    verif(rel.source === 'dates_courtes_prevention_pertes' && rel.nature === 'determinante' && rel.date_donnee === '2026-12-12' && rel.fraicheur === null && rel.referentiel === null,
      id + ' : releve_dates déterminante, date_donnee = jour de dernier_releve (sans fuseau), fraîcheur et référentiel null (A1)');
    verif(tou.source === 'dates_courtes_tournees' && tou.nature === 'complementaire' && tou.date_donnee === '2026-11-20' && tou.fraicheur === null && tou.referentiel === null,
      id + ' : tournees complémentaire, date_donnee = jour de terminee_le, fraîcheur et référentiel null');
  }
  const sansDates = DC.calculerAlertes({ dernier_releve: null, liste: copie(LISTE) }, null, JOUR);
  verif(['DC-PERIMES', 'DC-ECHEANCE-14J'].every((id) => regle(sansDates, id).sources.every((s) => s.date_donnee === null)), 'relevé et tournée sans date : date_donnee null (jamais inventée)');
  // DC-CONTROLE-ANCIEN, cas 1 : âge calculé >= 15
  const ctl = regle(calc, 'DC-CONTROLE-ANCIEN');
  verif(ctl.sources.length === 1 && ctl.sources[0].cle === 'tournees' && ctl.sources[0].source === 'dates_courtes_tournees' && ctl.sources[0].nature === 'determinante',
    'DC-CONTROLE-ANCIEN : une entrée tournees, déterminante');
  verif(ctl.sources[0].fraicheur === 'ancienne' && ctl.sources[0].date_donnee === '2026-11-20', 'DC-CONTROLE-ANCIEN, âge calculé (25 jours >= 15) : fraîcheur `ancienne`, date_donnee = jour de la tournée');
  verif(JSON.stringify(ctl.sources[0].referentiel) === JSON.stringify({ nom: 'SEUIL_CONTROLE_JOURS', jours: 15 }), 'DC-CONTROLE-ANCIEN : référentiel { nom: SEUIL_CONTROLE_JOURS, jours: 15 }');
  const bord = regle(DC.calculerAlertes(copie(RPC), '2026-11-30T12:00:00+00:00', JOUR), 'DC-CONTROLE-ANCIEN');
  verif(bord && bord.sources[0].fraicheur === 'ancienne' && bord.sources[0].date_donnee === '2026-11-30', 'DC-CONTROLE-ANCIEN au bord (15 jours) : `ancienne`');
  verif(!regle(DC.calculerAlertes(copie(RPC), '2026-12-01T12:00:00+00:00', JOUR), 'DC-CONTROLE-ANCIEN'), '14 jours : aucune alerte de contrôle (règle inchangée)');
  // DC-CONTROLE-ANCIEN, cas 2 : « Aucun contrôle enregistré »
  const aucun = regle(DC.calculerAlertes(copie(RPC), null, JOUR), 'DC-CONTROLE-ANCIEN');
  verif(aucun && /Aucun contrôle enregistré/.test(aucun.decision) && aucun.sources[0].date_donnee === null && aucun.sources[0].fraicheur === 'inconnue',
    '« Aucun contrôle enregistré » : date_donnee null et fraîcheur `inconnue` (jamais `ancienne`)');
  verif(JSON.stringify(aucun.sources[0].referentiel) === JSON.stringify({ nom: 'SEUIL_CONTROLE_JOURS', jours: 15 }), '« Aucun contrôle enregistré » : référentiel SEUIL_CONTROLE_JOURS, 15 jours');
  // Jour inconnu : jamais `ancienne`
  const jourInconnu = [DC.calculerAlertes(copie(RPC), TOURNEE_ANCIENNE, null), DC.calculerAlertes(copie(RPC), null, null), DC.calculerAlertes(copie(RPC), 'date illisible', JOUR)];
  verif(jourInconnu.every((l) => l.every((a) => a.sources.every((s) => s.fraicheur !== 'ancienne'))), 'jour de la station ou date de tournée inconnus : jamais `ancienne`');
  verif(jourInconnu[1].filter((a) => a.ruleId === 'DC-CONTROLE-ANCIEN').every((a) => a.sources[0].fraicheur === 'inconnue' && a.sources[0].date_donnee === null), 'sans tournée et sans jour : `inconnue`, date_donnee null');
  verif(JSON.stringify(calc.map((a) => a.sources)).search(/ARTICLE-|DC-\d|Source :/) < 0, 'dates courtes : aucune entrée ne porte de libellé d\'article ni de texte libre');

  // ---- Dates courtes : chargeur --------------------------------------------------------------------------
  const ch = await contexte(sources).NexusDatesCourtesDonnees.chargerAlertesDatesCourtes(client(), 'site-fictif');
  const dlr = ch.dates_lecture.dates_courtes_prevention_pertes, dlt = ch.dates_lecture.dates_courtes_tournees;
  verif(typeof dlr === 'string' && typeof dlt === 'string', 'chargeur dates courtes : les deux dates de lecture sont posées');
  verif(ch.length === 3 && ch.every((a) => a.sources.every((s) => s.date_lecture === (s.source === 'dates_courtes_tournees' ? dlt : dlr) && s.disponibilite === 'lue')),
    'chargeur dates courtes : chaque entrée reçoit la date de lecture de SA source');
  verif(JSON.stringify(horsSources(ch)) === JSON.stringify(horsSources(calc)) && JSON.stringify(ch.map((a) => a.sources.map((s) => Object.assign({}, s, { date_lecture: null })))) === JSON.stringify(calc.map((a) => a.sources)),
    'chargeur dates courtes : aucune autre clé de l\'alerte ni de l\'entrée ne change');
  const nonLues = await contexte(sources).NexusDatesCourtesDonnees.chargerAlertesDatesCourtes(client({ pannes: { tournees: true } }), 'site-fictif');
  verif(nonLues.incomplet === true && nonLues.map((a) => a.ruleId).join() === 'DC-PERIMES,DC-ECHEANCE-14J', 'tournées non lues : contrôle retiré (inchangé), deux alertes, incomplet');
  verif(nonLues.every((a) => parCle(a, 'tournees').every((s) => s.disponibilite === 'non_lue' && s.nature === 'complementaire' && s.date_lecture === null && s.date_donnee === null)
    && parCle(a, 'releve_dates').every((s) => s.disponibilite === 'lue' && typeof s.date_lecture === 'string')), 'tournées non lues : entrée complémentaire `non_lue`, date de lecture null ; relevé `lue`');
  const sansJour = await contexte(sources, null).NexusDatesCourtesDonnees.chargerAlertesDatesCourtes(client(), 'site-fictif');
  verif(!regle(sansJour, 'DC-CONTROLE-ANCIEN') && sansJour.every((a) => a.sources.every((s) => s.fraicheur !== 'ancienne')), 'chargeur, jour de la station inconnu : aucun contrôle « ancien » deviné');
  const sansTournee = await contexte(sources).NexusDatesCourtesDonnees.chargerAlertesDatesCourtes(client({ tournee: null }), 'site-fictif');
  const aucunCh = regle(sansTournee, 'DC-CONTROLE-ANCIEN');
  verif(aucunCh && aucunCh.sources[0].fraicheur === 'inconnue' && aucunCh.sources[0].date_donnee === null && aucunCh.sources[0].date_lecture === sansTournee.dates_lecture.dates_courtes_tournees,
    'chargeur, aucune tournée terminée : `inconnue`, date_donnee null, date de lecture des tournées recopiée');
  const panneRpc = await contexte(sources).NexusDatesCourtesDonnees.chargerAlertesDatesCourtes(client({ pannes: { rpc: true } }), 'site-fictif');
  verif(panneRpc.map((a) => a.ruleId).join() === 'DC-CONTROLE-ANCIEN' && panneRpc[0].sources[0].fraicheur === 'ancienne', 'RPC en panne : seul le contrôle reste, ses entrées intactes');
  const mod = sources['nexus-dates-courtes-donnees.js'];
  const iC = mod.indexOf('function calculerAlertes('), iCFin = mod.indexOf('\n  }\n', iC), iL = mod.indexOf('async function lireAlertesDatesCourtes(');
  verif(!/date_lecture\s*=/.test(mod.slice(0, iL)) && !/dates_lecture|\blus\b/.test(mod.slice(iC, iCFin)), 'calculerAlertes et ses constructeurs ne lisent pas la date de lecture ; la recopie vit dans le chargeur');
  return { echecs, verifies };
}
function variante(base, remplacements) {
  const s = Object.assign({}, base);
  Object.keys(remplacements).forEach((f) => remplacements[f].forEach(([a, b]) => { if (s[f].indexOf(a) < 0) throw new Error('ancre absente dans ' + f + ' : ' + a); s[f] = s[f].split(a).join(b); }));
  return s;
}

(async () => {
  const sources = {}; MODS.forEach((f) => { sources[f] = lire(f); });
  console.log('Incrément 5 : dépendances des rappels et des dates courtes');
  ok(new Date('2026-12-31T00:00:00').toISOString().slice(0, 10) === '2026-12-30', 'fuseau d\'épreuve actif : une conversion par Date décale le jour');
  const R = await controles(sources);
  R.verifies.forEach((m) => ok(R.echecs.indexOf(m) < 0, m));

  console.log('Témoin : `sources` ne change aucune autre clé');
  const temoin = variante(sources, {
    'nexus-conseiller.js': [['      sources: sourcesRappel(),\n', '']],
    'nexus-dates-courtes-donnees.js': [['        sources: sourcesReleve(rpc, derniereTourneeLe),\n', ''], ['        sources: sourcesControle(derniereTourneeLe, age),\n', '']],
  });
  const ga = contexte(sources), gt = contexte(temoin);
  const ra = copie(RAPPELS).map((r) => ga.NexusConseiller.normaliserRappel(r, JOUR)), rt = copie(RAPPELS).map((r) => gt.NexusConseiller.normaliserRappel(r, JOUR));
  const cas = [[RPC, TOURNEE_ANCIENNE, JOUR], [RPC, null, JOUR], [RPC, TOURNEE_RECENTE, JOUR], [RPC, TOURNEE_ANCIENNE, null], [{ dernier_releve: null, liste: LISTE }, null, null]];
  const da = cas.map(([r, t, j]) => ga.NexusDatesCourtesDonnees.calculerAlertes(copie(r), t, j)), dt = cas.map(([r, t, j]) => gt.NexusDatesCourtesDonnees.calculerAlertes(copie(r), t, j));
  ok(rt.every((c) => !('sources' in c)) && dt.every((l) => l.every((a) => !('sources' in a))) && ra.every((c) => 'sources' in c) && da.every((l) => l.every((a) => 'sources' in a)), 'témoin bien neutralisé (aucune entrée `sources`)');
  let egal = true; try { assert.deepStrictEqual(horsSources(copie({ ra, da })), copie({ ra: rt, da: dt })); } catch (e) { egal = false; }
  ok(egal && JSON.stringify(horsSources({ ra, da })) === JSON.stringify({ ra: rt, da: dt }), 'sans `sources`, rappels et alertes identiques (deepStrictEqual et JSON, cinq cas de calcul)');
  const charge = async (g, o) => ({ r: await g.NexusConseillerDonnees.chargerCandidatsRappels(client(o), 'site-fictif', { avecTraitesDuJour: true }), d: await g.NexusDatesCourtesDonnees.chargerAlertesDatesCourtes(client(o), 'site-fictif') });
  for (const o of [{}, { pannes: { tournees: true } }, { tournee: null }]) {
    const a = await charge(contexte(sources), o), t = await charge(contexte(temoin), o);
    ok(JSON.stringify(horsSources(a)) === JSON.stringify(t) && JSON.stringify(a.r.traites) === JSON.stringify(t.r.traites) && a.d.incomplet === t.d.incomplet,
      'chargeurs : sans `sources`, mêmes rappels, mêmes `traites`, mêmes alertes (' + (JSON.stringify(o) === '{}' ? 'lecture complète' : JSON.stringify(o)) + ')');
  }

  console.log('Mutants : l\'épreuve doit rougir');
  const RAP = "source: 'rappels', nature: 'determinante', date_donnee: null,\n      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: null }];";
  const CTL = "age !== null && age >= SEUIL_CONTROLE_JOURS ? 'ancienne' : 'inconnue'";
  const mutants = [
    ['rappel : échéance dupliquée en date_donnee', { 'nexus-conseiller.js': [['  function sourcesRappel() {', '  function sourcesRappel(r) {'], ['      sources: sourcesRappel(),', '      sources: sourcesRappel(r),'], ["source: 'rappels', nature: 'determinante', date_donnee: null,", "source: 'rappels', nature: 'determinante', date_donnee: r.date_echeance || null,"]] }],
    ['rappel : nature complémentaire', { 'nexus-conseiller.js': [["source: 'rappels', nature: 'determinante'", "source: 'rappels', nature: 'complementaire'"]] }],
    ['rappel : fraîcheur rendue', { 'nexus-conseiller.js': [[RAP, RAP.replace('fraicheur: null', "fraicheur: 'fraiche'")]] }],
    ['rappel : date de lecture lue par le moteur', { 'nexus-conseiller.js': [['  function sourcesRappel() {', '  function sourcesRappel(r) {'], ['      sources: sourcesRappel(),', '      sources: sourcesRappel(r),'], [RAP, RAP.replace('date_lecture: null', 'date_lecture: r.date_lecture || null')]] }],
    ['rappel : entrée partagée entre cartes', { 'nexus-conseiller.js': [['  function sourcesRappel() {', '  const PARTAGE_R = sourcesRappelNeuf();\n  function sourcesRappel() { return PARTAGE_R; }\n  function sourcesRappelNeuf() {']] }],
    ['rappel : recopie retirée du chargeur', { 'nexus-conseiller-donnees.js': [["if (s.source === 'rappels') s.date_lecture = dates.rappels;", 'void s;']] }],
    ['rappel : recopie aussi sur `traites`', { 'nexus-conseiller-donnees.js': [['    if (opts && opts.avecTraitesDuJour) candidats.traites = lignes.filter(r => r.fait === true);', '    if (opts && opts.avecTraitesDuJour) candidats.traites = lignes.filter(r => r.fait === true).map(r => Object.assign(r, { sources: [] }));']] }],
    ['contrôle : `ancienne` sans âge calculé', { 'nexus-dates-courtes-donnees.js': [[CTL, "age === null || age >= SEUIL_CONTROLE_JOURS ? 'ancienne' : 'inconnue'"]] }],
    ['contrôle : référentiel faux (14 jours)', { 'nexus-dates-courtes-donnees.js': [["{ nom: 'SEUIL_CONTROLE_JOURS', jours: SEUIL_CONTROLE_JOURS }", "{ nom: 'SEUIL_CONTROLE_JOURS', jours: SEUIL_PROCHE_JOURS }"]] }],
    ['contrôle : nom de référentiel fautif', { 'nexus-dates-courtes-donnees.js': [["{ nom: 'SEUIL_CONTROLE_JOURS', jours", "{ nom: 'SEIL_CONTROLE_JOURS', jours"]] }],
    ['relevé : fraîcheur ajoutée (A1)', { 'nexus-dates-courtes-donnees.js': [["'determinante', rpc && rpc.dernier_releve, null, null)", "'determinante', rpc && rpc.dernier_releve, 'fraiche', { nom: 'SEUIL_RELEVE_JOURS', jours: SEUIL_RELEVE_JOURS })"]] }],
    ['tournées : déterminante sur les relevés', { 'nexus-dates-courtes-donnees.js': [["entree('tournees', 'dates_courtes_tournees', 'complementaire',", "entree('tournees', 'dates_courtes_tournees', 'determinante',"]] }],
    ['date reconstruite par Date (fuseau)', { 'nexus-dates-courtes-donnees.js': [["date_donnee: jourDe(dateDonnee),", "date_donnee: dateDonnee && !isNaN(Date.parse(dateDonnee)) ? new Date(dateDonnee).toLocaleDateString(\'en-CA\') : null,"]] }],
    ['date donnée brute (heure comprise)', { 'nexus-dates-courtes-donnees.js': [["date_donnee: jourDe(dateDonnee),", "date_donnee: dateDonnee || null,"]] }],
    ['date de lecture écrite par calculerAlertes', { 'nexus-dates-courtes-donnees.js': [["date_donnee: jourDe(dateDonnee), date_lecture: null,", "date_donnee: jourDe(dateDonnee), date_lecture: new Date().toISOString(),"]] }],
    ['`non_lue` retiré', { 'nexus-dates-courtes-donnees.js': [["if (s.source === 'dates_courtes_tournees' && !tourOk) s.disponibilite = 'non_lue';", 'void tourOk;']] }],
    ['date de lecture d\'une autre source', { 'nexus-dates-courtes-donnees.js': [['s.date_lecture = lus[s.source] !== undefined ? lus[s.source] : null;', 's.date_lecture = lus.dates_courtes_prevention_pertes;']] }],
    ['libellé d\'article dans l\'entrée', { 'nexus-dates-courtes-donnees.js': [["entree('releve_dates', 'dates_courtes_prevention_pertes', 'determinante', rpc && rpc.dernier_releve, null, null),", "Object.assign(entree('releve_dates', 'dates_courtes_prevention_pertes', 'determinante', rpc && rpc.dernier_releve, null, null), { article: (rpc.liste[0] || {}).libelle }),"]] }],
  ];
  for (const [nom, r] of mutants) {
    let echecs; try { echecs = (await controles(variante(sources, r))).echecs; } catch (e) { echecs = ['levée : ' + e.message]; }
    ok(echecs.length > 0, 'mutant « ' + nom + ' » : rouge (' + echecs.length + ' contrôle(s), dont « ' + echecs[0] + ' »)');
  }
  console.log(n + ' épreuves');
})().catch((e) => { console.error(e); process.exitCode = 1; });
