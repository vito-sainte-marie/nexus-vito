'use strict';
// DIR-4 (fiche docs/conception/dir4-prochaine-commande-fiche.md, v7, décisions du gérant du 30/12) : la carte « Prochaine commande ».
// Le moteur de commande ne change pas : les épreuves 1 à 3 le prouvent (empreintes figées de production 96be5579), puis chaque
// décision d'affichage (Q1 à Q14, cinq badges, marge, relevé corrigé, deux cas) a UNE épreuve et UN mutant (règle 12.10).
// Les mutants modifient le TEXTE lu sur disque (module d'affichage, chargeur, page), jamais le disque. Valeurs fictives, dates fixes,
// aucune horloge, aucune base, aucun réseau. Une épreuve rouge sans son mutant, ou un mutant vivant, fait échouer le fichier.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const lire = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const norm = s => String(s).replace(/[\u202f\u00a0]/g, ' ');
const MOTEUR = lire('nexus-carburant-commande-moteur.js'), AFF = lire('nexus-carburant-commande-affichage.js'), CORE = lire('nexus-carburant-commande-donnees-core.js'), P0 = lire('nexus-carburants-p0-fixes.js');
const PAGE = lire('NEXUS-Carburants-Pilotage-v1.html');
const charger = (src, nomGlobal) => { const sb = { console, Intl }; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(src, sb); return sb[nomGlobal]; };
const M = charger(MOTEUR, 'NexusCarburantCommandeMoteur');
const A = src => charger(src || AFF, 'NexusCarburantCommandeAffichage');
const eq = (a, b) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
const un = (s, a, b) => { assert.strictEqual(s.split(a).length, 2, 'ancre absente ou non unique : ' + a.slice(0, 70)); return s.replace(a, () => b); };

// Corps d'une fonction du moteur, par son nom.
function corps(src, nom) { const d = src.indexOf('function ' + nom + '('); assert.ok(d !== -1, nom); let j = src.indexOf('{', d) + 1, p = 1; while (p > 0) { if (src[j] === '{') p++; else if (src[j] === '}') p--; j++; } return src.slice(d, j); }
// Empreintes mesurées sur origin/production 96be5579 (le fichier du moteur n'est pas modifié par DIR-4).
const EMPREINTES = {
  fichier: 'd52c8aaa045db8ec6423e361e5bb043ddebabf0787fc708d18842c45613176fa', besoinCouvrantLivraisonSuivante: '298179eb5b06410c2554677f05f4678470088a6af95a93675762df7d4a66ce57', creneauAvantPont: '610fb23b7fc9a53e472cd55b4d53e72b0294ac6a7725299bd07fe556f513171e', ecartLivraisonOrdinaireMaxJours: 'cc93ce2bdf041264dafd4ed3bf94d05b683354952c771d4acdad1bce8cfb945f',
};

const CMD = (o) => Object.assign({ carburant: 'sp95', volumeL: 8000, livraisonPrevueLe: '2027-01-01', statut: 'validee', confirmeeLe: null }, o);
const AUJ = '2026-12-30';

// Cas B (valeurs fictives) : commande en cours prévue le 1er janvier (férié), mardi 29 décembre, dernier créneau avant le lundi 4 janvier.
const CAS_B = (m) => ({ etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [CMD({ statut: 'validee', livraisonPrevueLe: '2027-01-01' })] }, volumes: { sp95: 13000 }, dateEffective: '2026-12-29', livraisonISO: '2026-12-30', feries: ['2027-01-01'],
  pont: { anticipation: true, jourConseilleISO: '2026-12-29', livraisonConseilleeISO: '2026-12-30', livraisonDernierISO: '2026-12-31', livraisonApresPontISO: '2027-01-04', dernierJourCommandeISO: '2026-12-30' },
  motif: 'Commander maintenant évite de passer sous la réserve (marge estimée si vous attendez : 0.1 j).', comptees: { sp95: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 8000, livraisonPrevueLe: '2027-01-01' } } });
