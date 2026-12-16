// Preuve avant/apres du composant des montants (PA-1, extraction dans nexus-montant.js) : pour les jeux montants, cinq, quinze du banc (#611) a 390 et 1280 px, ecrit en JSON le HTML, le texte, les styles calcules et les rectangles de chaque `.mnt` de Cockpit.
// Usage : node preuve-avant-apres.js <arbre construit avec le banc> <sortie.json> ; comparer deux sorties avec cmp. Aucun reseau, aucune donnee reelle.
const path=require('path'),cp=require('child_process'),fs=require('fs');
const pw=require(path.join(cp.execSync('npm root -g').toString().trim(),'playwright'));
const dir=process.argv[2], out=process.argv[3];
const S=require(path.join(dir,'outils/recette/cockpit-banc/serveur.js'));
(async()=>{const srv=await S.demarrer({dir,horsLigne:true});const nav=await pw.chromium.launch();const res={};
for(const jeu of ['montants','cinq','quinze'])for(const w of [390,1280]){
 const ctx=await nav.newContext({viewport:{width:w,height:w>=1280?900:844}});
 await ctx.addInitScript((b)=>{localStorage.setItem('nexus_theme','jour');if(b)localStorage.setItem('nexus_vue_bureau','on');},w>=1280);
 const p=await ctx.newPage();await p.goto('http://127.0.0.1:'+srv.port+'/NEXUS-Cockpit-v2.html?jeu='+jeu+'&role=manager&marque=0',{waitUntil:'load'});
 await p.waitForFunction((n)=>document.querySelectorAll('.urg-carte').length>=n&&!document.querySelector('.urg-attente'),{ }.x||(jeu==='zero'?0:5),{timeout:60000}).catch(()=>{});
 await p.waitForTimeout(2500);
 res[jeu+'@'+w]=await p.evaluate(()=>[...document.querySelectorAll('.mnt')].map(e=>{const cs=getComputedStyle(e),r=e.getBoundingClientRect();const ent=e.querySelector('.mnt-ent'),dec=e.querySelector('.mnt-dec');return {html:e.outerHTML,texte:e.innerText,css:[cs.display,cs.fontFamily,cs.fontWeight,cs.fontSize,cs.color,cs.lineHeight,cs.whiteSpace,cs.fontVariantNumeric,cs.maxWidth].join('|'),ent:ent?getComputedStyle(ent).color+'|'+getComputedStyle(ent).fontSize:'',dec:dec?getComputedStyle(dec).fontSize+'|'+getComputedStyle(dec).color+'|'+getComputedStyle(dec).fontWeight:'',w:Math.round(r.width*100)/100,h:Math.round(r.height*100)/100}}));
 await ctx.close();}
fs.writeFileSync(out,JSON.stringify(res,null,1));
for(const k in res)console.log(k,res[k].length+' montants');
await nav.close();process.exit(0)})();
