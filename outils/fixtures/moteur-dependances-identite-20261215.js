'use strict';
// Épreuve d'identité du moteur de Cockpit (fiche docs/conception/cockpit/refonte-ux/fiche-moteur-dependances-actions.md, §3 ;
// décision Guardian 7735297779, incrément 0). Script UNIQUE de génération de la référence
// `test_moteur_dependances_identite_20261215.avant.json`, et instrument partagé avec l'épreuve
// `test_moteur_dependances_identite_20261215.js` (les deux appellent `executer`, sur les mêmes jeux).
//
// Ce qu'il fait : charge dans un contexte `vm` les fonctions PURES qui fabriquent les plans de Cockpit
// (nexus-periodes.js, nexus-etats-conseiller.js, nexus-conseiller.js, nexus-conseiller-classement.js,
// nexus-dates-courtes-donnees.js), les nourrit de jeux FICTIFS (noms ARTICLE-x, EMPLOYE-x, montants ronds,
// aucun nom ni montant réel), à un jour FIXE passé en argument (2026-12-14), et rend un instantané :
// chaque plan (champ `sources` retiré), son palier et son groupe (classerPlan), l'ordre (ordonnerPlans)
// et la ligne « À venir » (ordonnerAVenir). Aucune lecture, aucune écriture, aucune base, aucun réseau :
// la seule « lecture » (chargerAlertesDatesCourtes) reçoit un client simulé en mémoire.
//
// RÈGLE DE MISE À JOUR DE LA RÉFÉRENCE : la référence ne se régénère QUE dans le commit qui change
// délibérément une règle, un seuil, un libellé ou un ordre du moteur (et ce commit le dit). Jamais dans le
// lot « moteur de dépendances » : ce lot ajoute `sources` et ne doit rien changer d'autre ; si l'épreuve
// rougit pendant ce lot, c'est le code qu'on corrige, pas la référence.
//
// Usage : `node outils/fixtures/moteur-dependances-identite-20261215.js` réécrit la référence à la racine
// du dépôt à partir du code présent dans l'arbre. `--sortie <fichier>` écrit ailleurs (mutant, contrôle).
const fs = require('fs'), path = require('path'), vm = require('vm');

const JOUR = '2026-12-14';
const REFERENCE = 'test_moteur_dependances_identite_20261215.avant.json';
const FICHIERS = ['nexus-periodes.js', 'nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-classement.js', 'nexus-dates-courtes-donnees.js'];

// Incrément 1 (request-44, A2) : horloge injectable. `dateHorloge(h)` rend un `Date` dont l'instant « maintenant » (constructeur sans
// argument, `Date.now()`) est `h.ms`, que l'épreuve fait avancer à volonté ; tout le reste (Date.parse, Date.UTC, dates explicites) est
// celui de `Date`. Sans l'option `horloge`, le contexte reçoit le `Date` de Node : la référence se génère exactement comme avant.
function dateHorloge(horloge) {
  class DateHorloge extends Date {
    constructor(...a) { if (a.length) super(...a); else super(horloge.ms); }
    static now() { return horloge.ms; }
  }
  return DateHorloge;
}

function charger(dossier, horloge) {
  const muet = { log() {}, warn() {}, error() {}, info() {} };
  const g = vm.createContext({ console: muet, Date: horloge ? dateHorloge(horloge) : Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Intl, Error, Promise });
  g.window = g; g.globalThis = g;
  FICHIERS.forEach((f) => vm.runInContext(fs.readFileSync(path.join(dossier, f), 'utf8'), g, { filename: f }));
  g.nexusAujourdhuiStation = async () => JOUR;   // jour de la station figé (lu seulement par chargerAlertesDatesCourtes)
  return g;
}

