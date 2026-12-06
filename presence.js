// NioHub : présence « en ligne » (logique seule, aucun HTML : l'affichage est dans ecran-messages.js / ecran-parametres.js + style.css).
// - Un signal de vie part toutes les 60 secondes quand l'appli est visible et utilisée (fonction serveur signaler_presence).
//   « En ligne » = signal reçu depuis moins de 150 secondes. L'administrateur voit la présence dans toute l'appli (voir admin.js).
// - Entre utilisateurs : « en ligne » dans l'en-tête du chat seulement si l'autre est dans la section Messages, qu'on a déjà échangé des messages,
//   qu'aucun blocage n'existe et que les deux ont gardé leur statut visible (tout est vérifié par le serveur : statut_en_ligne).
// - Aucun toucher pendant 2 minutes : « hors ligne » puis pause ; le premier toucher relance (économise la base et le forfait).
// - Quand l'appli passe en arrière-plan ou se ferme, un signal « hors ligne » part aussitôt (fonction serveur signaler_hors_ligne) ;
//   sans lui (batterie vide, réseau coupé), le serveur considère la personne hors ligne après 150 secondes.
// - Entrer dans Messages ou en sortir envoie un signal tout de suite (enveloppe de montrer()).
// - Le serveur cumule aussi le temps passé en ligne, par jour (table presence_jours, lisible par l'administrateur seulement).
// - Le réglage « Statut en ligne » (Paramètres) est gardé sur le serveur, par compte.
// L'en-tête change seulement par la classe « en-ligne » sur #chat (style.css).
(function(){
var DELAI_MS=60000;        // signal de vie (60 s : le serveur garde « en ligne » 150 s)
var DELAI_CHAT_MS=15000;   // vérification de l'autre personne (simple lecture) quand une discussion est ouverte
var minuteur=null;
var minuteurChat=null;
var enPause=false;        // inactif depuis plus de 2 minutes : plus aucun signal jusqu'au prochain toucher
var derniereActivite=Date.now();
var INACTIF_MS=120000;
var parti=false;          // le signal « hors ligne » est déjà parti (remis à faux dès qu'un signal de vie réussit)
var enCours=false;
var relancer=false;
var impossible=false;     // les fonctions serveur n'existent pas (SQL pas exécuté) : on arrête jusqu'au prochain rechargement
var statutVisible=true;   // mon réglage (renvoyé par le serveur à chaque signal)
var numChat=0;            // la réponse la plus récente seule compte

function dansMessages(){
return typeof vueCourante!=='undefined'&&(vueCourante==='chat'||vueCourante==='conversations');
}

async function signal(){
if(impossible||enPause) return;
if(enCours){relancer=true;return;}
if(document.visibilityState!=='visible'||!navigator.onLine) return;
enCours=true;
try{
var s=await sessionValide();
if(!s||!s.user_id) return;
var r=await Donnees.presence.signaler(s,dansMessages());
if(r&&r.status===404) impossible=true;
else if(r&&r.ok){parti=false;var v=await r.json();if(typeof v==='boolean') statutVisible=v;}
}catch(e){}
finally{
enCours=false;
if(relancer){relancer=false;setTimeout(signal,0);}
}
}
window.signalerPresence=signal;

// Je quitte : on utilise la session déjà en mémoire (pas d'attente possible à la fermeture). Si elle est périmée, le délai de 150 s fait le travail.
function envoyerHorsLigne(){
if(parti||impossible) return;
try{
var s=typeof lireSession==='function'?lireSession():null;
if(!s||!s.access_token||!s.user_id) return;
if(s.expires_at&&s.expires_at-5<Date.now()/1000) return;
parti=true;
var p=Donnees.presence.horsLigne(s);
if(p&&p.catch) p.catch(function(){});
retirerEnLigne();
}catch(e){}
}
window.envoyerHorsLignePresence=envoyerHorsLigne;

function retirerEnLigne(){
var page=document.getElementById('chat');
if(page) page.classList.remove('en-ligne');
}

// L'autre personne de la discussion ouverte est-elle en ligne dans Messages ?
async function majStatutChat(){
var page=document.getElementById('chat');
if(!page) return;
if(typeof vueCourante==='undefined'||vueCourante!=='chat'||typeof chatCourant==='undefined'||!chatCourant||impossible){retirerEnLigne();return;}
if(enPause||document.visibilityState!=='visible'||!navigator.onLine) return;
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
envelopper('ouvrirChat',retirerEnLigne,majStatutChat);
envelopper('fermerChat',retirerEnLigne,null);
// Entrer dans Messages ou en sortir : signal tout de suite (« dans Messages » ne traîne plus). montrer() change l'écran affiché (app.js).
var etaitDansMessages=false;
envelopper('montrer',function(){etaitDansMessages=dansMessages();},function(){if(dansMessages()!==etaitDansMessages) signal();});

// Inactivité : aucun toucher pendant 2 minutes -> « hors ligne » et plus aucun signal ; le premier toucher relance tout.
function activite(){
derniereActivite=Date.now();
if(enPause){enPause=false;signal();majStatutChat();}
}
function verifierInactivite(){   // vérification locale, aucune requête
if(enPause||document.visibilityState!=='visible') return;
if(Date.now()-derniereActivite>INACTIF_MS){enPause=true;envoyerHorsLigne();}
}

function demarrer(){
if(minuteur) return;
['touchstart','pointerdown','keydown','scroll','click'].forEach(function(n){document.addEventListener(n,activite,{passive:true,capture:true});});
setInterval(verifierInactivite,20000);
signal();
minuteur=setInterval(signal,DELAI_MS);
minuteurChat=setInterval(majStatutChat,DELAI_CHAT_MS);   // ne fait rien (aucune requête) hors d'une discussion ouverte
document.addEventListener('visibilitychange',function(){
if(document.visibilityState==='hidden') envoyerHorsLigne();
else{enPause=false;derniereActivite=Date.now();signal();majStatutChat();}
});
window.addEventListener('pagehide',envoyerHorsLigne);
window.addEventListener('online',function(){signal();majStatutChat();});
// (le signal de vie ne part plus tant que l'appli est en pause d'inactivité)
}
apresAccueil(demarrer,4000);
})();
