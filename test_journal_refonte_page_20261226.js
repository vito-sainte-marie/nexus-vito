// JOURNAL-REFONTE (26/12/2026) : épreuves de la page NEXUS-Journal-v1.html et du module nexus-journal-jour.js.
// Fiche : docs/conception/journal-refonte-fiche.md (PR 725). Maquette : docs/conception/maquettes/journal-refonte-2026-12-26.html (PR 727).
// Deux niveaux, un mutant au moins par garde (référentiel 12.10) :
//   1. le module pur, chargé dans un contexte vm, sur le code réel ;
//   2. la page entière, son script inline exécuté dans un contexte vm avec un faux DOM, un faux client Supabase qui NOTE chaque requête,
//      les fonctions de jour de la station de nexus-auth.js (le bloc réel, extrait) et une horloge figée.
// Rien ne touche une base : le client est un enregistreur.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const PAGE = lire('NEXUS-Journal-v1.html'), MOD = lire('nexus-journal-jour.js'), AUTH = lire('nexus-auth.js');
const P = x => JSON.parse(JSON.stringify(x));
let n = 0;
const ok = m => { n++; console.log('OK ' + m); };

// ---- jour de la station : le bloc RÉEL de nexus-auth.js ----
const DF = AUTH.indexOf('/* NEXUS-FUSEAU-METIER:DEBUT */'), FF = AUTH.indexOf('/* NEXUS-FUSEAU-METIER:FIN */');
assert.ok(DF !== -1 && FF > DF, 'le bloc du jour métier a disparu de nexus-auth.js');
const BLOC_FUSEAU = AUTH.slice(DF, FF);
const ctxFuseau = { console, nexusClient: { from() { throw new Error('aucune lecture ici'); } } };
vm.createContext(ctxFuseau);
vm.runInContext(BLOC_FUSEAU + '\nthis.nexusJourDansFuseau = nexusJourDansFuseau; this.nexusDecalerJour = nexusDecalerJour; this.nexusFuseauSite = nexusFuseauSite;', ctxFuseau);
const OUTILS = { jourDansFuseau: ctxFuseau.nexusJourDansFuseau, decalerJour: ctxFuseau.nexusDecalerJour };

