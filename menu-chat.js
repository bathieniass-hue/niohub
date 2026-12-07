// Menu des trois points de la discussion : voir la boutique / le profil, effacer la discussion, bloquer, signaler.
// Logique seulement. Les fenêtres : ecran-menu-chat.js. Les données : donnees-contacts.js. Les tables : supabase-menu-chat.sql.
// Sans ces tables (SQL pas encore lancé), la messagerie marche comme avant et les actions affichent un message d'erreur.

let bloquesChat=new Set();      // personnes que j'ai bloquées (identifiants)
let effaceesChat=new Map();     // « vendeur|acheteur » → date d'effacement de la discussion (texte ISO)
let restrictionsChargees=0;     // heure du dernier chargement
const CLE_RESTRICTIONS='niohub_restrictions_v1_';   // + numéro du compte : blocages et discussions effacées gardés sur ce téléphone (comme les autres petits morceaux par compte, voir compte.js)

const MOTIFS_SIGNALEMENT=[
{cle:'spam',libelle:'Spam ou publicité'},
{cle:'arnaque',libelle:'Arnaque ou fraude'},
{cle:'inapproprie',libelle:'Contenu inapproprié'},
{cle:'harcelement',libelle:'Harcèlement ou menaces'},
{cle:'autre',libelle:'Autre motif'}
];

// Charge mes blocages et mes discussions effacées (au plus une fois toutes les 30 secondes, sauf force)
async function chargerRestrictionsChat(s,force){
if(!s||!s.user_id) return;
chargerMasquesChat(s.user_id);
if(!force&&Date.now()-restrictionsChargees<30000) return;
try{
const rep=await Promise.all([Donnees.contacts.blocages(s),Donnees.contacts.effacements(s)]);
const garde=lireRestrictionsGardees(s.user_id);
if(rep[0].ok){
const l=(await rep[0].json()).map(x=>String(x.bloque_id));
bloquesChat=new Set(l);
garde.bloques=l;
}
if(rep[1].ok){
const m=new Map();
(await rep[1].json()).forEach(x=>m.set(x.vendeur_id+'|'+x.acheteur_id,x.efface_le));
effaceesChat=m;
garde.effacees=[...m.entries()];
}
ecrireRestrictionsGardees(s.user_id,garde);
}catch(e){}
restrictionsChargees=Date.now();
}

// Copie des blocages et effacements sur le téléphone : la discussion et la liste s'affichent tout de suite en respectant « effacer la discussion », sans attendre le réseau
function lireRestrictionsGardees(uid){try{return JSON.parse(localStorage.getItem(CLE_RESTRICTIONS+uid)||'null')||{};}catch(e){return {};}}
function ecrireRestrictionsGardees(uid,g){try{localStorage.setItem(CLE_RESTRICTIONS+uid,JSON.stringify(g));}catch(e){}}
// À appeler avant de dessiner depuis le téléphone ; ne fait rien si les restrictions sont déjà en mémoire
function restrictionsLocales(uid){
if(!uid||bloquesChat.size||effaceesChat.size) return;
chargerMasquesChat(uid);
const g=lireRestrictionsGardees(uid);
if(g.bloques) bloquesChat=new Set(g.bloques);
if(g.effacees) effaceesChat=new Map(g.effacees);
}
// Sert à savoir si les restrictions venues du serveur ont changé quelque chose à l'écran
function signatureRestrictions(){return JSON.stringify([[...bloquesChat].sort(),[...effaceesChat.entries()].sort()]);}

function autreDeLaDiscussion(c,moi){
return String(c.acheteurId)===String(moi)?c.vendeurId:c.acheteurId;
}

// Retire les messages d'avant l'effacement de la discussion et ceux que j'ai supprimés « pour moi » (pour moi seulement)
let masquesChat=new Set();      // numéros des messages cachés sur ce téléphone (voir donnees-messages-locales.js)
function chargerMasquesChat(uid){
try{masquesChat=(typeof lireMasquesLocaux==='function')?lireMasquesLocaux(uid):new Set();}catch(e){masquesChat=new Set();}
}
function filtrerMessagesEfface(lignes){
if(!effaceesChat.size&&!masquesChat.size) return lignes;
return lignes.filter(m=>{
if(masquesChat.size&&masquesChat.has(String(m.id))) return false;
if(!effaceesChat.size) return true;
const t=effaceesChat.get(m.vendeur_id+'|'+m.acheteur_id);
return !t||new Date(m.created_at)>new Date(t);
});
}

function contactBloque(){
return !!chatCourant&&bloquesChat.has(String(autreDeLaDiscussion(chatCourant,chatMoi)));
}

// La barre « Contact bloqué » remplace la zone d'écriture (voir style.css, #chat.bloque)
function majEtatBlocageChat(){
const page=document.getElementById('chat');
if(page) page.classList.toggle('bloque',contactBloque());
}

// ---------- le menu ----------
function ouvrirMenuChat(){
if(!chatCourant) return;
fermerMenuChat();
document.body.insertAdjacentHTML('beforeend',vueMenuChat({voir:String(chatCourant.acheteurId)===String(chatMoi)?'Voir la boutique':'Voir le profil',bloque:contactBloque()}));
const fond=document.querySelector('.menu-chat-fond');
if(fond) fond.addEventListener('click',function(e){if(e.target===fond) fermerMenuChat();});
}

