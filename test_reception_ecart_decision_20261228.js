'use strict';
// RECEPTION-ECART-DECISION (fiche 744) : décider sur une ligne de réception « à rapprocher ».
// Règle 12.10 : règle, épreuve, mutants. Aucune base n'est jointe : le moteur, la couche de données, le drapeau du moteur de commande
// et les fonctions de la page s'exécutent dans vm avec des clients simulés ; la migration est lue comme du texte.
// Stations, employés et litres fictifs.
const fs = require('fs'), vm = require('vm'), path = require('path');
const RACINE = __dirname;
let ok = 0, ko = 0;
function verifier(nom, cond, detail) { if (cond) ok++; else { ko++; console.error('ECHEC : ' + nom + (detail ? ' : ' + detail : '')); } }
function lire(f) { return fs.readFileSync(path.join(RACINE, f), 'utf8'); }
function contexte() { const c = { console: { log() {}, info() {}, warn() {}, error() {} } }; c.window = c; c.globalThis = c; vm.createContext(c); return c; }
function muter(src, avant, apres) {
  const n = src.split(avant).length - 1;
  if (n !== 1) throw new Error('ancre de mutant trouvée ' + n + ' fois : ' + avant.slice(0, 70));
  return src.replace(avant, () => apres);
}
function extraireFonction(src, nom) {
  let i = src.indexOf('async function ' + nom + '(');
  if (i < 0) i = src.indexOf('function ' + nom + '(');
  if (i < 0) throw new Error('fonction introuvable : ' + nom);
  let j = src.indexOf('{', i), prof = 0;
  for (; j < src.length; j++) { if (src[j] === '{') prof++; else if (src[j] === '}') { prof--; if (prof === 0) return src.slice(i, j + 1); } }
  throw new Error('accolades non fermées : ' + nom);
}
const PAGE = lire('NEXUS-Carburants-Pilotage-v1.html');
const MIG = 'supabase/migrations/20261228170000_carburant_reception_decisions.sql';
const RET = 'supabase/retours/20261228170000_retour_carburant_reception_decisions.sql';

function chargerMoteur(transformer) {
  const c = contexte(); let src = lire('nexus-reception-moteur.js'); if (transformer) src = transformer(src);
  vm.runInContext(src, c, { filename: 'reception-moteur' }); return c.NexusReceptionMoteur;
}
function chargerDonnees(transformer) {
  const c = contexte(); let src = lire('nexus-reception-donnees.js'); if (transformer) src = transformer(src);
  vm.runInContext(src, c, { filename: 'reception-donnees' }); return c.NexusReceptionDonnees;
}
// Région des fonctions auxiliaires de nexus-carburants-p0-fixes.js (avant installer : sans les moteurs de commande).
function chargerFixes(transformer, moteur) {
  const c = contexte(); if (moteur) c.NexusReceptionMoteur = moteur;
  let src = lire('nexus-carburants-p0-fixes.js'); if (transformer) src = transformer(src);
  const debut = src.indexOf('(function (global) {'), fin = src.indexOf('  function installer()');
  vm.runInContext(src.slice(debut, fin) + '\n  global.__t = { chargerLivraisonsDocumentaires: chargerLivraisonsDocumentaires };\n})(this);', c, { filename: 'p0-fixes' });
  return c.__t;
}
function chargerPage(moteur, transformer) {
  const c = contexte(); c.NexusReceptionMoteur = moteur; c.NexusReceptionDonnees = {};
  const noms = ['echapperTexte', 'global_NexusReceptionDonnees_disponible', 'statutAfficheLigne', 'blocDecisionLigneHTML'];
  let src = noms.map(n => extraireFonction(PAGE, n)).join('\n');
  if (transformer) src = transformer(src);
  vm.runInContext(src + '\nthis.f = { statutAfficheLigne, blocDecisionLigneHTML };', c, { filename: 'page' });
  return c.f;
}

const LIGNE = { id: 'L1', visite_id: 'V1', carburant: 'go', statut: 'a_rapprocher', quantite_bl_l: 10000, quantite_compartiments_l: 10000, quantite_mesuree_l: 9700, delta_l: -300, delta_ratio: -0.03 };
const D = (o) => ({ id: 'D1', ligne_id: 'L1', visite_id: 'V1', type: 'ecart_explique', motif: 'sonde_jauge', commentaire: null, annule_id: null, constat: { seuil_pct: 2 }, decide_par: 'E1', decide_le: '2026-12-28T10:00:00Z', ...o });

