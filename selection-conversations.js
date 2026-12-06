// Sélection de discussions dans la liste « Messages » (appui long), puis suppression.
// Logique seulement. L'en-tête et les lignes : ecran-messages.js. Le style : style.css (#conversations.sel-conv, .conv.choisie).
// Appui long sur une discussion : elle est choisie ; ensuite un simple toucher en choisit ou en retire d'autres.
// En-tête : la flèche ← ferme la sélection, le nombre choisi s'affiche, la poubelle remplace le titre.
//
// Supprimer une discussion = « Effacer la discussion » du menu du chat (menu-chat.js), pour plusieurs à la fois :
//  - le serveur note l'heure d'effacement : tous les messages d'avant sont retirés de mon compte (sur tous mes appareils) ;
//  - les copies du téléphone (messages, photos, brouillons pas encore partis) sont vraiment effacées ;
//  - l'autre personne garde ses messages. Un nouveau message de sa part fait réapparaître la discussion, sans les anciens.
// Les discussions sont repérées par leur clé « vendeur|acheteur » (l'ordre de la liste change quand un message arrive).
//
// Épingler : à côté de la poubelle, le bouton épingle (ou « désépingler » si toutes les discussions choisies le sont déjà).
// Les discussions épinglées passent en haut de la liste ; l'ordre reste celui du dernier message dans chaque groupe.
// Les épingles sont gardées sur ce téléphone, par compte (niohub_epingles_v1_<compte>) : elles suivent la règle du masquage
// après déconnexion et sont effacées avec les autres données du compte (compte.js, PREFIXES_PAR_COMPTE).

const PREFIXE_EPINGLES='niohub_epingles_v1_';
let epinglesConv=new Set();         // clés des discussions épinglées (compte connecté)
const selectionConv=new Set();
let ignorerClicConv=false;          // le toucher qui suit l'appui long ne doit ni ouvrir ni retirer la discussion
let suppressionConvEnCours=false;

function cleLigneConv(ligne){
const c=conversations[Number(ligne.getAttribute('data-arg'))];
return c?c.cle:null;
}
function ligneConvVisee(e){
const t=e&&e.target;
return t&&t.closest?t.closest('#conv-corps .conv'):null;
}

function chargerEpinglesConv(uid){
try{
const a=JSON.parse(localStorage.getItem(PREFIXE_EPINGLES+uid)||'[]');
epinglesConv=new Set(Array.isArray(a)?a:[]);
}catch(e){epinglesConv=new Set();}
}
function sauverEpinglesConv(uid){
try{localStorage.setItem(PREFIXE_EPINGLES+uid,JSON.stringify(Array.from(epinglesConv)));return true;}catch(e){return false;}
}
function estEpingle(cle){return epinglesConv.has(cle);}
// Épinglées d'abord, sans changer l'ordre à l'intérieur de chaque groupe
function ordonnerEpingles(liste,uid){
chargerEpinglesConv(uid);
return liste.filter(c=>epinglesConv.has(c.cle)).concat(liste.filter(c=>!epinglesConv.has(c.cle)));
}

function majSelectionConv(){
const page=document.getElementById('conversations');
if(!page) return;
const lignes=Array.from(page.querySelectorAll('#conv-corps .conv'));
const presentes=new Set(lignes.map(cleLigneConv));
Array.from(selectionConv).forEach(k=>{if(!presentes.has(k)) selectionConv.delete(k);});   // la liste a pu être redessinée
lignes.forEach(l=>l.classList.toggle('choisie',selectionConv.has(cleLigneConv(l))));
page.classList.toggle('sel-conv',selectionConv.size>0);
const n=document.getElementById('conv-compte');
if(n) n.textContent=selectionConv.size?(selectionConv.size+(selectionConv.size>1?' sélectionnées':' sélectionnée')):'';
// Bouton épingle : « désépingler » seulement si toutes les discussions choisies sont déjà épinglées
const b=document.getElementById('conv-epingler');
if(b&&selectionConv.size){
const toutes=Array.from(selectionConv).every(k=>epinglesConv.has(k));
b.innerHTML=vueIconeEpingle(toutes);
b.setAttribute('aria-label',toutes?'Désépingler':'Épingler');
}
}

function basculerEpinglesConv(){
const uid=(lireSession()||{}).user_id;
if(!uid||!selectionConv.size) return;
chargerEpinglesConv(uid);
const cles=Array.from(selectionConv);
const toutes=cles.every(k=>epinglesConv.has(k));
cles.forEach(k=>{if(toutes) epinglesConv.delete(k); else epinglesConv.add(k);});
if(!sauverEpinglesConv(uid)){
chargerEpinglesConv(uid);
bandeau('Impossible d’épingler sur ce téléphone.','erreur');
return;
}
const n=cles.length;
annulerSelectionConv();
dessinerListeConversations({user_id:uid},lignesListeConv);   // redessine tout de suite, sans attendre le serveur
bandeau(toutes?(n>1?'Discussions désépinglées':'Discussion désépinglée'):(n>1?'Discussions épinglées':'Discussion épinglée'));
}

function basculerSelectionConv(ligne){
const cle=cleLigneConv(ligne);
if(!cle) return;
if(selectionConv.has(cle)) selectionConv.delete(cle); else selectionConv.add(cle);
majSelectionConv();
}

function annulerSelectionConv(){
selectionConv.clear();
majSelectionConv();
}

