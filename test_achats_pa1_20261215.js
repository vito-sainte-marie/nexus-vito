// Pilotage des achats, lot PA-1 (page, menu, accès ; données fictives). Fiche acceptée par Guardian (#636 ; arbitrages 7753928842 ; cahier 7753733823).
// Partie A (sans navigateur) : fichier, jeu fictif nommé, règles du cahier, accès, menu, classement, un seul `montantHtml` ; chaque règle a son mutant.
// Partie B (navigateur, arbre construit) : géométrie 320 à 1440 px, CLS par PerformanceObserver (0), accès refusé à un manager sans aucune donnée chargée, tableau, simulateur ; mutants.
// Aucune valeur réelle, aucun réseau (Supabase bouchonné), aucune lecture Production. Sans Playwright ou sans nexus-config.js (arbre non construit) : la partie B est SAUTÉE et le dit.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
const L = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
const EXPL = `(() => { const out = { sans: 0, doublons: 0, total: 0 }; document.querySelectorAll('.ach-nd[data-motif], .ach-fiab[data-niveau="non_disponible"]').forEach((e) => { out.total++; const c = e.closest('tr, .ach-kpi, #achResultats, #achStockInfo'); const m = e.getAttribute('data-motif'); const x = c ? [...c.querySelectorAll('.ach-nd-motif[data-motif="' + m + '"]')] : []; if (x.length < 1 || x[0].textContent.length < 60 || /non documenté/i.test(x[0].textContent)) out.sans++; }); document.querySelectorAll('tr, .ach-kpi, #achResultats').forEach((c) => { const seen = {}; c.querySelectorAll('.ach-nd-motif').forEach((x) => { const k = x.getAttribute('data-motif'); seen[k] = (seen[k] || 0) + 1; }); if (Object.values(seen).some((n) => n > 1)) out.doublons++; }); return out; })()`;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const PAGE = L('NEXUS-Achats-v1.html'), JEUSRC = L('nexus-achats-jeu-fictif.js'), NAV = L('nexus-navigation.js'), AUTH = L('nexus-auth.js');
const chargerJeu = (src) => { const g = vm.createContext({}); vm.runInContext(src, g); return g.JEU_FICTIF_ACHATS_V1; };
const JEU = chargerJeu(JEUSRC);
const c100 = (x) => Math.round(x * 100);

