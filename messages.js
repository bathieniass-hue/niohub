// Messagerie : une seule discussion par acheteur et par vendeur.
// Chaque message garde le produit dont il parle ; le fil affiche « À propos de … » quand le produit change.
VUES.push('conversations','chat');

let conversations=[];
let lignesListeConv=[];   // messages qui ont servi à dessiner la liste (pour la redessiner tout de suite, par exemple après un épinglage)
let origineListe='accueil';
let chatCourant=null;     // {vendeurId, acheteurId, produitId, produitNom} : produit dont on parle en ce moment
let contactsAcheteurs={}; // pour le vendeur : {user_id: {nom, telephone, photo}} des acheteurs qui lui ont écrit
let chatMoi=null;         // identifiant de la personne connectée
let chatMessages=[];
let chatOrigine='liste';  // 'liste' ou 'fiche' : où revient la flèche
let chatSignature='';
let chatTimer=null;
let envoiEnCours=false;
let chatLignes=[];            // messages du serveur pour la discussion ouverte
let dernierChargementChat=0;
const CLE_FILE='niohub_file_messages_v1';
let fileMessages=[];          // messages écrits mais pas encore envoyés (gardés même si on ferme l'appli)
try{fileMessages=JSON.parse(localStorage.getItem(CLE_FILE)||'[]')||[];}catch(e){fileMessages=[];}

function creerPagesMessagerie(){
if(!document.getElementById('conversations')){
const p=document.createElement('div');
p.id='conversations';
p.className='page';
p.style.display='none';
document.body.appendChild(p);
}
if(!document.getElementById('chat')){
const p=document.createElement('div');
p.id='chat';
p.className='page';
p.style.display='none';
p.innerHTML=vueChatPage();
document.body.appendChild(p);
const champ=document.getElementById('chat-texte');
// Sur ordinateur, Entrée envoie (Maj+Entrée = nouvelle ligne) ; sur téléphone, Entrée fait un retour à la ligne
champ.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&window.matchMedia&&matchMedia('(pointer:fine)').matches){e.preventDefault();envoyerChat();}});
champ.addEventListener('input',ajusterChampChat);
// Garde le clavier ouvert quand on touche « Envoyer »
document.getElementById('chat-envoyer').addEventListener('pointerdown',e=>e.preventDefault());
}
}

creerPagesMessagerie();

// Le champ d'écriture grandit avec le texte, jusqu'à une hauteur maximale ; au-delà, on fait défiler dedans
const HAUTEUR_MAX_SAISIE=140;
function ajusterChampChat(){
const champ=document.getElementById('chat-texte');
if(!champ) return;
const proche=window.innerHeight+window.scrollY>=document.body.scrollHeight-140;
champ.style.height='auto';
champ.style.height=Math.min(champ.scrollHeight+2,HAUTEUR_MAX_SAISIE)+'px';
const page=document.getElementById('chat');
if(page) page.classList.toggle('avec-texte',champ.value.trim()!=='');   // du texte est écrit : le micro laisse la place au bouton d'envoi
const zone=champ.closest('.chat-saisie');
if(zone) document.documentElement.style.setProperty('--saisie-h',zone.offsetHeight+'px');
if(proche) window.scrollTo(0,document.body.scrollHeight);
}

// Le clavier ne doit pas cacher la zone de saisie (iPhone surtout)
function majClavier(){
const v=window.visualViewport;
if(!v) return;
document.documentElement.style.setProperty('--clavier',Math.max(0,Math.round(window.innerHeight-v.height-v.offsetTop))+'px');
}
if(window.visualViewport){
visualViewport.addEventListener('resize',majClavier);
visualViewport.addEventListener('scroll',majClavier);
}