// Palier « commander » ou « sécurité » avec une commande de 8 000 L échue le 28/12 que le moteur compte (valeurs fictives).
const ECHUE_CARTE = (m, etat) => ({ etatGlobal: etat, volumes: { sp95: 13000 }, dateEffective: '2026-12-29', lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-28' })] }, comptees: { sp95: { comptee: true, motif: 'comptee', volumeL: 8000, livraisonPrevueLe: '2026-12-28' } }, aff: m.aff });
// COMMANDE-ECHUE : la même carte, la commande échue n'étant plus COMPTÉE par le moteur (motif reception_a_verifier).
const ECHUE_VERIF = (m, etat) => ({ ...ECHUE_CARTE(m, etat), comptees: { sp95: { comptee: false, motif: 'reception_a_verifier', volumeL: 8000, livraisonPrevueLe: '2026-12-28' } } });
// Deux cas d'une commande échue : le camion n'est pas passé (13 000 L à commander mardi 29/12) ou il est passé (rien à commander aujourd'hui).
const DEUX_ECHUE = (m, etat, echue) => ({ ...ECHUE_VERIF(m, etat), motif: 'Commander maintenant évite de passer sous la réserve (marge estimée si vous attendez : 0.1 j).', echue: echue || { avecEtat: 'a_anticiper', avecVol: null, avecJours: 3 } });
const BLOC_ECHUE = /<div class="cp-cmd" data-cp-deux-cas-echue-bloc>[\s\S]*?<div class="cp-cmd-note">[^<]*<\/div><\/div><\/div>/;
const EPREUVES = [
  // ---------- cadre : le moteur ne change pas ----------
  ['1. le moteur de commande est celui du lot COMMANDE-ECHUE : empreinte du fichier entier renouvelée (89ca7f33 avant), le détail des fonctions modifiées est figé dans test_commande_echue_20261231.js', (m) => { assert.strictEqual(sha(m.moteur), EMPREINTES.fichier); }, { moteur: MOTEUR }, (m) => ({ moteur: m.moteur + '\n// modifié' })],
  ['2. les empreintes de besoinCouvrantLivraisonSuivante, creneauAvantPont et ecartLivraisonOrdinaireMaxJours sont celles de production', (m) => {
    for (const n of ['besoinCouvrantLivraisonSuivante', 'creneauAvantPont', 'ecartLivraisonOrdinaireMaxJours']) assert.strictEqual(sha(corps(m.moteur, n)), EMPREINTES[n], n);
  }, { moteur: MOTEUR }, (m) => ({ moteur: un(m.moteur, 'function ecartLivraisonOrdinaireMaxJours(', 'function ecartLivraisonOrdinaireMaxJours(\n    /* mutant */ ') })],
  ['3. le chargeur garde la recommandation principale : la construction globale d\'origine est intacte et le second calcul n\'y entre pas', (m) => {
    assert.ok(m.core.includes('const global_ = M.construireEvaluationGlobale({ evaluationsParCarburant, config, capacitesDisponiblesL, viserCamionComplet });'));
    assert.ok(!/construireEvaluationGlobale\(\{ evaluationsParCarburant: [^}]*evaluationSansCommande/.test(m.core));
    assert.ok(m.core.includes('const commandeRecommandeeSansCommande = recommandationSansCommande('), 'la recommandation sans commande est une construction à part');
  }, { core: CORE }, (m) => ({ core: un(m.core, 'const global_ = M.construireEvaluationGlobale({ evaluationsParCarburant, config, capacitesDisponiblesL, viserCamionComplet });', 'const global_ = M.construireEvaluationGlobale({ evaluationsParCarburant: Object.assign({}, evaluationsParCarburant), config, capacitesDisponiblesL, viserCamionComplet });') })],

  // ---------- Commande en cours (Q1, Q2, Q6, Q9) ----------
  ['4. commande hors NEXUS en cours : volumes, livraison, origine et « Confirmation fournisseur à vérifier »', (m) => {
    const l = A(m.aff).ligneCommande(CMD({ statut: 'hors_nexus' }), { maintenantISO: AUJ });
    eq([l.volumes, l.livraison, l.origine, l.confirmation], ['SP95 8 000 L', 'Livraison prévue vendredi 1er janvier', 'Commande passée hors NEXUS', 'Confirmation fournisseur à vérifier']);
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "origine: cmd.statut === 'hors_nexus' ? 'Commande passée hors NEXUS' : 'Commande validée dans NEXUS'", "origine: 'Commande validée dans NEXUS'") })],
  ['5. Q2 : statut validee ou modifiee = « Confirmation fournisseur à vérifier » même validée dans NEXUS ; confirmee_fournisseur = « Confirmée par le fournisseur le 29/12 à 10:15 »', (m) => {
    const a = A(m.aff);
    for (const st of ['validee', 'modifiee']) assert.strictEqual(a.ligneCommande(CMD({ statut: st }), { maintenantISO: AUJ }).confirmation, 'Confirmation fournisseur à vérifier');
    const c = a.ligneCommande(CMD({ statut: 'confirmee_fournisseur', confirmeeLe: '2026-12-29T09:15:00Z' }), { maintenantISO: AUJ, fuseau: 'Europe/Paris' });
    assert.strictEqual(c.confirmation, 'Confirmée par le fournisseur le 29/12 à 10:15'); assert.ok(!/vérifier/.test(c.confirmation));
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "function estConfirmee(statut) { return statut === 'confirmee_fournisseur'; }", "function estConfirmee(statut) { return statut === 'confirmee_fournisseur' || statut === 'validee'; }") })],
  ['6. aucune commande en cours : aucun bloc', (m) => { assert.strictEqual(A(m.aff).blocCommandes({ lecture: { ok: true, lignes: [] }, maintenantISO: AUJ }).etat, 'vide'); }, { aff: AFF },
    (m) => ({ aff: un(m.aff, "if (!cmds.length) return { etat: 'vide', texte: null, lignes: [] };", "if (!cmds.length) return { etat: 'liste', texte: null, lignes: [] };") })],
  ['7. Q6 : lecture en échec = « Impossible de lire les commandes en cours. Réessayez. », jamais « aucune commande »', (m) => {
    const b = A(m.aff).blocCommandes({ lecture: { ok: false, lignes: [] }, maintenantISO: AUJ });
    assert.strictEqual(b.etat, 'erreur'); assert.strictEqual(b.texte, 'Impossible de lire les commandes en cours. Réessayez.');
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "if (!lecture || lecture.ok === false) return { etat: 'erreur', texte: TEXTE_ERREUR_LECTURE, lignes: [] };", "if (!lecture) return { etat: 'erreur', texte: TEXTE_ERREUR_LECTURE, lignes: [] };") })],
  ['8. date de livraison absente : « Livraison : date à préciser », aucune date inventée', (m) => {
    assert.strictEqual(A(m.aff).ligneCommande(CMD({ livraisonPrevueLe: null }), { maintenantISO: AUJ }).livraison, 'Livraison : date à préciser');
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "livraison = TEXTE_DATE_A_PRECISER;", "livraison = 'Livraison prévue ' + dateAvecJour(aujourdhui);") })],
  ['9. Q1 : deux carburants, et deux commandes pour un même carburant : toutes les lignes ; la plus récente est comptée, l\'autre « Non comptée : ... »', (m) => {
    const b = A(m.aff).blocCommandes({ lecture: { ok: true, lignes: [CMD({ carburant: 'go', volumeL: 12000 }), CMD({ volumeL: 8000 }), CMD({ volumeL: 3000, livraisonPrevueLe: '2026-12-31' })] }, maintenantISO: AUJ,
      comptees: { sp95: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 8000, livraisonPrevueLe: '2027-01-01' } }, livraisonsScenario: { sp95: '2026-12-31' } });
    assert.strictEqual(b.lignes.length, 3); eq(b.lignes.map(l => l.comptee), [true, true, false]);
    assert.strictEqual(b.lignes[1].marque, 'Comptée pour les livraisons à partir du 1er janvier');
    assert.strictEqual(b.lignes[2].marque, 'Non comptée : le calcul ne retient que la commande la plus récente de chaque carburant.');
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "var cmds = lecture.lignes || [];", "var cmds = (lecture.lignes || []).filter(function (c, i, t) { return t.findIndex(function (x) { return x.carburant === c.carburant; }) === i; });") })],
  ['10. Q9 : livraison passée, réception non enregistrée : texte exact, jamais « non livrée », la commande reste visible', (m) => {
    const b = A(m.aff).blocCommandes({ lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-28' })] }, maintenantISO: AUJ });
    assert.strictEqual(b.lignes.length, 1); assert.strictEqual(b.lignes[0].livraison, 'Livraison prévue le 28/12 · Réception à vérifier'); assert.ok(!/non livr/i.test(JSON.stringify(b)));
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "' · Réception à vérifier'", "' · Non livrée'") })],

  // ---------- phrases de la commande comptée (Q13) ----------
  ['11. Q13 (version 8) : jamais « arrivent le » (la date prévue est dans la ligne « Livraison prévue »), et dire si le volume est compté pour la livraison étudiée (exemple de Guardian)', (m) => {
    const a = A(m.aff);
    assert.strictEqual(a.phraseCommandeComptee({ comptee: false, motif: 'livraison_apres_scenario', volumeL: 8000, livraisonPrevueLe: '2027-01-01' }, 'sp95', '2026-12-31'), 'Ces 8 000 L ne sont pas comptés pour la livraison du 31 décembre.');
    assert.strictEqual(a.phraseCommandeComptee({ comptee: true, motif: 'comptee', volumeL: 8000, livraisonPrevueLe: '2026-12-30' }, 'sp95', '2026-12-30'), 'Ces 8 000 L sont comptés pour la livraison du 30 décembre.');
    assert.strictEqual(a.phraseCommandeComptee({ comptee: false, motif: 'date_inconnue', volumeL: 8000 }, 'sp95', '2026-12-30'), "Commande de 8 000 L de SP95 sans date de livraison : elle n'est pas comptée dans le calcul. Indiquez sa date de livraison prévue.");
    assert.ok(!/arrive/i.test(AFF));
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "' ne sont pas comptés pour la livraison du '", "' arrivent, non comptés pour la livraison du '") })],

  // ---------- marge (section 4.4) ----------
  ['12. marge : carburant suspendu (niveau non_calculable) ou état de confirmation « calcul impossible » : marge masquée, même au-dessus de 30 jours ou sans consommation', (m) => {
    const a = A(m.aff);
    for (const marge of [6.4, 4312, null]) {
      eq({ ...a.margeAffichee({ etat: 'confortable', niveauConfiance: 'non_calculable', etatConfirmation: 'proposition_a_confirmer', margeJours: marge }) }, { type: 'masquee', texte: 'Marge non affichée : calcul suspendu.' });
      assert.strictEqual(a.margeAffichee({ etat: 'securite', niveauConfiance: 'fiable', etatConfirmation: 'calcul_impossible', margeJours: marge }).type, 'masquee');
    }
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "args.etat === 'non_calculable' || args.niveauConfiance === 'non_calculable' || args.etatConfirmation === 'calcul_impossible'", "args.etat === 'non_calculable'") })],
  ['13. marge : plafond à 30 jours (30,0 affiché, 30,1 « marge confortable »), absente = « Marge non calculable », jamais Infinity ni NaN, virgule décimale', (m) => {
    const a = A(m.aff), f = (j) => a.margeAffichee({ etat: 'moment_ideal', niveauConfiance: 'fiable', etatConfirmation: 'confirmee', margeJours: j });
    assert.strictEqual(f(30).texte, '30,0 j'); assert.strictEqual(f(30.1).texte, 'marge confortable'); assert.strictEqual(f(4312).texte, 'marge confortable');
    assert.strictEqual(f(6.4).texte, '6,4 j'); assert.strictEqual(f(null).texte, 'Marge non calculable'); assert.strictEqual(f(Infinity).texte, 'Marge non calculable'); assert.strictEqual(f(NaN).texte, 'Marge non calculable');
    assert.ok(!/Infinity|NaN/.test([f(Infinity).texte, f(NaN).texte].join('')));
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, 'if (m > PLAFOND_MARGE_JOURS)', 'if (m >= PLAFOND_MARGE_JOURS)') })],
  ['14. Q4 et Q6 : « Rien à faire » est interdit si la lecture des commandes a échoué, si un carburant évalué est suspendu, ou si le calcul est impossible', (m) => {
    const a = A(m.aff);
    assert.strictEqual(a.rienAFaireAutorise({ lectureCommandesOk: true, niveauxConfiance: ['fiable'], etatConfirmation: 'confirmee' }), true);
    assert.strictEqual(a.rienAFaireAutorise({ lectureCommandesOk: false, niveauxConfiance: ['fiable'], etatConfirmation: 'confirmee' }), false);
    assert.strictEqual(a.rienAFaireAutorise({ lectureCommandesOk: true, niveauxConfiance: ['fiable', 'non_calculable'], etatConfirmation: 'confirmee' }), false);
    assert.strictEqual(a.rienAFaireAutorise({ lectureCommandesOk: true, niveauxConfiance: ['fiable'], etatConfirmation: 'calcul_impossible' }), false);
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "if (args.lectureCommandesOk === false) return false;", "") })],

  // ---------- relevé corrigé (section 4.5) ----------
  ['15. relevé corrigé : cuve nommée, heure de mesure ET heure de correction ; la dernière correction est affichée ; sans version 1, aucune heure de mesure inventée', (m) => {
    const a = A(m.aff), v1 = { typeVersion: 'saisie_initiale', mesureLe: '2026-12-28T04:52:00Z', creeLe: '2026-12-28T04:55:00Z' };
    const c1 = { typeVersion: 'correction_manager', mesureLe: '2026-12-28T07:00:00Z', creeLe: '2026-12-28T07:10:00Z' }, c2 = { typeVersion: 'correction_manager', mesureLe: '2026-12-28T08:00:00Z', creeLe: '2026-12-28T08:10:00Z' };
    const base = { carburant: 'go', volumeL: 18400, fuseau: 'Europe/Paris' };
    assert.strictEqual(a.ligneReleve({ ...base, versions: [v1, c1, c2] }), 'Jaugeage GO mesuré le 28/12 à 05:52, corrigé le 28/12 à 09:10 : 18 400 L');
    assert.strictEqual(a.ligneReleve({ ...base, carburant: 'sp95', versions: [v1, c1] }), 'Jaugeage SP95 mesuré le 28/12 à 05:52, corrigé le 28/12 à 08:10 : 18 400 L');
    assert.strictEqual(a.ligneReleve({ ...base, versions: [c1] }), 'Jaugeage GO corrigé le 28/12 à 08:10 : 18 400 L');
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "var tMesure = initiale && initiale.mesureLe ? fmt(initiale.mesureLe) : null;", "var tMesure = fmt(derniere.creeLe);") })],
  ['16. relevé non corrigé : le texte actuel de la page est conservé (aucune mention de correction)', (m) => {
    assert.ok(m.page.includes('`Jaugeage ${ev.jaugeageOuvertureLe ? formaterDateHeureFr(ev.jaugeageOuvertureLe) : \'\'} ${fmtL(ev.jaugeageOuvertureL)}`'));
    assert.ok(m.page.includes("versionsReleve.some(v => v.typeVersion === 'correction_manager')"));
  }, { page: PAGE }, (m) => ({ page: un(m.page, "versionsReleve.some(v => v.typeVersion === 'correction_manager')", 'true') })],
  ['17. lecture des versions en échec : la page garde l\'ancienne ligne (VERSIONS_RELEVE.ok exigé)', (m) => {
    assert.ok(m.page.includes("VERSIONS_RELEVE && VERSIONS_RELEVE.ok) ? (VERSIONS_RELEVE.parCarburant"));
    assert.ok(m.page.includes("VERSIONS_RELEVE = { ok: false, parCarburant: {} };"));
  }, { page: PAGE }, (m) => ({ page: un(m.page, "VERSIONS_RELEVE && VERSIONS_RELEVE.ok) ?", "VERSIONS_RELEVE) ?") })],

  // ---------- consigne unique et deux cas (Q14) ----------
  ['18. Q14 : deux cas SEULEMENT si l\'état ou la consigne diffère ; sinon une seule consigne et « Confirmation fournisseur à vérifier. »', (m) => {
    const a = A(m.aff), plus = M.ajouterJoursISO;
    const meme = { volumeL: 13000, dateEffective: '2026-12-29', joursAvantBesoin: 0, etat: 'moment_ideal' };
    const r1 = a.deuxCas({ avec: meme, sans: { ...meme }, maintenantISO: '2026-12-29', heureLimite: '11:00', ajouterJours: plus });
    assert.strictEqual(r1.deuxCas, false); assert.strictEqual(r1.mention, 'Confirmation fournisseur à vérifier.'); assert.strictEqual(r1.consigne.texte, 'Commander 13 000 L mardi 29 décembre avant 11 h.');
    const r2 = a.deuxCas({ avec: { volumeL: null, dateEffective: '2026-12-30', joursAvantBesoin: 5, etat: 'a_anticiper' }, sans: { volumeL: 5000, dateEffective: '2026-12-30', joursAvantBesoin: 0, etat: 'moment_ideal' }, maintenantISO: '2026-12-30', heureLimite: '11:00', ajouterJours: plus });
    assert.strictEqual(r2.deuxCas, true); assert.strictEqual(r2.titre, 'Deux cas, une seule commande à passer'); eq(r2.lignes.map(l => l.repere), ['Sans la livraison', 'Avec la livraison']);
    assert.strictEqual(r2.lignes[0].texte, 'Commander 5 000 L mercredi 30 décembre avant 11 h.'); assert.strictEqual(r2.lignes[1].texte, "Rien à commander aujourd'hui. Prochaine commande probable : lundi 4 janvier avant 11 h.");
    assert.strictEqual(r2.verifier, 'Vérifiez la livraison auprès du fournisseur avant mercredi 30 décembre à 11 h.'); assert.ok(!/Cas A|Cas B/.test(JSON.stringify(r2)));
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "var diffère = a.texte !== b.texte || args.avec.etat !== args.sans.etat;", "var diffère = true;") })],
  ['19. échéances égales : aucune phrase de vérification et « Avec la livraison » en tête', (m) => {
    const a = A(m.aff);
    const r = a.deuxCas({ avec: { volumeL: 5000, dateEffective: '2026-12-30', joursAvantBesoin: 0, etat: 'moment_ideal' }, sans: { volumeL: 9000, dateEffective: '2026-12-30', joursAvantBesoin: 0, etat: 'moment_ideal' }, maintenantISO: '2026-12-30', heureLimite: '11:00', ajouterJours: M.ajouterJoursISO });
    assert.strictEqual(r.deuxCas, true); assert.strictEqual(r.verifier, null); assert.strictEqual(r.lignes[0].repere, 'Avec la livraison');
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "var lignes = ligneB.echeance < ligneA.echeance ? [ligneB, ligneA] : [ligneA, ligneB];", "var lignes = ligneB.echeance <= ligneA.echeance ? [ligneB, ligneA] : [ligneA, ligneB];") })],
  ['20. le second calcul ne s\'applique qu\'à une commande non confirmée : aucun evaluationSansCommande pour confirmee_fournisseur ni sans commande (chargeur et correctif P0)', (m) => {
    assert.ok(m.core.includes("if (!commandeEnCours || commandeEnCours.statut === 'confirmee_fournisseur') return null;"));
    assert.ok(m.p0.includes("if (commande && volumeCommandeMoteur > 0 && commande.statut !== 'confirmee_fournisseur') {"));
  }, { core: CORE, p0: P0 }, (m) => ({ core: un(m.core, "if (!commandeEnCours || commandeEnCours.statut === 'confirmee_fournisseur') return null;", "if (!commandeEnCours) return null;"), p0: m.p0 })],
  ['21. la recommandation sans commande est un second appel du MÊME moteur (volume 0, sans date), jamais une soustraction de la page', (m) => {
    const sb = { console }; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(m.core, Object.assign(sb, { NexusCarburantCommandeMoteur: M }));
    const CD = sb.NexusCarburantCommandeDonnees; assert.ok(CD && CD.recommandationSansCommande, 'export');
    const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };
    const hist = []; for (let i = 60; i >= 1; i--) hist.push({ date: new Date(Date.parse('2026-12-30T12:00:00Z') - i * 86400000).toISOString().slice(0, 10), ventes: { go: null, sp95: 1750, gnr: null } });
    const args = { carburant: 'sp95', maintenantISO: '2026-12-30', heureMaintenantHHMM: '08:00', config: CONFIG, joursFeriesISO: ['2027-01-01'], stockActuelL: 7000, limiteRemplissageL: 40000, consommationMoyenneJour: 1750, historiqueParJour: hist, stockFiable: true };
    const avec = M.evaluerCarburant({ ...args, commandeEnCoursVolumeL: 8000, commandeEnCoursLivraisonPrevueLe: '2027-01-01' }), sans = M.evaluerCarburant({ ...args, commandeEnCoursVolumeL: 0, commandeEnCoursLivraisonPrevueLe: null });
    const viaChargeur = CD.evaluerSansCommande({ ...args, commandeEnCoursVolumeL: 8000, commandeEnCoursLivraisonPrevueLe: '2027-01-01' }, { statut: 'validee' });
    assert.strictEqual(JSON.stringify(viaChargeur), JSON.stringify(sans)); assert.strictEqual(CD.evaluerSansCommande({ ...args }, { statut: 'confirmee_fournisseur' }), null); assert.strictEqual(CD.evaluerSansCommande({ ...args }, null), null);
    const ev = { ...avec, consommationMoyenneJour: 1750, evaluationSansCommande: viaChargeur };
    const r = CD.recommandationSansCommande({ sp95: ev }, CONFIG, false);
    assert.strictEqual(avec.etat, 'a_anticiper'); assert.strictEqual(r.volumes.sp95, 5000);
    assert.strictEqual(CD.recommandationSansCommande({ sp95: { ...avec, consommationMoyenneJour: 1750 } }, CONFIG, false), null, 'aucune commande à simuler : null');
  }, { core: CORE }, (m) => ({ core: un(m.core, "{ commandeEnCoursVolumeL: 0, commandeEnCoursLivraisonPrevueLe: null }", "{ commandeEnCoursVolumeL: 100, commandeEnCoursLivraisonPrevueLe: null }") })],
  ['22. lecture : l\'erreur se distingue du vide sans changer ce qui est rendu (chargeur d\'origine : {} sur erreur et sur vide) ; toutes les lignes sont lues par une fonction à part', async (m) => {
    const sb = { console: { error() {}, log() {} } }; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(m.core, Object.assign(sb, { NexusCarburantCommandeMoteur: M }));
    const CD = sb.NexusCarburantCommandeDonnees;
    const client = (resultat) => ({ from() { const q = { select() { return q; }, eq() { return q; }, in() { return q; }, order() { return Promise.resolve(resultat); } }; return q; } });
    const err = await CD.chargerCommandeEnCoursParCarburant(client({ data: null, error: { message: 'x' } }), 'S');
    eq(Object.keys(err), []); assert.strictEqual(err.__erreurLecture, true); assert.strictEqual(JSON.stringify(err), '{}');
    const vide = await CD.chargerCommandeEnCoursParCarburant(client({ data: [], error: null }), 'S'); assert.strictEqual(vide.__erreurLecture, undefined);
    const lec = await CD.chargerCommandesEnCours(client({ data: [], error: { message: 'x' } }), 'S'); assert.strictEqual(lec.ok, false);
    const ok = await CD.chargerCommandesEnCours(client({ data: [{ id: 1, carburants: { sp95: { volumeL: 8000 }, go: { volumeL: 12000 } }, livraison_prevue_le: '2027-01-01', statut: 'validee' }, { id: 2, carburants: { sp95: { volumeL: 3000 } }, livraison_prevue_le: '2026-12-31', statut: 'hors_nexus' }], error: null }), 'S');
    assert.strictEqual(ok.ok, true); assert.strictEqual(ok.lignes.length, 3); eq(ok.lignes.map(l => l.carburant), ['sp95', 'go', 'sp95']);
  }, { core: CORE }, (m) => ({ core: un(m.core, "const vide = {}; Object.defineProperty(vide, '__erreurLecture', { value: true, enumerable: false }); return vide;", "return {};") })],
  ['23. le chargeur d\'origine lit toujours une seule commande par carburant (la plus récente) : le moteur compte ce qu\'il comptait', (m) => {
    assert.ok(m.core.includes("if (parCarburant[c]) return; // déjà pris la plus récente (order desc ci-dessus)"));
    assert.ok(m.p0.includes("if (parCarburant[c]) return;"));
  }, { core: CORE, p0: P0 }, (m) => ({ core: un(m.core, "if (parCarburant[c]) return; // déjà pris la plus récente (order desc ci-dessus)", ""), p0: m.p0 })],

  // ---------- les cinq badges de la page ----------
  ['24. les CINQ badges de la page : libellés et jetons lus dans ETAT_COMMANDE_STYLE, dont « Risque de rupture probable, à confirmer » (orange)', (m) => {
    const bloc = m.page.slice(m.page.indexOf('const ETAT_COMMANDE_STYLE = {'), m.page.indexOf('function etatConfirmationDe'));
    const lire1 = (cle) => { const mm = new RegExp(cle + ": \\{ gravite: '([\\w-]+)', libelle: '([^']*)', c: 'var\\(--([\\w-]+)\\)'").exec(bloc); assert.ok(mm, cle); return { gravite: mm[1], libelle: mm[2].replace(/ \u2014 /g, ', '), jeton: mm[3] }; };
    eq(lire1('confortable'), { gravite: 'conforme', libelle: 'Rien à faire', jeton: 'nbe-conforme' });
    assert.strictEqual(lire1('a_anticiper').libelle, 'À surveiller');
    assert.strictEqual(lire1('securite').libelle, 'Risque de rupture');
    eq(lire1('securite_probable'), { gravite: 'a-verifier', libelle: 'Risque de rupture probable, à confirmer', jeton: 'nbe-verifier' });
    assert.ok(/moment_ideal: \{[^}]*libelle: 'Commander aujourd\\'hui'/.test(bloc));
    assert.ok(m.page.includes('const cleAffiche = estSecuriteAConfirmer ? \'securite_probable\''), 'la carte garde le cinquième badge');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "const cleAffiche = estSecuriteAConfirmer ? 'securite_probable'", "const cleAffiche = false ? 'securite_probable'") })],
  ['25. la carte ne masque ni ne remplace la cause à résoudre : causesAConfirmerHTML reste rendue après le bloc « Commande en cours »', (m) => {
    const i = m.page.indexOf("blocCmdHTML : blocCmdHTML}\n        ${causesAConfirmerHTML}"); assert.ok(i > 0);
    assert.ok(m.page.indexOf("        ${recoTxt ?") > i && m.page.indexOf("${ctx.__dir4BlocAffiche ? '' : construireBlocPontHTML(ctx)}\n        ${blocDeuxCasHTML(ctx)}") > i, 'la recommandation et le bloc pont (sans commande en cours) viennent après');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "blocCmdHTML : blocCmdHTML}\n        ${causesAConfirmerHTML}", "blocCmdHTML : blocCmdHTML}\n        ${objectifHTML}\n        ${causesAConfirmerHTML}") })],

  // ---------- page : ordre, Q6 à l'écran, une seule voix ----------
  ['26. page : « Rien à faire » remplacé par « À confirmer » et aucune consigne fiable quand la lecture a échoué ; texte d\'erreur affiché', (m) => {
    const html = norm(rendre(m.page, { etatGlobal: 'confortable', lecture: { ok: false, lignes: [] } }));
    assert.ok(html.includes('Impossible de lire les commandes en cours. Réessayez.')); assert.ok(!html.includes('Rien à faire')); assert.ok(html.includes('À confirmer'));
    const ok = norm(rendre(m.page, { etatGlobal: 'confortable', lecture: { ok: true, lignes: [] } })); assert.ok(ok.includes('Rien à faire')); assert.ok(!ok.includes('Impossible de lire'));
    const carte = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: false, lignes: [] }, volumes: { sp95: 5000 } }));
    assert.ok(carte.includes('Impossible de lire') && !carte.includes('Commande recommandée') && !carte.includes('À commander'));
  }, { page: PAGE }, (m) => ({ page: un(m.page, "return rienAFaireAutoriseCP(ctx) ? htmlEtatCommande('confortable')", "return true ? htmlEtatCommande('confortable')") })],
  ['27. page : le bloc « Commande en cours » est dans le DOM après la décision (version 8), avec Q9 et Q2 à l\'écran, et la phrase « sans date » n\'est écrite qu\'une fois', (m) => {
    const html = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-28', statut: 'hors_nexus' }), CMD({ livraisonPrevueLe: null, carburant: 'go', volumeL: 4000 })] }, volumes: { sp95: 5000 }, comptees: { go: { comptee: false, motif: 'date_inconnue', volumeL: 4000, livraisonPrevueLe: null } } }));
    const i = html.indexOf('Commande en cours'), j = html.indexOf('SP95 · Commander 5 000 L'); assert.ok(j > 0 && i > j, 'version 8 : la décision d abord, puis la commande en cours');
    assert.ok(html.includes('Livraison prévue le 28/12 · Réception à vérifier')); assert.ok(html.includes('Confirmation fournisseur à vérifier'));
    assert.strictEqual(html.split('sans date de livraison : elle n\'est pas comptée').length - 1, 1);
  }, { page: PAGE }, (m) => ({ page: un(m.page, "!(ctx && ctx.__dir4BlocAffiche === true) &&", "") })],
  ['28. page : les deux cas ne s\'affichent que si la consigne diffère (exemple A : deux cas ; exemple C : une consigne et la mention de vérification)', (m) => {
    const A1 = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [CMD()] }, volumes: { sp95: 5000 }, deux: { avecVol: null, sansVol: 5000, avecEtat: 'a_anticiper', sansEtat: 'moment_ideal' } }));
    assert.ok(A1.includes('Deux cas, une seule commande à passer') && A1.includes('Sans la livraison') && A1.includes('Avec la livraison'));
    const C1 = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [CMD()] }, volumes: { sp95: 5000 }, deux: { avecVol: 5000, sansVol: 5000, avecEtat: 'moment_ideal', sansEtat: 'moment_ideal' } }));
    assert.ok(!C1.includes('Deux cas') && !C1.includes('Sans la livraison') && C1.split('Confirmation fournisseur à vérifier').length - 1 === 1, 'la demande de confirmation n est dite qu une fois');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "if (!r.deuxCas) return;", "if (!r.deuxCas) { rendu.push('<div>' + escCP(r.mention) + '</div>'); return; }") })],
  ['29. page : la marge « calcul suspendu » est masquée et une marge de plus de 30 jours s\'écrit « marge confortable »', (m) => {
    const html = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [] }, volumes: { sp95: 5000 }, margeJours: 4312, confiance: 'non_calculable' }));
    assert.ok(html.includes('Marge non affichée : calcul suspendu.')); assert.ok(!/4\s?312/.test(html));
    const html2 = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [] }, volumes: { sp95: 5000 }, margeJours: 4312, confiance: 'fiable' })); assert.ok(html2.includes('marge confortable'));
  }, { page: PAGE }, (m) => ({ page: un(m.page, "return ` · ${m.texte}`;", "return '';") })],
  ['30. `?v=` : le chargeur et le module d affichage ont un `?v=` neuf, identique sur Brief, Réception et Pilotage', (m) => {
    const v = (t, nom) => (new RegExp(nom.replace(/[.]/g, '\\.') + '\\?v=([^"]+)"').exec(t) || [])[1];
    const a = v(m.pil, 'nexus-carburant-commande-donnees-core.js'); assert.ok(a && a !== '20261229-validation-date');
    assert.strictEqual(v(m.brief, 'nexus-carburant-commande-donnees-core.js'), a); assert.strictEqual(v(m.rec, 'nexus-carburant-commande-donnees-core.js'), a);
    assert.ok(v(m.pil, 'nexus-carburant-commande-affichage.js'));
  }, { pil: PAGE, brief: lire('NEXUS-Brief-v1.html'), rec: lire('NEXUS-Carburant-Reception-v1.html') }, (m) => ({ pil: m.pil, brief: m.brief.replace(/(nexus-carburant-commande-donnees-core\.js\?v=)[^"]+/, '$120261229-validation-date'), rec: m.rec })],

  ['31. une seule consigne datée dans la carte (cas B) : le bloc pont ne répète pas la date de la consigne', (m) => {
    const pont = { anticipation: true, jourConseilleISO: '2026-12-29', livraisonConseilleeISO: '2026-12-30', livraisonDernierISO: '2026-12-24', livraisonApresPontISO: '2027-01-04', dernierJourCommandeISO: '2026-12-31' };
    const html = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [] }, volumes: { sp95: 13000 }, dateEffective: '2026-12-29', pont }));
    assert.strictEqual((html.match(/(À commander|Commander) mardi 29/g) || []).length, 1, html.slice(0, 0));
    assert.ok(html.includes('À commander mardi 29'));
  }, { page: PAGE }, (m) => ({ page: un(m.page, "!sansCommandePossible && !(ctx && ctx.__dir4ConsigneISO === conseil) ? `<div class=\"cp-pont-ligne\"><strong>Commander", "!sansCommandePossible ? `<div class=\"cp-pont-ligne\"><strong>Commander") })],
  ['32. livraison passée comptée sans réception : ni « Rien à faire » ni consigne fiable, badge « À confirmer » et la cause avec la vraie date', (m) => {
    const o = { etatGlobal: 'confortable', lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-28' })] }, comptees: { sp95: { comptee: true, motif: 'comptee', volumeL: 8000, livraisonPrevueLe: '2026-12-28' } } };
    const html = norm(rendre(m.page, { ...o, aff: m.aff }));
    assert.ok(!html.includes('Rien à faire')); assert.ok(html.includes('À confirmer')); assert.ok(html.includes('SP95 · 8 000 L prévus le 28/12. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau.'));
    assert.ok(!html.includes('aucune commande à préparer'));
    const carte = norm(rendre(m.page, { ...o, aff: m.aff, etatGlobal: 'moment_ideal', volumes: { sp95: 5000 } })); assert.ok(!carte.includes('Commande recommandée') && !carte.includes('À commander') && carte.includes('Vérifiez si le camion est passé avant de commander à nouveau.'));
  }, { aff: AFF, page: PAGE }, (m) => ({ aff: un(m.aff, "if (args.livraisonsPasseesComptees && args.livraisonsPasseesComptees.length) return false;", "") })],
  ['33. cas voisins : commande NON comptée, livraison du jour même : pas concernées ; deux carburants dont un seul concerné : seul celui-là est cité', (m) => {
    const a = A(m.aff), base = { maintenantISO: AUJ };
    assert.strictEqual(a.livraisonsPasseesComptees({ ...base, comptees: { sp95: { comptee: false, motif: 'livraison_apres_scenario' } }, commandes: { sp95: { livraisonPrevueLe: '2026-12-28' } } }).length, 0);
    assert.strictEqual(a.livraisonsPasseesComptees({ ...base, comptees: { sp95: { comptee: true } }, commandes: { sp95: { livraisonPrevueLe: AUJ } } }).length, 0);
    const r = a.livraisonsPasseesComptees({ ...base, comptees: { sp95: { comptee: true, volumeL: 8000 }, go: { comptee: true, volumeL: 4000 } }, commandes: { sp95: { livraisonPrevueLe: '2026-12-28' }, go: { livraisonPrevueLe: '2026-12-31' } } });
    assert.strictEqual(r.length, 1); assert.strictEqual(r[0].carburant, 'sp95'); assert.strictEqual(r[0].texte, 'SP95 · 8 000 L prévus le 28/12. Réception non enregistrée dans NEXUS. Vérifiez si le camion est passé avant de commander à nouveau.'); assert.strictEqual(r[0].inclut, 'Le calcul inclut ces 8 000 L.');
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "date >= auj) return;", "date > auj) return;") })],
  ['34. lecture en échec : aucun bloc « Deux cas » même si l\'évaluation porte encore une commande', (m) => {
    const o = { etatGlobal: 'a_anticiper', lecture: { ok: false, lignes: [] }, volumes: { sp95: 5000 }, deux: { avecVol: null, sansVol: 5000, avecEtat: 'a_anticiper', sansEtat: 'moment_ideal' } };
    const html = norm(rendre(m.page, { ...o, lecture: { ok: true, lignes: [CMD()] } })); assert.ok(html.includes('Deux cas'), 'témoin : lecture réussie');
    const echec = norm(rendre(m.page, { ...o, lecture: { ok: false, lignes: [CMD()] } })); assert.ok(!echec.includes('Deux cas') && !echec.includes("Rien à commander aujourd'hui"));
  }, { page: PAGE }, (m) => ({ page: un(m.page, "    if (!consigneFiableCP(ctx)) return '';", "") })],

  ['35. typographie de la carte : « 1er janv. » et jamais deux points de suite après un mois abrégé', (m) => {
    const pont = { anticipation: true, jourConseilleISO: '2026-12-30', livraisonConseilleeISO: '2026-12-31', livraisonDernierISO: '2026-12-30', livraisonApresPontISO: '2027-01-04', dernierJourCommandeISO: '2027-01-01' };
    const html = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [] }, volumes: { sp95: 5000 }, pont }));
    assert.ok(html.includes('vendredi 1er janv.'), 'premier du mois en « 1er »'); assert.ok(!/ 1 janv/.test(html)); assert.ok(!html.includes('..'), 'pas de double point');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "return html.replace(/\\.\\./g, '.');", "return html;") })],
  ['36. nombres de jours du motif écrit par le moteur : virgule décimale et signe moins dans la carte (« 0,1 j », « −1,5 j »)', (m) => {
    const html = norm(rendre(m.page, { etatGlobal: 'moment_ideal', lecture: { ok: true, lignes: [] }, volumes: { sp95: 5000 }, motif: 'Attendre reste compatible (marge estimée : 0.1 j), marge estimée si vous attendez : -1.5 j.' }));
    assert.ok(html.includes('0,1 j') && html.includes('\u22121,5 j')); assert.ok(!/\d\.\d j/.test(html));
  }, { page: PAGE }, (m) => ({ page: un(m.page, ".replace(/(-?)(\\d+)\\.(\\d) j\\b/g,", ".replace(/(-?)(\\d+)\\.(\\d) j\\bX/g,") })],
  ['37. aucun tiret long dans les libellés de la carte (bandeaux confortable et à anticiper, badge « Risque de rupture probable, à confirmer »)', (m) => {
    for (const et of ['confortable', 'a_anticiper']) assert.ok(!/[\u2014\u2013]/.test(rendre(m.page, { etatGlobal: et, lecture: { ok: true, lignes: [] } })), et);
    assert.ok(m.page.includes("libelle: 'Risque de rupture probable, à confirmer'"));
    assert.ok(rendre(m.page, { etatGlobal: 'a_anticiper', lecture: { ok: true, lignes: [] } }).includes('À anticiper : '));
  }, { page: PAGE }, (m) => ({ page: un(m.page, "<span>À anticiper : ${detail", "<span>À anticiper \u2014 ${detail") })],

  ['38. palier sans carte (bandeau) : les blocs de la zone commande sont frères du bandeau et gardent sa marge latérale de 20 px (au moins 16 px du bord à 390 px)', (m) => {
    const o = { etatGlobal: 'confortable', lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-28' }), CMD({ carburant: 'go', volumeL: 4000, livraisonPrevueLe: '2027-01-04' })] }, comptees: { sp95: { comptee: true, motif: 'comptee', volumeL: 8000, livraisonPrevueLe: '2026-12-28' }, go: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 4000, livraisonPrevueLe: '2027-01-04' } } };
    const html = rendre(m.page, o);
    assert.ok(/^\s*<div class="commande-bandeau"/.test(html) && html.includes('data-cp-livraison-a-confirmer') && html.includes('data-cp-commandes-en-cours'), 'blocs rendus sous le bandeau');
    const r = /\.commande-bandeau ~ \.cp-pont, \.commande-bandeau ~ \.cp-cmd\{margin-left:(\d+)px; margin-right:(\d+)px;\}/.exec(m.page); assert.ok(r && +r[1] >= 16 && +r[2] >= 16, 'marge latérale d\x27au moins 16 px sous le bandeau');
    assert.ok(/\.commande-bandeau\{[^}]*margin:0 20px 14px/.test(m.page));
    const ac = /\.accordion-card\{margin:0 (\d+)px/.exec(m.page); assert.ok(ac && +ac[1] === +r[1] && +ac[1] === +r[2], 'mêmes marges latérales que la carte « Dernière livraison » (.accordion-card)');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "  .commande-bandeau ~ .cp-pont, .commande-bandeau ~ .cp-cmd{margin-left:20px; margin-right:20px;}", "") })],

  // ---------- version 8 : la décision d'abord, sans répétition (revue du gérant, 8207240426 et 8207306543) ----------
  ['39. cas B, ordre et textes exacts : décision, dernier créneau, commande en cours (hors calendrier), commandes non comptées', (m) => {
    const html = norm(rendre(m.page, CAS_B(m)));
    const attendu = ['SP95 · Commander 13 000 L mardi 29 déc. avant 11 h', 'Livraison prévue mercredi 30 déc.', 'Dernier créneau avant le lundi 4 janv.', 'Pour une livraison le jeudi 31 déc., commander au plus tard le mercredi 30 déc. avant 11 h.', 'Aucune livraison possible du vendredi 1er au dimanche 3 janv.', 'Commande en cours · 8 000 L de SP95', 'Livraison prévue le 1er janvier, hors calendrier. Date à vérifier auprès du fournisseur.', 'Ces 8 000 L ne sont pas comptés pour la livraison du 30 décembre.'];
    let pos = -1; attendu.forEach(t => { const i = html.indexOf(t, pos + 1); assert.ok(i > pos, 'texte ou ordre : ' + t); pos = i; });
  }, { page: PAGE }, (m) => ({ page: un(m.page, "alerteEchue + decisionHTML + construireBlocPontHTML(ctx) + blocCmdHTML", "alerteEchue + blocCmdHTML + decisionHTML + construireBlocPontHTML(ctx)") })],
  ['40. cas B : une seule occurrence de chaque date de la décision et une seule demande de confirmation', (m) => {
    const complet = norm(rendre(m.page, CAS_B(m))), html = complet.slice(0, complet.indexOf('Voir les calculs')); // la carte visible, avant « Voir les calculs »
    const nb = (t) => html.split(t).length - 1;
    assert.strictEqual(nb('mardi 29 déc.'), 1); assert.strictEqual(nb('jeudi 31 déc.'), 1); assert.strictEqual(nb('1er janvier'), 1);
    assert.strictEqual(nb('à vérifier'), 1, 'une seule demande de confirmation'); assert.strictEqual(nb('Confirmation fournisseur'), 0);
  }, { page: PAGE }, (m) => ({ page: un(m.page, "const metaHTML = (consigneFiableCP(ctx) && !decisionHTML ?", "const metaHTML = (consigneFiableCP(ctx) ?") })],
  ['41. les deux paragraphes d\'explication sont dans « Voir les calculs » ; la marge estimée reste à l\'écran, en français', (m) => {
    const html = norm(rendre(m.page, CAS_B(m)));
    const calc = html.indexOf('Voir les calculs'); assert.ok(calc > 0);
    const d = html.indexOf('Distinct de l\'autonomie physique'), p = html.indexOf('Cette recommandation part du dernier jaugeage fiable');
    assert.ok(d > calc && p > calc, 'rangés dans Voir les calculs');
    const mg = html.indexOf('0,1 j'); assert.ok(mg > 0 && mg < calc, 'marge visible avant Voir les calculs');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "${sourceAncreHTML}\n        ${verifyBlocHTML}", "${noteDistinctionHTML}\n        ${sourceAncreHTML}\n        ${verifyBlocHTML}") })],
  ['42. une commande en cours dont la date tombe un jour sans livraison (férié, fermeture, jour hors tournée) affiche « hors calendrier »', (m) => {
    const TXT = 'hors calendrier. Date à vérifier auprès du fournisseur.';
    const rendu = (jour, extra) => norm(rendre(m.page, { ...CAS_B(m), lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: jour })] }, comptees: { sp95: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 8000, livraisonPrevueLe: jour } }, ...extra }));
    assert.ok(rendu('2027-01-01').includes(TXT), 'férié');
    assert.ok(rendu('2027-01-05', { fermetures: ['2027-01-05'] }).includes(TXT), 'fermeture');
    assert.ok(rendu('2027-01-02').includes(TXT), 'samedi, hors des jours de livraison de la configuration');
    assert.ok(!rendu('2027-01-05').includes('hors calendrier'), 'un mardi ordinaire n\'est pas hors calendrier');
  }, { page: PAGE }, (m) => ({ page: un(m.page, ".concat(ctx.fermeturesAVenirISO || [])", "") })],
  ['43. dernier créneau en trois lignes, sans « Livraison prévue » (qui laissait croire à un second camion)', (m) => {
    const html = norm(rendre(m.page, CAS_B(m)));
    const i = html.indexOf('Dernier créneau avant le'), j = html.indexOf('Commande en cours · ');
    assert.ok(i > 0 && j > i); const bloc = html.slice(i, j);
    assert.ok(!bloc.includes('Livraison prévue') && !bloc.includes('Au plus tard') && !bloc.includes('Commander '), bloc);
  }, { page: PAGE }, (m) => ({ page: un(m.page, "Pour une livraison le ${dateTexte(pont.livraisonDernierISO)}, commander au plus tard le", "Livraison prévue ${dateTexte(pont.livraisonDernierISO)}. Commander au plus tard le") })],
  ['44. commande échue : une seule alerte avec l\'action, « Le calcul inclut ces 8 000 L » une fois, aucun doublon « Comptée pour… », badge « À confirmer » puis alerte puis dernier créneau', (m) => {
    const o = { ...CAS_B(m), etatGlobal: 'confortable', volumes: null, lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-28' })] }, comptees: { sp95: { comptee: true, motif: 'comptee', volumeL: 8000, livraisonPrevueLe: '2026-12-28' } }, aff: m.aff };
    const html = norm(rendre(m.page, o)), nb = (t) => html.split(t).length - 1;
    assert.strictEqual(nb('Vérifiez si le camion est passé avant de commander à nouveau.'), 1); assert.strictEqual(nb('Le calcul inclut ces 8 000 L'), 1);
    assert.strictEqual(nb('Réception non enregistrée'), 1); assert.ok(!html.includes('Comptée pour'), 'aucun doublon Comptée pour');
    const b = html.indexOf('À confirmer'), a = html.indexOf('Vérifiez si le camion'), c = html.indexOf('Dernier créneau avant le');
    assert.ok(b >= 0 && a > b && c > a, 'badge, alerte, dernier créneau');
    const carte = norm(rendre(m.page, { ...CAS_B(m), lecture: o.lecture, comptees: o.comptees, aff: m.aff }));
    assert.strictEqual(carte.split('Vérifiez si le camion').length - 1, 1, 'une seule alerte aussi dans la carte'); assert.ok(carte.indexOf('Vérifiez si le camion') < carte.indexOf('Dernier créneau avant le') && !carte.includes('SP95 · Commander'), 'carte : alerte avant le créneau, aucune consigne présentée comme fiable');
  }, { aff: AFF, page: PAGE }, (m) => ({ aff: un(m.aff, "if (l.echueComptee) { l.phrase = ''; l.marque = null; }", "") })],

  // ---------- DIR-4-bis : palier « commander » et palier « sécurité » avec une commande échue comptée ----------
  ['45. palier « commander », commande échue comptée : badge « À confirmer », jamais « Commander aujourd\'hui » ni « Agir », quantité dans « Voir les calculs »', (m) => {
    const complet = norm(rendre(m.page, ECHUE_CARTE(m, 'moment_ideal'))), html = complet.slice(0, complet.indexOf('Voir les calculs')); // carte visible, avant « Voir les calculs » (le détail par carburant garde son libellé)
    assert.ok(html.includes('À confirmer')); assert.ok(!html.includes('Commander aujourd\'hui')); assert.ok(!/À faire : agir|data-cp-agir|Commande à passer aujourd/.test(html), 'aucune pastille Agir');
    assert.ok(complet.indexOf('13 000 L', html.length) > html.length, 'quantité conservée dans Voir les calculs');
    assert.ok(!html.includes('13 000 L'), 'quantité absente de la carte visible');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "badgeEtatCommandeHTML = (stCarteCle.action ? aConfirmer :", "badgeEtatCommandeHTML = (false ? aConfirmer : htmlEtatCommande(cleAffiche, { libelle: badgeLibelle }) +") })],
  ['46. palier « sécurité », commande échue comptée : « Risque de rupture » reste affiché, « À confirmer » s\'y ajoute, aucun bouton', (m) => {
    const complet = norm(rendre(m.page, ECHUE_CARTE(m, 'securite'))), html = complet.slice(0, complet.indexOf('Voir les calculs'));
    assert.ok(html.includes('Risque de rupture') && html.includes('À confirmer')); assert.ok(!html.includes('Préparer ma commande') && !html.includes('Voir la fiche de commande'));
    assert.ok(complet.indexOf('13 000 L', html.length) > html.length);
  }, { page: PAGE }, (m) => ({ page: un(m.page, ": htmlEtatCommande(cleAffiche, { libelle: badgeLibelle }) + ' ' + aConfirmer) + verifier;", ": aConfirmer) + verifier;") })],
  ['47. aucun bouton qui ouvre la commande quand la livraison comptée est échue : texte « Vérifiez d\'abord la réception du 28/12. » à la place (palier commander et palier sécurité)', (m) => {
    for (const et of ['moment_ideal', 'securite']) {
      const html = norm(rendre(m.page, ECHUE_CARTE(m, et)));
      assert.ok(html.includes('Vérifiez d\'abord la réception du 28/12.') && !html.includes('Préparer ma commande') && !html.includes('btnPreparerCommande') && !html.includes('data-cp-agir'), et);
      assert.ok(!/[\u2014\u2013]/.test(html.slice(html.indexOf('Vérifiez d\'abord'), html.indexOf('Vérifiez d\'abord') + 60)), 'pas de tiret long');
    }
  }, { page: PAGE }, (m) => ({ page: un(m.page, "const boutonHTML = ctx.commandeRecommandee && echuPassees.length", "const boutonHTML = false && ctx.commandeRecommandee && echuPassees.length") })],
  ['48. cas voisins : échue NON comptée, lecture en échec et deux carburants dont un seul échu', (m) => {
    const noncomptee = norm(rendre(m.page, { ...ECHUE_CARTE(m, 'moment_ideal'), comptees: { sp95: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 8000, livraisonPrevueLe: '2026-12-28' } } }));
    assert.ok(noncomptee.includes('Commander aujourd\'hui') && noncomptee.includes('Préparer ma commande') && !noncomptee.includes('Vérifiez d\'abord'), 'échue non comptée : rien ne change');
    const deux = norm(rendre(m.page, { ...ECHUE_CARTE(m, 'moment_ideal'), lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-28' }), CMD({ carburant: 'go', volumeL: 4000, livraisonPrevueLe: '2027-01-04' })] }, comptees: { sp95: { comptee: true, motif: 'comptee', volumeL: 8000, livraisonPrevueLe: '2026-12-28' }, go: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 4000, livraisonPrevueLe: '2027-01-04' } } }));
    assert.ok(deux.includes('Vérifiez d\'abord la réception du 28/12.') && !deux.includes('04/01'), 'seule la date de la commande échue est citée');
    const echec = norm(rendre(m.page, { ...ECHUE_CARTE(m, 'moment_ideal'), lecture: { ok: false, lignes: [] } }));
    assert.ok(echec.includes('Impossible de lire') && !echec.includes('Vérifiez d\'abord'), 'lecture en échec : message seul');
  }, { page: PAGE }, (m) => ({ page: un(m.page, "const echuPassees = livraisonsPasseeComptees(ctx);", "const echuPassees = [{ dateISO: '2026-12-28' }];") })],
  ['49. carte « À confirmer » (livraison comptée échue) : « Commander maintenant… » n\'est jamais seul, il est préfixé par « Si le camion n\'est pas passé : » ; aucune autre incitation à commander', (m) => {
    for (const et of ['moment_ideal', 'securite']) {
      const complet = norm(rendre(m.page, { ...ECHUE_CARTE(m, et), motif: 'Commander maintenant évite de passer sous la réserve (marge estimée si vous attendez : 0.1 j).' })), html = complet.slice(0, complet.indexOf('Voir les calculs'));
      assert.ok(html.includes('Si le camion n\'est pas passé : commander maintenant évite de passer sous la réserve') && html.includes('0,1 j'), et);
      assert.ok(!/Commander maintenant/.test(html), 'aucun « Commander maintenant » sans préfixe');
      assert.ok(!/À commander|Commande recommandée|Commander aujourd|Commander \d|Commande à passer|SP95 · Commander/.test(html), 'aucune autre incitation : ' + et);
    }
  }, { page: PAGE }, (m) => ({ page: un(m.page, "const pourquoiTxt = livraisonsPasseeComptees(ctx).length && /^Commander/", "const pourquoiTxt = false && /^Commander/") })],

  // ---------- COMMANDE-ECHUE : DIR-4 reste cohérent quand la commande échue n'est plus comptée (fiche, épreuve 13) ----------
  ['50. motif reception_a_verifier : badge « À confirmer », ni « Commander aujourd\'hui » ni « Rien à faire » ni bouton, texte « Vérifiez d\'abord la réception du 28/12. » (paliers commander, sécurité et confortable)', (m) => {
    for (const et of ['moment_ideal', 'securite', 'confortable']) {
      const complet = norm(rendre(m.page, ECHUE_VERIF(m, et))), html = complet.slice(0, complet.indexOf('Voir les calculs'));
      assert.ok(html.includes('À confirmer'), et); assert.ok(!html.includes('Rien à faire') && !html.includes('Commander aujourd\'hui'), et);
      assert.ok(!html.includes('Préparer ma commande') && !html.includes('Voir la fiche de commande') && !html.includes('data-cp-agir'), et);
      if (et !== 'confortable') assert.ok(html.includes('Vérifiez d\'abord la réception du 28/12.'), et);
      assert.ok(!/Commander \d/.test(html.replace(BLOC_ECHUE, '')), '« Commander N L » seulement dans le bloc « Deux cas » : ' + et);
    }
  }, { page: PAGE, aff: AFF }, (m) => ({ page: m.page, aff: un(m.aff, "var verif = !!(cc && cc.motif === 'reception_a_verifier');\n      if (!cc || !(cc.comptee === true || verif)", "var verif = false;\n      if (!cc || !(cc.comptee === true || verif)") })],
  ['51. motif reception_a_verifier : une seule alerte « SP95 · 8 000 L prévus le 28/12. Vérifiez si le camion est passé avant de commander à nouveau. », la ligne « Livraison prévue le 28/12 · Réception à vérifier » dans le bloc, jamais « Le calcul inclut ces 8 000 L »', (m) => {
    const html = norm(rendre(m.page, ECHUE_VERIF(m, 'moment_ideal')));
    assert.strictEqual(html.split('SP95 · 8 000 L prévus le 28/12. Vérifiez si le camion est passé avant de commander à nouveau.').length - 1, 1, 'alerte unique, texte exact');
    assert.ok(!html.includes('Réception non enregistrée dans NEXUS'), 'ancien texte de l alerte absent');
    assert.strictEqual(html.split('Livraison prévue le 28/12 · Réception à vérifier').length - 1, 1, 'ligne du bloc de la commande');
    assert.ok(!html.includes('Le calcul inclut ces 8 000 L') && html.includes('Le calcul n\'inclut pas ces 8 000 L.'), 'les litres ne sont plus comptés');
    assert.ok(html.indexOf('Vérifiez si le camion') < html.indexOf('Livraison prévue le 28/12'), 'alerte en haut, avant le bloc');
  }, { page: PAGE, aff: AFF }, (m) => ({ page: m.page, aff: un(m.aff, "inclut: \"Le calcul n'inclut pas ces \" + litres(cc.volumeL) + '.' });", "inclut: 'Le calcul inclut ces ' + litres(cc.volumeL) + '.' });") })],
  ['52. motif comptee (livraison du jour comptée, rien d\'échu) et échue non comptée d\'un autre motif : rien ne change par rapport à DIR-4 et DIR-4-bis', (m) => {
    const jour = norm(rendre(m.page, { ...ECHUE_VERIF(m, 'moment_ideal'), lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-30' })] }, comptees: { sp95: { comptee: true, motif: 'comptee', volumeL: 8000, livraisonPrevueLe: '2026-12-30' } } }));
    assert.ok(!jour.includes('Vérifiez si le camion') && !jour.includes('Réception à vérifier'), 'livraison du jour avant l heure limite : aucune alerte');
    const autre = norm(rendre(m.page, { ...ECHUE_VERIF(m, 'moment_ideal'), comptees: { sp95: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 8000, livraisonPrevueLe: '2026-12-28' } } }));
    assert.ok(!autre.includes('Vérifiez si le camion est passé') && autre.includes('Commander aujourd\'hui'), 'autre motif : comme avant');
  }, { page: PAGE, aff: AFF }, (m) => ({ page: m.page, aff: un(m.aff, "if (!cc || !(cc.comptee === true || verif) || !date || !auj || (!verif && date >= auj)) return;", "if (!cc || !(cc.comptee === true || verif || cc.motif === 'livraison_apres_scenario') || !date || !auj) return;") })],

  // ---------- COMMANDE-ECHUE : « Deux cas » d'une commande échue, note technique et doublon de confirmation (recette de Guardian sur #794) ----------
  ['53. commande échue : « Deux cas, selon la réception du 28/12 » affiché SEULEMENT quand la décision change (état, quantité ou échéance) ; identique : aucune ligne ; lignes toujours en « Si le camion… » ; « Commander N L » seulement dans ce bloc', (m) => {
    const html = norm(rendre(m.page, DEUX_ECHUE(m, 'moment_ideal'))), visible = html.slice(0, html.indexOf('Voir les calculs'));
    const b = (visible.match(BLOC_ECHUE) || [''])[0]; assert.ok(b, 'bloc présent');
    assert.ok(b.includes('Deux cas, selon la réception du 28/12'), 'titre avec la date réelle');
    assert.ok(b.includes('Si le camion n\'est pas passé : commander 13 000 L mardi 29 déc. avant 11 h.'), 'ligne 1 (valeurs du moteur)');
    assert.ok(b.includes('Si le camion est passé : rien à commander aujourd\'hui. Prochaine commande probable : '), 'ligne 2');
    assert.ok(b.includes('Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à ce que vous constatez s\'applique.') && !b.includes('réponse du fournisseur'), 'clôture d\'une commande échue : on vérifie la réception, pas le fournisseur');
    const hors = visible.replace(BLOC_ECHUE, '');
    assert.ok(!/Commander \d|commander \d|Commander aujourd|Rien à faire|Préparer ma commande|data-cp-agir/.test(hors), 'aucune incitation hors du bloc');
    assert.ok(visible.indexOf('Vérifiez si le camion') < visible.indexOf('Deux cas, selon') && visible.indexOf('Livraison prévue le 28/12') < visible.indexOf('Deux cas, selon'), 'ordre : alerte, commande en cours, puis le bloc');
    const memeDecision = norm(rendre(m.page, DEUX_ECHUE(m, 'moment_ideal', { avecEtat: 'moment_ideal', avecVol: 13000, avecJours: 5, avecDate: '2026-12-29' })));
    assert.ok(!memeDecision.includes('Deux cas, selon') && !memeDecision.includes('data-cp-deux-cas-echue'), 'décision identique : aucun bloc');
    const quantite = norm(rendre(m.page, DEUX_ECHUE(m, 'moment_ideal', { avecEtat: 'moment_ideal', avecVol: 9000, avecJours: 5, avecDate: '2026-12-29' })));
    assert.ok(quantite.includes('Deux cas, selon') && quantite.includes('commander 9 000 L'), 'quantité seule qui diffère : affiché');
    const echeance = norm(rendre(m.page, DEUX_ECHUE(m, 'moment_ideal', { avecEtat: 'moment_ideal', avecVol: 13000, avecJours: 5, avecDate: '2026-12-30' })));
    assert.ok(echeance.includes('Deux cas, selon') && echeance.includes('mercredi 30 déc.'), 'échéance seule qui diffère : affiché');
    const etat = norm(rendre(m.page, DEUX_ECHUE(m, 'moment_ideal', { avecEtat: 'securite', avecVol: 13000, avecJours: 5, avecDate: '2026-12-29' })));
    assert.ok(etat.includes('Deux cas, selon'), 'état seul qui diffère : affiché');
  }, { page: PAGE, aff: AFF }, (m) => ({ page: m.page, aff: un(m.aff, 'var diffère = pas.texte !== passe.texte || args.avec.etat !== args.sans.etat;', 'var diffère = true;') })],
  ['53b. clôture : la commande échue dit « ce que vous constatez », le « Deux cas » d\'une commande non échue (DIR-4) garde « la réponse du fournisseur »', (m) => {
    const a = A(m.aff);
    const e = a.deuxCasEchue({ sans: { volumeL: 13000, dateEffective: '2026-12-29', joursAvantBesoin: 0, etat: 'moment_ideal' }, avec: { volumeL: null, dateEffective: '2026-12-30', joursAvantBesoin: 3, etat: 'a_anticiper' }, dateReceptionISO: '2026-12-28', maintenantISO: AUJ, heureLimite: '11:00', ajouterJours: M.ajouterJoursISO });
    assert.ok(e.deuxCas && e.cloture === 'Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à ce que vous constatez s\'applique.');
    const n = a.deuxCas({ avec: { volumeL: 5000, dateEffective: '2026-12-30', joursAvantBesoin: 0, etat: 'moment_ideal' }, sans: { volumeL: 9000, dateEffective: '2026-12-30', joursAvantBesoin: 0, etat: 'moment_ideal' }, maintenantISO: AUJ, heureLimite: '11:00', ajouterJours: M.ajouterJoursISO });
    assert.ok(n.deuxCas && n.cloture === 'Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à la réponse du fournisseur s\'applique.');
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, 'seule la ligne qui correspond à ce que vous constatez s\'applique.', 'seule la ligne qui correspond à la réponse du fournisseur s\'applique.') })],
  ['53c. clôture non échue changée : le mutant sur DIR-4 est vu', (m) => {
    const n = A(m.aff).deuxCas({ avec: { volumeL: 5000, dateEffective: '2026-12-30', joursAvantBesoin: 0, etat: 'moment_ideal' }, sans: { volumeL: 9000, dateEffective: '2026-12-30', joursAvantBesoin: 0, etat: 'moment_ideal' }, maintenantISO: AUJ, heureLimite: '11:00', ajouterJours: M.ajouterJoursISO });
    assert.ok(n.cloture.includes('la réponse du fournisseur'));
  }, { aff: AFF }, (m) => ({ aff: un(m.aff, "Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à la réponse du fournisseur s'applique.\",\n    };\n  }\n\n  // COMMANDE-ECHUE", "Ce sont deux hypothèses, jamais deux commandes : seule la ligne qui correspond à ce que vous constatez s'applique.\",\n    };\n  }\n\n  // COMMANDE-ECHUE") })],
  ['54. commande échue : quand la décision change, le bloc « Deux cas » est affiché (jamais une carte sans les deux résultats)', (m) => {
    const html = norm(rendre(m.page, DEUX_ECHUE(m, 'securite')));
    assert.ok(html.includes('data-cp-deux-cas-echue') && html.includes('Si le camion n\'est pas passé') && html.includes('Si le camion est passé'));
  }, { page: PAGE, aff: AFF }, (m) => ({ page: m.page, aff: un(m.aff, 'var diffère = pas.texte !== passe.texte || args.avec.etat !== args.sans.etat;', 'var diffère = false;') })],
  ['55. commande échue : chaque ligne du bloc commence par « Si le camion… », jamais « Commander N L » seul', (m) => {
    const b = (norm(rendre(m.page, DEUX_ECHUE(m, 'moment_ideal'))).match(BLOC_ECHUE) || [''])[0];
    const lignes = [...b.matchAll(/data-cp-hypothese="[a-z]+">([^<]*)</g)].map(x => x[1]);
    assert.strictEqual(lignes.length, 2); assert.ok(lignes.every(t => /^Si le camion (n'est pas passé|est passé) : /.test(t)), lignes.join('|'));
  }, { page: PAGE, aff: AFF }, (m) => ({ page: m.page, aff: un(m.aff, 'texte: "Si le camion n\'est pas passé : " + minuscule1(pas.texte) }', 'texte: pas.texte }') })],
  ['56. commande échue : « Commander N L » n\'apparaît nulle part dans la carte « À confirmer » hors du bloc (la phrase du moteur reste préfixée)', (m) => {
    for (const et of ['moment_ideal', 'securite']) {
      const visible = norm(rendre(m.page, DEUX_ECHUE(m, et))); const v = visible.slice(0, visible.indexOf('Voir les calculs')).replace(BLOC_ECHUE, '');
      assert.ok(/Si le camion n'est pas passé : commander maintenant/.test(v), 'la phrase du moteur est préfixée : ' + et);
      assert.ok(!/(^|[^:] )Commander maintenant/.test(v) && !/>Commander/.test(v), 'aucun « Commander » sans préfixe : ' + et);
    }
  }, { page: PAGE, aff: AFF }, (m) => ({ page: un(m.page, 'const pourquoiAvecPrefixeTxt = livraisonsPasseeComptees(ctx).length && /^Commander/', 'const pourquoiAvecPrefixeTxt = false && /^Commander/'), aff: m.aff })],
  ['57. « Confirmation fournisseur à vérifier » n\'est pas écrite pour une commande en « Réception à vérifier » (doublon) ; elle reste pour une commande non échue non confirmée', (m) => {
    const echue = norm(rendre(m.page, ECHUE_VERIF(m, 'moment_ideal')));
    assert.ok(echue.includes('Réception à vérifier') && !echue.includes('Confirmation fournisseur à vérifier'), 'échue : pas de doublon');
    const nonEchue = norm(rendre(m.page, { ...ECHUE_VERIF(m, 'moment_ideal'), lecture: { ok: true, lignes: [CMD({ livraisonPrevueLe: '2026-12-31' })] }, comptees: { sp95: { comptee: false, motif: 'livraison_apres_scenario', volumeL: 8000, livraisonPrevueLe: '2026-12-31' } } }));
    assert.ok(nonEchue.includes('Confirmation fournisseur à vérifier'), 'non échue non confirmée : la ligne reste');
  }, { page: PAGE, aff: AFF }, (m) => ({ page: un(m.page, "l.confirmee || l.horsCalendrier || l.aVerifier ? ''", "l.confirmee || l.horsCalendrier ? ''"), aff: m.aff })],
  ['58. la phrase technique « Volume complété sur le(s) carburant(s)… » n\'est plus dans la note visible ; elle est dans « Voir les calculs » ; le reste de la note et la marge restent visibles', (m) => {
    const motif = 'Commander maintenant évite de passer sous la réserve (marge estimée si vous attendez : 0.1 j). Volume complété sur le(s) carburant(s) déjà urgent(s), au plus près de la limite de remplissage, pour atteindre le minimum de commande.';
    for (const o of [{ ...ECHUE_VERIF(m, 'moment_ideal'), motif }, { ...CAS_B(m), aff: m.aff, motif }]) {
      const html = norm(rendre(m.page, o)), i = html.indexOf('Voir les calculs'), visible = html.slice(0, i), calculs = html.slice(i);
      assert.ok(!visible.includes('Volume complété'), 'absente de la note visible');
      assert.ok(calculs.includes('data-cp-volume-complete') && calculs.includes('Volume complété sur le(s) carburant(s) déjà urgent(s), au plus près de la limite de remplissage, pour atteindre le minimum de commande.'), 'présente dans Voir les calculs');
      assert.ok(visible.includes('évite de passer sous la réserve') && visible.includes('0,1 j'), 'la marge reste visible');
    }
  }, { page: PAGE, aff: AFF }, (m) => ({ page: un(m.page, "const pourquoiTxt = volumeCompleteTxt ? pourquoiAvecPrefixeTxt.replace(volumeCompleteTxt, '').replace(/\\s{2,}/g, ' ').trim() : pourquoiAvecPrefixeTxt;", 'const pourquoiTxt = pourquoiAvecPrefixeTxt;'), aff: m.aff })],
];

// ---------- carte rendue par le VRAI renderCommandeCarburant extrait de la page ----------
function rendre(page, o) {
  const AVD = require('./aide_page_differee_pour_tests.js').avantDefer;
  const script = AVD(page).match(/<script>([\s\S]*)<\/script>/)[1];
  const corpsP = (nom) => { const d = script.indexOf('function ' + nom + '('); assert.ok(d !== -1, nom); let j = script.indexOf('{', d) + 1, p = 1; while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; } return script.slice(d, j); };
  const cst = (nom, op, cl) => { const d = script.indexOf('const ' + nom + ' = ' + op); assert.ok(d !== -1, nom); let j = script.indexOf(op, d) + 1, p = 1; while (p > 0) { if (script[j] === op) p++; else if (script[j] === cl) p--; j++; } return script.slice(d, j) + ';'; };
  const dep = script.indexOf('function htmlEtatCommande('); let j = script.indexOf('{', dep) + 1, p = 1; while (p > 0) { if (script[j] === '{') p++; else if (script[j] === '}') p--; j++; }
  const etat = script.match(/const escCP = [^\n]*\n/)[0] + '\nfunction iconeModuleCP(id, taille, ancien) { return ancien; }\n' + script.slice(script.indexOf('function actionCarteCommande('), j);
  const src = [cst('COURT_CARBURANT', '{', '}'), cst('NOM_CARBURANT', '{', '}'), cst('ETAT_COMMANDE_STYLE', '{', '}'), corpsP('fmtL'), corpsP('formaterDateFrCourt'), cst('JOURS_SEMAINE_FR', '[', ']'), corpsP('formaterDateFrAvecJour'),
    "let FUSEAU_STATION = 'Europe/Paris';", corpsP('formaterDateHeureFr'), 'let CONTROLE_CTX = null;', 'let COMMANDES_LECTURE = null; let VERSIONS_RELEVE = null;', corpsP('formaterCouvertureEstimeeTexte'), cst('NIVEAU_FIABILITE_BADGE', '{', '}'), corpsP('construireBlocFiabilite'),
    corpsP('groupesDatesConsecutives'), corpsP('construireBlocPontHTML'), corpsP('lectureCommandesDe'), corpsP('livraisonsPasseeComptees'), corpsP('consigneFiableCP'), corpsP('texteVerifierReceptionCP'), corpsP('heureCP'), corpsP('dateCarteCP'), corpsP('livraisonHorsCalendrierCP'), corpsP('alerteEchueHTML'), corpsP('detailCommandesCalculsHTML'), corpsP('blocCommandesEnCoursHTML'), corpsP('blocDeuxCasHTML'), corpsP('rienAFaireAutoriseCP'), corpsP('badgeRienAFaireHTML'), corpsP('texteMargeCP'), corpsP('renderCommandeCarburant'),
    'globalThis.__test = { renderCommandeCarburant, poser(l) { COMMANDES_LECTURE = l; } };'].join('\n');
  const zone = { _h: '', set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, addEventListener() {}, querySelectorAll() { return []; } };
  const sb = { console, Intl, document: { getElementById: id => (id === 'commandeCarburantZone' ? zone : null) }, NexusCarburantCommandeMoteur: M, NexusCarburantCommandeAffichage: A(o.aff) };
  sb.globalThis = sb; sb.NexusEtatsConseiller = require('./nexus-etats-conseiller.js'); sb.NexusBadgeEtat = require('./nexus-badge-etat.js');
  vm.runInNewContext(src + '\n' + etat, sb); sb.__test.poser(o.lecture);
  const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000 };
  const sc = { dateEffective: o.dateEffective || '2026-12-30', livraisonISO: o.livraisonISO || '2026-12-31', stockPrevuLivraisonL: 5250, securiteL: 3500, margeL: 1750, margeJours: o.margeJours != null ? o.margeJours : 1, confiance: 'fiable', ventesPrevuesL: 1750 };
  const ev = { carburant: 'sp95', etat: o.etatGlobal === 'confortable' ? 'confortable' : o.etatGlobal, confiance: o.confiance || 'fiable', detailConfiance: { niveau: o.confiance || 'fiable', causes: [], facteurs: {} }, scenarioMaintenant: sc, joursAvantBesoin: 5, commandeEnCours: o.lecture && o.lecture.lignes && o.lecture.lignes[0] ? o.lecture.lignes[0] : null,
    commandeEnCoursComptee: o.comptees && o.comptees.sp95 || null, consommationMoyenneJour: 1750 };
  if (o.pont) ev.avantPont = o.pont;
  if (o.motif) ev.attente = { motif: o.motif };
  if (o.deux) ev.evaluationSansCommande = { etat: o.deux.sansEtat, joursAvantBesoin: 0, scenarioMaintenant: { ...sc, dateEffective: '2026-12-30' } };
  const parCarburant = { sp95: ev }; if (o.comptees && o.comptees.go) parCarburant.go = { ...ev, carburant: 'go', commandeEnCoursComptee: o.comptees.go };
  const ctx = { ok: true, etatGlobal: o.etatGlobal, parCarburant, config: CONFIG, dateISO: AUJ, fuseau: 'Europe/Paris', fermeturesAVenirISO: o.fermetures || [], joursFeriesISO: o.feries || [], causesAConfirmer: [], etatConfirmationCommande: 'confirmee',
    commandeRecommandee: o.volumes ? { volumes: o.volumes, total: Object.values(o.volumes).reduce((a, b) => a + b, 0) } : null };
  if (o.deux) { ev.joursAvantBesoin = 5; ctx.commandeRecommandee = o.deux.avecVol != null ? { volumes: { sp95: o.deux.avecVol }, total: o.deux.avecVol } : null; ctx.commandeRecommandeeSansCommande = { volumes: o.deux.sansVol != null ? { sp95: o.deux.sansVol } : {}, total: o.deux.sansVol || 0 }; ev.etat = o.deux.avecEtat; }
  // COMMANDE-ECHUE : second résultat du moteur (livraison forcée à aujourd'hui), fourni par la couche données pour une commande échue sans réception.
  if (o.echue) { ev.evaluationAvecLivraison = { etat: o.echue.avecEtat, joursAvantBesoin: o.echue.avecJours, scenarioMaintenant: { ...sc, dateEffective: o.echue.avecDate || '2026-12-30' } }; ctx.commandeRecommandeeAvecLivraison = { volumes: o.echue.avecVol != null ? { sp95: o.echue.avecVol } : {}, total: o.echue.avecVol || 0 }; }
  sb.__test.renderCommandeCarburant(ctx); return zone.innerHTML;
}

(async () => {
  let n = 0, mutants = 0;
  for (const [titre, preuve, base, muter] of EPREUVES) {
    await preuve(base); n++;
    let rouge = false;
    try { await preuve(muter(base)); } catch (e) { rouge = true; }
    assert.ok(rouge, 'mutant vivant : ' + titre);
    mutants++; console.log('OK ' + titre);
  }
  console.log(n + ' épreuves, ' + mutants + ' mutants tués');
})().catch(e => { console.error(e); process.exit(1); });
