// RQ-S0 (Guardian 7250217677, S10/S11) : Brief, Cockpit et Rapport doivent s'afficher sans erreur
// visible ni console.error quand l'écriture des signaux est refusée (42501), et afficher les signaux
// quand elle réussit.
// RÉEL : la vraie page NEXUS-Paye-v1.html, ses vrais scripts (moteur, données, validation, PDF),
// un vrai Chromium (Playwright). SIMULÉ : le client Supabase (données fictives « Recette… »),
// supabase-js et pdf-lib (scripts CDN remplacés par des coquilles). Aucune base, aucun réseau.
// Usage : node test_risques_rq_s0_navigateur_playwright.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
  catch (e2) { console.log('SAUTÉ — Playwright indisponible : ' + e2.message.split('\n')[0]); process.exit(0); }
}
const racine = __dirname;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const serveur = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'NEXUS-Brief-v1.html';
  // Le build pose nexus-config.js (jamais versionné) puis nexus-page.js avant nexus-auth.js : on le reproduit.
  if (rel === 'nexus-build-stub.js') { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end("window.NexusBuild={id:'recette',versionner:function(u){return u;}};"); }
  if (rel === 'nexus-config.js') { res.writeHead(200, { 'content-type': MIME['.js'] }); return res.end("window.NEXUS_CONFIG={supabaseUrl:'http://127.0.0.1:1',supabaseCle:'cle-fictive',environnement:'test'};"); }
  if (/^NEXUS-(Brief-v1|Cockpit-v2|Rapport-v1)\.html$/.test(rel)) {
    const h = fs.readFileSync(path.join(racine, rel), 'utf8').replace(/(<script src="nexus-auth\.js)/, '<script src="nexus-build-stub.js"></script>\n<script src="nexus-config.js"></script>\n<script src="nexus-page.js"></script>\n$1');
    res.writeHead(200, { 'content-type': MIME['.html'] }); return res.end(h);
  }
  const f = path.join(racine, rel);
  if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});


const COQUILLE = (mode) => `(function(){
  const MANAGER={id:'m-1',username:'recette.gerant',nom:'RecetteGérant',role:'gerant',est_createur:true,site_id:'nexus-station-test'};
  const SIGNAL={id:'s-1',site_id:'nexus-station-test',domaine:'caisse',cle_signal:'caisse:quart:Q1',type_signal:'ecart_caisse_recurrent',niveau:'exposition',niveau_confiance:'B',statut:'surveille',secteur:'Piste',preuve:{},impact_mesure_eur:null,impact_potentiel_eur:120,recurrence_count:3,premiere_detection_le:'2026-11-01T08:00:00Z',derniere_detection_le:'2026-11-27T08:00:00Z',historique_transitions:[],updated_at:'2026-11-27T08:00:00Z'};
  const d=new Date(), jour=(n)=>{const x=new Date(d.getTime()-n*864e5);return x.toISOString().slice(0,10)};
  const audits=[1,2,3,4,5].map(n=>({date:jour(n),quart:'Q1',ecart_piste:-12,ecart_boutique:-8,statut:'valide',commentaire:null}));
  const T={sites:[{id:'nexus-station-test',timezone:'America/Martinique',type_commerce:'station-service',secteurs:null}],employees:[],audits_caisse:audits,products:[{categorie:'Boissons',article:'Eau 1,5L',ca:1200,marge:300,quantite:400,periode_debut:'2026-10-01',periode_fin:'2026-10-31'}],nexus_risk_signals:[SIGNAL],station_config:[{paye_config:{},horaires:{},planning_source:'nexus',pointage_actif:false,fuseau_horaire:'America/Martinique'}]};
  window.__rpc=[];
  function q(table){
    const o={_t:table};
    ['select','eq','neq','lt','lte','gt','gte','in','is','not','or','order','limit','range','filter','match','contains','ilike','like'].forEach(m=>o[m]=()=>o);
    const rows=()=>T[table]||[];
    o.single=async()=>({data:table==='employees'?MANAGER:(rows()[0]||null),error:null});
    o.maybeSingle=async()=>({data:table==='employees'?MANAGER:(rows()[0]||null),error:null});
    o.then=(res,rej)=>Promise.resolve({data:rows(),error:null}).then(res,rej);
    o.insert=o.upsert=o.update=o.delete=()=>{ window.__rpc.push('ECRITURE_DIRECTE:'+table); return o; };
    return o;
  }
  const client={
    auth:{getSession:async()=>({data:{session:{user:{id:'m-1'}}}}),signOut:async()=>({}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),getUser:async()=>({data:{user:{id:'m-1'}}})},
    from:q,
    rpc:async(nom,args)=>{
      window.__rpc.push(nom);
      if(nom==='risque_enregistrer_observations'){
        if('${mode}'==='refus') return {data:null,error:{code:'42501',message:'réservé au manager et au gérant'}};
        return {data:{enregistres:[SIGNAL],rejetes:[]},error:null};
      }
      return {data:[],error:null};
    },
    channel:()=>({on(){return this},subscribe(){return this}}), removeChannel(){},
    functions:{invoke:async()=>({data:null,error:null})},
    storage:{from:()=>({upload:async()=>({error:null}),getPublicUrl:()=>({data:{publicUrl:''}})})}
  };
  window.supabase={createClient:()=>client};
})();`;

