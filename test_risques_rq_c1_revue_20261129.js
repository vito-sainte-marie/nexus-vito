// RQ-C1 — revue #436 : points 1 (mesuré ≠ absent), 2 (série réelle), 3 (jour de station). node test_risques_rq_c1_revue_20261129.js
global.window = global;
require('./nexus-ecarts-moteur.js');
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

  // Point 2 — série réelle, chargée via client factice
  const audit = (date, quart, p, b) => ({ date, quart, valide_le: date + 'T20:00:00Z', ecart_piste: p, ecart_boutique: b, ecart_piste_valide: null, ecart_boutique_valide: null });
  const tables = { audits_caisse: [
    audit('2026-11-25', 'matin', 0, 0), audit('2026-11-26', 'matin', 0, 0), audit('2026-11-27', 'matin', 0, 0),
    audit('2026-11-27', 'matin', 0, 0), // doublon du même jour : compte une fois
    audit('2026-11-24', 'matin', 5, 0), // non conforme, plus ancien : coupe la série
    audit('2026-11-23', 'matin', 0, 0),
    { date: '2026-11-28', quart: 'matin', valide_le: null, ecart_piste: 9, ecart_boutique: 9 }, // non validé : ignoré
    audit('2026-11-27', 'soir', 0, 0), audit('2026-11-28', 'soir', 3, 0),
  ], fdj_shifts: [], fdj_cash_controls: [] };
  let s = await D.chargerSeriesConformite(faux(tables), 'S');
  assert('série caisse matin = 3 (dédoublonnée, coupée au non conforme)', s && s.caisse.matin === 3);
  assert('série caisse soir = 0 (dernier jour non conforme)', s && s.caisse.soir === 0);
  tables.audits_caisse = [audit('2026-11-27', 'matin', 7, 0)];
  tables.audits_caisse[0].ecart_piste_valide = 0; tables.audits_caisse[0].ecart_boutique_valide = 0;
  s = await D.chargerSeriesConformite(faux(tables), 'S');
  assert('écart final validé (0) l\'emporte sur le brut', s && s.caisse.matin === 1);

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
  s = await D.chargerSeriesConformite(faux(tables), 'S');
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