function chargerModule(src) {
  const c = { module: { exports: {} }, console }; c.globalThis = c; vm.createContext(c);
  vm.runInContext(src, c); return c.module.exports;
}
const J = chargerModule(MOD);
function muter(src, ancre, remplacement, nom) {
  const k = src.split(ancre).length - 1; assert.ok(k >= 1, 'ancre absente (' + nom + ') : ' + ancre);
  return src.split(ancre).join(remplacement);
}
function tue(nom, fn) { let rouge = false; try { fn(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); ok('mutant tué : ' + nom); }
async function tueA(nom, fn) { let rouge = false; try { await fn(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); ok('mutant tué : ' + nom); }

// ============================================================ 1. bornes du jour de la station
function epreuveBornes(M) {
  // Martinique (UTC-4) : le jour 26/12 va de 04:00 UTC à 04:00 UTC le lendemain. 23:30 locale le 26/12 = 03:30 UTC le 27/12 : DANS le jour 26.
  const b = M.bornesJourStation('2026-12-26', 'America/Martinique', OUTILS);
  assert.deepStrictEqual(P(b), { debut: '2026-12-26T04:00:00.000Z', fin: '2026-12-27T04:00:00.000Z' });
  const dans = (i, x) => i >= x.debut && i < x.fin;
  assert.ok(dans('2026-12-27T03:30:00.000Z', b), '23 h 30 à Martinique, déjà le 27 en UTC, appartient au 26');
  assert.ok(!dans('2026-12-27T04:00:00.000Z', b), 'la borne de fin est exclue');
  assert.ok(dans('2026-12-26T04:00:00.000Z', b) && !dans('2026-12-26T03:59:59.999Z', b), 'la borne de début est incluse');
  // Fuseau opposé UTC+12 : le jour 26/12 va du 25/12 12:00 UTC au 26/12 12:00 UTC. 12:30 UTC le 26 = 00:30 locale le 27 : HORS du jour 26.
  const o = M.bornesJourStation('2026-12-26', 'Etc/GMT-12', OUTILS);
  assert.deepStrictEqual(P(o), { debut: '2026-12-25T12:00:00.000Z', fin: '2026-12-26T12:00:00.000Z' });
  assert.ok(!dans('2026-12-26T12:30:00.000Z', o) && dans('2026-12-25T12:30:00.000Z', o));
  // Heure d'été : le 29/03/2026 à Paris dure 23 heures, portées par l'API de fuseaux, jamais par un décalage écrit.
  const p = M.bornesJourStation('2026-03-29', 'Europe/Paris', OUTILS);
  assert.deepStrictEqual(P(p), { debut: '2026-03-28T23:00:00.000Z', fin: '2026-03-29T22:00:00.000Z' });
  assert.strictEqual(M.bornesJourStation('2026-12-26', null, OUTILS), null, 'sans fuseau : aucune borne devinée');
  assert.strictEqual(M.bornesJourStation('2026-12-26', 'Pas/UnFuseau', OUTILS), null, 'fuseau inconnu : aucune borne devinée');
  assert.strictEqual(M.bornesJourStation('26/12/2026', 'America/Martinique', OUTILS), null);
  // L'heure affichée d'un fait horodaté est celle de la station.
  assert.strictEqual(M.heureStation('2026-12-27T03:30:00.000Z', 'America/Martinique'), '23:30');
  assert.strictEqual(M.heureStation('2026-12-26T12:30:00.000Z', 'Etc/GMT-12'), '00:30');
  assert.strictEqual(M.heureStation('2026-12-27T03:30:00.000Z', null), '');
}
epreuveBornes(J); ok('bornes du jour de la station : Martinique et UTC+12 à 23 h 30 locale, heure d\'été, fuseau absent ou inconnu');
tue('les bornes ignorent le fuseau (UTC)', () => epreuveBornes(chargerModule(muter(MOD, 'outils.jourDansFuseau(instant, fuseau)', "outils.jourDansFuseau(instant, 'UTC')", 'f'))));
tue('un décalage fixe de 4 h remplace la recherche', () => epreuveBornes(chargerModule(muter(MOD, 'return { debut: new Date(a).toISOString(), fin: new Date(b).toISOString() };', "return { debut: jourISO + 'T04:00:00.000Z', fin: outils.decalerJour(jourISO, 1) + 'T04:00:00.000Z' };", 'f'))));
tue('la borne de fin devient le jour même', () => epreuveBornes(chargerModule(muter(MOD, "var b = premierInstant(outils.decalerJour(jourISO, 1), f);", 'var b = premierInstant(jourISO, f);', 'f'))));
tue('l\'heure affichée est celle de l\'appareil (UTC)', () => epreuveBornes(chargerModule(muter(MOD, "timeZone: fuseau, hour: '2-digit'", "timeZone: 'UTC', hour: '2-digit'", 'f'))));

// ============================================================ 2. échappement de tous les champs venus de la base
const XSS = '<img src=x onerror=alert(1)>';
const EQ_XSS = { ok: true, parId: { e1: { nom: XSS, actif: true }, e2: { nom: 'Employé B', actif: false } } };
function donneesXss() {
  return {
    decisions: { ok: true, rows: [
      { rule_id: 'R1', article: XSS, recommandation: 'x', impact_eur: 10, created_at: '2026-12-26T15:00:00.000Z' },
      { rule_id: 'EXCLUSION-MANUELLE', article: XSS, recommandation: 'a — ' + XSS, impact_eur: 0, created_at: '2026-12-26T14:00:00.000Z' },
      { rule_id: XSS, article: 'A', recommandation: 'x', impact_eur: 5, created_at: '2026-12-26T13:00:00.000Z' } ] },
    missions: { ok: true, rows: [ { employee_id: 'e1', titre: XSS, points: 3, heure: '09:00', photo_fournie: true, photo_url: 'https://exemple.test/p?a=1&b=2' } ] },
    pointages: { ok: true, rows: [ { employee_id: 'e1', type: XSS, heure: '06:00', retard_min: 0 }, { employee_id: 'e2', type: 'arrivee', heure: '06:10', retard_min: 5, anomalie_signalee: XSS } ] },
    caisse: { ok: true, rows: [ { date: XSS, quart: XSS, ecart_total: 1, commentaire: XSS, commentaire_le: '2026-12-26T16:00:00.000Z' } ] },
    rappels: { ok: true, rows: [ { texte: XSS, fait_le: '2026-12-26T17:00:00.000Z' } ] },
  };
}
function epreuveEchappement(M) {
  const res = M.construireEvenements(donneesXss(), EQ_XSS, 'America/Martinique');
  const html = res.evenements.map(M.htmlEvenement).join('');
  assert.ok(res.evenements.length === 8, 'les huit faits sont construits');
  assert.ok(!/<img|onerror=alert\(1\)>/.test(html), 'aucun champ de base ne passe en HTML brut : ' + (html.match(/.{40}<img.{40}/) || [''])[0]);
  assert.ok(html.includes('&lt;img'), 'le texte est présent, échappé');
  assert.ok(/href="https:\/\/exemple\.test\/p\?a=1&amp;b=2"/.test(html), 'une adresse https est posée, échappée');
}
epreuveEchappement(J); ok('échappement : article, recommandation, titre, nom, type, date, quart, commentaire, texte, règle, note d\'anomalie');
[['r.article', 'article (décision et exclusion)'], ['r.titre', 'titre de mission'], ['r.anomalie_signalee', 'note d\'anomalie'], ["r.commentaire || ''", 'commentaire de caisse'],
  ["r.texte || ''", 'texte du rappel'], ['cible', 'date et quart de caisse'], ['LIBELLE_POINTAGE[r.type] || r.type', 'type de pointage'], ['nom', 'nom de compte'],
  ["reco.indexOf('—') !== -1 ? reco.split('—')[1].trim() : 'Sans commentaire'", 'recommandation d\'exclusion'], ["'Règle ' + (r.rule_id == null ? '' : r.rule_id)", 'identifiant de règle']
].forEach(([x, nom]) => tue('l\'échappement de « ' + nom + ' » est retiré', () => epreuveEchappement(chargerModule(muter(MOD, 'esc(' + x + ')', '(' + x + ')', nom)))));
tue('esc() ne protège plus que le « & »', () => epreuveEchappement(chargerModule(muter(MOD, ".replace(/[&<>\"']/g,", ".replace(/[&]/g,", 'esc'))));
function epreuveUrl(M) {
  ['javascript:alert(1)', 'http://exemple.test/p', 'data:text/html,x', '//exemple.test/p', 'https://a"onmouseover="x', ''].forEach(u => {
    assert.strictEqual(M.urlSure(u), '', 'adresse refusée : ' + u);
    const r = M.construireEvenements({ missions: { ok: true, rows: [{ employee_id: 'e1', titre: 'T', points: 1, heure: '09:00', photo_fournie: true, photo_url: u }] } }, EQ_XSS, 'UTC');
    assert.ok(!/href=/.test(r.evenements.map(M.htmlEvenement).join('')), 'aucun lien pour : ' + u);
  });
  assert.strictEqual(M.urlSure('https://exemple.test/p'), 'https://exemple.test/p');
}
epreuveUrl(J); ok('photo : seule une adresse https devient un lien');
tue('une adresse javascript: devient un lien', () => epreuveUrl(chargerModule(muter(MOD, 'return /^https:\\/\\/[^\\s"\'<>]+$/i.test(s) ? s : \'\';', "return s;", 'u'))));

// ============================================================ 3. noms, sources indisponibles, compteurs, ordre, valeurs
function epreuveNoms(M) {
  const eq = { ok: true, parId: { a: { nom: 'Employé A', actif: true }, d: { nom: 'Employé D', actif: false } } };
  const html = M.construireEvenements({ pointages: { ok: true, rows: [
    { employee_id: 'd', type: 'arrivee', heure: '06:20', retard_min: 0 }, { employee_id: 'zzz', type: 'depart', heure: '06:05', retard_min: 0 }, { employee_id: 'a', type: 'pause_fin', heure: '06:01', retard_min: 0 } ] } }, eq, 'UTC')
    .evenements.map(M.htmlEvenement).join('');
  assert.ok(/<b>Employé D<\/b> <span class="desact">\(compte désactivé\)<\/span> : arrivée/.test(html), 'le nom d\'un compte désactivé reste lu, discrètement marqué');
  assert.ok(/<b>Compte inconnu<\/b> : départ/.test(html), 'aucune ligne employees : « Compte inconnu »');
  assert.ok(/<b>Employé A<\/b> : reprise/.test(html) && !/Employé A<\/b> <span class="desact"/.test(html), 'un compte actif n\'est pas marqué');
  assert.ok(!/Employé supprimé/.test(html) && !/>Employé</.test(html), 'aucun libellé inventé');
  const sans = M.construireEvenements({ pointages: { ok: true, rows: [{ employee_id: 'a', type: 'arrivee', heure: '06:00', retard_min: 0 }] } }, { ok: false, parId: {} }, 'UTC');
  assert.ok(/Nom indisponible/.test(sans.evenements.map(M.htmlEvenement).join('')) && M.nomsIndisponibles(sans, { ok: false, parId: {} }).includes('noms de l\'équipe'), 'la lecture des noms échoue : dit, jamais « Compte inconnu »');
}
epreuveNoms(J); ok('noms : compte désactivé marqué, « Compte inconnu » sans ligne, jamais « Employé supprimé », lecture en échec dite');
tue('un compte désactivé n\'est plus marqué', () => epreuveNoms(chargerModule(muter(MOD, "(e.actif === false ? ' <span class=\"desact\">(compte désactivé)</span>' : '')", "''", 'n'))));
tue('une lecture de noms en échec devient « Compte inconnu »', () => epreuveNoms(chargerModule(muter(MOD, "if (!equipe || equipe.ok === false) return '<b>Nom indisponible</b>';", '', 'n'))));

function epreuveSources(M) {
  const base = () => ({ decisions: { ok: true, rows: [{ rule_id: 'R1', article: 'A', impact_eur: 120, created_at: '2026-12-26T12:00:00.000Z' }] }, missions: { ok: true, rows: [] }, pointages: { ok: false, rows: [] }, caisse: { ok: true, rows: [{ date: '2026-12-25', quart: 'Q2', ecart_total: 4, commentaire_le: '2026-12-26T15:45:00.000Z' }] }, rappels: { ok: true, rows: [] } });
  const eq = { ok: true, parId: {} };
  const res = M.construireEvenements(base(), eq, 'America/Martinique');
  const cpt = M.compteurs(res);
  assert.deepStrictEqual(P(res.indisponibles), ['pointages']);
  assert.strictEqual(cpt.indisponible.pointage, true);
  const puces = M.htmlPuces(cpt, 'tout');
  assert.ok(/<span class="lb">Pointages<\/span><span class="n nd">Indisponible<\/span>/.test(puces), 'la catégorie en erreur dit « Indisponible », jamais 0');
  assert.ok(/<span class="lb">Missions<\/span><span class="n">0<\/span>/.test(puces), 'une catégorie lue et vide dit 0');
  assert.ok(/Source indisponible :<\/b> pointages\. Rechargez la page\. Les autres catégories sont affichées\./.test(M.htmlBandeauSources(res, eq)));
  assert.ok(/Source indisponible : pointages\. Rechargez la page\./.test(M.htmlChrono(res, cpt, 'pointage', eq)) && !/Aucun pointage/.test(M.htmlChrono(res, cpt, 'pointage', eq)), 'le filtre d\'une source en erreur ne dit jamais « aucun »');
  // Une catégorie dont UNE des deux sources manque (signaux = caisse + rappels) est indisponible : jamais un nombre partiel.
  const r2 = M.construireEvenements(Object.assign(base(), { pointages: { ok: true, rows: [] }, rappels: { ok: false, rows: [] } }), eq, 'UTC');
  assert.strictEqual(M.compteurs(r2).indisponible.signal, true);
  assert.strictEqual(M.compteurs(r2).n.signal, null);
}
epreuveSources(J); ok('sources : une lecture en échec rend « Indisponible » (puce, bandeau, filtre), jamais « aucun » ni 0');
tue('une source en erreur compte comme vide', () => epreuveSources(chargerModule(muter(MOD, 'if (!s || s.ok !== true) { indispo.push(nom); return; }', 'if (!s) { indispo.push(nom); return; }', 's'))));
tue('un signal à moitié lu est compté', () => epreuveSources(chargerModule(muter(MOD, "signal: ['caisse', 'rappels']", "signal: ['caisse']", 's'))));
tue('le filtre d\'une source en erreur dit « aucun »', () => epreuveSources(chargerModule(muter(MOD, "if (filtre !== 'tout' && cpt.indisponible[filtre]) {", 'if (false) {', 's'))));

function epreuveCompteurs(M) {
  const d = { decisions: { ok: true, rows: [{ rule_id: 'R1', article: 'A', impact_eur: 120, created_at: '2026-12-26T12:05:00.000Z' }, { rule_id: 'EXCLUSION-MANUELLE', article: 'B', recommandation: 'x', created_at: '2026-12-26T14:20:00.000Z' }] },
    missions: { ok: true, rows: [{ employee_id: 'a', titre: 'M', points: 15, heure: '09:15' }, { employee_id: 'a', titre: 'N', points: 10, heure: '07:40' }, { employee_id: 'a', titre: 'O', points: 1, heure: '11:00' }] },
    pointages: { ok: true, rows: [{ employee_id: 'a', type: 'arrivee', heure: '06:02', retard_min: 11 }] },
    caisse: { ok: true, rows: [{ date: '2026-12-25', quart: 'Q2', ecart_total: 4, commentaire_le: '2026-12-26T15:45:00.000Z' }] }, rappels: { ok: true, rows: [{ texte: 'R', fait_le: '2026-12-26T18:10:00.000Z' }] } };
  const eq = { ok: true, parId: { a: { nom: 'Employé A', actif: true } } };
  const res = M.construireEvenements(d, eq, 'America/Martinique'), cpt = M.compteurs(res);
  assert.deepStrictEqual(P(cpt.n), { tout: 8, decision: 2, mission: 3, pointage: 1, signal: 2 }, 'chaque rectangle = le nombre de faits listés ; « Tout » = tous les faits listés');
  const puces = M.htmlPuces(cpt, 'mission');
  assert.strictEqual((puces.match(/<button /g) || []).length, 5, 'cinq rectangles, pas un de plus');
  assert.ok(!/Total|total/.test(puces), 'aucun total à part');
  assert.strictEqual((puces.match(/aria-pressed="true"/g) || []).length, 1);
  assert.ok(/data-filtre="mission" aria-pressed="true"/.test(puces) && /data-filtre="tout" aria-pressed="false"/.test(puces));
  // Un seul ordre : du plus récent au plus ancien.
  const heures = res.evenements.map(e => e.heure);
  assert.deepStrictEqual(P(heures), P(heures.slice().sort().reverse()), 'ordre décroissant : ' + heures.join(' '));
  assert.deepStrictEqual(P(heures.slice(0, 3)), ['14:10', '11:45', '11:00'], 'les faits horodatés se lisent à l\'heure de la station');
  assert.ok(/Du plus récent au plus ancien/.test(M.htmlChrono(res, cpt, 'tout', eq)));
  // Filtre : la liste ne montre que la catégorie.
  assert.strictEqual((M.htmlChrono(res, cpt, 'mission', eq).match(/class="ev"/g) || []).length, 3);
  assert.ok(/Aucune mission terminée ce jour/.test(M.htmlChrono(M.construireEvenements({ missions: { ok: true, rows: [] } }, eq, 'UTC'), M.compteurs(M.construireEvenements({ missions: { ok: true, rows: [] } }, eq, 'UTC')), 'mission', eq)));
  assert.ok(/Aucun fait enregistré ce jour/.test(M.htmlChrono({ evenements: [], indisponibles: [] }, M.compteurs({ evenements: [], indisponibles: [] }), 'tout', eq)));
}
epreuveCompteurs(J); ok('compteurs : un rectangle = un nombre de faits listés, pas de total, un seul ordre (récent d\'abord), états vides');
tue('l\'ordre est inversé (ancien d\'abord)', () => epreuveCompteurs(chargerModule(muter(MOD, "(b.e.heure || '').localeCompare(a.e.heure || '')", "(a.e.heure || '').localeCompare(b.e.heure || '')", 'o'))));
tue('« Tout » compte autre chose que les faits listés', () => epreuveCompteurs(chargerModule(muter(MOD, 'var c = { tout: res.evenements.length }', 'var c = { tout: res.evenements.length + 1 }', 'c'))));
tue('un rectangle de plus (un total)', () => epreuveCompteurs(chargerModule(muter(MOD, "{ id: 'signal', libelle: 'Signaux traités' }", "{ id: 'signal', libelle: 'Signaux traités' }, { id: 'total', libelle: 'Total' }", 'c'))));
tue('le filtre actif n\'est plus annoncé (aria-pressed)', () => epreuveCompteurs(chargerModule(muter(MOD, "aria-pressed=\"' + (filtre === c.id ? 'true' : 'false') + '\"", 'aria-pressed="false"', 'c'))));

function epreuveValeurs(M) {
  const v = (r) => M.construireEvenements({ decisions: { ok: true, rows: [Object.assign({ article: 'A', created_at: '2026-12-26T12:00:00.000Z' }, r)] } }, { ok: true, parId: {} }, 'UTC').evenements[0];
  assert.strictEqual(v({ rule_id: 'R1', impact_eur: 120 }).valeur, '+120 € estimés', 'une décision porte une valeur ESTIMÉE');
  assert.strictEqual(v({ rule_id: 'R2-BAISSE', impact_eur: -80 }).valeur, '-80 € estimés', 'une baisse de chiffre d\'affaires ne porte pas de « + »');
  assert.strictEqual(v({ rule_id: 'R1', impact_eur: 12345 }).valeur, '+12 345 € estimés');
  assert.strictEqual(v({ rule_id: 'EXCLUSION-MANUELLE', recommandation: 'Exclure — erreur de saisie' }).valeur, '', 'une exclusion ne porte aucune valeur');
  assert.strictEqual(v({ rule_id: 'EXCLUSION-MANUELLE', recommandation: 'Exclure' }).meta, 'Sans commentaire');
  assert.ok(!/[\u00a0\u202f]/.test(v({ rule_id: 'R1', impact_eur: 12345 }).valeur), 'aucune espace insécable');
}
epreuveValeurs(J); ok('valeurs : « estimés », pas de « + » sur une baisse, exclusion sans valeur');
tue('la valeur n\'est plus « estimée »', () => epreuveValeurs(chargerModule(muter(MOD, " + ' € estimés'", " + ' €'", 'v'))));
tue('une baisse porte un « + »', () => epreuveValeurs(chargerModule(muter(MOD, "(r.rule_id === 'R2-BAISSE' ? '' : '+')", "'+'", 'v'))));

function epreuveNavigation(M) {
  assert.strictEqual(M.JOURS_MAX, 90);
  const aujourdhui = '2026-12-26', limite = OUTILS.decalerJour(aujourdhui, -M.JOURS_MAX);
  assert.strictEqual(limite, '2026-09-27');
  const auj = M.htmlNavigation(aujourdhui, aujourdhui, limite);
  assert.ok(/data-nav="1"[^>]*disabled/.test(auj) && !/data-nav="-1"[^>]*disabled/.test(auj), 'aujourd\'hui : « jour suivant » inactif, « précédent » actif');
  assert.ok(/Samedi 26 décembre/.test(auj) && /Sam\. 26 déc\./.test(auj) && /Aujourd&#39;hui/.test(auj));
  const bas = M.htmlNavigation(limite, aujourdhui, limite);
  assert.ok(/data-nav="-1"[^>]*disabled/.test(bas), 'le jour limite : « précédent » inactif');
  assert.strictEqual(M.htmlLimite(limite, limite), '<div class="nd-b">Le Journal remonte jusqu\'au 27/09.</div>');
  assert.strictEqual(M.htmlLimite(aujourdhui, limite), '');
  assert.ok(/Il y a 2 jours/.test(M.htmlNavigation('2026-12-24', aujourdhui, limite)) && /Hier/.test(M.htmlNavigation('2026-12-25', aujourdhui, limite)));
}
epreuveNavigation(J); ok('navigation : 90 jours, limite dite, « suivant » inactif aujourd\'hui, libellés relatifs');
tue('la limite passe à 365 jours', () => epreuveNavigation(chargerModule(muter(MOD, 'var JOURS_MAX = 90;', 'var JOURS_MAX = 365;', 'j'))));
tue('la limite n\'est plus dite', () => epreuveNavigation(chargerModule(muter(MOD, "return jour <= limite ? '<div class=\"nd-b\">", "return false ? '<div class=\"nd-b\">", 'j'))));
tue('« jour précédent » reste actif à la limite', () => epreuveNavigation(chargerModule(muter(MOD, 'var prec = jour <= limite,', 'var prec = false,', 'j'))));

// ============================================================ 4. la page entière, script inline exécuté
const SCRIPT = (src) => { const m = /<script>\n([\s\S]*?)<\/script>\s*<\/body>/.exec(src); assert.ok(m, 'script inline de la page introuvable'); return m[1]; };
function constructeur(reponses, journal) {
  return function from(table) {
    const q = { table, filtres: [], colonnes: null };
    journal.push(q);
    const b = {
      select(c) { q.colonnes = c; return b; },
      eq(c, v) { q.filtres.push(['eq', c, v]); return b; },
      gte(c, v) { q.filtres.push(['gte', c, v]); return b; },
      lt(c, v) { q.filtres.push(['lt', c, v]); return b; },
      then(res, rej) { const r = reponses[table]; return Promise.resolve(typeof r === 'function' ? r(q) : (r || { data: [], error: null })).then(res, rej); },
    };
    return b;
  };
}
async function scenario(o) {
  o = Object.assign({ page: PAGE, mod: MOD, fuseau: 'America/Martinique', now: '2026-12-27T03:30:00.000Z', site: 'site-fictif', gestion: true, reponses: {}, employe: {} }, o);
  const journal = [], appels = { gestion: [] }, racine = { innerHTML: '', ecouteurs: {}, addEventListener(t, f) { this.ecouteurs[t] = f; } };
  const bandeau = { innerHTML: '' };
  const fixe = new Date(o.now).getTime();
  class DateFixe extends Date { constructor(...a) { super(...(a.length ? a : [fixe])); } static now() { return fixe; } }
  const employee = Object.assign({ id: 'u1', site_id: o.site, role: 'gerant' }, o.employe);
  const ctx = {
    console: { log() {}, error() {}, warn() {} }, Intl, Date: DateFixe, Promise, Math, JSON, String, Number, Object, Array, setTimeout, setImmediate,
    document: { getElementById: id => id === 'racine' ? racine : id === 'bandeau' ? bandeau : { innerHTML: '' } },
    nexusClient: { from: constructeur(o.reponses, journal) },
    nexusRequireAuth: () => Promise.resolve(employee),
    nexusRequireGestion: (e, opts) => { appels.gestion.push(opts); return o.gestion; },
    NexusForfait: { nexusRequireProfessional: () => Promise.resolve(true) },
    NexusBanniereStation: { html: (s, opt) => { appels.banniere = opt; return '<div class="am-banniere"></div>'; }, apercuDemande: () => false, suivreTheme() {} },
    NexusSiteRequis: require('./nexus-site-requis.js'),
    nexusFuseauSite: () => Promise.resolve(o.fuseau),
    NexusJournalJour: chargerModule(o.mod),
  };
  vm.createContext(ctx);
  vm.runInContext(BLOC_FUSEAU.replace(/async function nexusFuseauSite[\s\S]*?\n}\n(?=async function nexusLireFuseauSite)/, '').replace(/async function nexusLireFuseauSite[\s\S]*?\n}\n(?=\n?\/\*\*\n \* « Aujourd)/, ''), ctx);
  ctx.nexusFuseauSite = () => Promise.resolve(o.fuseau);
  vm.runInContext(SCRIPT(o.page), ctx);
  for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r));
  return { journal, appels, racine, bandeau, ctx, clic: (sel, attrs, disabled) => racine.ecouteurs.click({ target: { closest: s => s === sel ? { getAttribute: k => attrs[k], disabled: !!disabled } : null } }) };
}
const tables = j => j.map(q => q.table).sort();
const filtre = (q, op, c) => (q.filtres.find(f => f[0] === op && f[1] === c) || [])[2];

