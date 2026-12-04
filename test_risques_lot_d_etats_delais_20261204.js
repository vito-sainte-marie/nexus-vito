// Brief v4 lot D — règle des quatre états et délais « sans mesure récente » (décisions du gérant, 04/12/2026).
// Deux faces : le moteur navigateur (lecture) et la migration serveur (écriture, prouvée sur Test par
// outils/preuves/risques_lot_d_etats_delais.sql). Identité des paramètres client/serveur gardée ici ;
// chaque garde est éprouvée sur une copie mutée (le mutant doit la rougir).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MIG = 'supabase/migrations/20261204150000_risques_lot_d_etats_et_delais.sql';
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
const ok = (m) => { n++; console.log('OK — ' + m); };

function chargerMoteur(src) {
  const ctx = { console };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.NexusRisques;
}

// ── Contrôles du moteur : retournent la liste des écarts constatés ──
function controlerMoteur(src) {
  const ecarts = [];
  const attendre = (nom, cond) => { try { if (!cond()) ecarts.push(nom); } catch (e) { ecarts.push(nom + ' (' + e.message + ')'); } };
  const R = chargerMoteur(src);
  const maintenant = '2026-12-10T12:00:00Z';
  const jours = (k) => new Date(Date.parse(maintenant) - k * 86400000).toISOString();
  const lire = (s) => R.qualifierSignalPourLecture(s, maintenant);
  const base = (o) => Object.assign({ niveau: 'exposition', preuve: {}, statut: 'surveille', statut_risque: 'actif', etat_observation: 'cause_presente' }, o);

  attendre('délais caisse/FDJ/carburant = 3', () => ['caisse', 'fdj', 'carburant'].every((d) => R.delaiSansMesureJours(d, {}) === 3));
  attendre('délai marge = 45', () => R.delaiSansMesureJours('marge', {}) === 45);
  attendre('inventaire = 2 x délai produit, min 3 (0->3, 7->14, 21->42)', () =>
    [0, 7, 21].map((d) => R.delaiSansMesureJours('inventaire', { delai_max_jours_sans_controle: d })).join() === '3,14,42');
  attendre('inventaire sans délai propre : standard 14', () => R.delaiSansMesureJours('inventaire', {}) === 14);
  attendre('équipe : aucun délai', () => R.delaiSansMesureJours('equipe', {}) === null);
  attendre('seuils : 10 caisse et FDJ, 2 ailleurs', () => R.seuilMesuresConsecutives('caisse') === 10 && R.seuilMesuresConsecutives('fdj') === 10
    && ['marge', 'inventaire', 'carburant'].every((d) => R.seuilMesuresConsecutives(d) === 2));
  attendre('libellés : actif / à vérifier x2 / résolu / sans mesure récente', () => {
    const L = R.LABEL_STATUT_RISQUE;
    return L.actif === 'Actif' && L.en_traitement === 'À vérifier' && L.sous_surveillance === 'À vérifier'
      && L.resolu === 'Résolu' && L.non_evalue === 'Sans mesure récente';
  });
  attendre('clés de statut inchangées', () => R.STATUTS_RISQUE.join() === 'actif,en_traitement,sous_surveillance,non_evalue,resolu');
  attendre('à vérifier précise ce qui manque (action sans preuve / une mesure)', () =>
    /sans preuve/.test(lire(base({ statut_risque: 'en_traitement', domaine: 'caisse', observation_le: jours(1) })).precisionStatut)
    && /Une mesure/.test(lire(base({ statut_risque: 'sous_surveillance', domaine: 'caisse', observation_le: jours(1) })).precisionStatut));
  attendre('caisse à 2 jours : actif ; à 4 jours : sans mesure récente', () =>
    lire(base({ domaine: 'caisse', observation_le: jours(2) })).statut === 'actif'
    && lire(base({ domaine: 'caisse', observation_le: jours(4) })).statut === 'non_evalue');
  attendre('marge : délai compté depuis la fin de période (40 j ok, 50 j sans mesure)', () =>
    lire(base({ domaine: 'marge', observation_le: jours(1), preuve: { periode_fin: jours(40).slice(0, 10) } })).statut === 'actif'
    && lire(base({ domaine: 'marge', observation_le: jours(1), preuve: { periode_fin: jours(50).slice(0, 10) } })).statut === 'non_evalue');
  attendre('inventaire faible rotation : 40 j actif, 44 j sans mesure', () =>
    lire(base({ domaine: 'inventaire', observation_le: jours(40), preuve: { delai_max_jours_sans_controle: 21 } })).statut === 'actif'
    && lire(base({ domaine: 'inventaire', observation_le: jours(44), preuve: { delai_max_jours_sans_controle: 21 } })).statut === 'non_evalue');
  attendre('équipe : jamais sans mesure récente, quel que soit l\'âge', () =>
    lire(base({ domaine: 'equipe', observation_le: jours(400) })).statut === 'actif');
  attendre('un signal résolu ne devient jamais sans mesure récente (l\'absence ne résout ni ne rouvre)', () =>
    lire(base({ domaine: 'caisse', statut: 'resolu', statut_risque: 'resolu', observation_le: jours(30) })).statut === 'resolu');
  attendre('absence de mesure : jamais lue comme résolue', () =>
    lire(base({ domaine: 'caisse', etat_observation: 'mesure_absente', statut_risque: 'non_evalue', observation_le: jours(1) })).statut !== 'resolu');
  attendre('résolu par mesure vs par décision du manager : deux libellés distincts', () => {
    const a = lire(base({ domaine: 'fdj', statut: 'resolu', statut_risque: 'resolu', resolution_mode: 'mesure', observation_le: jours(1) }));
    const b = lire(base({ domaine: 'fdj', statut: 'resolu', statut_risque: 'resolu', resolution_mode: 'decision_manager', observation_le: jours(1) }));
    return a.labelResolution === 'Résolu par mesure' && b.labelResolution === 'Résolu par décision du manager' && a.resolution === 'mesure' && b.resolution === 'decision_manager';
  });
  attendre('résolu sans mode connu (ancien signal) : libellé neutre « Résolu »', () =>
    lire(base({ domaine: 'fdj', statut: 'resolu', statut_risque: 'resolu', observation_le: jours(1) })).labelResolution === 'Résolu');
  return ecarts;
}