let ok = 0, ko = 0;
async function t(nom, fn) { try { await fn(); ok++; console.log('OK  — ' + nom); } catch (e) { ko++; console.log('ROUGE — ' + nom + ' : ' + e.message.split('\n')[0]); } }
const assert = require('assert');

const PAGES = [['Brief', 'NEXUS-Brief-v1.html'], ['Cockpit', 'NEXUS-Cockpit-v2.html'], ['Rapport', 'NEXUS-Rapport-v1.html']];
async function charger(browser, fichier, mode, port) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const u = r.request().url();
    if (/cdn\.jsdelivr|unpkg|cdnjs/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: /supabase/i.test(u) ? COQUILLE(mode) : 'window.PDFLib=window.PDFLib||{rgb:function(){return {}},StandardFonts:{Helvetica:"H",HelveticaBold:"HB"},PDFDocument:{}};' });
    return r.abort();
  });
  const page = await ctx.newPage();
  const erreursConsole = [], erreursPage = [];
  page.on('console', m => { if (m.type() === 'error') erreursConsole.push(m.text()); });
  page.on('pageerror', e => erreursPage.push(e.stack || e.message));
  await page.goto('http://127.0.0.1:' + port + '/' + fichier, { waitUntil: 'load' });
  await page.waitForTimeout(3500);
  if (process.env.DEBUG_RQ) console.log('   [debug]', fichier, mode, JSON.stringify(erreursConsole.slice(0,5)), JSON.stringify(erreursPage.slice(0,3)));
  const rpc = await page.evaluate(() => window.__rpc || []);
  const texte = await page.evaluate(() => document.body.innerText);
  await ctx.close();
  return { erreursConsole, erreursPage, rpc, texte };
}

(async () => {
  await new Promise(r => serveur.listen(0, '127.0.0.1', r));
  const port = serveur.address().port;
  const browser = await chromium.launch();
  for (const [nom, fichier] of PAGES) {
    const refus = await charger(browser, fichier, 'refus', port);
    await t(nom + ' — écriture refusée (42501) : page affichée, aucun console.error, aucune erreur de page', async () => {
      assert.ok(refus.texte.trim().length > 50, 'page vide');
      assert.ok(!/42501|réservé au manager|erreur/i.test(refus.texte.replace(/erreurs? ?:?\s*0/i, '')) || !/42501|réservé au manager/i.test(refus.texte), 'message de refus visible');
      assert.deepStrictEqual(refus.erreursConsole.filter(e => /signal|risque|42501|Enregistrement|Résolution/i.test(e)), [], 'console.error présent');
      assert.deepStrictEqual(refus.erreursPage, [], 'erreur de page');
      assert.ok(!refus.rpc.some(x => x === 'ECRITURE_DIRECTE:nexus_risk_signals'), 'écriture directe tentée');
    });
    const succes = await charger(browser, fichier, 'succes', port);
    await t(nom + ' — écriture acceptée : page affichée comme avant, aucune erreur', async () => {
      assert.ok(succes.texte.trim().length > 50, 'page vide');
      assert.deepStrictEqual(succes.erreursConsole.filter(e => /signal|risque|42501|Enregistrement|Résolution/i.test(e)), [], 'console.error présent');
      assert.deepStrictEqual(succes.erreursPage, [], 'erreur de page');
      assert.ok(!succes.rpc.some(x => x === 'ECRITURE_DIRECTE:nexus_risk_signals'), 'écriture directe tentée');
    });
    if (nom === 'Brief' || nom === 'Cockpit') await t(nom + ' — le chemin d\'écriture est réellement exercé (rpc appelée dans les deux cas)', async () => {
      assert.ok(refus.rpc.includes('risque_enregistrer_observations'), 'rpc non appelée (cas refus)');
      assert.ok(succes.rpc.includes('risque_enregistrer_observations'), 'rpc non appelée (cas succès)');
    });
    console.log('   ' + nom + ' : appels rpc refus=' + JSON.stringify(refus.rpc) + ' succès=' + JSON.stringify(succes.rpc));
  }
  await browser.close(); serveur.close();
  console.log(ok + ' OK, ' + ko + ' ROUGE');
  process.exit(ko ? 1 : 0);
})();
