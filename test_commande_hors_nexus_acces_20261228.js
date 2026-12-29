// Accès « Enregistrer une commande passée hors NEXUS » toujours visible (28/12/2026).
// Le vrai code est extrait de NEXUS-Carburants-Pilotage-v1.html (jamais recopié) et exécuté avec un faux DOM
// minimal, un faux client Supabase en mémoire et les vrais moteur et couche données. Aucune base, données fictives.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const AVD = require('./aide_page_differee_pour_tests.js').avantDefer;

let n = 0, echecs = 0;
async function t(nom, f) { try { await f(); n++; } catch (e) { echecs++; console.error('ÉCHEC : ' + nom + '\n  ' + e.message); } }

const SRC_PAGE = fs.readFileSync(path.join(__dirname, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8');

function extraire(script, nom) {
  let d = script.indexOf('async function ' + nom + '(');
  if (d === -1) d = script.indexOf('function ' + nom + '(');
  assert.ok(d !== -1, 'fonction ' + nom + ' introuvable');
  let j = script.indexOf('{', script.indexOf(')', d)) + 1, p = 1;
  while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; }
  return script.slice(d, j);
}

const FONCTIONS = ['carburantsActifsCommande', 'construireFormulaireHorsNexus', 'lireSaisieHorsNexus', 'ouvrirFicheHorsNexus',
  'enregistrerFicheHorsNexus', 'signalerErreurDateFiche', 'lireDateLivraisonHorsNexus', 'lireVolumesFiche', 'recalculerTotalFiche', 'afficherStatutFiche'];

// Faux client Supabase en mémoire : insert puis select des commandes en cours, comme la couche données les lit.
function fauxClient() {
  const lignes = [];
  return {
    lignes,
    from(table) {
      assert.strictEqual(table, 'carburant_commandes', 'seule la table des commandes est touchée');
      const q = { _filtres: [], _insert: null };
      q.insert = (row) => { q._insert = row; return q; };
      q.select = () => q;
      q.single = async () => { const r = { id: 'c' + (lignes.length + 1), ...q._insert }; lignes.push(r); return { data: r, error: null }; };
      q.eq = () => q; q.in = (col, vals) => { q._statuts = vals; return q; };
      q.order = async () => ({ data: lignes.filter(l => q._statuts.includes(l.statut)), error: null });
      return q;
    },
  };
}

// Environnement d'exécution de la page : faux DOM + vraies fonctions extraites.
function creerEnv({ cuves, saisie, aujourdhui, appels, client }) {
  const modalHTML = { v: '' };
  const els = {};
  const doc = {
    getElementById(id) {
      if (id === 'controleOverlay') return els.overlay || (els.overlay = { style: {} });
      if (id === 'controleModal') {
        return els.modal || (els.modal = {
          set innerHTML(v) { modalHTML.v = v; }, get innerHTML() { return modalHTML.v; },
          querySelectorAll(sel) {
            if (sel !== '.commande-fiche-input') return [];
            return [...modalHTML.v.matchAll(/data-carburant="(\w+)"/g)].map(m => ({
              dataset: { carburant: m[1] }, get value() { return saisie.volumes[m[1]] == null ? '' : String(saisie.volumes[m[1]]); }, addEventListener() {},
            }));
          },
        });
      }
      if (!new RegExp('id="' + id + '"').test(modalHTML.v)) return null;
      if (id === 'horsNexusLivraison') return { get value() { return saisie.date || ''; } };
      if (id === 'ficheHorsNexusLivraison') return { get value() { return saisie.dateFiche || ''; } };
      if (id === 'ficheCommandeStatut') return els.statut || (els.statut = { textContent: '', className: '' });
      if (id === 'ficheCommandeTotal') return els.total || (els.total = { textContent: '' });
      return { addEventListener(ev, fn) { (els['h_' + id] = els['h_' + id] || []).push(fn); } };
    },
  };
  els.doc = doc;
  const donnees = require('./nexus-carburant-commande-donnees.js');
  const D = global.NexusCarburantCommandeDonnees;
  const enveloppe = {
    ...D,
    enregistrerCommandeHorsNexus: (...a) => { appels.push(['enregistrerCommandeHorsNexus', a[2]]); return D.enregistrerCommandeHorsNexus(...a); },
    creerPropositionCommande: (...a) => { appels.push(['creerPropositionCommande']); return D.creerPropositionCommande(...a); },
    validerCommande: (...a) => { appels.push(['validerCommande']); return D.validerCommande(...a); },
    reporterCommande: (...a) => { appels.push(['reporterCommande']); return D.reporterCommande(...a); },
  };
  const sandbox = {
    document: doc, console, CUVES_CONFIG: cuves, NexusCarburantMoteur: global.NexusCarburantMoteur, NOM_CARBURANT: { go: 'Gasoil (GO)', sp95: 'Sans plomb (SP95)', gnr: 'GNR' },
    fmtL: v => (v == null ? '—' : Math.round(v) + ' L'), todayISO: () => aujourdhui, fermerControleModal() { appels.push(['fermer']); }, setTimeout() {},
    chargerEtRendreCommandeCarburant() { appels.push(['rafraichir']); }, global_NexusCommandeCarburantDonnees_disponible: () => true,
    NexusCarburantCommandeDonnees: enveloppe, nexusClient: client, SITE_ID: 'station-a', MANAGER_COURANT: { id: 'employe-a' }, COMMANDE_CTX: null,
  };
  vm.createContext(sandbox);
  const script = AVD(SRC_PAGE).match(/<script>([\s\S]*)<\/script>/)[1];
  FONCTIONS.forEach(nom => vm.runInContext(extraire(script, nom), sandbox));
  vm.runInContext('this.__lire = lireSaisieHorsNexus; this.__ouvrir = ouvrirFicheHorsNexus; this.__enreg = enregistrerFicheHorsNexus; this.__actifs = carburantsActifsCommande; this.__form = construireFormulaireHorsNexus;', sandbox);
  return { sandbox, els, modalHTML };
}

global.window = global;
require('./nexus-carburant-moteur.js');
require('./nexus-carburant-donnees.js');
require('./nexus-carburant-commande-moteur.js');
require('./nexus-carburant-commande-donnees.js');
const M = global.NexusCarburantCommandeMoteur;

const CUVES = { go: { actif: true }, sp95: { actif: true }, gnr: { actif: false } };

(async () => {
  // ---------- 1. L'accès est dans la page, sans condition ----------
  await t('le bouton est dans le bloc statique des actions, hors de la zone redessinée par la carte', () => {
    const page = AVD(SRC_PAGE);
    const bloc = page.match(/<div class="commande-actions">[\s\S]*?<\/div>\s*<div class="pointzero-panel" id="simulateurCommandePanel"/);
    assert.ok(bloc, 'bloc commande-actions introuvable');
    assert.ok(/<button type="button" class="lien-discret" id="btnCommandeHorsNexus">Enregistrer une commande passée hors NEXUS<\/button>/.test(bloc[0]), 'libellé exact dans le bloc statique');
    const zone = page.indexOf('<div id="commandeCarburantZone"></div>');
    assert.ok(zone !== -1 && zone < page.indexOf('id="btnCommandeHorsNexus"'), 'le bouton est après la zone, jamais généré par elle');
    // Le bloc statique n'est masqué par aucun état de la carte.
    const script = page.match(/<script>([\s\S]*)<\/script>/)[1];
    assert.ok(!/btnCommandeHorsNexus'?\)?\.style\.display\s*=\s*'none'/.test(script), 'jamais masqué');
    assert.ok(/getElementById\('btnCommandeHorsNexus'\)\.addEventListener\('click', ouvrirFicheHorsNexus\)/.test(script), 'branché sans condition sur la proposition');
  });
  await t('l ouverture ne dépend pas de commandeRecommandee', () => {
    const appels = [];
    const env = creerEnv({ cuves: CUVES, saisie: { volumes: {} }, aujourdhui: '2026-12-30', appels, client: fauxClient() });
    env.sandbox.COMMANDE_CTX = null; // aucune évaluation du tout
    env.sandbox.__ouvrir();
    assert.ok(/Commande passée hors NEXUS/.test(env.modalHTML.v), 'la fiche s ouvre sans évaluation');
    env.sandbox.COMMANDE_CTX = { etatGlobal: 'non_calculable', commandeRecommandee: null };
    env.sandbox.__ouvrir();
    assert.ok(/horsNexusLivraison/.test(env.modalHTML.v), 'la fiche s ouvre sans proposition');
  });

  // ---------- 2. Formulaire : carburants actifs seulement, volumes vides ----------
  await t('carburants actifs de la station seulement, volumes vides, cibles de 44 px', () => {
    const appels = [];
    const env = creerEnv({ cuves: CUVES, saisie: { volumes: {} }, aujourdhui: '2026-12-30', appels, client: fauxClient() });
    env.sandbox.__ouvrir();
    const h = env.modalHTML.v;
    assert.ok(/data-carburant="go"/.test(h) && /data-carburant="sp95"/.test(h), 'GO et SP95 actifs');
    assert.ok(!/data-carburant="gnr"/.test(h), 'GNR inactif absent');
    assert.ok([...h.matchAll(/class="commande-fiche-input"[^>]*value=""/g)].length === 2, 'valeurs vides');
    assert.ok(!/value="0"/.test(h), 'aucun zéro par défaut');
    assert.ok(/min-height:44px/.test(h) && (h.match(/min-height:44px/g) || []).length >= 4, 'cibles de 44 px');
    const autre = creerEnv({ cuves: { go: { actif: true }, sp95: { actif: false }, gnr: { actif: true } }, saisie: { volumes: {} }, aujourdhui: '2026-12-30', appels, client: fauxClient() });
    autre.sandbox.__ouvrir();
    assert.ok(/data-carburant="gnr"/.test(autre.modalHTML.v) && !/data-carburant="sp95"/.test(autre.modalHTML.v), 'rien en dur : suit la configuration');
  });

  // ---------- 3. Enregistrement : bons paramètres, une seule écriture ----------
  await t('enregistrement : volumes par carburant actif, date de livraison, une seule écriture', async () => {
    const appels = [], client = fauxClient();
    const env = creerEnv({ cuves: CUVES, saisie: { volumes: { go: 12000, sp95: 8000 }, date: '2026-12-31' }, aujourdhui: '2026-12-30', appels, client });
    env.sandbox.__ouvrir();
    await env.sandbox.__enreg(null, { sansProposition: true });
    const ecritures = appels.filter(a => a[0] !== 'fermer' && a[0] !== 'rafraichir');
    assert.strictEqual(JSON.stringify(ecritures.map(a => a[0])), JSON.stringify(['enregistrerCommandeHorsNexus'], 'une seule écriture, la fonction existante'));
    const p = ecritures[0][1];
    assert.strictEqual(JSON.stringify(p.volumes), JSON.stringify({ go: 12000, sp95: 8000 }));
    assert.strictEqual(p.total, 20000);
    assert.strictEqual(p.livraisonPrevueLe, '2026-12-31');
    assert.strictEqual(p.createdBy, 'employe-a');
    assert.strictEqual(client.lignes.length, 1);
    const l = client.lignes[0];
    assert.strictEqual(l.statut, 'hors_nexus'); assert.strictEqual(l.source, 'hors_nexus');
    assert.strictEqual(l.livraison_prevue_le, '2026-12-31');
    assert.strictEqual(JSON.stringify(l.carburants), JSON.stringify({ go: { volumeL: 12000 }, sp95: { volumeL: 8000 } }));
    assert.strictEqual(l.volume_total_l, 20000);
    assert.ok(appels.some(a => a[0] === 'rafraichir'), 'la carte est réévaluée après l enregistrement');
  });
  await t('un carburant laissé vide ou à zéro n est jamais enregistré', async () => {
    const appels = [], client = fauxClient();
    const env = creerEnv({ cuves: CUVES, saisie: { volumes: { go: 9000, sp95: 0 }, date: '2026-12-31' }, aujourdhui: '2026-12-30', appels, client });
    env.sandbox.__ouvrir();
    await env.sandbox.__enreg(null, { sansProposition: true });
    assert.strictEqual(JSON.stringify(client.lignes[0].carburants), JSON.stringify({ go: { volumeL: 9000 } }));
  });
  await t('contrôles de saisie : total nul, volume négatif, date absente ou passée : aucune écriture', async () => {
    const cas = [
      [{ volumes: {}, date: '2026-12-31' }, 'Volume total invalide.'],
      [{ volumes: { go: -1000, sp95: 5000 }, date: '2026-12-31' }, 'Volume total invalide.'],
      [{ volumes: { go: 5000 }, date: '' }, 'Indiquez la date de livraison prévue.'],
      [{ volumes: { go: 5000 }, date: '2026-12-29' }, 'La date de livraison ne peut pas être passée.'],
    ];
    for (const [saisie, message] of cas) {
      const appels = [], client = fauxClient();
      const env = creerEnv({ cuves: CUVES, saisie, aujourdhui: '2026-12-30', appels, client });
      env.sandbox.__ouvrir();
      await env.sandbox.__enreg(null, { sansProposition: true });
      assert.strictEqual(client.lignes.length, 0, 'aucune écriture pour ' + JSON.stringify(saisie));
      assert.strictEqual(env.els.statut.textContent, message);
    }
  });

  // ---------- 4. La fiche existante (avec proposition) fonctionne comme avant ----------
  await t('fiche existante : enregistrerFicheHorsNexus sans option garde le comportement d origine', async () => {
    const appels = [], client = fauxClient();
    // La fiche existante porte désormais son champ de date (DIR-4b : une commande déjà passée sans date n'est pas comptée).
    const env = creerEnv({ cuves: CUVES, saisie: { volumes: { go: 10000, sp95: 0 }, dateFiche: '2026-12-31' }, aujourdhui: '2026-12-30', appels, client });
    env.modalHTML.v = '<input class="commande-fiche-input" data-carburant="go"><input class="commande-fiche-input" data-carburant="sp95"><input type="date" id="ficheHorsNexusLivraison"><div id="ficheCommandeStatut"></div>';
    await env.sandbox.__enreg({ commandeRecommandee: { total: 10000 } });
    const p = appels.find(a => a[0] === 'enregistrerCommandeHorsNexus')[1];
    assert.strictEqual(JSON.stringify(p.volumes), JSON.stringify({ go: 10000, sp95: 0 }, 'volumes lus comme avant (zéro conservé dans la fiche existante)'));
    assert.strictEqual(p.total, 10000);
    assert.strictEqual(p.livraisonPrevueLe, '2026-12-31', 'la date saisie dans la fiche est enregistrée');
  });

  // ---------- 5. Une nouvelle évaluation tient compte de la commande en cours ----------
  await t('après enregistrement, le moteur compte la commande en cours (stock prévu à la livraison, état)', async () => {
    const appels = [], client = fauxClient();
    const env = creerEnv({ cuves: CUVES, saisie: { volumes: { go: 14000, sp95: 10000 }, date: '2026-12-31' }, aujourdhui: '2026-12-30', appels, client });
    env.sandbox.__ouvrir();
    await env.sandbox.__enreg(null, { sansProposition: true });
    const enCours = await global.NexusCarburantCommandeDonnees.chargerCommandeEnCoursParCarburant(client, 'station-a');
    assert.strictEqual(enCours.go.volumeL, 14000); assert.strictEqual(enCours.go.livraisonPrevueLe, '2026-12-31');
    // Même entrées fictives que le correctif du pont : A 10 000 L à 2 000 L par jour, mercredi 30/12 à 10:00.
    const config = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 3000, maximum_camion_litres: 36000, stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1 };
    const hist = []; for (let i = 70; i >= 1; i--) hist.push({ date: M.ajouterJoursISO('2026-12-30', -i), ventes: { go: 2000 } });
    const eval_ = (vol) => M.evaluerCarburant({ carburant: 'go', maintenantISO: '2026-12-30', heureMaintenantHHMM: '10:00', config, joursFeriesISO: ['2026-12-25', '2027-01-01'], stockActuelL: 10000, limiteRemplissageL: 40000, consommationMoyenneJour: 2000, historiqueParJour: hist, commandeEnCoursVolumeL: vol, commandeEnCoursLivraisonPrevueLe: vol ? enCours.go.livraisonPrevueLe : null, stockFiable: true });
    const avant = eval_(0), apres = eval_(enCours.go.volumeL);
    assert.strictEqual(Math.round(apres.scenarioMaintenant.stockPrevuLivraisonL - avant.scenarioMaintenant.stockPrevuLivraisonL), 14000, 'le stock prévu à la livraison augmente du volume commandé');
    assert.notStrictEqual(avant.etat, apres.etat, 'l état change grâce à la commande en cours');
    assert.ok(avant.etat === 'moment_ideal' && (apres.etat === 'a_anticiper' || apres.etat === 'confortable'), 'moment idéal avant, plus après');
  });

  // ---------- Mutants (règle 12.10) ----------
  function mutant(nom, de, vers, controle) {
    const n1 = SRC_PAGE.split(de).length - 1;
    if (n1 !== 1) { echecs++; console.error('ÉCHEC : mutant « ' + nom + ' » : ancre trouvée ' + n1 + ' fois'); return; }
    const mute = SRC_PAGE.replace(de, () => vers);
    // Un mutant est tué si au moins un contrôle rapide de ce fichier rougit sur la source modifiée.
    let tue = false;
    try { tue = !controle(mute); } catch (e) { tue = true; }
    if (!tue) { echecs++; console.error('ÉCHEC : mutant « ' + nom + ' » non détecté'); } else n++;
  }
  const verifs = {
    bouton: (src) => /id="btnCommandeHorsNexus">Enregistrer une commande passée hors NEXUS</.test(src.replace(/\s+/g, ' ')) && /getElementById\('btnCommandeHorsNexus'\)\.addEventListener\('click', ouvrirFicheHorsNexus\)/.test(src),
    sansCondition: (src) => !/function ouvrirFicheHorsNexus\(\)\s*\{\s*if \(!ctx|COMMANDE_CTX\.commandeRecommandee/.test(extraire(AVD(src).match(/<script>([\s\S]*)<\/script>/)[1], 'ouvrirFicheHorsNexus')),
    actifs: (src) => /CUVES_CONFIG\[cle\]\.actif/.test(extraire(src, 'carburantsActifsCommande')),
    ecriture: (src) => {
      const f = extraire(AVD(src).match(/<script>([\s\S]*)<\/script>/)[1], 'enregistrerFicheHorsNexus');
      return (f.match(/enregistrerCommandeHorsNexus\(/g) || []).length === 1 && /livraisonPrevueLe, aujourdhuiISO: todayISO\(\)/.test(f) && !/creerPropositionCommande|validerCommande/.test(f);
    },
    zero: (src) => /if \(v > 0\) \{ volumes\[cle\] = v;/.test(src),
    vide: (src) => /placeholder="litres"[^>]*value=""/.test(src),
  };
  mutant('accès conditionné à commandeRecommandee', 'function ouvrirFicheHorsNexus() {\n    const overlay', 'function ouvrirFicheHorsNexus() {\n    if (!COMMANDE_CTX || !COMMANDE_CTX.commandeRecommandee) return;\n    const overlay',
    (src) => verifs.sansCondition(src));
  mutant('accès retiré du bloc statique', '<button type="button" class="lien-discret" id="btnCommandeHorsNexus">Enregistrer une commande passée hors NEXUS</button>', '', (src) => verifs.bouton(src));
  mutant('mauvais carburant (tous les carburants, pas seulement les actifs)', 'CUVES_CONFIG[cle] && CUVES_CONFIG[cle].actif) : [];\n  }\n\n  function construireFormulaireHorsNexus', 'CUVES_CONFIG[cle]) : [];\n  }\n\n  function construireFormulaireHorsNexus', (src) => verifs.actifs(src));
  mutant('volume zéro enregistré', 'if (v > 0) { volumes[cle] = v; total += v; }', 'volumes[cle] = v; total += v;', (src) => verifs.zero(src));
  mutant('date de livraison perdue', "livraisonPrevueLe, aujourdhuiISO: todayISO(),", 'aujourdhuiISO: todayISO(),', (src) => verifs.ecriture(src));
  mutant('deuxième écriture ajoutée', "    const resultat = await NexusCarburantCommandeDonnees.enregistrerCommandeHorsNexus(", "    await NexusCarburantCommandeDonnees.creerPropositionCommande(nexusClient, SITE_ID, { volumes, total });\n    const resultat = await NexusCarburantCommandeDonnees.enregistrerCommandeHorsNexus(", (src) => verifs.ecriture(src));
  mutant('volume pré-rempli à zéro', 'placeholder="litres" class="commande-fiche-input" data-carburant="${cle}" value=""', 'placeholder="litres" class="commande-fiche-input" data-carburant="${cle}" value="0"', (src) => verifs.vide(src));

  console.log(n + ' contrôles réussis, ' + echecs + ' échec(s)');
  if (echecs) process.exit(1);
})();
