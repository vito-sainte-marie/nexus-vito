'use strict';
// Recette de Guardian 7702840683 : à 375 px, la liste des priorités faisait 382 px avant la Marge puis 251 px après (131 px). Une ligne « Données » (176 px) entrait dans le plafond de cinq lignes, puis en sortait.
const assert = require('assert');
const fs = require('fs');
const lire = (f) => fs.readFileSync(f, 'utf8');
const g = {};
['nexus-pulse-etats.js', 'nexus-pulse-priorites.js'].forEach((f) => new Function('window', 'globalThis', lire(f)).call(g, g, g));
const P = g.NexusPulsePriorites;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const NOMS = { carburants: 'Carburants', commerce: 'Commerce', marge: 'Marge', fdj: 'FDJ', operations: 'Opérations', equipe: 'Équipe' };
const mk = (cle, classe, libelle) => ({ cle, nom: NOMS[cle], classe, libelle: libelle || '', donneesLe: null, lien: 'NEXUS-Brief-v1.html', libelleLien: 'Ouvrir ' + NOMS[cle] });
// Le jeu relevé en Production : Carburants et FDJ à regarder, Commerce et Opérations non mesurés ; la Marge est en attente, puis arrive avec une anomalie confirmée.
const etats = (marge) => [mk('carburants', 'attention'), mk('commerce', 'non-mesure'), marge, mk('fdj', 'attention'), mk('operations', 'non-mesure'), mk('equipe', 'non-mesure')];
const base = { jourStation: '2026-12-14', rappels: [], controlesAValider: 0, missionsRestantes: 2, alertesInv: 3, alertesInvCritiques: 0, nbDecisions: 3, plafondDecisions: 3 };
const avant = P.construirePriorites({ ...base, etats: etats(mk('marge', 'attente', 'Lecture en cours')) });
const apres = P.construirePriorites({ ...base, etats: etats(mk('marge', 'attention', 'Anomalie confirmée')) });
const txt = (r) => r.lignes.map((l) => l.nature + ':' + l.texte);
console.log(txt(avant), txt(apres));

ok(avant.lignes.length === 5 && apres.lignes.length === 5, 'cinq lignes avant et après l\'arrivée de la Marge');
ok(avant.lignes[0].attente === true && avant.lignes[0].nature === 'vigilance', 'la place de la Marge est réservée en tête de la vigilance par une ligne squelette');
ok(!avant.lignes.slice(1).some((l) => l.attente), 'une seule ligne squelette');
ok(!avant.lignes.some((l) => l.nature === 'donnees') && !apres.lignes.some((l) => l.nature === 'donnees'), 'la ligne « Données » (176 px) n\'entre dans le plafond ni avant ni après : aucune ligne ne sort');
const sansSquelette = avant.lignes.filter((l) => !l.attente).map((l) => l.texte), restantes = apres.lignes.filter((l) => !/Marge/.test(l.texte)).map((l) => l.texte);
ok(JSON.stringify(sansSquelette) === JSON.stringify(restantes), 'les quatre autres lignes sont identiques, dans le même ordre, avant et après : seule la ligne de la Marge change');
ok(/Marge : anomalie confirmée/.test(apres.lignes[0].texte), 'après, la ligne de la Marge est à la place du squelette');
ok(!JSON.stringify(P.construirePriorites({ ...base, etats: etats(mk('marge', 'ok', 'Sain')) }).lignes).includes('"attente":true'), 'sans domaine en attente, aucune ligne squelette');
const APP = lire('NEXUS-App-v1.html');
ok(/l\.attente \? '<li><span class="priorites-ligne nsk" data-k="block" aria-hidden="true">/.test(APP), 'la page dessine le squelette en fantôme, caché des lecteurs d\'écran, sans lien');
ok(/nexus-pulse-priorites\.js\?v=[^"]+"/.test(APP), 'le module reste versionné sur la page (la valeur est réécrite par le build)');

// Mutants.
const SRC = lire('nexus-pulse-priorites.js');
const rejouer = (src) => { const h = {}; new Function('window', 'globalThis', lire('nexus-pulse-etats.js')).call(h, h, h); new Function('window', 'globalThis', src).call(h, h, h); return h.NexusPulsePriorites.construirePriorites({ ...base, etats: etats(mk('marge', 'attente', 'Lecture en cours')) }); };
const detecte = (r) => !(r.lignes.length === 5 && r.lignes[0].attente === true && !r.lignes.some((l) => l.nature === 'donnees'));
const m1 = SRC.replace('lignes[lignes.length - 1].attente = true;', '');
const m2 = SRC.replace("const enAttente = etats.filter(function (x) { return x.classe === 'attente'; });", "const enAttente = [];");
assert.notStrictEqual(m1, SRC); assert.notStrictEqual(m2, SRC);
ok(detecte(rejouer(m1)), 'mutant « squelette non marqué » : détecté');
ok(detecte(rejouer(m2)), 'mutant « aucune place réservée » : détecté (la ligne Données entre dans le plafond)');
console.log(n + ' épreuves');
