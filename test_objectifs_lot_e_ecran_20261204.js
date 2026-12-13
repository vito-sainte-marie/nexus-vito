// Brief v4 lot E, étape 3 : écran « Objectifs de la station ». Garde d'accès, voix du réalisé, libellés, actions, mutants.
const NAVSRC = require('./test_nav_source_20261213.js'); // PULSE-03a : listes de navigation reconstituées depuis le registre
const assert = require('assert'); const fs = require('fs');
const lire = (f) => fs.readFileSync(f, 'utf8');
function charger(src, g) { g = g || {}; new Function('g', src.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '})(g);'))(g); return g; }
const SRC_M = lire('nexus-objectifs-moteur.js'), SRC_E = lire('nexus-objectifs-ecran.js');
function monter(srcE) { const g = charger(SRC_M); return charger(srcE || SRC_E, g).NexusObjectifsEcran; }
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

const jours = (debut, nb, v) => { const out = []; const d = new Date(debut + 'T00:00:00Z'); for (let i = 0; i < nb; i++) { out.push({ date: d.toISOString().slice(0, 10), valeur: v }); d.setUTCDate(d.getUTCDate() + 1); } return out; };
const catalogue = [
  { indicateur_id: 'CARB-VOL-TOT', classe: 'disponible' }, { indicateur_id: 'COM-CA', classe: 'disponible' },
  { indicateur_id: 'MAR-BRUTE', classe: 'disponible' }, { indicateur_id: 'FDJ-VOLUME', classe: 'disponible' },
];
const catalogueFiab = catalogue.map((c) => (c.indicateur_id === 'MAR-BRUTE' ? { indicateur_id: 'MAR-BRUTE', classe: 'a_fiabiliser' } : c));
// résultat officiel mensuel (euros) : douze mois de 2025 complets, janvier à mai 2026 dont mai partiel, et un mois sans résultat (mars 2026)
const margeMois = [];
for (let m = 1; m <= 12; m++) margeMois.push({ mois: '2025-' + (m < 10 ? '0' : '') + m, etat: 'mesure', marge: 1000, joursCouverts: 30, joursDuMois: 30 });
['2026-01', '2026-02', '2026-04'].forEach((k) => margeMois.push({ mois: k, etat: 'mesure', marge: 1000, joursCouverts: 30, joursDuMois: 30 }));
margeMois.push({ mois: '2026-03', etat: 'non_mesure', marge: 777, joursCouverts: null, joursDuMois: null });
margeMois.push({ mois: '2026-05', etat: 'partiel', marge: 500, joursCouverts: 15, joursDuMois: 31 });
const objOff = (id, cible, extra) => Object.assign({ id: 'o-' + id, indicateur_id: id, horizon: 'annee', periode_debut: '2026-01-01', periode_fin: '2027-01-01', statut: 'officiel', origine: 'gerant', cible }, extra || {});
const droitsTous = { lire: true, proposer: true, valider: true };