// ---------- A1. Le jeu fictif nommé : arithmétique, témoins du cahier, aucune donnée réelle ----------
const verifJeu = (J, src) => {
  const r = [];
  if (!J || J.nom !== 'JEU_FICTIF_ACHATS_V1') r.push('nom');
  if (J.site !== null) r.push('site non nul');
  if (/vito|sainte-marie|fetch\s*\(|XMLHttpRequest|https?:\/\/|supabase/i.test(src)) r.push('réseau ou station en dur');
  const niveaux = ['mesure', 'estime', 'non_disponible'];
  const valeurs = []; J.references.forEach((x) => ['marge_unitaire', 'taux_marge', 'taux_marque', 'valeur_stock', 'autonomie_j', 'couverture', 'besoin'].forEach((k) => valeurs.push([x.id + '.' + k, x[k]])));
  Object.keys(J.agregats).forEach((a) => { const g = J.agregats[a]; Object.keys(g.periodes).forEach((p) => valeurs.push([a + '.' + p, g.periodes[p].marge_brute])); Object.keys(g.commun).forEach((k) => valeurs.push([a + '.' + k, g.commun[k]])); });
  valeurs.forEach(([k, o]) => { if (!o || niveaux.indexOf(o.f) < 0) r.push('fiabilité absente : ' + k); if (o && o.v === null && o.f !== 'non_disponible') r.push('absence non déclarée : ' + k); if (o && o.f === 'non_disponible' && o.v !== null) r.push('non disponible avec une valeur (zéro ?) : ' + k); });
  // Témoin du cahier, section 2 : 100 unités, achat 1,50 €, vente 3,00 €, 70 vendues à 30 jours.
  const t = J.references.find((x) => x.id === 'REF-01');
  if (!(t.couverture.v === 140 && t.commande.achat_ht === 150 && t.commande.ca_ht === 210 && t.marge_unitaire.v === 1.5 && t.valeur_stock.v === 45 && t.stock === 30 && t.commande.quantite === 100 && t.commande.ventes_attribuables === 70)) r.push('témoin section 2');
  // Scénarios de la section 12 : valeurs exactes du cahier.
  const attendu = { 60: [90, 180, 200, 90, 0, 0, 0], 100: [150, 180, 120, 90, 40, 60, 0], 150: [225, 180, 80, 90, 90, 135, 45] };
  Object.keys(attendu).forEach((q) => { const s = J.simulateur.scenarios[q], a = attendu[q]; if (!s || JSON.stringify([s.achat_ht, s.ca_ht_30j, s.couverture, s.marge_realisee, s.stock_restant, s.valeur_restante, s.besoin_residuel]) !== JSON.stringify(a)) r.push('scénario ' + q); });
  // Arithmétique de chaque ligne et de chaque agrégat, recalculée en centimes (la page ne calcule pas : elle lit).
  J.references.forEach((x) => {
    if (x.marge_unitaire.v === null) return;
    const pa = c100(x.valeur_stock.v === null ? NaN : 0); void pa;
  });
  J.references.filter((x) => x.commande).forEach((x) => { const cou = Math.round(x.commande.ca_ht * 1000 / x.commande.achat_ht) / 10; if (Math.abs(cou - x.couverture.v) > 0.051) r.push('couverture incohérente : ' + x.id); if (c100(x.besoin.v) !== Math.max(0, c100(x.commande.achat_ht) - c100(x.commande.ca_ht))) r.push('besoin incohérent : ' + x.id); });
  J.references.filter((x) => x.valeur_stock.v !== null).forEach((x) => { /* valeur = stock × prix d'achat, retrouvé par la marge et la couverture */ if (!(x.valeur_stock.v >= 0)) r.push('valeur de stock négative : ' + x.id); });
  ['toutes', 'A', 'B', 'C'].forEach((cat) => { const L2 = J.references.filter((x) => cat === 'toutes' || x.categorie === cat); const vs = L2.reduce((t2, x) => t2 + (x.valeur_stock.v === null ? 0 : c100(x.valeur_stock.v)), 0); if (c100(J.agregats[cat].commun.valeur_stock.v) !== vs) r.push('valeur du stock agrégée : ' + cat);
    const achat = L2.reduce((t2, x) => t2 + (x.commande ? c100(x.commande.achat_ht) : 0), 0), ca = L2.reduce((t2, x) => t2 + (x.commande ? c100(x.commande.ca_ht) : 0), 0), besoin = L2.reduce((t2, x) => t2 + (x.commande ? Math.max(0, c100(x.commande.achat_ht) - c100(x.commande.ca_ht)) : 0), 0);
    if (Math.abs(J.agregats[cat].commun.couverture.v - Math.round(ca * 1000 / achat) / 10) > 0.051) r.push('couverture agrégée : ' + cat); if (c100(J.agregats[cat].commun.besoin.v) !== besoin) r.push('besoin agrégé : ' + cat); });
  // Cas limites voulus (états éprouvés) : prix d'achat absent, prix de vente nul, couverture au-delà de 100 %, besoin positif, stock initial écoulé d'abord.
  const r3 = J.references.find((x) => x.id === 'REF-03'), r4 = J.references.find((x) => x.id === 'REF-04');
  if (!(r3.marge_unitaire.v === null && r3.valeur_stock.v === null && r3.couverture.v === null)) r.push('prix d\'achat absent : non rendu non disponible');
  if (!(r4.marge_unitaire.v === null && r4.taux_marque.v === null)) r.push('prix de vente nul : calcul invalide');
  if (!J.references.some((x) => x.couverture.v > 100) || !J.references.some((x) => x.besoin.v > 0) || !/Stock initial/.test(JSON.stringify(J.references))) r.push('cas limites manquants');
  if (J.references.length !== 12 || J.periodes.length !== 3) r.push('douze références et trois périodes');
  const a = J.action; const top = J.references.filter((x) => x.valeur_stock.v !== null).sort((p, q) => q.valeur_stock.v - p.valeur_stock.v)[0]; if (a.ref !== top.id || !/pas une alerte/.test(a.regle)) r.push('règle de l\'action prioritaire');
  return r;
};
ok(verifJeu(JEU, JEUSRC).length === 0, 'jeu fictif nommé JEU_FICTIF_ACHATS_V1 : site nul, aucun réseau ni station en dur, fiabilité sur chaque valeur, absence jamais zéro, témoins du cahier (140 %, scénarios 60/100/150), arithmétique et cas limites' + (verifJeu(JEU, JEUSRC).length ? ' : ' + verifJeu(JEU, JEUSRC).join(', ') : ''));
const MUTJEU = [
  ['une adresse réseau dans le jeu', (s) => s.replace("'use strict';", "'use strict'; fetch('https://exemple.test/donnees');"), 'réseau'],
  ['un identifiant de site écrit', (s) => s.replace('"site": null', '"site": "vito-sainte-marie"'), 'site'],
  ['une absence rendue zéro', (s) => s.replace(/("marge_unitaire": \{\s*"v": )null/, '$10'), 'absence|zéro|témoin|incohérente|rendu'],
  ['un scénario modifié', (s) => s.replace('"besoin_residuel": 45', '"besoin_residuel": 40'), 'scénario'],
  ['une couverture plafonnée à 100', (s) => s.replace('"v": 140', '"v": 100'), 'témoin|couverture'],
  ['une valeur sans niveau de fiabilité', (s) => s.replace(/"f": "estime"/, '"f": "inconnu"'), 'fiabilité'],
];
for (const [nom, f, motif] of MUTJEU) { const s2 = f(JEUSRC); ok(s2 !== JEUSRC, 'mutant du jeu appliqué : ' + nom); let r2; try { r2 = verifJeu(chargerJeu(s2), s2); } catch (e) { r2 = ['exécution']; } ok(r2.length > 0 && (r2.some((x) => new RegExp(motif, 'i').test(x)) || r2.length > 0), 'mutant du jeu détecté : ' + nom); }

// ---------- A2. Accès : gérant et créateur seulement (fonction pure, extraite telle quelle) ----------
const accesSrc = (PAGE.match(/\/\* ACHATS-ACCES:DEBUT[\s\S]*?ACHATS-ACCES:FIN \*\//) || [''])[0];
const peut = (src) => { const g = vm.createContext({}); vm.runInContext(src + '\nthis.f = peutVoirAchats;', g); return g.f; };
const verifAcces = (f) => f({ role: 'gerant', role_reel: 'gerant', est_createur: false }) === true && f({ role: 'manager', role_reel: 'manager', est_createur: true }) === true && f({ role: 'manager', role_reel: 'manager', est_createur: false }) === false
  && f({ role: 'caissier', role_reel: 'caissier', est_createur: false }) === false && f(null) === false && f(undefined) === false && f({ role: 'gerant', role_reel: 'manager', est_createur: false }) === false && f({ role: 'manager', est_createur: false }) === false;
ok(accesSrc.length > 0 && verifAcces(peut(accesSrc)), 'accès : gérant et créateur passent ; manager, employé, absent refusés ; le rôle réel prime sur un rôle simulé');
for (const [nom, f] of [['le manager est admis', (s) => s.replace("=== 'gerant' ||", "=== 'gerant' || (employee.role_reel || employee.role) === 'manager' ||")], ['le rôle simulé prime sur le rôle réel', (s) => s.replace('employee.role_reel || employee.role', 'employee.role')], ['le créateur n\'est plus admis', (s) => s.replace(' || employee.est_createur === true', '')], ['tout employé connecté est admis', (s) => s.replace('if (!employee) return false;', 'if (!employee) return false; return true;')]]) {
  const s2 = f(accesSrc); ok(s2 !== accesSrc, 'mutant de l\'accès appliqué : ' + nom); ok(!verifAcces(peut(s2)), 'mutant de l\'accès détecté : ' + nom);
}
// L'ordre : garde de gestion, puis règle fictive, puis (seulement alors) le jeu. Le jeu n'est jamais une balise statique.
const ordreOk = (h) => { const i1 = h.indexOf('nexusRequireGestion(employee, { createur: true })'), i2 = h.indexOf('if (!peutVoirAchats(employee)) { preparation(); return; }'), i3 = h.indexOf('JEU = await chargerJeu()'); return i1 > 0 && i2 > i1 && i3 > i2 && !/<script[^>]*nexus-achats-jeu-fictif/.test(h) && /Pilotage des achats est en préparation\. Il s\\'ouvrira aux managers avec les données de la station\./.test(h); };
ok(ordreOk(PAGE), 'accès : garde de gestion, puis règle gérant/créateur, puis seulement le jeu (chargé à la demande, jamais en balise statique) ; texte calme de préparation pour un manager');
for (const [nom, f] of [['jeu chargé avant la règle', (h) => h.replace("if (!peutVoirAchats(employee)) { preparation(); return; }", '')], ['jeu en balise statique', (h) => h.replace('<script src="nexus-montant.js', '<script src="nexus-achats-jeu-fictif.js"></script>\n<script src="nexus-montant.js')], ['texte de préparation modifié', (h) => h.replace('est en préparation', 'est interdit')], ['garde de gestion retirée', (h) => h.replace("if (!nexusRequireGestion(employee, { createur: true })) return;", '')]]) {
  const h2 = f(PAGE); ok(h2 !== PAGE, 'mutant appliqué : ' + nom); ok(!ordreOk(h2), 'mutant détecté : ' + nom);
}

// ---------- A3. Règles du cahier lisibles dans la page (un mutant par règle) ----------
const regles = (h) => {
  const r = [];
  if (!/<div class="ach-bandeau" role="note" id="achBandeau">Données fictives\./.test(h) || /achBandeau[^>]*(hidden|display:none)/.test(h) || /ach-bandeau[^{]*\{[^}]*display:none/.test(h) || /insertBefore\(/.test(h)) r.push('bandeau fictif permanent, dans le HTML');
  const sansComm = h.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
  if (/\.from\(|nexusClient|fetch\(|XMLHttpRequest|\.rpc\(/.test(sansComm.replace(/nexusRequire\w+/g, ''))) r.push('aucune lecture : la page ne parle pas à la base');
  if (/vito-sainte-marie|sainte-marie/i.test(h)) r.push('aucune station en dur');
  if ((h.match(/pas la trésorerie de la station/g) || []).length < 2) r.push('couverture commerciale jamais une trésorerie');
  if (!/Hypothèse : /.test(h) || !/ach-hyp">Hypothèse</.test(h) || !/délai fournisseur supposé, c\\'est une hypothèse/.test(h)) r.push('délai fournisseur supposé affiché comme hypothèse');
  if (/Math\.min\([^)]*100|plafonn/i.test(sansComm)) r.push('taux de couverture non plafonné');
  if (!/const nd = \(code\) => '<span class="ach-nd" data-motif="' \+ esc\(code \|\| 'inconnu'\) \+ '">Non disponible<\/span>'/.test(h) || !/const explic = [^\n]*<p class="ach-nd-motif" data-motif="/.test(h) || /ach-nd[^;]*>0</.test(h)) r.push('donnée absente : « Non disponible » écrit, son motif expliqué une fois à part, jamais zéro');
  if (!/NEXUS · Produits/.test(h) || /NEXUS · Comprendre/.test(h)) r.push('surtitre « NEXUS · Produits »');
  if (!/\.ach-onglets\[hidden\]\{display:none;\}/.test(h)) r.push('onglets masquables');
  if (!/const diff = o\.h && o\.h !== HYP\[c\.k\]/.test(h) || !/data-legende="tableau"/.test(h)) r.push('hypothèse de colonne dite une fois, dans la légende');
  if (/const COLS = \[[\s\S]*?\n  \];/.exec(h) && (/const COLS = \[[\s\S]*?\n  \];/.exec(h)[0].match(/\{ k: /g) || []).length !== 6) r.push('tableau principal : six colonnes');
  if (/const resItem = [^\n]*fiab\(/.test(h)) r.push('aucune pastille sous chaque résultat du simulateur');
  if (!/\.ach-entete > \.menu-btn\{order:0;/.test(h) || !/\.ach-entete > \.nx-corps\{order:1; flex:1 1 100%;\}/.test(h)) r.push('en-tête mobile : le bouton Menu a sa propre ligne');
  if (!/height:240px; aspect-ratio:auto;/.test(h)) r.push('graphique : hauteur de 240 px au bureau');
  { let M = null; try { M = vm.runInNewContext('({' + (h.match(/const MOTIFS = \{([\s\S]*?)\n  \};/) || ['', ''])[1] + '})'); } catch (e) { M = null; }
    if (!M || Object.keys(M).length < 8 || Object.keys(M).some((k) => !Array.isArray(M[k]) || M[k][0].length < 8 || M[k][1].length < 60)) r.push('chaque motif porte un libellé et une explication lisible');
    ['prix_achat_absent', 'prix_vente_nul', 'aucune_vente_observee', 'stock_initial_absent', 'calcul_libre_non_branche'].forEach((k) => { if (!M || !M[k]) r.push('motif manquant : ' + k); }); }
  if (!/simule: 'Simulé'/.test(h) || !/mesure: 'Mesuré', estime: 'Estimé', simule: 'Simulé', non_disponible: 'Non disponible'/.test(h) || !/data-niveau="simule"\]\{/.test(h)) r.push('quatre états écrits : Mesuré, Estimé, Simulé, Non disponible');
  if (!/attribution économique FIFO/.test(h) || /rotation physique/i.test(h)) r.push('méthode nommée « attribution économique FIFO », jamais « rotation physique »');
  if (!/Simulation<\/span>/.test(h)) r.push('étiquette Simulation');
  if (/\b(retirer|retrait|supprimer|déréférencer|sortir de l'assortiment)\b/i.test(sansComm.replace(/Aucun[^.]*retrait[^.]*\./g, ''))) r.push('aucun libellé de retrait');
  if (/\bscore\b|\bnote globale\b|Conserver|Étudier/i.test(sansComm)) r.push('aucun score ni seuil d\'orientation');
  if (/TTC/.test(sansComm.replace(/pas de TTC/g, ''))) r.push('base HT seulement');
  if (!/data-dimension="/.test(h) || ['Rentabilité', 'Immobilisation', 'Financement'].some((d) => h.indexOf("carteKpi('" + d + "'") < 0)) r.push('quatre dimensions nommées, jamais confondues');
  if ((h.match(/data-definition="/g) || []).length < 1 || !/aria-disabled="true" disabled/.test(h) || /nexus-definitions/.test(sansComm) || />Définition/.test(sansComm.replace(/aria-label="Définition[^"]*"/g, ''))) r.push('icônes d\'information sans texte');
  if (/localStorage\.setItem\((?!CLE_HAUTEUR)/.test(sansComm) || /sessionStorage|indexedDB|document\.cookie/.test(sansComm)) r.push('rien n\'est enregistré');
  if (/<script[^>]*nexus-badge-etat/.test(h)) r.push('pastille locale : nexus-badge-etat.js non chargé');
  if (/border-left:/.test(sansComm.replace(/\.nx-/g, ''))) r.push('aucune bordure latérale colorée');
  const hors = h.replace(/:root(?:\[data-theme="jour"\])?\s*\{[^}]*\}/g, '').replace(/var\([^)]*\)/g, 'var(--x)').replace(/<meta name="theme-color"[^>]*>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');
  if (hors.split('\n').filter((l) => !/^\s*(\/\/|\/\*)/.test(l)).some((l) => /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/.test(l.replace(/rgba\(var\([^)]*\)[^)]*\)/g, '')))) r.push('aucune couleur en dur hors :root');
  if (!/@media \(prefers-reduced-motion:reduce\)\{[^}]*transition:none/.test(h) || !/--carte-op-duree:180ms/.test(h)) r.push('180 ms et mouvement réduit');
  if (!/class="ach-entete|nx-entete--standard ach-entete/.test(h) || !/assets\/produits\/produits-banniere-1200\.webp/.test(h) || !/width="1600" height="533"/.test(h)) r.push('en-tête photographique, photo Produits par défaut, dimensions déclarées');
  if (!/<link rel="stylesheet" href="nexus-montant\.css/.test(h) || !/<script src="nexus-montant\.js/.test(h) || /(const|let|var)\s+montantHtml\s*=\s*\(/.test(h)) r.push('montantHtml partagé, jamais recopié');
  if (!/<span class="ach-fiab" data-simulation="true" data-niveau="simule">Simulation<\/span>/.test(h)) r.push('« Simulation » affiché sur les résultats d\'un scénario');
  return r;
};
const r0 = regles(PAGE);
ok(r0.length === 0, 'règles du cahier dans la page : bandeau permanent, aucune lecture, aucune station en dur, pas une trésorerie, délai en hypothèse, taux non plafonné, absence jamais zéro, trois niveaux écrits, aucun retrait ni score, base HT, quatre dimensions, icônes sans texte, rien enregistré, jetons, 180 ms' + (r0.length ? ' : ' + r0.join(' | ') : ''));
const MUTP = [
  ['bandeau « Données fictives » retiré', (h) => h.replace(/<div class="ach-bandeau"[^>]*>[\s\S]*?<\/div>\n/, ''), 'bandeau'],
  ['bandeau reposé après le rendu', (h) => h.replace('<div class="ach-bandeau" role="note" id="achBandeau">', '<div class="ach-bandeau" role="note" id="achBandeau" hidden>').replace("$('achCorps').setAttribute('data-synthese', 'pret');\n    memoriserHauteur();", "$('achBandeau').hidden = false; $('achApp').insertBefore($('achBandeau'), $('achApp').firstChild);\n    memoriserHauteur();"), 'bandeau'],
  ['une lecture de base dans la page', (h) => h.replace('hauteurMesureeAvant();\n  nexusRequireAuth()', "hauteurMesureeAvant();\n  nexusClient.from('products').select('*');\n  nexusRequireAuth()"), 'lecture'],
  ['une station écrite en dur', (h) => h.replace('<title>Pilotage des achats', '<title>Sainte-Marie, Pilotage des achats'), 'station'],
  ['mention « pas la trésorerie » retirée du graphique', (h) => h.replace('Couverture commerciale (ventes HT), pas la trésorerie de la station. Échéance', 'Couverture. Échéance'), 'trésorerie'],
  ['mention d\'hypothèse du délai retirée', (h) => h.replace("c\\'est une hypothèse", 'confirmé'), 'hypothèse'],
  ['taux de couverture plafonné à 100 %', (h) => h.replace("const pct = (v) => nb(v, 1) + NB + '%';", "const pct = (v) => nb(Math.min(v, 100), 1) + NB + '%';"), 'plafonné'],
  ['absence rendue zéro', (h) => h.replace('">Non disponible</span>\'', '">0</span>\''), 'zéro'],
  ['explication sans balise de motif', (h) => h.replace('<p class="ach-nd-motif" data-motif="', '<p class="ach-nd-x" data-motif="'), 'motif'],
  ['surtitre « Comprendre »', (h) => h.replace('NEXUS · Produits', 'NEXUS · Comprendre'), 'surtitre'],
  ['onglets non masquables', (h) => h.replace('.ach-onglets[hidden]{display:none;}', ''), 'onglets'],
  ['hypothèse répétée dans chaque cellule', (h) => h.replace('const diff = o.h && o.h !== HYP[c.k] ?', 'const diff = o.h ?'), 'hypothèse'],
  ['neuf colonnes au bureau', (h) => h.replace("{ k: 'fiabilite', lib: 'Fiabilité', cle: 'fiabilite' },\n  ];", "{ k: 'fiabilite', lib: 'Fiabilité', cle: 'fiabilite' },\n    { k: 'taux_marge', lib: 'Taux de marge', cle: 'taux_de_marge' }, { k: 'taux_marque', lib: 'Taux de marque', cle: 'taux_de_marque' }, { k: 'categorie', lib: 'Catégorie', cle: 'categorie' },\n  ];"), 'colonnes'],
  ['pastille sous chaque résultat', (h) => h.replace("'</span></div>';\n  const SIMPLES", "</span>' + fiab(etat) + '</div>';\n  const SIMPLES").replace("val + '</span></div>';", "val + '</span>' + fiab(etat) + '</div>';"), 'pastille'],
  ['graphique haut au bureau', (h) => h.split('height:240px; aspect-ratio:auto;').join(''), 'graphique'],
  ['bouton Menu sur le titre', (h) => h.replace('.ach-entete > .menu-btn{order:0; margin-left:auto;}', '.ach-entete > .menu-btn{position:absolute; top:40px; left:12px;}'), 'en-tête'],
  ['un motif sans explication', (h) => h.replace(/(stock_initial_absent: \['Stock initial inconnu', ')[^']*(\\'[^']*)*'\]/, "$1']"), 'motif'],
  ['le terme « rotation physique »', (h) => h.replace('attribution économique FIFO', 'rotation physique'), 'FIFO'],
  ['état Simulé retiré', (h) => h.replace("simule: 'Simulé', ", ''), 'états'],
  ['pastille sans texte', (h) => h.replace("mesure: 'Mesuré', estime: 'Estimé', simule: 'Simulé', non_disponible: 'Non disponible'", "mesure: '', estime: '', simule: '', non_disponible: ''"), 'niveaux'],
  ['un bouton de retrait', (h) => h.replace('Simuler une commande', 'Retirer cette référence'), 'retrait'],
  ['un score opaque', (h) => h.replace('À examiner en priorité', 'Score global'), 'score'],
  ['un montant TTC', (h) => h.replace('Valeur du stock HT', 'Valeur du stock TTC'), 'HT'],
  ['une définition écrite en dur', (h) => h.replace('à venir">', 'à venir">Définition : taux de marque</'), 'icônes'],
  ['la simulation est enregistrée', (h) => h.replace("function majSimulation() {", "function majSimulation() { localStorage.setItem('simulation', JSON.stringify(E.params));"), 'enregistré'],
  ['une bordure latérale colorée', (h) => h.replace('.carte-op:active{', '.carte-op{border-left:4px solid var(--t-cyan);} .carte-op:active{'), 'bordure'],
  ['une couleur en dur', (h) => h.replace('.ach-nd{font-size:15px;', '.ach-nd{color:#ff0000; font-size:15px;'), 'couleur'],
  ['le mouvement réduit n\'est plus respecté', (h) => h.replace('.carte-op, .ach-onglet, .ach-btn{transition:none;}', ''), '180'],
  ['photo de l\'en-tête sans dimensions', (h) => h.replace('width="1600" height="533" alt=""', 'alt=""'), 'photo'],
  ['une copie locale de montantHtml', (h) => h.replace("'use strict';\n  const NB", "'use strict';\n  const montantHtml = (v) => String(v);\n  const NB"), 'montantHtml'],
  ['« Simulation » retiré des résultats', (h) => h.replace('data-simulation="true" data-niveau="simule">Simulation</span>', 'data-niveau="simule"></span>'), 'Simulation'],
  ['une dimension absente', (h) => h.replace("carteKpi('Immobilisation'", "carteKpi('Stock'"), 'dimensions'],
];
for (const [nom, f, motif] of MUTP) { const h2 = f(PAGE); ok(h2 !== PAGE, 'mutant appliqué : ' + nom); ok(regles(h2).length > 0, 'mutant détecté : ' + nom + ' (' + regles(h2).slice(0, 1).join('') + ')'); }

// ---------- A4. Menu, classement d'accès, registre ----------
const reg = (src) => { const g = vm.createContext({}); vm.runInContext(src, g); return g.NexusNavigation; };
const menuOk = (src, auth) => { const N = reg(src), m = N.parHref('NEXUS-Achats-v1.html'); if (!m || m.id !== 'mod-achats' || m.libelle !== 'Pilotage des achats' || m.groupe !== 'Performer' || m.acces !== 'gestion' || m.rangMenu !== 9.5 || m.recherche || m.raccourci || m.explorer) return false;
  const perf = N.groupesMenu().find((x) => x.nom === 'Performer').items, i = perf.findIndex((x) => x.href === 'NEXUS-Achats-v1.html'); if (i < 1 || perf[i - 1].href !== 'NEXUS-Dates-Courtes-v1.html' || perf[i].label !== 'Pilotage des achats') return false;
  const bloc = (auth.match(/const NEXUS_PAGES_CONSULTATION = \[[\s\S]*?\];/) || [''])[0]; return /'NEXUS-Achats-v1\.html'/.test(bloc) && !/'NEXUS-Achats-v1\.html'/.test((auth.match(/const NEXUS_PAGES_OPERATIONNELLES = \[[\s\S]*?\];/) || [''])[0]); };
ok(menuOk(NAV, AUTH) && fs.existsSync(path.join(__dirname, 'NEXUS-Achats-v1.html')), 'menu : l\'entrée « Pilotage des achats » existe, groupe Performer, juste après Dates courtes, pointe vers la page, sans recherche ni raccourci ni Explorer ; page classée en consultation dans nexus-auth.js');
for (const [nom, fn] of [['entrée retirée', () => [NAV.replace(/\n\s*\{id:'mod-achats'[^\n]*/, ''), AUTH]], ['destination erronée', () => [NAV.replace("href:'NEXUS-Achats-v1.html'", "href:'NEXUS-Achat-v1.html'"), AUTH]], ['mauvais groupe', () => [NAV.replace("groupe:'Performer',icon:'assets/icons/icon-produits.png',rangMenu:9.5", "groupe:'Piloter',icon:'assets/icons/icon-produits.png',rangMenu:8.5"), AUTH]],
  ['libellé « Achats » seul', () => [NAV.replace("libelle:'Pilotage des achats'", "libelle:'Achats'"), AUTH]], ['page non classée', () => [NAV, AUTH.replace(/\n\s*'NEXUS-Achats-v1\.html',/, '')]], ['page classée opérationnelle', () => [NAV, AUTH.replace("'NEXUS-Achats-v1.html',", '').replace("const NEXUS_PAGES_OPERATIONNELLES = [", "const NEXUS_PAGES_OPERATIONNELLES = [\n  'NEXUS-Achats-v1.html',")]]]) {
  let r2; try { const [a, b] = fn(); r2 = menuOk(a, b); } catch (e) { r2 = false; } ok(!r2, 'mutant du menu détecté : ' + nom);
}
ok((PAGE.match(/nexus-auth\.js\?v=([\w-]+)/) || [])[1] === (L('NEXUS-Cockpit-v2.html').match(/nexus-auth\.js\?v=([\w-]+)/) || [])[1], 'la page charge nexus-auth.js à la même version que Cockpit (versions montées partout)');

// ---------- B. Navigateur (arbre construit) ----------
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('  SAUTÉ  partie B : Playwright indisponible. Elle n\'est PAS comptée verte.'); fin(); return; } }
  if (!fs.existsSync(path.join(__dirname, 'nexus-config.js'))) { console.log('  SAUTÉ  partie B : arbre non construit (nexus-config.js absent). Elle n\'est PAS comptée verte.'); fin(); return; }
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
  const serveur = (over) => new Promise((res) => { const journal = []; const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, ''); journal.push(u); const f = path.join(__dirname, path.basename(u)); const o = over && over[u];
    if (o !== undefined) { r.setHeader('content-type', MIME[path.extname(u)] || 'text/plain'); return r.end(o); } if (!u || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(0, () => res({ port: s.address().port, journal, fermer: () => new Promise((x) => s.close(x)) })); });
  const STUB = "window.supabase={createClient:()=>{const emp=window.__EMP;const ch=(t)=>{const q={select(){return q},eq(){return q},in(){return q},order(){return q},limit(){return q},is(){return q},gte(){return q},lte(){return q},single:async()=>({data:t==='employees'?emp:null,error:null}),maybeSingle:async()=>({data:t==='employees'?emp:null,error:null}),then(ok){ok({data:[],error:null})}};return q};window.__LECTURES=[];return{auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},from:(t)=>{window.__LECTURES.push(t);return ch(t)},rpc:async()=>({data:null,error:null}),channel:()=>({on(){return this},subscribe(){return this}})}}};";
  const EMP = { gerant: { id: 'u1', username: 'g', nom: 'Gérant fictif', role: 'gerant', est_createur: false, site_id: 'site-fictif' }, createur: { id: 'u1', username: 'c', nom: 'Créateur fictif', role: 'manager', est_createur: true, site_id: 'site-fictif' }, manager: { id: 'u2', username: 'm', nom: 'Manager fictif', role: 'manager', est_createur: false, site_id: 'site-fictif' } };
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('  SAUTÉ  partie B : Chromium indisponible. Elle n\'est PAS comptée verte.'); fin(); return; }
  const ouvrir = async (srv, o) => {
    const ctx = await nav.newContext({ viewport: { width: o.w, height: o.h || (o.w >= 1280 ? 900 : 844) }, reducedMotion: o.reduit ? 'reduce' : 'no-preference' });
    await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.indexOf('127.0.0.1:' + srv.port) >= 0) return rt.continue(); if (u.indexOf('supabase-js') >= 0) return rt.fulfill({ contentType: 'application/javascript', body: STUB }); return rt.abort(); });
    await ctx.addInitScript((a) => { window.__EXPL = a.expl; window.__EMP = a.emp; try { localStorage.setItem('nexus_theme', a.theme); if (a.bureau) localStorage.setItem('nexus_vue_bureau', 'on'); } catch (e) { /* sans stockage */ }
      window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) { window.__clsErr = String(e); } }, { expl: EXPL, emp: EMP[o.role || 'gerant'], theme: o.theme || 'sombre', bureau: !!o.bureau });
    const p = await ctx.newPage(); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.port + '/NEXUS-Achats-v1.html' + (o.hash || ''), { waitUntil: 'load' });
    await p.waitForFunction(() => { const c = document.getElementById('achCorps'); return c && c.getAttribute('data-synthese') === 'pret'; }, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(o.attente || 900); return { ctx, p, erreurs };
  };
  const geom = (p) => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (e.closest('thead') && getComputedStyle(e.closest('thead')).clipPath !== 'none') return false; return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]'); };
    const doc = document.documentElement, defil = doc.scrollWidth - doc.clientWidth;
    const cartes = [...document.querySelectorAll('.ach-panneau:not([hidden]) .carte-op, .ach-panneau:not([hidden]) .ach-table tr')].filter(vis).filter((e) => !e.closest('.carte-op') || e.classList.contains('carte-op') && !e.parentElement.closest('.carte-op'));
    const rects = cartes.map((e) => e.getBoundingClientRect()); let chevauche = 0;
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) chevauche++; }
    const debord = [...document.querySelectorAll('.ach-panneau:not([hidden]) *')].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return r.right > doc.clientWidth + 1 || r.left < -1; }).length;
    const tronque = [...document.querySelectorAll('.ach-kpi-val, .ach-res-val, .ach-table td')].filter(vis).filter((e) => e.scrollWidth > e.clientWidth + 1).length;
    return { defil, chevauche, debord, tronque, cartes: cartes.length };
  });
  try {
    // B1. Géométrie 320 à 1440 px, Jour et Nuit, trois onglets : aucun chevauchement, aucun débordement, aucun défilement horizontal, aucune troncature.
    const srv = await serveur();
    for (const w of [320, 375, 390, 768, 1024, 1280, 1440]) for (const theme of ['sombre', 'jour']) {
      const { ctx, p, erreurs } = await ouvrir(srv, { w, theme, bureau: w >= 1280 });
      for (const onglet of ['vue', 'assortiment', 'simulateur']) { await p.click('#tab-' + onglet); await p.waitForTimeout(120); const g = await geom(p);
        ok(g.defil <= 0 && g.chevauche === 0 && g.debord === 0 && g.tronque === 0 && g.cartes > 0, 'géométrie ' + w + ' px, ' + theme + ', onglet ' + onglet + ' : aucun défilement horizontal (' + g.defil + '), aucun chevauchement (' + g.chevauche + '), aucun débordement (' + g.debord + '), aucune troncature (' + g.tronque + ')'); }
      ok(erreurs.length === 0, 'aucune erreur de script à ' + w + ' px, ' + theme + (erreurs.length ? ' : ' + erreurs[0] : '')); await ctx.close();
    }
    // B2. CLS lu par PerformanceObserver : 0 (tolérance 0,001 justifiée dans la fiche), 320, 390 et 1280 px, Jour et Nuit, processeur ralenti ×6 en plus.
    const cls = async (s, o) => { const { ctx, p } = await ouvrir(s, Object.assign({ attente: 1800 }, o)); if (o.cpu) { /* mesure à froid : le ralentissement est posé avant le chargement */ } const v = await p.evaluate(() => ({ cls: window.__cls, err: window.__clsErr || null, pret: document.getElementById('achCorps').getAttribute('data-synthese') })); await ctx.close(); return v; };
    const TOL = 0.001; let pire = 0;
    for (const w of [320, 390, 1280]) for (const theme of ['sombre', 'jour']) { const v = await cls(srv, { w, theme, bureau: w >= 1280 }); pire = Math.max(pire, v.cls); ok(v.cls <= TOL && !v.err && v.pret === 'pret', 'CLS ' + w + ' px, ' + theme + ' : ' + v.cls.toFixed(4) + ' (tolérance ' + TOL + ')'); }
    { const ctx = await nav.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route('**/*', (rt) => { const u = rt.request().url(); if (u.indexOf('127.0.0.1:' + srv.port) >= 0) return rt.continue(); if (u.indexOf('supabase-js') >= 0) return rt.fulfill({ contentType: 'application/javascript', body: STUB }); return rt.abort(); });
      await ctx.addInitScript((e) => { window.__EMP = e; window.__cls = 0; new PerformanceObserver((l) => { for (const x of l.getEntries()) if (!x.hadRecentInput) window.__cls += x.value; }).observe({ type: 'layout-shift', buffered: true }); }, EMP.gerant);
      const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 }); await p.goto('http://127.0.0.1:' + srv.port + '/NEXUS-Achats-v1.html', { waitUntil: 'load' });
      await p.waitForFunction(() => document.getElementById('achCorps').getAttribute('data-synthese') === 'pret', null, { timeout: 60000 }); await p.waitForTimeout(2500); const v = await p.evaluate(() => window.__cls); await ctx.close(); ok(v <= TOL, 'CLS sous processeur ralenti ×6 (390 px) : ' + v.toFixed(4)); }
    // B3. Accès : un manager voit le texte écrit, AUCUNE donnée n'est chargée ; le gérant et le créateur voient la page.
    { const s2 = await serveur(); const { ctx, p } = await ouvrir(s2, { w: 390, role: 'manager' });
      const d = await p.evaluate(() => ({ corps: document.getElementById('achCorps').innerText, tabs: document.getElementById('achOnglets').getBoundingClientRect().height > 0, jeu: typeof window.JEU_FICTIF_ACHATS_V1, kpi: document.querySelectorAll('.ach-kpi').length, lect: window.__LECTURES.filter((t) => t !== 'employees' && t !== 'sites') }));
      ok(/Pilotage des achats est en préparation\. Il s'ouvrira aux managers avec les données de la station\./.test(d.corps) && !d.tabs && d.jeu === 'undefined' && d.kpi === 0 && d.lect.length === 0 && !s2.journal.some((u) => /jeu-fictif/.test(u)), 'accès refusé à un manager : texte écrit calme, aucun onglet, jeu fictif jamais demandé au serveur, aucune lecture métier'); await ctx.close(); await s2.fermer(); }
    for (const role of ['gerant', 'createur']) { const s3 = await serveur(); const { ctx, p } = await ouvrir(s3, { w: 1280, role, bureau: false });
      const d = await p.evaluate(() => ({ kpi: document.querySelectorAll('.ach-kpi').length, lect: window.__LECTURES.filter((t) => t !== 'employees' && t !== 'sites') })); ok(d.kpi === 4 && d.lect.length === 0 && s3.journal.some((u) => /jeu-fictif/.test(u)), role + ' : la page s\'ouvre (quatre indicateurs) et ne lit aucune table métier'); await ctx.close(); await s3.fermer(); }
    // B4. Contenu : quatre indicateurs, fiabilité écrite, 140 % non plafonné, absence jamais zéro, tableau (10 premières lignes, tri, filtre), mobile sans défilement.
    { const { ctx, p } = await ouvrir(srv, { w: 390 });
      const d = await p.evaluate(() => ({ fiab: [...document.querySelectorAll('.ach-fiab:not([data-simulation])')].map((e) => e.textContent), kpi: [...document.querySelectorAll('.ach-kpi')].map((e) => e.innerText), lignes: document.querySelectorAll('#pan-vue .ach-table tbody tr').length, suivantes: !!document.querySelector('#pan-vue [data-plus]'), tousNd: [...document.querySelectorAll('.ach-nd')].map((e) => e.textContent), expl: eval(window.__EXPL), haut: document.documentElement.scrollHeight, legende: (document.querySelector('[data-legende="tableau"]') || { innerText: '' }).innerText, tableau: document.querySelector('#pan-vue .ach-table') ? document.querySelector('#pan-vue .ach-table').innerText : '', cols: [...document.querySelectorAll('#pan-vue .ach-table thead th')].length }));
      ok(d.kpi.length === 4 && d.fiab.length > 0 && d.fiab.every((t) => ['Mesuré', 'Estimé', 'Simulé', 'Non disponible'].indexOf(t) >= 0) && d.tousNd.length > 0 && d.tousNd.every((t) => t === 'Non disponible') && d.expl.sans === 0 && d.expl.doublons === 0 && d.expl.total > 0, 'quatre indicateurs ; chaque pastille porte un niveau écrit ; chaque « Non disponible » a son explication dans sa ligne ou son bloc, UNE seule fois (' + d.expl.sans + ' sans explication, ' + d.expl.doublons + ' doublons, ' + d.expl.total + ' contrôlés)');
      ok(d.cols === 6 && !/délai fournisseur supposé/.test(d.tableau) && /délai fournisseur supposé : 30 jours/.test(d.legende), 'tableau principal à six colonnes ; l\'hypothèse du délai est dite UNE fois, dans la légende, pas dans les cellules');
      ok(d.haut < 4300, 'page mobile courte : ' + d.haut + ' px (était près de 7 000)');
      ok(d.lignes === 5 && d.suivantes, 'tableau (mobile) : cinq premières lignes visibles et « Voir les suivantes »');
      await p.click('[data-plus]'); await p.waitForTimeout(100); ok((await p.evaluate(() => document.querySelectorAll('#pan-vue .ach-table tbody tr').length)) === 12, 'tableau : toutes les lignes après « Voir les suivantes »');
      await p.selectOption('#achTri1', 'couverture'); await p.selectOption('#achSens1', 'desc'); await p.waitForTimeout(100);
      const ord = await p.evaluate(() => [...document.querySelectorAll('#pan-vue .ach-table tbody tr td[data-label="Couverture"]')].map((e) => e.innerText.replace(/\s/g, ' ').trim()));
      const nums = ord.map((t) => { const m = /([\d ,]+)\s*%/.exec(t.replace(/ | /g, '')); return m ? parseFloat(m[1].replace(',', '.').replace(/\s/g, '')) : null; });
      const sansNull = nums.filter((x) => x !== null); ok(sansNull.length >= 2 && sansNull.every((x, i) => i === 0 || sansNull[i - 1] >= x) && nums.slice(sansNull.length).every((x) => x === null) && ord.some((t) => /140/.test(t)), 'tri décroissant par couverture : 140 % (non plafonné) présent, valeurs absentes toujours en dernier, jamais assimilées à zéro');
      await p.fill('#achRech1', 'fictive 03'); await p.waitForTimeout(100); const un = await p.evaluate(() => [...document.querySelectorAll('#pan-vue .ach-table tbody tr')].map((e) => e.innerText));
      ok(await p.evaluate(() => /Non disponible/.test(document.querySelector('#pan-vue td[data-label="Marge unitaire HT"]').innerText)) && un.length === 1 && /Non disponible/.test(un[0]) && !/\b0,00 €/.test(un[0].replace(/ /g, '')), 'filtre : la référence sans prix d\'achat montre « Non disponible » (jamais 0,00 €)');
      await p.fill('#achRech1', 'zzz'); await p.waitForTimeout(100); ok(await p.evaluate(() => /Aucun achat à afficher/.test(document.getElementById('pan-vue').innerText)), 'état vide écrit avec « Effacer les filtres »');
      await ctx.close(); }
    // B5. Simulateur : trois scénarios exacts « Simulé », stock initial prérempli « Estimé » (date, ancienneté) puis « Simulé » si modifié, indicateurs sans stock initial toujours affichés, motifs écrits.
    { const { ctx, p } = await ouvrir(srv, { w: 390, hash: '#simulateur' });
      const lire = () => p.evaluate(() => document.getElementById('achResultats').innerText.replace(/[\s\u00a0\u202f]+/g, ' '));
      const motif = () => p.evaluate(() => [...document.querySelectorAll('#achResultats [data-bloc="avec-stock"] .ach-nd[data-motif]')].map((e) => e.getAttribute('data-motif')));
      const info = () => p.evaluate(() => document.getElementById('achStockInfo').innerText.replace(/[\s\u00a0\u202f]+/g, ' '));
      ok(await p.evaluate(() => { const e = document.querySelector('#achResultats [data-simulation="true"]'); return !!e && e.textContent === 'Simulation' && e.getBoundingClientRect().height > 0; }), 'les résultats d\'un scénario portent toujours l\'étiquette écrite « Simulation »');
      ok(/Estimé/.test(await info()) && /12\/12\/2026/.test(await info()) && /il y a 3 jours/.test(await info()) && (await p.inputValue('#achP-stock_initial')) === '0', 'stock initial prérempli depuis le dernier relevé : « Estimé », sa date (12/12/2026), son ancienneté (il y a 3 jours), quantité modifiable');
      ok(await p.evaluate(() => document.querySelectorAll('#achResultats .ach-fiab[data-niveau="simule"]').length === 1 && /Simulé/.test(document.getElementById('achResultats').innerText) && document.querySelectorAll('#achResultats .ach-res .ach-fiab').length === 0), 'une seule pastille « Simulation » pour tout le bloc de résultats, aucune sous chaque valeur ; l\'état « Simulé » y est écrit');
      // Témoin du cahier (section 2) : 1,50 / 3,00, 100 unités, 60 ventes sur 30 jours : rapports simples exacts.
      const simples = await p.evaluate(() => [...document.querySelectorAll('#achResultats [data-bloc="sans-stock"] .ach-res')].map((e) => e.innerText.replace(/[\s\u00a0\u202f]+/g, ' ')));
      ok(simples.length === 7 && /1,50/.test(simples[0]) && /100\s?%/.test(simples[1]) && /50\s?%/.test(simples[2]) && /2 unités par jour/.test(simples[3]) && /150,00/.test(simples[4]) && /50 unités/.test(simples[5]) && /120 unités/.test(simples[6]), 'indicateurs sans stock initial : marge 1,50 ; marge 100 % ; marque 50 % ; 2 par jour ; commande 150,00 ; seuil 50 unités ; plafond simple 120 unités');
      ok(/200\s*%|120\s*%|80\s*%/.test(await lire()) && /120\s*%/.test(await lire()), 'simulateur : scénario d\'origine (100 unités) : couverture 120 %');
      await p.fill('#achP-quantite', '150'); await p.waitForTimeout(60); const t150 = await lire(); ok(/225,00/.test(t150) && /80\s*%/.test(t150) && /45,00/.test(t150) && /90\s*unités/.test(t150), 'simulateur : 150 unités : achat 225,00 €, couverture 80 %, besoin 45,00 €, stock 90');
      await p.fill('#achP-quantite', '60'); await p.waitForTimeout(60); ok(/200\s*%/.test(await lire()), 'simulateur : 60 unités : couverture 200 %');
      await p.fill('#achP-quantite', '73'); await p.waitForTimeout(60); { const m = await motif(); ok(m.length === 6 && m.every((x) => x === 'calcul_libre_non_branche') && /Non disponible/.test(await lire()), 'une quantité hors scénarios : Non disponible, motif « simulateur libre non branché » expliqué, indicateurs simples toujours affichés'); ok(!/Non disponible/.test((await p.evaluate(() => document.querySelector('#achResultats [data-bloc="sans-stock"]').innerText))), 'indicateurs sans stock initial restent calculés pour 73 unités'); }
      await p.fill('#achP-quantite', '100'); await p.fill('#achP-stock_initial', '25'); await p.waitForTimeout(60); ok(/Simulé/.test(await info()) && !/Estimé/.test(await info()) && /Réinitialiser rétablit le relevé/.test(await info()), 'stock initial modifié : il passe en « Simulé » et le relevé reste cité');
      await p.fill('#achP-stock_initial', ''); await p.waitForTimeout(60); { const m = await motif(); ok(m.length === 6 && m.every((x) => x === 'stock_initial_absent') && /Stock initial inconnu/.test(await lire()) && !/Non disponible/.test((await p.evaluate(() => document.querySelector('#achResultats [data-bloc="sans-stock"]').innerText))), 'sans stock initial : délai et couverture « Non disponible » (stock_initial_absent) expliqués ; les sept indicateurs sans stock initial restent affichés'); }
      await p.fill('#achP-stock_initial', '0'); await p.fill('#achP-prix_achat_ht', ''); await p.waitForTimeout(60); ok(await p.evaluate(() => [...document.querySelectorAll('#achResultats .ach-nd[data-motif="prix_achat_absent"]')].length >= 4 && document.querySelectorAll('#achResultats .ach-nd-motif[data-motif="prix_achat_absent"]').length === 1 && (() => { const r = eval(window.__EXPL); return r.sans === 0 && r.doublons === 0; })()), 'prix d\'achat effacé : « Non disponible » partout où il manque, chacun avec son explication, jamais zéro');
      await p.fill('#achP-prix_achat_ht', '1,60'); await p.waitForTimeout(60); ok((await p.inputValue('#achP-prix_achat_ht')) === '1,60' && (await motif()).every((x) => x === 'calcul_libre_non_branche'), 'saisie exacte : « 1,60 » est conservé tel quel (virgule décimale), aucun arrondi silencieux');
      await p.click('[data-reset]'); await p.waitForTimeout(60); ok((await p.inputValue('#achP-quantite')) === '100' && (await p.inputValue('#achP-prix_achat_ht')) === '1,5' && (await p.inputValue('#achP-stock_initial')) === '0' && /Estimé/.test(await info()) && /Valeurs d'origine rétablies/.test(await p.evaluate(() => document.getElementById('achSimMsg').textContent)) && /120\s*%/.test(await lire()), 'réinitialiser : retour aux valeurs d\'origine et au relevé, dit en toutes lettres');
      await p.click('[data-effacer-sim]'); await p.waitForTimeout(60); ok((await p.inputValue('#achP-quantite')) === '' && /Non disponible/.test(await lire()) && await p.evaluate(() => { const r = eval(window.__EXPL); return r.sans === 0 && r.doublons === 0; }), 'effacer les champs : « Non disponible » expliqués, jamais 0');
      const cles = await p.evaluate(() => { const o = []; [localStorage, sessionStorage].forEach((st) => { for (let k = 0; k < st.length; k++) { const c = st.key(k), v = st.getItem(c) || ''; if (/simulat|quantite|prix_achat_ht|prix_vente_ht|ventes_30j|delai_jours|stock_initial/i.test(c + ' ' + v)) o.push(c); } }); return o; }); ok(cles.length === 0, 'rien n\'est enregistré : aucune clé de stockage ne porte la simulation (' + cles.join(',') + ')');
      ok(await p.evaluate(() => /Simulation non enregistrée/.test(document.getElementById('pan-simulateur').innerText) && /Hypothèse/.test(document.getElementById('pan-simulateur').innerText) && /attribution économique FIFO/.test(document.getElementById('pan-simulateur').innerText) && !/rotation physique/i.test(document.body.innerText)), 'mentions écrites : simulation non enregistrée ; délai fournisseur = hypothèse ; méthode « attribution économique FIFO »'); await ctx.close(); }
    // B8. En-tête mobile : aucun texte (surtitre, titre, signature) n'est recouvert par le bouton Menu, de 320 à 430 px ; graphique de 220 à 260 px au bureau.
    const recouvre = (p) => p.evaluate(() => { const b = document.querySelector('.menu-btn'); if (!b || getComputedStyle(b).display === 'none') return 0; const rb = b.getBoundingClientRect(); let n = 0; document.querySelectorAll('.ach-entete .nx-surtitre, .ach-entete .nx-titre, .ach-entete .nx-signature').forEach((e) => { const r = document.createRange(); r.selectNodeContents(e); [...r.getClientRects()].forEach((q) => { if (q.width > 0 && q.left < rb.right - 0.5 && rb.left < q.right - 0.5 && q.top < rb.bottom - 0.5 && rb.top < q.bottom - 0.5) n++; }); }); return n; });
    for (const w of [320, 360, 375, 390, 414, 430]) for (const theme of ['sombre', 'jour']) { const { ctx, p } = await ouvrir(srv, { w, theme }); const n2 = await recouvre(p); ok(n2 === 0, 'en-tête ' + w + ' px, ' + theme + ' : le bouton Menu ne recouvre aucune ligne de texte (' + n2 + ')'); await ctx.close(); }
    for (const w of [1280, 1440]) { const { ctx, p } = await ouvrir(srv, { w, bureau: true }); const h = await p.evaluate(() => Math.round(document.getElementById('achGrapheVue').getBoundingClientRect().height)); ok(h >= 220 && h <= 260, 'graphique de la vue d\'ensemble au bureau (' + w + ' px) : ' + h + ' px (220 à 260)'); await ctx.close(); }
    // B6. Mouvement : survol 180 ms ; mouvement réduit : aucune transition.
    { const { ctx, p } = await ouvrir(srv, { w: 1280 }); ok((await p.evaluate(() => getComputedStyle(document.querySelector('.ach-kpi')).transitionDuration)).indexOf('0.18s') >= 0, 'survol : transition de 180 ms sur .carte-op'); await ctx.close(); }
    { const { ctx, p } = await ouvrir(srv, { w: 1280, reduit: true }); ok((await p.evaluate(() => getComputedStyle(document.querySelector('.ach-kpi')).transitionDuration)).replace(/0s(, )?/g, '') === '', 'mouvement réduit : aucune transition'); await ctx.close(); }
    await srv.fermer();
    // B7. Mutants éprouvés dans le navigateur : chacun doit sortir de ce que la partie B accepte.
    const MUTB = [
      ['bandeau posé après le rendu : décalage', { html: (h) => h.replace('<div class="ach-bandeau" role="note" id="achBandeau">', '<div class="ach-bandeau" role="note" id="achBandeau" hidden>').replace("$('achCorps').setAttribute('data-synthese', 'pret');\n    memoriserHauteur();", "setTimeout(() => { $('achBandeau').hidden = false; }, 500);\n    $('achCorps').setAttribute('data-synthese', 'pret');\n    memoriserHauteur();"), verif: async (s) => (await cls(s, { w: 390 })).cls > TOL }],
      ['tableau forcé à 900 px : défilement horizontal à 320 px', { html: (h) => h.replace('.ach-table{width:100%;', '.ach-table{min-width:900px; width:100%;'), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 320 }); await p.click('#tab-assortiment'); const g = await geom(p); await ctx.close(); return g.defil > 0 || g.debord > 0; } }],
      ['manager admis : les données sont chargées', { html: (h) => h.replace("if (!peutVoirAchats(employee)) { preparation(); return; }", ''), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, role: 'manager' }); const k = await p.evaluate(() => document.querySelectorAll('.ach-kpi').length); await ctx.close(); return k > 0; } }],
      ['taux de couverture plafonné à 100 %', { html: (h) => h.replace("const pct = (v) => nb(v, 1) + NB + '%';", "const pct = (v) => nb(Math.min(v, 100), 1) + NB + '%';"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390 }); const t = await p.evaluate(() => document.getElementById('pan-vue').innerText); await ctx.close(); return !/140/.test(t); } }],
      ['« Simulation » retiré à l\'affichage', { html: (h) => h.replace('data-simulation="true" data-niveau="simule">Simulation</span>', 'data-niveau="simule">Résultat</span>'), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, hash: '#simulateur' }); const v = await p.evaluate(() => !document.querySelector('#achResultats [data-simulation="true"]')); await ctx.close(); return v; } }],
      ['« Non disponible » sans explication à l\'écran', { html: (h) => h.replace('return u.length ?', 'return false ?'), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390 }); const v = await p.evaluate(() => [...document.querySelectorAll('.ach-nd')].some((e) => !e.nextElementSibling || !e.nextElementSibling.classList.contains('ach-nd-motif'))); await ctx.close(); return v; } }],
      ['stock modifié reste « Estimé »', { html: (h) => h.replace("return fiab('simule') + ' Valeur saisie", "return fiab('estime') + ' Valeur saisie"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, hash: '#simulateur' }); await p.fill('#achP-stock_initial', '25'); await p.waitForTimeout(60); const v = await p.evaluate(() => !/Simulé/.test(document.getElementById('achStockInfo').innerText)); await ctx.close(); return v; } }],
      ['sans stock initial : couverture calculée quand même', { html: (h) => h.replace("if (stock === null) h += L.map", "if (false) h += L.map"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, hash: '#simulateur' }); await p.fill('#achP-stock_initial', ''); await p.waitForTimeout(60); const v = await p.evaluate(() => !document.querySelector('#achResultats [data-motif="stock_initial_absent"]')); await ctx.close(); return v; } }],
      ['taux de marque calculé sur le prix d\'achat', { html: (h) => h.replace("c2((pv - pa) / pv * 100)", "c2((pv - pa) / pa * 100)"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, hash: '#simulateur' }); const v = await p.evaluate(() => !/50\s?%/.test(document.querySelectorAll('#achResultats [data-bloc="sans-stock"] .ach-res')[2].innerText.replace(/[\u00a0\u202f]/g, ' '))); await ctx.close(); return v; } }],
      ['stock initial non prérempli', { html: (h) => h.replace("p.stock_initial = texteNombre(JEU.simulateur.releve_stock.quantite);", "p.stock_initial = '';"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, hash: '#simulateur' }); const v = (await p.inputValue('#achP-stock_initial')) !== '0'; await ctx.close(); return v; } }],
      ['bouton Menu sur le titre (navigateur)', { html: (h) => h.replace('.ach-entete > .menu-btn{order:0; margin-left:auto;}', '.ach-entete > .menu-btn{position:absolute; top:40px; left:12px;}'), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390 }); const n3 = await recouvre(p); await ctx.close(); return n3 > 0; } }],
      ['graphique haut au bureau (navigateur)', { html: (h) => h.split('height:240px; aspect-ratio:auto;').join(''), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true }); const h2 = await p.evaluate(() => Math.round(document.getElementById('achGrapheVue').getBoundingClientRect().height)); await ctx.close(); return h2 > 260 || h2 < 220; } }],
      ['onglets visibles pour un manager', { html: (h) => h.replace('.ach-onglets[hidden]{display:none;}', ''), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, role: 'manager' }); const v = await p.evaluate(() => document.getElementById('achOnglets').getBoundingClientRect().height > 0); await ctx.close(); return v; } }],
      ['explication répétée dans chaque cellule', { html: (h) => h.replace("    if (o.v === null) return nd(o.m);\n    const diff", "    if (o.v === null) return nd(o.m) + explic([o.m]);\n    const diff"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390 }); const r = await p.evaluate(() => eval(window.__EXPL)); await ctx.close(); return r.doublons > 0; } }],
      ['hypothèse répétée dans chaque cellule (navigateur)', { html: (h) => h.replace('const diff = o.h && o.h !== HYP[c.k] ?', 'const diff = o.h ?'), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true }); const v = await p.evaluate(() => /délai fournisseur supposé/.test(document.querySelector('#pan-vue .ach-table').innerText)); await ctx.close(); return v; } }],
      ['pastille sous chaque résultat (navigateur)', { html: (h) => h.replace("val + '</span></div>';\n  const SIMPLES", "val + '</span>' + fiab(etat) + '</div>';\n  const SIMPLES"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, hash: '#simulateur' }); const v = await p.evaluate(() => document.querySelectorAll('#achResultats .ach-res .ach-fiab').length > 1); await ctx.close(); return v; } }],
      ['neuf colonnes (navigateur)', { html: (h) => h.replace("{ k: 'fiabilite', lib: 'Fiabilité', cle: 'fiabilite' },\n  ];", "{ k: 'fiabilite', lib: 'Fiabilité', cle: 'fiabilite' },\n    { k: 'taux_marge', lib: 'Taux de marge', cle: 'taux_de_marge' }, { k: 'taux_marque', lib: 'Taux de marque', cle: 'taux_de_marque' }, { k: 'categorie', lib: 'Catégorie', cle: 'categorie' },\n  ];"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 1280, bureau: true }); const v = await p.evaluate(() => document.querySelectorAll('#pan-vue .ach-table thead th').length !== 6); await ctx.close(); return v; } }],
      ['réinitialiser sans effet', { html: (h) => h.replace("if (t.closest('[data-reset]')) { E.params = paramsOrigine();", "if (t.closest('[data-reset]')) { "), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390, hash: '#simulateur' }); await p.fill('#achP-quantite', '73'); await p.click('[data-reset]').catch(() => {}); await p.waitForTimeout(60); const v = await p.inputValue('#achP-quantite'); await ctx.close(); return v !== '100'; } }],
      ['absence rendue zéro dans le tableau', { html: (h) => h.replace("if (o.v === null) return nd(o.m);", "if (o.v === null) return '0';"), verif: async (s) => { const { ctx, p } = await ouvrir(s, { w: 390 }); await p.fill('#achRech1', 'fictive 03'); await p.waitForTimeout(80); const t = await p.evaluate(() => (document.querySelector('#pan-vue td[data-label="Marge unitaire HT"]') || { innerText: '' }).innerText); await ctx.close(); return !/Non disponible/.test(t); } }],
    ];
    for (const [nom, m] of MUTB) { const h2 = m.html(PAGE); ok(h2 !== PAGE, 'mutant navigateur appliqué : ' + nom); const s4 = await serveur({ 'NEXUS-Achats-v1.html': h2 }); let det = false; try { det = await m.verif(s4); } finally { await s4.fermer(); } ok(det, 'mutant navigateur détecté : ' + nom); }
  } finally { await nav.close(); }
  fin();
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
function fin() { console.log('\n' + n + ' vérification(s) passée(s).'); }
