'use strict';
// Enquête de recette (Guardian 8294560379, point 2), valeurs FICTIVES : la trace `facture` d'une ligne confirme-t-elle le coût ? Pourquoi la part confirmée peut-elle être nulle ?
// Constat figé ici : (a) la trace confirme la COUCHE (source « Facture fournisseur ») ; (b) sans autre cause le mois est « ok » et 100 % confirmé ;
// (c) un écart de jauge d'origine inconnue rend le MOIS « estimé » et le moteur (#814, coutsParVente) marque alors TOUTES les ventes du mois estimées : la confirmation d'achat est masquée. Écart du moteur, non corrigé ici.
const assert = require('assert');
const C = require('./nexus-carburant-cout-couches.js'), MG = require('./nexus-carburant-marge.js');
const St = (l, c) => ({ litres: l, cout: c, origine: 'stock_du_1er' });
const run = (relevé, traces, src) => C.coutDesVentesDuMois({ carburant: 'go', mois: '2026-12', methode: C.METHODES_COUT_CARBURANT.go, couchesAttendues: [St(2000, 1.0), St(6000, 1.1)],
  releveDu1er: { litres: relevé, date: '2026-12-01', dateMesure: '2026-12-01' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'd1' }],
  ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 17000, position: 'apres' }], tarifDuMois: src || { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, tracesLignes: traces });
const couche = (r) => r.synthese.effetTarif.parCouche.find((c) => c.origine === 'livraison' || c.source.code === 'facture_fournisseur' || c.source.code === 'gros_maximal_lettre').source.code;
const vente = (r) => MG.coutsParVente({ lignes: [{ mois: '2026-12', carburant: 'go', resultat: r }] }, 'go').parVente.v;
const a = run(8000, { d1: 'facture' });
assert.strictEqual(a.synthese.etat, 'calcule'); assert.deepStrictEqual(a.synthese.causesEstime, []); assert.strictEqual(couche(a), 'facture_fournisseur'); assert.strictEqual(vente(a).estime, false);
const b = run(8000, {}, { prix: 1.2, sourceType: 'bareme' }); assert.strictEqual(b.synthese.etat, 'estime'); assert.ok(b.synthese.causesEstime.indexOf('origine_prix_a_confirmer') >= 0); assert.strictEqual(vente(b).estime, true);
const c = run(8300, { d1: 'facture' });
assert.strictEqual(couche(c), 'facture_fournisseur', 'la trace confirme bien la couche même si le mois est estimé'); assert.deepStrictEqual(c.synthese.causesEstime, ['ecart_jaugeage']);
assert.strictEqual(vente(c).estime, true, 'ÉCART DU MOTEUR (#814) : l\'écart de jauge efface la confirmation d\'achat de toutes les ventes du mois');
console.log('OK enquête : facture confirme la couche ; part nulle = mois estimé par écart de jauge (moteur #814)');
