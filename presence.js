// NioHub : présence « en ligne » (logique seule, aucun HTML : l'affichage est dans ecran-messages.js / ecran-parametres.js + style.css).
// - Un signal de vie part toutes les 30 secondes quand l'appli est visible (fonction serveur signaler_presence).
//   « En ligne » = signal reçu depuis moins de 75 secondes. L'administrateur voit la présence dans toute l'appli (voir admin.js).
// - Entre utilisateurs : « en ligne » dans l'en-tête du chat seulement si l'autre est dans la section Messages, qu'on a déjà échangé des messages,
//   qu'aucun blocage n'existe et que les deux ont gardé leur statut visible (tout est vérifié par le serveur : statut_en_ligne).
// - Le réglage « Statut en ligne » (Paramètres) est gardé sur le serveur, par compte.
// L'en-tête change seulement par la classe « en-ligne » sur #chat (style.css).
(function(){
var DELAI_MS=30000;
var minuteur=null;
var enCours=false;
var relancer=false;
var impossible=false;     // les fonctions serveur n'existent pas (SQL pas exécuté) : on arrête jusqu'au prochain rechargement
var statutVisible=true;   // mon réglage (renvoyé par le serveur à chaque signal)
var numChat=0;            // la réponse la plus récente seule compte

function dansMessages(){
return typeof vueCourante!=='undefined'&&(vueCourante==='chat'||vueCourante==='conversations');
}

async function signal(){
if(impossible) return;
if(enCours){relancer=true;return;}
if(document.visibilityState!=='visible'||!navigator.onLine) return;
enCours=true;
try{
var s=await sessionValide();
if(!s||!s.user_id) return;
var r=await Donnees.presence.signaler(s,dansMessages());
if(r&&r.status===404) impossible=true;
else if(r&&r.ok){var v=await r.json();if(typeof v==='boolean') statutVisible=v;}
}catch(e){}
finally{
enCours=false;
if(relancer){relancer=false;setTimeout(signal,0);}
}
}
window.signalerPresence=signal;

function retirerEnLigne(){
var page=document.getElementById('chat');
if(page) page.classList.remove('en-ligne');
}

// L'autre personne de la discussion ouverte est-elle en ligne dans Messages ?
async function majStatutChat(){
var page=document.getElementById('chat');
if(!page) return;
if(typeof vueCourante==='undefined'||vueCourante!=='chat'||typeof chatCourant==='undefined'||!chatCourant||impossible){retirerEnLigne();return;}
if(document.visibilityState!=='visible'||!navigator.onLine) return;
var c=chatCourant;
var n=++numChat;
try{
var s=await sessionValide();
if(!s||!s.user_id){retirerEnLigne();return;}
var autre=c.acheteurId===s.user_id?c.vendeurId:c.acheteurId;
if(!autre){retirerEnLigne();return;}
var r=await Donnees.presence.estEnLigne(s,autre);
if(n!==numChat) return;
if(typeof chatCourant==='undefined'||!chatCourant||chatCourant.vendeurId!==c.vendeurId||chatCourant.acheteurId!==c.acheteurId) return;
if(r&&r.status===404){impossible=true;retirerEnLigne();return;}
var oui=false;
if(r&&r.ok) oui=(await r.json())===true;
page.classList.toggle('en-ligne',oui);
}catch(e){}
}
window.majStatutChat=majStatutChat;

// Réglage « Statut en ligne » (Paramètres)
window.statutVisibleActuel=function(){return statutVisible;};
window.choisirStatutVisible=async function(choix){
var voulu=(choix==='oui');
var avant=statutVisible;
var s=await sessionValide();
if(!s||!s.user_id){if(typeof bandeau==='function') bandeau('Connectez-vous pour régler votre statut.');return;}
statutVisible=voulu;
if(typeof dessinerParametres==='function') dessinerParametres();
var ok=false;
try{var r=await Donnees.presence.definirVisible(s,voulu);ok=!!(r&&r.ok);}catch(e){}
if(!ok){
statutVisible=avant;
if(typeof dessinerParametres==='function') dessinerParametres();
if(typeof bandeau==='function') bandeau('Réglage non enregistré : réessayez.');
}
};

// On enveloppe des fonctions existantes (comme notifications.js le fait pour ouvrirChat) : on les appelle d'abord, puis on ajoute notre action.
function envelopper(nom,avant,apres){
var orig=window[nom];
if(typeof orig!=='function') return;
window[nom]=function(){
if(avant){try{avant();}catch(e){}}
var r=orig.apply(this,arguments);
if(apres) Promise.resolve(r).then(function(){try{apres();}catch(e){}},function(){});
return r;
};
}
envelopper('ouvrirChat',retirerEnLigne,function(){signal();majStatutChat();});   // j'arrive dans Messages : je me signale tout de suite
envelopper('fermerChat',retirerEnLigne,null);
envelopper('voirConversations',null,signal);

function demarrer(){
if(minuteur) return;
signal();
minuteur=setInterval(function(){signal();majStatutChat();},DELAI_MS);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'){signal();majStatutChat();}});
window.addEventListener('online',function(){signal();majStatutChat();});
}
apresAccueil(demarrer,4000);
})();
