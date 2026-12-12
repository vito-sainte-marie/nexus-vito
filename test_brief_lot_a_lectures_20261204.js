// Lot A du Brief v4 (fiche #392 § 14, § 17, § 19.2, § 21.bis ; GO du gérant 04/12/2026) : trois lectures séparées, statut Marge « taux contre cible »,
// anomalies à part, Équipe retirée du moteur. Vrais modules, données fictives, aucun réseau.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
let echecs = 0, ok = 0;
const t = (nom, fn) => Promise.resolve().then(fn).then(() => { ok++; console.log('  ok   ' + nom); }, e => { echecs++; process.exitCode = 1; console.log('  FAIL ' + nom + '\n       ' + e.message); });
const lireDisque = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const MOTEURS = ['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-lectures-brief.js'];
function monter(lire, fichiers) {
  const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
  (fichiers || MOTEURS).forEach(f => vm.runInContext(lire(f), g, { filename: f }));
  return g;
}
const ENTREES = ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map(id => ({ id, label: id.charAt(0).toUpperCase() + id.slice(1), icone: id, cible: id + '.html' }));
const sain = { gazole: { statut: 'Sous contrôle' }, sp95: { statut: 'Sous contrôle' } };
const off = { etat: 'ok', taux: 0.27, mois: '2026-11', fin: '2026-11-30', couvertureIncomplete: false, joursCouverts: 30, joursDuMois: 30, lignesSansMarge: 0 };
const base = () => ({
  jourStation: '2026-12-03', siteId: 'site-fictif',
  carburants: { controle: { aucunReleve: false, parCarburant: sain }, evolution: 0.01, fraicheur: { mode: 'jour' } },
  facteurs: { margeReelle: 0.27, cibleMarge: 0.25, evolutionReelle: 0.01, margeOfficielle: off },
  margePlusResultat: { nbEcarts: 0, gainPotentiel: 0 },
  fdjResume: { nbQuartsControles: 14, caGrattage: 5000, evolutionCa: 0.01, nbEcarts: 0, fraicheur: { mode: 'jour' } },
  constatTempo: { totalJours: 20, detailOperations: 4, dernierJourExploitableLe: '2026-12-02' },
  controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 0,
  phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: [], domaineEquipe: null, seuilMinPointages: 5,
});