function fermerMenuChat(){
document.querySelectorAll('.menu-chat-fond').forEach(x=>x.remove());
}

function fermerFeuilleChat(){
document.querySelectorAll('.feuille-chat').forEach(x=>x.remove());
}

function ouvrirFeuilleChat(html){
fermerFeuilleChat();
document.body.insertAdjacentHTML('beforeend',html);
const fond=document.querySelector('.feuille-chat');
if(fond) fond.addEventListener('click',function(e){if(e.target===fond) fermerFeuilleChat();});
}

// ---------- voir la boutique / le profil ----------
function voirContactChat(){
fermerMenuChat();
const c=chatCourant;
if(!c) return;
if(String(c.acheteurId)===String(chatMoi)){
voirVitrine(c.vendeurId);   // la flèche de la vitrine ramène à la discussion
return;
}
const pers=interlocuteur(c,chatMoi);
const n=chiffresTelephone(pers.telephone);
const ok=telephoneValide(n);
ouvrirFeuilleChat(vueProfilContact({avatar:donneesAvatar(pers),nom:pers.nom,role:'Client NioHub',tel:ok?'tel:+221'+n:'',wa:ok?'https://wa.me/221'+n:''}));
}

// ---------- effacer la discussion ----------
async function effacerDiscussion(){
fermerMenuChat();
const c=chatCourant;
if(!c) return;
if(!(await confirmer('Tous les messages de cette discussion seront retirés de votre compte. L’autre personne garde les siens.',{titre:'Effacer la discussion ?',ok:'Effacer',danger:true}))) return;
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil.');return;}
try{
const r=await Donnees.contacts.effacer(s,c.acheteurId,c.vendeurId);
if(!r.ok) throw new Error(r.status);
effaceesChat.set(c.vendeurId+'|'+c.acheteurId,String(await r.json()));
}catch(e){
bandeau('Impossible d’effacer la discussion pour le moment. Vérifiez votre connexion.','erreur');
return;
}
try{localStorage.removeItem(cleCacheChat(c));}catch(e){}
annulerSelection();
chatLignes=[];
chatSignature='';
recomposerChat(false);
bandeau('Discussion effacée');
}

// ---------- bloquer / débloquer ----------
async function appliquerBlocage(s,bloquer){
const c=chatCourant;
const autre=String(autreDeLaDiscussion(c,chatMoi));
try{
const r=bloquer?await Donnees.contacts.bloquer(s,autre):await Donnees.contacts.debloquer(s,autre);
if(!r.ok) throw new Error(r.status);
}catch(e){
bandeau(bloquer?'Impossible de bloquer ce contact pour le moment.':'Impossible de débloquer ce contact pour le moment.','erreur');
return false;
}
if(bloquer) bloquesChat.add(autre); else bloquesChat.delete(autre);
majEtatBlocageChat();
return true;
}

async function basculerBlocage(){
fermerMenuChat();
const c=chatCourant;
if(!c) return;
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil.');return;}
const nom=interlocuteur(c,chatMoi).nom;
if(contactBloque()){
if(await appliquerBlocage(s,false)) bandeau(nom+' est débloqué.');
return;
}
if(!(await confirmer('« '+nom+' » ne pourra plus vous écrire et vous ne pourrez plus lui écrire. Vos anciens messages restent visibles. Vous pourrez le débloquer à tout moment.',{titre:'Bloquer ce contact ?',ok:'Bloquer',danger:true}))) return;
if(await appliquerBlocage(s,true)) bandeau(nom+' est bloqué.');
}

// ---------- signaler ----------
function signalerContact(){
fermerMenuChat();
if(!chatCourant) return;
ouvrirFeuilleChat(vueMotifsSignalement(MOTIFS_SIGNALEMENT));
}

async function signalerMotif(cle){
const motif=MOTIFS_SIGNALEMENT.find(m=>m.cle===cle);
fermerFeuilleChat();
const c=chatCourant;
if(!motif||!c) return;
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil.');return;}
// Les derniers messages de la discussion accompagnent le signalement, pour que l'équipe puisse juger
const extrait=chatLignes.slice(-10).map(m=>({de:m.expediteur_id===chatMoi?'moi':'autre',texte:m.supprime?'':String(m.texte||'').slice(0,500),le:m.created_at}));
try{
const r=await Donnees.contacts.signaler(s,{signale_id:autreDeLaDiscussion(c,chatMoi),acheteur_id:c.acheteurId,vendeur_id:c.vendeurId,motif:motif.libelle,extrait:extrait});
if(!r.ok) throw new Error(r.status);
}catch(e){
bandeau('Impossible d’envoyer le signalement pour le moment. Réessayez plus tard.','erreur');
return;
}
bandeau('Signalement envoyé. Merci, notre équipe va l’examiner.','succes');
if(!contactBloque()&&await confirmer('Voulez-vous aussi bloquer ce contact ?',{titre:'Signalement envoyé',ok:'Bloquer',annuler:'Non merci',danger:true})){
if(await appliquerBlocage(s,true)) bandeau('Contact bloqué.');
}
}
