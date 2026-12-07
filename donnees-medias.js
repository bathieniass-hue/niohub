// Données : médias des messages (photos et vocaux). Le serveur supprime les fichiers après 7 jours une fois bien enregistrés par le destinataire (30 jours au plus).
//  - Donnees.medias : échanges avec le stockage PRIVÉ « messages-medias » de Supabase
//    (chemin = <vendeur>/<acheteur>/<fichier>.jpg ; seuls ces deux comptes y ont accès).
//  - lireMediaLocal / ecrireMediaLocal / supprimerMediasLocaux / effacerMediasLocaux : la copie gardée sur CE téléphone,
//    dans une base séparée « niohub_medias » (la base des messages n'est pas touchée).
Donnees.medias={
envoyer(s,chemin,blob){return fetch(SUPABASE_URL+'/storage/v1/object/messages-medias/'+chemin,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':String(blob.type||'image/jpeg').split(';')[0]},body:blob});},   // le type sans les précisions (audio/webm;codecs=opus devient audio/webm)
telecharger(s,chemin){return fetch(SUPABASE_URL+'/storage/v1/object/authenticated/messages-medias/'+chemin,{headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+s.access_token}});},
supprimer(s,chemins){return fetch(SUPABASE_URL+'/storage/v1/object/messages-medias',{method:'DELETE',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},body:JSON.stringify({prefixes:chemins})});},
// Prévient le serveur que ces médias sont bien enregistrés sur MON téléphone (il pourra les supprimer du stockage après 7 jours)
signalerEnregistres(s,chemins){return Donnees._rpc(s,'confirmer_medias_enregistres',{p_chemins:chemins});}
};

(function(){
const NOM_BASE='niohub_medias';
let ouverture=null;
function ouvrirBaseMedias(){
if(ouverture) return ouverture;
ouverture=new Promise((ok,ko)=>{
const r=indexedDB.open(NOM_BASE,1);
r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains('medias')) db.createObjectStore('medias',{keyPath:'cle'});};
r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();ouverture=null;};ok(db);};
r.onerror=()=>{ouverture=null;ko(r.error);};
});
return ouverture;
}
// La copie d'une photo gardée sur ce téléphone (un Blob), ou null
window.lireMediaLocal=async function(uid,chemin){
try{
if(!uid||!chemin) return null;
const db=await ouvrirBaseMedias();
return await new Promise(res=>{
const rq=db.transaction('medias','readonly').objectStore('medias').get(uid+'|'+chemin);
rq.onsuccess=()=>res(rq.result&&rq.result.blob?rq.result.blob:null);
rq.onerror=()=>res(null);
});
}catch(e){return null;}
};
// Renvoie true si la copie est bien enregistrée
window.ecrireMediaLocal=async function(uid,chemin,blob){
try{
if(!uid||!chemin||!blob) return false;
const db=await ouvrirBaseMedias();
return await new Promise(res=>{
const t=db.transaction('medias','readwrite');
t.objectStore('medias').put({cle:uid+'|'+chemin,uid:uid,chemin:chemin,blob:blob,taille:blob.size,date:Date.now()});
t.oncomplete=()=>res(true);
t.onerror=()=>res(false);
t.onabort=()=>res(false);
});
}catch(e){return false;}
};
window.supprimerMediasLocaux=async function(uid,chemins){
try{
if(!uid||!Array.isArray(chemins)||!chemins.length) return false;
const db=await ouvrirBaseMedias();
return await new Promise(res=>{
const t=db.transaction('medias','readwrite');
const st=t.objectStore('medias');
chemins.forEach(c=>st.delete(uid+'|'+c));
t.oncomplete=()=>res(true);
t.onerror=()=>res(false);
t.onabort=()=>res(false);
});
}catch(e){return false;}
};
// À la déconnexion : toutes les copies de ce téléphone sont effacées (on n'attend pas la fin)
window.effacerMediasLocaux=async function(){
try{
if(ouverture){const db=await ouverture.catch(()=>null);if(db) db.close();ouverture=null;}
indexedDB.deleteDatabase(NOM_BASE);
}catch(e){}
};
// Copies des photos et vocaux d'UN seul compte (la clé commence par « numéroDeCompte| »)
window.effacerMediasLocauxDe=async function(uid){
try{
if(!uid||uid==='anon') return;
const db=await ouvrirBaseMedias();
await new Promise(res=>{
const t=db.transaction('medias','readwrite');
const cur=t.objectStore('medias').openCursor(IDBKeyRange.bound(uid+'|',uid+'|\uffff'));
cur.onsuccess=()=>{const c=cur.result;if(c){c.delete();c.continue();}};
t.oncomplete=()=>res();
t.onerror=()=>res();
t.onabort=()=>res();
});
}catch(e){}
};
})();
