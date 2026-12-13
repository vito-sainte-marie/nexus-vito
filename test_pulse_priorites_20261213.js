'use strict';
// PULSE-04 (c) : « Mes priorités ». Liste classée par nature, une ligne par source, jamais de donnée inventée.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const lire = f => fs.readFileSync(f, 'utf8');
const g = {};
['nexus-pulse-etats.js', 'nexus-pulse-priorites.js'].forEach(f => new Function('window', 'globalThis', lire(f)).call(g, g, g));
const P = g.NexusPulsePriorites, E = g.NexusPulseEtats;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };

const J = '2026-12-13';
const mk = (cle, classe, extra) => ({ cle, nom: { carburants: 'Carburants', commerce: 'Commerce', marge: 'Marge', fdj: 'FDJ', operations: 'Opérations', equipe: 'Équipe' }[cle], classe, libelle: 'x', statut: 'x', lien: E.etatsPulse([], [cle], {})[0].lien, libelleLien: 'Voir', ...extra });
const SIX = classes => ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map((c, i) => mk(c, classes[i])).concat([mk('equipe', 'non-mesure')]);
const SAINS = SIX(['ok', 'ok', 'ok', 'ok', 'ok']);
const base = { etats: SAINS, jourStation: J, rappels: [], controlesAValider: 0, missionsRestantes: 0, alertesInv: 0, alertesInvCritiques: 0, nbDecisions: 0, plafondDecisions: 3 };
const calc = o => P.construirePriorites({ ...base, ...o });

// Vide, honnête.
const v = calc({});
ok(v.vide && v.lignes.length === 0 && /^Aucune priorité identifiée sur les domaines mesurés/.test(v.texteVide), 'rien à signaler : « Aucune priorité identifiée sur les domaines mesurés. »');
ok(!calc({ etats: SIX(['ok', 'non-mesure', 'ok', 'ok', 'ok']) }).vide, 'jamais « aucune priorité » seule quand un domaine n\'est pas mesuré (une ligne Données le cite)');
ok(/Non mesuré : Commerce\./.test(calc({ etats: SIX(['ok', 'non-mesure', 'ok', 'ok', 'ok']) }).lignes.map(l => l.texte).join(' ')), 'le domaine non mesuré est nommé');
ok(!/Équipe/.test(JSON.stringify(calc({}).lignes)) && !/Équipe/.test(JSON.stringify(calc({ etats: SIX(['ok', 'ok', 'ok', 'ok', 'corriger']) }).lignes)), 'Équipe (non notée par décision) n\'est jamais une priorité ni une donnée manquante');

// Classement par nature.
const tout = calc({
  etats: SIX(['attention', 'ok', 'corriger', 'ok', 'ok']),
  alertesInv: 5, alertesInvCritiques: 2,
  rappels: [{ id: 'a', texte: 'Appeler le fournisseur', date_echeance: '2026-12-10' }],
  controlesAValider: 1, missionsRestantes: 3, nbDecisions: 3,
});
const ordre = tout.lignes.map(l => l.nature);
const rang = { risque: 0, vigilance: 1, action: 2, donnees: 3 };
ok(ordre.every((x, i) => i === 0 || rang[ordre[i - 1]] <= rang[x]), 'classées par nature : risques avérés, vigilance, actions, données : ' + ordre.join(', '));
ok(tout.lignes.length === 5 && tout.total > 5 && tout.tronque, 'cinq lignes au plus, le total réel est conservé pour « Voir tout »');
ok(tout.lignes[0].nature === 'risque' && /Marge : à corriger/.test(tout.lignes[0].texte), 'le risque avéré passe en premier');

