// Photos dans les messages (étape 6a) : envoi, affichage, copie sur le téléphone.
// Logique seulement : les éléments à l'écran sont dans ecran-messages.js, les échanges dans donnees-medias.js.
// S'appuie sur messages.js (chatCourant, chatLignes, dessinerFil, …) : chargé après lui.
const TAILLE_MAX_PHOTO=750000;      // octets (le serveur refuse au-delà de 800 000)
const urlsPhotos=new Map();         // chemin → adresse blob: prête pour <img> (valable tant que l'appli est ouverte)
const echecsPhotos=new Map();       // chemin → heure du dernier échec de téléchargement (on réessaie après 20 s)
const chargementsPhotos=new Map();  // chemin → téléchargement en cours (évite de télécharger deux fois)
const indisponiblesPhotos=new Set();// photos qui n'existent plus sur le serveur et pas sur ce téléphone
const oubliees=new Set();           // photos déjà retirées de ce téléphone (message supprimé)
let envoiPhotoEnCours=false;

function urlPhotoPrete(chemin){return urlsPhotos.get(chemin)||'';}
function photoIndisponible(chemin){return indisponiblesPhotos.has(chemin);}

// ---------- envoi ----------
function choisirPhotoChat(){
if(!chatCourant||envoiPhotoEnCours) return;
const f=document.getElementById('chat-photo-fichier');
if(f) f.click();
}
document.addEventListener('change',function(e){
const t=e.target;
if(!t||t.id!=='chat-photo-fichier') return;
const fichier=t.files&&t.files[0];
t.value='';   // permet de rechoisir la même photo
if(fichier) envoyerPhotoChat(fichier);
});

function marquerEnvoiPhoto(actif){
const b=document.getElementById('chat-photo-btn');
if(!b) return;
b.classList.toggle('occupe',!!actif);
b.disabled=!!actif;
}

// Réduit la photo jusqu'à tenir sous la limite ; null si impossible
async function preparerPhoto(fichier){
const img=await chargerImageDepuis(fichier);
const essais=[[1280,0.8],[1280,0.65],[1024,0.6],[800,0.55],[640,0.5]];
for(const e of essais){
const blob=await reduireImage(img,e[0],e[1]);
if(blob&&blob.size<=TAILLE_MAX_PHOTO) return blob;
}
return null;
}