async function epreuves(lire, nom) {
  const g = monter(lire);
  const S = g.NexusSecteursMoteur, L = g.NexusLecturesBrief;
  const construire = d => S.construireSecteurs(ENTREES, d);
  const par = (secteurs, id) => secteurs.find(s => s.id === id);

  await t(nom + 'Marge : statut = taux contre cible, aucune note, anomalies à part en nombre et en euros', () => {
    const d = base(); d.facteurs.margeReelle = 0.22; d.margePlusResultat = { nbEcarts: 3, gainPotentiel: 540 };
    const sansSource = par(construire(d), 'marge');
    assert.strictEqual(sansSource.lecture.maitrise.anomalies.length, 0, '« confirmées » exige une source : Marge+ seul = écarts détectés'); assert.ok(/3 écarts détectés/.test(sansSource.lecture.maitrise.aConfirmer[0]) && !/confirmé/.test(sansSource.detail + sansSource.changement));
    d.signauxRisqueMargeQualifies = [{ categorie: 'A', niveau: 'fort' }, { categorie: 'B', niveau: 'fort' }, { categorie: 'C', niveau: 'fort' }];
    const m = par(construire(d), 'marge');
    assert.strictEqual(m.statut, 'Sous la cible'); assert.strictEqual(m.valeur, null); assert.strictEqual(m.activite, null); assert.strictEqual(m.maitrise, null);
    assert.strictEqual(m.lecture.maitrise.anomalies[0].nombre, 3); assert.strictEqual(m.lecture.maitrise.anomalies[0].euros, null);
    assert.ok(!/€|potentiel/.test(m.lecture.maitrise.anomalies[0].texte), 'une seule voix : le gain n\'est pas dans le texte des anomalies');
    assert.strictEqual(m.lecture.potentiel.euros, 540);
    d.finPeriodeMargePlus = '2026-11-30'; assert.ok(/données au 30\/11/.test(par(construire(d), 'marge').lecture.potentiel.texte), 'le gain Marge+ porte sa date'); assert.strictEqual(m.lecture.potentiel.moteur, 'Marge+'); assert.ok(/estimé/.test(m.lecture.potentiel.texte));
    d.facteurs.margeReelle = 0.30; assert.strictEqual(par(construire(d), 'marge').statut, 'Cible atteinte');
    d.facteurs.cibleMarge = null; assert.strictEqual(par(construire(d), 'marge').statut, 'Non évaluée');
  });
  await t(nom + 'Marge : les anomalies ne changent jamais le statut de cible (ni en bien ni en mal)', () => {
    const a = base(); a.margePlusResultat = { nbEcarts: 0, gainPotentiel: 0 };
    const b = base(); b.margePlusResultat = { nbEcarts: 9, gainPotentiel: 3000 };
    assert.strictEqual(par(construire(a), 'marge').statut, par(construire(b), 'marge').statut);
  });
  await t(nom + 'non-régression : Carburants, Commerce, FDJ, Opérations ont les mêmes notes, statuts et dimensions que sur origin/production', () => {
    const avant = (() => { try { return monter(f => execFileSync('git', ['show', 'origin/production:' + f], { cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }),
      MOTEURS.filter(f => f !== 'nexus-lectures-brief.js')); } catch (e) { return null; } })();
    if (!avant) { console.log('       (référence origin/production indisponible : comparaison ignorée)'); return; }
    const scenarios = [base(), (() => { const d = base(); d.carburants.evolution = -0.12; d.facteurs.evolutionReelle = -0.1; return d; })(),
      (() => { const d = base(); d.constatTempo.detailOperations = 30; d.nbCritiquesCaisse = 2; return d; })(),
      (() => { const d = base(); d.fdjResume.nbEcarts = 2; d.fdjResume.evolutionCa = -0.2; return d; })()];
    for (const d of scenarios) {
      const a = avant.NexusSecteursMoteur.construireSecteurs(ENTREES, JSON.parse(JSON.stringify(d))), n = construire(JSON.parse(JSON.stringify(d)));
      for (const id of ['carburants', 'commerce', 'fdj', 'operations']) {
        const x = par(a, id), y = par(n, id);
        for (const k of ['valeur', 'statut', 'activite', 'maitrise', 'couverture', 'confiance', 'detail']) {
          // Seule différence admise (décision du gérant du 12/12/2026) : « Sous contrôle » à maîtrise non mesurée devient « Maîtrise non mesurée ».
          if (k === 'statut' && x.statut === 'Sous contrôle' && y.statut === 'Maîtrise non mesurée') { assert.strictEqual(y.lecture.maitrise.etat, 'non_mesuree', id + ' : maîtrise non mesurée'); continue; }
          assert.strictEqual(y[k], x[k], id + '.' + k);
        }
      }
    }
  });
  await t(nom + 'Équipe : aucun secteur, aucune carte, aucun appel de pointages', () => {
    const s = S.construireSecteurs([...ENTREES, { id: 'equipe', label: 'Équipe', icone: 'equipe', cible: 'x' }], { ...base(), domaineEquipe: { totalPointages: 58, tauxAnomalies: 0.3, equipeScore: 40 } });
    assert.ok(!s.some(x => x.id === 'equipe'));
    assert.ok(!g.NexusSecteursCatalogue.secteursActifsSite({ type_commerce: 'station-service' }).secteurs.some(x => x.id === 'equipe'));
    const page = lire('NEXUS-Brief-v1.html').replace(/\/\/.*$/gm, '');
    assert.ok(!/chargerDomaineEquipe|chargerPonctualiteCollaborateursAQualifier|from\('pointages'\)/.test(page), 'le Brief lit encore l\'Équipe');
  });
  await t(nom + 'Commerce : la date est la fin de la dernière période comparée, jamais le jour de la station', () => {
    const d = base(); d.facteurs.dateFinPaire = '2026-11-22';
    const c = par(construire(d), 'commerce');
    assert.strictEqual(c.lecture.donnees.date, '2026-11-22');
    const sans = par(construire(base()), 'commerce');
    assert.strictEqual(sans.lecture.donnees.date, null, 'Commerce ne reçoit jamais le jour de la station');
    const r = L.construire(construire(base()));
    assert.ok(/Commerce : date non disponible/.test(r.fiabilite.resume) && !/Commerce au 03\/12/.test(r.fiabilite.resume));
    assert.ok(/Commerce au 22\/11/.test(L.construire(construire(d)).fiabilite.resume));
    const s = construire(base());
    assert.strictEqual(par(s, 'carburants').lecture.donnees.date, '2026-12-03', 'Carburants, mesuré du jour, reçoit le jour de la station');
    assert.strictEqual(par(s, 'fdj').lecture.donnees.date, '2026-12-03');
  });
  await t(nom + 'Carburant : « À surveiller » est un écart à confirmer, jamais une anomalie confirmée', () => {
    const d = base(); d.carburants.controle.parCarburant = { gazole: { statut: 'À surveiller' }, sp95: { statut: 'Référence certifiée' } };
    const r = L.construire(construire(d));
    assert.strictEqual(r.maitrise.anomalies.length, 0);
    assert.ok(/Aucune anomalie confirmée/.test(r.maitrise.resume) && /À confirmer, non compté/.test(r.maitrise.resume));
    const e = base(); e.carburants.controle.parCarburant = { gazole: { statut: 'À corriger' }, sp95: { statut: 'Sous contrôle' } };
    const r2 = L.construire(construire(e));
    assert.strictEqual(r2.maitrise.anomalies.length, 1); assert.strictEqual(r2.maitrise.aConfirmer.length, 0);
  });
  await t(nom + 'Carburants : écart non calculable = maîtrise non mesurée, jamais « À corriger », jamais la date du jour (recette 7412171791)', () => {
    const d = base(); d.carburants.controle.parCarburant = { gazole: { statut: 'Données insuffisantes' }, sp95: { statut: 'Données insuffisantes' } };
    const s = construire(d), c = par(s, 'carburants');
    assert.notStrictEqual(c.statut, 'À corriger'); assert.notStrictEqual(c.statut, 'À confirmer');
    assert.strictEqual(c.lecture.maitrise.etat, 'non_mesuree');
    assert.strictEqual(c.lecture.donnees.date, null, 'un relevé non validé ne reçoit pas le jour de la station');
    const r = L.construire(s);
    assert.ok(/Carburants/.test(r.maitrise.resume.split('Non contrôlé')[1] || ''), 'Carburants est nommé non contrôlé');
    assert.ok(/Carburants, Commerce : date non disponible/.test(r.fiabilite.resume), r.fiabilite.resume);
    const m = base(); m.carburants.controle.parCarburant = { gazole: { statut: 'Sous contrôle' }, sp95: { statut: 'Données insuffisantes' } };
    const rm = L.construire(construire(m));
    assert.ok(/relevé non validé/.test(rm.maitrise.resume) && rm.maitrise.anomalies.length === 0);
    assert.strictEqual(par(construire(m), 'carburants').lecture.donnees.date, '2026-12-03', 'relevé validé pour un carburant : date du jour');
  });
  await t(nom + 'verdict de tête : un constat par statut, aucune tendance ni synthèse globale (§ 17.2, recette 7412171791)', () => {
    const e = base(); e.constatTempo.detailOperations = 30; e.nbCritiquesCaisse = 2;
    const v = S.construireVerdictDirection(construire(e));
    assert.ok(/^À corriger : Operations/.test(v), v);
    assert.ok(!/progresse|inégale|globalement/.test(v));
    assert.ok(/^Aucun secteur à corriger ni à surveiller/.test(S.construireVerdictDirection(construire(base()))));
  });
  await t(nom + 'trois lectures : stable, baisse d\'activité, contrôle confirmé, couverture partielle', () => {
    const stable = L.construire(construire(base()));
    assert.strictEqual(stable.performance.mesures, 4); assert.strictEqual(stable.maitrise.anomalies.length, 0); assert.strictEqual(stable.ordre.join(), 'performance,maitrise,fiabilite'); assert.strictEqual(stable.fiabilite.secteursMesures, 5);
    const baisse = base(); baisse.carburants.evolution = -0.12; baisse.facteurs.evolutionReelle = -0.10;
    const r2 = L.construire(construire(baisse));
    assert.ok(/Carburants −12,0 %/.test(r2.performance.resume) && /Commerce −10,0 %/.test(r2.performance.resume));
    assert.strictEqual(r2.maitrise.anomalies.length, 0, 'une baisse d\'activité n\'est pas une anomalie de contrôle');
    const ctrl = base(); ctrl.constatTempo.detailOperations = 30; ctrl.nbCritiquesCaisse = 2;
    const r3 = L.construire(construire(ctrl));
    assert.ok(r3.maitrise.anomalies.length >= 2 && r3.maitrise.anomalies.every(a => a.secteur === 'operations'), 'anomalie en première ligne, nommée');
    assert.ok(/Operations/.test(r3.maitrise.resume));
    assert.strictEqual(r3.ordre.join(), 'maitrise,performance,fiabilite', '§ 17.2 : anomalie confirmée = Maîtrise en tête');
    assert.ok(r3.performance.mesures === 4, 'une bonne performance ne masque pas l\'anomalie, et l\'anomalie ne baisse pas la performance');
    const part = base(); part.fdjResume = { nbQuartsControles: 0 }; part.carburants = null;
    const r4 = L.construire(construire(part));
    assert.strictEqual(r4.fiabilite.secteursMesures, 3);
    assert.ok(r4.maitrise.controles < r4.maitrise.applicables, 'un secteur non mesuré n\'est pas compté comme contrôlé');
    assert.ok(/Carburants et Fdj/.test(r4.performance.resume) && /Carburants, Commerce et Fdj/.test(r4.maitrise.resume), 'les non mesurés sont nommés');
    assert.ok(!/tout va bien|globalement sous contrôle/i.test(r4.maitrise.resume), 'une couverture partielle ne dit jamais « tout va bien »');
  });
  await t(nom + '« sans objet » distinct de « non mesurée » : Opérations n\'a pas de performance, Commerce pas de maîtrise ; un secteur sans donnée est non mesuré', () => {
    const s = construire(base());
    assert.strictEqual(par(s, 'operations').lecture.performance.etat, 'sans_objet');
    assert.strictEqual(par(s, 'commerce').lecture.maitrise.etat, 'non_mesuree', 'aucune preuve que Commerce n\'a pas de maîtrise par nature : elle reste non mesurée (comme dans le moteur actuel)');
    const part = base(); part.fdjResume = { nbQuartsControles: 0 };
    assert.strictEqual(par(construire(part), 'fdj').lecture.performance.etat, 'non_mesuree');
    const r = L.construire(construire(base()));
    assert.strictEqual(r.performance.applicables, 4); assert.strictEqual(r.maitrise.applicables, 5); assert.strictEqual(r.maitrise.controles, 4);
    assert.ok(/Commerce/.test(r.maitrise.resume), 'Commerce non contrôlé est nommé dans la lecture Maîtrise');
  });
  await t(nom + 'aucune note globale, aucune moyenne : plus de scoreGlobal ni d\'« Indice Boussole » dans le Brief', () => {
    const page = lire('NEXUS-Brief-v1.html').replace(/\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');
    assert.ok(!/scoreGlobal|indiceExplication/.test(page), 'une note globale subsiste');
    assert.ok(!/Indice Boussole/.test(page), 'le libellé Indice Boussole subsiste');
    assert.ok(/NexusLecturesBrief\.construire\(secteurs\)/.test(page));
    const l = L.construire(construire(base()));
    assert.ok(!('score' in l) && !('scoreGlobal' in l) && !('valeur' in l));
  });
  await t(nom + 'rien ne se compense : une anomalie confirmée reste listée quelle que soit la performance des autres secteurs', () => {
    const d = base(); d.carburants.evolution = 0.30; d.facteurs.evolutionReelle = 0.3; d.fdjResume.evolutionCa = 0.3; d.margePlusResultat = { nbEcarts: 2, gainPotentiel: 200 }; d.signauxRisqueMargeQualifies = [{ categorie: 'A', niveau: 'fort' }]; d.constatTempo.detailOperations = 60;
    const r = L.construire(construire(d));
    assert.ok(r.maitrise.anomalies.some(a => a.secteur === 'operations') && r.maitrise.anomalies.some(a => a.secteur === 'marge'));
    assert.ok(/anomalies? confirmée/.test(r.maitrise.resume) && !/Aucune anomalie/.test(r.maitrise.resume), 'la phrase doit nommer les anomalies même quand tout le reste progresse');
  });
  await t(nom + 'Opérations : confirmé = écart de caisse critique ; alerte inventaire = à traiter, risque stock = estimé ; jamais « Sous contrôle » avec une anomalie confirmée (recette Guardian § 17.2)', () => {
    const d = base(); d.nbCritiquesCaisse = 2; d.alertesInvOuvertes = 25; d.risqueStockTotal = 800;
    const o = par(construire(d), 'operations');
    assert.notStrictEqual(o.statut, 'Sous contrôle', 'une anomalie confirmée ne se range pas sous « Sous contrôle »');
    assert.strictEqual(o.lecture.maitrise.anomalies.map(x => x.texte).join('|'), '2 écarts de caisse critiques');
    assert.ok(o.lecture.maitrise.aConfirmer.some(x => /25 alertes inventaire ouvertes à traiter/.test(x)) && o.lecture.maitrise.aConfirmer.some(x => /risque stock estimé/.test(x)));
    const sans = par(construire(Object.assign(base(), { alertesInvOuvertes: 25, risqueStockTotal: 800 })), 'operations');
    assert.strictEqual(sans.lecture.maitrise.anomalies.length, 0, 'alertes d\'inventaire et risque estimé ne sont jamais des anomalies confirmées');
  });
  await t(nom + 'phrase de tête : même source que la Maîtrise, nomme l\'anomalie confirmée, grammaire sans « parmi les 1 »', () => {
    const d = base(); d.signauxRisqueMargeQualifies = [{ categorie: 'A', niveau: 'fort' }];
    const v = S.construireVerdictDirection(construire(d));
    assert.ok(/Anomalie confirmée : Marge/.test(v) && !/^Aucun secteur/.test(v), 'la phrase de tête nomme l\'anomalie confirmée : ' + v);
    const r = S.construireVerdictDirection(construire(base()));
    assert.ok(!/parmi les \d/.test(r) && /^Aucun secteur à corriger ni à surveiller/.test(r), 'aucun compte propre à la phrase de tête');
  });
  await t(nom + 'pastille de fraîcheur sans tiret long ; carte Marge : le taux est le chiffre principal', () => {
    const C = g.NexusCarburantMoteur;
    const textes = [C.libelleBadgeFraicheur({ mode: 'perime', dateReference: '2026-11-01' }), C.libelleBadgeFraicheur({ mode: 'sans_repli' }), C.libelleBadgeFraicheur({ mode: 'incomplet' }), C.libelleBadgeFraicheur({ mode: 'fallback', joursEcoules: 5, dateReference: '2026-11-01' })];
    assert.ok(textes.filter(Boolean).every(x => !/—/.test(x)), 'aucun tiret long dans un texte affiché : ' + textes.join(' / '));
    const m = par(construire(base()), 'marge').lecture.performance;
    assert.strictEqual(m.chiffre, '27,0 %'); assert.ok(/objectif 25 %/.test(m.reference) && !/27,0/.test(m.reference));
  });
  await t(nom + 'Q5 inchangée : le rappel d\'import garde son comportement actuel (aucune règle ajoutée par ce lot)', () => {
    const src = lire('nexus-secteurs-moteur.js') + lire('nexus-lectures-brief.js') + lire('NEXUS-Brief-v1.html');
    assert.ok(!/rappel d'import|rappelImport|JOURS_RAPPEL_IMPORT/.test(src.replace(/\/\/.*$/gm, '')));
  });
}

const mutants = [
  ['Opérations « Sous contrôle » malgré un écart critique', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("nbCritiquesCaisse > 0 && statutMoteur === 'Sous contrôle' ? 'À corriger' : statutMoteur", "statutMoteur") : null],
  ['alerte inventaire comptée comme anomalie confirmée', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("], [\n          // Une alerte d'inventaire ouverte", ",\n          ...(alertesInvOuvertes ? [{ texte: `${alertesInvOuvertes} alertes inventaire ouvertes à traiter`, nombre: alertesInvOuvertes, euros: null }] : [])], [\n          // Une alerte d'inventaire ouverte") : null],
  ['phrase de tête sans l\'anomalie confirmée', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("&& !confirmes.length) {", ") {") : null],
  ['grammaire « parmi les 1 secteur »', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("parmi les secteurs mesurés aujourd'hui.\"", "parmi les ${sousControle.length} secteur mesuré aujourd'hui.`").replace("? \"Aucun secteur à corriger", "? `Aucun secteur à corriger") : null],
  ['tiret long dans la pastille', f => f === 'nexus-carburant-moteur.js' ? s => s.replace("Aujourd'hui incomplet : aucun", "Aujourd'hui incomplet — aucun") : null],
  ['carte Marge : phrase entière en chiffre principal', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("        tauxTxt, (cibleMarge == null", "        `${tauxTxt}${aPeriode}, objectif`, (cibleMarge == null") : null],
  ['« confirmées » sans source de confirmation', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("const nbConf = (signauxRisqueMargeQualifies || []).length;", "const nbConf = (signauxRisqueMargeQualifies || []).length || nbEcarts || 0;") : null],
  ['note sur 100 de la Marge rétablie', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("statut, valeur: null, detail, moteurs: ['marge']", "statut, valeur: 62, detail, moteurs: ['marge']") : null],
  ['statut Marge changé par les anomalies', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("const statut = cibleMarge == null ? 'Non évaluée' : (margeReelle >= cibleMarge ? 'Cible atteinte' : 'Sous la cible');", "const statut = cibleMarge == null ? 'Non évaluée' : ((margeReelle >= cibleMarge && !(nbEcarts > 0)) ? 'Cible atteinte' : 'Sous la cible');") : null],
  ['Équipe rétablie dans le catalogue', f => f === 'nexus-secteurs-catalogue.js' ? s => s.replace("'station-service': ['carburants', 'commerce', 'marge', 'fdj', 'operations'],", "'station-service': ['carburants', 'commerce', 'marge', 'fdj', 'operations', 'equipe'],") : null],
  ['anomalies diluées : la maîtrise « sans anomalie » dès qu\'un autre secteur va bien', f => f === 'nexus-lectures-brief.js' ? s => s.replace("if (anomalies.length) {", "if (anomalies.length && perfMesurees.length < 4) {") : null],
  ['non mesuré compté comme sain', f => f === 'nexus-lectures-brief.js' ? s => s.replace("const controles = applicablesMait.filter(s => lecture(s).maitrise.etat === 'mesuree');", "const controles = applicablesMait;") : null],
  ['sans objet compté comme non mesuré', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("performance: lecturePerf('sans_objet'),", "performance: lecturePerf('non_mesuree'),") : null],
  ['jour de la station donné à Commerce', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("!l.donnees.date && l.donnees.jourValide === true &&", "!l.donnees.date &&").replace("SECTEURS_DU_JOUR = ['carburants', 'fdj']", "SECTEURS_DU_JOUR = ['carburants', 'fdj', 'commerce']") : null],
  ['jour de la station donné à un relevé non validé', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("l.donnees.jourValide === true &&", "") : null],
  ['« Données insuffisantes » compté comme écart (-25)', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("statutControle === 'Données insuffisantes' ? null\n        : statutControle === 'Sous contrôle'", "statutControle === 'Sous contrôle'") : null],
  ['verdict : tendance globale rétablie', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("phrase1 = `${parts.join(' ; ')}.`;", "phrase1 = `L'activité progresse de façon inégale : ${parts.join(' ; ')}.`;") : null],
  ['« À surveiller » compté comme anomalie confirmée', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("filter(([, r]) => r.statut === 'À corriger')", "filter(([, r]) => r.statut !== 'Sous contrôle')") : null],
  ['gain potentiel remis dans le texte des anomalies', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("confirmée${pl(nbConf)} par NexusRisques` : null;", "confirmée${pl(nbConf)} par NexusRisques, gain potentiel estimé ${gain} €` : null;") : null],
  ['Maîtrise jamais remontée en tête', f => f === 'nexus-lectures-brief.js' ? s => s.replace("const ordre = anomalies.length ?", "const ordre = false ?") : null],
  ['Commerce déclaré sans maîtrise sans preuve', f => f === 'nexus-secteurs-moteur.js' ? s => s.replace("maitrise: lectureMait('non_mesuree'), donnees: { date: facteurs && facteurs.dateFinPaire", "maitrise: lectureMait('sans_objet'), donnees: { date: facteurs && facteurs.dateFinPaire") : null],
  ['note globale rétablie dans le Brief', f => f === 'NEXUS-Brief-v1.html' ? s => s.replace('const lectures = NexusLecturesBrief.construire(secteurs);', 'const lectures = NexusLecturesBrief.construire(secteurs); const scoreGlobal = 50;') : null],
  ['lecture de pointages rétablie', f => f === 'NEXUS-Brief-v1.html' ? s => s.replace('// Lot A (Brief v4, décision du gérant 1) : le secteur Équipe', "NexusBriefDonnees.chargerDomaineEquipe(nexusClient, SITE_ACTUEL);\n    // Lot A (Brief v4, décision du gérant 1) : le secteur Équipe") : null],
];

(async () => {
  await epreuves(lireDisque, '');
  for (const [nom, fab] of mutants) {
    const touches = ['nexus-secteurs-moteur.js', 'nexus-carburant-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-lectures-brief.js', 'NEXUS-Brief-v1.html'].filter(f => { const m = fab(f); return m && m(lireDisque(f)) !== lireDisque(f); });
    assert.strictEqual(touches.length, 1, 'mutant « ' + nom + ' » sans effet sur la source');
    const lireMute = f => { const m = fab(f); return m ? m(lireDisque(f)) : lireDisque(f); };
    const sauve = [echecs, ok]; const log = console.log; console.log = () => {};
    let rouge = false;
    try { await epreuves(lireMute, ''); rouge = echecs > sauve[0]; } catch (e) { rouge = true; }
    console.log = log; echecs = sauve[0]; ok = sauve[1]; process.exitCode = echecs ? 1 : 0;
    await t('mutant rougit : ' + nom, () => assert.ok(rouge, 'aucune épreuve n\'a rougi'));
  }
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est vert (' + ok + ' épreuves)');
})();
