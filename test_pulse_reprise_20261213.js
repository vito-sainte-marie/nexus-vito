'use strict';
// PULSE-05 : « Opérations en cours à la station ». Serveur seulement, fenêtres de dates, lecture seule, jamais un nom d'employé.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const lire = f => fs.readFileSync(f, 'utf8');
const g = {};
new Function('window', 'globalThis', lire('nexus-pulse-reprise.js')).call(g, g, g);
const R = g.NexusPulseReprise;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };

const J = '2026-12-13', FUSEAU = 'America/Martinique';
const NOW = '2026-12-13T18:00:00.000Z';       // 14:00 à Fort-de-France (UTC-4)
const base = { jourStation: J, fuseau: FUSEAU, maintenantIso: NOW, fdj: [], inventaire: [], tournees: [] };
const calc = o => R.construireReprise({ ...base, ...o });

ok(calc({}).vide && calc({}).lignes.length === 0 && calc({}).indisponibles.length === 0, 'rien d\'inachevé : le bloc est vide (la page le masque, aucun titre vide)');

// FDJ : brouillons des jours précédents, deux jours au plus.
const fdj = (date, statut, ouvert) => ({ id: date + statut, date, quart: 'quart1', statut: statut || 'brouillon', ouvert_le: ouvert || date + 'T10:00:00.000Z', created_at: date + 'T09:00:00.000Z' });
ok(calc({ fdj: [fdj(J)] }).lignes.length === 0, 'FDJ : le brouillon du jour est une saisie normale, jamais « à reprendre » (mutant « brouillon du jour compté » : voir plus bas)');
ok(calc({ fdj: [fdj('2026-12-12')] }).lignes[0].texte === '1 quart FDJ non transmis (12/12).', 'FDJ : le brouillon de la veille est cité avec sa date');
ok(calc({ fdj: [fdj('2026-12-11')] }).lignes.length === 1 && calc({ fdj: [fdj('2026-12-10')] }).lignes.length === 0, 'FDJ : deux jours en arrière au plus (au-delà : ni reprise ni alerte)');
ok(calc({ fdj: [fdj('2026-12-12', 'valide')] }).lignes.length === 0, 'FDJ : un quart validé n\'est pas à reprendre');
ok(calc({ fdj: [fdj('2026-12-12'), fdj('2026-12-11')] }).lignes[0].texte === '2 quarts FDJ non transmis.', 'FDJ : deux quarts, une seule ligne');

// Inventaire : aujourd'hui et hier seulement, états en cours, hors simulation.
const inv = (date, statut, sim) => ({ id: date + statut, date, quart: 'quart1', statut, is_simulation: !!sim, ouvert_le: date + '12:00:00.000Z'.replace(/^/, 'T'), created_at: null });
ok(calc({ inventaire: [inv(J, 'ouvert')] }).lignes[0].texte === '1 quart d\'inventaire en cours.', 'inventaire : un quart ouvert aujourd\'hui');
ok(calc({ inventaire: [inv('2026-12-12', 'ouverture_en_cours')] }).lignes.length === 1, 'inventaire : hier compte');
ok(calc({ inventaire: [inv('2026-12-11', 'ouvert')] }).lignes.length === 0, 'inventaire : avant-hier = anomalie, absente de Pulse (réponse de Guardian)');
ok(['cloture', 'a_controler', 'valide_manager', 'verrouille', 'brouillon'].every(st => calc({ inventaire: [inv(J, st)] }).lignes.length === 0), 'inventaire : un quart clôturé, à contrôler, validé ou verrouillé n\'est pas à reprendre');
ok(calc({ inventaire: [inv(J, 'ouvert', true)] }).lignes.length === 0, 'inventaire : les quarts de simulation sont exclus');
ok(calc({ inventaire: [inv(J, 'cloture_en_cours')] }).lignes.length === 1, 'inventaire : clôture en cours compte');

// Dates courtes : EN_COURS, moins de 24 h.
const t = (etat, saisi) => ({ id: etat + saisi, etat, saisi_le: saisi });
ok(calc({ tournees: [t('EN_COURS', '2026-12-13T12:00:00.000Z')] }).lignes[0].texte === '1 tournée de dates courtes en cours.', 'dates courtes : une tournée en cours depuis moins de 24 h');
ok(calc({ tournees: [t('EN_COURS', '2026-12-12T17:00:00.000Z')] }).lignes.length === 0, 'dates courtes : plus de 24 h : exclue');
ok(['TERMINEE_A_CERTIFIER', 'CERTIFIEE', 'CORRECTION_DEMANDEE', 'ANNULEE'].every(e => calc({ tournees: [t(e, '2026-12-13T12:00:00.000Z')] }).lignes.length === 0), 'dates courtes : terminée, certifiée, correction, annulée : exclues');
ok(calc({ tournees: [t('EN_COURS', '2026-12-13T12:00:00.000Z')], maintenantIso: null }).lignes.length === 0, 'dates courtes : sans heure de référence, aucune tournée affichée (jamais l\'heure de l\'appareil)');

