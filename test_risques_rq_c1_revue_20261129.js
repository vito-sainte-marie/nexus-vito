// RQ-C1 — revue #436 : points 1 (mesuré ≠ absent), 2 (série réelle), 3 (jour de station). node test_risques_rq_c1_revue_20261129.js
global.window = global;
require('./nexus-ecarts-moteur.js');
require('./nexus-ecarts-donnees.js');
require('./nexus-risques-moteur.js');
require('./nexus-risques-donnees.js');
const D = global.NexusRisquesDonnees;
let total = 0, ok = 0;
function assert(l, c) { total++; if (c) { ok++; console.log('OK   - ' + l); } else console.log('FAIL - ' + l); }

function faux(tables, ecrits) {
  return {
    from(t) {
      const q = { select() { return q; }, eq() { return q; }, neq() { return q; }, gte() { return q; }, in() { return q; }, order() { return q; }, limit() { return q; },
        then(r) { r({ data: tables[t] || [], error: null }); } };
      return q;
    },
    rpc(nom, args) { if (ecrits) ecrits.push({ nom, args }); return Promise.resolve({ data: { enregistres: [], rejetes: [] }, error: null }); },
  };
}
const ligne = (cle, domaine, type, extra) => Object.assign({ id: cle, site_id: 'S', cle_signal: cle, domaine, type_signal: type, niveau: 'exposition', niveau_confiance: 'B',
  statut: 'surveille', secteur: 'X', impact_mesure_eur: 50, impact_potentiel_eur: null, recurrence_count: 3, derniere_detection_le: '2026-11-20T00:00:00Z',
  preuve: { fermeture: { conformesConsecutifs: 4, periodesComparablesConformesConsecutives: 1, derniereCle: '2026-11-27' } } }, extra || {});
const cand = (ecrits, cle) => { const e = ecrits.find(x => x.nom === 'risque_enregistrer_observations'); return e ? e.args.p_candidats.find(c => c.cle_signal === cle) : null; };