// Chaque source : une ligne, jamais deux comptages du même fait.
const inv = calc({ alertesInv: 5, alertesInvCritiques: 2 }).lignes;
ok(inv.filter(l => l.domaine === 'Inventaire').length === 2 && inv.find(l => l.nature === 'risque').texte.startsWith('2 alertes d\'inventaire critiques') && inv.find(l => l.nature === 'action').texte.startsWith('3 autres alertes d\'inventaire ouvertes'), 'inventaire : 2 critiques (risque) et 3 autres (action), jamais les 5 comptées deux fois');
const txtAut = (a, c) => (calc({ alertesInv: a, alertesInvCritiques: c }).lignes.find(l => l.nature === 'action') || {}).texte;
ok(txtAut(450, 325) === '125 autres alertes d\'inventaire ouvertes.', 'recette du 13/12 : « 125 autres alertes d\'inventaire ouvertes » après « 325 critiques » (plus de contradiction apparente)');
ok(txtAut(4, 3) === '1 autre alerte d\'inventaire ouverte.', 'au singulier : « 1 autre alerte d\'inventaire ouverte »');
ok(txtAut(3, 0) === '3 alertes d\'inventaire ouvertes.' && txtAut(3, null) === '3 alertes d\'inventaire ouvertes.', 'sans ligne de critiques affichée, pas de « autres » (rien à quoi s\'opposer)');
ok(/^325 alertes d'inventaire critiques/.test(calc({ alertesInv: 450, alertesInvCritiques: 325 }).lignes.find(l => l.nature === 'risque').texte), 'la ligne des critiques reste inchangée');
ok(calc({ alertesInv: 2, alertesInvCritiques: 2 }).lignes.length === 1, 'inventaire : si toutes les alertes sont critiques, une seule ligne');
// Rappels : seule la table, échéance seulement si la source la donne.
const r1 = calc({ rappels: [{ id: 'a', texte: 'Rappeler Untel', date_echeance: '2026-12-10' }, { id: 'b', texte: 'Autre', date_echeance: '2026-12-12' }] }).lignes[0];
ok(r1.nature === 'action' && /^Rappel en retard : Rappeler Untel \(et 1 autre\)\./.test(r1.texte) && r1.echeance === '10/12', 'rappel en retard : le plus ancien, échéance de la source');
const r2 = calc({ rappels: [{ id: 'a', texte: 'Passation de commande fournisseurs', date_echeance: '2026-12-18' }] }).lignes[0];
ok(/^Rappel : Passation/.test(r2.texte) && r2.echeance === '18/12', 'rappel de la semaine : échéance affichée');
ok(calc({ rappels: [{ id: 'a', texte: 'Plus tard', date_echeance: '2027-02-05' }] }).vide, 'rappel au-delà de sept jours : pas une priorité du jour');
ok(calc({ rappels: [{ id: 'a', texte: 'Sans date', date_echeance: null }] }).vide, 'rappel sans échéance : pas d\'échéance inventée, pas une priorité du jour');
// Lecture en échec.
const ko = calc({ rappels: null, controlesAValider: null, missionsRestantes: null, alertesInv: null });
ok(!ko.vide && ko.lignes.length === 1 && ko.lignes[0].nature === 'donnees' && /Lecture indisponible : Rappels, Contrôles de caisse, Missions et Alertes d'inventaire\./.test(ko.lignes[0].texte), 'lecture en erreur : « Lecture indisponible », jamais « rien à faire »');
// Décisions plafonnées.
ok(calc({ nbDecisions: 3 }).lignes[0].texte === '3 décisions ou plus à examiner dans Brief.' && calc({ nbDecisions: 1 }).lignes[0].texte === '1 décision à examiner dans Brief.', 'décisions : le plafond du Conseiller n\'est jamais présenté comme un total');
// Donnée ancienne.
const anc = calc({ etats: SAINS.map(e => (e.cle === 'fdj' ? { ...e, classe: 'attention', donneesLe: '20/11/2026' } : e)) }).lignes;
ok(anc.some(l => l.nature === 'donnees' && /FDJ \(20\/11\/2026\)/.test(l.texte)), 'donnée plus ancienne : date citée');
// Liens.
const tousLiens = Object.values(P.LIENS).map(l => l.href).concat(['NEXUS-Brief-v1.html']);
ok(tousLiens.concat(tout.lignes.map(l => l.lien)).every(h => fs.existsSync(path.join(__dirname, h))), 'chaque priorité a un lien vers une page qui existe');

// MUTANTS
function sansNature(etats) { return calc({ etats }); }
const mutantNonMesureSain = o => P.construirePriorites({ ...base, ...o, etats: (o.etats || SAINS).map(e => (e.classe === 'non-mesure' ? { ...e, classe: 'ok' } : e)) });
ok(mutantNonMesureSain({ etats: SIX(['ok', 'non-mesure', 'ok', 'ok', 'ok']) }).vide && !calc({ etats: SIX(['ok', 'non-mesure', 'ok', 'ok', 'ok']) }).vide, 'mutant « non mesuré lu comme sain » : détecté');
const mutantEchec = P.construirePriorites({ ...base, rappels: [] });
ok(mutantEchec.vide && !ko.vide, 'mutant « échec de lecture lu comme rien à faire » : détecté');
const mutantTotal = calc({ alertesInv: 5, alertesInvCritiques: 2 });
ok(mutantTotal.lignes.reduce((s, l) => s + (/^(\d+) (?:autres? )?alerte/.exec(l.texte) ? +/^(\d+) (?:autres? )?alerte/.exec(l.texte)[1] : 0), 0) === 5, 'garde : les alertes ne sont comptées qu\'une fois (5 = 2 + 3)');

// Câblage de la page.
const APP = lire('NEXUS-App-v1.html');
ok(!/sujets? mérite|Rien ne nécessite votre attention/.test(APP) && !/entrepriseDecisions/.test(APP), 'le compteur « N sujets » a disparu');
ok(/NexusPulsePriorites\.construirePriorites\(/.test(APP) && /function renderPriorites/.test(APP), 'la page lit « Mes priorités » dans le module');
const rend = APP.slice(APP.indexOf('function renderPriorites'), APP.indexOf('function renderEntrepriseAujourdhui'));
ok(!/compterRappelsUrgents|CAL_FOURNISSEURS|localStorage/.test(rend + APP.slice(APP.indexOf('const priorites = NexusPulsePriorites'), APP.indexOf('const priorites = NexusPulsePriorites') + 600)), 'les priorités ne lisent ni le calendrier codé en dur ni le localStorage');
ok(!/innerHTML\s*=\s*[^;]*l\.texte(?!\))/.test(rend) && /echapTexte\(l\.texte\)/.test(rend) && /echapTexte\(l\.lien\)/.test(rend), 'le texte d\'une priorité (rappel libre inclus) est échappé');
const lect = APP.slice(APP.indexOf('« Mes priorités » : cinq lectures de plus'), APP.indexOf('« Mes priorités » : cinq lectures de plus') + 1100);
ok((lect.match(/chargerRappelsPulse|chargerControlesAValiderHome|chargerMissionsRestantes|chargerAlertesInventaireOuvertes|chargerAlertesInventaireCritiquesOuvertes/g) || []).length === 5 && /\.catch\(\(\) => null\)/.test(lect), 'cinq lectures ajoutées, chacune null en cas d\'échec');
ok(!/CAL_FOURNISSEURS/.test(APP), 'le calendrier codé en dur est retiré de la page (les dates sont dans `rappels`, PR distincte du badge)');
// Donnees
const D = lire('nexus-app-donnees.js');
ok(/from\('rappels'\)[\s\S]{0,120}\.eq\('fait', false\)/.test(D) && !/\.(insert|update|upsert|delete)\(/.test(D.slice(D.indexOf('chargerRappelsPulse'))), 'lecture de `rappels` : non faits seulement, aucune écriture');
// Script SQL
const SQL = lire('docs/deploiement/pulse-rappels-fournisseurs-futurs.sql');
ok(/not exists/.test(SQL) && /date_echeance\s*>\s*current_date/.test(SQL), 'script SQL : idempotent et dates futures seulement');
ok(!/\b\d+[.,]?\d*\s*(€|eur)/i.test(SQL) && !/cree_par\s*\)\s*values|cree_par,/.test(SQL), 'script SQL : aucun montant, aucun auteur désigné');
const dates = [...SQL.matchAll(/date '(\d{4}-\d{2}-\d{2})'/g)].map(m => m[1]);
ok(dates.length === 4 && new Set(dates).size === 4 && dates.every(d => d > '2026-12-13'), 'script SQL : quatre dates futures, chacune une seule fois : ' + dates.join(' '));
console.log(n + ' épreuves OK');
