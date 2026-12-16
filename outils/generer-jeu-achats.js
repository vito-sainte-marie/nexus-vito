// Générateur déterministe de jeux fictifs pour Optima (PA-4 : mesures de performance à 10, 100, 1 000 et 3 000 références).
// Aucune donnée réelle : mêmes entrées qu'un jeu écrit à la main (JEU_FICTIF_ACHATS_V1), produites par une graine fixe. Outil de test, jamais chargé par une page.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
function base() { const g = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'nexus-achats-jeu-fictif.js'), 'utf8'), g); return g.JEU_FICTIF_ACHATS_V1; }
function aleatoire(graine) { let x = graine >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
const arr2 = (v) => Math.round(v * 100) / 100;
// Types de références, dans l'ordre d'un cycle : couvert, partiel, prix d'achat manquant, sans vente, rupture, prix de vente nul.
const TYPES = ['couvert', 'partiel', 'prix_manquant', 'sans_vente', 'rupture', 'pv_nul', 'couvert', 'partiel', 'couvert', 'partiel'];
function generer(n, graine) {
  const J = JSON.parse(JSON.stringify(base())), a = aleatoire(graine || 1), refs = [];
  const cats = ['A', 'B', 'C'];
  for (let i = 0; i < n; i++) {
    const type = TYPES[i % TYPES.length], num = String(i + 1).padStart(4, '0'), pa = arr2(0.5 + a() * 5), pv = arr2(pa * (1.3 + a() * 1.2));
    const delai = i % 3 === 0 ? null : (i % 3 === 1 ? 30 : 45), horizon = delai || 30;
    const ventes30 = type === 'sans_vente' ? 0 : Math.round(5 + a() * 120), stock = type === 'rupture' ? 0 : Math.round(a() * 200);
    const quantite = Math.round(20 + a() * 200), achat = arr2(quantite * pa);
    const attrib = type === 'couvert' ? Math.min(quantite, Math.round(quantite * (0.9 + a() * 0.6))) : Math.round(quantite * (0.2 + a() * 0.6));
    const r = { id: 'REF-' + num, libelle: 'Référence fictive ' + num, categorie: cats[i % 3], note: '', stock, prix_achat_ht: type === 'prix_manquant' ? null : pa, prix_vente_ht: type === 'pv_nul' ? 0 : pv, delai_fournisseur_jours: delai, ventes_unites: { mois: ventes30, '30j': ventes30, annee: ventes30 * 11 } };
    const sans = type === 'prix_manquant' || type === 'pv_nul';
    r.commande = sans || type === 'sans_vente' ? null : { quantite, achat_ht: achat, ca_ht: arr2(attrib * pv), ventes_attribuables: attrib };
    if (r.commande) r.analyse = { date_livraison: '2026-11-30', jours_ecoules: 15, ventes_observees: Math.round(attrib * 15 / horizon * 10000) / 10000, ventes_echeance: attrib, stock_initial: 0 };
    // Champs historiques de lecture (anciens écrans) : valeurs ordinaires, jamais lues par la vue d'ensemble de PA-4.
    const nd = (m) => ({ v: null, f: 'non_disponible', m });
    r.marge_unitaire = sans ? nd(type === 'pv_nul' ? 'prix_vente_nul' : 'prix_achat_absent') : { v: arr2(pv - pa), f: 'mesure' };
    r.taux_marge = sans ? nd('prix_achat_absent') : { v: arr2((pv - pa) / pa * 100), f: 'mesure' };
    r.taux_marque = sans ? nd('prix_achat_absent') : { v: arr2((pv - pa) / pv * 100), f: 'mesure' };
    r.valeur_stock = type === 'prix_manquant' ? nd('prix_achat_absent') : { v: arr2(stock * pa), f: 'estime', h: 'stock théorique' };
    r.autonomie_j = ventes30 === 0 ? nd('aucune_vente_observee') : { v: arr2(stock / (ventes30 / 30)), f: 'estime', h: 'rythme des 30 derniers jours' };
    r.couverture = r.commande ? { v: arr2(r.commande.ca_ht / achat * 100), f: 'estime', h: 'délai fournisseur supposé : 30 jours' } : nd(sans ? (type === 'pv_nul' ? 'prix_vente_nul' : 'prix_achat_absent') : 'ca_attribuable_absent');
    r.besoin = r.commande ? { v: arr2(Math.max(0, achat - r.commande.ca_ht)), f: 'estime', h: 'délai fournisseur supposé : 30 jours' } : nd('ca_attribuable_absent');
    r.fiabilite = sans ? 'non_disponible' : 'estime';
    if (sans) r.motif = type === 'pv_nul' ? 'prix_vente_nul' : 'prix_achat_absent';
    refs.push(r);
  }
  J.references = refs;
  // Référence prioritaire : la plus forte valeur immobilisée parmi celles dont le prix d'achat est connu (règle du cahier, en entrée du jeu).
  let best = null; refs.forEach((r) => { if (r.prix_achat_ht !== null && (best === null || r.stock * r.prix_achat_ht > best.stock * best.prix_achat_ht)) best = r; });
  J.action = { ref: best ? best.id : null, libelle: 'À examiner : ' + (best ? best.libelle : ''), regle: 'Plus forte valeur immobilisée parmi les références dont le prix d\'achat est connu.' };
  const g = refs.find((r) => r.analyse); J.graphique = g ? { ref: g.id, note: 'Entrées seulement.', jours_ecoules: 15, ventes_observees: g.analyse.ventes_observees, stock_initial: 0 } : J.graphique;
  return J;
}
module.exports = { generer };
if (require.main === module) { const n = Number(process.argv[2] || 100); process.stdout.write('(function(g){g.JEU_FICTIF_ACHATS_V1=' + JSON.stringify(generer(n, 7)) + ';})(window);\n'); }
