// IMPORT-CADENCE : câblage des quatre pages sur les deux RPC serveur. Node pur, aucune base.
const assert = require('assert');
const fs = require('fs');
let n = 0;
const lire = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const ok = (nom, f) => { f(); n++; };

const P = lire('NEXUS-Parametres-Station-v1.html');
ok('param chip', () => assert(/data-target="secImports"[^>]*>(?:<img[^>]*>)?[^<]*Imports Decenium/.test(P)));
ok('param section', () => ['id="secImports"', 'id="impJour"', 'id="impHeure"', 'id="impExports"', 'id="impEnregistrer"', 'id="impResultat"', 'id="impEtat"'].forEach(s => assert(P.includes(s), s)));
ok('param rpc', () => { assert(P.includes("rpc('import_cadence_etat')")); assert(P.includes("rpc('import_rappel_regler'")); });
ok('param textes', () => ['Rappel enregistré', 'Réglage indisponible', 'Erreur d\'enregistrement'].forEach(s => assert(P.includes(s), s)));
ok('param sans localStorage', () => {
  const i = P.indexOf('IMPORT-CADENCE'); const bloc = P.slice(P.indexOf("rpc('import_cadence_etat')") - 400, P.indexOf("rpc('import_cadence_etat')") + 2500);
  assert(i >= 0 && !/localStorage/.test(bloc));
});

const R = lire('NEXUS-Produits-v1.html');
ok('produits bannière', () => ['id="impBanniere"', 'id="impBanTitre"', 'id="impBanTexte"', 'id="impBanLien"', 'Ouvrir l\'import'].forEach(s => assert(R.includes(s), s)));
ok('produits titres', () => ['Imports Decenium à jour', 'Import Decenium à faire', 'Import Decenium en retard de', 'Aucun import Decenium sur cette station'].forEach(s => assert(R.includes(s), s)));
ok('produits rpc + garde', () => { assert(R.includes("rpc('import_cadence_etat')")); assert(/if \(APERCU || typeof nexusClient\.rpc/.test(R.slice(R.indexOf("rpc('import_cadence_etat')") - 600, R.indexOf("rpc('import_cadence_etat')")))); });
ok('produits lien validé', () => assert(R.includes('NEXUS-Import-v1.html?periodeDebut=')));

const I = lire('NEXUS-Import-v1.html');
ok('import préremplissage', () => {
  const b = I.slice(I.indexOf('IMPORT-CADENCE'), I.indexOf('IMPORT-CADENCE') + 900);
  assert(b.includes("URLSearchParams") && b.includes('Date.parse'));
  assert(b.includes("getElementById('periodeDebut').value") && b.includes("getElementById('periodeFin').value"));
  assert(!/lancerImport|creerBatchEtStaging/.test(b), 'le préremplissage ne déclenche rien');
});

const A = lire('NEXUS-App-v1.html');
ok('app rappel réservé aux managers', () => {
  const i = A.indexOf("rpc('import_cadence_etat')"); assert(i > 0);
  assert(/estNiveauManager/.test(A.slice(i - 700, i)));
  assert(A.includes('Import Decenium'));
});

// Corrections de la revue 7259123363 (#439)
ok('app rappel additif', () => {
  assert(A.includes('IMPORT_DECENIUM_RAPPEL') && /if \(IMPORT_DECENIUM_RAPPEL\) html \+= ' <span class="badge-urgent">● Import Decenium/.test(A)); // le rappel système s'ajoute au badge, il n'est plus compté dans le calendrier (retiré)
  assert(A.includes('navRappelsImport'));
  assert(/jamais: 'Aucun import Decenium'[^\n]*\|\| 'Import Decenium à faire'\) \+ per/.test(A), 'le suffixe de période couvre les trois textes');
});
ok('pastille sur Explorer NEXUS', () => {
  assert(A.includes('id="plusToggleBadge"'));
  const f = A.slice(A.indexOf('function majRappelsMenu'), A.indexOf('majRappelsMenu();'));
  assert(/plusToggleBadge[\s\S]*IMPORT_DECENIUM_RAPPEL \? '<span class="badge-urgent">● Import Decenium<\/span>' : ''/.test(f), 'pastille posée et retirée par majRappelsMenu');
});
const RP = lire('NEXUS-Parametres-Rappels-v1.html');
ok('rappels entrée système', () => {
  assert(RP.includes('id="rappelImportDecenium"') && RP.includes("rpc('import_cadence_etat')"));
  assert(RP.includes('rappel système, non supprimable') && RP.includes('Aucun import Decenium'));
});
ok('station non évaluable', () => {
  assert(P.includes('evaluable === false') && P.includes('Fuseau horaire de la station à renseigner') && P.includes('Station introuvable'));
  assert(!/undefined/.test(P.slice(P.indexOf("rpc('import_cadence_etat')"), P.indexOf("rpc('import_cadence_etat')") + 2500)));
});
ok('charte produits', () => {
  assert(/\.imp-ban\{[^}]*border-radius:12px/.test(R), 'carte 12 px');
  assert(/\.imp-ban-btn\{[^}]*border-radius:8px/.test(R), 'bouton 8 px');
});

// Migration : les deux fonctions existent, réservées aux rôles manager et gérant, sans droit pour anon.
const M = lire('supabase/migrations/20261129160000_import_cadence.sql');
ok('migration fonctions', () => { assert(/function public\.import_rappel_regler/.test(M)); assert(/function public\.import_cadence_etat/.test(M)); assert(/from anon/.test(M)); });
console.log('test_import_cadence_ui_20261129 : ' + n + ' vérifications OK');
