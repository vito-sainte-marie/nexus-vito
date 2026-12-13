'use strict';
// Retrait du calendrier fournisseurs codé en dur : le badge « Urgent » du menu lit la table `rappels`, comme Pulse.
const assert = require('assert');
const fs = require('fs');
const lire = f => fs.readFileSync(f, 'utf8');
const g = {};
new Function('window', 'globalThis', lire('nexus-pulse-priorites.js')).call(g, g, g);
const P = g.NexusPulsePriorites;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const J = '2026-12-13';

ok(P.compterRappelsUrgents([{ id: 'a', texte: 'x', date_echeance: J }], J) === 1, 'un rappel du jour fait réagir le badge');
ok(P.compterRappelsUrgents([{ id: 'a', date_echeance: '2026-12-14' }], J) === 1, 'un rappel du lendemain compte aussi (comme avant)');
ok(P.compterRappelsUrgents([{ id: 'a', date_echeance: '2026-12-10' }], J) === 1, 'un rappel en retard compte (jamais masqué)');
ok(P.compterRappelsUrgents([{ id: 'a', date_echeance: '2026-12-15' }, { id: 'b', date_echeance: '2027-01-08' }], J) === 0, 'les rappels au-delà de demain ne comptent pas (dates fournisseurs de janvier : aucun badge)');
ok(P.compterRappelsUrgents([{ id: 'a', date_echeance: null }], J) === 0, 'un rappel sans échéance n\'est jamais urgent');
ok(P.compterRappelsUrgents([{ id: 'a', date_echeance: J, fait: true }], J) === 0, 'un rappel fait ne compte pas');
ok(P.compterRappelsUrgents(null, J) === 0 && P.compterRappelsUrgents([{ date_echeance: J }], null) === 0, 'lecture en échec ou jour inconnu : aucun badge inventé');
ok(P.compterRappelsUrgents([{ date_echeance: J }, { date_echeance: '2026-12-14' }, { date_echeance: '2026-12-20' }], J) === 2, 'deux urgents sur trois');

// MUTANTS : le badge ne réagirait pas à un rappel du jour / compterait trop.
const mutantSansReaction = (r, j) => 0;
ok(mutantSansReaction([{ date_echeance: J }], J) !== P.compterRappelsUrgents([{ date_echeance: J }], J), 'mutant « le badge ne réagit à rien » : détecté');
const mutantTout = r => r.length;
ok(mutantTout([{ date_echeance: '2027-02-05' }]) !== P.compterRappelsUrgents([{ date_echeance: '2027-02-05' }], J), 'mutant « tout rappel est urgent » : détecté');

// Câblage.
const APP = lire('NEXUS-App-v1.html');
ok(!/CAL_FOURNISSEURS/.test(APP) && !/PLANNING_COMMANDE/.test(APP) && !/date_commande/.test(APP), 'le calendrier fournisseurs codé en dur a disparu de la page');
ok(!/nexus_rappels_manuels/.test(APP), 'le badge ne lit plus le localStorage');
const maj = APP.slice(APP.indexOf('function majRappelsMenu'), APP.indexOf('majRappelsMenu();', APP.indexOf('function majRappelsMenu')));
ok(/RAPPELS_URGENTS_COMPTE/.test(maj) && !/compterRappelsUrgents\(\)/.test(APP), 'majRappelsMenu lit le compte issu de `rappels`');
ok(/addEventListener\('nexus:rappels-urgents', majRappelsMenu\)/.test(APP) && /dispatchEvent\(new CustomEvent\('nexus:rappels-urgents'\)\)/.test(APP), 'le badge se met à jour quand `rappels` a répondu, dans n\'importe quel ordre');
ok(/NexusPulsePriorites\.compterRappelsUrgents\(rappels, jour\)/.test(APP) && /Array\.isArray\(rappels\)/.test(APP), 'compte publié depuis la lecture déjà faite par initPosteManager : aucune lecture ajoutée');
ok(/IMPORT_DECENIUM_RAPPEL \? '<span class="badge-urgent">● Import Decenium/.test(APP), 'le rappel système d\'import Decenium reste affiché à côté');
console.log(n + ' épreuves OK');