// Heure de début : fuseau de la station.
const h1 = calc({ tournees: [t('EN_COURS', '2026-12-13T12:00:00.000Z')] }).lignes[0];
ok(h1.depuis === 'depuis 08:00', 'depuis : 12:00 UTC = 08:00 à la station (fuseau de la station, pas celui de l\'appareil) : ' + h1.depuis);
const h2 = calc({ inventaire: [{ ...inv('2026-12-12', 'ouvert'), ouvert_le: '2026-12-12T20:30:00.000Z' }] }).lignes[0];
ok(h2.depuis === 'depuis le 12/12 à 16:30', 'depuis : un autre jour est daté : ' + h2.depuis);
ok(calc({ fuseau: null, tournees: [t('EN_COURS', '2026-12-13T12:00:00.000Z')] }).lignes[0].depuis === null, 'sans fuseau : aucune heure inventée');

// Lecture en échec.
const ko = calc({ fdj: null, inventaire: undefined });
ok(!ko.vide && ko.indisponibles.join(',') === 'FDJ,Inventaire' && ko.lignes.length === 0, 'lecture en échec : « indisponible », jamais « rien en cours »');
ok(R.construireReprise({}).indisponibles.length === 1 && !R.construireReprise({}).vide, 'jour de la station inconnu : indisponible');

// Aucun nom d'employé ni identifiant : seules les colonnes de statut et de date entrent.
ok(!/employe|employee|saisi_par|nom/i.test(JSON.stringify(calc({ fdj: [fdj('2026-12-12')], inventaire: [inv(J, 'ouvert')], tournees: [t('EN_COURS', '2026-12-13T12:00:00.000Z')] }).lignes)), 'aucune ligne ne porte un nom ou un identifiant d\'employé');
ok(Object.values(R.LIENS).every(l => fs.existsSync(path.join(__dirname, l.href))), 'chaque ligne a un lien vers une page qui existe');

// MUTANTS
function mutantBrouillonDuJour(fdjs) { return fdjs.filter(s => s.statut === 'brouillon').length; }
ok(mutantBrouillonDuJour([fdj(J)]) === 1 && calc({ fdj: [fdj(J)] }).lignes.length === 0, 'mutant « brouillon du jour compté comme à reprendre » : détecté');
ok(R.construireReprise({ ...base, fdj: [] }).vide && !ko.vide, 'mutant « lecture en échec lue comme rien à reprendre » : détecté');
ok(calc({ inventaire: [inv('2026-12-01', 'ouvert')] }).lignes.length === 0, 'mutant « inventaire sans borne de date » : détecté (un quart de décembre ne s\'affiche pas)');

// Câblage de la page et des lectures.
const APP = lire('NEXUS-App-v1.html'), D = lire('nexus-app-donnees.js');
ok(/NexusPulseReprise\.construireReprise\(/.test(APP) && /function renderReprise/.test(APP) && /id="entrepriseReprise"[^>]* hidden>/.test(APP), 'le bloc est lu dans le module et masqué tant qu\'il est vide');
const rend = APP.slice(APP.indexOf('function renderReprise'), APP.indexOf('function renderEntrepriseAujourdhui'));
ok(!/localStorage|sessionStorage/.test(rend) && /echapTexte\(l\.texte\)/.test(rend) && /echapTexte\(l\.lien\)/.test(rend), 'aucun stockage d\'appareil ; texte et lien échappés');
const lect = D.slice(D.indexOf('async function chargerRepriseFdj'), D.indexOf('global.NexusAppDonnees = {'));
ok(!/\.(insert|update|upsert|delete|rpc)\(/.test(lect) && (lect.match(/\.from\('/g) || []).length === 3 && /from\('fdj_shifts'\)/.test(lect) && /from\('inventaire_quarts'\)/.test(lect) && /from\('dates_courtes_tournees'\)/.test(lect), 'trois lectures, trois tables, aucune écriture ni RPC');
ok((lect.match(/return null/g) || []).length >= 3 && /\.catch\(\(\) => null\)/.test(APP), 'chaque lecture vaut null en cas d\'échec');
ok(/\.eq\('statut', 'brouillon'\)\.lt\('date', jourStation\)/.test(lect) && /\.in\('statut', \['ouverture_en_cours', 'ouvert', 'cloture_en_cours'\]\)/.test(lect) && /\.eq\('etat', 'EN_COURS'\)/.test(lect), 'filtres serveur : brouillons passés, états en cours, tournées EN_COURS');
console.log(n + ' épreuves OK');
