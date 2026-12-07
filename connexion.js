// NioHub : détection réelle de la connexion. Logique seulement.
// Le navigateur dit « en ligne » dès qu'il y a du réseau, même sans internet réel (Wi-Fi sans accès, réseau très faible).
// On vérifie donc avec une toute petite demande (version.js du site : aucune donnée Supabase consommée).
// Affichage du bandeau : ecran-connexion.js. Style : style.css (#bandeau-connexion).
// Pour les autres fichiers : connexionEnLigne() (true/false), verifierConnexion() (contrôle immédiat)
// et l'événement « niohub-connexion » (window ; event.detail.enLigne) à chaque changement.
(function(){
const DELAI_REPONSE=6000;      // sans réponse après 6 s = échec
const ECHECS_POUR_COUPURE=2;   // deux échecs de suite avant d'afficher « hors ligne » (évite les fausses alertes)
const PAUSE_NORMALE=30000;     // en ligne : un contrôle toutes les 30 s (seulement quand l'appli est visible)
const PAUSE_COUPEE=4000;       // hors ligne : on réessaie vite pour voir le retour de la connexion
const PAUSE_APRES_ECHEC=1000;  // après un premier échec : confirmation rapide
const DUREE_RETABLIE=2500;     // « Connexion rétablie » reste visible 2,5 s

let enLigne=true;
let echecs=0;
let enCours=false;
let minuteur=null;
let minuteurFermeture=null;
let minuteurRetrait=null;

function visible(){return document.visibilityState!=='hidden';}

// Vrai si le serveur du site répond (n'importe quelle réponse prouve qu'internet passe)
async function demanderReseau(){
if(navigator.onLine===false) return false;
const ctrl=(typeof AbortController!=='undefined')?new AbortController():null;
const arret=ctrl?setTimeout(function(){ctrl.abort();},DELAI_REPONSE):null;
try{
await fetch('version.js?ping='+Date.now(),{method:'HEAD',cache:'no-store',signal:ctrl?ctrl.signal:undefined});
return true;
}catch(e){return false;}
finally{if(arret) clearTimeout(arret);}
}

function planifier(delai){
clearTimeout(minuteur);
minuteur=null;
if(!visible()) return;   // appli cachée : aucun contrôle (économie de batterie et de données)
minuteur=setTimeout(controler,delai);
}

async function controler(){
clearTimeout(minuteur);
if(enCours) return;
enCours=true;
let ok=false;
try{ok=await demanderReseau();}catch(e){ok=false;}
enCours=false;
if(ok){echecs=0;changer(true);planifier(PAUSE_NORMALE);return;}
echecs++;
if(echecs>=ECHECS_POUR_COUPURE||navigator.onLine===false){changer(false);planifier(PAUSE_COUPEE);}
else planifier(PAUSE_APRES_ECHEC);
}

function changer(ok){
if(ok===enLigne) return;
enLigne=ok;
montrerBandeau(ok);
try{window.dispatchEvent(new CustomEvent('niohub-connexion',{detail:{enLigne:ok}}));}catch(e){}
}

function montrerBandeau(ok){
clearTimeout(minuteurFermeture);
clearTimeout(minuteurRetrait);
let b=document.getElementById('bandeau-connexion');
const nouveau=!b;
if(nouveau){b=vueBandeauConnexion();document.body.appendChild(b);}
b.classList.toggle('cx-ok',ok);
b.classList.toggle('cx-hors',!ok);
b.innerHTML=vueContenuConnexion(ok?'ok':'hors');
// Le navigateur dessine d'abord l'état fermé, puis la barre glisse depuis le haut
if(nouveau) requestAnimationFrame(function(){requestAnimationFrame(function(){b.classList.add('ouvert');});});
else b.classList.add('ouvert');
// « Connexion rétablie » se montre un court instant, puis le bandeau se ferme
if(ok) minuteurFermeture=setTimeout(fermerBandeau,DUREE_RETABLIE);
}

function fermerBandeau(){
const b=document.getElementById('bandeau-connexion');
if(!b) return;
b.classList.remove('ouvert');
minuteurRetrait=setTimeout(function(){if(b.parentNode&&!b.classList.contains('ouvert')) b.remove();},400);
}

window.addEventListener('offline',function(){echecs=ECHECS_POUR_COUPURE;changer(false);planifier(PAUSE_COUPEE);});
window.addEventListener('online',function(){echecs=0;controler();});   // « online » ne prouve rien : on vérifie vraiment
document.addEventListener('visibilitychange',function(){
if(visible()) controler(); else {clearTimeout(minuteur);minuteur=null;}
});

window.connexionEnLigne=function(){return enLigne;};
window.verifierConnexion=controler;

// Démarrage : coupure déjà connue = bandeau tout de suite ; sinon premier contrôle après le chargement de l'accueil
if(navigator.onLine===false){changer(false);planifier(PAUSE_COUPEE);}
else planifier(2500);
})();