function epreuvesMoteur(M, nom) {
  const res = []; const t = (n, c, d) => { if (nom) { if (!c) res.push(n); } else verifier(n, c, d); };
  const fige = JSON.stringify(LIGNE);
  t('sans décision : statut affiché = statut stocké', M.statutAffiche(LIGNE, []).texte === 'À rapprocher' && M.statutAffiche(LIGNE, []).decide === false);
  t('décision absente (null) : même chose', M.statutAffiche(LIGNE, null).texte === 'À rapprocher');
  const motifs = { sonde_jauge: true, temperature: false, erreur_bl: false, autre: false };
  for (const [m, garde] of Object.entries(motifs)) {
    t('motif ' + m + ' : le drapeau est ' + (garde ? 'gardé' : 'levé'), M.ligneGardeLeDrapeau(LIGNE, [D({ motif: m, commentaire: m === 'autre' ? 'texte' : null })]) === garde);
  }
  t('anomalie confirmée : le drapeau est gardé', M.ligneGardeLeDrapeau(LIGNE, [D({ type: 'anomalie_confirmee', motif: null, commentaire: 'incomplet' })]) === true);
  t('sans décision : le drapeau est gardé', M.ligneGardeLeDrapeau(LIGNE, []) === true);
  t('ligne cohérente : jamais de drapeau', M.ligneGardeLeDrapeau({ ...LIGNE, statut: 'coherente' }, []) === false);
  const ann = D({ id: 'A1', type: 'annulation', motif: null, annule_id: 'D1', commentaire: 'erreur de saisie', decide_le: '2026-12-28T11:00:00Z' });
  t('décision annulée : la ligne redevient à rapprocher', M.decisionEnVigueur([D({ motif: 'temperature' }), ann]) === null);
  t('décision annulée : le drapeau revient', M.ligneGardeLeDrapeau(LIGNE, [D({ motif: 'temperature' }), ann]) === true);
  const d2 = D({ id: 'D2', motif: 'erreur_bl', decide_le: '2026-12-28T12:00:00Z' });
  t('après annulation, la nouvelle décision est celle en vigueur', (M.decisionEnVigueur([D({ motif: 'sonde_jauge' }), ann, d2]) || {}).id === 'D2');
  const sa = M.statutAffiche(LIGNE, [D({ motif: 'sonde_jauge' })], 'Employé A');
  t('écart expliqué : badge et texte', sa.texte === 'Écart expliqué' && sa.code === 'ecart_explique' && sa.detail === 'Écart expliqué : sonde ou jauge (Employé A, 28/12)', sa.detail);
  const sb = M.statutAffiche(LIGNE, [D({ type: 'anomalie_confirmee', motif: null, commentaire: 'incomplet' })], 'Employé A');
  t('anomalie confirmée : badge, niveau alerte et texte', sb.texte === 'Anomalie confirmée' && sb.niveau === 'alerte' && /^Anomalie confirmée : livraison incomplète \(Employé A, 28\/12\)/.test(sb.detail), sb.detail);
  t('sans prénom lisible : repli sans nom', M.statutAffiche(LIGNE, [D({})]).detail === 'Écart expliqué : sonde ou jauge (28/12)', M.statutAffiche(LIGNE, [D({})]).detail);
  t('motif autre : la précision est dite', /autre : cuve voisine/.test(M.texteDecision(D({ motif: 'autre', commentaire: 'cuve voisine' }), 'Employé B')));
  t('le constat d origine reste lisible', sa.constatOrigine === 'À rapprocher');
  t('le constat n est jamais modifié', JSON.stringify(LIGNE) === fige);
  t('une ligne cohérente ignore une décision égarée', M.statutAffiche({ ...LIGNE, statut: 'coherente' }, [D({})]).decide === false);
  t('autre sans précision : refusé', M.validerSaisieDecision({ type: 'ecart_explique', motif: 'autre', commentaire: '  ' }).code === 'precision_requise');
  t('autre avec précision : accepté', M.validerSaisieDecision({ type: 'ecart_explique', motif: 'autre', commentaire: 'texte' }).ok === true);
  t('précision de 141 caractères : refusée', M.validerSaisieDecision({ type: 'ecart_explique', motif: 'autre', commentaire: 'x'.repeat(141) }).code === 'commentaire_trop_long');
  t('anomalie sans commentaire : refusée', M.validerSaisieDecision({ type: 'anomalie_confirmee', commentaire: '' }).code === 'commentaire_requis');
  t('anomalie de 301 caractères : refusée', M.validerSaisieDecision({ type: 'anomalie_confirmee', commentaire: 'x'.repeat(301) }).code === 'commentaire_trop_long');
  t('« erreur de jaugeage » n est pas un motif', M.validerSaisieDecision({ type: 'ecart_explique', motif: 'erreur_jaugeage' }).code === 'motif_invalide' && !('erreur_jaugeage' in M.MOTIFS_DECISION_ECART));
  t('motif absent : refusé', M.validerSaisieDecision({ type: 'ecart_explique' }).code === 'motif_invalide');
  t('type inconnu : refusé', M.validerSaisieDecision({ type: 'annulation' }).code === 'type_invalide');
  t('annulation sans motif : refusée', M.validerMotifAnnulation('  a ').code === 'motif_requis');
  t('annulation avec motif : acceptée', M.validerMotifAnnulation('erreur de saisie').ok === true);
  const calc = M.calculerReceptionCarburant({ attenduL: 10000, compartimentsL: 10000, mesureL: 9750 });
  t('seuil par défaut inchangé : 2,5 % d écart reste à rapprocher', M.SEUIL_ECART_MESURE_PCT_DEFAUT === 2 && calc && JSON.stringify(calc).includes('a_rapprocher'), JSON.stringify(calc));
  return res;
}

