// PULSE-03a (c) : menu latéral en accordéon et modules Professional grisés (décision du gérant sur E8).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };

function charger(src) {
  const ctx = { console, document: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(lire('nexus-navigation.js'), ctx);
  vm.runInContext((src || lire('nexus-desktop.js')) + '\nthis.__f = { nexusGroupesAOuvrir, nexusHrefsAVerrouiller };', ctx);
  return ctx;
}
const ctx = charger(); const F = ctx.__f, N = ctx.NexusNavigation;
const NOMS = N.ORDRE_GROUPES;

// 1. Groupes ouverts : la page active, plus ce que la personne a ouvert ; sans page active, tout est replié
ok(JSON.stringify(F.nexusGroupesAOuvrir(NOMS, 'Exécuter', [])) === '["Exécuter"]', 'page active : seule sa catégorie est ouverte');
ok(F.nexusGroupesAOuvrir(NOMS, null, []).length === 0, 'Pulse (aucune catégorie active) : tout est replié, sept titres visibles');
ok(JSON.stringify(F.nexusGroupesAOuvrir(NOMS, 'Piloter', ['Équipe', 'Aide'])) === '["Piloter","Équipe","Aide"]', 'plusieurs catégories peuvent rester ouvertes (mémoire de la personne)');
ok(F.nexusGroupesAOuvrir(NOMS, null, ['Inconnue']).length === 0, 'mémoire périmée : une catégorie absente est ignorée');

// 2. Verrous : tout module Professional du registre, sur un site Essential, et seulement lui
const estPro = f => f === 'professional';
const tous = N.MODULES.map(m => m.href);
const verrouilles = F.nexusHrefsAVerrouiller(tous, h => N.parHref(h), 'essential', estPro);
const attendus = N.MODULES.filter(m => m.forfait === 'professional').map(m => m.href);
ok(attendus.length > 10 && JSON.stringify([...verrouilles].sort()) === JSON.stringify([...attendus].sort()), 'site Essential : tous les modules Professional du registre sont verrouillés, aucun autre');
ok(verrouilles.includes('NEXUS-Paye-v1.html') && verrouilles.includes('NEXUS-Tempo-v2.html'), 'la Paye et Tempo sont verrouillées sur Essential (même règle partout)');
ok(!verrouilles.includes('NEXUS-Verify-v1.html') && !verrouilles.includes('NEXUS-Cockpit-v2.html'), 'les modules Essential restent navigables');
ok(F.nexusHrefsAVerrouiller(tous, h => N.parHref(h), 'professional', estPro).length === 0, 'site Professional : rien ne change');
ok(F.nexusHrefsAVerrouiller(tous, h => N.parHref(h), null, estPro).length === 0, 'forfait illisible : rien ne change (la garde de page reste la barrière)');
ok(F.nexusHrefsAVerrouiller(['NEXUS-Inconnue.html'], h => N.parHref(h), 'essential', estPro).length === 0, 'lien hors registre : jamais verrouillé');

// 3. Mutants
function mutant(nom, remplace, verifie) {
  const src = lire('nexus-desktop.js'); const mut = src.replace(remplace[0], remplace[1]); assert.notStrictEqual(mut, src, 'mutation sans effet : ' + nom);
  let rouge = false; try { verifie(charger(mut).__f); } catch (e) { rouge = true; } ok(rouge, 'mutant tué : ' + nom);
}
const verifTout = (f) => {
  assert.strictEqual(JSON.stringify(f.nexusGroupesAOuvrir(NOMS, 'Exécuter', [])), '["Exécuter"]');
  assert.strictEqual(f.nexusGroupesAOuvrir(NOMS, null, []).length, 0);
  assert.strictEqual(f.nexusHrefsAVerrouiller(tous, h => N.parHref(h), 'professional', estPro).length, 0);
  assert.ok(f.nexusHrefsAVerrouiller(tous, h => N.parHref(h), 'essential', estPro).includes('NEXUS-Paye-v1.html'));
  assert.ok(!f.nexusHrefsAVerrouiller(tous, h => N.parHref(h), 'essential', estPro).includes('NEXUS-Verify-v1.html'));
};
mutant('toutes les catégories ouvertes', [/return noms\.filter\(n => [^\n]*\);/, 'return noms.slice();'], verifTout);
mutant('verrou appliqué aussi sur Professional', [/if \(forfait === null \|\| forfait === undefined \|\| estProfessional\(forfait\)\) return \[\];/, ''], verifTout);
mutant('le filtre Professional est retiré', [/m\.forfait === 'professional'/, 'true'], verifTout);

// 4. Câblage du DOM
const d = lire('nexus-desktop.js');
ok(/<button|createElement\('button'\)/.test(d) && /aria-expanded/.test(d) && /aria-controls/.test(d) && /aria-current/.test(d), 'catégories : vrais boutons, aria-expanded, aria-controls, aria-current sur la page active');
ok(/ArrowDown/.test(d) && /ArrowUp/.test(d), 'flèches haut et bas entre les catégories');
ok(/removeAttribute\('href'\)/.test(d) && /aria-disabled/.test(d) && /Disponible avec le forfait Professional/.test(d), 'module verrouillé : plus de lien, aria-disabled, mention du forfait');
ok(/nexus-sb-toast/.test(d) && /ev\.preventDefault\(\); nexusMontrerToastForfait/.test(d), 'toucher (et clic) : même message en toast, sans navigation');
ok(/body\.nexus-menu-rail \.nexus-sidebar-items\[hidden\]\{display:block;\}/.test(d), 'rail : toutes les icônes restent visibles, même catégorie repliée');
ok(/prefers-reduced-motion/.test(d), 'mouvement réduit respecté');
ok(/if \(estGestion\) nexusAppliquerVerrousForfait\(sidebar\)/.test(d) && /if \(estGestion\) nexusInstallerAccordeonSidebar\(sidebar\)/.test(d), 'accordéon et verrous : gestion seulement (l\'employé n\'est pas touché)');
ok(/NEXUS_MENU_FORFAIT_CLE/.test(d) && /300000/.test(d), 'forfait mémorisé 5 minutes en session : au plus une lecture par fenêtre de 5 minutes');
console.log(n + ' épreuves OK');