// ---------- Petits outils ----------
function heureMsg(iso){return new Date(iso).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});}
function memeJour(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
function jourMsg(iso){
const d=new Date(iso),auj=new Date(),hier=new Date(Date.now()-86400000);
if(memeJour(d,auj)) return 'Aujourd\'hui';
if(memeJour(d,hier)) return 'Hier';
return d.toLocaleDateString('fr-FR',{day:'numeric',month:'long'});
}
function quandMsg(iso){
const d=new Date(iso);
if(memeJour(d,new Date())) return heureMsg(iso);
if(memeJour(d,new Date(Date.now()-86400000))) return 'Hier';
return d.toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'});
}
function nomBoutiqueDe(vendeurId){
const b=boutiquesCache.find(x=>x.user_id===vendeurId);
return (b&&b.nom)||'Vendeur';
}
// La personne avec qui on discute : la boutique pour l'acheteur, le profil de l'acheteur pour le vendeur
function interlocuteur(c,moi){
if(c.acheteurId===moi){
const b=boutiquesCache.find(x=>x.user_id===c.vendeurId)||{};
return {nom:b.nom||'Vendeur',photo:b.logo||'',telephone:b.telephone||''};
}
const p=contactsAcheteurs[c.acheteurId]||{};
return {nom:p.nom||c.nomAcheteur||'Client',photo:p.photo||'',telephone:p.telephone||''};
}
// Données prêtes pour vueAvatar : fond (photo ou couleur) et initiale
function donneesAvatar(personne){
const img=urlSure(personne.photo);
return {fond:fondImage(personne.photo,'#F2B233'),initiale:img?'':(String(personne.nom||'').trim().charAt(0)||'N').toUpperCase()};
}

// Pour le vendeur : nom, téléphone et photo des acheteurs qui lui ont écrit (fonction Supabase contacts_acheteurs)
async function chargerContactsAcheteurs(s){
try{
const r=await Donnees.messages.contactsAcheteurs(s);
if(!r.ok) return;
const liste=await r.json();
const m={};
(liste||[]).forEach(p=>{if(p&&p.user_id) m[p.user_id]=p;});
contactsAcheteurs=m;
}catch(e){}
}
function boutonsContact(personne,c){
const n=chiffresTelephone(personne.telephone);
if(!telephoneValide(n)) return '';
const sujet=c&&c.produitNom?' au sujet de « '+c.produitNom+' »':'';
const texte=encodeURIComponent('Bonjour, je vous contacte depuis NioHub'+sujet+'.');
return vueBoutonsContact({tel:'tel:+221'+n,wa:'https://wa.me/221'+n+'?text='+texte});
}

function dessinerEnteteChat(){
const c=chatCourant;
if(!c) return;
const pers=interlocuteur(c,chatMoi);
document.getElementById('chat-titre').textContent=pers.nom;
document.getElementById('chat-avatar').outerHTML=vueAvatar('chat-avatar',donneesAvatar(pers),'chat-avatar');
document.getElementById('chat-actions').innerHTML=boutonsContact(pers,c);
}

function produitDe(c){
return distants.find(p=>c.produitId&&p.id===c.produitId)||distants.find(p=>p.user_id===c.vendeurId&&p.nom===c.produitNom)||null;
}
// Typographie française : pas de coupure dans « 2 000 » ni avant ? ! : ;
function typoFr(t){
return t.replace(/(\d) (?=\d{3}(\D|$))/g,'$1\u00A0').replace(/ ([?!:;»])/g,'\u00A0$1').replace(/« /g,'«\u00A0');
}

// ---------- Pastille de messages non lus (raccourci de l'accueil) ----------
function afficherBadge(n){
const b=document.getElementById('badge-messages');
if(!b) return;
b.textContent=n>=99?'99+':String(n);
b.style.display=n>0?'block':'none';
}
async function majNonLus(){
if(typeof majCompteurs==='function') return majCompteurs();
const s=await sessionValide();
if(!s||!s.user_id){afficherBadge(0);return;}
try{
const r=await Donnees.messages.nonLus(s);
if(!r.ok) return;
afficherBadge((await r.json()).length);
}catch(e){}
}
apresAccueil(majNonLus,2500);
setInterval(()=>{if(document.visibilityState==='visible'){majNonLus();assurerTempsReel();}},12000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') majNonLus();});

// ---------- Liste des conversations ----------
function grouperConversations(lignes,moi){
const map=new Map();
lignes.forEach(m=>{
const cle=m.vendeur_id+'|'+m.acheteur_id;
let c=map.get(cle);
if(!c){
// Les messages arrivent du plus récent au plus ancien : le premier donne le produit dont on parle en dernier
c={cle:cle,produitId:m.produit_id||null,produitNom:m.produit,vendeurId:m.vendeur_id,acheteurId:m.acheteur_id,dernier:m,nonLus:0,nomAcheteur:null};
map.set(cle,c);
}
if(m.expediteur_id!==moi&&!m.lu) c.nonLus++;
if(!c.nomAcheteur&&m.expediteur_id===m.acheteur_id) c.nomAcheteur=m.expediteur;
});
return Array.from(map.values());
}

async function voirConversations(){
const s=lireSession();   // la session gardée sur le téléphone suffit pour afficher la liste : le réseau n'est utilisé qu'ensuite
if(!s||!s.access_token||!s.user_id){bandeau('Connectez-vous dans Profil pour voir vos messages.');montrer('profil');return;}
if(vueCourante!=='chat'&&vueCourante!=='conversations') origineListe=(vueCourante==='boutique')?'boutique':'accueil';
const p=document.getElementById('conversations');
annulerSelectionConv();
p.innerHTML=vueConversationsPage();
montrer('conversations');
await rafraichirListe();
}
// Ancien nom, utilisé par le bouton « Messages » de la boutique
function voirMessages(){return voirConversations();}

function fermerListe(){
if(origineListe==='boutique') montrer('boutique'); else voirAccueil();
}

// Dessine la liste des conversations à partir de messages (du plus récent au plus ancien)
function dessinerListeConversations(s,lignesMsg){
const cible=document.getElementById('conv-corps');
if(!cible) return false;
chargerMasquesChat(s.user_id);
lignesListeConv=lignesMsg;
conversations=ordonnerEpingles(grouperConversations(filtrerMessagesEfface(lignesMsg),s.user_id),s.user_id);   // les discussions épinglées d'abord (selection-conversations.js)
afficherBadge(conversations.reduce((t,c)=>t+c.nonLus,0));
cible.innerHTML=vueConversationsListe(conversations.map((c,i)=>{
const pers=interlocuteur(c,s.user_id);
const d=c.dernier;
return {i:i,nonLus:c.nonLus,avatar:donneesAvatar(pers),titre:pers.nom,quand:quandMsg(d.created_at),produit:c.produitNom||'',vous:d.expediteur_id===s.user_id,apercu:d.texte,epingle:estEpingle(c.cle)};
}));
majSelectionConv();   // la sélection suit les discussions (selection-conversations.js)
return true;
}

async function rafraichirListe(){
const sl=lireSession();   // session gardée sur le téléphone : affichage immédiat, sans attendre le réseau
const zone=document.getElementById('conv-corps');
if(!sl||!sl.access_token||!sl.user_id||!zone) return;
const sp=sessionValide();   // lancée tout de suite (renouvellement du jeton si besoin), attendue seulement pour la partie réseau
let dessinee=false;
try{
// Local d'abord : la liste s'affiche tout de suite depuis le téléphone, le serveur complète ensuite
const locales=await lireConversationsLocales(sl.user_id);
if(locales.length){
restrictionsLocales(sl.user_id);   // blocages et discussions effacées gardés sur le téléphone
dessinee=dessinerListeConversations(sl,locales);
// Noms des boutiques et restrictions à jour : en arrière-plan ; la liste se redessine seulement si quelque chose a changé
sp.then(sv=>{
if(!sv||!sv.user_id) return;
return Promise.all([boutiquesCache.length?null:chargerBoutiquesCache(),chargerRestrictionsChat(sv)]);
}).then(()=>{
if(document.getElementById('conv-corps')&&vueCourante==='conversations'&&lignesListeConv) dessinerListeConversations(sl,lignesListeConv);
}).catch(()=>{});
}
const s=await sp;
if(!s||!s.user_id) return;
if(!distants.length) await chargerProduits();
const r=await Donnees.messages.toutes(s);
if(!r.ok) throw new Error(r.status);
const lignesMsg=await r.json();
await enregistrerEtConfirmer(s,lignesMsg);   // copie dans le téléphone, puis accusé de réception (étapes Local-First 1 et 4a)
await chargerRestrictionsChat(s);
const toutes=fusionnerMessages(locales,lignesMsg).reverse();   // historique du téléphone + dernières nouvelles du serveur
if(toutes.some(m=>m.vendeur_id===s.user_id)) await chargerContactsAcheteurs(s);
dessinee=dessinerListeConversations(s,toutes)||dessinee;
}catch(e){
const cible=document.getElementById('conv-corps');
if(cible&&!dessinee) cible.innerHTML=vueConversationsErreur();   // pas d'erreur si le téléphone a déjà pu afficher la liste
}
}

function ouvrirConversation(i){
const c=conversations[i];
if(!c) return;
const p=produitDe(c);
ouvrirChat({produitId:c.produitId||(p&&p.id)||null,produitNom:c.produitNom||(p&&p.nom)||'',vendeurId:c.vendeurId,acheteurId:c.acheteurId,nomAcheteur:c.nomAcheteur},'liste');
}

// ---------- Écran de discussion ----------
// Depuis la fiche produit : bouton « Message »
async function voirMessage(){
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil pour envoyer un message.');montrer('profil');return;}
if(!produitOuvert||!produitOuvert.user_id||!produitOuvert.id){bandeau('Ce produit de démonstration ne peut pas recevoir de message.');return;}
if(produitOuvert.user_id===s.user_id){bandeau('C\'est votre produit : ouvrez Messages pour répondre à vos clients.');return;}
await ouvrirChat({produitId:produitOuvert.id,produitNom:produitOuvert.nom,vendeurId:produitOuvert.user_id,acheteurId:s.user_id},'fiche');
}

async function ouvrirChat(ctx,origine){
const s=lireSession();   // la session gardée sur le téléphone suffit pour afficher la discussion : le réseau n'est utilisé qu'ensuite
if(!s||!s.access_token||!s.user_id){bandeau('Connectez-vous dans Profil pour envoyer un message.');montrer('profil');return;}
annulerSelection();
reponseChat=null;
chatMoi=s.user_id;
chatCourant=Object.assign({},ctx);
chatOrigine=origine;
chatMessages=[];
chatLignes=[];
chatSignature='';
assurerTempsReel();
restrictionsLocales(s.user_id);   // blocages et discussions effacées gardés sur le téléphone
majEtatBlocageChat();
dessinerEnteteChat();
dessinerProduitChat();
epingleAffichee=-1;
majEpinglesChat(false);   // messages épinglés de cette discussion (messages-epingles.js)
document.getElementById('chat-fil').innerHTML=vueChatVide('Chargement…');
document.getElementById('chat-erreur').textContent='';
document.getElementById('chat-texte').value='';
montrer('chat');
ajusterChampChat();
// Réseau en arrière-plan (contacts, boutiques, restrictions) : rien n'attend ici ; l'en-tête et les messages se mettent à jour à l'arrivée
const discussion=chatCourant;
const avantRestrictions=signatureRestrictions();
(async()=>{
try{
const sv=await sessionValide();
if(!sv||!sv.user_id) return;
const taches=[chargerRestrictionsChat(sv,true)];
if(ctx.vendeurId===sv.user_id&&!contactsAcheteurs[ctx.acheteurId]) taches.push(chargerContactsAcheteurs(sv));
if(!boutiquesCache.length) taches.push(chargerBoutiquesCache());
await Promise.all(taches);
if(chatCourant!==discussion) return;
majEtatBlocageChat();
dessinerEnteteChat();
dessinerProduitChat();
if(signatureRestrictions()!==avantRestrictions&&chatLignes.length){   // une discussion effacée ailleurs : on retire ses anciens messages
chatLignes=filtrerMessagesEfface(chatLignes);
chatSignature='';
recomposerChat(false);
}
}catch(e){}
})();
await chargerChat(true);
clearInterval(chatTimer);
chatTimer=setInterval(()=>{
if(vueCourante!=='chat'||document.visibilityState!=='visible'||!chatCourant) return;
if(rtOk&&Date.now()-dernierChargementChat<15000) return; // le direct fonctionne : simple vérification de temps en temps
chargerChat(false);
},2500);
}

function dessinerProduitChat(){
const c=chatCourant;
const p=produitDe(c);
const zone=document.getElementById('chat-produit');
if(!c||!zone) return;
zone.innerHTML=vueProduitChat({nom:(p&&p.nom)||c.produitNom||'Produit',prix:p?p.prix:'',ouvrable:!!(p&&p.id),fond:fondImage(urlMiniature(p&&p.photo),'#D9B26F')});
}

function voirProduitDuChat(){
const p=chatCourant&&produitDe(chatCourant);
if(p&&p.id) ouvrirParId(p.id);
}

// Toute la discussion entre cet acheteur et ce vendeur, tous produits confondus
function filtreConversation(c){
return 'acheteur_id=eq.'+c.acheteurId+'&vendeur_id=eq.'+c.vendeurId;
}

// Fusionne deux listes de messages par identifiant (la 2e, venue du serveur, l'emporte : lu, distribué, supprimé) ; résultat du plus ancien au plus récent
function fusionnerMessages(base,nouveaux){
const parId=new Map((base||[]).map(m=>[m.id,m]));
(nouveaux||[]).forEach(m=>{parId.set(m.id,m);});
return [...parId.values()].sort((x,y)=>String(x.created_at).localeCompare(String(y.created_at)));
}

function cleCacheChat(c){return 'niohub_chat_'+c.acheteurId+'_'+c.vendeurId;}
function sauverCacheChat(c){try{localStorage.setItem(cleCacheChat(c),JSON.stringify(chatLignes.slice(-60)));}catch(e){}}
function lireCacheChat(c){try{return JSON.parse(localStorage.getItem(cleCacheChat(c))||'null');}catch(e){return null;}}

// Dernier message déjà affiché dans la discussion : sert de repère à un message écrit sans connexion (voir fusionnerAttentes)
function dernierIdChat(){
const l=chatLignes&&chatLignes.length?chatLignes[chatLignes.length-1]:null;
return l?l.id:null;
}

// Place les messages en attente d'envoi (horloge) dans la discussion : chacun reste JUSTE APRÈS le message qui était
// le dernier quand il a été écrit. Un message qui arrive ensuite se place donc en dessous, jamais au-dessus.
// Sans repère (anciens messages en file) : tout en bas, comme avant. Repère introuvable : tout en bas aussi.
function fusionnerAttentes(lignes,attentes){
if(!attentes||!attentes.length) return lignes;
const res=lignes.slice();
attentes.forEach(function(a){
if(a.apres===undefined){res.push(a);return;}
let i=0;
if(a.apres!==null){
const pos=res.findIndex(function(x){return !x._attente&&String(x.id)===String(a.apres);});
i=pos<0?res.length:pos+1;
}
while(i<res.length&&res[i]._attente) i++;   // après les autres messages en attente posés au même endroit (ordre d'écriture)
res.splice(i,0,a);
});
return res;
}

function pendingPourChat(){
const c=chatCourant;
if(!c) return [];
return fileMessages.filter(q=>q.acheteur_id===c.acheteurId&&q.vendeur_id===c.vendeurId).map(q=>({id:'attente-'+q.cle,texte:q.texte,created_at:q.created_at,expediteur_id:q.expediteur_id,produit_id:q.produit_id,produit:q.produit,citation:q.citation||null,media_type:q.media_type||null,media_chemin:q.media_chemin||null,media_duree:q.media_duree||0,apres:q.apres,_attente:true}));
}
function recomposerChat(descendre){
chatMessages=fusionnerAttentes(chatLignes,pendingPourChat());
majEpinglesChat(true);   // retire les épingles dont le message a disparu
dessinerFil(descendre);
}

async function chargerChat(initial){
const c=chatCourant;
if(!c) return;
const sl=lireSession();   // session gardée sur le téléphone : la discussion s'affiche sans attendre le réseau
if(!sl||!sl.user_id) return;
chargerMasquesChat(sl.user_id);   // messages supprimés « pour moi » sur ce téléphone
if(initial){
// Local d'abord : la discussion s'affiche tout de suite depuis le téléphone, le serveur complète ensuite
const locales=filtrerMessagesEfface(await lireMessagesLocaux(sl.user_id,c.acheteurId,c.vendeurId));
if(c!==chatCourant) return;
if(locales.length){chatLignes=locales;chatSignature='';recomposerChat(true);}
else if(pendingPourChat().length) recomposerChat(true);   // messages écrits sans connexion, en attente d'envoi
}
const s=await sessionValide();
if(!s||!s.user_id) return;
try{
// Après le premier chargement, on ne demande que les messages récents (plus rapide, moins de données)
// Après le premier chargement : on relit les 40 derniers messages (nouveaux, lus, supprimés) et on les fusionne
const incremental=!initial&&chatLignes.length>0;
const r=await Donnees.messages.conversation(s,filtreConversation(c),incremental);
if(!r.ok) throw new Error(r.status);
const brutRecus=await r.json();
await enregistrerEtConfirmer(s,brutRecus);   // copie dans le téléphone, puis accusé de réception (étapes Local-First 1 et 4a)
const recus=filtrerMessagesEfface(brutRecus);
if(c!==chatCourant) return; // on a changé de conversation entre-temps
dernierChargementChat=Date.now();
chatLignes=fusionnerMessages(chatLignes,recus);   // le téléphone garde tout l'historique, le serveur met à jour
const lignes=chatLignes;
const sig=lignes.map(m=>m.id+':'+m.lu+':'+(m.distribue?1:0)+':'+(m.supprime?1:0)).join(',');
if(initial||sig!==chatSignature){
chatSignature=sig;
recomposerChat(initial);
}
if(initial) sauverCacheChat(c);
if(c.acheteurId!==s.user_id){
const a=lignes.find(m=>m.expediteur_id===c.acheteurId);
if(a&&!c.nomAcheteur){c.nomAcheteur=a.expediteur;dessinerEnteteChat();}
}
// Ouvert depuis la liste sans produit connu : on prend celui du dernier message
if(!c.produitId&&lignes.length){
const der=[...lignes].reverse().find(m=>m.produit_id);
if(der){c.produitId=der.produit_id;c.produitNom=der.produit;dessinerProduitChat();dessinerEnteteChat();}
}
if(lignes.some(m=>m.expediteur_id!==s.user_id&&!m.lu)) await marquerLus(s,c,lignes);
}catch(e){
if(initial&&c===chatCourant){
// Pas de connexion : on montre la dernière version gardée sur le téléphone, avec les messages en attente
if(!chatLignes.length){const cache=filtrerMessagesEfface(lireCacheChat(c)||[]);if(cache.length) chatLignes=cache;}   // seulement si la base du téléphone n'a rien donné
if(chatLignes.length||pendingPourChat().length) recomposerChat(true);
else document.getElementById('chat-fil').innerHTML=vueChatErreur();
}
}
}

async function marquerLus(s,c,lignes){
try{
const r=await Donnees.messages.marquerLus(s,filtreConversation(c));
if(r.ok){
lignes.forEach(m=>{if(m.expediteur_id!==s.user_id){m.lu=true;m.distribue=true;}});
enregistrerMessagesLocaux(s.user_id,lignes);   // la copie du téléphone suit (sinon la pastille réapparaîtrait un instant)
chatSignature=lignes.map(m=>m.id+':'+m.lu+':'+(m.distribue?1:0)+':'+(m.supprime?1:0)).join(',');
majNonLus();
}
}catch(e){}
}

// Coches d'un de mes messages : en attente, envoyé, distribué (arrivé sur son téléphone) ou lu
function etatMessage(m){
if(m._attente) return 'attente';
if(m.lu) return 'lu';
if(m.distribue) return 'distribue';
return 'envoye';
}

// Prévient les expéditeurs que leurs messages sont bien arrivés ici (une seule fois par message).
// À n'appeler qu'avec des messages DÉJÀ écrits dans le téléphone : voir enregistrerEtConfirmer plus bas.
const idsDistribues=new Set();
let distributionImpossible=false;   // la colonne « distribue » n'existe pas encore : on arrête d'essayer
async function signalerMessagesRecus(s,lignes){
if(distributionImpossible||!s||!s.user_id) return;
const ids=(lignes||[]).filter(m=>m&&m.id&&m.expediteur_id!==s.user_id&&!m.distribue&&!idsDistribues.has(m.id)).map(m=>m.id);
if(!ids.length) return;
ids.forEach(id=>idsDistribues.add(id));
try{
const r=await Donnees.messages.marquerDistribues(s,ids);
if(!r.ok){
ids.forEach(id=>idsDistribues.delete(id));
if(r.status===400||r.status===404) distributionImpossible=true;
}
}catch(e){ids.forEach(id=>idsDistribues.delete(id));}
}

// ---------- Accusé de réception par téléphone (étapes Local-First 4a et 5a) ----------
// Un message n'est « reçu » que lorsqu'il est ÉCRIT dans la base du téléphone (IndexedDB). Alors seulement :
// (1) on prévient le serveur (table receptions : un accusé par message et par téléphone), (2) on coche « distribué » pour l'expéditeur.
// Pour MES messages envoyés : l'accusé part seulement quand mon téléphone a enregistré l'état « lu » (sinon je pourrais ne jamais voir les coches bleues).
// Pour l'instant le serveur ne supprime encore rien : les accusés préparent la purge (étapes suivantes).
const CLE_ACKS='niohub_acks_v1';
let acksEnAttente=[];       // accusés pas encore envoyés : {uid,id} (message reçu) ou {uid,id,p:1} (mon message, déjà lu), gardés même si on ferme l'appli
try{acksEnAttente=JSON.parse(localStorage.getItem(CLE_ACKS)||'[]')||[];}catch(e){acksEnAttente=[];}
// Accusés d'un compte qui n'est ni connecté ni gardé sur ce téléphone : abandonnés (le serveur ne purge alors pas ces messages : sens sûr).
// Les accusés des comptes gardés attendent leur reconnexion (ils ne partent qu'avec la session de leur compte).
try{
const gardes=(typeof comptesGardes==='function')?comptesGardes():null;
if(gardes){
const nbAcks=acksEnAttente.length;
acksEnAttente=acksEnAttente.filter(a=>a&&a.uid&&gardes.has(a.uid));
if(acksEnAttente.length!==nbAcks) sauverAcks();
}
}catch(e){}
let acksEnCours=false;
let receptionsImpossible=false;        // la table receptions n'existe pas encore (SQL pas exécuté) : on arrête d'essayer jusqu'au prochain rechargement
let acksExpediteurImpossible=false;    // le SQL de l'étape 5a n'est pas encore exécuté : les accusés de MES messages attendent
let derniereDeclarationAppareil=0;
let rattrapageEnCours=false;
const idsNonLusTraites=new Set();
function sauverAcks(){try{localStorage.setItem(CLE_ACKS,JSON.stringify(acksEnAttente.slice(-2000)));}catch(e){}}

// Ce téléphone se déclare (ligne « appareils » + date « vu » rafraîchie au plus une fois toutes les 6 heures)
async function assurerAppareil(s,appareil){
if(Date.now()-derniereDeclarationAppareil<6*3600*1000) return;
try{
const r=await Donnees.messages.enregistrerAppareil(s,appareil);
if(r.ok||r.status===404) derniereDeclarationAppareil=Date.now();   // 404 = table absente : inutile de réessayer toutes les secondes
if(r.ok&&typeof declarerInfoAppareil==='function') declarerInfoAppareil(s,appareil);   // marque du téléphone, pour l'administrateur (appareil-info.js)
}catch(e){}
}

async function envoyerAcks(s){
if(receptionsImpossible||acksEnCours||!s||!s.user_id) return;
const appareil=idAppareilNioHub();
if(!appareil) return;
if(!acksEnAttente.some(a=>a.uid===s.user_id)) return;
acksEnCours=true;
let encore=false;
try{
await assurerAppareil(s,appareil);
for(const propre of [false,true]){
if(propre&&acksExpediteurImpossible) continue;
const lot=acksEnAttente.filter(a=>a.uid===s.user_id&&!!a.p===propre).slice(0,200).map(a=>a.id);
if(!lot.length) continue;
const r=await Donnees.messages.accuser(s,appareil,lot);
if(r.ok){
acksEnAttente=acksEnAttente.filter(a=>!(a.uid===s.user_id&&!!a.p===propre&&lot.includes(a.id)));
sauverAcks();
if(acksEnAttente.some(a=>a.uid===s.user_id&&!!a.p===propre)) encore=true;
}else if(r.status===403&&propre){
acksExpediteurImpossible=true;   // règle serveur de 5a absente : les accusés de mes messages restent en attente, aucune perte
}else if(r.status===400||r.status===403||r.status===404){
receptionsImpossible=true;       // SQL absent ou refusé : les accusés restent en attente, aucune perte
break;
}
}
}catch(e){}
finally{acksEnCours=false;}
if(encore&&!receptionsImpossible) envoyerAcks(s);   // il en reste (plus de 200) : lot suivant
}

// Écrit les messages dans le téléphone, PUIS (et seulement si l'écriture a réussi) prépare l'accusé et envoie la coche « distribué ».
// Renvoie vrai si au moins un message a bien été écrit.
async function enregistrerEtConfirmer(s,lignes){
if(!s||!s.user_id||!Array.isArray(lignes)||!lignes.length) return false;
const res=await enregistrerMessagesLocauxIds(s.user_id,lignes);
if(!res.ecrits.length) return false;   // rien n'a été écrit : ni accusé, ni coche
const ecrits=new Set(res.ecrits);
const parId=new Map(lignes.map(m=>[m.id,m]));
let ajoute=false;
const ajouter=(id,propre)=>{
if(!acksEnAttente.some(a=>a.uid===s.user_id&&a.id===id)){acksEnAttente.push(propre?{uid:s.user_id,id:id,p:1}:{uid:s.user_id,id:id});ajoute=true;}
};
res.nouveaux.forEach(id=>{const m=parId.get(id);if(m&&m.expediteur_id!==s.user_id) ajouter(id,false);});          // message reçu, enregistré pour la première fois
(res.devenusLus||[]).forEach(id=>{const m=parId.get(id);if(m&&m.expediteur_id===s.user_id) ajouter(id,true);});   // mon message, « lu » enregistré pour la première fois
if(ajoute) sauverAcks();
envoyerAcks(s);
signalerMessagesRecus(s,lignes.filter(m=>m&&ecrits.has(m.id)));
if(typeof precharcherPhotosRecues==='function') precharcherPhotosRecues(s,lignes.filter(m=>m&&ecrits.has(m.id)));   // les photos reçues sont gardées sur ce téléphone
return true;
}

// Envoie une liste d'accusés par lots de 200 : 'ok' | 'sql' (refusé : SQL absent) | 'reseau'
async function envoyerAcksParLots(s,appareil,ids){
for(let i=0;i<ids.length;i+=200){
let r;
try{r=await Donnees.messages.accuser(s,appareil,ids.slice(i,i+200));}catch(e){return 'reseau';}
if(!r.ok) return (r.status===400||r.status===403||r.status===404)?'sql':'reseau';
}
return 'ok';
}

// Rattrapage, UNE SEULE FOIS par téléphone et par compte : les anciens messages (d'avant la 4a) qui sont réellement dans la base du téléphone sont accusés.
// Un message absent de la base du téléphone n'est jamais accusé : il restera donc sur le serveur.
async function rattraperAnciensAcks(s){
if(receptionsImpossible||rattrapageEnCours||!s||!s.user_id) return;
const cle='niohub_rattrapage_acks_v1_'+s.user_id;
try{if(localStorage.getItem(cle)) return;}catch(e){return;}
const appareil=idAppareilNioHub();
if(!appareil) return;
rattrapageEnCours=true;
try{
const locales=await lireConversationsLocales(s.user_id);
const recus=locales.filter(m=>m.expediteur_id!==s.user_id).map(m=>m.id);
const miens=locales.filter(m=>m.expediteur_id===s.user_id&&m.lu===true).map(m=>m.id);
await assurerAppareil(s,appareil);
const a=await envoyerAcksParLots(s,appareil,recus);
if(a==='sql'){receptionsImpossible=true;return;}
if(a!=='ok') return;
const b=await envoyerAcksParLots(s,appareil,miens);
if(b==='sql'){acksExpediteurImpossible=true;return;}
if(b!=='ok') return;
localStorage.setItem(cle,'1');   // tout est parti : on ne le refait plus
}catch(e){}
finally{rattrapageEnCours=false;}
}

// Notifications : les messages non lus ne sont d'abord connus qu'en partie. On les télécharge en entier, on les enregistre, puis on accuse.
async function accuserNonLusRecus(s,ids){
try{
if(!s||!s.user_id) return;
const nouveaux=(ids||[]).filter(id=>id&&!idsNonLusTraites.has(id)).slice(0,99);
if(!nouveaux.length) return;
const r=await Donnees.messages.parIds(s,nouveaux);
if(!r.ok) return;
const lignes=await r.json();
if(await enregistrerEtConfirmer(s,lignes)) nouveaux.forEach(id=>idsNonLusTraites.add(id));
}catch(e){}
}

// Au démarrage, au retour du réseau et quand l'appli revient au premier plan : déclarer le téléphone, rattraper, renvoyer les accusés en attente
async function demarrerAcks(){
try{
const s=await sessionValide();
if(!s||!s.user_id||receptionsImpossible) return;
const appareil=idAppareilNioHub();
if(!appareil) return;
await assurerAppareil(s,appareil);
await rattraperAnciensAcks(s);
await envoyerAcks(s);
}catch(e){}
}
window.addEventListener('online',()=>{demarrerAcks();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') demarrerAcks();});
apresAccueil(demarrerAcks,4000);

// Le message cité dans une réponse : si l'original a été supprimé on ne montre plus son texte ; s'il n'est plus chargé, on garde la copie
function citationAffichee(m){
const ct=m.citation;
if(!ct||typeof ct!=='object') return null;
const orig=chatLignes.find(x=>String(x.id)===String(ct.id));
const supprime=!!(orig&&orig.supprime);
const moi=String(ct.de)===String(chatMoi);
return {id:(orig&&!supprime)?String(ct.id):'',auteur:moi?'Vous':interlocuteur(chatCourant,chatMoi).nom,moi:moi,texte:supprime?'Message supprimé':String(ct.texte||'')};
}

function dessinerFil(descendre){
const zone=document.getElementById('chat-fil');
if(!zone) return;
const proche=window.innerHeight+window.scrollY>=document.body.scrollHeight-140;
const lignes=[];
let jourPrec='',sujetPrec=null,auteurPrec=null;   // auteurPrec : qui a écrit le message d'avant (null = série interrompue)
chatMessages.forEach(m=>{
const j=jourMsg(m.created_at);
if(j!==jourPrec){lignes.push({type:'jour',texte:j});jourPrec=j;auteurPrec=null;}
const sujet=m.produit_id?'p'+m.produit_id:'n:'+(m.produit||'');
if(sujet!==sujetPrec&&(m.produit_id||m.produit)){
const pr=m.produit_id&&distants.find(x=>x.id===m.produit_id);
lignes.push({type:'sujet',texte:(pr&&pr.nom)||m.produit||'Produit',produitId:pr?String(m.produit_id):''});
auteurPrec=null;
}
sujetPrec=sujet;
const miens=m.expediteur_id===chatMoi;
const premier=auteurPrec!==miens;   // 1er message d'une série du même auteur : il porte la queue de bulle
auteurPrec=miens;
const cle=m._attente?String(m.id).replace('attente-',''):String(m.id);
const media=((m.media_type==='photo'||m.media_type==='vocal')&&m.media_chemin&&!m.supprime&&typeof urlPhotoPrete==='function')?{type:m.media_type,chemin:m.media_chemin,src:urlPhotoPrete(m.media_chemin),indispo:photoIndisponible(m.media_chemin),duree:Number(m.media_duree)||0}:null;   // photo ou vocal (messages-photos.js, messages-vocaux.js)
if(m.supprime&&m.media_chemin&&typeof oublierPhotosLocales==='function') oublierPhotosLocales([m.media_chemin]);   // message supprimé : sa photo quitte ce téléphone
if(m.supprime){
lignes.push({type:'supprime',miens:miens,premier:premier,heure:heureMsg(m.created_at)});
}else{
lignes.push({type:'bulle',miens:miens,premier:premier,attente:!!m._attente,actionnable:true,mid:cle,texte:media?'':typoFr(esc(m.texte)),media:media,heure:heureMsg(m.created_at),etat:miens?etatMessage(m):'',citation:citationAffichee(m)});
}
});
if(!chatMessages.length){
const moiAcheteur=chatCourant&&chatCourant.acheteurId===chatMoi;
zone.innerHTML=vueChatVide(moiAcheteur?'Écrivez votre premier message au vendeur.':'Aucun message.');
}else{
zone.innerHTML=vueFilChat(lignes);
if(typeof chargerPhotosFil==='function') chargerPhotosFil();   // charge les photos qui manquent (messages-photos.js)
if(typeof chargerVocauxFil==='function') chargerVocauxFil();   // charge les vocaux qui manquent (messages-vocaux.js)
}
accorderSelectionChat();
if(descendre||proche) window.scrollTo(0,document.body.scrollHeight);
}

// Un message que je viens d'envoyer directement, sans passer par la file d'attente (photo) : on l'ajoute au fil
function ajouterMessageEnvoye(c,ligne){
if(ligne&&c&&chatCourant&&c.acheteurId===chatCourant.acheteurId&&c.vendeurId===chatCourant.vendeurId&&!chatLignes.some(m=>m.id===ligne.id)) chatLignes.push(ligne);
chatSignature='';
if(chatCourant) recomposerChat(true);
}

async function envoyerChat(){
if(!chatCourant) return;
const champ=document.getElementById('chat-texte');
const erreur=document.getElementById('chat-erreur');
const texte=champ.value.trim();
if(!texte) return;
erreur.textContent='';
const c=chatCourant;
if(contactBloque()){erreur.textContent='Vous avez bloqué ce contact. Débloquez-le pour lui écrire.';return;}
if(!c.produitId){erreur.textContent='Cette discussion est trop ancienne pour recevoir une réponse ici. Utilisez les boutons Appel ou WhatsApp en haut.';return;}
if(!chatMoi){
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil pour envoyer un message.');montrer('profil');return;}
chatMoi=s.user_id;
}
const session=lireSession()||{};
champ.value='';
ajusterChampChat();
fileMessages.push({cle:Date.now()+'-'+Math.random().toString(36).slice(2,7),texte:texte,apres:dernierIdChat(),created_at:new Date().toISOString(),expediteur_id:chatMoi,expediteur:session.nom||'Client',produit_id:c.produitId,produit:c.produitNom||'',vendeur_id:c.vendeurId,acheteur_id:c.acheteurId,citation:reponseChat?{id:reponseChat.id,de:reponseChat.de,texte:reponseChat.texte}:null});
reponseChat=null;
majReponseChat();
sauverFile();
recomposerChat(true);
champ.focus();
viderFile();
}

function sauverFile(){try{localStorage.setItem(CLE_FILE,JSON.stringify(fileMessages));}catch(e){}}

let fileEnCours=false;
let clientIdActif=true;   // passe à faux si la colonne client_id n'existe pas encore sur le serveur
let minuteurFile=null;
function planifierFile(){clearTimeout(minuteurFile);minuteurFile=setTimeout(viderFile,4000);}

// Envoie les messages en attente, dans l'ordre. Si la connexion est mauvaise, ils restent en attente et on réessaie.
async function viderFile(){
if(fileEnCours||!fileMessages.length) return;
if(!navigator.onLine){planifierFile();return;}
fileEnCours=true;
let reessayer=false;
try{
while(fileMessages.length){
const q=fileMessages[0];
const s=await sessionValide();
if(!s||!s.user_id||s.user_id!==q.expediteur_id){reessayer=true;break;}
if(q.media_type&&!q.fichier_parti){
// Vocal (ou photo) écrit sans connexion : le fichier part d'abord, puis le message qui le désigne
const etat=typeof televerserMediaEnAttente==='function'?await televerserMediaEnAttente(s,q):'retry';
if(etat==='retry'){reessayer=true;break;}
if(etat==='refus'){
fileMessages.shift();
sauverFile();
if(typeof oublierMediaEnAttente==='function') oublierMediaEnAttente(q,s);
bandeau(q.media_type==='photo'?'Une photo n’a pas pu être envoyée.':'Un message vocal n’a pas pu être envoyé.','erreur');
if(chatCourant) recomposerChat(false);
continue;
}
q.fichier_parti=true;
sauverFile();
}
let r;
const corps=Object.assign({produit_id:q.produit_id,produit:q.produit||'',vendeur_id:q.vendeur_id,acheteur_id:q.acheteur_id,expediteur_id:q.expediteur_id,expediteur:q.expediteur||'Client',texte:q.texte},q.citation?{citation:q.citation}:{},q.media_type?{media_type:q.media_type,media_chemin:q.media_chemin,media_duree:q.media_duree}:{});   // la colonne citation n'est envoyée que pour une vraie réponse
try{
// client_id = identifiant créé sur le téléphone : le serveur refuse un second envoi du même message (voir supabase-messages-client-id.sql)
r=await Donnees.messages.envoyer(s,clientIdActif?Object.assign({client_id:q.cle},corps):corps);
if(clientIdActif&&r.status===400){clientIdActif=false;r=await Donnees.messages.envoyer(s,corps);}   // le SQL n'est pas encore exécuté : on envoie comme avant
}catch(e){reessayer=true;break;}
if(r.status===409){
// Déjà reçu par le serveur (réponse perdue lors d'un envoi précédent) : ce n'est pas une erreur, le message est bien parti
fileMessages.shift();
sauverFile();
chatSignature='';
if(chatCourant){recomposerChat(false);chargerChat(false);}
}else if(r.ok){
let ligne=null;
try{ligne=(await r.json())[0]||null;}catch(e){}
if(ligne) await enregistrerMessagesLocauxIds(s.user_id,[ligne]);   // mon message est écrit sur MON téléphone tout de suite (étape Local-First 5a)
fileMessages.shift();
sauverFile();
const c=chatCourant;
if(ligne&&c&&c.acheteurId===q.acheteur_id&&c.vendeurId===q.vendeur_id&&!chatLignes.some(m=>m.id===ligne.id)) chatLignes.push(ligne);
chatSignature='';
if(chatCourant) recomposerChat(false);
}else if(r.status>=400&&r.status<500&&r.status!==408&&r.status!==429&&r.status!==401){
// Refusé pour de bon : inutile de réessayer
fileMessages.shift();
sauverFile();
if(typeof oublierMediaEnAttente==='function') oublierMediaEnAttente(q,s);
bandeau('Un message n\'a pas pu être envoyé.','erreur');
if(chatCourant) recomposerChat(false);
}else{reessayer=true;break;}
}
}finally{
fileEnCours=false;
}
if(reessayer||fileMessages.length) planifierFile();
}
window.addEventListener('online',()=>{viderFile();assurerTempsReel();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){viderFile();assurerTempsReel();}});
apresAccueil(viderFile,3000);

function fermerChat(){
annulerSelection();
if(typeof annulerVocalChat==='function') annulerVocalChat();    // enregistrement en cours : abandonné (messages-vocaux.js)
if(typeof arreterVocalChat==='function') arreterVocalChat();    // vocal en lecture : arrêté
reponseChat=null;
fermerMenuChat();
fermerFeuilleChat();
clearInterval(chatTimer);
chatTimer=null;
chatCourant=null;
if(chatOrigine==='fiche') montrer('fiche');
else{montrer('conversations');rafraichirListe();}
}

// ---------- Messages en direct (Supabase Realtime) ----------
// Dès qu'un message arrive pour moi, on actualise tout de suite (discussion, liste, pastille).
// Si le direct n'est pas disponible, l'appli continue de vérifier toute seule toutes les quelques secondes.
let rtSocket=null;
let rtOk=false;
let rtHb=null;
let rtEssais=0;
let rtRelance=null;
let rtDeclenche=null;

function declencherMajMessages(){
clearTimeout(rtDeclenche);
rtDeclenche=setTimeout(()=>{
if(vueCourante==='chat'&&chatCourant) chargerChat(false);
majNonLus();
if(vueCourante==='conversations') rafraichirListe();
},120);
}

async function assurerTempsReel(){
if(rtSocket&&(rtSocket.readyState===0||rtSocket.readyState===1)) return;
if(typeof WebSocket==='undefined'||!navigator.onLine) return;
const s=await sessionValide();
if(!s||!s.user_id) return;
let ws;
try{ws=Donnees.messages.ouvrirTempsReel();}catch(e){return;}
rtSocket=ws;
rtOk=false;
const envoyer=(topic,event,payload,ref)=>{try{ws.send(JSON.stringify({topic:topic,event:event,payload:payload,ref:String(ref)}));}catch(e){}};
ws.onopen=()=>{
envoyer('realtime:niohub-messages','phx_join',{config:{broadcast:{ack:false,self:false},presence:{key:''},postgres_changes:[
{event:'INSERT',schema:'public',table:'messages',filter:'acheteur_id=eq.'+s.user_id},
{event:'INSERT',schema:'public',table:'messages',filter:'vendeur_id=eq.'+s.user_id},
{event:'UPDATE',schema:'public',table:'messages',filter:'acheteur_id=eq.'+s.user_id},
{event:'UPDATE',schema:'public',table:'messages',filter:'vendeur_id=eq.'+s.user_id}
]},access_token:s.access_token},1);
clearInterval(rtHb);
rtHb=setInterval(()=>envoyer('phoenix','heartbeat',{},'hb'),25000);
};
ws.onmessage=ev=>{
let m;
try{m=JSON.parse(ev.data);}catch(e){return;}
if(m.event==='phx_reply'&&m.topic==='realtime:niohub-messages'){
if(m.payload&&m.payload.status==='ok'){rtOk=true;rtEssais=0;}else rtOk=false;
}else if(m.event==='postgres_changes'){
declencherMajMessages();
}else if(m.event==='system'&&m.payload&&m.payload.status==='error'){
rtOk=false; // la table n'est pas ouverte au direct : on garde la vérification rapide
}else if(m.event==='phx_error'||m.event==='phx_close'){
rtOk=false;
}
};
ws.onclose=()=>{
rtOk=false;
clearInterval(rtHb);
if(rtSocket===ws) rtSocket=null;
rtEssais++;
clearTimeout(rtRelance);
rtRelance=setTimeout(assurerTempsReel,Math.min(30000,2000*rtEssais));
};
ws.onerror=()=>{try{ws.close();}catch(e){}};
}
apresAccueil(assurerTempsReel,3000);

// ---------- supprimer des messages : sélection ----------
// Appui long sur un message (le mien ou celui de l'autre) : il est choisi ; ensuite un simple toucher choisit ou retire d'autres messages.
// Que mes messages choisis : fenêtre « pour moi / pour tout le monde » (pour tout le monde seulement s'ils sont encore sur le serveur). Au moins un message reçu : « pour moi » seulement (effacé de ce téléphone).
// L'en-tête change (nombre de messages choisis, poubelle, flèche qui annule) : voir style.css (#chat.selection).
const selectionChat=new Map();   // messages choisis : identifiant → true si le message n'est pas encore parti
let ignorerClicChat=false;       // le toucher qui suit l'appui long ne doit pas retirer le message qu'on vient de choisir

function majSelectionChat(){
const page=document.getElementById('chat');
if(!page) return;
page.classList.toggle('selection',selectionChat.size>0);
const n=document.getElementById('chat-compte');
if(n) n.textContent=selectionChat.size?String(selectionChat.size):'';
document.querySelectorAll('#chat-fil .bulle.touchable').forEach(b=>b.classList.toggle('choisie',selectionChat.has(b.getAttribute('data-mid'))));
majBoutonEpingleChat();   // épingler ou désépingler (messages-epingles.js)
}

function basculerSelectionMessage(bulle){
const mid=bulle.getAttribute('data-mid');
if(selectionChat.has(mid)) selectionChat.delete(mid);
else selectionChat.set(mid,bulle.getAttribute('data-attente')==='1');
majSelectionChat();
}

function annulerSelection(){
selectionChat.clear();
majSelectionChat();
}

// Après chaque redessin du fil : on oublie les messages disparus et on remet la mise en valeur
function accorderSelectionChat(){
if(selectionChat.size){
const presents=new Set(Array.from(document.querySelectorAll('#chat-fil .bulle.touchable')).map(b=>b.getAttribute('data-mid')));
Array.from(selectionChat.keys()).forEach(mid=>{if(!presents.has(mid)) selectionChat.delete(mid);});
}
majSelectionChat();
}

// Le message visé par un toucher : toute la ligne compte, pas seulement la bulle.
// Toucher à côté d'un message, sur la même ligne, revient à toucher le message.
function bulleVisee(e){
const t=e.target;
if(!t||!t.closest) return null;
if(!t.closest('#chat-fil')&&t.id!=='chat') return null;   // pas l'en-tête, ni la zone d'écriture
if(t.closest('.bulle:not(.touchable)')) return null;      // message déjà supprimé : on ne peut pas le choisir
const y=e.clientY;
const bulles=document.querySelectorAll('#chat-fil .bulle.touchable');
for(let i=0;i<bulles.length;i++){
const r=bulles[i].getBoundingClientRect();
if(y>=r.top-2&&y<=r.bottom+2) return bulles[i];
}
return null;
}

(function(){
let minuteur=null,depart=null;
function annuler(){clearTimeout(minuteur);minuteur=null;depart=null;}
document.addEventListener('pointerdown',function(e){
if(e.pointerType==='mouse'&&e.button!==0) return;
annuler();
const bulle=bulleVisee(e);
if(!bulle) return;
depart={x:e.clientX,y:e.clientY};
minuteur=setTimeout(function(){
minuteur=null;
if(selectionChat.size) return;   // déjà en sélection : un simple toucher suffit
if(navigator.vibrate) navigator.vibrate(15);
basculerSelectionMessage(bulle);
ignorerClicChat=true;
setTimeout(function(){ignorerClicChat=false;},500);
},500);
});
document.addEventListener('pointermove',function(e){
if(depart&&(Math.abs(e.clientX-depart.x)>10||Math.abs(e.clientY-depart.y)>10)) annuler();
});
document.addEventListener('pointerup',annuler);
document.addEventListener('pointercancel',annuler);
document.addEventListener('contextmenu',function(e){
if(bulleVisee(e)) e.preventDefault();
});
// En sélection : toucher un de mes messages le choisit ou le retire (le dernier retiré ferme la sélection)
document.addEventListener('click',function(e){
if(!selectionChat.size||ignorerClicChat) return;
const bulle=bulleVisee(e);
if(bulle) basculerSelectionMessage(bulle);
});
})();

// « Supprimer pour moi » : les messages choisis sont cachés sur ce téléphone seulement, l'autre personne les garde.
// Ils sont aussi effacés de la base du téléphone ; leur numéro reste dans la liste des masqués pour qu'ils ne reviennent pas.
async function masquerSelectionPourMoi(choisis,dejaConfirme){
const n=choisis.length;
if(!dejaConfirme&&!(await confirmer(n>1?'Ces '+n+' messages seront supprimés seulement sur ce téléphone. Votre interlocuteur les garde.':'Ce message sera supprimé seulement sur ce téléphone. Votre interlocuteur le garde.',{titre:n>1?'Supprimer '+n+' messages pour vous ?':'Supprimer le message pour vous ?',ok:'Supprimer',danger:true}))) return;
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous pour supprimer un message.');return;}
const enAttente=new Set(choisis.filter(x=>x[1]).map(x=>x[0]));
const ids=choisis.filter(x=>!x[1]).map(x=>x[0]);
if(ids.length&&!masquerMessagesLocaux(s.user_id,ids)){bandeau('Suppression impossible sur ce téléphone.','erreur');return;}
if(ids.length) await supprimerMessagesLocaux(s.user_id,ids);
const cheminsMedias=ids.map(id=>{const m=chatLignes.find(l=>String(l.id)===String(id));return m&&m.media_chemin;}).filter(Boolean);
if(cheminsMedias.length&&typeof oublierPhotosLocales==='function') oublierPhotosLocales(cheminsMedias);   // les photos de ces messages quittent aussi ce téléphone   // effacement réel ; s'il échoue, le message reste au moins caché
if(enAttente.size){
fileMessages.filter(q=>enAttente.has(q.cle)&&q.media_chemin).forEach(q=>{if(typeof oublierMediaEnAttente==='function') oublierMediaEnAttente(q,null);});   // leur copie (vocal) quitte aussi le téléphone
fileMessages=fileMessages.filter(q=>!enAttente.has(q.cle));   // pas encore partis : on les retire de la file
sauverFile();
}
chargerMasquesChat(s.user_id);
selectionChat.clear();
majSelectionChat();
chatLignes=filtrerMessagesEfface(chatLignes);
chatSignature='';
recomposerChat(false);
if(chatCourant) sauverCacheChat(chatCourant);
}

// Vrai si tous ces messages envoyés sont encore sur le serveur (sinon « pour tout le monde » est impossible) ; faux aussi sans connexion
async function messagesEncoreSurServeur(s,ids){
try{
const r=await Donnees.messages.parIds(s,ids);
if(!r.ok) return false;
const presents=new Set((await r.json()).filter(m=>!m.supprime).map(m=>String(m.id)));
return ids.every(id=>presents.has(String(id)));
}catch(e){return false;}
}

// Un seul traitement à la fois (la vérification sur le serveur prend un instant : un deuxième toucher est ignoré)
let suppressionEnCours=false;
async function supprimerSelection(){
if(suppressionEnCours) return;
suppressionEnCours=true;
try{await supprimerSelectionChoix();}
finally{suppressionEnCours=false;}
}

async function supprimerSelectionChoix(){
if(!selectionChat.size) return;
const choisis=Array.from(selectionChat.entries());
const n=choisis.length;
// Au moins un message reçu : on ne peut pas le supprimer chez l'autre personne, donc « pour moi » seulement
const aUnRecu=choisis.some(x=>{const m=chatLignes.find(l=>String(l.id)===String(x[0]));return !!(m&&m.expediteur_id!==chatMoi);});
if(aUnRecu){await masquerSelectionPourMoi(choisis,false);return;}
const partis=choisis.filter(x=>!x[1]).map(x=>x[0]);
const enAttente=new Set(choisis.filter(x=>x[1]).map(x=>x[0]));
if(partis.length){
// Que mes messages : « pour tout le monde » seulement s'ils sont tous encore sur le serveur (sinon l'autre téléphone ne l'apprendrait jamais)
const s0=await sessionValide();
if(!s0||!s0.user_id){bandeau('Connectez-vous pour supprimer un message.');return;}
const tousPossible=await messagesEncoreSurServeur(s0,partis);
const choix=await choisirSuppression(tousPossible
?(n>1?'Ces '+n+' messages : les supprimer seulement pour vous, ou aussi pour votre interlocuteur ?':'Ce message : le supprimer seulement pour vous, ou aussi pour votre interlocuteur ?')
:('Suppression pour tout le monde impossible (message déjà retiré du serveur, ou pas de connexion). Vous pouvez supprimer seulement sur ce téléphone : votre interlocuteur '+(n>1?'les garde.':'le garde.')),
{titre:n>1?'Supprimer '+n+' messages ?':'Supprimer le message ?',tousPossible:tousPossible});
if(!choix) return;
if(choix==='moi'){await masquerSelectionPourMoi(choisis,true);return;}
}
if(enAttente.size){
// messages pas encore partis : on les retire simplement de la file d'attente
fileMessages.filter(q=>enAttente.has(q.cle)&&q.media_chemin).forEach(q=>{if(typeof oublierMediaEnAttente==='function') oublierMediaEnAttente(q,null);});   // leur copie (vocal) quitte aussi le téléphone
fileMessages=fileMessages.filter(q=>!enAttente.has(q.cle));
sauverFile();
}
let echecs=0;
if(partis.length){
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous pour supprimer un message.');return;}
for(const id of partis){
try{
const r=await Donnees.messages.supprimer(s,id);
if(!r.ok) throw new Error(r.status);
const m=chatLignes.find(x=>String(x.id)===String(id));
if(m){
const cheminMedia=m.media_chemin;
m.supprime=true;m.texte='Message supprimé';enregistrerMessagesLocaux(s.user_id,[m]);
if(cheminMedia){
Donnees.medias.supprimer(s,[cheminMedia]).catch(()=>{});   // la photo est aussi retirée du serveur
if(typeof oublierPhotosLocales==='function') oublierPhotosLocales([cheminMedia]);
}
}   // le texte disparaît aussi du téléphone
}catch(e){echecs++;}
}
}
selectionChat.clear();
majSelectionChat();
chatSignature='';
recomposerChat(false);
if(chatCourant) sauverCacheChat(chatCourant);
if(echecs) bandeau(echecs===partis.length?'Suppression impossible. Vérifiez votre connexion.':echecs+' message(s) n’ont pas pu être supprimés.','erreur');
}

// ---------- répondre à un message ----------
// Glisser un message vers la droite : une barre « Répondre à … » apparaît au-dessus du champ d'écriture ;
// le message envoyé garde une citation (colonne messages.citation, voir supabase-messages-reponses.sql).
let reponseChat=null;            // message cité : { id, de (auteur), texte }
const SEUIL_REPONSE=56;          // distance de glissement qui déclenche la réponse

function majReponseChat(){
const page=document.getElementById('chat');
if(!page) return;
page.classList.toggle('repond',!!reponseChat);
const nom=document.getElementById('chat-reponse-nom');
const texte=document.getElementById('chat-reponse-texte');
if(nom) nom.textContent=reponseChat?(String(reponseChat.de)===String(chatMoi)?'Vous':interlocuteur(chatCourant,chatMoi).nom):'';
if(texte) texte.textContent=reponseChat?reponseChat.texte:'';
ajusterChampChat();   // la barre change la hauteur de la zone d'écriture
}

function repondreAuMessage(mid){
const m=chatLignes.find(x=>String(x.id)===String(mid));
if(!m||m.supprime) return;
reponseChat={id:m.id,de:m.expediteur_id,texte:String(m.texte||'').slice(0,200)};
majReponseChat();
const champ=document.getElementById('chat-texte');
if(champ) champ.focus();
}

function annulerReponse(){
reponseChat=null;
majReponseChat();
}

// Toucher la citation dans une bulle : on retrouve le message d'origine
function allerAuMessage(id){
if(selectionChat.size) return;
const bulle=Array.from(document.querySelectorAll('#chat-fil .bulle')).find(b=>b.getAttribute('data-mid')===String(id));
if(!bulle) return;
bulle.scrollIntoView({block:'center',behavior:'smooth'});
bulle.classList.add('flash');
setTimeout(function(){bulle.classList.remove('flash');},1300);
}

(function(){
let g=null;
function fin(){
if(!g) return;
g.bulle.style.transform='';
g.bulle.classList.remove('glisse-rep','pret-rep');
g=null;
}
document.addEventListener('pointerdown',function(e){
if(e.pointerType==='mouse'&&e.button!==0) return;
fin();
if(selectionChat.size) return;
const bulle=e.target&&e.target.closest?e.target.closest('#chat-fil .bulle'):null;
if(!bulle||bulle.classList.contains('supprime')||bulle.classList.contains('attente')||!bulle.getAttribute('data-mid')) return;
g={bulle:bulle,x:e.clientX,y:e.clientY,mode:'',dx:0};
});
document.addEventListener('pointermove',function(e){
if(!g||g.mode==='vertical') return;
const dx=e.clientX-g.x,dy=e.clientY-g.y;
if(!g.mode){
if(Math.abs(dx)<8&&Math.abs(dy)<8) return;
if(dx>0&&dx>Math.abs(dy)*1.2){g.mode='horizontal';g.bulle.classList.add('glisse-rep');}
else{g.mode='vertical';return;}
}
g.dx=Math.max(0,Math.min(dx,SEUIL_REPONSE+24));
g.bulle.style.transform='translateX('+Math.round(g.dx*0.9)+'px)';
g.bulle.classList.toggle('pret-rep',g.dx>=SEUIL_REPONSE);
});
function relacher(){
if(!g) return;
const declenche=g.mode==='horizontal'&&g.dx>=SEUIL_REPONSE;
const mid=g.bulle.getAttribute('data-mid');
fin();
if(declenche){
if(navigator.vibrate) navigator.vibrate(12);
repondreAuMessage(mid);
}
}
document.addEventListener('pointerup',relacher);
document.addEventListener('pointercancel',relacher);
})();
