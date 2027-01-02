'use strict';
// MARGE-STOCK-CARBURANT (lot 2) : intégration dans Carburants Performance (Pilotage) et garde-fous (fiche 2.3, 8 ; épreuves 10, 14, 18). Un mutant par garde.
const assert = require('assert');
const O = require('./marge-outils-epreuves.js');

function epreuves(H, SRC) {
  const E = [];
  const t = (nom, f) => E.push([nom, f]);
  t('la rubrique REMPLACE le titre « Économie du stock carburant » ; la clé d\'accordéon economie est conservée', () => {
    assert.ok(H.includes('data-accordion="economie"')); assert.ok(H.includes('<span class="accordion-titre">Marge et stock carburant</span>')); assert.ok(H.includes('<span class="accordion-sous">Marge sur les ventes et évolution par carburant</span>'));
    assert.ok(!H.includes('<span class="accordion-titre">Économie du stock carburant</span>'));
  });
  // LOT 3 (décision 7) : ancien attendu « pied Tarifs et coût moyen du stock, étiqueté marge potentielle non réalisée » ; nouvel attendu : pied « Tarifs en vigueur », sans coût moyen ni valeur de stock.
  t('le pied replié s\'appelle « Tarifs en vigueur » : tarifs, panneau de gestion, aucun coût moyen ni valeur de stock', () => {
    const i = H.indexOf('id="margePied"'); assert.ok(i > 0); const pied = H.slice(i, H.indexOf('id="bodyEconomie"') > i ? H.length : H.length);
    assert.ok(/id="margePied" hidden>/.test(H)); assert.ok(H.indexOf('id="economieZone"') > i && H.indexOf('id="tarifsPanel"') > i && H.indexOf('id="lienGererTarifs"') > i, 'économie, panneau des tarifs et lien dans le pied');
    assert.ok(!H.includes('Marge potentielle du stock en cuve')); assert.ok(H.includes('aria-expanded="false" aria-controls="margePied">Tarifs en vigueur')); assert.ok(!H.includes('Tarifs et coût moyen du stock'));
    assert.ok(pied.length > 0);
  });
  t('les autres analyses de la page ne changent pas : les huit accordéons existent toujours', () => {
    ['livraison', 'stock', 'ventes', 'repartition', 'moteur', 'analyse', 'economie', 'historique'].forEach(a => assert.ok(H.includes('data-accordion="' + a + '"'), a));
    assert.ok(H.includes('async function chargerEtRendreEconomie()') && H.includes('function renderTarifsPanel()'), 'le panneau de gestion des tarifs sert toujours (pied)');
    const a = H.indexOf('async function chargerEtRendreEconomie()'), b = H.indexOf('let MARGE_TYPE'); const pied = H.slice(a, b);
    assert.ok(!/calculerCmpProgressif|calculerEffetPrixStockHerite|libelleCmp|Coût moyen pondéré|Valeur du stock|chargerLivraisonsCouteesCarburant/.test(pied), 'aucun ancien calcul dans le pied');
    assert.ok(pied.includes('NexusPeriodes.dateDuJourStation(new Date(), FUSEAU_STATION)') && !/todayISO\(|toISOString/.test(pied), 'le jour du pied est celui de la station');
    assert.ok(pied.includes('NexusCarburantCoutInstantane.tarifsEnVigueur(') && pied.includes('piedTarifs(') && pied.includes('lectureAutorisee('), 'le pied lit la fonction pure et vérifie le rôle avant la lecture');
    assert.ok(pied.indexOf('lectureAutorisee(') < pied.indexOf('chargerInstantane('), 'rôle vérifié AVANT la lecture');
  });
  t('trois scripts ajoutés, chacun avec ?v=, après le moteur carburant', () => {
    ['nexus-carburant-marge.js', 'nexus-carburant-marge-donnees.js', 'nexus-carburant-marge-affichage.js'].forEach(f => assert.ok(new RegExp('<script defer src="' + f.replace(/\./g, '\\.') + '\\?v=[^"]+"></script>').test(H), f));
    assert.ok(H.indexOf('nexus-carburant-moteur.js?v=') < H.indexOf('nexus-carburant-marge.js?v='));
    assert.ok(H.indexOf('nexus-formats-fr.js?v=') < H.indexOf('nexus-carburant-marge-affichage.js?v='));
  });
  t('la rubrique ouvre au chargement et se branche une fois', () => { assert.strictEqual((H.match(/chargerEtRendreMarge\(\);/g) || []).length >= 2, true); assert.ok(H.includes('brancherMarge();')); });
  t('le jour est celui de la station, jamais l\'horloge de l\'appareil ni todayISO()', () => {
    const a = H.indexOf('async function chargerEtRendreMarge()'), b = H.indexOf('function brancherMarge()'); const bloc = H.slice(a, b);
    assert.ok(bloc.includes('NexusPeriodes.dateDuJourStation(new Date(), FUSEAU_STATION)')); assert.ok(!/todayISO\(/.test(bloc)); assert.ok(!/getDate\(|getFullYear\(|getMonth\(/.test(bloc));
  });
  t('lecture seule : aucune écriture ni rpc dans les trois modules', () => { ['donnees', 'noyau', 'affichage'].forEach(k => assert.ok(!/\.(insert|update|upsert|delete|rpc)\s*\(/.test(SRC[k]), k)); });
  t('noyau et rendu purs : ni horloge, ni réseau, ni lecture de fichier', () => { ['noyau', 'affichage'].forEach(k => assert.ok(!/Date\.now|new Date\(\)|setTimeout|setInterval|fetch\(|require\(|XMLHttpRequest/.test(SRC[k]), k)); });
  t('la lecture des livraisons n\'a plus la limite de 60 : elle est bornée par la date (visites jusqu\'à la fin de la période), par pages', () => {
    assert.ok(/\.lte\('date_visite', fin\)/.test(SRC.donnees)); assert.ok(!/limit\(60\)|, 60\)/.test(SRC.donnees)); assert.ok(/range\(p \* PAGE/.test(SRC.donnees)); assert.ok(/tronque: true/.test(SRC.donnees));
  });
  t('mise en page : mots jamais coupés (une ligne par cellule), mesuré dans le navigateur par test_carburant_marge_page_reelle.js', () => { assert.ok(/\.marge-table\{width:100%; border-collapse/.test(H)); assert.ok(!/\.marge-table\{[^}]*table-layout:fixed/.test(H)); assert.ok(/\.marge-table th, \.marge-table td\{[^}]*white-space:nowrap/.test(H)); assert.ok(!/\.marge-table th, \.marge-table td\{[^}]*overflow-wrap:anywhere/.test(H)); });
  t('aucun mot « bénéfice » dans les trois modules', () => { ['noyau', 'donnees', 'affichage'].forEach(k => assert.ok(!/bénéfice/i.test(SRC[k]), k)); });
  t('la mention « estimée » vient de l\'état porté par la donnée, jamais d\'une comparaison faite dans la page', () => { const a = H.indexOf('async function chargerEtRendreMarge()'), b = H.indexOf('function brancherMarge()'); assert.ok(!/estim/i.test(H.slice(a, b))); });
  return E;
}
const LIRE = (f) => O.lire(f);
function executer(H, SRC) { const e = []; epreuves(H, SRC).forEach(([n, f]) => { try { f(); } catch (x) { e.push(n + ' : ' + String(x.message).split('\n')[0].slice(0, 140)); } }); return e; }

const H = LIRE('NEXUS-Carburants-Pilotage-v1.html');
const e0 = executer(H, O.SRC); assert.deepStrictEqual(e0, [], e0.join('\n'));
epreuves(H, O.SRC).forEach(([n]) => console.log('OK ' + n));

// LOT 3c (décision 8) : ancien attendu « Brief et Rapport inchangés : ils ne chargent aucun des modules marge, ils gardent resumerEffetPrixCarburants » ; nouvel attendu : ils ne rendent PAS la rubrique
// (ni carte, ni détail : NexusCarburantMargeAffichage.rendre n'y est jamais appelé), ils ne lisent que le résumé « Effet des changements de tarif sur la marge », et le module de données du Brief reste sans marge.
['NEXUS-Brief-v1.html', 'NEXUS-Rapport-v1.html'].forEach(f => {
  const s = LIRE(f); assert.ok(!/NexusCarburantMargeAffichage\.(rendre|brancher)\(|id="margeZone"/.test(s), f + ' ne rend pas la rubrique'); assert.ok(/NexusCarburantMargeResume\.chargerResumeEffetTarif\(/.test(s), f + ' lit le résumé');
});
assert.ok(!/nexus-carburant-marge|NexusCarburantMarge/.test(LIRE('nexus-brief-donnees.js')), 'le module de données du Brief ne branche pas la marge'); assert.ok(!LIRE('nexus-brief-donnees.js').includes('resumerEffetPrixCarburants'));
console.log('OK Brief et Rapport : ils ne rendent pas la rubrique, ils lisent seulement le résumé de l\'effet des tarifs');

// Pages gelées jamais touchées par ce lot : aucune ne cite la rubrique
['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'nexus-lecture-code.js'].forEach(f => {
  try { assert.ok(!/nexus-carburant-marge|NexusCarburantMarge/.test(LIRE(f)), f); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
});
console.log('OK pages gelées : aucune ne cite la rubrique');

const MUT = [
  ['ancien titre rétabli', '<span class="accordion-titre">Marge et stock carburant</span>', '<span class="accordion-titre">Économie du stock carburant</span>', 'H'],
  ['pied non replié', 'id="margePied" hidden>', 'id="margePied">', 'H'],
  ['script sans ?v=', H.match(/nexus-carburant-marge-donnees\.js\?v=[^"]+/)[0], 'nexus-carburant-marge-donnees.js', 'H'],   // le build réécrit le suffixe : on le lit dans l'arbre éprouvé
  ['horloge de l\'appareil', 'const aujourdhui = NexusPeriodes.dateDuJourStation(new Date(), FUSEAU_STATION)', 'const aujourdhui = todayISO()', 'H'],
  ['pied : horloge de l\'appareil', 'const jour = NexusPeriodes.dateDuJourStation(new Date(), FUSEAU_STATION)', 'const jour = new Date().toISOString().slice(0, 10)', 'H'],
  ['mots coupés de nouveau (cellules sans nowrap)', 'text-align:left; white-space:nowrap; position:relative;}', 'text-align:left; position:relative;}', 'H'],
  ['ancien coût moyen rétabli dans le pied', "zone.innerHTML = R.piedTarifs(NexusCarburantCoutInstantane.tarifsEnVigueur(", "const cmp = M.calculerCmpProgressif([]); zone.innerHTML = R.piedTarifs(NexusCarburantCoutInstantane.tarifsEnVigueur(", 'H'],
  ['pied sans vérification du rôle', "if (!NexusCarburantCoutChargement.lectureAutorisee(MANAGER_COURANT, SITE_ID)) { zone.innerHTML = R.piedIndisponible(true); return; }", "", 'H'],
  ['ancien libellé du pied rétabli', 'aria-controls="margePied">Tarifs en vigueur', 'aria-controls="margePied">Tarifs et coût moyen du stock', 'H'],
  ['ancien accordéon supprimé', 'data-accordion="economie"', 'data-accordion="economie-retire"', 'H'],
  ['écriture dans le module de lectures', "const { data, error } = await client.from('station_config').select('horaires')", "await client.from('station_config').update({}); const { data, error } = await client.from('station_config').select('horaires')", 'donnees'],
  ['limite de 60 livraisons rétablie', ".lte('date_visite', fin)", ".lte('date_visite', fin).limit(60)", 'donnees'],
  ['horloge dans le noyau', "const f = fenetres(type, aujourdhui);", "const f = fenetres(type, new Date().toISOString().slice(0, 10));", 'noyau'],
  ['mot interdit dans le rendu', ">Marge brute sur les ventes</h3>", ">Bénéfice brut sur les ventes</h3>", 'affichage'],
  ['mention calculée dans la page', "const resultat = NexusCarburantMarge.analyserMarge(", "const estimee = true; const resultat = NexusCarburantMarge.analyserMarge(", 'H'],
];
const surv = [];
MUT.forEach(([nom, avant, apres, cible]) => {
  const base = cible === 'H' ? H : O.SRC[cible]; const n = base.split(avant).length - 1;
  assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
  const H2 = cible === 'H' ? H.replace(avant, apres) : H; const S2 = Object.assign({}, O.SRC); if (cible !== 'H') S2[cible] = O.SRC[cible].replace(avant, apres);
  if (executer(H2, S2).length === 0) surv.push(nom);
});
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + MUT.length + ' mutants tués');
