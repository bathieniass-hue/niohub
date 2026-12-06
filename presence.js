// NioHub : présence « en ligne » (logique seule, aucun HTML).
// Tant que l'appli est visible, un signal de vie part toutes les 30 secondes (fonction serveur signaler_presence).
// L'administrateur voit la présence dans toute l'appli ; les utilisateurs se voient seulement dans Messages (livraison 2).
(function(){
var DELAI_MS=30000;
var minuteur=null;
var enCours=false;
var impossible=false;   // la fonction serveur n'existe pas (SQL pas exécuté) : on arrête jusqu'au prochain rechargement

function dansMessages(){
return typeof vueCourante!=='undefined'&&(vueCourante==='chat'||vueCourante==='conversations');
}

async function signal(){
if(impossible||enCours) return;
if(document.visibilityState!=='visible'||!navigator.onLine) return;
enCours=true;
try{
var s=await sessionValide();
if(!s||!s.user_id) return;
var r=await Donnees.presence.signaler(s,dansMessages());
if(r&&r.status===404) impossible=true;
}catch(e){}
finally{enCours=false;}
}
window.signalerPresence=signal;   // utilisable ailleurs (ex. à l'entrée dans Messages)

function demarrer(){
if(minuteur) return;
signal();
minuteur=setInterval(signal,DELAI_MS);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible') signal();});
window.addEventListener('online',signal);
}
apresAccueil(demarrer,4000);
})();