// Envoi direct (avec connexion) : le fichier part d'abord, puis le message « 📷 Photo » qui le désigne
async function envoyerPhotoChat(fichier){
if(!chatCourant||envoiPhotoEnCours) return;
const erreur=document.getElementById('chat-erreur');
const c=chatCourant;
if(erreur) erreur.textContent='';
if(contactBloque()){if(erreur) erreur.textContent='Vous avez bloqué ce contact. Débloquez-le pour lui écrire.';return;}
if(!c.produitId){if(erreur) erreur.textContent='Cette discussion est trop ancienne pour recevoir une réponse ici. Utilisez les boutons Appel ou WhatsApp en haut.';return;}
if(!/^image\//.test(fichier.type||'')){if(erreur) erreur.textContent='Ce fichier n’est pas une image.';return;}
if(!reseauOk()){   // pas de connexion : la photo est gardée sur le téléphone et part au retour du réseau (étape 4.3)
envoiPhotoEnCours=true;
marquerEnvoiPhoto(true);
try{await mettrePhotoEnAttente(c,fichier);}
finally{envoiPhotoEnCours=false;marquerEnvoiPhoto(false);}
return;
}
envoiPhotoEnCours=true;
marquerEnvoiPhoto(true);
let chemin=null,fichierParti=false,insertionTentee=false;
try{
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil pour envoyer une photo.');montrer('profil');return;}
const blob=await preparerPhoto(fichier);
if(!blob){bandeau('Cette photo est illisible ou trop lourde.','erreur');return;}
const cle=Date.now()+'-'+Math.random().toString(36).slice(2,7);
chemin=c.vendeurId+'/'+c.acheteurId+'/'+cle+'.jpg';
const up=await Donnees.medias.envoyer(s,chemin,blob);
if(!up.ok){bandeau('La photo n’a pas pu être envoyée. Réessayez.','erreur');return;}
fichierParti=true;
const session=lireSession()||{};
const corps={produit_id:c.produitId,produit:c.produitNom||'',vendeur_id:c.vendeurId,acheteur_id:c.acheteurId,expediteur_id:s.user_id,expediteur:session.nom||'Client',texte:'📷 Photo',media_type:'photo',media_chemin:chemin};
if(reponseChat) corps.citation={id:reponseChat.id,de:reponseChat.de,texte:reponseChat.texte};
insertionTentee=true;
let r=await Donnees.messages.envoyer(s,Object.assign({client_id:cle},corps));
if(r.status===400) r=await Donnees.messages.envoyer(s,corps);   // la colonne client_id n'existe peut-être pas : on envoie sans
if(!r.ok){
// Refus certain du serveur : le fichier ne sert à rien
fichierParti=false;
Donnees.medias.supprimer(s,[chemin]).catch(()=>{});
bandeau('La photo n’a pas pu être envoyée. Réessayez.','erreur');
return;
}
let ligne=null;
try{ligne=(await r.json())[0]||null;}catch(e){}
fichierParti=false;   // le message existe : le fichier est utilisé
if(ligne){
await ecrireMediaLocal(s.user_id,chemin,blob);                      // ma copie est gardée sur MON téléphone tout de suite
urlsPhotos.set(chemin,URL.createObjectURL(blob));
await enregistrerMessagesLocauxIds(s.user_id,[ligne]);
}
annulerReponse();
ajouterMessageEnvoye(c,ligne);
}catch(e){
if(chemin&&fichierParti&&!insertionTentee){
// Le fichier est parti mais le message n'a jamais été tenté : on nettoie
try{const s2=await sessionValide();if(s2) Donnees.medias.supprimer(s2,[chemin]).catch(()=>{});}catch(e2){}
}
bandeau('La photo n’a pas pu être envoyée. Vérifiez votre connexion.','erreur');
}finally{
envoiPhotoEnCours=false;
marquerEnvoiPhoto(false);
}
}

// ---------- affichage ----------
// Met l'adresse de la photo sur les images du fil qui n'en ont pas encore
function appliquerUrlsPhotos(){
const proche=window.innerHeight+window.scrollY>=document.body.scrollHeight-140;
document.querySelectorAll('#chat-fil img[data-media]').forEach(img=>{
const chemin=img.getAttribute('data-media');
const bloc=img.closest('.bulle-photo');
if(img.getAttribute('src')){if(bloc) bloc.classList.add('prete');return;}
const u=urlsPhotos.get(chemin);
if(u){
img.onload=()=>{if(proche) window.scrollTo(0,document.body.scrollHeight);};
img.src=u;
if(bloc) bloc.classList.add('prete');
}else if(indisponiblesPhotos.has(chemin)&&bloc){
const e=bloc.querySelector('.bulle-photo-etat');
if(e) e.textContent='Photo indisponible';
}
});
}

// Télécharge (si besoin) la photo et la garde sur ce téléphone ; renvoie l'adresse prête pour <img> ou ''
function obtenirPhoto(s,chemin){
if(urlsPhotos.has(chemin)) return Promise.resolve(urlsPhotos.get(chemin));
if(chargementsPhotos.has(chemin)) return chargementsPhotos.get(chemin);
const dernier=echecsPhotos.get(chemin);
if(dernier&&Date.now()-dernier<20000) return Promise.resolve('');
const p=(async()=>{
try{
let blob=await lireMediaLocal(s.user_id,chemin);
if(!blob){
const r=await Donnees.medias.telecharger(s,chemin);
if(!r.ok){
echecsPhotos.set(chemin,Date.now());
if(r.status===400||r.status===404) indisponiblesPhotos.add(chemin);   // n'existe plus sur le serveur
return '';
}
blob=await r.blob();
if(!blob||!blob.size){echecsPhotos.set(chemin,Date.now());return '';}
const gardee=await ecrireMediaLocal(s.user_id,chemin,blob);
if(gardee) noterMediaEnregistre(s.user_id,chemin);   // copie bien écrite sur ce téléphone : on le signalera au serveur
}
const url=URL.createObjectURL(blob);
urlsPhotos.set(chemin,url);
return url;
}catch(e){
echecsPhotos.set(chemin,Date.now());
return '';
}finally{
chargementsPhotos.delete(chemin);
}
})();
chargementsPhotos.set(chemin,p);
return p;
}

// ---------- signal « média bien enregistré sur ce téléphone » ----------
// Le serveur garde un média jusqu'à ce que le destinataire dise qu'il l'a bien enregistré (alors suppression après 7 jours),
// ou 30 jours au plus. Les chemins à signaler attendent dans localStorage (par compte) : sans connexion, on réessaie plus tard.
// Les médias que j'ai envoyés moi-même sont ignorés par le serveur (seul le destinataire peut signaler).
const CLE_SIGNAUX_MEDIAS='niohub_media_signaux_v1_';   // + numéro du compte
let signauxMediasEnCours=false;
let minuteurSignauxMedias=null;
function lireSignauxMedias(uid){
try{const l=JSON.parse(localStorage.getItem(CLE_SIGNAUX_MEDIAS+uid)||'[]');return Array.isArray(l)?l:[];}catch(e){return [];}
}
function ecrireSignauxMedias(uid,liste){
try{
if(liste.length) localStorage.setItem(CLE_SIGNAUX_MEDIAS+uid,JSON.stringify(liste));
else localStorage.removeItem(CLE_SIGNAUX_MEDIAS+uid);
}catch(e){}
}
function noterMediaEnregistre(uid,chemin){
if(!uid||!chemin) return;
const l=lireSignauxMedias(uid);
if(!l.includes(chemin)){l.push(chemin);ecrireSignauxMedias(uid,l.slice(-300));}
clearTimeout(minuteurSignauxMedias);
minuteurSignauxMedias=setTimeout(envoyerSignauxMedias,1500);   // on regroupe les médias qui arrivent ensemble
}
async function envoyerSignauxMedias(){
if(signauxMediasEnCours) return;
signauxMediasEnCours=true;
try{
const s=await sessionValide();
if(!s||!s.user_id) return;
let l=lireSignauxMedias(s.user_id);
while(l.length){
const lot=l.slice(0,50);
const r=await Donnees.medias.signalerEnregistres(s,lot);
if(!r.ok) return;   // pas de connexion ou erreur : ils restent en attente
l=lireSignauxMedias(s.user_id).filter(c=>!lot.includes(c));
ecrireSignauxMedias(s.user_id,l);
}
}catch(e){}
finally{signauxMediasEnCours=false;}
}
window.addEventListener('online',()=>{envoyerSignauxMedias();});

// Après chaque dessin du fil : on charge les photos qui manquent
async function chargerPhotosFil(){
if(typeof chargerAttentesLocales==='function') await chargerAttentesLocales();   // les photos en attente sont relues depuis la copie du téléphone
appliquerUrlsPhotos();
const manquantes=Array.from(new Set(Array.from(document.querySelectorAll('#chat-fil img[data-media]')).filter(i=>!i.getAttribute('src')).map(i=>i.getAttribute('data-media'))));
if(!manquantes.length) return;
const s=await sessionValide();
if(!s||!s.user_id) return;
for(const chemin of manquantes){
if(indisponiblesPhotos.has(chemin)) continue;
await obtenirPhoto(s,chemin);
appliquerUrlsPhotos();
}
}
window.addEventListener('online',()=>{echecsPhotos.clear();if(document.getElementById('chat-fil')) chargerPhotosFil();});

// Photos et vocaux reçus : on les garde sur le téléphone dès l'arrivée du message, discussion ouverte ou non (Local-First)
async function precharcherPhotosRecues(s,lignes){
try{
const limite=Date.now()-14*24*3600*1000;
const liste=(lignes||[]).filter(m=>m&&(m.media_type==='photo'||m.media_type==='vocal')&&m.media_chemin&&!m.supprime&&m.expediteur_id!==s.user_id&&new Date(m.created_at).getTime()>limite).slice(0,20);
for(const m of liste){
await obtenirPhoto(s,m.media_chemin);
// Copie déjà présente sur ce téléphone mais le serveur ne le sait pas encore : on le signale
if(m.media_enregistre!==true&&await lireMediaLocal(s.user_id,m.media_chemin)) noterMediaEnregistre(s.user_id,m.media_chemin);
}
if(document.getElementById('chat-fil')) appliquerUrlsPhotos();
}catch(e){}
envoyerSignauxMedias();   // envoie aussi ceux qui attendaient (hors connexion)
}

// Message supprimé (pour tout le monde) ou masqué (pour moi) : la copie de la photo est effacée de ce téléphone
async function oublierPhotosLocales(chemins){
const liste=(chemins||[]).filter(c=>c&&!oubliees.has(c));
if(!liste.length) return;
liste.forEach(c=>{
oubliees.add(c);
const u=urlsPhotos.get(c);
if(u){try{URL.revokeObjectURL(u);}catch(e){}urlsPhotos.delete(c);}
});
try{
const uid=chatMoi||(lireSession()||{}).user_id;
if(uid) await supprimerMediasLocaux(uid,liste);
}catch(e){}
}

// ---------- agrandir ----------
function voirPhotoChat(mid){
if(selectionChat.size||ignorerClicChat) return;   // en sélection, un toucher choisit le message
const m=chatLignes.find(x=>String(x.id)===String(mid))||pendingPourChat().find(x=>x.id==='attente-'+String(mid));   // une photo encore en attente d'envoi peut aussi être agrandie
if(!m||!m.media_chemin) return;
const u=urlsPhotos.get(m.media_chemin);
if(!u){bandeau('La photo se charge, patientez un instant.');return;}
fermerPhotoChat();
document.body.insertAdjacentHTML('beforeend',vueVisionneusePhoto(u));
document.addEventListener('keydown',toucheVisionneuse);
}
function fermerPhotoChat(){
const v=document.getElementById('visionneuse');
if(v) v.remove();
document.removeEventListener('keydown',toucheVisionneuse);
}
function toucheVisionneuse(e){if(e.key==='Escape') fermerPhotoChat();}

// ---------- photos en attente d'envoi (étape 4.3 du mode hors ligne) ----------
// Même principe que les vocaux (messages-vocaux.js) : la photo réduite est gardée dans niohub_medias sous son chemin final,
// une ligne est ajoutée à fileMessages, et viderFile() (messages.js) envoie le fichier puis le message au retour du réseau.
async function mettrePhotoEnAttente(c,fichier){
const session=lireSession()||{};
const uid=chatMoi||session.user_id;
if(!uid){bandeau('Connectez-vous dans Profil pour envoyer une photo.');montrer('profil');return;}
let blob=null;
try{blob=await preparerPhoto(fichier);}catch(e){blob=null;}
if(!blob){bandeau('Cette photo est illisible ou trop lourde.','erreur');return;}
const cle=Date.now()+'-'+Math.random().toString(36).slice(2,7);
const chemin=c.vendeurId+'/'+c.acheteurId+'/'+cle+'.jpg';
if(!(await ecrireMediaLocal(uid,chemin,blob))){bandeau('Ce téléphone n’a pas pu garder la photo : réessayez.','erreur');return;}   // rien n'est mis en file si la copie n'est pas sûre
urlsPhotos.set(chemin,URL.createObjectURL(blob));
fileMessages.push({cle:cle,texte:'📷 Photo',apres:dernierIdChat(),created_at:new Date().toISOString(),expediteur_id:uid,expediteur:session.nom||'Client',produit_id:c.produitId,produit:c.produitNom||'',vendeur_id:c.vendeurId,acheteur_id:c.acheteurId,citation:reponseChat?{id:reponseChat.id,de:reponseChat.de,texte:reponseChat.texte}:null,media_type:'photo',media_chemin:chemin,media_mime:'image/jpeg'});
sauverFile();
annulerReponse();
recomposerChat(true);
bandeau('Pas de connexion : la photo partira dès que le réseau sera revenu.');
viderFile();
}
