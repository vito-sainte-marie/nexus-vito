// Lot a5 (17/12/2026) : la création d'un site par l'écran Admin Sites exige un fuseau IANA.
// Règle : sites.timezone est NOT NULL sans défaut ; le déclencheur nexus_valider_fuseau_site refuse (23514) un fuseau vide ou inconnu.
// L'écran applique la même règle avant l'envoi, envoie le fuseau, ne le devine jamais, et distingue 23505, 23514 et le reste (référentiel v1.3, 12.10 : règle, épreuve, mutants).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const charger = src => { const m = { exports: {} }; vm.runInNewContext(src, { module: m, Intl }); return m.exports; };
const srcMod = lire('nexus-site-creation.js'), page = lire('NEXUS-Admin-Sites-v1.html');
const trigger = lire('supabase/migrations/20260905131500_fuseau_horaire_par_site.sql');

// Épreuves de la règle (module pur)
function epreuves(M, p) {
  const L = M.listeFuseaux();
  assert.ok(L.includes('America/Martinique') && L.includes('Europe/Paris'), 'liste IANA du moteur');
  assert.strictEqual(M.validerFuseau('', L).code, 'vide');
  assert.strictEqual(M.validerFuseau('   ', L).code, 'vide');
  assert.strictEqual(M.validerFuseau(null, L).code, 'vide');
  assert.strictEqual(M.validerFuseau('Mars/Olympus', L).code, 'inconnu');
  assert.strictEqual(M.validerFuseau('america/martinique', L).ok, false);
  assert.strictEqual(M.validerFuseau('+01:00', L).ok, false);
  const v = M.validerFuseau('  America/Martinique ', L); assert.ok(v.ok && v.valeur === 'America/Martinique');
  // sans liste du moteur : forme IANA exigée
  assert.strictEqual(M.validerFuseau('Europe/Paris', ['x']).ok, false);
  assert.ok(!/—/.test(M.validerFuseau('', L).message));
  const l = M.ligneSite('site-fictif', 'Boulangerie Fictive', 'Europe/Paris'); assert.deepStrictEqual(Object.keys(l).sort(), ['nom_entreprise', 'site_id', 'timezone']); assert.strictEqual(l.timezone, 'Europe/Paris');
  const a = M.messageErreurCreation({ code: '23505' }), b = M.messageErreurCreation({ code: '23514' }), c = M.messageErreurCreation({ code: '42501' }), d = M.messageErreurCreation(null);
  assert.ok(/identifiant/i.test(a) && /fuseau/i.test(b) && !/fuseau|identifiant/i.test(c) && c === d && new Set([a, b, c]).size === 3);
  assert.ok(![a, b, c].some(x => /—|23505|23514|Erreur — réessayez/.test(x)));
  // câblage de la page
  assert.ok(/id="champNouvFuseau"/.test(p) && /<label for="champNouvFuseau">[^<]*obligatoire/.test(p) && /list="listeFuseauxIana"/.test(p));
  assert.ok(/NexusSiteCreation\.validerFuseau\(champFuseau\.value\)/.test(p) && /if \(!fuseau\.ok\)/.test(p));
  const iv = p.indexOf('NexusSiteCreation.validerFuseau('), ii = p.indexOf(".from('sites').insert(");
  assert.ok(iv > 0 && ii > iv, 'validation avant insertion');
  assert.ok(/\.insert\(NexusSiteCreation\.ligneSite\(id, nom, fuseau\.valeur\)\)/.test(p));
  assert.ok(/NexusSiteCreation\.messageErreurCreation\(error\)/.test(p) && !/Erreur — réessayez/.test(p.slice(p.indexOf("btnCreerSite').addEventListener"))));
  assert.ok(/nexus-site-creation\.js\?v=[0-9a-z]+"/.test(p), 'script versionné');
  assert.ok(!/America\/Martinique['"]\s*\)?\s*;?\s*$/m.test(p.slice(p.indexOf("btnCreerSite').addEventListener"))), 'aucun repli codé en dur');
}
epreuves(charger(srcMod), page); ok(true, 'règle, messages et câblage de l\'écran');

// L'écran reflète le déclencheur
ok(/new\.timezone is null or btrim\(new\.timezone\) = ''/.test(trigger) && /pg_timezone_names/.test(trigger) && (trigger.match(/errcode = '23514'/g) || []).length === 2, 'la règle de l\'écran reflète le déclencheur (vide ou inconnu, 23514)');
// Simulation de l'écran : ce qui est envoyé, ce qui reste saisi
const simuler = (fuseauSaisi, reponse) => { const M = charger(srcMod); const envois = []; const v = M.validerFuseau(fuseauSaisi); let msg = ''; if (!v.ok) msg = v.message; else { envois.push(M.ligneSite('site-fictif', 'Boulangerie Fictive', v.valeur)); if (reponse.error) msg = M.messageErreurCreation(reponse.error); } return { envois, msg }; };
ok(simuler('', {}).envois.length === 0, 'sans fuseau, l\'écran n\'envoie rien');
ok(simuler('Mars/Olympus', {}).envois.length === 0, 'fuseau inconnu : refusé avant l\'envoi');
ok(simuler('Europe/Paris', {}).envois[0].timezone === 'Europe/Paris', 'fuseau valide : envoyé tel quel');
ok(/identifiant/i.test(simuler('Europe/Paris', { error: { code: '23505' } }).msg) && /fuseau/i.test(simuler('Europe/Paris', { error: { code: '23514' } }).msg), '23505 et 23514 : messages distincts et lisibles');
ok(!/id="champNouvNom"[^>]*value=/.test(page) && !/champNouvNom'\)\.value\s*=/.test(page.slice(page.indexOf("btnCreerSite').addEventListener"))), 'le nom saisi n\'est pas effacé en cas d\'erreur');

// Mutants
const sans = (s, a, b) => { assert.ok(s.includes(a), 'ancre absente : ' + a); return s.replace(a, b); };
mutantTue('la validation du fuseau vide disparaît', () => epreuves(charger(sans(srcMod, "if (!valeur) return", "if (false) return")), page));
mutantTue('un fuseau inconnu est accepté', () => epreuves(charger(sans(srcMod, "connus.indexOf(valeur) !== -1 : FORME_IANA.test(valeur)", "true : true")), page));
mutantTue('le fuseau n\'est plus envoyé', () => epreuves(charger(sans(srcMod, "nom_entreprise: nom, timezone: fuseau", "nom_entreprise: nom")), page));
mutantTue('23505 et 23514 donnent le même message', () => epreuves(charger(sans(srcMod, "if (code === '23514') return", "if (code === '23505') return")), page));
mutantTue('un repli silencieux remplace le fuseau vide', () => epreuves(charger(sans(srcMod, "const valeur = (brut == null ? '' : String(brut)).trim();", "const valeur = (brut == null ? '' : String(brut)).trim() || 'America/Martinique';")), page));
mutantTue('la page n\'appelle plus la validation', () => epreuves(charger(srcMod), sans(page, 'NexusSiteCreation.validerFuseau(champFuseau.value)', "{ ok: true, valeur: champFuseau.value }")));
mutantTue('la page insère sans fuseau', () => epreuves(charger(srcMod), sans(page, '.insert(NexusSiteCreation.ligneSite(id, nom, fuseau.valeur))', '.insert({ site_id: id, nom_entreprise: nom })')));
mutantTue('la page rétablit le message générique', () => epreuves(charger(srcMod), sans(page, 'NexusSiteCreation.messageErreurCreation(error)', "'Erreur — réessayez.'")));
mutantTue('le champ fuseau disparaît de la page', () => epreuves(charger(srcMod), sans(page, 'id="champNouvFuseau"', 'id="autre"')));
mutantTue('le script n\'a plus de ?v= à jour', () => epreuves(charger(srcMod), page.replace(/nexus-site-creation\.js\?v=[0-9a-z]+/, 'nexus-site-creation.js')));
console.log(n + ' épreuves OK');
