'use strict';
// Décision du gérant du 13/12 (C3) : la photo de la station est dans l'en-tête de Pulse (#pulseBandeau), comme Tempo,
// et nulle part ailleurs pour la gestion. Même règle que Tempo pour l'absence de bannière.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const lire = f => fs.readFileSync(f, 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = lire('NEXUS-App-v1.html'), TEMPO = lire('NEXUS-Tempo-v2.html');

// Le mécanisme de Tempo, relevé dans Tempo lui-même.
const tempo = TEMPO.slice(TEMPO.indexOf("const ban = NexusBanniereStation.html("), TEMPO.indexOf("} catch (e) {}", TEMPO.indexOf("const ban = NexusBanniereStation.html(")));
const optsTempo = /NexusBanniereStation\.html\(employee\.site_id, (\{[^}]*\})\)/.exec(tempo)[1];
const fonction = APP.slice(APP.indexOf('function poserBanniereBandeau'), APP.indexOf('function majBandeauPulse'));
ok(fonction.includes(optsTempo), 'mêmes options que Tempo : ' + optsTempo);
ok(/insertAdjacentHTML\('afterbegin', ban\)/.test(fonction) && /insertAdjacentHTML\('afterbegin', ban\)/.test(tempo), 'insérée en afterbegin dans l\'en-tête, comme Tempo');
ok(/NexusBanniereStation\.suivreTheme\(\)/.test(fonction) && /if \(ban\) /.test(fonction) && /if \(ban\) /.test(tempo), 'suivi du thème, et « if (ban) » : même règle que Tempo pour l\'absence de bannière');
ok(/getElementById\('pulseBandeau'\)/.test(fonction), 'la photo est posée dans #pulseBandeau');

// Exécution de la vraie fonction avec un faux DOM et un faux module de bannière.
function lancer(htmlBanniere, bandeauPresent = true, dejaUneBanniere = false) {
  const inseres = []; let theme = 0;
  const bandeau = { querySelector: () => (dejaUneBanniere ? {} : null), insertAdjacentHTML: (pos, h) => inseres.push([pos, h]) };
  const ctx = {
    document: { getElementById: id => (id === 'pulseBandeau' && bandeauPresent ? bandeau : null) },
    NexusBanniereStation: { html: (site, o) => { ctx.vu = [site, o]; return htmlBanniere; }, apercuDemande: () => false, suivreTheme: () => { theme++; } },
  };
  vm.createContext(ctx);
  vm.runInContext(fonction + '\nposerBanniereBandeau("site-vito");', ctx);
  return { inseres, theme, vu: ctx.vu };
}
const avec = lancer('<div class="am-banniere"><img></div>');
ok(avec.inseres.length === 1 && avec.inseres[0][0] === 'afterbegin' && avec.inseres[0][1].includes('am-banniere') && avec.vu[0] === 'site-vito', 'site avec bannière : la photo est insérée en tête du bandeau');
ok(avec.theme === 1, 'le suivi du thème est lancé');
ok(avec.vu[1].sizes === '(max-width:820px) 100vw, 50vw', 'attribut sizes de Tempo');
const sans = lancer('');
ok(sans.inseres.length === 0, 'site sans bannière : le bandeau est inchangé, sans photo (même règle que Tempo)');
ok(lancer('<div class="am-banniere"></div>', true, true).inseres.length === 0, 'jamais deux photos : déjà posée, rien de plus');
ok(lancer('<div class="am-banniere"></div>', false).inseres.length === 0, 'bandeau absent : rien, sans erreur');
let erreur = null; try { vm.runInContext('1', vm.createContext({})); lancer(null); } catch (e) { erreur = e; }
ok(erreur === null, 'une réponse inattendue du module ne casse pas la page (try/catch, comme Tempo)');

