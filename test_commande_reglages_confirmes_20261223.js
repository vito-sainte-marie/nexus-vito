'use strict';
// MULTISITE lot C, point 2 : les réglages de commande carburant se confirment dans Paramètres station.
//
// Règles gardées (chacune a au moins un mutant plus bas) :
//   K1  « Confirmés » = la clé confirmee_le porte une date lisible. Absente, nulle, vide ou illisible = à confirmer.
//   K2  La commande ne recommande rien sans cette clé : réglage à confirmer nommé, aucune lecture de stock.
//   K3  Le pilote après la reprise n'est pas « à confirmer » ; une station sans clé l'est.
//   K4  Les cinq réglages sont validés (heure, jours, minimum, compartiments, réserves).
//   K5  La section affiche les valeurs et l'état, se lit sans champ ni bouton sans droit d'écrire.
//   K6  Enregistrer n'écrit que carburant_commande_config, en gardant TOUTES les autres clés (même celles posées entre-temps),
//       pose confirmee_le, relit, et n'annonce « confirmé » qu'après relecture.
//   K7  Une erreur d'écriture, de relecture ou de lecture n'est jamais montrée comme un succès.
//   K8  La reprise du site pilote est idempotente, ne touche que la clé confirmee_le du site pilote, sans structure ; son retour retire la clé.
//   K9  La page monte la section avec un bouton et une note, et charge ses scripts.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const RACINE = __dirname;
const MODULES = ['nexus-vocabulaire-commande.js', 'nexus-parametres-station-commande.js', 'nexus-carburant-commande-donnees-core.js'];
const AUTRES = ['supabase/migrations/20261223130000_multisite_c_commande_confirmee.sql', 'supabase/retours/20261223130000_retour_multisite_c_commande_confirmee.sql', 'NEXUS-Parametres-Station-v1.html'];

function charger(dir) {
  const g = { console: { log() {}, error() {}, warn() {} }, setTimeout: () => 0, Intl };
  g.window = g; vm.createContext(g);
  MODULES.forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g, { filename: f }));
  return g;
}
const json = (o) => JSON.parse(JSON.stringify(o));
const PILOTE = () => ({
  cutoff_heure: '10:30', jours_livraison_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 4000, compartiments_disponibles_litres: [1000, 3000],
  stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1, maximum_camion_litres: 30000, jours_commande_iso: [1, 2, 3, 4],
  marge_operationnelle_fraction_pont_mois: 0.1, confirmee_le: '2026-12-24T09:00:00Z',
});
const DEFAUT = () => ({ cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 3000, compartiments_disponibles_litres: [2000, 5000, 7000], stock_securite_jours: 3 });
const SAISIE = { '#cmd_heure': { value: '09:15' }, '#cmd_minimum': { value: '5000' }, '#cmd_compartiments': { value: '1000, 2000 ; 4000' }, '#cmd_reserve_normale': { value: '3' }, '#cmd_reserve_fin_mois': { value: '2' },
  '#cmd_jour_1': { checked: true }, '#cmd_jour_2': { checked: true }, '#cmd_jour_6': { checked: true } };

// Un client dont la ligne est modifiable : upsert réécrit la ligne, les lectures se comptent.
function clientFactice(config, options) {
  const o = options || {};
  const j = { ligne: { carburant_commande_config: config }, upserts: [], lectures: 0, tables: [] };
  j.client = {
    from(table) {
      j.tables.push(table);
      if (table !== 'station_config') throw new Error('lecture inattendue : ' + table);
      return {
        select() { return { eq() { return { maybeSingle: async () => {
          j.lectures++;
          if (o.erreurLecture || (o.erreurLectureApres && j.upserts.length)) return { data: null, error: new Error('lecture') };
          return { data: j.ligne ? json(j.ligne) : null, error: null };
        } }; } }; },
        upsert: async (valeur, opts) => {
          j.upserts.push({ valeur: json(valeur), opts });
          if (o.erreurEcriture) return { error: new Error('écriture') };
          if (o.sansEffet) return { error: null };
          j.ligne = { carburant_commande_config: json(valeur.carburant_commande_config) };
          return { error: null };
        },
      };
    },
  };
  return j;
}
function zoneFactice(champs) {
  const z = { innerHTML: '', handlers: {}, addEventListener(t, f) { z.handlers[t] = f; },
    querySelector(sel) { return champs && Object.prototype.hasOwnProperty.call(champs, sel) ? champs[sel] : null; } };
  return z;
}
function boutonFactice() { const b = { style: {}, disabled: false, textContent: '', addEventListener(t, f) { b.surClic = f; } }; return b; }