function epreuves(E) {
  // garde d'accès : rôle par rôle
  ['gerant', 'manager'].forEach((r) => ok(E.accesPage({ role: r }) === true, 'accès autorisé : ' + r));
  ['caissier', 'pompiste', 'vacataire', 'renfort', 'employe', '', null, undefined].forEach((r) => ok(E.accesPage(r == null ? null : { role: r }) === false, 'accès refusé : ' + r));
  // deux ans d'historique complet (12 mois civils de 2025 et jusqu'à mi-2026), litres 1000/jour
  const serie = jours('2025-01-01', 365 + 150, 1000); // jusqu'au 2026-05-30
  const entree = (o) => Object.assign({ catalogue, objectifs: [objOff('CARB-VOL-TOT', 400000)], droits: droitsTous, series: { litres: serie, boutique: jours('2025-01-01', 515, 100.5), fdj: [], marge: margeMois }, aujourdhui: '2026-05-31' }, o || {});
  let v = E.construireVue(entree());
  const carb = v.cartes.find((c) => c.id === 'CARB-VOL-TOT');
  ok(carb.realise === 150000 && carb.joursMesures === 150, 'réalisé = somme des jours mesurés de l\'année');
  ok(carb.reparti.etat === 'ok' && carb.reparti.annee === 400000, 'répartition saisonnière réconciliée sur la cible');
  ok(carb.trajectoire.etat === 'ok' && carb.phrase.etat === 'ok', 'trajectoire et phrase fournies par le moteur');
  ok(/trajectoire de la saison/.test(carb.phrase.trajectoire) && /à ce rythme|Trop tôt/.test(carb.phrase.projection), 'phrases de situation');
  // cas de libellé, un par cas
  const phrase = (o, id) => E.construireVue(entree(o)).cartes.find((c) => c.id === (id || 'CARB-VOL-TOT')).phrase;
  ok(phrase({ objectifs: [] }).trajectoire === 'Aucun objectif officiel posé pour cette période.', 'libellé : sans objectif');
  ok(/Réalisé non mesuré/.test(phrase({ series: { litres: [], boutique: [], fdj: [] } }).trajectoire), 'libellé : réalisé non mesuré');
  ok(phrase({ series: { litres: jours('2026-01-01', 150, 1000), boutique: [], fdj: [] } }).trajectoire === 'Pas assez de recul pour comparer à la saison.', 'libellé : pas assez de recul');
  ok(phrase({ aujourdhui: '2026-01-05', series: { litres: jours('2025-01-01', 369, 1000), boutique: [], fdj: [] } }).projection === 'Trop tôt pour dire si l\'objectif sera atteint.', 'libellé : trop tôt pour dire');
  ok(/atteint à ce rythme|pas atteint à ce rythme/.test(phrase({ aujourdhui: '2026-08-01', series: { litres: jours('2025-01-01', 577, 1000), boutique: [], fdj: [] } }).projection), 'libellé : lecture à ce rythme après la moitié');
  ok(phrase({ objectifs: [objOff('CARB-VOL-TOT', 100)] , aujourdhui: '2026-08-01', series: { litres: jours('2025-01-01', 577, 1000), boutique: [], fdj: [] } }).trajectoire === 'En avance sur la trajectoire de la saison.', 'libellé : en avance');
  ok(phrase({ objectifs: [objOff('CARB-VOL-TOT', 10000000)] , aujourdhui: '2026-08-01', series: { litres: jours('2025-01-01', 577, 1000), boutique: [], fdj: [] } }).trajectoire === 'En retard sur la trajectoire de la saison.', 'libellé : en retard');
  // un jour sans mesure ne devient pas un zéro
  const troue = serie.filter((j) => j.date.slice(5) !== '03-15' || j.date.slice(0, 4) !== '2026');
  ok(E.construireVue(entree({ series: { litres: troue, boutique: [], fdj: [] } })).cartes[0].joursMesures === 149, 'jour manquant : 149 jours mesurés, pas 150');
  // unités et mentions
  const html = E.rendre(E.construireVue(entree({ objectifs: [objOff('CARB-VOL-TOT', 400000), objOff('COM-CA', 50000), objOff('MAR-BRUTE', 9000)] })));
  ok(/CA boutique TTC/.test(html) && /€ TTC/.test(html), 'CA boutique écrit TTC');
  ok(/data-indicateur="MAR-BRUTE"/.test(html) && !/Réalisé à venir/.test(html) && !/non branché/.test(html) && !/À fiabiliser/.test(html.slice(html.indexOf('data-indicateur="MAR-BRUTE"'), html.indexOf('data-indicateur="FDJ-VOLUME"'))), 'marge brute disponible : ni badge, ni « réalisé à venir »');
  const mb = E.construireVue(entree({ objectifs: [objOff('MAR-BRUTE', 9000)] })).cartes.find((c) => c.id === 'MAR-BRUTE');
  ok(mb.realise === 3500 && mb.joursMesures === 15 + 90, 'marge brute : réalisé = somme des mois mesurés ou partiels de l\'année (mars absent, jamais zéro), jours couverts sommés');
  ok(mb.reparti.etat === 'ok' && mb.reparti.annee === 9000, 'marge brute : saison lue sur les douze mois complets du résultat officiel');
  ok(E.construireVue(entree({ objectifs: [objOff('MAR-BRUTE', 9000)], series: { litres: serie, boutique: [], fdj: [], marge: [] } })).cartes.find((c) => c.id === 'MAR-BRUTE').realise === null, 'marge brute sans résultat officiel : non mesuré, jamais zéro');
  const hf = E.rendre(E.construireVue(entree({ catalogue: catalogueFiab, objectifs: [objOff('MAR-BRUTE', 9000)] })));
  ok(/À fiabiliser|fiabiliser/.test(hf.slice(hf.indexOf('data-indicateur="MAR-BRUTE"'))) && /arbitrage consigné/.test(hf), 'grandeur restée à fiabiliser : badge et mention conservés');
  ok(/jours mesurés sur \d+/.test(html) && /Réalisé partiel, pas un cumul de l'année complète/.test(html), 'réalisé partiel dit en clair : N jours mesurés sur M');
  ok(/data-indicateur="FDJ-VOLUME"/.test(html) && /Non mesuré/.test(html), 'FDJ sans série : non mesuré, pas zéro');
  ok(/comptés au calendrier/.test(html), 'méthode de la prévision : jours du calendrier, dite');
  ok(!/<title>[^<]*—/.test(lire('NEXUS-Objectifs-Station-v1.html')), 'aucun tiret long dans le titre');
  ok(/Produits<\/a>/.test(html) && /potentiel/.test(html), 'renvoi vers Produits pour le taux ; trois notions nommées');
  ok(!/[\u{1F300}-\u{1FAFF}✅❌⚠]/u.test(html), 'aucun emoji d\'état');
  ok(!/total des grandeurs|Total général/i.test(html), 'aucune addition de grandeurs différentes');
  // propositions, droits
  const prop = { id: 'p1', indicateur_id: 'CARB-VOL-TOT', horizon: 'annee', periode_debut: '2027-01-01', statut: 'propose', origine: 'proposition_nexus', cible: 500000 };
  const hv = E.rendre(E.construireVue(entree({ objectifs: [objOff('CARB-VOL-TOT', 400000), prop] })));
  ok(/Proposition de NEXUS, pas encore validée/.test(hv), 'proposition de NEXUS marquée');
  ok(/data-action="valider"/.test(hv) && /data-form="proposer"/.test(hv) && /Droits sur les objectifs/.test(hv), 'gérant principal : valider, proposer, droits');
  const hp = E.rendre(E.construireVue(entree({ objectifs: [objOff('CARB-VOL-TOT', 400000), prop], droits: { lire: true, proposer: true, valider: false } })));
  ok(!/data-action="valider"/.test(hp) && /data-form="proposer"/.test(hp) && !/Droits sur les objectifs/.test(hp), 'gérant de station : proposer seulement');
  const hl = E.rendre(E.construireVue(entree({ objectifs: [objOff('CARB-VOL-TOT', 400000), prop], droits: { lire: true, proposer: false, valider: false } })));
  ok(!/data-action=/.test(hl) && !/data-form=/.test(hl), 'manager : lecture seule, aucun bouton');
  const hs = E.rendre(E.construireVue(entree({ droits: { lire: false, proposer: false, valider: false } })));
  ok(/data-etat="sans-droit"/.test(hs) && !/data-indicateur/.test(hs), 'sans droit de lecture : aucun chiffre');
  ok(!/<img|<script/.test(E.rendre(E.construireVue(entree({ employes: [{ id: 'e1', nom: '<img src=x onerror=alert(1)>', role: 'manager' }] })))), 'nom de compte échappé');
  ok(/&lt;img/.test(E.rendre(E.construireVue(entree({ employes: [{ id: 'e1', nom: '<img src=x>', role: 'manager' }] })))), 'nom de compte affiché en texte');
  return n;
}
const E = monter();
const nb = epreuves(E);

// actions : un appel de fonction SQL existant chacune
(async () => {
  const appels = []; const faux = { rpc: async (nom, args) => { appels.push([nom, args]); return { error: null }; } };
  await E.agir(faux, 's', 'proposer', { indicateur: 'COM-CA', horizon: 'annee', debut: '2027-01-01', cible: '5', motif: 'm' });
  await E.agir(faux, 's', 'valider', { id: 'x' }); await E.agir(faux, 's', 'retirer', { id: 'x' });
  await E.agir(faux, 's', 'accorder', { employe: 'e', droit: 'lire' }); await E.agir(faux, 's', 'revoquer', { employe: 'e', droit: 'lire' });
  assert.deepStrictEqual(appels.map((a) => a[0]), ['proposer_objectif', 'valider_objectif', 'retirer_objectif', 'accorder_droit_objectif', 'revoquer_droit_objectif']); n++;
  assert.strictEqual(appels[0][1].p_origine, 'gerant'); n++;
  const refus = await E.agir({ rpc: async () => ({ error: { message: 'objectif_non_habilite' } }) }, 's', 'valider', { id: 'x' });
  assert.ok(refus.ok === false && /non_habilite/.test(refus.message)); n++;
  assert.strictEqual((await E.agir(faux, 's', 'inconnue', {})).ok, false); n++;

  // la page : garde avant toute donnée, aucune couleur en dur, jetons, menu
  const page = lire('NEXUS-Objectifs-Station-v1.html');
  const bloc = page.slice(page.indexOf('nexusRequireAuth().then')); assert.ok(bloc.indexOf('nexusRequireGestion(employee)') > 0 && bloc.indexOf('nexusRequireGestion(employee)') < bloc.indexOf('await charger();') && /return; ?}/.test(bloc.slice(bloc.indexOf('nexusRequireGestion'), bloc.indexOf('await charger();'))), 'la garde précède le chargement et sort sans données'); n++;
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(page.split('</style>')[1] || ''), 'aucune couleur en dur hors des jetons'); n++;
  assert.ok(/id="nexus-header"/.test(page) && /nexus-header-nav\.js/.test(page) && /class="menu-btn"/.test(page) && /nexus-entete\.css/.test(page) && !/logo-frame|logo_url/.test(page), 'en-tête commun : identité, retour (nexus-header-nav), menu, sans logo (lot T1, 05/12)'); n++;
  assert.ok(!/logo-frame|logo_url/.test(page) && /NexusEntete\.compact/.test(page), 'plus de cadre de logo : en-tête premium partagé (lot T1)'); n++;
  assert.ok(/data-theme="jour"/.test(page) && /nexus-theme\.js/.test(page), 'Jour et Nuit'); n++;
  assert.ok(/'NEXUS-Objectifs-Station-v1\.html'/.test(lire('nexus-auth.js')) && /NEXUS-Objectifs-Station-v1\.html/.test(NAVSRC.lireNav('nexus-desktop.js')), 'classée dans l\'accès et dans le menu Piloter'); n++;
  assert.ok(!/animation|@keyframes/.test(page.replace(/animation:none/g, '')), 'aucune animation écrite à la main'); n++;

  // mutants
  const mutants = [
    ['garde ouverte aux caissiers', "(employe.role === 'manager' || employe.role === 'gerant')", "(employe.role !== 'zzz')"],
    ['jour manquant compté zéro', 'if (joursMesures) realise = annuels.reduce((s, j) => s + j.valeur, 0);', 'realise = annuels.reduce((s, j) => s + j.valeur, 0);'],
    ['CA boutique sans TTC', "titre: 'CA boutique TTC'", "titre: 'CA boutique'"],
    ['marge brute lue sur la boutique', "serie: 'marge', mensuel: true, decimales: 2", "serie: 'boutique', decimales: 2"],
    ['mois non mesuré compté zéro', "(m.etat === 'mesure' || m.etat === 'partiel') && Number.isFinite(m.marge)", "Number.isFinite(m.marge)"],
    ['réalisé partiel non dit', "(c.joursMesures < c.joursEcoules ? '. Réalisé partiel", "(false ? '. Réalisé partiel"],
    ['valider sans le droit', "const actions = !vue.droits.valider ? ''", "const actions = false ? ''"],
    ['proposer sans le droit', 'if (!vue.droits.proposer) return \'\';', ''],
    ['lecture sans droit', "if (!vue.droits.lire) return '<div class=\"ob-vide\" data-etat=\"sans-droit\"><p>Vous n\\'avez pas le droit de lire les objectifs de cette station.</p></div>';\n    const erreurs", "if (false) return '<div class=\"ob-vide\" data-etat=\"sans-droit\"><p>Vous n\\'avez pas le droit de lire les objectifs de cette station.</p></div>';\n    const erreurs"],
    ['origine forcée', "p_origine: 'gerant'", "p_origine: 'proposition_nexus'"],
    ['texte non échappé', "String(s == null ? '' : s).replace(/[&<>\"']/g,", "String(s == null ? '' : s).replace(/[]/g,"],
  ];
  for (const [nom, a, b] of mutants) {
    assert.ok(SRC_E.includes(a), 'ancre du mutant « ' + nom + ' » introuvable');
    let rouge = false; try { const e2 = monter(SRC_E.replace(a, b)); epreuves(e2); const ap = []; const f2 = { rpc: async (nm, ar) => { ap.push(ar); return { error: null }; } }; await e2.agir(f2, 's', 'proposer', { indicateur: 'COM-CA', horizon: 'annee', debut: '2027-01-01', cible: '5' }); if (ap[0].p_origine !== 'gerant') throw new Error('origine'); } catch (x) { rouge = true; }
    assert.ok(rouge, 'mutant « ' + nom + ' » non détecté');
  }
  console.log('OK — écran des objectifs : ' + n + ' vérifications, ' + mutants.length + ' mutants détectés\n' + n + '/' + n);
})().catch((e) => { console.error(e); process.exit(1); });