// ---- Jeux fictifs -------------------------------------------------------------------------------------
// Produits : paire FRAÎCHE (T1 16/11–29/11, T2 30/11–13/12, 14 jours chacune) : R4, R3, R2 >= 100 €, R2 < 100 €,
// R2 à mot-clé saisonnier, catégories qui changent le type d'action, un article sous le plancher de volume.
// Paire ANCIENNE (T2 finie le 11/10 : plus de 21 jours) : jugée périmée, seule la règle R4 peut parler.
function produits(paireT1, paireT2, articles) {
  const out = [];
  articles.forEach(([categorie, article, ca1, ca2]) => {
    out.push({ categorie, article, ca: ca1, quantite: Math.max(1, Math.round(ca1 / 4)), periode_debut: paireT1[0], periode_fin: paireT1[1] });
    out.push({ categorie, article, ca: ca2, quantite: Math.max(1, Math.round(ca2 / 4)), periode_debut: paireT2[0], periode_fin: paireT2[1] });
  });
  return out;
}
const ARTICLES = [
  ['Boissons', 'ARTICLE-A', 300, 400],        // +33 % : R3
  ['Boissons', 'ARTICLE-B', 400, 200],        // -50 % : R2, perte 200 (>= 100)
  ['Boissons', 'ARTICLE-C', 120, 70],         // -42 % : R2, perte 50 (< 100)
  ['Boissons', 'ARTICLE-D NOEL', 300, 150],   // -50 % et mot-clé saisonnier
  ['Boissons', 'ARTICLE-E', 200, 210],        // stable
  ['Boissons', 'ARTICLE-H', 20, 5],           // sous le plancher de volume
  ['Gaz', 'ARTICLE-F', 100, 150],             // +50 % : R3, action « stock »
  ['Snack', 'ARTICLE-G', 200, 120],           // -40 % : R2, action « production »
  ['Tabac', 'ARTICLE-K', 500, 600],           // +20 % : R3 au bord, action « comptoir »
  ['Presse', 'ARTICLE-L', 60, 30],            // -50 % : R2, action « présentoir »
];
const PAIRE_FRAICHE = [['2026-11-16', '2026-11-29'], ['2026-11-30', '2026-12-13']];
const PAIRE_ANCIENNE = [['2026-09-14', '2026-09-27'], ['2026-09-28', '2026-10-11']];

// Écarts de caisse (forme de v_caisse_ecart_a_traiter) : critique et anomalie, personne nommée ou non, piste et boutique.
const CAISSE = [
  { audit_id: 'AUDIT-1', date: '2026-12-12', quart: 'matin', statut: 'critique', cote_dominant: 'piste', montant_dominant: 80, ecart_total: 90, employee_nom: 'EMPLOYE-1' },
  { audit_id: 'AUDIT-2', date: '2026-12-10', quart: 'soir', statut: 'anomalie', cote_dominant: 'boutique', montant_dominant: 25.5, ecart_total: 25.5, employee_nom: null },
  { audit_id: 'AUDIT-3', date: '2026-12-13', quart: 'après-midi', statut: 'anomalie', cote_dominant: null, montant_dominant: null, ecart_total: 12, employee_nom: 'EMPLOYE-2' },
];

// Ruptures observées (comptage réel à zéro) : récentes (0 à 7 jours) et anciennes, partagées par NexusClassement.ruptureRecente comme le chargeur.
const RUPTURES = [
  { article: 'ARTICLE-M', categorie: 'Boissons', stock_date: '2026-12-13' },
  { article: 'ARTICLE-N', categorie: 'Gaz', stock_date: '2026-12-09' },
  { article: 'ARTICLE-P', categorie: 'Snack', stock_date: '2026-11-20' },
  { article: 'ARTICLE-Q', categorie: null, stock_date: '2026-11-02' },
];