// Quitter la liste ferme la sélection
const montrerAvantSelectionConv=montrer;
montrer=function(vue){
if(selectionConv.size&&vue!=='conversations') annulerSelectionConv();
montrerAvantSelectionConv(vue);
};

// ---------- appui long et toucher ----------
(function(){
let minuteur=null,depart=null;
function annuler(){clearTimeout(minuteur);minuteur=null;depart=null;}
document.addEventListener('pointerdown',function(e){
if(e.pointerType==='mouse'&&e.button!==0) return;
annuler();
const ligne=ligneConvVisee(e);
if(!ligne||selectionConv.size) return;   // en sélection, un simple toucher suffit (voir plus bas)
depart={x:e.clientX,y:e.clientY};
minuteur=setTimeout(function(){
minuteur=null;
depart=null;
if(!ligne.isConnected) return;
if(navigator.vibrate) navigator.vibrate(15);
basculerSelectionConv(ligne);
ignorerClicConv=true;
setTimeout(function(){ignorerClicConv=false;},500);
},500);
});
document.addEventListener('pointermove',function(e){
if(depart&&(Math.abs(e.clientX-depart.x)>10||Math.abs(e.clientY-depart.y)>10)) annuler();
});
document.addEventListener('pointerup',annuler);
document.addEventListener('pointercancel',annuler);
document.addEventListener('contextmenu',function(e){
if(ligneConvVisee(e)) e.preventDefault();
});
// Avant les liaisons (ecran-liaisons.js) : en sélection, toucher une discussion la choisit ou la retire au lieu de l'ouvrir
document.addEventListener('click',function(e){
const ligne=ligneConvVisee(e);
if(!ligne) return;
if(ignorerClicConv){e.preventDefault();e.stopPropagation();return;}
if(selectionConv.size){e.preventDefault();e.stopPropagation();basculerSelectionConv(ligne);}
},true);
})();

// ---------- suppression ----------
async function supprimerSelectionConv(){
if(suppressionConvEnCours||!selectionConv.size) return;
const cibles=Array.from(selectionConv).map(k=>conversations.find(c=>c.cle===k)).filter(Boolean);
if(!cibles.length){annulerSelectionConv();return;}
const n=cibles.length;
const moi=(lireSession()||{}).user_id;
const nom=n===1?interlocuteur(cibles[0],moi).nom:'';
const message=n===1
?'Tous les messages de la discussion avec « '+nom+' » seront retirés de votre compte, photos comprises. L’autre personne garde les siens.'
:'Tous les messages de ces '+n+' discussions seront retirés de votre compte, photos comprises. Les autres personnes gardent les leurs.';
if(!(await confirmer(message,{titre:n===1?'Effacer la discussion ?':'Effacer '+n+' discussions ?',ok:'Effacer',annuler:'Annuler',danger:true}))) return;
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil.');return;}
suppressionConvEnCours=true;
const faites=[];
let echecs=0;
try{
for(const c of cibles){
try{
// Messages non lus : on les marque lus sur le serveur, sinon la pastille du bandeau les compterait encore
if(c.nonLus){try{await Donnees.messages.marquerLus(s,filtreConversation(c));}catch(e){}}
const r=await Donnees.contacts.effacer(s,c.acheteurId,c.vendeurId);
if(!r.ok) throw new Error(r.status);
effaceesChat.set(c.vendeurId+'|'+c.acheteurId,String(await r.json()));
faites.push(c);
}catch(e){echecs++;}
}
for(const c of faites){
try{
// Copies du téléphone : les numéros restent dans la liste des masqués pour que les messages encore sur le serveur ne reviennent pas
const locaux=await lireMessagesLocaux(s.user_id,c.acheteurId,c.vendeurId);
const ids=locaux.map(m=>m.id);
if(ids.length){
masquerMessagesLocaux(s.user_id,ids);
await supprimerMessagesLocaux(s.user_id,ids);
}
const chemins=locaux.map(m=>m.media_chemin).filter(Boolean);
if(chemins.length&&typeof oublierPhotosLocales==='function') await oublierPhotosLocales(chemins);
}catch(e){}
try{localStorage.removeItem(cleCacheChat(c));}catch(e){}
}
if(faites.length){
// Une discussion effacée n'a plus d'épingle, ni pour elle ni pour ses messages (messages-epingles.js)
chargerEpinglesConv(s.user_id);
faites.forEach(c=>{epinglesConv.delete(c.cle);if(typeof oublierEpinglesDiscussion==='function') oublierEpinglesDiscussion(s.user_id,c.cle);});
sauverEpinglesConv(s.user_id);
// Messages écrits dans ces discussions mais pas encore partis : retirés de la file
fileMessages=fileMessages.filter(q=>!faites.some(c=>q.vendeur_id===c.vendeurId&&q.acheteur_id===c.acheteurId));
sauverFile();
}
}finally{
suppressionConvEnCours=false;
}
annulerSelectionConv();
if(echecs) bandeau(faites.length?faites.length+' effacée(s), '+echecs+' n’ont pas pu l’être. Vérifiez votre connexion.':'Impossible d’effacer pour le moment. Vérifiez votre connexion.','erreur');
else bandeau(faites.length>1?'Discussions effacées':'Discussion effacée');
if(faites.length){
chargerMasquesChat(s.user_id);
rafraichirListe();   // redessine depuis le téléphone (messages effacés retirés) puis le serveur
majNonLus();
}
}