async function epreuvesDonnees(Dn, nom) {
  const res = []; const t = (n, c, d) => { if (nom) { if (!c) res.push(n); } else verifier(n, c, d); };
  const clientRpc = (reponses, appels) => ({
    rpc: async (fn, args) => { (appels || []).push([fn, args]); const r = reponses[fn]; if (typeof r === 'function') return r(args); return r; },
    from: () => ({ select: () => ({ in: async () => ({ data: [{ id: 'E1', nom: 'Employé A' }], error: null }) }) }),
  });
  const absent = await Dn.chargerDecisionsEtPrenoms(clientRpc({ reception_decisions_lire: { data: [D({})], error: { message: 'function does not exist', code: '42883' } } }), ['V1']);
  t('fonction absente : aucune décision, indisponible, aucun plantage', absent.disponible === false && absent.decisions.length === 0);
  const jette = await Dn.chargerDecisionsEtPrenoms(clientRpc({ reception_decisions_lire: () => { throw new Error('réseau'); } }), ['V1']);
  t('exception : aucune décision', jette.disponible === false && jette.decisions.length === 0);
  const bon = await Dn.chargerDecisionsEtPrenoms(clientRpc({ reception_decisions_lire: { data: [D({})], error: null } }), ['V1']);
  t('lecture normale : décisions et prénom', bon.disponible === true && bon.decisions.length === 1 && bon.prenoms.E1 === 'Employé A');
  const sansNom = await Dn.chargerDecisionsEtPrenoms({ rpc: async () => ({ data: [D({})], error: null }), from: () => ({ select: () => ({ in: async () => ({ data: null, error: { message: 'refus' } }) }) }) }, ['V1']);
  t('prénoms illisibles : repli sans nom, décisions conservées', sansNom.disponible === true && Object.keys(sansNom.prenoms).length === 0);
  const appels = [];
  const r1 = await Dn.deciderEcart(clientRpc({ reception_decider_ecart: { data: { statut: 'cree' }, error: null } }, appels), 'L1', { type: 'ecart_explique', motif: 'temperature', commentaire: null });
  t('décider : appelle la fonction avec ligne, type, motif et une clé', r1.ok === true && appels[0][0] === 'reception_decider_ecart' && appels[0][1].p_ligne === 'L1' && appels[0][1].p_type === 'ecart_explique' && appels[0][1].p_motif === 'temperature' && /^dec:/.test(appels[0][1].p_cle));
  const r2 = await Dn.deciderEcart(clientRpc({ reception_decider_ecart: { data: null, error: { message: 'droit_refuse : la décision est réservée' } } }), 'L1', { type: 'anomalie_confirmee', commentaire: 'x' });
  t('décider refusé par le serveur : message dit, rien ne casse', r2.ok === false && /réservée au manager et au gérant/.test(r2.message));
  const r3 = await Dn.deciderEcart(clientRpc({ reception_decider_ecart: () => { throw new Error('réseau'); } }), 'L1', { type: 'anomalie_confirmee', commentaire: 'x' });
  t('décider sans réseau : message dit', r3.ok === false && /reste à rapprocher/.test(r3.message));
  const a1 = []; const r4 = await Dn.annulerDecision(clientRpc({ reception_annuler_decision: { data: { statut: 'annulee' }, error: null } }, a1), 'D1', 'erreur de saisie');
  t('annuler : appelle la fonction avec décision, motif et clé', r4.ok === true && a1[0][0] === 'reception_annuler_decision' && a1[0][1].p_decision === 'D1' && a1[0][1].p_motif === 'erreur de saisie' && /^ann:/.test(a1[0][1].p_cle));
  const src = lire('nexus-reception-donnees.js');
  t('aucune écriture directe dans les tables de décision', !/from\('carburant_reception_decisions'\)/.test(src));
  return res;
}

