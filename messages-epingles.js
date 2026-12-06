// Messages épinglés dans une discussion (jusqu'à 3). Logique seulement :
// le bandeau et les boutons sont dans ecran-messages.js (vueEpinglesChat, bouton épingle), le style dans style.css.
//
// Épingler : appui long sur un message (sélection), puis le bouton épingle à côté de la poubelle
// (ou « désépingler » si tous les messages choisis sont déjà épinglés).
// Bandeau : sous l'en-tête fixe de la discussion, pleine largeur, un seul message montré (début coupé par « … »),
// avec à droite autant de petits traits superposés que de messages épinglés (rien s'il n'y en a qu'un) ;
// le trait du message montré est vert. Toucher le bandeau : on va à ce message, puis le bandeau passe au suivant
// (du plus récent au plus ancien, puis on reboucle).
//
// Les épingles sont gardées sur ce téléphone, par compte et par discussion (niohub_epingles_msg_v1_<compte>) :
// l'autre personne ne les voit pas. Elles suivent la règle du masquage après déconnexion (compte.js, PREFIXES_PAR_COMPTE).
// Un message supprimé (pour moi ou pour tout le monde) ou une discussion effacée perd son épingle.

const CLE_EPINGLES_MSG='niohub_epingles_msg_v1_';   // + numéro du compte : { 'vendeur|acheteur' : [ {id, t: début du message, d: date du message} ] }
const MAX_EPINGLES_MSG=3;
let epinglesMsg={};          // épingles du compte connecté, toutes discussions
let epingleAffichee=-1;      // position de l'épingle montrée dans le bandeau (0 = la plus ancienne) ; -1 = la plus récente

function chargerEpinglesMsg(uid){
try{
const o=JSON.parse(localStorage.getItem(CLE_EPINGLES_MSG+uid)||'{}');
epinglesMsg=(o&&typeof o==='object'&&!Array.isArray(o))?o:{};
}catch(e){epinglesMsg={};}
}
function sauverEpinglesMsg(uid){
try{localStorage.setItem(CLE_EPINGLES_MSG+uid,JSON.stringify(epinglesMsg));return true;}catch(e){return false;}
}
function cleDiscussionChat(){return chatCourant?chatCourant.vendeurId+'|'+chatCourant.acheteurId:null;}

// Épingles de la discussion ouverte, de la plus ancienne à la plus récente (selon la date du message)
function epinglesDuChat(){
const l=(epinglesMsg[cleDiscussionChat()]||[]).slice();
l.sort((a,b)=>String(a.d).localeCompare(String(b.d)));
return l;
}

function apercuEpingle(m){
if(m.media_type==='photo') return 'Photo';
if(m.media_type==='vocal'){
const d=Number(m.media_duree)||0;
return 'Message vocal'+(d&&typeof dureeVocalTexte==='function'?' ('+dureeVocalTexte(d)+')':'');   // dureeVocalTexte : ecran-messages.js
}
return String(m.texte||'').replace(/\s+/g,' ').trim().slice(0,140);
}

// apresRendu = true quand le fil vient d'être redessiné : on retire alors les épingles dont le message a disparu
function majEpinglesChat(apresRendu){
const zone=document.getElementById('chat-epingles');
if(!zone) return;
if(!chatCourant||!chatMoi){zone.innerHTML='';return;}
chargerEpinglesMsg(chatMoi);
const cle=cleDiscussionChat();
if(apresRendu){
const avant=(epinglesMsg[cle]||[]);
const reste=avant.filter(p=>{const m=chatLignes.find(x=>String(x.id)===p.id);return m&&!m.supprime;});
if(reste.length!==avant.length){
if(reste.length) epinglesMsg[cle]=reste; else delete epinglesMsg[cle];
sauverEpinglesMsg(chatMoi);
}
}
const liste=epinglesDuChat();
if(!liste.length){zone.innerHTML='';epingleAffichee=-1;return;}
if(epingleAffichee<0||epingleAffichee>=liste.length) epingleAffichee=liste.length-1;
zone.innerHTML=vueEpinglesChat({texte:liste[epingleAffichee].t||'Message',total:liste.length,position:epingleAffichee});
}

