'use strict';
// Recette du 13/12 (C2) : les lectures que Pulse avait ajoutées en double sont partagées.
//  - `sites` : forfait, Brief NEXUS et secteurs du commerce = UNE requête par page (nexus-forfait.js, chargerSite) ;
//  - `audits_caisse` : « contrôles restants » (Opérations) et « contrôles à valider » (Pulse) = UNE requête (lireQuartsDuJour).
const assert = require('assert');
const fs = require('fs');
const lire = f => fs.readFileSync(f, 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
let horloge = 1000;
const RealDate = Date;
const DateFausse = Object.assign(function () { return new RealDate(horloge); }, { now: () => horloge });

function client(reponse) {
  const appels = [];
  return {
    appels,
    from(table) {
      const rec = { table, filtres: {} };
      appels.push(rec);
      const p = new Proxy(function () {}, {
        get: (t, k) => {
          if (k === 'then') return res => res(typeof reponse === 'function' ? reponse(rec) : reponse);
          return (...a) => { if (k === 'select') rec.select = a[0]; else rec.filtres[a[0]] = a[1]; return p; };
        },
      });
      return p;
    },
  };
}

// ---- nexus-forfait.js ----
function chargerForfait(c, mutation) {
  const hote = {};
  let src = lire('nexus-forfait.js');
  if (mutation) { assert.ok(src.includes(mutation[0]), 'ancre du mutant introuvable'); src = src.replace(mutation[0], mutation[1]); }
  new Function('nexusClient', 'window', 'console', 'Date', 'global', 'globalThis', src)(c, hote, { error() {}, log() {} }, DateFausse, hote, hote);
  return hote.NexusForfait;
}
(async () => {
  const LIGNE = { forfait: 'professional', brief_nexus_inclus: false, type_commerce: 'station-service', secteurs: null };
  const c1 = client({ data: LIGNE, error: null });
  const F = chargerForfait(c1);
  const [a, b, s, f2, s2] = await Promise.all([F.chargerForfait('site-a'), F.chargerBriefNexusInclus('site-a'), F.chargerSite('site-a'), F.chargerForfait('site-a'), F.chargerSite('site-a')]);
  const sites = c1.appels.filter(x => x.table === 'sites');
  ok(sites.length === 1, 'forfait, Brief NEXUS et secteurs : UNE seule requête `sites` pour cinq appelants concurrents (' + sites.length + ')');
  ok(a === 'professional' && f2 === 'professional' && b === false && s.data.type_commerce === 'station-service' && s2 === s, 'chacun reçoit sa valeur : forfait, Brief NEXUS exclu (false, jamais confondu avec « inclus »), type de commerce');
  ok(/forfait/.test(sites[0].select) && /brief_nexus_inclus/.test(sites[0].select) && /secteurs/.test(sites[0].select) && sites[0].filtres.site_id === 'site-a', 'la requête lit les quatre colonnes, filtrée par site');
  await F.chargerForfait('site-a');
  ok(c1.appels.length === 1, 'dans les trois secondes : toujours la même lecture');
  horloge += 3500; await F.chargerForfait('site-a');
  ok(c1.appels.length === 2, 'au-delà de trois secondes : relue (un changement du créateur n\'attend pas)');
  await F.chargerForfait('site-b');
  ok(c1.appels.length === 3, 'un autre site : sa propre lecture');

  const c2 = client({ data: null, error: { message: 'réseau' } });
  const F2 = chargerForfait(c2);
  ok((await F2.chargerForfait('site-a')) === null && (await F2.chargerBriefNexusInclus('site-a')) === null, 'lecture en échec : null, comme avant (ne bloque jamais un manager légitime)');
  ok(c2.appels.length === 2, 'une erreur n\'est jamais gardée : la lecture suivante réessaie');
  const c3 = client({ data: null, error: null });
  ok((await chargerForfait(c3).chargerForfait('site-a')) === 'essential', 'site sans ligne : « essential » comme avant');

  // MUTANT : le partage retiré dans le vrai code (même scénario) : cinq requêtes.
  const cm = client({ data: LIGNE, error: null });
  const FM = chargerForfait(cm, ['if (deja && (deja.lueA === null', 'if (false && (deja.lueA === null']);
  await Promise.all([FM.chargerForfait('site-a'), FM.chargerBriefNexusInclus('site-a'), FM.chargerSite('site-a'), FM.chargerForfait('site-a'), FM.chargerSite('site-a')]);
  ok(cm.appels.filter(x => x.table === 'sites').length === 5, 'mutant « pas de partage » : détecté (cinq requêtes `sites` contre une)');

  // ---- nexus-conseiller-donnees.js : lireQuartsDuJour ----
  const hote = {};
  const NexusVerifyMoteur = { statutValidationQuart: a => ({ etat: a.valide_le_piste ? 'valide' : 'a_valider' }) };
  const cA = client({ data: [{ quart: 'quart1', valide_le_piste: '2026-12-14T09:00:00Z' }, { quart: 'quart2', valide_le_piste: null }], error: null });
  const fnC = new Function('window', 'global', 'globalThis', 'nexusAujourdhuiStation', 'nexusFuseauSite', 'Date', lire('nexus-conseiller-donnees.js'));
  global.NexusVerifyMoteur = NexusVerifyMoteur;
  hote.NexusVerifyMoteur = NexusVerifyMoteur;
  fnC(hote, hote, hote, async () => '2026-12-14', async () => 'America/Martinique', DateFausse);
  const CD = hote.NexusConseillerDonnees;
  ok(typeof CD.lireQuartsDuJour === 'function', 'lireQuartsDuJour est exposée');
  const AD = {};
  const fnA = new Function('window', 'global', 'globalThis', 'nexusAujourdhuiStation', lire('nexus-app-donnees.js'));
  hote.NexusSiteRequis = { exiger() {} };
  fnA(hote, hote, hote, async () => '2026-12-14');
  const [restants, aValider] = await Promise.all([CD.chargerControlesVerifyRestants(cA, 'site-a'), hote.NexusAppDonnees.chargerControlesAValiderHome(cA, 'site-a')]);
  ok(cA.appels.filter(x => x.table === 'audits_caisse').length === 1, '« contrôles restants » et « contrôles à valider » : UNE seule requête `audits_caisse`');
  ok(restants === 1 && aValider === 1, 'chacun garde son calcul : 1 contrôle restant (2 attendus, 1 validé) et 1 quart à valider');
  ok(cA.appels[0].filtres.site === 'site-a' && cA.appels[0].filtres.date === '2026-12-14', 'requête filtrée par site et par jour de la station');
  const cE = client({ data: null, error: { message: 'x' } });
  ok((await CD.chargerControlesVerifyRestants(cE, 'site-e')) === null && (await hote.NexusAppDonnees.chargerControlesAValiderHome(cE, 'site-e')) === null, 'lecture en échec : null des deux côtés (jamais « 0 contrôle »)');
  ok(cE.appels.length === 2, 'une erreur n\'est jamais gardée');

  // ---- câblage ----
  const APP = lire('NEXUS-App-v1.html');
  const sec = APP.slice(APP.indexOf('async function chargerSecteursSite'), APP.indexOf('function construireEtatsDomaines'));
  ok(/NexusForfait\.chargerSite\(siteId\)/.test(sec) && !/from\('sites'\)/.test(sec), 'les secteurs actifs réutilisent la lecture du forfait au lieu de relire `sites`');
  ok(!/from\('audits_caisse'\)/.test(lire('nexus-app-donnees.js').slice(lire('nexus-app-donnees.js').indexOf('async function chargerControlesAValiderHome'), lire('nexus-app-donnees.js').indexOf('async function chargerRepriseFdj'))), 'chargerControlesAValiderHome ne lit plus audits_caisse lui-même');
  ok(/nexus-fdj-moteur\.js/.test(APP) && /nexus-forfait\.js/.test(APP), 'la page charge les modules du partage');
  console.log(n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