async function controles(dir) {
  const g = charger(dir);
  const P = g.NexusParametresCommande, V = g.NexusVocabCommande, D = g.NexusCarburantCommandeDonnees, L = V.parametres;
  const res = {};
  const essai = async (nom, f) => { try { await f(); res[nom] = null; } catch (e) { res[nom] = e.message.split('\n')[0]; } };
  const MAINTENANT = '2026-12-25T10:00:00Z';

  await essai('K1 confirmée seulement avec une date lisible', () => {
    for (const v of [undefined, null, '', '   ', 'abc', 42, true, {}]) assert.strictEqual(P.confirmee({ confirmee_le: v }), false, String(v));
    assert.strictEqual(P.confirmee(null), false); assert.strictEqual(P.confirmee({}), false);
    assert.strictEqual(P.confirmee({ confirmee_le: '2026-12-24T09:00:00Z' }), true);
    for (const v of [undefined, null, '', 'abc', 42]) assert.strictEqual(D.reglagesCommandeConfirmes({ confirmee_le: v }), false, 'commande ' + String(v));
    assert.strictEqual(D.reglagesCommandeConfirmes({ confirmee_le: '2026-12-24T09:00:00Z' }), true);
  });

  const evaluer = async (config, cuves) => {
    const j = clientFactice(config);
    j.ligne = { carburant_commande_config: config, cuves_carburants: cuves, fuseau_horaire: 'UTC', horaires: null };
    g.NexusCarburantCommandeMoteur = g.NexusCarburantCommandeMoteur || {};
    try { return { r: await D.evaluerCommandeCarburantSite(j.client, 's', { dateISO: '2026-01-05', heureHHMM: '09:00' }), j }; } catch (e) { return { erreur: e.message, j }; }
  };
  const CUVES = { go: { actif: true, label: 'Gasoil (GO)', cuves: [{ id: 'cuve1', label: 'Cuve 1', capacite: 8000, limite_remplissage: 7600 }] } };
  await essai('K2 sans la clé : à confirmer nommé, aucune recommandation, aucune autre lecture', async () => {
    const c = PILOTE(); delete c.confirmee_le;
    const { r, j } = await evaluer(c, CUVES);
    assert.ok(r, 'la commande a continué malgré des réglages à confirmer');
    assert.strictEqual(r.ok, false); assert.strictEqual(r.etatGlobal, 'non_calculable'); assert.strictEqual(r.reglageAConfirmer, true);
    assert.ok(/Réglages de commande à confirmer/.test(r.motif) && /Commande carburant/.test(r.motif), r.motif);
    assert.ok(!r.commandeRecommandee);
    assert.deepStrictEqual(j.tables, ['station_config'], 'lectures de stock malgré des réglages à confirmer');
  });
  await essai('K2 la station par défaut de colonne est à confirmer, même avec des cuves complètes', async () => {
    const { r } = await evaluer(DEFAUT(), CUVES);
    assert.ok(r && r.reglageAConfirmer === true);
  });
  await essai('K3 le pilote après la reprise passe la garde de confirmation', async () => {
    const { r, erreur } = await evaluer(PILOTE(), CUVES);
    assert.ok(!(r && r.reglageAConfirmer), 'le pilote repris est encore à confirmer');
    assert.ok(erreur === undefined || /lecture inattendue/.test(erreur), 'la commande a échoué ailleurs : ' + erreur);
  });
  await essai('K3 section : le pilote repris est confirmé, une station sans clé ne l’est pas', async () => {
    const a = await P.monter({ zone: zoneFactice(), client: clientFactice(PILOTE()).client, siteId: 's', droitEcriture: true });
    assert.strictEqual(a.etat.confirmee, true);
    const z = zoneFactice();
    const b = await P.monter({ zone: z, client: clientFactice(DEFAUT()).client, siteId: 's', droitEcriture: true });
    assert.strictEqual(b.etat.confirmee, false);
    assert.ok(z.innerHTML.indexOf(L.aConfirmer) !== -1 && z.innerHTML.indexOf(L.confirmee) === -1);
  });

  await essai('K4 des valeurs valides donnent la configuration typée, jours triés et uniques', () => {
    const v = P.valider({ heure: '09:15', jours: [5, 1, 1, '3'], minimum: '5000', compartiments: '1000, 2000 ; 4000', reserveNormale: '3', reserveFinMois: '2' });
    assert.deepStrictEqual(json(v.erreurs), []);
    assert.deepStrictEqual(json(v.config), { cutoff_heure: '09:15', jours_livraison_iso: [1, 3, 5], minimum_camion_litres: 5000, compartiments_disponibles_litres: [1000, 2000, 4000], stock_securite_jours_normal: 3, stock_securite_jours_fin_mois: 2 });
  });
  await essai('K4 chaque réglage invalide est refusé par son champ', () => {
    const bon = { heure: '09:15', jours: [1], minimum: '5000', compartiments: '1000', reserveNormale: '3', reserveFinMois: '2' };
    const cas = [
      ['heure', { heure: '' }], ['heure', { heure: '24:00' }], ['heure', { heure: '9h15' }],
      ['jours', { jours: [] }], ['jours', { jours: [0, 8] }],
      ['minimum', { minimum: '0' }], ['minimum', { minimum: '' }], ['minimum', { minimum: '-5' }], ['minimum', { minimum: '12,5' }],
      ['compartiments', { compartiments: '' }], ['compartiments', { compartiments: '1000, 0' }], ['compartiments', { compartiments: '1000, abc' }],
      ['reserveNormale', { reserveNormale: '0' }], ['reserveNormale', { reserveNormale: '31' }], ['reserveNormale', { reserveNormale: '' }],
      ['reserveFinMois', { reserveFinMois: '0' }], ['reserveFinMois', { reserveFinMois: '31' }], ['reserveFinMois', { reserveFinMois: 'x' }],
    ];
    for (const [champ, ecart] of cas) {
      const v = P.valider(Object.assign({}, bon, ecart));
      assert.deepStrictEqual(json(v.erreurs), [champ], champ + ' ' + JSON.stringify(ecart));
      assert.ok(!v.config, 'configuration rendue malgré l’erreur');
    }
    assert.deepStrictEqual(json(P.valider(bon).erreurs), []);
    assert.deepStrictEqual(json(P.valider(Object.assign({}, bon, { heure: '23:59', reserveNormale: '30', reserveFinMois: '1' })).erreurs), []);
  });

  await essai('K5 les valeurs enregistrées sont montrées, l’état dit à confirmer ou confirmé', () => {
    const base = { config: PILOTE(), confirmee: true, ro: false, erreurs: [], erreurEnregistrement: false };
    const h = P.html(base);
    assert.ok(/id="cmd_heure" value="10:30"/.test(h) && /id="cmd_minimum"[^>]*value="4000"/.test(h) && h.indexOf('value="1000, 3000"') !== -1, 'valeurs absentes');
    assert.ok(/id="cmd_jour_1"[^>]*checked/.test(h) && /id="cmd_jour_5"[^>]*checked/.test(h) && !/id="cmd_jour_6"[^>]*checked/.test(h), 'jours mal cochés');
    assert.ok(/id="cmd_reserve_normale"[^>]*value="2"/.test(h) && /id="cmd_reserve_fin_mois"[^>]*value="1"/.test(h));
    assert.ok(h.indexOf(L.confirmee) !== -1 && h.indexOf(L.aConfirmer) === -1);
    const d = P.html({ config: DEFAUT(), confirmee: false, ro: false, erreurs: [], erreurEnregistrement: false });
    assert.ok(d.indexOf(L.aConfirmer) !== -1 && d.indexOf(L.confirmee) === -1);
    assert.ok(/id="cmd_reserve_normale"[^>]*value="3"/.test(d), 'réserve normale : repli sur l’ancienne clé absent');
    assert.ok(/id="cmd_reserve_fin_mois"[^>]*value=""/.test(d), 'réserve de fin de mois devinée');
  });
  await essai('K5 une erreur s’affiche sous son champ, avec le texte du lexique', () => {
    const h = P.html({ config: PILOTE(), confirmee: true, ro: false, erreurs: ['minimum', 'heure'], erreurEnregistrement: false });
    assert.ok(h.indexOf(L.erreurs.minimum) !== -1 && h.indexOf(L.erreurs.heure) !== -1 && /role="alert"/.test(h));
    assert.ok(h.indexOf(L.erreurs.jours) === -1, 'erreur d’un autre champ');
  });
  await essai('K5 sans droit d’écrire : valeurs lisibles, ni champ ni bouton', async () => {
    const z = zoneFactice(), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: clientFactice(PILOTE()).client, siteId: 's', droitEcriture: false });
    assert.ok(!/<input|data-act=/.test(z.innerHTML), 'champ visible'); assert.strictEqual(b.style.display, 'none');
    assert.ok(z.innerHTML.indexOf('10:30') !== -1 && z.innerHTML.indexOf(L.lectureSeule) !== -1);
    assert.ok(z.innerHTML.indexOf('Lundi, Mardi, Mercredi, Jeudi, Vendredi') !== -1, 'jours non lus');
  });

  await essai('K6 enregistrer : seule la colonne, toutes les autres clés gardées, clé posée, relue', async () => {
    const j = clientFactice(PILOTE());
    const z = zoneFactice(SAISIE), b = boutonFactice(), note = { style: {} };
    const m = await P.monter({ zone: z, bouton: b, noteOk: note, client: j.client, siteId: 's', droitEcriture: true, maintenant: () => MAINTENANT });
    await b.surClic();
    assert.strictEqual(j.upserts.length, 1);
    assert.deepStrictEqual(Object.keys(j.upserts[0].valeur).sort(), ['carburant_commande_config', 'site', 'updated_at']);
    assert.strictEqual(j.upserts[0].opts.onConflict, 'site');
    const attendu = PILOTE();
    Object.assign(attendu, { cutoff_heure: '09:15', jours_livraison_iso: [1, 2, 6], minimum_camion_litres: 5000, compartiments_disponibles_litres: [1000, 2000, 4000], stock_securite_jours_normal: 3, stock_securite_jours_fin_mois: 2, confirmee_le: MAINTENANT });
    assert.deepStrictEqual(json(j.upserts[0].valeur.carburant_commande_config), attendu);
    assert.strictEqual(note.style.display, 'block'); assert.strictEqual(m.etat.confirmee, true);
    assert.ok(j.lectures >= 3, 'ni relecture avant ni après l’écriture');
  });
  await essai('K6 une clé posée entre l’ouverture de la page et l’enregistrement n’est pas écrasée', async () => {
    const j = clientFactice(PILOTE());
    const z = zoneFactice(SAISIE), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true, maintenant: () => MAINTENANT });
    j.ligne.carburant_commande_config.maximum_camion_litres = 33000;
    j.ligne.carburant_commande_config.cle_ajoutee_ailleurs = 'x';
    await b.surClic();
    const ecrit = j.upserts[0].valeur.carburant_commande_config;
    assert.strictEqual(ecrit.maximum_camion_litres, 33000); assert.strictEqual(ecrit.cle_ajoutee_ailleurs, 'x');
  });
  await essai('K6 une station sans clé devient confirmée à l’enregistrement', async () => {
    const j = clientFactice(DEFAUT());
    const z = zoneFactice(SAISIE), b = boutonFactice();
    const m = await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true, maintenant: () => MAINTENANT });
    assert.strictEqual(m.etat.confirmee, false);
    await b.surClic();
    assert.strictEqual(m.etat.confirmee, true); assert.strictEqual(j.ligne.carburant_commande_config.confirmee_le, MAINTENANT);
    assert.strictEqual(j.ligne.carburant_commande_config.stock_securite_jours, 3, 'ancienne clé effacée');
  });
  await essai('K6 des valeurs invalides : rien n’est écrit, l’erreur est sous le champ', async () => {
    const j = clientFactice(PILOTE());
    const z = zoneFactice(Object.assign({}, SAISIE, { '#cmd_minimum': { value: '0' } })), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true });
    await b.surClic();
    assert.strictEqual(j.upserts.length, 0, 'écriture malgré une valeur invalide');
    assert.ok(z.innerHTML.indexOf(L.erreurs.minimum) !== -1);
  });

  await essai('K7 erreur d’écriture : pas de note, message d’échec, pas confirmé', async () => {
    const j = clientFactice(DEFAUT(), { erreurEcriture: true });
    const z = zoneFactice(SAISIE), b = boutonFactice(), note = { style: {} };
    const m = await P.monter({ zone: z, bouton: b, noteOk: note, client: j.client, siteId: 's', droitEcriture: true, maintenant: () => MAINTENANT });
    await b.surClic();
    assert.notStrictEqual(note.style.display, 'block'); assert.strictEqual(m.etat.confirmee, false);
    assert.ok(z.innerHTML.indexOf(L.erreurEnregistrement) !== -1);
  });
  await essai('K7 relecture en échec après l’écriture : jamais confirmé', async () => {
    const j = clientFactice(DEFAUT(), { erreurLectureApres: true });
    const z = zoneFactice(SAISIE), b = boutonFactice(), note = { style: {} };
    const m = await P.monter({ zone: z, bouton: b, noteOk: note, client: j.client, siteId: 's', droitEcriture: true, maintenant: () => MAINTENANT });
    await b.surClic();
    assert.notStrictEqual(note.style.display, 'block'); assert.strictEqual(m.etat.confirmee, false);
    assert.ok(z.innerHTML.indexOf(L.erreurRelecture) !== -1);
  });
  await essai('K7 écriture sans effet (la relecture ne porte pas la clé) : jamais confirmé', async () => {
    const j = clientFactice(DEFAUT(), { sansEffet: true });
    const z = zoneFactice(SAISIE), b = boutonFactice(), note = { style: {} };
    const m = await P.monter({ zone: z, bouton: b, noteOk: note, client: j.client, siteId: 's', droitEcriture: true, maintenant: () => MAINTENANT });
    await b.surClic();
    assert.notStrictEqual(note.style.display, 'block'); assert.strictEqual(m.etat.confirmee, false);
  });
  await essai('K7 lecture impossible : message, pas de formulaire ni de bouton', async () => {
    const z = zoneFactice(), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: clientFactice(null, { erreurLecture: true }).client, siteId: 's', droitEcriture: true });
    assert.ok(z.innerHTML.indexOf(V.lectureImpossible.motif) !== -1); assert.ok(!/<input/.test(z.innerHTML)); assert.strictEqual(b.style.display, 'none');
  });
  return res;
}

