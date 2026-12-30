'use strict';
// Calculs de référence de la fiche PRIX-DU-MOIS-HISTORISES. Valeurs FICTIVES (Station A (fictive)), aucune donnée réelle, aucune base lue.
// Ce fichier fait deux choses, et rien d'autre :
//  1. il charge le VRAI moteur de production (nexus-carburant-moteur.js, resoudreTarifActifParmi) pour montrer ce qu'il fait des égalités de date d'effet ;
//  2. il recopie en JavaScript la règle SQL du trigger carburant_resoudre_prix_achat_snapshot (migration 20260818005346 : date_effet <= date_visite,
//     ordre date_effet décroissant puis created_at décroissant, une ligne) pour rejouer les cas de réception. Cette copie est un instrument de la fiche,
//     elle n'entre dans aucune page.
// Usage : node docs/conception/maquettes/prix-du-mois-calculs.js   (affiche les résultats ; le générateur de maquette les réutilise).
const path = require('path');
require(path.join(__dirname, '..', '..', '..', 'nexus-carburant-moteur.js'));
const M = globalThis.NexusCarburantMoteur;

// Règle du trigger SQL, recopiée : le tarif retenu pour une réception de date_visite, parmi les lignes DÉJÀ présentes au moment de l'insertion.
function triggerSql(lignesPresentes, dateVisite) {
  const ok = lignesPresentes.filter(t => t.date_effet <= dateVisite);
  ok.sort((a, b) => (a.date_effet < b.date_effet ? 1 : a.date_effet > b.date_effet ? -1 : (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0)));
  return ok[0] || null;
}

// Aide proposée (non livrée) : le tarif actif à une date ET le fait qu'il soit « du mois » (date d'effet dans le mois de la date demandée).
function prixALaDate(tarifs, dateISO) {
  const actif = M.resoudreTarifActifParmi(tarifs, dateISO);
  if (!actif) return { tarif: null, duMois: false };
  return { tarif: actif, duMois: actif.date_effet.slice(0, 7) === dateISO.slice(0, 7) };
}

const aout = { id: 'T-aout', date_effet: '2026-08-17', created_at: '2026-08-17T09:00:00Z', prix_achat_par_litre: 1.30, prix_vente_par_litre: 1.60 };
const dec1 = { id: 'T-dec-1', date_effet: '2026-12-01', created_at: '2026-12-10T09:00:00Z', prix_achat_par_litre: 1.42, prix_vente_par_litre: 1.74 };
const dec2 = { id: 'T-dec-2', date_effet: '2026-12-01', created_at: '2026-12-14T09:00:00Z', prix_achat_par_litre: 1.44, prix_vente_par_litre: 1.74 };

function calculer() {
  const r = {};
  // Cas 1 : égalité de date d'effet (correction dans le même mois). Le SQL départage par created_at ; la fonction JS dépend de l'ordre du tableau.
  r.egalite = {
    sql: triggerSql([aout, dec1, dec2], '2026-12-20').id,
    jsTrieNouveauDabord: M.resoudreTarifActifParmi([dec2, dec1, aout], '2026-12-20').id,
    jsTrieAncienDabord: M.resoudreTarifActifParmi([aout, dec1, dec2], '2026-12-20').id,
  };
  // Cas 2 : le tarif du 1er décembre est saisi le 10. Une réception du 5 décembre :
  //  a) créée le 5 (avant la saisie) : seul le tarif d'août existe, il est figé pour toujours ;
  //  b) saisie après coup (créée le 12, date_visite 5) : le tarif de décembre existe, il est retenu.
  r.reception = {
    creeeLe5: triggerSql([aout], '2026-12-05').id,
    creeeLe12ParRattrapage: triggerSql([aout, dec1], '2026-12-05').id,
    creeeLe5SansAucunTarif: triggerSql([], '2026-12-05'),
  };
  // Cas 3 : Verify lit à la date du quart (#762). Un quart du 3 décembre, relu le 12 : le tarif du 1er (saisi le 10) s'applique, c'est voulu.
  r.lectureALaDate = {
    quartDu3: M.resoudreTarifActifParmi([dec1, aout], '2026-12-03').id,
    quartDu3AvantSaisie: M.resoudreTarifActifParmi([aout], '2026-12-03').id,
  };
  // Cas 4 : mois sans saisie. Le tarif actif existe (celui d'août) mais n'est pas « du mois ».
  r.moisSansSaisie = {
    decembreSansSaisie: prixALaDate([aout], '2026-12-20'),
    decembreAvecSaisie: prixALaDate([aout, dec1], '2026-12-20'),
    avantTout: prixALaDate([], '2026-12-20'),
  };
  return r;
}

module.exports = { calculer, triggerSql, prixALaDate, aout, dec1, dec2, M };

if (require.main === module) {
  const r = calculer();
  const ids = x => (x && x.tarif ? { tarif: x.tarif.id, duMois: x.duMois } : { tarif: null, duMois: x.duMois });
  console.log(JSON.stringify({
    egalite: r.egalite, reception: r.reception, lectureALaDate: r.lectureALaDate,
    moisSansSaisie: { decembreSansSaisie: ids(r.moisSansSaisie.decembreSansSaisie), decembreAvecSaisie: ids(r.moisSansSaisie.decembreAvecSaisie), avantTout: ids(r.moisSansSaisie.avantTout) },
  }, null, 2));
}
