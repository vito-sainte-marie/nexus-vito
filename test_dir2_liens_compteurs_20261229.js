'use strict';
// DIR-2 : « Liens et compteurs : une ligne, une destination ». Règle 12.10 : règle, épreuve, mutants (un par cas).
// (a) favori Cockpit de Pulse : description fixe, sans chiffre ni badge, identique dans tous les états (a1, arbitrage du gérant du 29/12) ;
// (b) alerte d'inventaire critique : le lien dit « tous jours confondus » et ouvre le contrôle inventaire (b1) ;
// (c) Opérations : « Écarts de caisse à corriger » ne porte que la caisse (Verify), l'inventaire a sa propre ligne (contrôle inventaire) ;
// (d) Cockpit : un seul nom par chiffre (« Interventions », « Organiser ») ;
// (e) retour : groupe ouvert et défilement restitués au retour navigateur seulement, jamais dans une adresse.
// Indépendant d'origin/production et de l'horloge : tout est lu dans l'arbre de travail, aucune date n'est injectée.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const lire = f => fs.readFileSync(f, 'utf8');
let n = 0, rouge = 0;
function ok(c, m) { if (c) { n++; console.log('  ok  ' + m); } else { rouge++; console.error('  ÉCHEC ' + m); process.exitCode = 1; } }
function muter(src, de, vers) {
  const i = src.indexOf(de);
  if (i < 0 || src.indexOf(de, i + 1) >= 0) throw new Error('ancre de mutant absente ou non unique : ' + de.slice(0, 60));
  return src.slice(0, i) + vers + src.slice(i + de.length);
}
function exigerRouge(nom, garde, source, mutant) {
  let verdict;
  try { verdict = garde(source) && !garde(mutant(source)); } catch (e) { verdict = false; }
  ok(verdict, 'mutant « ' + nom + ' » : la garde passe sur le fichier réel et rougit sur le mutant');
}
const corps = (src, debut) => {
  const i = src.indexOf(debut); if (i < 0) throw new Error('fonction absente : ' + debut);
  let p = src.indexOf('{', i), d = 0, j = p;
  for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (d === 0) break; } }
  return src.slice(i, j + 1);
};

const APP = lire('NEXUS-App-v1.html');
const CKP = lire('NEXUS-Cockpit-v2.html');
const BRF = lire('NEXUS-Brief-v1.html');
const PRI = lire('nexus-pulse-priorites.js');
const SEC = lire('nexus-secteurs-moteur.js');