async function epreuvesFixes(F, nom) {
  const res = []; const t = (n, c, d) => { if (nom) { if (!c) res.push(n); } else verifier(n, c, d); };
  const lignes = [{ id: 'L1', visite_id: 'V1', carburant: 'go', quantite_bl_l: 10000, statut: 'a_rapprocher' }, { id: 'L2', visite_id: 'V1', carburant: 'sp95', quantite_bl_l: 8000, statut: 'a_rapprocher' }];
  const construire = (decisions, rpcErreur) => ({
    from: (table) => {
      const q = { select() { return q; }, eq() { return q; }, gte() { return q; }, lt() { return q; }, neq() { return q; }, order() { return q; }, in() { return q; },
        then(ok2, ko2) {
          const data = table === 'carburant_reception_visites' ? [{ id: 'V1', date_visite: '2026-12-28', statut: 'terminee' }]
            : table === 'carburant_reception_visite_lignes' ? lignes : [];
          return Promise.resolve({ data, error: null }).then(ok2, ko2);
        } };
      return q;
    },
    rpc: async () => { if (rpcErreur === 'jette') throw new Error('x'); if (rpcErreur) return { data: null, error: { message: 'absent' } }; return { data: decisions, error: null }; },
  });
  const sans = await F.chargerLivraisonsDocumentaires(construire([]), 'S', '2026-12-28', '2026-12-29');
  t('sans décision : drapeau levé pour les deux carburants (comportement actuel)', sans.aRapprocher.go === true && sans.aRapprocher.sp95 === true, JSON.stringify(sans.aRapprocher));
  const temp = await F.chargerLivraisonsDocumentaires(construire([D({ ligne_id: 'L1', motif: 'temperature' })]), 'S', '2026-12-28', '2026-12-29');
  t('expliqué par la température : le drapeau de GO est levé, celui de SP95 reste', !temp.aRapprocher.go && temp.aRapprocher.sp95 === true);
  const sonde = await F.chargerLivraisonsDocumentaires(construire([D({ ligne_id: 'L1', motif: 'sonde_jauge' })]), 'S', '2026-12-28', '2026-12-29');
  t('expliqué par la sonde : le drapeau reste', sonde.aRapprocher.go === true);
  const anom = await F.chargerLivraisonsDocumentaires(construire([D({ ligne_id: 'L1', type: 'anomalie_confirmee', motif: null, commentaire: 'incomplet' })]), 'S', '2026-12-28', '2026-12-29');
  t('anomalie confirmée : le drapeau reste', anom.aRapprocher.go === true);
  const annulee = await F.chargerLivraisonsDocumentaires(construire([D({ ligne_id: 'L1', motif: 'erreur_bl' }), D({ id: 'A1', ligne_id: 'L1', type: 'annulation', motif: null, annule_id: 'D1', commentaire: 'erreur', decide_le: '2026-12-28T11:00:00Z' })]), 'S', '2026-12-28', '2026-12-29');
  t('décision annulée : le drapeau revient', annulee.aRapprocher.go === true);
  const absente = await F.chargerLivraisonsDocumentaires(construire([], 'erreur'), 'S', '2026-12-28', '2026-12-29');
  t('fonction absente : comportement actuel, drapeau levé', absente.aRapprocher.go === true && absente.aRapprocher.sp95 === true);
  const jette = await F.chargerLivraisonsDocumentaires(construire([], 'jette'), 'S', '2026-12-28', '2026-12-29');
  t('exception sur la lecture : comportement actuel', jette.aRapprocher.go === true);
  t('les volumes documentaires ne changent pas (le BL n est pas corrigé)', sans.volumes.go === 10000 && anom.volumes.go === 10000 && temp.volumes.go === 10000, JSON.stringify(temp.volumes));
  return res;
}