// Le vrai module : un site hors liste n'a aucune bannière.
const hote = { document: undefined, window: {}, location: { search: '' }, sessionStorage: {}, localStorage: {} };
hote.globalThis = hote;
try {
  new Function('window', 'document', 'location', 'localStorage', 'sessionStorage', lire('nexus-banniere-station.js').replace(/\bwindow\.NexusBanniereStation\s*=/, 'window.NexusBanniereStation ='))(hote.window, undefined, hote.location, {}, {});
} catch (e) { /* le module peut exiger un DOM : la preuve ci-dessous reste statique */ }
if (hote.window.NexusBanniereStation) ok(hote.window.NexusBanniereStation.html('site-inconnu', { apercu: false, sizes: 'x' }) === '', 'le vrai module : un site hors liste n\'a pas de bannière');
else ok(/enseigneAffichee\(siteId, o\.apercu === true\);\s*if \(!ens\) return ''/.test(lire('nexus-banniere-station.js')), 'le vrai module rend \'\' pour un site sans bannière');

// Retrait du bloc photo séparé pour la gestion.
const prise = APP.slice(APP.indexOf('function renderPrisePoste'), APP.indexOf('function renderPrisePoste') + 9000);
ok(!/banniereAccueilHtml\(/.test(APP.replace(/function banniereAccueilHtml[\s\S]*?\n  }\n/, '')), 'plus aucun appel à banniereAccueilHtml : la photo séparée sous le bandeau est retirée (manager et gérant)');
ok(/const entete = '<span class="am-marqueur" hidden><\/span>' \+ dateStationHtml\(\);/.test(prise), 'l\'arrivée du manager ne porte plus de photo');
const hors = APP.replace(fonction, '');
ok((hors.match(/NexusBanniereStation\.html\(/g) || []).length === 1, 'une seule fabrique de photo dans la page (la fonction de l\'en-tête ; l\'ancienne est retirée ou inutilisée) : ' + (hors.match(/NexusBanniereStation\.html\(/g) || []).length);
ok(/'#prisePosteHote \.am-banniere'/.test(APP) || !/querySelector\('\.am-banniere'\)/.test(APP), 'le slogan ne se pose jamais sur la photo du bandeau');
ok(/poserBanniereBandeau\(SITE_HOME\)/.test(APP) && APP.indexOf('poserBanniereBandeau(SITE_HOME)') < APP.indexOf('Promise.all([', APP.indexOf('async function initPosteManager')), 'la photo est posée dès l\'arrivée, avant les lectures');
// PULSE-06 (A), accepté par Guardian (7677463549) : règles de la photo portées par #pulseBandeau, sans toucher `.am-banniere` des autres usages.
const reglesPhoto = APP.split('\n').filter(l => /pulse-gestion|PULSE-06/.test(l) === false && /\.am-banniere/.test(l) && /#pulseBandeau/.test(l));
ok(reglesPhoto.length >= 3 && reglesPhoto.every(l => /^\s*#pulseBandeau > \.am-banniere/.test(l)), 'règles de la photo : toutes portées par #pulseBandeau > .am-banniere (' + reglesPhoto.length + ')');
ok(!/\.pulse-banniere|\.pulse-photo/.test(APP), 'aucune classe nouvelle pour la photo');
// MUTANTS
const mutantEnVrac = APP.replace("    poserBanniereBandeau(SITE_HOME);   // dès l'arrivée : la photo n'attend pas les lectures\n", '');
ok(!/poserBanniereBandeau\(SITE_HOME\)/.test(mutantEnVrac), 'mutant « photo non posée » : détecté');
const mutantSeparee = APP.replace("dateStationHtml();   //", "dateStationHtml() + banniereAccueilHtml(employee.site_id);   //");
ok(/banniereAccueilHtml\(employee\.site_id\)/.test(mutantSeparee) && !/banniereAccueilHtml\(employee/.test(APP), 'mutant « photo séparée conservée » : détecté');
console.log(n + ' épreuves OK');