// Rappels : en retard, du jour, dans la semaine, lointain (« À venir »), sans échéance, et une série de même texte.
const RAPPELS = [
  { id: 'R1', texte: 'RAPPEL-TEXTE-1', date_echeance: '2026-12-10' },
  { id: 'R2', texte: 'RAPPEL-TEXTE-2', date_echeance: '2026-12-14' },
  { id: 'R3', texte: 'RAPPEL-TEXTE-3', date_echeance: '2026-12-18' },
  { id: 'R4', texte: 'RAPPEL-TEXTE-4', date_echeance: '2027-01-20' },
  { id: 'R5', texte: 'RAPPEL-TEXTE-5', date_echeance: null },
  { id: 'R6', texte: 'RAPPEL-SERIE', date_echeance: '2026-12-16' },
  { id: 'R7', texte: 'RAPPEL-SERIE', date_echeance: '2026-12-30' },
  { id: 'R8', texte: 'RAPPEL-SERIE', date_echeance: '2026-12-12' },
];

// Dates courtes (forme du RPC dates_courtes_prevention_pertes) : périmés de relevé récent et ancien, proches, au bord (0 et 14), hors fenêtre.
const DC_LISTE = [
  { cle_article: 'DC-1', libelle: 'ARTICLE-DC-1', jours_restants: -2, age_jours: 3, date_limite: '2026-12-12' },
  { cle_article: 'DC-2', libelle: 'ARTICLE-DC-2', jours_restants: -5, age_jours: 12, date_limite: '2026-12-09' },
  { cle_article: 'DC-3', libelle: 'ARTICLE-DC-3', jours_restants: 0, age_jours: 2, date_limite: '2026-12-14' },
  { cle_article: 'DC-4', libelle: 'ARTICLE-DC-4', jours_restants: 14, age_jours: 2, date_limite: '2026-12-28' },
  { cle_article: 'DC-5', libelle: 'ARTICLE-DC-5', jours_restants: 15, age_jours: 2, date_limite: '2026-12-29' },
];
const DC_ANCIENS = [
  { cle_article: 'DC-6', libelle: 'ARTICLE-DC-6', jours_restants: -1, age_jours: 9, date_limite: '2026-12-13' },
  { cle_article: 'DC-7', libelle: 'ARTICLE-DC-7', jours_restants: 6, age_jours: null, date_limite: '2026-12-20' },
];

// Client simulé (en mémoire) pour le seul chemin « tournées non lues » de chargerAlertesDatesCourtes.
function clientSimule(rpcData, tournees) {
  const req = {};
  ['select', 'eq', 'neq', 'not', 'order'].forEach((m) => { req[m] = () => req; });
  req.limit = async () => tournees;
  return { rpc: async () => ({ data: rpcData, error: null }), from: () => req };
}

// ---- Instantané --------------------------------------------------------------------------------------
const sansSources = (c) => { if (!c || typeof c !== 'object') return c; const { sources, ...reste } = c; return reste; };   // eslint-disable-line no-unused-vars
const copie = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));