function controlesSource(dir) {
  const lire = f => fs.readFileSync(path.join(dir, f), 'utf8');
  const res = {};
  const essai = (nom, f) => { try { f(); res[nom] = null; } catch (e) { res[nom] = e.message.split('\n')[0]; } };
  const sansCommentaires = sql => sql.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');
  const mig = () => sansCommentaires(lire(AUTRES[0])), ret = () => sansCommentaires(lire(AUTRES[1]));
  essai('K8 la reprise ne pose la clé que si elle est absente, sur le seul site pilote', () => {
    const s = mig();
    assert.ok(/where\s+site\s*=\s*'vito-sainte-marie'/i.test(s), 'filtre de site absent');
    assert.ok(/and\s+not\s*\(\s*carburant_commande_config\s*\?\s*'confirmee_le'\s*\)/i.test(s), 'pas idempotente');
    assert.ok(/set\s+carburant_commande_config\s*=\s*carburant_commande_config\s*\|\|/i.test(s), 'la configuration est remplacée au lieu d’être complétée');
    assert.strictEqual((s.match(/\bupdate\b/gi) || []).length, 1);
    assert.ok(!/\bset\b[^;]*,\s*\w+\s*=/i.test(s), 'une autre colonne est écrite');
  });
  essai('K8 la reprise ne crée aucune structure, aucun droit, aucune politique', () => {
    const s = mig();
    assert.ok(!/\b(alter|create|drop|grant|revoke|truncate|delete|insert)\b/i.test(s), 'DDL, droit ou écriture hors UPDATE');
    assert.ok(!/\bpolicy\b|\bfunction\b|\btrigger\b/i.test(s));
  });
  essai('K8 la date est celle de l’application, en UTC', () => {
    assert.ok(/to_char\(now\(\)\s+at\s+time\s+zone\s+'utc'/i.test(mig()), 'date non issue de now() en UTC');
    assert.ok(!/'\d{4}-\d{2}-\d{2}/.test(mig().replace(/YYYY-MM-DD/g, '')), 'date fixe écrite dans la reprise');
  });
  essai('K8 le retour retire la clé du site pilote et rien d’autre', () => {
    const s = ret();
    assert.ok(/set\s+carburant_commande_config\s*=\s*carburant_commande_config\s*-\s*'confirmee_le'/i.test(s), 'la clé n’est pas retirée');
    assert.ok(/where\s+site\s*=\s*'vito-sainte-marie'/i.test(s), 'filtre de site absent');
    assert.ok(!/\b(alter|create|drop|grant|truncate|delete)\b/i.test(s));
  });
  essai('K9 la page charge les scripts avant de monter la section, avec bouton et note', () => {
    const h = lire(AUTRES[2]);
    const iv = h.indexOf('nexus-vocabulaire-commande.js'), im = h.indexOf('nexus-parametres-station-commande.js'), mt = h.indexOf('NexusParametresCommande.monter(');
    assert.ok(iv > 0 && im > iv && mt > im, 'scripts absents ou mal ordonnés');
    assert.ok(/id="commandeCarburantReglages"/.test(h) && /id="sauvegarderCommande"/.test(h) && /id="savedNoteCommande"/.test(h));
    const bloc = h.slice(mt, h.indexOf('});', mt));
    assert.ok(/bouton:\s*document\.getElementById\('sauvegarderCommande'\)/.test(bloc) && /noteOk:\s*document\.getElementById\('savedNoteCommande'\)/.test(bloc) && /siteId:\s*employee\.site_id/.test(bloc), 'montage incomplet');
  });
  return res;
}

function copie() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'commande-confirmee-'));
  MODULES.concat(AUTRES).forEach(f => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(RACINE, f), path.join(dir, f)); });
  return dir;
}

