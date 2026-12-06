// NioHub : détection de la marque du téléphone (logique seule, aucun HTML).
// Envoyée au serveur pour l'ADMINISTRATEUR uniquement (table appareils_infos, voir Donnees.messages.enregistrerAppareilInfo).
// Limites : Android + Chrome donne le modèle ; iPhone = « iPhone » sans modèle ; les valeurs sont déclarées par le téléphone (diagnostic, pas preuve).
(function(){
var CLE='niohub_appareil_info_v1';           // dernière info envoyée { s: signature, t: date } (réglage du téléphone, pas du compte)
var RENVOI_MS=3*24*3600*1000;                // renvoyée au plus une fois tous les 3 jours si rien n'a changé
var enCours=false;

// Modèle → marque (liste partielle : un modèle inconnu reste « Inconnue », le modèle brut est quand même gardé)
var MARQUES=[
[/^(tecno)/i,'Tecno'],[/^(infinix)/i,'Infinix'],[/^(itel)/i,'Itel'],
[/^(sm-|gt-[ins]|sc-|scv|scg)/i,'Samsung'],
[/^(redmi|poco|xiaomi|mi[ -]|m\d{4}[a-z]\d|\d{7,9}[a-z]{1,3}$)/i,'Xiaomi'],
[/^(cph\d{4})/i,'Oppo'],[/^(rmx\d{4}|realme)/i,'Realme'],[/^(vivo|v\d{4}[a-z]*$)/i,'Vivo'],
[/^(oneplus)/i,'OnePlus'],[/^(pixel)/i,'Google'],
[/^(moto|motorola|xt\d{4})/i,'Motorola'],[/^(nokia)/i,'Nokia'],
[/^(honor)/i,'Honor'],[/^[a-z]{3}-[a-z]{1,2}\d{2}[a-z]?$/i,'Huawei / Honor'],
[/^(tcl)/i,'TCL'],[/^(lenovo)/i,'Lenovo'],[/^(lg[- ])/i,'LG'],[/^(sony|xperia)/i,'Sony'],[/^(wiko)/i,'Wiko'],[/^(hmd)/i,'HMD']
];

function marqueDepuisModele(m){
if(!m) return 'Inconnue';
for(var i=0;i<MARQUES.length;i++){ if(MARQUES[i][0].test(m)) return MARQUES[i][1]; }
return 'Inconnue';
}

function avecDelai(p,ms){
return Promise.race([p,new Promise(function(res){setTimeout(function(){res(null);},ms);})]);
}

async function detecterAppareilNioHub(){
var ua=navigator.userAgent||'';
if(/iPhone|iPod/.test(ua)) return {marque:'Apple',modele:'iPhone',systeme:'iOS'};
if(/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)) return {marque:'Apple',modele:'iPad',systeme:'iOS'};
if(/Android/i.test(ua)){
var modele='',version='';
var m=ua.match(/Android\s([\d.]+)/i); if(m) version=m[1].split('.')[0];
var mm=ua.match(/Android\s[\d.]+;\s*([^;)]+?)(?:\sBuild|[;)])/i);
if(mm&&mm[1]&&mm[1].trim().length>1&&mm[1].trim()!=='K') modele=mm[1].trim();
try{
var d=navigator.userAgentData;
if(d&&d.getHighEntropyValues){
var v=await avecDelai(d.getHighEntropyValues(['model','platformVersion']),1500);
if(v){
if(v.model&&v.model.trim()) modele=v.model.trim();
if(v.platformVersion) version=String(v.platformVersion).split('.')[0]||version;
}
}
}catch(e){}
return {marque:marqueDepuisModele(modele),modele:modele||'Inconnu',systeme:'Android'+(version?' '+version:'')};
}
var systeme=/Windows/i.test(ua)?'Windows':/Mac/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'Autre';
return {marque:'Ordinateur',modele:'',systeme:systeme};
}
window.detecterAppareilNioHub=detecterAppareilNioHub;

// Appelée par assurerAppareil (messages.js). Silencieuse : si l'envoi échoue, rien ne change pour l'utilisateur.
window.declarerInfoAppareil=async function(s,appareil){
if(enCours||!s||!s.user_id||!appareil) return;
if(typeof Donnees==='undefined'||!Donnees.messages||!Donnees.messages.enregistrerAppareilInfo) return;   // Donnees est un « const » : absent de window, d'où typeof
enCours=true;
try{
var info=await detecterAppareilNioHub();
var signature=[s.user_id,appareil,info.marque,info.modele,info.systeme].join('|');
var avant=null;
try{avant=JSON.parse(localStorage.getItem(CLE)||'null');}catch(e){}
if(avant&&avant.s===signature&&Date.now()-avant.t<RENVOI_MS) return;
var r=await Donnees.messages.enregistrerAppareilInfo(s,appareil,info);
if(r&&r.ok){try{localStorage.setItem(CLE,JSON.stringify({s:signature,t:Date.now()}));}catch(e){}}
}catch(e){}
finally{enCours=false;}
};
})();