// ── Contrôles de la migration serveur ──
function controlerMigration(sql) {
  const ecarts = [];
  const exige = (nom, re) => { if (!re.test(sql)) ecarts.push(nom); };
  exige('seuil par domaine : 10 caisse/FDJ, 2 sinon', /when p_domaine in \('caisse', 'fdj'\) then public\.risque_seuil_conformes_consecutifs\(\) else 2 end/);
  exige('délais 3/3/3/45', /when 'caisse' then 3\s+when 'fdj' then 3\s+when 'carburant' then 3\s+when 'marge' then 45/);
  exige('inventaire = 2 x délai produit, min 3, défaut 7', /greatest\(3, 2 \* coalesce\(nullif\(p_preuve->>'delai_max_jours_sans_controle', ''\)::int, 7\)\)/);
  exige('équipe et autres : pas de délai', /else null end/);
  exige('une mesure par jour de station (dates distinctes)', /v_exist\.derniere_mesure_conforme_jour is distinct from v_jour then v_nb := v_nb \+ 1/);
  exige('une cause observée remet le compteur à zéro', /elsif v_cause then\s+v_nb := 0;/);
  exige('résolution par mesure : seuil atteint sur une normale observée', /v_resout := v_etat = 'normale_observee' and v_exist\.statut <> 'resolu' and v_nb >= v_seuil;/);
  exige('FDJ : un écart ouvert empêche la résolution par mesure', /if v_ecarts > 0 then v_resout := false; end if;/);
  exige('l\'absence de mesure ne touche pas le compteur (aucune branche sur mesure_absente)', /absence de mesure,\s+-- données insuffisantes et amélioration ne le font ni avancer ni reculer/);
  exige('l\'absence de mesure conserve le statut du signal existant', /when v_etat = 'mesure_absente' then coalesce\(v_exist\.statut_risque, 'non_evalue'\)/);
  exige('données insuffisantes conservent à vérifier', /when v_etat in \('donnees_insuffisantes', 'amelioration'\) and v_exist\.statut_risque in \('en_traitement', 'sous_surveillance'\)/);
  exige('une mesure sous le seuil = à vérifier (sous_surveillance), en_traitement conservé', /when v_etat = 'normale_observee' then\s+case when v_exist\.statut_risque = 'en_traitement' then 'en_traitement' else 'sous_surveillance' end/);
  exige('trace « résolu par mesure » ajoutée', /'resolution_par_mesure', 'resolution', 'mesure'/);
  exige('résolution marquée mesure', /resolution_mode = case when v_resout then 'mesure'/);
  exige('sans mesure récente : balayage des signaux non résolus hors équipe', /t\.statut <> 'resolu'[\s\S]*?v_delai := public\.risque_delai_sans_mesure_jours\(r\.domaine, r\.preuve\);\s+continue when v_delai is null;/);
  exige('sans mesure récente : trace ajoutée, niveau conservé', /'action', 'sans_mesure_recente'/);
  exige('marge : délai depuis la fin de période', /r\.domaine = 'marge' and coalesce\(r\.preuve->>'periode_fin'/);
  exige('résolution manuelle réservée à la FDJ', /if v_exist\.domaine <> 'fdj' then\s+raise exception 'risque_traiter : la résolution par décision du manager n''existe que pour la FDJ/);
  exige('résolution manuelle tracée décision du manager', /resolution_mode = case when p_action = 'resoudre' then 'decision_manager'/);
  exige('trace manuelle distincte', /jsonb_build_object\('verification', v_preuve, 'resolution', 'decision_manager'\)/);
  exige('aucun droit pour anon', /revoke all on function public\.risque_delai_sans_mesure_jours\(text, jsonb\) from anon;/);
  exige('statuts : aucun CHECK de statut_risque modifié', /resolution_mode in \('mesure', 'decision_manager'\)/);
  if (/grant execute on function public\.risque_(seuil_mesures_consecutives|delai_sans_mesure_jours|jour_station|fdj_ecarts_ouverts)/.test(sql)) ecarts.push('fonction d\'aide accordée à authenticated');
  exige('fonctions d\'aide fermées à authenticated', /revoke all on function public\.risque_fdj_ecarts_ouverts\(text, text, date\) from authenticated;/);
  if (/when 'equipe' then/.test(sql)) ecarts.push('équipe : aucun délai');
  if (/nexus_risk_signals_statut_risque_check/.test(sql)) ecarts.push('le CHECK de statut_risque ne doit pas être touché');
  if (/\bdelete\s+from\s+public\.nexus_risk_signals/i.test(sql)) ecarts.push('aucune suppression de signal');
  return ecarts;
}

const moteurSrc = lire('nexus-risques-moteur.js');
const migSrc = lire(MIG);

// 1. Les deux faces sont propres sur le code livré.
assert.deepStrictEqual(controlerMoteur(moteurSrc), [], 'moteur : écarts sur le code livré');
ok('moteur : états, délais, libellés et résolutions distinguées conformes');
assert.deepStrictEqual(controlerMigration(migSrc), [], 'migration : écarts sur le code livré');
ok('migration : règle serveur conforme (compteur, seuils, délais, traces, droits)');

// 2. Identité client / serveur des paramètres.
{
  const R = chargerMoteur(moteurSrc);
  const get = (re) => { const m = migSrc.match(re); assert.ok(m, 'introuvable : ' + re); return m; };
  const d = get(/when 'caisse' then (\d+)\s+when 'fdj' then (\d+)\s+when 'carburant' then (\d+)\s+when 'marge' then (\d+)/);
  assert.deepStrictEqual([R.DELAIS_SANS_MESURE_JOURS.caisse, R.DELAIS_SANS_MESURE_JOURS.fdj, R.DELAIS_SANS_MESURE_JOURS.carburant, R.DELAIS_SANS_MESURE_JOURS.marge],
    [1, 2, 3, 4].map((i) => Number(d[i])), 'délais client ≠ serveur');
  const i = get(/greatest\((\d+), 2 \* coalesce\(nullif\(p_preuve->>'delai_max_jours_sans_controle', ''\)::int, (\d+)\)\)/);
  assert.strictEqual(R.delaiSansMesureJours('inventaire', {}), Math.max(Number(i[1]), 2 * Number(i[2])), 'inventaire client ≠ serveur');
  assert.strictEqual(R.delaiSansMesureJours('inventaire', { delai_max_jours_sans_controle: 0 }), Number(i[1]), 'minimum inventaire client ≠ serveur');
  const s = get(/else (\d+) end\s*\$\$/);
  assert.strictEqual(R.seuilMesuresConsecutives('marge'), Number(s[1]), 'seuil par défaut client ≠ serveur');
  assert.strictEqual(R.seuilMesuresConsecutives('caisse'), R.SEUIL_CONFORMES_CONSECUTIFS);
  ok('paramètres identiques client / serveur (délais, minimum inventaire, seuils)');
}

// 3. Le délai inventaire client suit le moteur Inventaire (3 / 14 / 42 depuis 0 / 7 / 21).
{
  const IM = (() => { const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(lire('nexus-inventaire-moteur.js'), ctx); return ctx.NexusInventaireMoteur; })();
  const R = chargerMoteur(moteurSrc);
  const attendu = { critique: 3, standard: 14, faible_rotation: 42 };
  Object.keys(attendu).forEach((f) => {
    const dm = IM.delaiMaxJours({ frequence_controle: f });
    assert.strictEqual(R.delaiSansMesureJours('inventaire', { delai_max_jours_sans_controle: dm }), attendu[f], f);
  });
  ok('inventaire : critique 0 -> 3 j, standard 7 -> 14 j, faible rotation 21 -> 42 j');
}

// 4. Mutants : chaque garde doit rougir quand on casse la règle.
const mutantsMoteur = [
  ['délai carburant 3 -> 7', (s) => s.replace('carburant: 3', 'carburant: 7')],
  ['délai marge 45 -> 30', (s) => s.replace('marge: 45', 'marge: 30')],
  ['minimum inventaire 3 -> 1', (s) => s.replace('DELAI_INVENTAIRE_MIN_JOURS = 3', 'DELAI_INVENTAIRE_MIN_JOURS = 1')],
  ['facteur inventaire 2 -> 1', (s) => s.replace('2 * propre', '1 * propre')],
  ['équipe reçoit un délai', (s) => s.replace('DELAIS_SANS_MESURE_JOURS = { caisse: 3,', 'DELAIS_SANS_MESURE_JOURS = { equipe: 3, caisse: 3,')],
  ['seuil caisse 10 -> 2', (s) => s.replace("domaine === 'caisse' || domaine === 'fdj' ? SEUIL_CONFORMES_CONSECUTIFS", "domaine === 'caisse' || domaine === 'fdj' ? 2")],
  ['libellé sans mesure récente perdu', (s) => s.replace("non_evalue: 'Sans mesure récente'", "non_evalue: 'À réévaluer'")],
  ['sous_surveillance sans libellé « à vérifier »', (s) => s.replace("sous_surveillance: 'À vérifier'", "sous_surveillance: 'Sous surveillance'")],
  ['dépassement du délai sans effet à la lecture', (s) => s.replace("if (!resolu && nonActualise && delai != null) statut = 'non_evalue';", '')],
  ['un résolu devient sans mesure récente', (s) => s.replace('if (!resolu && nonActualise && delai != null)', 'if (nonActualise && delai != null)')],
  ['résolution manuelle non distinguée', (s) => s.replace("decision_manager: 'Résolu par décision du manager'", "decision_manager: 'Résolu par mesure'")],
  ['marge : fin de période ignorée', (s) => s.replace("s.domaine === 'marge' && /^", "s.domaine === 'xx' && /^")],
];
mutantsMoteur.forEach(([nom, f]) => {
  const m = f(moteurSrc);
  assert.notStrictEqual(m, moteurSrc, 'mutant sans effet : ' + nom);
  assert.ok(controlerMoteur(m).length > 0, 'mutant moteur non détecté : ' + nom);
});
ok(mutantsMoteur.length + ' mutants du moteur rougissent la garde');

const mutantsMigration = [
  ['seuil 2 -> 1', (s) => s.replace('then public.risque_seuil_conformes_consecutifs() else 2 end', 'then public.risque_seuil_conformes_consecutifs() else 1 end')],
  ['caisse sous le seuil de 10', (s) => s.replace("when p_domaine in ('caisse', 'fdj') then public.risque_seuil_conformes_consecutifs()", "when p_domaine in ('fdj') then public.risque_seuil_conformes_consecutifs()")],
  ['délai carburant 3 -> 7', (s) => s.replace("when 'carburant' then 3", "when 'carburant' then 7")],
  ['délai marge 45 -> 30', (s) => s.replace("when 'marge' then 45", "when 'marge' then 30")],
  ['inventaire minimum 3 -> 1', (s) => s.replace('greatest(3, 2 *', 'greatest(1, 2 *')],
  ['équipe reçoit un délai', (s) => s.replace("when 'marge' then 45", "when 'marge' then 45\n    when 'equipe' then 3")],
  ['dates non distinctes (même jour compte deux fois)', (s) => s.replace('v_exist.derniere_mesure_conforme_jour is distinct from v_jour then v_nb := v_nb + 1', 'true then v_nb := v_nb + 1')],
  ['la cause ne remet plus à zéro', (s) => s.replace('elsif v_cause then\n        v_nb := 0;', 'elsif v_cause then\n        v_nb := v_nb;')],
  ['résolution dès une mesure', (s) => s.replace('and v_nb >= v_seuil;', 'and v_nb >= 1;')],
  ['résolution sur absence de mesure', (s) => s.replace("v_resout := v_etat = 'normale_observee' and", "v_resout := v_etat in ('normale_observee', 'mesure_absente') and")],
  ['FDJ : écart ouvert ignoré', (s) => s.replace('if v_ecarts > 0 then v_resout := false; end if;', '')],
  ['absence de mesure écrase le statut', (s) => s.replace("when v_etat = 'mesure_absente' then coalesce(v_exist.statut_risque, 'non_evalue')", "when v_etat = 'mesure_absente' then 'resolu'")],
  ['résolution par mesure non tracée comme telle', (s) => s.replace("'resolution_par_mesure', 'resolution', 'mesure'", "'resolution_par_mesure', 'resolution', 'decision_manager'")],
  ['résolution manuelle étendue à tous les domaines', (s) => s.replace("if v_exist.domaine <> 'fdj' then", "if false then")],
  ['résolution manuelle non distinguée', (s) => s.replace("when p_action = 'resoudre' then 'decision_manager'", "when p_action = 'resoudre' then 'mesure'")],
  ['balayage sans mesure récente retiré', (s) => s.replace("'action', 'sans_mesure_recente'", "'action', 'x'")],
  ['équipe sans exemption de balayage', (s) => s.replace('continue when v_delai is null;', '')],
  ['anon peut exécuter', (s) => s.replace('revoke all on function public.risque_delai_sans_mesure_jours(text, jsonb) from anon;', '')],
  ['aide FDJ rouverte à authenticated', (s) => s + '\ngrant execute on function public.risque_fdj_ecarts_ouverts(text, text, date) to authenticated;\n'],
  ['CHECK de statut modifié', (s) => s + '\nalter table public.nexus_risk_signals drop constraint nexus_risk_signals_statut_risque_check;\n'],
  ['suppression de signal', (s) => s + '\ndelete from public.nexus_risk_signals;\n'],
];
mutantsMigration.forEach(([nom, f]) => {
  const m = f(migSrc);
  assert.notStrictEqual(m, migSrc, 'mutant sans effet : ' + nom);
  assert.ok(controlerMigration(m).length > 0, 'mutant migration non détecté : ' + nom);
});
ok(mutantsMigration.length + ' mutants de la migration rougissent la garde');

// 5. La preuve serveur existe et couvre les cas décidés.
const preuve = lire('outils/preuves/risques_lot_d_etats_delais.sql');
['D1d', 'D3a', 'D3b', 'D4a', 'D4b', 'D5b', 'D5g', 'D5j', 'D6a', 'D6d', 'D6e', 'D7b'].forEach((c) => assert.ok(preuve.includes("'" + c + ' '), 'preuve SQL : cas ' + c + ' absent'));
ok('preuve SQL (outils/preuves/risques_lot_d_etats_delais.sql) : cas des quatre états, deux mesures, dix mesures, délais, absence, résolution manuelle');

console.log(`\n${n}/${n} épreuves passées.`);