(async () => {
  // ---- 4a. non-régression des six sources et jour de la station à 23 h 30 locale, après minuit UTC (Martinique)
  async function epreuveSix(o) {
    const s = await scenario(o);
    assert.deepStrictEqual(P(tables(s.journal)), ['audits_caisse', 'employees', 'journal_decisions', 'mission_completions', 'pointages', 'rappels'], 'les six tables, ni plus ni moins');
    const par = t => s.journal.find(q => q.table === t);
    const jour = o.jourAttendu;
    assert.strictEqual(filtre(par('mission_completions'), 'eq', 'site_id'), 'site-fictif'); assert.strictEqual(filtre(par('mission_completions'), 'eq', 'date'), jour, 'missions : le jour de la station, pas la date UTC');
    assert.strictEqual(filtre(par('pointages'), 'eq', 'site'), 'site-fictif'); assert.strictEqual(filtre(par('pointages'), 'eq', 'date'), jour, 'pointages : le jour de la station');
    assert.strictEqual(filtre(par('employees'), 'eq', 'site_id'), 'site-fictif'); assert.ok(!par('employees').filtres.some(f => f[1] === 'actif'), 'les comptes désactivés sont lus aussi');
    for (const t of ['journal_decisions', 'audits_caisse', 'rappels']) assert.strictEqual(filtre(par(t), 'eq', 'site'), 'site-fictif', t + ' : filtre de station');
    assert.strictEqual(filtre(par('rappels'), 'eq', 'fait'), true);
    const col = { journal_decisions: 'created_at', audits_caisse: 'commentaire_le', rappels: 'fait_le' };
    for (const t of Object.keys(col)) { assert.strictEqual(filtre(par(t), 'gte', col[t]), o.bornes.debut, t + ' : début'); assert.strictEqual(filtre(par(t), 'lt', col[t]), o.bornes.fin, t + ' : fin'); }
    assert.ok(!par('journal_decisions').filtres.some(f => f[1] === 'date'), 'journal_decisions.date (TEXTE, jour UTC de l\'appareil) n\'est pas comparée');
    return s;
  }
  const MQ = { now: '2026-12-27T03:30:00.000Z', fuseau: 'America/Martinique', jourAttendu: '2026-12-26', bornes: { debut: '2026-12-26T04:00:00.000Z', fin: '2026-12-27T04:00:00.000Z' } };
  const UTC12 = { now: '2026-12-26T12:30:00.000Z', fuseau: 'Etc/GMT-12', jourAttendu: '2026-12-27', bornes: { debut: '2026-12-26T12:00:00.000Z', fin: '2026-12-27T12:00:00.000Z' } };
  const s0 = await epreuveSix(MQ); await epreuveSix(UTC12);
  ok('page : six tables, mêmes filtres de station, jour de la station à 23 h 30 locale après minuit UTC (Martinique) et dans le fuseau opposé (UTC+12)');
  assert.ok(/Samedi 26 décembre/.test(s0.racine.innerHTML) && /Aujourd&#39;hui/.test(s0.racine.innerHTML), 'la date affichée est celle de la station');
  await tueA('le jour est la date UTC de l\'appareil', () => epreuveSix(Object.assign({}, MQ, { page: muter(PAGE, 'nexusJourDansFuseau(new Date(), ETAT.fuseau)', 'new Date().toISOString().slice(0, 10)', 'p') })));
  await tueA('une source change de filtre de station', () => epreuveSix(Object.assign({}, MQ, { page: muter(PAGE, ".eq('site', SITE_ACTUEL).eq('date', jour)", ".eq('site_id', SITE_ACTUEL).eq('date', jour)", 'p') })));
  await tueA('les comptes désactivés ne sont plus lus', () => epreuveSix(Object.assign({}, MQ, { page: muter(PAGE, ".from('employees').select('id, nom, actif').eq('site_id', SITE_ACTUEL)", ".from('employees').select('id, nom, actif').eq('site_id', SITE_ACTUEL).eq('actif', true)", 'p') })));
  await tueA('les décisions sont lues par la date TEXTE', () => epreuveSix(Object.assign({}, MQ, { page: muter(PAGE, ".gte('created_at', b.debut).lt('created_at', b.fin)", ".eq('date', jour)", 'p') })));
  await tueA('les rappels ne sont plus bornés au jour', () => epreuveSix(Object.assign({}, MQ, { page: muter(PAGE, ".gte('fait_le', b.debut).lt('fait_le', b.fin)", ".gte('fait_le', b.debut)", 'p') })));

  // ---- 4b. garde : créateur admis, employé simple renvoyé avant toute lecture
  const g = await scenario({});
  assert.deepStrictEqual(P(g.appels.gestion), [{ createur: true }], 'garde partagée avec l\'option créateur (comme Cockpit, Achats, Boîte de réception, Comptes clients)');
  const refus = await scenario({ gestion: false, employe: { role: 'employee' } });
  assert.strictEqual(refus.journal.length, 0, 'un employé simple est renvoyé : aucune lecture');
  ok('garde : nexusRequireGestion(employee, { createur: true }) ; refus avant toute lecture');
  async function epreuveGarde(page) {
    const a = await scenario({ page }), r = await scenario({ page, gestion: false });
    assert.deepStrictEqual(P(a.appels.gestion), [{ createur: true }]); assert.strictEqual(r.journal.length, 0);
  }
  await tueA('l\'option créateur est retirée', () => epreuveGarde(muter(PAGE, 'nexusRequireGestion(employee, { createur: true })', 'nexusRequireGestion(employee)', 'p')));
  await tueA('le refus ne bloque plus les lectures', () => epreuveGarde(muter(PAGE, 'if (!nexusRequireGestion(employee, { createur: true })) return;', 'nexusRequireGestion(employee, { createur: true });', 'p')));

  // ---- 4c. site obligatoire : sans site, aucune lecture
  async function epreuveSite(page) {
    const s = await scenario({ page, site: '' });
    assert.strictEqual(s.journal.length, 0, 'sans station : aucune lecture');
    assert.ok(/Non disponible :<\/b> aucune station n(?:'|&#39;)est sélectionnée\./.test(s.racine.innerHTML), 'dit, jamais un Journal vide : ' + s.racine.innerHTML.slice(0, 160));
  }
  await epreuveSite(PAGE); ok('site obligatoire : sans station, aucune lecture, message dit');
  await tueA('la garde de site de la page est retirée', () => epreuveSite(muter(PAGE, "try { NexusSiteRequis.exiger(SITE_ACTUEL, 'Journal'); } catch (e) { montrerIndisponible('aucune station n\\'est sélectionnée.'); return; }", '', 'p')));
  async function epreuveExiger(page) {
    const s = await scenario({ page: page, site: 'x' }); const ex = require('./nexus-site-requis.js');
    const o = ex.exiger; let appelsExiger = 0; ex.exiger = (...a) => { appelsExiger++; return o(...a); };
    try { await scenario({ page }); } finally { ex.exiger = o; }
    assert.ok(appelsExiger >= 7, 'NexusSiteRequis.exiger sur la page et sur chacune des six lectures : ' + appelsExiger);
  }
  await epreuveExiger(PAGE); ok('NexusSiteRequis.exiger appelé avant la page et avant chacune des six lectures');
  await tueA('les six lectures n\'appellent plus exiger', () => epreuveExiger(muter(PAGE, "NexusSiteRequis.exiger(SITE_ACTUEL, 'Journal : ' + nom);", '', 'p')));

  // ---- 4d. une erreur de lecture n'est jamais « aucun fait »
  async function epreuveErreur(page) {
    const s = await scenario({ page, reponses: { pointages: { data: null, error: { message: 'panne' } },
      mission_completions: { data: [{ employee_id: 'a', titre: 'M', points: 1, heure: '09:00' }], error: null } } });
    assert.ok(/<span class="lb">Pointages<\/span><span class="n nd">Indisponible<\/span>/.test(s.racine.innerHTML), 'pointages en erreur : « Indisponible »');
    assert.ok(/<span class="lb">Missions<\/span><span class="n">1<\/span>/.test(s.racine.innerHTML), 'les autres catégories restent lues');
    assert.ok(/Source indisponible :<\/b> pointages\./.test(s.racine.innerHTML));
  }
  await epreuveErreur(PAGE); ok('page : une erreur de lecture dit « Source indisponible », les autres catégories restent affichées');
  await tueA('une erreur de lecture est avalée en liste vide', () => epreuveErreur(muter(PAGE, "if (error) { console.error('Journal, lecture ' + nom + ' :', error); return { ok: false, rows: [] }; }", "if (error) { return { ok: true, rows: [] }; }", 'p')));

  // ---- 4e. fuseau introuvable : aucun jour deviné
  async function epreuveFuseau(page) {
    const s = await scenario({ page, fuseau: null });
    assert.strictEqual(s.journal.length, 0, 'sans fuseau : aucune lecture, aucun jour deviné');
    assert.ok(/Non disponible :<\/b> le fuseau de la station est introuvable\. Aucun jour ne peut être affiché\./.test(s.racine.innerHTML));
  }
  await epreuveFuseau(PAGE); ok('fuseau introuvable : « Non disponible », aucune lecture');
  await tueA('un fuseau absent retombe sur UTC', () => epreuveFuseau(muter(PAGE, 'ETAT.fuseau = await nexusFuseauSite(SITE_ACTUEL);', "ETAT.fuseau = (await nexusFuseauSite(SITE_ACTUEL)) || 'UTC';", 'p')));

  // ---- 4f. navigation : un clic sur « précédent » relit le jour d'avant ; un rectangle filtre
  const nav = await scenario(MQ); nav.journal.length = 0;
  nav.clic('[data-nav]', { 'data-nav': '-1' });
  for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r));
  assert.strictEqual(filtre(nav.journal.find(q => q.table === 'pointages'), 'eq', 'date'), '2026-12-25', 'le jour précédent est relu en entier');
  assert.ok(/Jeudi 25 décembre|Vendredi 25 décembre/.test(nav.racine.innerHTML));
  nav.clic('[data-filtre]', { 'data-filtre': 'mission' });
  assert.ok(/data-filtre="mission" aria-pressed="true"/.test(nav.racine.innerHTML));
  nav.journal.length = 0; nav.clic('[data-nav]', { 'data-nav': '1' }, true);
  assert.strictEqual(nav.journal.length, 0, 'un bouton inactif ne relit rien');
  ok('page : « précédent » relit le jour d\'avant, un rectangle filtre, un bouton inactif ne fait rien');

  // ---- 4g. bandeau : composant partagé, image 1600 par thème, repli sans image
  assert.deepStrictEqual(Object.assign({}, g.appels.banniere.photos), { jour: 'assets/journal/journal-banniere-jour-1600.webp', nuit: 'assets/journal/journal-banniere-nuit-1600.webp' });
  ['jour', 'nuit'].forEach(t => assert.ok(fs.existsSync(path.join(D, 'assets/journal/journal-banniere-' + t + '-1600.webp')), 'image ' + t));
  assert.ok(/<header class="nx-entete nx-entete--grand nx-entete--photo nx-entete--photo-sur" id="entete">\s*<div class="nx-photo" id="bandeau" aria-hidden="true"><\/div>/.test(PAGE), 'le bloc de bandeau est vide au départ : sans image, l\'en-tête garde sa couleur de fond');
  ok('bandeau : composant partagé (branche photos), 1600 par thème, repli sans image');
  await tueA('le bandeau perd l\'image de nuit', async () => { const s = await scenario({ page: muter(PAGE, 'journal-banniere-nuit-1600.webp', 'journal-banniere-nuit-800.webp', 'p') }); assert.deepStrictEqual(Object.assign({}, s.appels.banniere.photos), { jour: 'assets/journal/journal-banniere-jour-1600.webp', nuit: 'assets/journal/journal-banniere-nuit-1600.webp' }); });

  // ============================================================ 5. présentation : charte, survol de Pulse, registre
  const App = lire('NEXUS-App-v1.html');
  const CSS = /<style>([\s\S]*?)<\/style>/.exec(PAGE)[1];
  function epreuveSurvol(css) {
    // Les valeurs de survol et de focus sont celles de Pulse, lues dans NEXUS-App-v1.html : aucun effet nouveau.
    ['transform:translateY(-3px)', 'border-color:rgba(var(--cyan-rgb),0.55)', 'box-shadow:0 10px 24px rgba(var(--shadow-rgb),0.35), inset 0 0 0 1px rgba(var(--cyan-rgb),0.25)',
      'background:color-mix(in srgb, var(--text) 4%, var(--panel))', 'box-shadow:0 8px 18px rgba(var(--shadow-rgb),0.14), inset 0 0 0 1px rgba(var(--cyan-rgb),0.25)', 'background:color-mix(in srgb, var(--cyan) 6%, var(--panel))',
      'outline:2px solid var(--cyan)', 'outline-offset:3px'].forEach(v => {
      const sansEsp = x => x.replace(/;\s*$/, '').replace(/\s*:\s*/, ':');
      assert.ok(App.replace(/:\s+/g, ':').includes(sansEsp(v)) || App.includes(v), 'valeur absente de Pulse : ' + v);
      assert.ok(css.includes(v), 'valeur absente du Journal : ' + v);
    });
    assert.ok(/@media \(hover:hover\)\{\s*\.puce:not\(\[aria-pressed="true"\]\):hover/.test(css), 'le survol est réservé aux appareils à souris');
    assert.ok(/\.puce:not\(\[aria-pressed="true"\]\):focus-visible/.test(css), 'focus clavier, hors rectangle actif');
    assert.ok(/@media \(prefers-reduced-motion:reduce\)\{[\s\S]*?transform:none/.test(css), 'mouvement réduit : pas de saut');
    assert.ok(/transition:transform 160ms ease-out, box-shadow 160ms ease-out, border-color 160ms ease-out, background-color 160ms ease-out/.test(css), 'transitions de Pulse (160 ms)');
    assert.ok(/\.ev:hover\{background:color-mix\(in srgb, var\(--text\) 4%, var\(--panel\)\)\}/.test(css) && !/\.ev:hover\{[^}]*(transform|box-shadow)/.test(css), 'lignes de la chronologie : fond seul');
  }
  epreuveSurvol(CSS); ok('survol et focus : valeurs de Pulse reprises à l\'identique, actif exclu, souris seulement, mouvement réduit, lignes en fond seul');
  tue('le rectangle saute de 6 px', () => epreuveSurvol(muter(CSS, 'transform:translateY(-3px)', 'transform:translateY(-6px)', 'c')));
  tue('le rectangle actif saute aussi', () => epreuveSurvol(muter(CSS, '.puce:not([aria-pressed="true"]):hover', '.puce:hover', 'c')));
  tue('le survol agit sur les tactiles', () => epreuveSurvol(muter(CSS, '@media (hover:hover){\n    .puce', '@media all{\n    .puce', 'c')));
  tue('le mouvement réduit garde le saut', () => epreuveSurvol(muter(CSS, 'transform:none', 'transform:translateY(-3px)', 'c')));
  tue('une ligne de la chronologie saute au survol', () => epreuveSurvol(muter(CSS, '.ev:hover{background:color-mix(in srgb, var(--text) 4%, var(--panel))}', '.ev:hover{background:color-mix(in srgb, var(--text) 4%, var(--panel));transform:translateY(-3px)}', 'c')));

  // Charte : jetons Tempo, Plex, aucun emoji, rayon 12, cible 44, pas de mise en page cassée à 320
  const emoji = /\p{Extended_Pictographic}/u;
  assert.ok(!emoji.test(PAGE) && !emoji.test(MOD), 'aucun emoji dans la page ni dans le module');
  assert.ok(/--t-bg:#07131E/.test(CSS) && /IBM Plex Sans/.test(CSS) && /IBM Plex Mono/.test(CSS), 'jetons Tempo et Plex');
  assert.ok(/\.puce\{[^}]*border-radius:12px/.test(CSS) && /\.puce\{[^}]*min-height:56px/.test(CSS) && /\.fl\{[^}]*width:44px;height:44px/.test(CSS), 'rayon 12, rectangles 56 px, flèches 44 px');
  assert.ok(/\.puces\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(CSS) && /\.puce\.tout\{grid-column:1 \/ -1\}/.test(CSS) && /repeat\(5,minmax\(0,1fr\)\)/.test(CSS), 'grille de rectangles égaux : Tout pleine largeur puis 2 x 2, cinq colonnes sur bureau');
  assert.ok(/href="nexus-entete\.css\?v=[\w-]+"/.test(PAGE) && /href="nexus-entete-photo\.css\?v=[\w-]+"/.test(PAGE) && !/\.eh\b|\.ph\b|object-fit|aspect-ratio|am-banniere/.test(CSS), 'en-tête : feuilles partagées, aucune règle de bannière dans la page (GRAND-ECRAN lot 1 ; avant : titre limité à la moitié, écart nommé)');
  assert.ok(/@media \(max-width:359px\)\{[\s\S]*?\.nav \.dt \.court\{display:inline\}/.test(CSS), 'forme courte de la date sous 360 px');
  assert.ok(/<h1 class="nx-titre">Journal<\/h1>/.test(PAGE) && /NEXUS · PILOTER/.test(PAGE) && /Ce qui s'est passé à la station/.test(PAGE), 'en-tête : surtitre, titre, sous-titre de la maquette');
  assert.ok(!/Valeur décidée|Employé supprimé|Registre officiel|Qu'est-ce qui s'est réellement passé|☰ Menu/.test(PAGE + MOD), 'anciens libellés et chiffre agrégé retirés');
  assert.ok(!/toLocaleTimeString|toISOString\(\)\.slice\(0, ?10\)|AUJOURD_ISO|T00:00:00/.test(PAGE + MOD), 'plus aucune date ni heure de l\'appareil');
  assert.ok(!/NEXUS-Centre-Intelligence-v1\.html|centre-link/.test(PAGE), 'aucun lien vers une page retirée');
  // Sous 360 px la valeur passe SOUS le texte du fait (à 320 elle écrasait le texte) : calcul sur la feuille de style, pas un rendu.
  function epreuveValeurSous360(css) {
    const bloc = /@media \(max-width:359px\)\{\s*\.ev\{grid-template-columns:52px minmax\(0,1fr\)\}([\s\S]*?)\n  \}/.exec(css);
    assert.ok(bloc, 'règle de la valeur sous 360 px absente');
    assert.ok(/\.ev \.v\{grid-column:2;text-align:left;white-space:normal\}/.test(bloc[1]), 'valeur en colonne du texte, à gauche, sur plusieurs lignes si besoin');
    assert.ok(/\.ev \.v:empty\{display:none\}/.test(bloc[1]), 'une valeur vide ne laisse pas de ligne vide');
    assert.ok(/\.ev \.a\{grid-column:2\}/.test(bloc[1]), 'la ligne d\'auteur suit la même colonne');
    assert.ok(/\.ev\{display:grid;grid-template-columns:52px minmax\(0,1fr\) auto/.test(css), 'au-dessus de 360 px la valeur garde sa colonne à droite');
  }
  epreuveValeurSous360(CSS); ok('sous 360 px : la valeur passe sous le texte du fait, alignée à gauche');
  tue('la valeur garde sa colonne à 320', () => epreuveValeurSous360(muter(CSS, '.ev{grid-template-columns:52px minmax(0,1fr)}', '.ev{grid-template-columns:52px minmax(0,1fr) auto}', 'c')));
  tue('la valeur reste alignée à droite à 320', () => epreuveValeurSous360(muter(CSS, '.ev .v{grid-column:2;text-align:left;', '.ev .v{grid-column:2;text-align:right;', 'c')));
  tue('la règle sous 360 px est retirée', () => epreuveValeurSous360(muter(CSS, '@media (max-width:359px){\n    .ev{', '@media (max-width:1px){\n    .ev{', 'c')));
  // L'aide ne promet que ce que le Journal fait. La recette a supposé que les pointages et les missions portent le jour UTC de l'appareil : c'est faux,
  // Pointage écrit `jourStationDe` (NEXUS-Pointage-v1.html:754, 1964) et Missions `jourMetier()` (NEXUS-Missions-v1.html:332, 1033, 2430), le jour de la station.
  // Une phrase « peut apparaître au jour suivant » serait donc une fausse limite : l'épreuve la refuse, et lit les deux écrivains.
  function epreuveAide(M) {
    assert.ok(/Le Journal n'analyse rien et ne juge rien\./.test(M.AIDE) && /Comment lire ce Journal/.test(M.AIDE));
    assert.ok(!/jour suivant|lendemain/.test(M.AIDE), 'aucune fausse limite dans l\'aide');
    assert.ok(/nexusJourDansFuseau\(instant \|\| new Date\(\), FUSEAU_SITE\)/.test(lire('NEXUS-Missions-v1.html')) && /date: jourMetier\(\)/.test(lire('NEXUS-Missions-v1.html')), 'Missions écrit le jour de la station');
    assert.ok(/date: today,/.test(lire('NEXUS-Pointage-v1.html')) && /const today = await jourStationDe\(siteId\)/.test(lire('NEXUS-Pointage-v1.html')), 'Pointage écrit le jour de la station');
  }
  epreuveAide(J); ok('aide : aucune fausse limite ; les écrivains de missions et de pointages posent le jour de la station');
  tue('l\'aide promet un décalage au lendemain', () => epreuveAide(chargerModule(muter(MOD, 'Il enregistre chaque fait avec son heure.</p>', 'Il enregistre chaque fait avec son heure.</p><p>Une mission peut apparaître au jour suivant.</p>', 'a'))));
  ok('charte : jetons Tempo, Plex, aucun emoji, rayon 12, cibles 44 px, grille, titre à moitié de largeur, aucune date de l\'appareil');

  // Registre de navigation : entrée, description, garde, icône v2 ; le créateur est admis par la garde de page ET par le menu
  const g2 = {}; new Function('window', lire('nexus-navigation.js'))(g2); const N = g2.NexusNavigation, m = N.parHref('NEXUS-Journal-v1.html');
  assert.ok(m && m.id === 'mod-journal' && m.libelle === 'Journal' && m.desc === 'Ce qui s\'est passé à la station' && m.acces === 'gestion' && m.iconeV2 === true, 'entrée du registre');
  ['1x', '2x', '3x'].forEach(x => assert.ok(fs.existsSync(path.join(D, 'assets/icones/v2/mod-journal/mod-journal@' + x + '.webp')), 'icône v2 ' + x));
  const items = N.groupesMenu({ role: 'employee', est_createur: true }).find(x => x.nom === 'Piloter').items;
  assert.ok(items.some(i => i.href === 'NEXUS-Journal-v1.html'), 'le créateur voit le Journal dans le menu (le menu ne filtre que les entrées « gerant »)');
  ok('registre : Journal, description du gérant, garde « gestion », icône v2 ; entrée visible dans le menu du créateur');

  // Le module est chargé avant le script de la page, en entier, avec les fonctions de jour de la station de nexus-auth.js
  assert.ok(PAGE.indexOf('nexus-journal-jour.js') < PAGE.indexOf('<script>\n  const J = NexusJournalJour'), 'module chargé avant la page');
  assert.ok(/nexus-site-requis\.js/.test(PAGE) && /nexus-banniere-station\.js/.test(PAGE) && /nexus-badge-etat\.js/.test(PAGE), 'composants partagés chargés');
  assert.ok(!/function nexusJourDansFuseau|new Intl\.DateTimeFormat\('en-CA'/.test(PAGE + MOD), 'un calcul, une voix : le jour de la station n\'est pas recalculé ici');
  ok('un calcul, une voix : le jour de la station vient de nexus-auth.js, composants partagés chargés');

  console.log('\n' + n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