function epreuvesPage(P, nom) {
  const res = []; const t = (n, c, d) => { if (nom) { if (!c) res.push(n); } else verifier(n, c, d); };
  const visite = (o) => ({ id: 'V1', lignes: [LIGNE], decisions: [], prenomsDecision: { E1: 'Employé A' }, decisionsDisponibles: true, ...o });
  const brut = P.blocDecisionLigneHTML(LIGNE, visite({}));
  t('ligne à rapprocher sans décision : les deux boutons', /data-rd="expliquer"/.test(brut) && /data-rd="anomalie"/.test(brut) && />Écart expliqué</.test(brut) && />Anomalie confirmée</.test(brut));
  t('renvoi « Corriger un relevé » avec la mention à l écran', /data-rd="corriger-releve"/.test(brut) && /Erreur de jaugeage \? Corrigez le relevé/.test(brut) && /reste à rapprocher tant qu'une décision n'est pas prise/.test(brut));
  t('table absente : aucun bouton, aucun message d échec', P.blocDecisionLigneHTML(LIGNE, visite({ decisionsDisponibles: false })) === '');
  t('ligne cohérente : aucun bouton', P.blocDecisionLigneHTML({ ...LIGNE, statut: 'coherente' }, visite({})) === '');
  t('ligne à compléter : aucun bouton', P.blocDecisionLigneHTML({ ...LIGNE, statut: 'a_completer' }, visite({})) === '');
  const decide = P.blocDecisionLigneHTML(LIGNE, visite({ decisions: [D({})] }));
  t('ligne décidée : texte de la décision signé', /Écart expliqué : sonde ou jauge \(Employé A, 28\/12\)/.test(decide));
  t('ligne décidée : le constat d origine est conservé à l écran avec le seuil', /Constat d'origine conservé : à rapprocher/.test(decide) && /pour un seuil de 2 %/.test(decide), decide);
  t('ligne décidée : plus de boutons de décision, une correction par nouvelle décision', !/data-rd="expliquer"/.test(decide) && /data-rd="annuler"/.test(decide) && />Corriger cette décision</.test(decide));
  const hist = P.blocDecisionLigneHTML(LIGNE, visite({ decisions: [D({}), D({ id: 'A1', type: 'annulation', motif: null, annule_id: 'D1', commentaire: 'erreur de saisie', decide_le: '2026-12-28T11:00:00Z' })] }));
  t('décision annulée : les boutons reviennent', /data-rd="expliquer"/.test(hist));
  const anom = P.blocDecisionLigneHTML(LIGNE, visite({ decisions: [D({ type: 'anomalie_confirmee', motif: null, commentaire: 'camion incomplet' })] }));
  t('anomalie confirmée : commentaire affiché', /Anomalie confirmée : livraison incomplète/.test(anom) && /camion incomplet/.test(anom));
  const xss = P.blocDecisionLigneHTML(LIGNE, visite({ decisions: [D({ motif: 'autre', commentaire: '<img src=x onerror=1>' })] }));
  t('texte saisi échappé', !/<img/.test(xss));
  t('le badge vient de statutAfficheLigne (une seule voix)', P.statutAfficheLigne(LIGNE, visite({ decisions: [D({})] })).texte === 'Écart expliqué' && P.statutAfficheLigne(LIGNE, visite({})).texte === 'À rapprocher');
  return res;
}

function controlerMigration(sql, retour, nom) {
  const res = []; const t = (n, c) => { if (nom) { if (!c) res.push(n); } else verifier(n, c); };
  const nue = sql.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
  const SIGS = ['reception_decider_ecart\\(uuid,\\s*text,\\s*text,\\s*text,\\s*text\\)', 'reception_annuler_decision\\(uuid,\\s*text,\\s*text\\)', 'reception_decisions_lire\\(uuid\\[\\]\\)'];
  t('migration : aucune fonction SECURITY DEFINER', !/security\s+definer/i.test(nue));
  t('migration : trois fonctions SECURITY INVOKER', (nue.match(/security\s+invoker/gi) || []).length === 3);
  t('migration : search_path épinglé sur les trois fonctions', (nue.match(/set\s+search_path\s*=\s*public,\s*pg_temp/gi) || []).length === 3);
  t('migration : RLS activée et forcée', /enable\s+row\s+level\s+security/i.test(nue) && /force\s+row\s+level\s+security/i.test(nue));
  t('migration : tout retiré à anon, public, authenticated, service_role sur la table', /revoke\s+all\s+on\s+public\.carburant_reception_decisions\s+from\s+anon,\s*public,\s*authenticated,\s*service_role/i.test(nue));
  t('migration : seuls select et insert sont rendus', /grant\s+select,\s*insert\s+on\s+public\.carburant_reception_decisions\s+to\s+authenticated,\s*service_role/i.test(nue) && !/grant\s+[^;]*\b(update|delete|truncate|all)\b[^;]*on\s+public\.carburant_reception_decisions/i.test(nue));
  t('migration : aucune politique update, delete ni all', !/create\s+policy[^;]*for\s+(update|delete|all)\b/i.test(nue));
  t('migration : politiques aux noms propres à la table', ['compte_actif', 'lecture_site', 'insertion_gestion'].every(n => new RegExp('create\\s+policy\\s+reception_ecart_decisions_' + n + '\\b', 'i').test(nue)) && !/create\s+policy\s+(compte_actif_obligatoire|lecture_meme_site|insertion_gestion_meme_site)\b/i.test(nue));
  t('migration : insertion réservée à manager et gérant, lue côté serveur (le pompiste ne décide pas)', /create\s+policy\s+reception_ecart_decisions_insertion_gestion[\s\S]*?\(select\s+current_employee_role\(\)\)\s*=\s*any\s*\(array\['manager',\s*'gerant'\]\)/i.test(nue));
  t('migration : les deux fonctions d écriture vérifient le rôle', (nue.match(/not\s*\(current_employee_role\(\)\s*=\s*any\s*\(array\['manager',\s*'gerant'\]\)\)/gi) || []).length === 2);
  t('migration : lecture ouverte au site et au créateur autorisé', /je_suis_createur\(\)/.test(nue) && /acces_createur_autorise\s*=\s*true/.test(nue) && /site\s*=\s*\(select\s+current_employee_site_id\(\)\)/i.test(nue));
  t('migration : revoke explicite des trois fonctions, anon nommé', SIGS.every(sig => new RegExp('revoke\\s+all\\s+on\\s+function\\s+public\\.' + sig + '\\s+from\\s+public,\\s*anon,\\s*authenticated,\\s*service_role', 'i').test(nue)));
  t('migration : execute rendu à authenticated seul', SIGS.every(sig => new RegExp('grant\\s+execute\\s+on\\s+function\\s+public\\.' + sig + '\\s+to\\s+authenticated;', 'i').test(nue)) && !/grant\s+execute[^;]*(\banon\b|\bto\s+public\b)/i.test(nue));
  t('migration : auth.uid() vérifié dans les trois fonctions', (nue.match(/auth\.uid\(\)\s+is\s+null/gi) || []).length === 3);
  t('migration : seule une ligne à rapprocher se décide, sous verrou', /statut\s+is\s+distinct\s+from\s+'a_rapprocher'/i.test(nue) && /for\s+update/i.test(nue));
  t('migration : une seule décision en vigueur par ligne', /raise\s+exception\s+'deja_decidee/i.test(nue));
  t('migration : le constat est copié par la fonction, jamais fourni par l appelant', /jsonb_build_object\(/i.test(nue) && !/p_constat/i.test(nue));
  t('migration : précision pour autre, commentaire pour anomalie et annulation', /raise\s+exception\s+'precision_requise/i.test(nue) && /raise\s+exception\s+'commentaire_requis/i.test(nue) && /raise\s+exception\s+'motif_requis/i.test(nue));
  t('migration : motifs limités, « erreur de jaugeage » absent', /motif\s+in\s*\(\s*'sonde_jauge',\s*'temperature',\s*'erreur_bl',\s*'autre'\s*\)/i.test(nue) && !/erreur_jaugeage/i.test(nue));
  t('migration : une seule annulation par décision', /create\s+unique\s+index[^;]*carburant_reception_decisions_annulation_uq[^;]*\(annule_id\)\s+where\s+annule_id\s+is\s+not\s+null/i.test(nue));
  t('migration : aucune écriture dans les tables de réception existantes', !/\b(insert\s+into|update|delete\s+from|alter\s+table|create\s+trigger)\s+(public\.)?carburant_reception_(visites|visite_lignes|mesures|anomalies)\b/i.test(nue));
  t('migration : aucune cascade', !/on\s+delete\s+cascade/i.test(nue));
  const rn = retour.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
  t('retour : refuse de s exécuter si la table n est pas vide', /raise\s+exception/i.test(rn) && /exists\s*\(select\s+1\s+from\s+public\.carburant_reception_decisions\)/i.test(rn));
  t('retour : supprime les trois fonctions puis la table', /drop\s+function\s+if\s+exists\s+public\.reception_decider_ecart/i.test(rn) && /drop\s+function\s+if\s+exists\s+public\.reception_annuler_decision/i.test(rn) && /drop\s+function\s+if\s+exists\s+public\.reception_decisions_lire/i.test(rn) && /drop\s+table\s+if\s+exists\s+public\.carburant_reception_decisions/i.test(rn));
  return res;
}

function controlerCablage() {
  const rec = lire('NEXUS-Carburant-Reception-v1.html');
  verifier('Pilotage : page réservée à la gestion (garde sans option créateur)', /nexusRequireGestion\(employee\)/.test(PAGE));
  verifier('Réception (écran du pompiste) : aucune décision possible', !/data-rd=|reception_decider_ecart|reception_annuler_decision/.test(rec));
  verifier('Pilotage : « Lecture NEXUS » et « Dernière livraison » passent par statutAfficheLigne', /function qualiteReceptionDuJour[\s\S]{0,1200}statutAfficheLigne/.test(PAGE) && /function ligneLectureRapprochement[\s\S]{0,2000}statutAfficheLigne/.test(PAGE));
  verifier('Pilotage : aucune écriture directe dans la table de décisions', !/from\('carburant_reception_decisions'\)/.test(PAGE));
  const zone = PAGE.slice(PAGE.indexOf('function statutAfficheLigne'), PAGE.indexOf('async function chargerEtRendreQualiteReceptions'));
  verifier('Pilotage : l écran ne recalcule pas le seuil ni le statut', !/seuil_ecart_mesure_pct|SEUIL_ECART/.test(zone) && !/\.statut\s*=[^=]/.test(zone));
  const coh = lire('nexus-carburants-p0-coherence-ui.js');
  verifier('sous-titre « à rapprocher » : décisions lues, règle du moteur de réception', /reception_decisions_lire/.test(coh) && /decisionEnVigueur/.test(coh));
  for (const page of ['NEXUS-Carburant-Reception-v1.html', 'NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Parametres-Station-v1.html', 'NEXUS-Brief-v1.html']) {
    verifier(page + ' : moteur de réception chargé avec sa version', /nexus-reception-moteur\.js\?v=[^"']+/.test(lire(page)));
  }
  const q = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json')).migrations['20261228170000'];
  verifier('qualification : déclarée, additive, mesure de Guardian reportée sur le blob du fichier', q && q.etat === 'additive_compatible_avant_code' && /retour_carburant_reception_decisions/.test(q.procedure || '') && /Guardian/.test(q.valide_par || '') && q.mesure && q.mesure.blob_migration === require('child_process').execFileSync('git', ['hash-object', MIG], { cwd: RACINE, encoding: 'utf8' }).trim());
  verifier('cibles tactiles de 44 px et jetons du thème (aucune couleur écrite en dur dans le bloc de décision)', /\.rd-choix\{[^}]*min-height:44px/.test(PAGE) && /\.rd-champ\{[^}]*min-height:44px/.test(PAGE) && !/\.rd-[a-z]+\{[^}]*#[0-9a-fA-F]{3,6}/.test(PAGE));
  verifier('page gelée de l inventaire non touchée', !/carburant_reception_decisions/.test(lire('NEXUS-Inventaire-Manager-v1.html')));
}

const mig = lire(MIG), ret = lire(RET);

(async () => {
  const M0 = chargerMoteur();
  epreuvesMoteur(M0, null);
  await epreuvesDonnees(chargerDonnees(), null);
  await epreuvesFixes(chargerFixes(null, M0), null);
  epreuvesPage(chargerPage(M0), null);
  controlerMigration(mig, ret, null);
  controlerCablage();

  const mutants = [
    ['moteur : les annulations sont ignorées', 'moteur', s => muter(s, `const annulees = new Set(liste.filter(d => d && d.type === 'annulation' && d.annule_id).map(d => d.annule_id));`, `const annulees = new Set();`)],
    ['moteur : « sonde ou jauge » lève le drapeau', 'moteur', s => muter(s, `const MOTIFS_QUI_LEVENT_LE_DRAPEAU = ['temperature', 'erreur_bl', 'autre'];`, `const MOTIFS_QUI_LEVENT_LE_DRAPEAU = ['sonde_jauge', 'temperature', 'erreur_bl', 'autre'];`)],
    ['moteur : l anomalie confirmée lève le drapeau', 'moteur', s => muter(s, `return !(d.type === 'ecart_explique' && MOTIFS_QUI_LEVENT_LE_DRAPEAU.includes(d.motif));`, `return false;`)],
    ['moteur : « autre » accepté sans précision', 'moteur', s => muter(s, `if (s.motif === 'autre' && !com) return`, `if (false) return`)],
    ['moteur : anomalie confirmée sans commentaire', 'moteur', s => muter(s, `if (!com) return { ok: false, code: 'commentaire_requis'`, `if (false) return { ok: false, code: 'commentaire_requis'`)],
    ['moteur : « erreur de jaugeage » devient un motif', 'moteur', s => muter(s, `const MOTIFS_QUI_LEVENT_LE_DRAPEAU`, `MOTIFS_DECISION_ECART.erreur_jaugeage = 'erreur de jaugeage'; const MOTIFS_QUI_LEVENT_LE_DRAPEAU`)],
    ['moteur : une décision s applique à une ligne cohérente', 'moteur', s => muter(s, `const d = (ligne && ligne.statut === 'a_rapprocher') ? decisionEnVigueur(decisions) : null;`, `const d = ligne ? decisionEnVigueur(decisions) : null;`)],
    ['moteur : l annulation sans motif est acceptée', 'moteur', s => muter(s, `if (m.length < LONGUEUR_MIN_MOTIF_ANNULATION) return`, `if (false) return`)],
    ['moteur : la date disparaît du texte de décision', 'moteur', s => muter(s, `const qui = [prenomAuteur ? String(prenomAuteur) : '', formaterJourMois(decision.decide_le)].filter(Boolean).join(', ');`, `const qui = [prenomAuteur ? String(prenomAuteur) : ''].filter(Boolean).join(', ');`)],
    ['moteur : le constat d origine est perdu', 'moteur', s => muter(s, `return { code: 'ecart_explique', texte: 'Écart expliqué', niveau: 'ok', decision: d, decide: true, constatOrigine: base.texte,`, `return { code: 'ecart_explique', texte: 'Écart expliqué', niveau: 'ok', decision: d, decide: true, constatOrigine: '',`)],
    ['moteur : le seuil par défaut change', 'moteur', s => muter(s, `const SEUIL_ECART_MESURE_PCT_DEFAUT = 2;`, `const SEUIL_ECART_MESURE_PCT_DEFAUT = 3;`)],
    ['données : l erreur de lecture est prise pour une lecture réussie', 'donnees', s => muter(s, `if (!r || r.error || !Array.isArray(r.data)) return vide;`, `if (!r) return vide;`)],
    ['données : le motif n est plus transmis', 'donnees', s => muter(s, `p_motif: saisie.motif || null,`, `p_motif: null,`)],
    ['données : l exception de lecture n est plus rattrapée', 'donnees', s => muter(s, `    } catch (e) { return vide; }`, `    } finally { }`)],
    ['drapeau : toujours levé par une décision', 'fixes', s => muter(s, `return M.ligneGardeLeDrapeau(ligne, M.decisionsDeLaLigne(decisions, ligne.id));`, `return false;`)],
    ['drapeau : les décisions ne sont plus lues', 'fixes', s => muter(s, `decisionsReception = resultats[2] || [];`, `decisionsReception = [];`)],
    ['drapeau : la lecture échoue sans repli', 'fixes', s => muter(s, `      if (!r || r.error || !Array.isArray(r.data)) return [];\n      return r.data;\n    } catch (e) { return []; }`, `      return r.data;\n    } finally { }`)],
    ['page : boutons montrés quand la table est absente', 'page', s => muter(s, `!visite.decisionsDisponibles || `, ``)],
    ['page : boutons montrés sur une ligne non à rapprocher', 'page', s => muter(s, ` || ligne.statut !== 'a_rapprocher') return '';`, `) return '';`)],
    ['page : la mention du renvoi disparaît', 'page', s => muter(s, `la ligne de réception reste à rapprocher tant qu'une décision n'est pas prise.`, `.`)],
    ['page : le texte n est plus échappé', 'page', s => muter(s, `\${echapperTexte(sa.detail)}`, `\${sa.detail}`)],
    ['sql : SECURITY INVOKER devient DEFINER', 'sql', s => s.replace(/security invoker/g, 'security definer')],
    ['sql : le rôle n est plus vérifié dans decider', 'sql', s => muter(s, `if v_site is null or current_employee_role() is null or not (current_employee_role() = any (array['manager', 'gerant'])) then\n    raise exception 'droit_refuse : la decision est reservee`, `if v_site is null then\n    raise exception 'droit_refuse : la decision est reservee`)],
    ['sql : anon retrouve le droit d exécuter', 'sql', s => muter(s, `grant execute on function public.reception_decisions_lire(uuid[]) to authenticated;`, `grant execute on function public.reception_decisions_lire(uuid[]) to authenticated, anon;`)],
    ['sql : le droit update est rendu', 'sql', s => muter(s, `grant select, insert on public.carburant_reception_decisions to authenticated, service_role;`, `grant select, insert, update on public.carburant_reception_decisions to authenticated, service_role;`)],
    ['sql : l insertion directe n exige plus le rôle', 'sql', s => muter(s, `\n    and (select current_employee_role()) = any (array['manager', 'gerant']));`, `);`)],
    ['sql : une ligne non à rapprocher peut se décider', 'sql', s => muter(s, `if v_l.statut is distinct from 'a_rapprocher' then`, `if false then`)],
    ['sql : une décision modifie le statut de la ligne de réception', 'sql', s => s + `\nupdate public.carburant_reception_visite_lignes set statut = 'coherente';\n`],
    ['sql : cascade à la suppression', 'sql', s => muter(s, `references public.carburant_reception_visite_lignes(id)`, `references public.carburant_reception_visite_lignes(id) on delete cascade`)],
    ['sql : un nom de politique générique revient', 'sql', s => s.replace(/reception_ecart_decisions_compte_actif/g, 'compte_actif_obligatoire')],
    ['retour : ne refuse plus de supprimer une table pleine', 'retour', null],
  ];
  let survivants = 0;
  for (const [nom, cible, f] of mutants) {
    let rouges;
    try {
    if (cible === 'moteur') rouges = epreuvesMoteur(chargerMoteur(f), nom);
    else if (cible === 'donnees') rouges = await epreuvesDonnees(chargerDonnees(f), nom);
    else if (cible === 'fixes') rouges = await epreuvesFixes(chargerFixes(f, M0), nom);
    else if (cible === 'page') rouges = epreuvesPage(chargerPage(M0, f), nom);
    else if (cible === 'sql') rouges = controlerMigration(f(mig), ret, nom);
    else rouges = controlerMigration(mig, ret.replace(/raise exception/g, 'raise notice'), nom);
    } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; rouges = ['exception : ' + e.message]; }
    if (!rouges || !rouges.length) { survivants++; ko++; console.error('ECHEC : mutant survivant : ' + nom); } else ok++;
  }
  console.log(ok + ' contrôles réussis, ' + ko + ' échec(s)' + (survivants ? ' (dont ' + survivants + ' mutant(s) survivant(s))' : ''));
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
