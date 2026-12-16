// Adaptateur d'imports simulé pour les épreuves navigateur d'Optima (PA-3).
// La page branchée lit nexus-achats-import.js. Les épreuves de présentation (PA-1, PA-4) gardent le jeu fictif comme
// source : ce module fabrique un script servi à la place de nexus-achats-import.js, qui rend le jeu au format de la vue
// de l'adaptateur (périodes datées, ventes de la fenêtre, ventes par jour). Aucune base, aucun réseau : valeurs fictives.
'use strict';
const PERIODES = "var P={mois:{debut:'2026-12-01',fin:'2026-12-15'},'30j':{debut:'2026-11-16',fin:'2026-12-15'},annee:{debut:'2026-01-01',fin:'2026-12-15'}};";
const CORPS = PERIODES
  + "var cle=function(k){return P[k].debut+'_'+P[k].fin;};g.__LECTURES_IMPORT=[];"
  + "g.NexusAchatsImport={chargerVue:function(client,emp,deps){var per=deps&&deps.periode;g.__LECTURES_IMPORT.push(per?per.debut+'_'+per.fin:'defaut');var M=g.NexusAchatsMoteur,v=JSON.parse(JSON.stringify(J));"
  + "var choix=per?Object.keys(P).filter(function(k){return P[k].debut===per.debut&&P[k].fin===per.fin;})[0]:'mois';"
  + "v.periodes=J.periodes.map(function(p){return {id:cle(p.id),libelle:p.libelle,debut:P[p.id].debut,fin:P[p.id].fin};});v.periode=P[choix];"
  + "v.references.forEach(function(r){var u={};Object.keys(r.ventes_unites).forEach(function(k){u[cle(k)]=r.ventes_unites[k];});r.ventes_fenetre=r.ventes_unites['30j'];"
  + "r.ventes_jour=M.ventesJournalieres({quantite:r.ventes_unites['30j'],jours:J.historique_ventes_jours}).calendaire;r.ventes_unites=u;});return Promise.resolve(v);},"
  + "fraicheur:function(){return Promise.resolve(J.actualisation);}};";
// j : un jeu au format JEU_FICTIF_ACHATS_V1. Rend le texte du script à servir sous le nom nexus-achats-import.js.
const importSimule = (j) => '(function(g){var J=' + JSON.stringify(j) + ';' + CORPS + '})(window);\n';
// Ancienne page (avant PA-3) : elle chargeait le jeu par son propre fichier.
const jeuAvant = (j) => '(function(g){g.JEU_FICTIF_ACHATS_V1=' + JSON.stringify(j) + ';})(window);\n';
module.exports = { importSimule, jeuAvant };