(async () => {
  global.nexusAujourdhuiStation = async () => '2026-11-29';
  global.nexusDecalerJour = (j, n) => { const d = new Date(j + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  // Point 1 — inventaire : mesuré normal vs non mesuré
  let ecrits = [];
  let cl = faux({ nexus_risk_signals: [ligne('inventaire:produit:Huile', 'inventaire', 'alerte_inventaire_recurrente')] }, ecrits);
  await D.qualifierEtEnregistrerRisquesPilote(cl, 'S', { alertesInventaire: {}, produitsInventaireMesures: { Huile: { natureConfirmee: 'casse' } } });
  let c = cand(ecrits, 'inventaire:produit:Huile');
  assert('inventaire mesuré : normale_observee', c && c.etat_observation === 'normale_observee');
  assert('revue (B) : confiance inventaire non inventée (null)', c && c.niveau_confiance == null);
  assert('inventaire mesuré : compteur +1 (4→5)', c && c.preuve.fermeture.conformesConsecutifs === 5);
  ecrits = [];
  cl = faux({ nexus_risk_signals: [ligne('inventaire:produit:Huile', 'inventaire', 'alerte_inventaire_recurrente')] }, ecrits);
  await D.qualifierEtEnregistrerRisquesPilote(cl, 'S', { alertesInventaire: {}, produitsInventaireMesures: {} });
  c = cand(ecrits, 'inventaire:produit:Huile');
  assert('inventaire non mesuré : mesure_absente', c && c.etat_observation === 'mesure_absente');
  assert('inventaire non mesuré : compteur conservé (4)', c && c.preuve.fermeture.conformesConsecutifs === 4);

  // Point 1 — marge : catégorie mesurée vs non mesurée
  const rows = [{ categorie: 'Boissons', periode_debut: '2026-11-01', ca: 1000, marge: 300 }];
  const periode = { debut: '2026-11-01', fin: '2026-11-30' };
  ecrits = [];
  cl = faux({ nexus_risk_signals: [ligne('marge:categorie:Boissons', 'marge', 'ecart_marge_categorie')] }, ecrits);
  await D.qualifierEtEnregistrerRisquesPilote(cl, 'S', { rowsBrut: rows, periodeAffichage: periode, categoriesEnEcart: [], categoriesMesurees: ['Boissons'] });
  c = cand(ecrits, 'marge:categorie:Boissons');
  assert('marge mesurée : pas mesure_absente', c && c.etat_observation !== 'mesure_absente');
  ecrits = [];
  cl = faux({ nexus_risk_signals: [ligne('marge:categorie:Boissons', 'marge', 'ecart_marge_categorie')] }, ecrits);
  await D.qualifierEtEnregistrerRisquesPilote(cl, 'S', { rowsBrut: rows, periodeAffichage: periode, categoriesEnEcart: [], categoriesMesurees: [] });
  c = cand(ecrits, 'marge:categorie:Boissons');
  assert('marge non mesurée : mesure_absente', c && c.etat_observation === 'mesure_absente');

  // Point 2 / revue 7254778548 (A) — série réelle : la conformité vient des lignes
  // OFFICIELLES du moteur Écarts (statut + écart final en centimes), jamais d'un recalcul.
  let idA = 0;
  const audit = (date, quart, p, b, extra) => Object.assign({
    id: 'a' + (++idA), site: 'S', date, quart, valide_le: date + 'T20:00:00Z',
    valide_le_piste: date + 'T20:00:00Z', valide_le_boutique: date + 'T20:00:00Z',
    ecart_piste: p, ecart_boutique: b, ecart_piste_valide: null, ecart_boutique_valide: null,
    cause_code_piste: null, cause_code_boutique: null,
  }, extra || {});
  const serie = async (rows, fdj) => {
    const t = { audits_caisse: rows, fdj_shifts: (fdj && fdj.shifts) || [], fdj_cash_controls: (fdj && fdj.ctrls) || [], employees: [], nexus_ecarts_qualifications: [] };
    return D.chargerSeriesConformite(faux(t), 'S');
  };
  let s = await serie([
    audit('2026-11-25', 'matin', 0, 0), audit('2026-11-26', 'matin', 0, 0), audit('2026-11-27', 'matin', 0, 0),
    audit('2026-11-24', 'matin', -5, 0, { cause_code_piste: 'non_explique' }), // manque non expliqué, plus ancien : coupe
    audit('2026-11-23', 'matin', 0, 0),
    audit('2026-11-28', 'matin', -9, -9, { valide_le: null, valide_le_piste: null, valide_le_boutique: null }), // non validé : ignoré
    audit('2026-11-27', 'soir', 0, 0), audit('2026-11-28', 'soir', -3, 0, { cause_code_piste: 'non_explique' }),
  ]);
  assert('série caisse matin = 3 (coupée au manque non expliqué, non validé ignoré)', s && s.caisse.matin === 3);
  assert('série caisse soir = 0 (dernier jour : manque non expliqué)', s && s.caisse.soir === 0);
  s = await serie([audit('2026-11-27', 'matin', 7, 0), audit('2026-11-26', 'matin', 0, 0)]);
  assert('excédent seul : la série continue (2)', s && s.caisse.matin === 2);
  s = await serie([audit('2026-11-27', 'matin', -12.5, 0, { cause_code_piste: 'erreur_rendu_monnaie' }), audit('2026-11-26', 'matin', 0, 0)]);
  assert('manque clôturé et expliqué : la série continue (2)', s && s.caisse.matin === 2);
  s = await serie([audit('2026-11-27', 'matin', -12.5, 0), audit('2026-11-26', 'matin', 0, 0)]);
  assert('manque clôturé sans cause : la série est coupée (0)', s && s.caisse.matin === 0);
  s = await serie([audit('2026-11-27', 'matin', -12.5, 0, { valide_le_piste: null }), audit('2026-11-26', 'matin', 0, 0)]);
  assert('manque resté à vérifier sur un audit validé : série coupée (0)', s && s.caisse.matin === 0);
  s = await serie([audit('2026-11-27', 'matin', 0.1 + 0.2 - 0.3, 0), audit('2026-11-26', 'matin', 0, 0)]);
  assert('flottant résiduel (5e-17) : comparaison en centimes, série continue (2)', s && s.caisse.matin === 2);
  s = await serie([audit('2026-11-27', 'matin', -5, 0, { ecart_piste_valide: 0, ecart_piste_origine: -5, cause_code_piste: 'non_explique' }), audit('2026-11-26', 'matin', 0, 0)]);
  assert('manque corrigé à zéro (régularisé) : la série continue (2)', s && s.caisse.matin === 2);
  // FDJ : contrôle clôturé, écart négatif sans cause => coupe ; non clôturé => ignoré
  const sh = (id, date, quart) => ({ id, site: 'S', date, quart, employee_id: null });
  // RQ-S1a : verdict officiel lu tel quel (conforme / avec_ecart / a_regulariser) ; valide_le posé = contrôle clôturé
  const fd = (id, ecart, verdict, cloture) => ({ id: 'c' + id, ecart, resultat_controle: cloture ? verdict : null, valide_le: cloture ? '2026-11-27T10:00:00Z' : null });
  const mk = (list) => ({ shifts: list.map(x => Object.assign(sh(x[0], x[1], 'matin'), { fdj_cash_controls: x[2] })), ctrls: list.map(x => Object.assign({ shift_id: x[0] }, x[2])) });
  s = await serie([], mk([['f1', '2026-11-27', fd('1', -20, 'a_regulariser', true)], ['f2', '2026-11-26', fd('2', 0, 'conforme', true)]]));
  assert('FDJ manque clôturé non expliqué : série coupée (0)', s && s.fdj.matin === 0);
  s = await serie([], mk([['f1', '2026-11-27', fd('1', 20, 'a_regulariser', true)], ['f2', '2026-11-26', fd('2', -20, 'avec_ecart', true)]]));
  assert('FDJ excédent / manque expliqué : série continue (2)', s && s.fdj.matin === 2);
  s = await serie([], mk([['f1', '2026-11-27', fd('1', -20, 'a_regulariser', false)], ['f2', '2026-11-26', fd('2', 0, 'conforme', true)]]));
  assert('FDJ contrôle non clôturé : ignoré (1)', s && s.fdj.matin === 1);
  const bad = faux({ audits_caisse: [] }); const D0 = global.NexusEcartsDonnees; global.NexusEcartsDonnees = undefined;
  assert('moteur Écarts indisponible : null', (await D.chargerSeriesConformite(bad, 'S')) === null);
  global.NexusEcartsDonnees = D0;

  // Point 2 — le compteur du pilote suit la série, pas le nombre de visites
  ecrits = [];
  const exCaisse = ligne('caisse:quart:matin', 'caisse', 'ecart_caisse_recurrent', { preuve: { fermeture: { conformesConsecutifs: 8, derniereCle: '2026-11-28' } } });
  cl = faux({ nexus_risk_signals: [exCaisse] }, ecrits);
  await D.qualifierEtEnregistrerRisquesPilote(cl, 'S', { agregationCaisseParQuart: {}, ecartsOfficiels: { caisse: {}, fdj: {} }, seriesConformite: { caisse: { matin: 3 }, fdj: {} } });
  c = cand(ecrits, 'caisse:quart:matin');
  assert('caisse mesure absente : compteur conservé (8), pas de visite comptée', c && c.preuve.fermeture.conformesConsecutifs === 8);

  // Point 3 — jour de station indéterminé : série nulle, aucune progression
  const sauve = global.nexusAujourdhuiStation;
  delete global.nexusAujourdhuiStation;
  s = await D.chargerSeriesConformite(faux({ audits_caisse: [] }), 'S');
  assert('jour de station inconnu : série null', s === null);
  ecrits = [];
  cl = faux({ nexus_risk_signals: [ligne('inventaire:produit:Huile', 'inventaire', 'alerte_inventaire_recurrente')] }, ecrits);
  await D.qualifierEtEnregistrerRisquesPilote(cl, 'S', { alertesInventaire: {}, produitsInventaireMesures: { Huile: { natureConfirmee: null } } });
  c = cand(ecrits, 'inventaire:produit:Huile');
  assert('jour inconnu : aucune progression (4 reste 4)', c && c.preuve.fermeture.conformesConsecutifs === 4);
  global.nexusAujourdhuiStation = sauve;

  console.log(ok + '/' + total);
  process.exit(ok === total ? 0 : 1);
})();
