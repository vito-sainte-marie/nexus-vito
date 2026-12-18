// MULTISITE-B1 (18/12/2026) : coordonnées et lien Insite360 PAR SITE. Aucune coordonnée ni lien par défaut.
// Règle : sans valeur du site, rien n'est lu ni affiché comme s'il existait (Tempo ne contacte pas la météo, le badge Insite360 n'est pas un lien),
// la saisie refuse ce que la base refuserait, et l'écran n'écrit que les trois colonnes (jamais `horaires`).
// Épreuves sur le module pur, sur le code de Tempo et de Pilotage, et sur la page de saisie (référentiel v1.3, 12.10 : règle, épreuve, mutants).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const sans = (s, x, y) => { assert.ok(s.includes(x), 'ancre absente : ' + x.slice(0, 60)); return s.replace(x, y); };
const charger = src => { const m = { exports: {} }; vm.runInNewContext(src, { module: m, URL, Date }); return m.exports; };
const srcMod = lire('nexus-localisation-site.js'), tempoJs = lire('nexus-tempo.js'), tempo = lire('NEXUS-Tempo-v1.html'), pilotage = lire('NEXUS-Carburants-Pilotage-v1.html'), param = lire('NEXUS-Parametres-Station-v1.html');

function moduleOk(M) {
  // latitude
  for (const [v, att] of [['12,3456', 12.3456], ['12.3456', 12.3456], ['-90', -90], ['90', 90], ['0', 0], ['  -45,6789 ', -45.6789]]) { const r = M.validerLatitude(v); assert.ok(r.ok && r.valeur === att, 'latitude ' + v); }
  for (const v of ['90,000001', '-90,000001', '91', 'abc', '12,3456789', '1e2', '12,3,4', '--5']) assert.ok(!M.validerLatitude(v).ok, 'latitude refusée : ' + v);
  assert.ok(M.validerLatitude('').ok && M.validerLatitude('').vide && M.validerLatitude(null).vide, 'latitude vide = non renseignée');
  // longitude
  for (const v of ['180', '-180', '-45,6789']) assert.ok(M.validerLongitude(v).ok, 'longitude ' + v);
  for (const v of ['180,000001', '-180,000001', '200', 'x']) assert.ok(!M.validerLongitude(v).ok, 'longitude refusée : ' + v);
  // couple
  assert.ok(M.validerCouple('', '').ok && M.validerCouple('', '').latitude === null);
  assert.ok(M.validerCouple('1', '2').ok);
  assert.ok(!M.validerCouple('1', '').ok && M.validerCouple('1', '').message === M.MESSAGES.couple);
  assert.ok(!M.validerCouple('', '2').ok);
  assert.ok(!M.validerCouple('99', '2').ok);
  // lien
  assert.ok(M.validerLien('https://exemple.test/tableau#/1/2').ok && M.validerLien('').vide && M.validerLien('  ').vide);
  for (const v of ['http://exemple.test', 'javascript:alert(1)', 'data:text/html,x', 'https://exemple.test/a b', 'ftp://x', 'https://', '//exemple.test']) assert.ok(!M.validerLien(v).ok, 'lien refusé : ' + v);
  assert.ok(!M.validerLien('https://' + 'a'.repeat(2050)).ok, 'lien trop long refusé');
  assert.strictEqual(M.lienSur('https://exemple.test/x'), 'https://exemple.test/x');
  for (const v of [null, '', 'http://exemple.test', 'javascript:alert(1)', 'https://a b']) assert.strictEqual(M.lienSur(v), null, 'lienSur null : ' + v);
  assert.strictEqual(M.enTexte(12.3456), '12,3456'); assert.strictEqual(M.enTexte(null), '');
  assert.ok(Object.values(M.MESSAGES).every(m => !/—/.test(m)), 'messages sans tiret cadratin');
}
async function lectures(M) {
  const client = rep => ({ from: t => { assert.strictEqual(t, 'station_config'); return { select: c => { assert.strictEqual(c, 'latitude,longitude,lien_insite360'); return { eq: (k, v) => { assert.ok(k === 'site' && v === 'site-fictif'); return { maybeSingle: async () => rep }; } }; } }; } });
  let r = await M.lire(client({ data: { latitude: '12.345600', longitude: '-45.678900', lien_insite360: 'https://exemple.test/x' }, error: null }), 'site-fictif');
  assert.deepStrictEqual([r.etat, r.latitude, r.longitude, r.lien], ['renseigne', 12.3456, -45.6789, 'https://exemple.test/x']);
  r = await M.lire(client({ data: null, error: null }), 'site-fictif'); assert.deepStrictEqual([r.etat, r.latitude, r.longitude, r.lien], ['absent', null, null, null]);
  r = await M.lire(client({ data: { latitude: null, longitude: null, lien_insite360: null }, error: null }), 'site-fictif'); assert.strictEqual(r.etat, 'absent');
  r = await M.lire(client({ data: { latitude: 12, longitude: null, lien_insite360: null }, error: null }), 'site-fictif'); assert.strictEqual(r.latitude, null, 'une moitié de couple n\'est jamais utilisée');
  r = await M.lire(client({ data: { latitude: 1, longitude: 2, lien_insite360: 'http://exemple.test' }, error: null }), 'site-fictif'); assert.strictEqual(r.lien, null, 'un lien non https lu en base n\'est jamais retourné');
  r = await M.lire(client({ data: null, error: { code: '42703' } }), 'site-fictif'); assert.strictEqual(r.etat, 'erreur', 'colonne absente = lecture impossible, pas « absent »');
  const casse = { from: () => { throw new Error('réseau'); } }; r = await M.lire(casse, 'site-fictif'); assert.strictEqual(r.etat, 'erreur');
  let ecrit = null; const w = { from: t => ({ upsert: async (l, o) => { ecrit = { t, l, o }; return { error: null }; } }) };
  await M.ecrire(w, 'site-fictif', { latitude: 1, longitude: 2, lien: null });
  assert.deepStrictEqual(Object.keys(ecrit.l).sort(), ['latitude', 'lien_insite360', 'longitude', 'site', 'updated_at']); assert.strictEqual(ecrit.o.onConflict, 'site');
  assert.ok(!('horaires' in ecrit.l), 'l\'écriture ne touche jamais horaires');
}
// Code de Tempo : plus de coordonnées dans le code, météo seulement avec les valeurs du site
function tempoMeteo(tj, th) {
  assert.ok(!/COORDONNEES_STATION/.test(tj + th));
  assert.ok(/NexusLocalisationSite\.lire\(nexusClient, siteId\)/.test(th), 'Tempo lit la localisation du site');
  const iMotif = th.indexOf("const motifMeteo"), iFetch = th.indexOf('await recupererMeteo(joursExploitables, {');
  assert.ok(iMotif > 0 && iFetch > iMotif, 'le motif de non-lecture est décidé avant tout appel');
  assert.ok(/const motifMeteo = NexusLocalisationSite\.motifMeteo\(localisation, fuseauStation\);/.test(th) && !/localisation\.latitude == null/.test(th), 'un seul calcul du motif, dans le module partagé');
  assert.ok(/const meteoParDate = motifMeteo \? null : await recupererMeteo\(/.test(th), 'sans motif seulement : appel réseau');
  assert.ok(/timezone: fuseauStation/.test(th) && !/timezone: '/.test(th), 'le fuseau vient de sites.timezone');
  assert.ok(/async function recupererMeteo\(joursExploitables, \{ latitude, longitude, timezone \}\)/.test(th));
  assert.ok(/nexus-localisation-site\.js\?v=[0-9a-z]+/.test(th), 'module chargé et versionné');
}
// Sous-titre et liste « Sources de données » de Tempo : la météo n'est connectée que si le site permet de la lire (même motif que le bloc « Non disponible »).
function sourcesMeteo(M, tj, th) {
  const L = (e, la, lo) => ({ etat: e, latitude: la, longitude: lo });
  assert.strictEqual(M.motifMeteo(L('renseigne', 1, 2), 'America/Fictif'), null);
  assert.strictEqual(M.motifMeteo(L('absent', null, null), 'America/Fictif'), 'coordonnees');
  assert.strictEqual(M.motifMeteo(L('renseigne', 1, 2), ''), 'fuseau');
  assert.strictEqual(M.motifMeteo(L('renseigne', 1, 2), null), 'fuseau');
  assert.strictEqual(M.motifMeteo(L('erreur', null, null), 'America/Fictif'), 'lecture');
  assert.strictEqual(M.motifMeteo(null, 'America/Fictif'), 'lecture');
  const src = /const SOURCES_DONNEES = \[[\s\S]*?\n  \];/.exec(tj), raisons = /const RAISONS_METEO_NON_CONNECTEE = \{[\s\S]*?\n  \};/.exec(tj), fn = /function sourcesAffichees\(motif\) \{[\s\S]*?\n  \}\n/.exec(tj);
  assert.ok(src && raisons && fn, 'sources et sourcesAffichees présents');
  const f = vm.runInNewContext('(function(){' + src[0] + raisons[0] + fn[0] + ' return sourcesAffichees; })()');
  const meteo = m => f(m).find(x => x.id === 'meteo'), nb = m => f(m).filter(x => x.statut === 'connectee').length;
  assert.strictEqual(meteo(null).statut, 'connectee'); assert.strictEqual(meteo(null).raison, undefined);
  assert.strictEqual(meteo('coordonnees').statut, 'non_connectee'); assert.strictEqual(meteo('coordonnees').raison, 'coordonnées à renseigner');
  assert.strictEqual(meteo('fuseau').statut, 'non_connectee'); assert.ok(/fuseau/.test(meteo('fuseau').raison));
  assert.strictEqual(meteo('lecture').statut, 'non_connectee');
  assert.strictEqual(nb('coordonnees'), nb(null) - 1, 'une source de moins comptée connectée');
  assert.strictEqual(f(null).length, f('coordonnees').length);
  assert.deepStrictEqual(f('coordonnees').filter(x => x.id !== 'meteo'), f(null).filter(x => x.id !== 'meteo'), 'aucune autre source touchée');
  assert.ok(/NexusTempo\.sourcesAffichees\(analyseMeteo\.code \|\| null\)/.test(th), 'le sous-titre lit le code du bloc « Non disponible » : une seule voix');
  assert.ok(/renderSources\(sourcesAffichees\)/.test(th) && /\$\{sourcesAffichees\.length\}/.test(th) && /Météo : \$\{sourceMeteoNonConnectee\.raison\}/.test(th), 'liste, compte et raison lisent la même liste');
  assert.ok(!/NexusTempo\.SOURCES_DONNEES/.test(th), 'plus de lecture directe de la liste brute');
  assert.ok(/non_connectee: \{[^}]*label: 'Non connectée'/.test(th));
}
function meteoMessages(tj) {
  const m = /function meteoNonLisible\(motif\) \{[\s\S]*?\n  \}\n/.exec(tj); assert.ok(m, 'meteoNonLisible présent');
  const f = vm.runInNewContext('(function(){ const LIEN_PARAMETRES_LOCALISATION = "NEXUS-Parametres-Station-v1.html#cardLocalisationSite";' + m[0] + ' return meteoNonLisible; })()');
  const c = f('coordonnees'), fu = f('fuseau'), l = f('lecture'), inc = f('inconnu');
  assert.ok(c.disponible === false && c.code === 'coordonnees' && /^Non disponible\. Les coordonnées de ce site ne sont pas renseignées/.test(c.message) && c.lien === 'NEXUS-Parametres-Station-v1.html#cardLocalisationSite' && c.libelleLien === 'Ouvrir Paramètres Station');
  assert.ok(fu.code === 'fuseau' && /fuseau horaire de ce site n'est pas lisible/.test(fu.message) && fu.lien);
  assert.ok(l.code === 'lecture' && l.lien === null && inc.code === 'lecture');
  assert.ok(![c, fu, l].some(x => /—/.test(x.message)));
}
function pilotageOk(h) {
  assert.ok(!/URL_INSITE360_DASHBOARD/.test(h), 'plus de constante de lien');
  assert.ok(/NexusLocalisationSite\.lire\(nexusClient, SITE_ID\)/.test(h) && /LIEN_INSITE360 = loc\.lien;/.test(h), 'lien lu une fois, déjà passé par lienSur');
  assert.ok(/\? `<a class="historique-pz-source" href="\$\{LIEN_INSITE360\}" target="_blank" rel="noopener">Ouvrir la source INSITE360 ↗<\/a>`/.test(h), 'avec lien : <a> noopener');
  assert.ok(/<span class="historique-pz-source historique-pz-source--inactif" title="[^"]*">\$\{LIEN_INSITE360_LECTURE === 'erreur' \? 'Insite360 : lien non lisible, réessayez' : 'Insite360 : lien à saisir dans Paramètres Station'\}<\/span>/.test(h), 'sans lien : <span> inactif, texte visible qui dit où agir');
  assert.ok(/\.historique-pz-source\.historique-pz-source--inactif\{cursor:default;/.test(h), 'le badge inactif n\'a pas le curseur d\'un lien');
  const iSpan = h.indexOf('historique-pz-source--inactif" title'), iA = h.indexOf('href="${LIEN_INSITE360}"');
  assert.ok(iA > 0 && iSpan > 0);
}
function pageSaisieOk(p) {
  assert.ok(/id="cardLocalisationSite"/.test(p) && /Latitude \(degrés, de -90 à 90\)/.test(p) && /Longitude \(degrés, de -180 à 180\)/.test(p) && /Lien du tableau de bord Insite360 \(https\)/.test(p));
  assert.ok(/Enregistrer les coordonnées et le lien/.test(p) && /✓ Coordonnées et lien enregistrés/.test(p) && /class="saved-note" id="locSauvegarde"/.test(p), 'confirmation : composant .saved-note existant');
  assert.ok(/L\.validerCouple\(champs\.lat\.value, champs\.lng\.value\)/.test(p) && /L\.validerLien\(champs\.lien\.value\)/.test(p), 'la saisie est validée avant l\'écriture');
  assert.ok(/const lu = await L\.lire\(nexusClient, employee\.site_id\);/.test(p) && /await L\.ecrire\(nexusClient, employee\.site_id,/.test(p));
  const i = p.indexOf('async function'), v = p.indexOf('if (premier) { premier.focus(); return; }'), e = p.indexOf('await L.ecrire(');
  assert.ok(v > 0 && e > v, 'le refus de saisie précède l\'écriture');
  for (const m of ['Lecture impossible : réessayez. Les champs restent désactivés.', 'L\\u2019enregistrement a échoué : rien n\\u2019a été modifié. Réessayez.', 'Coordonnées non renseignées : la météo de Tempo ne sera pas lue pour ce site.', 'Lien non renseigné : le badge Insite360 n\\u2019est pas cliquable.']) assert.ok(p.includes(m), 'message : ' + m);
  assert.ok(/aria-describedby="locLatitudeAide locLatitudeErreur"/.test(p) && /role="alert"/.test(p) && /setAttribute\('aria-invalid', 'true'\)/.test(p) && /inputmode="decimal"/.test(p) && /type="url"/.test(p), 'accessibilité');
  assert.ok(/nexus-localisation-site\.js\?v=[0-9a-z]+/.test(p));
  // Recette Guardian 7823358435 : emplacement et libellés.
  const iGen = p.indexOf('<section class="psec open" id="secGeneral">'), iEq = p.indexOf('<section class="psec" id="secEquipe">'), iId = p.indexOf('id="cardIdentiteSite"'), iLoc = p.indexOf('id="cardLocalisationSite"');
  assert.ok(iGen > 0 && iId > iGen && iLoc > iId && iLoc < iEq, 'la carte est dans la section Général (ouverte), après « Site & forfait », avant Équipe');
  assert.ok(/location\.hash \? document\.getElementById\(decodeURIComponent\(location\.hash\.slice\(1\)\)\)/.test(p) && /cibleHash\.closest\('\.psec'\)/.test(p) && /definirEtat\(sec, true\)/.test(p), 'l\'ancre #cardLocalisationSite ouvre la section qui la contient');
  for (const id of ['locLatitude', 'locLongitude', 'locLien']) {
    assert.ok(new RegExp('<label class="tr-title" for="' + id + '">[^<]*</label>\\s*<div class="tr-desc" id="' + id + 'Aide">').test(p), 'libellé court, aide séparée : ' + id);
    assert.ok(new RegExp('aria-describedby="' + id + 'Aide ' + id + 'Erreur"').test(p), 'aide reliée : ' + id);
  }
  assert.ok(/#cardLocalisationSite \.tr-title\{[^}]*font-size:13px; font-weight:600/.test(p) && /#cardLocalisationSite \.tr-desc\{[^}]*font-size:11\.5px; color:var\(--text-mid\)/.test(p), 'libellé au style des champs, aide en texte secondaire');
}
(async () => {
  const M = charger(srcMod);
  moduleOk(M); await lectures(M); ok(true, 'module : bornes, virgule, couple, lien https, lecture sans repli, écriture des trois colonnes seules');
  tempoMeteo(tempoJs, tempo); meteoMessages(tempoJs); ok(true, 'Tempo : aucune coordonnée en dur, aucun appel sans coordonnées ni fuseau, message « Non disponible » et lien vers Paramètres');
  sourcesMeteo(M, tempoJs, tempo); ok(true, 'Tempo : la météo sans coordonnées ni fuseau n\'est plus comptée connectée, avec sa raison');
  pilotageOk(pilotage); ok(true, 'Pilotage : badge cliquable seulement avec un lien https du site, sinon texte inactif qui dit où agir');
  pageSaisieOk(param); ok(true, 'Paramètres Station : carte de saisie, validation avant écriture, messages, accessibilité');
  const muter = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
  const mod = (x, y) => charger(sans(srcMod, x, y));
  await muter('borne de latitude décalée', () => moduleOk(mod('validerCoordonnee(brut, 90, MESSAGES.latitude)', 'validerCoordonnee(brut, 91, MESSAGES.latitude)')));
  await muter('borne de longitude décalée', () => moduleOk(mod('validerCoordonnee(brut, 180, MESSAGES.longitude)', 'validerCoordonnee(brut, 181, MESSAGES.longitude)')));
  await muter('la virgule n\'est plus convertie', () => moduleOk(mod(".replace(',', '.')", '')));
  await muter('un couple incomplet est accepté', () => moduleOk(mod('if (a.vide !== b.vide)', 'if (false)')));
  await muter('http est accepté', () => moduleOk(mod('/^https:\\/\\/[^\\s]+$/i', '/^https?:\\/\\/[^\\s]+$/i')));
  await muter('javascript: est accepté', () => moduleOk(mod('/^https:\\/\\/[^\\s]+$/i', '/^(https:|javascript:)[^\\s]+$/i')));
  await muter('le lien lu en base n\'est pas revérifié', () => lectures(mod('const lien = lienSur(data && data.lien_insite360);', 'const lien = (data && data.lien_insite360) || null;')));
  await muter('une colonne absente se lit comme « absent »', () => lectures(mod("if (error) return { etat: 'erreur'", "if (error) return { etat: 'absent'")));
  await muter('une moitié de couple est utilisée', () => lectures(mod('const complet = latitude != null && longitude != null &&', 'const complet = (latitude != null || longitude != null) &&')));
  await muter('horaires ajouté à l\'écriture', () => lectures(mod('lien_insite360: valeurs.lien, updated_at', 'lien_insite360: valeurs.lien, horaires: {}, updated_at')));
  await muter('des coordonnées par défaut reviennent dans nexus-tempo.js', () => tempoMeteo(tempoJs + '\nconst COORDONNEES_STATION = { latitude: 1, longitude: 2 };', tempo));
  await muter('Tempo appelle la météo sans coordonnées', () => tempoMeteo(tempoJs, sans(tempo, 'const meteoParDate = motifMeteo ? null : await', 'const meteoParDate = await')));
  await muter('le fuseau revient d\'une constante', () => tempoMeteo(tempoJs, sans(tempo, 'timezone: fuseauStation', "timezone: 'Europe/Paris'")));
  await muter('Tempo ne lit plus le motif « fuseau »', () => tempoMeteo(tempoJs, sans(tempo, "(!fuseauStation ? 'fuseau' : null)", 'null')));
  await muter('le message « Non disponible » perd son lien', () => meteoMessages(sans(tempoJs, "lien: code === 'lecture' ? null : LIEN_PARAMETRES_LOCALISATION", 'lien: null')));
  await muter('le lien Insite360 redevient une constante', () => pilotageOk(pilotage + "\nconst URL_INSITE360_DASHBOARD = 'https://exemple.test';"));
  await muter('le badge sans lien redevient un <a>', () => pilotageOk(sans(pilotage, '<span class="historique-pz-source historique-pz-source--inactif"', '<a class="historique-pz-source historique-pz-source--inactif"')));
  await muter('la carte revient dans la section Équipe', () => { const c = param.slice(param.indexOf('    <!-- MULTISITE-B1 (17/12/2026) : latitude'), param.indexOf('<div class="saved-note" id="locSauvegarde"')); const sansCarte = param.replace(c, ''); const i = sansCarte.indexOf('<div class="psec-subgroup-label" style="margin-top:20px;">Pointage</div>'); pageSaisieOk(sansCarte.slice(0, i) + c + '<div class="saved-note" id="locSauvegarde" role="status">✓ Coordonnées et lien enregistrés</div>\n    </div>\n' + sansCarte.slice(i)); });
  await muter('l\'aide revient dans le libellé', () => pageSaisieOk(sans(param, '<div class="tr-desc" id="locLatitudeAide">', '<div class="tr-desc" id="autreAide">')));
  await muter('le style du libellé disparaît', () => pageSaisieOk(sans(param, '#cardLocalisationSite .tr-title{display:block; font-size:13px; font-weight:600;}', '')));
  await muter('météo comptée connectée sans coordonnées', () => sourcesMeteo(M, sans(tempoJs, "if (s.id !== 'meteo' || !motif) return s;", "return s;"), tempo));
  await muter('fuseau illisible compté connecté', () => sourcesMeteo(charger(sans(srcMod, "if (!fuseau) return 'fuseau';", '')), tempoJs, tempo));
  await muter('coordonnées absentes non vues par le motif partagé', () => sourcesMeteo(charger(sans(srcMod, "localisation.latitude == null || localisation.longitude == null", 'false')), tempoJs, tempo));
  await muter('l\'écran recalcule le motif de son côté', () => sourcesMeteo(M, tempoJs, sans(tempo, 'NexusTempo.sourcesAffichees(analyseMeteo.code || null)', "NexusTempo.sourcesAffichees(localisation.latitude == null ? 'coordonnees' : null)")));
  await muter('le sous-titre ne dit plus pourquoi', () => sourcesMeteo(M, tempoJs, sans(tempo, "· Météo : ${sourceMeteoNonConnectee.raison}", '')));
  await muter('l\'écran lit la liste brute', () => sourcesMeteo(M, tempoJs, sans(tempo, 'renderSources(sourcesAffichees)', 'renderSources(NexusTempo.SOURCES_DONNEES)')));
  await muter('le texte visible du badge inactif disparaît (infobulle seule)', () => pilotageOk(sans(pilotage, "'Insite360 : lien à saisir dans Paramètres Station'}</span>`", "''}</span>`")));
  await muter('le badge inactif garde le curseur d\'un lien', () => pilotageOk(sans(pilotage, '.historique-pz-source.historique-pz-source--inactif{cursor:default;', '.historique-pz-source.historique-pz-source--inactif{cursor:pointer;')));
  await muter('la page écrit sans valider', () => pageSaisieOk(sans(param, 'if (premier) { premier.focus(); return; }', '')));
  await muter('la confirmation devient un composant nouveau', () => pageSaisieOk(sans(param, 'class="saved-note" id="locSauvegarde"', 'class="nouveau" id="locSauvegarde"')));
  await muter('le champ sans label relié', () => pageSaisieOk(sans(param, 'aria-describedby="locLatitudeAide locLatitudeErreur"', '')));
  console.log(n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
