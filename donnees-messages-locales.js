// Messages gardés dans le téléphone (IndexedDB, base « niohub_messages »).
// ÉTAPE 1 du Local-First : on COPIE chaque message reçu du serveur, un par un, rangé par identifiant.
// ÉTAPE 3 : l'affichage (liste des conversations et discussion) lit d'abord cette base, puis le serveur complète.
// Aucune erreur ici ne doit jamais gêner la messagerie : tout est protégé par try/catch.
// Doit être chargé APRÈS donnees-hors-ligne.js (il enveloppe effacerDonneesHorsLigne).

(function(){
const NOM_BASE='niohub_messages';
let basePromesse=null;

function ouvrirBaseMessages(){
if(basePromesse) return basePromesse;
basePromesse=new Promise((ok,ko)=>{
try{
const r=indexedDB.open(NOM_BASE,1);
r.onupgradeneeded=()=>{
const st=r.result.createObjectStore('messages',{keyPath:'cle'});
st.createIndex('conv','conv',{unique:false});
st.createIndex('uid','uid',{unique:false});
};
r.onsuccess=()=>ok(r.result);
r.onerror=()=>ko(r.error);
}catch(e){ko(e);}
});
basePromesse.catch(()=>{basePromesse=null;});
return basePromesse;
}

// Copie une liste de messages du serveur. uid = personne connectée.
// Renvoie {ecrits:[...], nouveaux:[...]} : « ecrits » = messages réellement écrits (comptés seulement quand l'écriture est terminée),
// « nouveaux » = messages qui n'étaient pas encore sur ce téléphone, « devenusLus » = messages dont l'état « lu » est enregistré ici pour la première fois.
// Sert à l'accusé de réception (étapes Local-First 4a et 5a).
window.enregistrerMessagesLocauxIds=async function(uid,lignes){
const vide={ecrits:[],nouveaux:[],devenusLus:[]};
try{
if(!uid||!Array.isArray(lignes)||!lignes.length) return vide;
const utiles=lignes.filter(m=>m&&m.id!==undefined&&m.id!==null&&!m._attente&&m.acheteur_id&&m.vendeur_id);
if(!utiles.length) return vide;
// Messages supprimés « pour moi » : ils ne reviennent pas dans le téléphone quand le serveur les renvoie
const masques=window.lireMasquesLocaux(uid);
const aGarder=masques.size?utiles.filter(m=>!masques.has(String(m.id))):utiles;
if(!aGarder.length) return vide;
const db=await ouvrirBaseMessages();
return await new Promise(res=>{
const t=db.transaction('messages','readwrite');
const st=t.objectStore('messages');
const nouveaux=new Set();
const devenusLus=new Set();
aGarder.forEach(m=>{
const cle=uid+'|'+m.id;
const g=st.get(cle);
g.onsuccess=()=>{
const ancien=g.result;
if(!ancien) nouveaux.add(m.id);
if(m.lu===true&&(!ancien||!ancien.msg||ancien.msg.lu!==true)) devenusLus.add(m.id);
st.put({cle:cle,uid:uid,id:m.id,conv:uid+'|'+m.acheteur_id+'|'+m.vendeur_id,date:m.created_at||'',msg:m});
};
});
t.oncomplete=()=>res({ecrits:Array.from(new Set(aGarder.map(m=>m.id))),nouveaux:Array.from(nouveaux),devenusLus:Array.from(devenusLus)});
t.onerror=()=>res(vide);
t.onabort=()=>res(vide);
});
}catch(e){return vide;}
};

// Même chose, mais renvoie seulement le nombre de messages copiés (ancienne forme, gardée telle quelle)
window.enregistrerMessagesLocaux=async function(uid,lignes){
const r=await window.enregistrerMessagesLocauxIds(uid,lignes);
return r.ecrits.length;
};

// Identifiant de CE téléphone (créé une fois, jamais effacé à la déconnexion : c'est l'appareil, pas le compte).
// Renvoie '' si le téléphone ne peut pas le garder : dans ce cas aucun accusé n'est envoyé.
window.idAppareilNioHub=function(){
try{
let id=localStorage.getItem('niohub_appareil_id_v1');
if(!id){
id='ap-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,6);
localStorage.setItem('niohub_appareil_id_v1',id);
if(localStorage.getItem('niohub_appareil_id_v1')!==id) return '';
}
return id;
}catch(e){return '';}
};

// Nombre de messages gardés pour cette personne (utile pour les tests)
window.compterMessagesLocaux=async function(uid){
try{
const db=await ouvrirBaseMessages();
return await new Promise(res=>{
const st=db.transaction('messages','readonly').objectStore('messages');
const q=uid?st.index('uid').count(IDBKeyRange.only(uid)):st.count();
q.onsuccess=()=>res(q.result);
q.onerror=()=>res(0);
});
}catch(e){return 0;}
};

// Messages gardés d'une discussion, du plus ancien au plus récent (utilisé par l'affichage de la discussion)
window.lireMessagesLocaux=async function(uid,acheteurId,vendeurId){
try{
const db=await ouvrirBaseMessages();
const lignes=await new Promise(res=>{
const q=db.transaction('messages','readonly').objectStore('messages').index('conv').getAll(IDBKeyRange.only(uid+'|'+acheteurId+'|'+vendeurId));
q.onsuccess=()=>res(q.result||[]);
q.onerror=()=>res([]);
});
return lignes.map(x=>x.msg).sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
}catch(e){return [];}
};

// Tous les messages gardés pour cette personne (toutes discussions), du plus récent au plus ancien :
// sert à dessiner la liste des conversations depuis le téléphone (étape 3)
window.lireConversationsLocales=async function(uid){
try{
if(!uid) return [];
const db=await ouvrirBaseMessages();
const lignes=await new Promise(res=>{
const q=db.transaction('messages','readonly').objectStore('messages').index('uid').getAll(IDBKeyRange.only(uid));
q.onsuccess=()=>res(q.result||[]);
q.onerror=()=>res([]);
});
return lignes.map(x=>x.msg).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
}catch(e){return [];}
};

// « Supprimer pour moi » : numéros des messages cachés sur CE téléphone (un jeu par personne connectée).
// Le message est aussi effacé de la base ci-dessus (supprimerMessagesLocaux) et n'y revient plus (voir enregistrerMessagesLocauxIds).
// Sans effet sur l'autre personne. Effacé à la déconnexion avec le reste.
const PREFIXE_MASQUES='niohub_masques_v1_';
window.lireMasquesLocaux=function(uid){
try{
if(!uid) return new Set();
const a=JSON.parse(localStorage.getItem(PREFIXE_MASQUES+uid)||'[]');
return new Set(Array.isArray(a)?a.map(String):[]);
}catch(e){return new Set();}
};
// Renvoie true si c'est bien enregistré, false sinon (téléphone plein ou stockage bloqué)
window.masquerMessagesLocaux=function(uid,ids){
try{
if(!uid||!Array.isArray(ids)||!ids.length) return false;
const jeu=window.lireMasquesLocaux(uid);
ids.forEach(i=>jeu.add(String(i)));
localStorage.setItem(PREFIXE_MASQUES+uid,JSON.stringify(Array.from(jeu)));
const verif=window.lireMasquesLocaux(uid);
return ids.every(i=>verif.has(String(i)));
}catch(e){return false;}
};

// Efface vraiment de la base du téléphone les messages donnés (« supprimer pour moi »).
// À appeler APRÈS masquerMessagesLocaux : le numéro reste dans la liste des masqués, donc le message ne revient pas.
// Renvoie true si l'effacement est terminé.
window.supprimerMessagesLocaux=async function(uid,ids){
try{
if(!uid||!Array.isArray(ids)||!ids.length) return false;
const db=await ouvrirBaseMessages();
return await new Promise(res=>{
const t=db.transaction('messages','readwrite');
const st=t.objectStore('messages');
ids.forEach(id=>st.delete(uid+'|'+id));
t.oncomplete=()=>res(true);
t.onerror=()=>res(false);
t.onabort=()=>res(false);
});
}catch(e){return false;}
};

// À la déconnexion : on efface aussi les messages gardés sur ce téléphone (même moment que les autres copies privées)
window.effacerMessagesLocaux=async function(){
try{
Object.keys(localStorage).filter(k=>k.indexOf(PREFIXE_MASQUES)===0).forEach(k=>localStorage.removeItem(k));
}catch(e){}
try{if(typeof window.effacerMediasLocaux==='function') await window.effacerMediasLocaux();}catch(e){}   // copies des photos (donnees-medias.js)
try{
const db=await ouvrirBaseMessages();
await new Promise(res=>{
const t=db.transaction('messages','readwrite');
t.objectStore('messages').clear();
t.oncomplete=()=>res();
t.onerror=()=>res();
t.onabort=()=>res();
});
}catch(e){}
};
// Messages d'UN seul compte (les autres comptes ne sont pas touchés)
window.effacerMessagesLocauxDe=async function(uid){
try{
if(!uid||uid==='anon') return;
try{localStorage.removeItem(PREFIXE_MASQUES+uid);}catch(e){}
const db=await ouvrirBaseMessages();
await new Promise(res=>{
const t=db.transaction('messages','readwrite');
const cur=t.objectStore('messages').index('uid').openCursor(IDBKeyRange.only(uid));
cur.onsuccess=()=>{const c=cur.result;if(c){c.delete();c.continue();}};
t.oncomplete=()=>res();
t.onerror=()=>res();
t.onabort=()=>res();
});
}catch(e){}
};
// Tout ce qu'UN compte a laissé sur ce téléphone : messages, photos et vocaux, copies hors ligne. Appelé par compte.js (purgerCompteLocal)
// quand le délai de ce compte est dépassé : les autres comptes ne sont jamais touchés.
window.effacerDonneesDeCompte=async function(uid){
try{await window.effacerMessagesLocauxDe(uid);}catch(e){}
try{if(typeof window.effacerMediasLocauxDe==='function') await window.effacerMediasLocauxDe(uid);}catch(e){}
try{if(typeof window.effacerDonneesHorsLigneDe==='function') await window.effacerDonneesHorsLigneDe(uid);}catch(e){}
};
const effacerAvant=window.effacerDonneesHorsLigne;
window.effacerDonneesHorsLigne=async function(){
try{await window.effacerMessagesLocaux();}catch(e){}
if(typeof effacerAvant==='function') return effacerAvant.apply(this,arguments);
};
})();