async function executer(dossier, options) {
  const g = charger(dossier || path.join(__dirname, '..', '..'), options && options.horloge);
  const C = g.NexusConseiller, K = g.NexusClassement, D = g.NexusDatesCourtesDonnees;
  const garderSources = !!(options && options.garderSources);
  const net = (c) => (garderSources ? c : sansSources(c));

  const candidatsFrais = C.calculerCandidatsProduits(produits(PAIRE_FRAICHE[0], PAIRE_FRAICHE[1], ARTICLES), { dateDuJour: JOUR });
  const candidatsAnciens = C.calculerCandidatsProduits(produits(PAIRE_ANCIENNE[0], PAIRE_ANCIENNE[1], ARTICLES), { dateDuJour: JOUR });
  const produitsNormalises = candidatsFrais.map(C.normaliserProduit);
  const caisse = CAISSE.map(C.normaliserCaissePersonne);
  const recentes = RUPTURES.filter((l) => K.ruptureRecente(l.stock_date, JOUR)), anciennes = RUPTURES.filter((l) => !K.ruptureRecente(l.stock_date, JOUR));
  const stock = [C.normaliserRuptureReelle(recentes, true), C.normaliserRuptureReelle(anciennes, false)].filter(Boolean);
  const rappels = C.repartirRappels(RAPPELS.map((r) => C.normaliserRappel(r, JOUR)), JOUR);
  const dc = {
    releve_recent_sans_tournee: D.calculerAlertes({ dernier_releve: '2026-12-12', liste: DC_LISTE }, null, JOUR),
    releve_recent_tournee_ancienne: D.calculerAlertes({ dernier_releve: '2026-12-12', liste: DC_LISTE }, '2026-11-29', JOUR),
    releve_recent_tournee_recente: D.calculerAlertes({ dernier_releve: '2026-12-12', liste: DC_LISTE }, '2026-12-01', JOUR),
    releve_ancien_sans_date: D.calculerAlertes({ dernier_releve: null, liste: DC_ANCIENS }, '2026-11-30', JOUR),
    liste_vide: D.calculerAlertes({ dernier_releve: null, liste: [] }, '2026-12-10', JOUR),
  };
  const dcNonLues = await D.chargerAlertesDatesCourtes(clientSimule({ dernier_releve: '2026-12-12', liste: DC_LISTE }, { data: null, error: { message: 'lecture simulée refusée' } }), 'SITE-FICTIF');
  const dcLues = await D.chargerAlertesDatesCourtes(clientSimule({ dernier_releve: '2026-12-12', liste: DC_LISTE }, { data: [{ etat: 'TERMINEE', terminee_le: '2026-11-20T10:00:00Z' }], error: null }), 'SITE-FICTIF');

  // Assemblage de Cockpit (NEXUS-Cockpit-v2.html, ordonnerPlans sur la concaténation des moteurs).
  const datesCourtesCockpit = dcLues;
  const plans = [].concat(produitsNormalises, caisse, stock, rappels.plans, datesCourtesCockpit);
  const ordonnes = K.ordonnerPlans(plans, JOUR);
  const fiche = (p) => Object.assign({ classement: copie(K.classerPlan(p, JOUR)) }, copie(net(p)));

  return {
    jour: JOUR,
    produits_paire_fraiche: copie(candidatsFrais.map(net)),
    produits_paire_ancienne: copie(candidatsAnciens.map(net)),
    dates_courtes_calcul: Object.fromEntries(Object.entries(dc).map(([k, v]) => [k, copie(v.map(net))])),
    dates_courtes_tournees_non_lues: { incomplet: !!dcNonLues.incomplet, alertes: copie(dcNonLues.map(net)) },
    dates_courtes_tournees_lues: { incomplet: !!dcLues.incomplet, alertes: copie(dcLues.map(net)) },
    cockpit_ordre: ordonnes.map((p) => p.candidate_id),
    cockpit_plans: ordonnes.map(fiche),
    cockpit_a_venir: copie(K.ordonnerAVenir(rappels.aVenir).map(net)),
  };
}

// Sérialisation stable : clés triées à toute profondeur, indentation de deux espaces, fin de ligne finale.
function trier(x) {
  if (Array.isArray(x)) return x.map(trier);
  if (x && typeof x === 'object') return Object.keys(x).sort().reduce((o, k) => { o[k] = trier(x[k]); return o; }, {});
  return x;
}
const serialiser = (x) => JSON.stringify(trier(x), null, 2) + '\n';

module.exports = { executer, serialiser, trier, dateHorloge, JOUR, REFERENCE, FICHIERS };

if (require.main === module) {
  const racine = path.join(__dirname, '..', '..');
  const i = process.argv.indexOf('--sortie');
  const sortie = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(racine, REFERENCE);
  executer(racine).then((s) => { fs.writeFileSync(sortie, serialiser(s)); console.log('Référence écrite : ' + sortie); })
    .catch((e) => { console.error(e); process.exitCode = 1; });
}