const SEC = 'nexus-parametres-station-commande.js', COR = 'nexus-carburant-commande-donnees-core.js', MIG = AUTRES[0], RET = AUTRES[1], PAGE = AUTRES[2];
const MUTANTS = [
  [SEC, "return typeof v === 'string' && v.trim() !== '' && Number.isFinite(Date.parse(v));", "return typeof v === 'string' && v.trim() !== '';", 'date illisible acceptée (section)'],
  [SEC, "return typeof v === 'string' && v.trim() !== '' && Number.isFinite(Date.parse(v));", "return !!v;", 'toute valeur vraie confirme (section)'],
  [COR, "return typeof v === 'string' && v.trim() !== '' && Number.isFinite(Date.parse(v));", "return typeof v === 'string' && v.trim() !== '';", 'date illisible acceptée (commande)'],
  [COR, "if (!reglagesCommandeConfirmes(config)) {", "if (false) {", 'commande calculée sans confirmation'],
  [COR, "reglageAConfirmer: true,", "reglageAConfirmer: false,", 'à confirmer non signalé'],
  [COR, "motif: 'Réglages de commande à confirmer dans Paramètres station, section Commande carburant',", "motif: 'Données insuffisantes',", 'motif sans réglage à confirmer'],
  [SEC, "return Object.assign({}, existante || {}, reglages, { confirmee_le: maintenantISO });", "return Object.assign({}, reglages, { confirmee_le: maintenantISO });", 'enregistrement qui écrase les autres clés'],
  [SEC, "return Object.assign({}, existante || {}, reglages, { confirmee_le: maintenantISO });", "return Object.assign({}, existante || {}, reglages);", 'clé confirmee_le non posée'],
  [SEC, "const avant = await lire(client, siteId);\n    if (avant.erreur) return { ok: false, motif: 'ecriture' };", "const avant = { erreur: false, config: null };", 'configuration non relue avant d’écrire'],
  [SEC, "updated_at: maintenantISO }, { onConflict: 'site' }", "updated_at: maintenantISO, cuves_carburants: {} }, { onConflict: 'site' }", 'une autre colonne écrite'],
  [SEC, "if (apres.erreur || !apres.config || !confirmee(apres.config)) return { ok: false, motif: 'relecture' };", "", 'confirmé sans relecture'],
  [SEC, "console.error('Enregistrement carburant_commande_config:', r.error); return { ok: false, motif: 'ecriture' }; }", "console.error('Enregistrement carburant_commande_config:', r.error); }", 'erreur d’écriture ignorée'],
  [SEC, "if (!res.ok) {", "if (false) {", 'échec montré comme réussite'],
  [SEC, "if (r.erreur) { zone.innerHTML", "if (false) { zone.innerHTML", 'lecture impossible ignorée'],
  [SEC, "if (v.erreurs.length) {", "if (false) {", 'enregistrement malgré une valeur invalide'],
  [SEC, "2[0-3]", "2[0-9]", 'heure 24:00 acceptée'],
  [SEC, "if (!jours.length) erreurs.push('jours');", "", 'aucun jour de livraison accepté'],
  [SEC, "if (!(minimum > 0)) erreurs.push('minimum');", "if (!(minimum >= 0)) erreurs.push('minimum');", 'minimum zéro accepté'],
  [SEC, "return !(n > 0); })", "return !(n >= 0); })", 'compartiment zéro accepté'],
  [SEC, "normale >= 1 && normale <= 30", "normale >= 0 && normale <= 30", 'réserve normale zéro acceptée'],
  [SEC, "finMois >= 1 && finMois <= 30", "finMois >= 1 && finMois <= 3000", 'réserve de fin de mois démesurée'],
  [SEC, "esc(etat.confirmee ? L.confirmee : L.aConfirmer)", "esc(L.confirmee)", 'à confirmer annoncé confirmé'],
  [SEC, "if (etat.ro) {\n      h += '<div class=\"row\">", "if (false) {\n      h += '<div class=\"row\">", 'champs visibles sans droit d’écrire'],
  [SEC, "const normal = c.stock_securite_jours_normal != null ? c.stock_securite_jours_normal : c.stock_securite_jours;", "const normal = c.stock_securite_jours_normal != null ? c.stock_securite_jours_normal : '';", 'ancienne clé de réserve perdue à l’affichage'],
  [SEC, "reserveFinMois: c.stock_securite_jours_fin_mois != null ? c.stock_securite_jours_fin_mois : ''", "reserveFinMois: c.stock_securite_jours_fin_mois != null ? c.stock_securite_jours_fin_mois : 1", 'réserve de fin de mois devinée'],
  [MIG, "   and not (carburant_commande_config ? 'confirmee_le');", "   and true;", 'reprise non idempotente'],
  [MIG, " where site = 'vito-sainte-marie'\n", " where true\n", 'reprise sur tous les sites'],
  [MIG, "set carburant_commande_config = carburant_commande_config\n       || jsonb_build_object(", "set carburant_commande_config = jsonb_build_object(", 'reprise qui remplace la configuration'],
  [MIG, "to_char(now() at time zone 'utc', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"')", "'2026-12-24T00:00:00Z'", 'date fixe dans la reprise'],
  [MIG, "   and not (carburant_commande_config ? 'confirmee_le');", "   and not (carburant_commande_config ? 'confirmee_le');\ngrant select on public.station_config to anon;", 'reprise qui ouvre un droit'],
  [RET, "carburant_commande_config - 'confirmee_le'", "carburant_commande_config", 'retour qui ne retire pas la clé'],
  [RET, " where site = 'vito-sainte-marie'\n", " where true\n", 'retour sur tous les sites'],
  [PAGE, "NexusParametresCommande.monter({", "NexusParametresCommande.monter0({", 'section non montée par la page'],
  [PAGE, "bouton: document.getElementById('sauvegarderCommande'),", "", 'section montée sans bouton'],
];

(async () => {
  let n = 0;
  const reel = Object.assign({}, await controles(RACINE), controlesSource(RACINE));
  const noms = Object.keys(reel), rouges = noms.filter(k => reel[k] !== null);
  rouges.forEach(k => console.error('ECHEC', k, '—', reel[k]));
  assert.strictEqual(rouges.length, 0, rouges.length + ' contrôle(s) en échec sur le dépôt réel');
  n += noms.length; console.log('OK — ' + noms.length + ' contrôles sur le dépôt réel');
  let vus = 0;
  for (const [fichier, de, vers, nom] of MUTANTS) {
    const dir = copie();
    try {
      const f = path.join(dir, fichier);
      const src = fs.readFileSync(f, 'utf8');
      const occ = src.split(de).length - 1;
      assert.strictEqual(occ, 1, 'ancre non unique ou absente pour « ' + nom + ' » (' + fichier + ') : ' + occ);
      fs.writeFileSync(f, src.replace(de, () => vers));
      let rouge;
      try { const r = Object.assign({}, await controles(dir), controlesSource(dir)); rouge = Object.keys(r).filter(k => r[k] !== null); } catch (e) { rouge = ['plantage : ' + e.message.split('\n')[0]]; }
      assert.ok(rouge.length > 0, 'MUTANT VIVANT : « ' + nom + ' » n’a rougi aucun contrôle');
      vus++;
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  console.log('OK — ' + vus + ' mutants, tous détectés');
  console.log('\n' + (n + vus) + ' vérifications passées — lot C (réglages de commande confirmés).');
})().catch(e => { console.error(e.message); process.exit(1); });