// Toucher le bandeau : aller au message montré, puis passer au suivant
function epingleSuivante(){
if(selectionChat.size) return;
const liste=epinglesDuChat();
if(!liste.length) return;
if(epingleAffichee<0||epingleAffichee>=liste.length) epingleAffichee=liste.length-1;
allerAuMessage(liste[epingleAffichee].id);
epingleAffichee=(epingleAffichee-1+liste.length)%liste.length;
majEpinglesChat(false);
}

// Bouton épingle de l'en-tête de sélection : « désépingler » seulement si tous les messages choisis sont déjà épinglés
function majBoutonEpingleChat(){
const b=document.getElementById('chat-epingler');
if(!b||!selectionChat.size||!chatCourant||!chatMoi) return;
chargerEpinglesMsg(chatMoi);
const liste=epinglesMsg[cleDiscussionChat()]||[];
const toutes=Array.from(selectionChat.keys()).every(id=>liste.some(p=>p.id===String(id)));
b.innerHTML=vueIconeEpingle(toutes);
b.setAttribute('aria-label',toutes?'Désépingler':'Épingler');
}

function epinglerMessagesChoisis(){
if(!chatCourant||!chatMoi||!selectionChat.size) return;
chargerEpinglesMsg(chatMoi);
const cle=cleDiscussionChat();
const liste=(epinglesMsg[cle]||[]).slice();
const choisis=Array.from(selectionChat.entries());   // [identifiant, true si pas encore parti]
const ids=choisis.map(x=>String(x[0]));
const toutes=ids.every(id=>liste.some(p=>p.id===id));
let nouveaux=[];
if(toutes){
epinglesMsg[cle]=liste.filter(p=>!ids.includes(p.id));
if(!epinglesMsg[cle].length) delete epinglesMsg[cle];
}else{
if(choisis.some(x=>x[1])){bandeau('Un message pas encore envoyé ne peut pas être épinglé.','erreur');return;}
nouveaux=ids.filter(id=>!liste.some(p=>p.id===id));
if(liste.length+nouveaux.length>MAX_EPINGLES_MSG){
bandeau('Vous pouvez épingler 3 messages au maximum. Désépinglez-en un d’abord.','erreur');
return;
}
nouveaux=nouveaux.filter(id=>{
const m=chatLignes.find(x=>String(x.id)===id);
if(!m||m.supprime) return false;
liste.push({id:id,t:apercuEpingle(m),d:m.created_at||''});
return true;
});
epinglesMsg[cle]=liste;
}
if(!sauverEpinglesMsg(chatMoi)){
chargerEpinglesMsg(chatMoi);
bandeau('Impossible d’épingler sur ce téléphone.','erreur');
return;
}
const n=ids.length;
annulerSelection();
// Le bandeau montre le message qu'on vient d'épingler (le plus récent s'il y en a plusieurs)
epingleAffichee=-1;
if(!toutes&&nouveaux.length){
const tri=epinglesDuChat();
const pos=nouveaux.map(id=>tri.findIndex(p=>p.id===id)).filter(i=>i>=0);
if(pos.length) epingleAffichee=Math.max.apply(null,pos);
}
majEpinglesChat(false);
bandeau(toutes?(n>1?'Messages désépinglés':'Message désépinglé'):(n>1?'Messages épinglés':'Message épinglé'));
}

// Discussion effacée : ses messages épinglés aussi (appelé depuis selection-conversations.js)
function oublierEpinglesDiscussion(uid,cle){
chargerEpinglesMsg(uid);
if(epinglesMsg[cle]){delete epinglesMsg[cle];sauverEpinglesMsg(uid);}
}
