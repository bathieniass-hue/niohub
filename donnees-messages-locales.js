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

// Copie une liste de messages du serveur. uid = personne connectée. Renvoie le nombre de messages copiés.
window.enregistrerMessagesLocaux=async function(uid,lignes){
try{
if(!uid||!Array.isArray(lignes)||!lignes.length) return 0;
const utiles=lignes.filter(m=>m&&m.id!==undefined&&m.id!==null&&!m._attente&&m.acheteur_id&&m.vendeur_id);
if(!utiles.length) return 0;
const db=await ouvrirBaseMessages();
return await new Promise(res=>{
const t=db.transaction('messages','readwrite');
const st=t.objectStore('messages');
utiles.forEach(m=>{
st.put({cle:uid+'|'+m.id,uid:uid,id:m.id,conv:uid+'|'+m.acheteur_id+'|'+m.vendeur_id,date:m.created_at||'',msg:m});
});
t.oncomplete=()=>res(utiles.length);
t.onerror=()=>res(0);
t.onabort=()=>res(0);
});
}catch(e){return 0;}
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

// À la déconnexion : on efface aussi les messages gardés sur ce téléphone (même moment que les autres copies privées)
window.effacerMessagesLocaux=async function(){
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
const effacerAvant=window.effacerDonneesHorsLigne;
window.effacerDonneesHorsLigne=async function(){
try{await window.effacerMessagesLocaux();}catch(e){}
if(typeof effacerAvant==='function') return effacerAvant.apply(this,arguments);
};
})();
