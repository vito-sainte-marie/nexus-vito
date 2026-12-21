// nexus-lecture-code.js : lecture de code-barres, DÉPLACÉE À L'IDENTIQUE de NEXUS-Dates-Courtes-Releve-v1.html (CONTROLE-CATALOGUE, CC-2, 21/12/2026).
// Rien n'est réécrit : les fonctions ci-dessous sont celles du relevé, mot pour mot, sauf les deux points de contact avec la page
// (dire, reconnaitre), passés en paramètres à creer(). Le relevé Dates courtes garde son comportement.
// Contenu : règles de code (gtin14, classerCode, analyserCode, codeExploitable) ; caméra (BarcodeDetector, repli ZXing 0.21.3,
// getUserMedia) ; garde de focus de la douchette. Aucune RPC, aucun écran, aucune table : la recherche d'un produit reste à la page.
// Éléments attendus dans la page, comme au relevé : #video et #zoneScan (zone cachée quand la lecture est arrêtée).
const NexusLectureCode = (function () {
'use strict';
var ZXING_URL='https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';

/* GTIN : 8, 12, 13 ou 14 chiffres, cle mod-10 controlee. 9 a 11 chiffres : « incomplet », jamais complete.
   Le releve enregistre la forme EAN-13 (UPC-A = 0 + 12 chiffres, GTIN-14 en 0 = ses 13 derniers chiffres, GTIN-8 inchange).
   Un GTIN-14 qui ne commence pas par 0 (colis logistique) reste provisoire : ean null, code brut conserve. */
function gtin14(d){
  if(!/^\d+$/.test(d)||[8,12,13,14].indexOf(d.length)<0) return null;
  var g=('00000000000000'+d).slice(-14),s=0;
  for(var i=0;i<13;i++) s+=parseInt(g.charAt(i),10)*(i%2===0?3:1);
  return ((10-s%10)%10)===parseInt(g.charAt(13),10)?g:null;
}
function classerCode(d){
  if(!/^\d+$/.test(d)) return {etat:'refuse',brut:d,ean:null,g14:null};
  if(d.length>=9&&d.length<=11) return {etat:'incomplet',brut:d,ean:null,g14:null};
  var g=gtin14(d);
  if(!g) return {etat:[8,12,13,14].indexOf(d.length)>=0?'cle_invalide':'refuse',brut:d,ean:null,g14:null};
  var e=g.indexOf('000000')===0?g.slice(6):(g.charAt(0)==='0'?g.slice(1):null);
  return {etat:e?'ok':'logistique',brut:d,ean:e,g14:g};
}
/* GS1 : (01) GTIN-14, (17) date AAMMJJ */
function analyserCode(txt){
  var t=String(txt||'').trim(),date=null,r=null;
  var p=t.replace(/[()\s]/g,'');
  var m=/^01(\d{14})(?:17(\d{6}))?/.exec(p);
  if(m&&p.length>=16){
    r=classerCode(m[1]);
    if(m[2]){
      var a=2000+parseInt(m[2].slice(0,2),10),mo=parseInt(m[2].slice(2,4),10),j=parseInt(m[2].slice(4,6),10);
      if(mo>=1&&mo<=12){if(j===0) j=new Date(a,mo,0).getDate();date=a+'-'+('0'+mo).slice(-2)+'-'+('0'+j).slice(-2);}
    }
    r.date=date;
    return r;
  }
  if(/^\d{8,14}$/.test(p)){r=classerCode(p);r.date=null;return r;}
  return null;
}
function codeExploitable(r){return !!r&&(r.etat==='ok'||r.etat==='logistique');}

/* Garde de focus de la douchette (deplacee du releve) : conserve() dit si le champ doit garder le focus. */
function gardeFocus(c,conserve){
  if(!c) return;
  c.focus();
  c.addEventListener('blur',function(){setTimeout(function(){var a=document.activeElement;if(conserve()&&(!a||a===document.body)) c.focus();},120);});
}
/* Moteur de lecture par camera. o.dire(texte) : message a l'ecran ; o.surLecture(texte,camera) : code lu (camera=true). */
function creer(o){

var flux=null,lecteur=null,boucle=null,aideScan=null,scanActif=false,scanBloque=0;
function montrerScan(on){
  scanActif=!!on;
  var z=document.getElementById('zoneScan');if(z) z.hidden=!on;
}
function arreterScan(){
  montrerScan(false);
  if(boucle){clearInterval(boucle);boucle=null;}
  if(aideScan){clearTimeout(aideScan);aideScan=null;}
  try{if(lecteur&&lecteur.reset) lecteur.reset();}catch(e){}
  lecteur=null;
  if(flux){flux.getTracks().forEach(function(t){t.stop();});flux=null;}
}
function demarrerScan(silence){
  var v=document.getElementById('video');
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){o.dire('Caméra indisponible : saisissez le code ou cherchez par nom.');return;}
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false}).then(function(s){
    flux=s;v.srcObject=s;v.play();
    try{
      var piste=s.getVideoTracks&&s.getVideoTracks()[0],cap=piste&&piste.getCapabilities&&piste.getCapabilities();
      if(cap&&cap.focusMode&&cap.focusMode.indexOf('continuous')>=0) piste.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(function(){});
    }catch(e){}
    if(!silence) o.dire('Recherche du code…');
    aideScan=setTimeout(function(){if(scanActif) o.dire('Approchez le code à 10 à 15 cm, bien éclairé, ou saisissez-le ci-dessous');},8000);
    if('BarcodeDetector' in window){
      var d=new window.BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e','code_128','itf']});
      boucle=setInterval(function(){
        if(!scanActif||v.readyState<2) return;
        d.detect(v).then(function(b){if(b&&b.length&&codeExploitable(analyserCode(b[0].rawValue))) o.surLecture(b[0].rawValue,true);},function(){});
      },300);
    } else {
      chargerZxing().then(function(Z){
        if(!flux) return;
        var hints=new Map();
        hints.set(Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E,Z.BarcodeFormat.CODE_128,Z.BarcodeFormat.ITF]);
        var lec=new Z.BrowserMultiFormatReader(hints);
        lecteur=lec;
        // Même schéma que BarcodeDetector : on décode l'image courante toutes les 250 ms.
        // decodeFromVideoElementContinuously attend l'événement « playing », déjà passé ici ; TRY_HARDER empêche la lecture.
        boucle=setInterval(function(){
          if(!scanActif||lecteur!==lec||v.readyState<2) return;
          var res;
          try{res=lec.decode(v);}catch(e){return;} // NotFoundException entre deux images : ignorée
          var t=res&&res.getText&&res.getText();
          if(!t||Date.now()<scanBloque||!codeExploitable(analyserCode(t))) return;
          try{if(navigator.vibrate) navigator.vibrate(60);}catch(e){}
          o.surLecture(t,true);
          arreterScan(); // un seul résultat : boucle, lecteur et caméra s'arrêtent à la première lecture valide
        },250);
      },function(){o.dire('Lecture impossible ici : saisissez le code ou cherchez par nom.');});
    }
  },function(){montrerScan(false);o.dire('Accès caméra refusé : saisissez le code ou cherchez par nom.');});
}
function chargerZxing(){
  return new Promise(function(ok,ko){
    if(window.ZXing) return ok(window.ZXing);
    var s=document.createElement('script');s.src=ZXING_URL;s.onload=function(){window.ZXing?ok(window.ZXing):ko();};s.onerror=ko;document.head.appendChild(s);
  });
}

return {montrer:montrerScan,arreter:arreterScan,demarrer:demarrerScan,
  actif:function(){return scanActif;},bloque:function(){return Date.now()<scanBloque;},
  bloquerJusqu:function(t){scanBloque=t;},enCours:function(){return !!flux;}};
}
return {creer:creer,gardeFocus:gardeFocus,gtin14:gtin14,classerCode:classerCode,analyserCode:analyserCode,codeExploitable:codeExploitable};
})();