// ---------------------------------------------------------------- (a) favori Cockpit
console.log('(a) favori Cockpit de Pulse');
const TEXTE_FAVORI = 'Urgences et interventions du jour';
function descriptionFavori(app) {
  const c = app.indexOf("  const DESCRIPTION_FAVORI_COCKPIT = ");
  const ligne = app.slice(c, app.indexOf('\n', c));
  const f = corps(app, 'function descriptionRaccourci(href, ctx)');
  const ctx = vm.createContext({ RACCOURCIS_CATALOGUE: {}, descriptionTempoHome: () => 'tempo' });
  vm.runInContext(ligne.replace('const ', 'var ') + '\n' + f.replace('function descriptionRaccourci', 'var descriptionRaccourci = function'), ctx);
  return (c2) => ctx.descriptionRaccourci('NEXUS-Cockpit-v2.html', c2);
}
const ETATS = [
  {}, { nbPriorites: 0, nbASurveiller: 0, meilleureOpportunite: 0, nbRecommandations: 0 },
  { nbPriorites: 3, nbASurveiller: 2, meilleureOpportunite: 1200, nbRecommandations: 3 },
  { nbPriorites: 120, nbASurveiller: 40, meilleureOpportunite: 99999, nbRecommandations: 120 },
  { nbPriorites: 0, nbASurveiller: 5, meilleureOpportunite: 0 }, { nbPriorites: 1, controlesVerify: 4 },
  { nbPriorites: null, nbASurveiller: null, meilleureOpportunite: null, nbRecommandations: null },
];
function gardeFavori(app) {
  const d = descriptionFavori(app);
  return ETATS.every(e => d(e) === TEXTE_FAVORI);
}
ok(gardeFavori(APP), 'le favori Cockpit dit « ' + TEXTE_FAVORI + ' » dans les ' + ETATS.length + ' états (urgences, aucune urgence, lecture en échec)');
ok(!/[0-9<>]/.test(TEXTE_FAVORI) && !/URGENT|NON LU/.test(TEXTE_FAVORI), 'aucun chiffre ni badge dans le texte du favori');
ok(!/descriptionCockpitHome/.test(APP) && !/Rien à analyser/.test(APP), 'plus de calcul de favori (descriptionCockpitHome retirée), plus de « Rien à analyser pour l’instant »');
ok(/ctx\.nbRecommandations > 0 \? `<span style="color:var\(--cyan\);">\$\{ctx\.nbRecommandations\} priorité/.test(APP), 'le favori Produits garde son compteur (hors périmètre)');
exigerRouge('le nombre de priorités revient dans la description', gardeFavori, APP,
  s => muter(s, 'return DESCRIPTION_FAVORI_COCKPIT;', "return ctx.nbPriorites > 0 ? ctx.nbPriorites + ' priorités' : DESCRIPTION_FAVORI_COCKPIT;"));
exigerRouge('« Rien à analyser » revient quand la liste est vide', gardeFavori, APP,
  s => muter(s, 'return DESCRIPTION_FAVORI_COCKPIT;', "return ctx.nbPriorites === 0 ? 'Rien à analyser pour l\\u2019instant' : DESCRIPTION_FAVORI_COCKPIT;"));
exigerRouge('un badge URGENT revient', gardeFavori, APP,
  s => muter(s, 'return DESCRIPTION_FAVORI_COCKPIT;', "return ctx.nbPriorites > 0 ? DESCRIPTION_FAVORI_COCKPIT + ' <span class=\"badge-urgent\">URGENT</span>' : DESCRIPTION_FAVORI_COCKPIT;"));
exigerRouge('un badge NON LU revient', gardeFavori, APP,
  s => muter(s, 'return DESCRIPTION_FAVORI_COCKPIT;', "return ctx.nbASurveiller > 0 ? DESCRIPTION_FAVORI_COCKPIT + ' <span class=\"badge\">NON LU</span>' : DESCRIPTION_FAVORI_COCKPIT;"));

// ---------------------------------------------------------------- (b) alerte d'inventaire critique (Pulse)
console.log('(b) alerte d\'inventaire critique');
function chargerPriorites(src) {
  const g = {};
  new Function('window', 'globalThis', src).call(g, g, g);
  return g.NexusPulsePriorites;
}
const mk = (cle, classe) => ({ cle, nom: cle, classe, libelle: 'x', statut: 'x', lien: 'NEXUS-Brief-v1.html', libelleLien: 'Voir Brief' });
const ETATS_SAINS = ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map(c => mk(c, 'ok'));
const baseP = { etats: ETATS_SAINS, jourStation: '2026-12-13', rappels: [], controlesAValider: 0, missionsRestantes: 0, alertesInv: 0, alertesInvCritiques: 0, nbDecisions: 0, plafondDecisions: 3 };
const NOTE = "Le contrôle s'ouvre sur le quart du jour. Une alerte peut dater d'un autre jour.";
function gardeAlerte(src) {
  const P = chargerPriorites(src);
  const un = P.construirePriorites({ ...baseP, alertesInv: 2, alertesInvCritiques: 2 }).lignes.find(l => l.nature === 'risque');
  const deux = P.construirePriorites({ ...baseP, alertesInv: 6, alertesInvCritiques: 1 }).lignes.find(l => l.nature === 'risque');
  const autre = P.construirePriorites({ ...baseP, alertesInv: 6, alertesInvCritiques: 1 }).lignes.find(l => l.nature === 'action');
  return !!un && un.texte === "2 alertes d'inventaire critiques ouvertes, tous jours confondus." && un.libelleLien === 'Ouvrir le contrôle inventaire' && un.lien === 'NEXUS-Inventaire-Manager-v1.html' && un.note === NOTE
    && deux.texte === "1 alerte d'inventaire critique ouverte, tous jours confondus." && !!autre && !/tous jours confondus/.test(autre.texte) && !autre.note;
}
ok(gardeAlerte(PRI), 'ligne « tous jours confondus », bouton « Ouvrir le contrôle inventaire », note sur le quart du jour, cible inchangée');
ok(/alertesInv \|\| 0\) - \(e\.alertesInvCritiques \|\| 0\)/.test(PRI), 'le compteur garde son calcul (aucune règle de risque modifiée)');
exigerRouge('« tous jours confondus » retiré', gardeAlerte, PRI, s => muter(s, "', tous jours confondus.'", "'.'"));
exigerRouge('l\'ancien libellé de bouton revient', gardeAlerte, PRI, s => muter(s, "libelle: 'Ouvrir le contrôle inventaire' }", "libelle: 'Voir le contrôle inventaire' }"));
exigerRouge('la note sur le quart du jour disparaît', gardeAlerte, PRI, s => muter(s, 'lignes[lignes.length - 1].note = NOTE_INVENTAIRE;', ''));
ok(/\$\{l\.note \? `<small class="priorites-note">/.test(APP) && /\.priorites-note\{/.test(APP), 'Pulse affiche la note sous le texte de la ligne');

// ---------------------------------------------------------------- (c) Opérations : une ligne, une destination
console.log('(c) Opérations : caisse et inventaire séparés');
function chargerSecteurs(src) {
  const g = { }; g.window = g;
  const ctx = vm.createContext(g);
  vm.runInContext(lire('nexus-boussole-moteur.js'), ctx);
  vm.runInContext(src, ctx);
  return ctx.NexusSecteursMoteur;
}
const entreeOps = { id: 'operations', label: 'Opérations', icone: '•', cible: 'NEXUS-Verify-v1.html' };
const donnees = x => ({ operations: null, constatTempo: { totalJours: 10, detailOperations: 5, dernierJourExploitableLe: '2026-08-28' }, controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, risqueStockTotal: 0, phrasesRisqueCaisse: [], ...x });
const J = o => JSON.parse(JSON.stringify(o));
function gardeSecteurs(src) {
  const S = chargerSecteurs(src);
  const mixte = S.construireSecteurs([entreeOps], donnees({ nbCritiquesCaisse: 1, phrasesRisqueCaisse: ['1 écart de 12,00 € au quart du matin.'], alertesInvOuvertes: 2, alertesInvCritiquesOuvertes: 2, risqueStockTotal: 1200 }))[0];
  const f = J(mixte.frein), fi = J(mixte.freinInventaire);
  const seul = S.construireSecteurs([entreeOps], donnees({ alertesInvOuvertes: 2, alertesInvCritiquesOuvertes: 2 }))[0];
  const caisseSeule = S.construireSecteurs([entreeOps], donnees({ nbCritiquesCaisse: 1 }))[0];
  const freins = J(S.construireFreins([mixte]));
  return f.titre === 'Écarts de caisse à corriger' && f.cible === 'NEXUS-Verify-v1.html' && f.libelleLien === 'Ouvrir Verify' && !/inventaire|stock/i.test(f.detail) && /écart de 12,00 €/.test(f.detail)
    && fi.titre === "Alertes d'inventaire ouvertes" && fi.cible === 'NEXUS-Inventaire-Manager-v1.html' && fi.libelleLien === 'Ouvrir le contrôle inventaire' && /^2 ouvertes, dont 2 critiques, tous jours confondus\./.test(fi.detail) && /risque stock/.test(fi.detail) && !/caisse/i.test(fi.detail)
    && freins.length === 2 && freins[0].cible !== freins[1].cible
    && seul.frein === null && J(seul.freinInventaire).cible === 'NEXUS-Inventaire-Manager-v1.html' && J(S.construireFreins([seul])).length === 1
    && caisseSeule.freinInventaire === null && J(caisseSeule.frein).titre === 'Écarts de caisse à corriger'
    && mixte.risques.length === 4 && mixte.statut === 'À corriger';
}
ok(gardeSecteurs(SEC), 'deux lignes, deux destinations : caisse vers Verify, inventaire (et risque stock) vers le contrôle inventaire ; le calcul (risques, statut) ne change pas');
ok(/function renderFreins/.test(BRF) && /\$\{f\.libelleLien \? `<div class="force-lien">/.test(BRF), 'le Brief écrit le bouton de chaque ligne');
exigerRouge('les deux lignes sont refusionnées', gardeSecteurs, SEC, s => muter(s, "detail: risquesCaisse.length ? risquesCaisse.join(' ') : detail,", "detail: risques.length ? risques.join(' ') : detail,"));
exigerRouge('l\'inventaire mène de nouveau à Verify', gardeSecteurs, SEC, s => muter(s, 'cible: CIBLE_INVENTAIRE,', 'cible: entree.cible,'));
exigerRouge('le risque stock repart dans la ligne de caisse', gardeSecteurs, SEC, s => muter(s, 'risques.push(phraseStock); risquesInventaire.push(phraseStock);', 'risques.push(phraseStock); risquesCaisse.push(phraseStock);'));
exigerRouge('la ligne d\'inventaire n\'est plus rendue', gardeSecteurs, SEC, s => muter(s, 'tries.flatMap(s => [s.frein, s.freinInventaire])', 'tries.flatMap(s => [s.frein])'));
exigerRouge('« tous jours confondus » retiré de la ligne d\'inventaire', gardeSecteurs, SEC, s => muter(s, ", tous jours confondus.`);\n    }", '.`);\n    }'));

// ---------------------------------------------------------------- (d) Cockpit : un nom par chiffre
console.log('(d) Cockpit : un seul nom par chiffre');
function gardeNoms(src) {
  const tuileAgir = (src.match(/id="tuile-agir"[^>]*>.*?<span class="groupe-nom">([^<]+)<\/span>/) || [])[1];
  const tuileOrg = (src.match(/id="tuile-organiser"[^>]*>.*?<span class="groupe-nom">([^<]+)<\/span>/) || [])[1];
  const titre = (src.match(/<h3 class="titre-section titre-agir" id="titreAgir">([^<]*)</) || [])[1];
  const carte = corps(src, 'function cartesCompteurs');
  const nomGroupe = (src.match(/const NOM_GROUPE = \{ agir: '([^']+)', organiser: '([^']+)'/) || []);
  return tuileAgir === 'Interventions' && tuileOrg === 'Organiser' && titre && titre.trim() === 'Interventions' && !/id="titreAgirMot"/.test(src)
    && /carte\('agir', agir, 'Interventions'\)/.test(carte) && /carte\('organiser', organiser, 'Organiser'\)/.test(carte) && !/À organiser/.test(carte)
    && nomGroupe[1] === 'Interventions' && nomGroupe[2] === 'Organiser'
    && !/class="groupe-nom">Agir</.test(src) && !/titreAgirNb'\), tm =/.test(src);
}
ok(gardeNoms(CKP), 'carte, tuile, titre de section et libellé accessible : « Interventions » ; « Organiser » dans la carte et la tuile ; le mot « Agir » n\'est plus un nom de compteur');
ok(/r\.comptes\.agir/.test(CKP) && /if \(c\) c\.textContent = String\(r\.comptes\[g\]\);/.test(CKP), 'un seul calcul : la tuile et la carte lisent toujours r.comptes (aucun calcul ajouté)');
exigerRouge('« Agir » revient dans la tuile', gardeNoms, CKP, s => muter(s, '<span class="groupe-nom">Interventions</span>', '<span class="groupe-nom">Agir</span>'));
exigerRouge('« Agir » revient dans le titre de section', gardeNoms, CKP, s => muter(s, 'id="titreAgir">Interventions <span', 'id="titreAgir">Agir <span'));
exigerRouge('« Agir » revient dans le libellé accessible', gardeNoms, CKP, s => muter(s, "agir: 'Interventions',", "agir: 'Agir',"));
exigerRouge('« À organiser » revient dans la carte', gardeNoms, CKP, s => muter(s, "carte('organiser', organiser, 'Organiser')", "carte('organiser', organiser, 'À organiser')"));
exigerRouge('« Interventions » est renommée dans la carte', gardeNoms, CKP, s => muter(s, "carte('agir', agir, 'Interventions')", "carte('agir', agir, 'Agir')"));

// ---------------------------------------------------------------- (e) retour : groupe ouvert et défilement
console.log('(e) retour : groupe et défilement');
function bloc(src) {
  const a = src.indexOf("    const CLE_MEMOIRE_GROUPE"), b = src.indexOf('    // Un seul groupe ouvert à la fois.');
  if (a < 0 || b < a) throw new Error('bloc de mémoire absent');
  return src.slice(a, b);
}
function monde(type, stockage, panne) {
  const defilements = [];
  const mem = Object.assign({}, stockage);
  const ctx = vm.createContext({
    GROUPES: ['agir', 'organiser', 'developper', 'suivre'],
    performance: { getEntriesByType: () => (type ? [{ type }] : []) },
    sessionStorage: { getItem: k => { if (panne) throw new Error('indisponible'); return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; }, setItem: (k, v) => { if (panne) throw new Error('indisponible'); mem[k] = v; } },
    window: { scrollY: 0, scrollTo: (x, y) => defilements.push(y), addEventListener: () => {} },
    requestAnimationFrame: f => f(),
  });
  return { ctx, mem, defilements };
}
function gardeRetour(src) {
  const code = bloc(src);
  const lancer = (type, stock, panne) => { const m = monde(type, stock, panne); vm.runInContext(code, m.ctx); return m; };
  const retour = lancer('back_forward', { 'nexus.cockpit.groupe': 'organiser', 'nexus.cockpit.defilement': '640' });
  const neuf = lancer('navigate', { 'nexus.cockpit.groupe': 'organiser', 'nexus.cockpit.defilement': '640' });
  const faux = lancer('back_forward', { 'nexus.cockpit.groupe': 'inconnu' });
  const panne = lancer('back_forward', {}, true);
  retour.ctx.restituerDefilement(); retour.ctx.restituerDefilement(); neuf.ctx.restituerDefilement(); panne.ctx.restituerDefilement();
  retour.ctx.memoriser('nexus.cockpit.groupe', 'suivre');
  return retour.ctx.groupeMemorise() === 'suivre' && neuf.ctx.groupeMemorise() === null && faux.ctx.groupeMemorise() === null && panne.ctx.groupeMemorise() === null
    && retour.defilements.length === 1 && retour.defilements[0] === 640 && neuf.defilements.length === 0 && panne.defilements.length === 0
    && /if \(parUtilisateur\) \{ GROUPE_CHOISI = true; memoriser\(CLE_MEMOIRE_GROUPE, nom\); \}/.test(src)
    && /if \(!GROUPE_CHOISI\) \{ const memo = groupeMemorise\(\); if \(memo\) \{ GROUPE_CHOISI = true; ouvrirGroupe\(memo, false\); \}/.test(src)
    && !/location\.(search|hash)|history\.(replaceState|pushState)/.test(code) && /pagehide/.test(code);
}
ok(gardeRetour(CKP), 'retour navigateur : le groupe et le défilement reviennent, une fois ; visite neuve, valeur inconnue ou stockage en panne : rien n\'est restitué et rien ne casse');
exigerRouge('la restitution se fait aussi hors retour', gardeRetour, CKP, s => muter(s, "return !!n && n.type === 'back_forward';", 'return true;'));
exigerRouge('un groupe inconnu est accepté', gardeRetour, CKP, s => muter(s, 'return GROUPES.indexOf(g) >= 0 ? g : null;', 'return g;'));
exigerRouge('le défilement est restitué à chaque rendu', gardeRetour, CKP, s => muter(s, 'if (DEFILEMENT_RESTITUE) return; DEFILEMENT_RESTITUE = true;', ''));
exigerRouge('l\'état passe par l\'adresse', gardeRetour, CKP, s => muter(s, "function memoriser(cle, valeur) { try { sessionStorage.setItem(cle, String(valeur)); }", "function memoriser(cle, valeur) { try { history.replaceState(null, '', '#' + valeur); sessionStorage.setItem(cle, String(valeur)); }"));
exigerRouge('le choix du groupe n\'est plus mémorisé', gardeRetour, CKP, s => muter(s, 'GROUPE_CHOISI = true; memoriser(CLE_MEMOIRE_GROUPE, nom); }', 'GROUPE_CHOISI = true; }'));

console.log('\n' + n + ' vérification(s)' + (rouge ? ', ' + rouge + ' ÉCHEC(S)' : ' OK'));
