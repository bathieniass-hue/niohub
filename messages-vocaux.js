// Messages vocaux (étape 6b) : enregistrement, envoi, lecture.
// Logique seulement : les éléments à l'écran sont dans ecran-messages.js, les échanges dans donnees-medias.js.
// Réutilise le téléchargement et la copie locale de messages-photos.js (obtenirPhoto, urlPhotoPrete…, valables pour tout média).
// S'appuie sur messages.js et messages-photos.js : chargé après eux.
const DUREE_MAX_VOCAL=120;          // secondes
const TAILLE_MAX_VOCAL=950000;      // octets (le serveur refuse au-delà de 1 000 000)
const EXTENSIONS_VOCAL={'audio/webm':'webm','audio/mp4':'m4a','audio/ogg':'ogg','audio/mpeg':'mp3'};
let enregVocal=null;                // enregistrement en cours : { recorder, flux, morceaux, debut, minuteur, action, chat }
let envoiVocalEnCours=false;
let lecteurVocal=null;              // vocal en lecture : { mid, audio }

// ---------- enregistrement ----------
function choisirTypeAudio(){
const candidats=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'];
if(!window.MediaRecorder||typeof MediaRecorder.isTypeSupported!=='function') return '';
for(const t of candidats){try{if(MediaRecorder.isTypeSupported(t)) return t;}catch(e){}}
return '';
}

function afficherEnregistrement(actif){
const page=document.getElementById('chat');
if(page) page.classList.toggle('enregistre',!!actif);
if(page&&!actif) page.classList.remove('maintien');   // mode « appui long » terminé
const t=document.getElementById('chat-vocal-temps');
if(t) t.textContent='0:00';
const aide=document.querySelector('#chat .vocal-texte');
if(aide) aide.textContent='Enregistrement…';
const zone=document.querySelector('#chat .chat-saisie');
if(zone) document.documentElement.style.setProperty('--saisie-h',zone.offsetHeight+'px');
}

function marquerEnvoiVocal(actif){
const b=document.getElementById('chat-micro-btn');
if(!b) return;
b.classList.toggle('occupe',!!actif);
b.disabled=!!actif;
}

async function demarrerVocalChat(){
if(!chatCourant||enregVocal||envoiVocalEnCours) return;
const erreur=document.getElementById('chat-erreur');
const c=chatCourant;
if(erreur) erreur.textContent='';
if(contactBloque()){if(erreur) erreur.textContent='Vous avez bloqué ce contact. Débloquez-le pour lui écrire.';return;}
if(!c.produitId){if(erreur) erreur.textContent='Cette discussion est trop ancienne pour recevoir une réponse ici. Utilisez les boutons Appel ou WhatsApp en haut.';return;}
if(!window.MediaRecorder||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){if(erreur) erreur.textContent='Les messages vocaux ne sont pas pris en charge sur ce téléphone.';return;}
let flux;
try{
flux=await navigator.mediaDevices.getUserMedia({audio:true});
}catch(e){
if(erreur) erreur.textContent=(e&&(e.name==='NotAllowedError'||e.name==='SecurityError'))?'Micro refusé : autorisez le micro pour NioHub dans les réglages du téléphone.':'Micro introuvable ou indisponible.';
return;
}
if(!chatCourant||enregVocal){flux.getTracks().forEach(t=>t.stop());return;}   // la discussion a changé pendant la demande d'autorisation
const type=choisirTypeAudio();
let recorder=null;
try{recorder=new MediaRecorder(flux,Object.assign(type?{mimeType:type}:{},{audioBitsPerSecond:24000}));}
catch(e){try{recorder=new MediaRecorder(flux);}catch(e2){recorder=null;}}
if(!recorder){
flux.getTracks().forEach(t=>t.stop());
if(erreur) erreur.textContent='Les messages vocaux ne sont pas pris en charge sur ce téléphone.';
return;
}
const etat={recorder:recorder,flux:flux,morceaux:[],debut:Date.now(),minuteur:null,action:null,chat:c};
enregVocal=etat;
recorder.ondataavailable=e=>{if(e.data&&e.data.size) etat.morceaux.push(e.data);};
recorder.onstop=()=>terminerEnregistrement(etat);
recorder.onerror=()=>{if(!etat.action) etat.action='interrompu';try{recorder.stop();}catch(e){terminerEnregistrement(etat);}};
try{recorder.start(1000);}
catch(e){enregVocal=null;flux.getTracks().forEach(t=>t.stop());if(erreur) erreur.textContent='Impossible de démarrer l’enregistrement.';return;}
afficherEnregistrement(true);
etat.minuteur=setInterval(()=>tickVocal(etat),250);
}

function tickVocal(etat){
const s=Math.floor((Date.now()-etat.debut)/1000);
const t=document.getElementById('chat-vocal-temps');
if(t) t.textContent=dureeVocalTexte(s);
if(s>=DUREE_MAX_VOCAL&&!etat.action){
bandeau('Durée maximale atteinte (2 minutes) : le vocal est envoyé.');
envoyerVocalChat();
}
}

function envoyerVocalChat(){
const e=enregVocal;
if(!e||e.action) return;
if(Date.now()-e.debut<1000){annulerVocalChat();bandeau('Vocal trop court : parlez un peu plus longtemps.');return;}
e.action='envoyer';
try{e.recorder.stop();}catch(x){terminerEnregistrement(e);}
}

function annulerVocalChat(){
const e=enregVocal;
if(!e) return;
e.action='annuler';
try{e.recorder.stop();}catch(x){terminerEnregistrement(e);}
}

function terminerEnregistrement(etat){
if(etat.fini) return;
etat.fini=true;
clearInterval(etat.minuteur);
try{etat.flux.getTracks().forEach(t=>t.stop());}catch(e){}
if(enregVocal===etat) enregVocal=null;
afficherEnregistrement(false);
if(etat.action==='envoyer'){
const duree=Math.min(DUREE_MAX_VOCAL,Math.max(1,Math.round((Date.now()-etat.debut)/1000)));
const type=etat.recorder.mimeType||(etat.morceaux[0]&&etat.morceaux[0].type)||'';
const blob=new Blob(etat.morceaux,{type:type});
if(!blob.size){bandeau('Enregistrement vide.','erreur');return;}
publierVocal(etat.chat,blob,duree);
}else if(etat.action!=='annuler'){
bandeau('Enregistrement interrompu.','erreur');
}
}

// Envoi direct (avec connexion) : le fichier part d'abord, puis le message « 🎤 Message vocal » qui le désigne
async function publierVocal(c,blob,duree){
if(envoiVocalEnCours) return;
envoiVocalEnCours=true;
marquerEnvoiVocal(true);
let chemin=null,fichierParti=false,insertionTentee=false;
try{
const base=String(blob.type||'').split(';')[0];
const ext=EXTENSIONS_VOCAL[base];
if(!ext){bandeau('Ce téléphone enregistre dans un format que NioHub ne gère pas encore.','erreur');return;}
if(blob.size>TAILLE_MAX_VOCAL){bandeau('Ce vocal est trop lourd. Faites-en un plus court.','erreur');return;}
if(!reseauOk()){await mettreVocalEnAttente(c,blob,duree,ext);return;}   // pas de connexion : le vocal est gardé sur le téléphone et part au retour du réseau (étape 4.2)
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil pour envoyer un vocal.');montrer('profil');return;}
const cle=Date.now()+'-'+Math.random().toString(36).slice(2,7);
chemin=c.vendeurId+'/'+c.acheteurId+'/'+cle+'.'+ext;
const up=await Donnees.medias.envoyer(s,chemin,blob);
if(!up.ok){bandeau('Le vocal n’a pas pu être envoyé. Réessayez.','erreur');return;}
fichierParti=true;
const session=lireSession()||{};
const corps={produit_id:c.produitId,produit:c.produitNom||'',vendeur_id:c.vendeurId,acheteur_id:c.acheteurId,expediteur_id:s.user_id,expediteur:session.nom||'Client',texte:'🎤 Message vocal',media_type:'vocal',media_chemin:chemin,media_duree:duree};
if(reponseChat) corps.citation={id:reponseChat.id,de:reponseChat.de,texte:reponseChat.texte};
insertionTentee=true;
let r=await Donnees.messages.envoyer(s,Object.assign({client_id:cle},corps));
if(r.status===400) r=await Donnees.messages.envoyer(s,corps);   // la colonne client_id n'existe peut-être pas : on envoie sans
if(!r.ok){
fichierParti=false;
Donnees.medias.supprimer(s,[chemin]).catch(()=>{});
bandeau('Le vocal n’a pas pu être envoyé. Réessayez.','erreur');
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
try{const s2=await sessionValide();if(s2) Donnees.medias.supprimer(s2,[chemin]).catch(()=>{});}catch(e2){}
}
bandeau('Le vocal n’a pas pu être envoyé. Vérifiez votre connexion.','erreur');
}finally{
envoiVocalEnCours=false;
marquerEnvoiVocal(false);
}
}

// ---------- lecture ----------
// Met à jour l'aspect des vocaux du fil (lecture en cours, progression, vocal indisponible)
function majVocalUI(){
let present=false;
document.querySelectorAll('#chat-fil .bulle-vocal').forEach(el=>{
const mid=el.getAttribute('data-vocal');
const chemin=el.getAttribute('data-media');
const actif=!!(lecteurVocal&&String(lecteurVocal.mid)===mid);
if(actif) present=true;
const t=actif?lecteurVocal.audio.currentTime:0;
const total=Number(el.getAttribute('data-duree'))||0;
const indispo=photoIndisponible(chemin);
el.classList.toggle('joue',actif&&!lecteurVocal.audio.paused);
el.classList.toggle('indispo',indispo);
const p=el.querySelector('.vocal-progres');
if(p) p.style.width=(total>0?Math.min(100,t/total*100):0)+'%';
const d=el.querySelector('.vocal-duree');
if(d) d.textContent=indispo?'Indisponible':dureeVocalTexte(actif&&t>0?t:total);
});
if(lecteurVocal&&!present){try{lecteurVocal.audio.pause();}catch(e){}lecteurVocal=null;}   // le message n'est plus à l'écran
}

function arreterVocalChat(){
if(lecteurVocal){try{lecteurVocal.audio.pause();}catch(e){}lecteurVocal=null;}
majVocalUI();
}

function erreurLectureVocal(){
lecteurVocal=null;
majVocalUI();
bandeau('Ce vocal ne peut pas être lu sur ce téléphone.','erreur');
}

function lireVocalChat(mid){
if(selectionChat.size||ignorerClicChat) return;   // en sélection, un toucher choisit le message
const m=chatLignes.find(x=>String(x.id)===String(mid))||pendingPourChat().find(x=>x.id==='attente-'+String(mid));   // un vocal encore en attente d'envoi peut aussi être écouté
if(!m||!m.media_chemin) return;
if(lecteurVocal&&String(lecteurVocal.mid)===String(mid)){
if(lecteurVocal.audio.paused){lecteurVocal.audio.play().catch(erreurLectureVocal);}
else lecteurVocal.audio.pause();
majVocalUI();
return;
}
const u=urlPhotoPrete(m.media_chemin);
if(!u){bandeau(photoIndisponible(m.media_chemin)?'Ce vocal n’est plus disponible.':'Le vocal se charge, patientez un instant.');chargerVocauxFil();return;}
arreterVocalChat();
const a=new Audio(u);
lecteurVocal={mid:String(mid),audio:a};
a.addEventListener('timeupdate',majVocalUI);
a.addEventListener('play',majVocalUI);
a.addEventListener('pause',majVocalUI);
a.addEventListener('ended',()=>{if(lecteurVocal&&lecteurVocal.audio===a) lecteurVocal=null;majVocalUI();});
a.addEventListener('error',()=>{if(lecteurVocal&&lecteurVocal.audio===a) erreurLectureVocal();});
a.play().catch(()=>{if(lecteurVocal&&lecteurVocal.audio===a) erreurLectureVocal();});
}

// Après chaque dessin du fil : on charge les vocaux qui manquent
async function chargerVocauxFil(){
await chargerAttentesLocales();   // les vocaux en attente sont relus depuis la copie du téléphone (pas du serveur)
majVocalUI();
const manquants=Array.from(new Set(Array.from(document.querySelectorAll('#chat-fil .bulle-vocal[data-media]')).map(x=>x.getAttribute('data-media')).filter(ch=>!urlPhotoPrete(ch)&&!photoIndisponible(ch))));
if(!manquants.length) return;
const s=await sessionValide();
if(!s||!s.user_id) return;
for(const ch of manquants){await obtenirPhoto(s,ch);}
if(document.getElementById('chat-fil')) majVocalUI();
}

// ---------- vocaux en attente d'envoi (étape 4.2 du mode hors ligne) ----------
// Sans connexion, le vocal est gardé dans la base du téléphone (niohub_medias, sous son chemin FINAL) et une ligne est ajoutée
// à la file des messages (fileMessages, messages.js). Au retour du réseau, viderFile() envoie d'abord le fichier, puis le message.
// Aucun doublon possible : le fichier a un chemin fixe et le message porte client_id = cle (le serveur refuse un second envoi).
async function mettreVocalEnAttente(c,blob,duree,ext){
const session=lireSession()||{};
const uid=chatMoi||session.user_id;
if(!uid){bandeau('Connectez-vous dans Profil pour envoyer un vocal.');montrer('profil');return;}
const cle=Date.now()+'-'+Math.random().toString(36).slice(2,7);
const chemin=c.vendeurId+'/'+c.acheteurId+'/'+cle+'.'+ext;
if(!(await ecrireMediaLocal(uid,chemin,blob))){bandeau('Ce téléphone n’a pas pu garder le vocal : réessayez.','erreur');return;}   // rien n'est mis en file si la copie n'est pas sûre
urlsPhotos.set(chemin,URL.createObjectURL(blob));
fileMessages.push({cle:cle,texte:'🎤 Message vocal',apres:dernierIdChat(),created_at:new Date().toISOString(),expediteur_id:uid,expediteur:session.nom||'Client',produit_id:c.produitId,produit:c.produitNom||'',vendeur_id:c.vendeurId,acheteur_id:c.acheteurId,citation:reponseChat?{id:reponseChat.id,de:reponseChat.de,texte:reponseChat.texte}:null,media_type:'vocal',media_chemin:chemin,media_duree:duree,media_mime:String(blob.type||'')});
sauverFile();
annulerReponse();
recomposerChat(true);
bandeau('Pas de connexion : le vocal partira dès que le réseau sera revenu.');
viderFile();
}

// Appelée par viderFile() : envoie le fichier d'un média en attente. Renvoie 'ok', 'retry' (réessayer plus tard) ou 'refus' (définitif).
async function televerserMediaEnAttente(s,q){
const blob=await lireMediaLocal(q.expediteur_id,q.media_chemin);
if(!blob) return 'refus';   // la copie du téléphone n'existe plus : impossible à envoyer
let r;
try{r=await Donnees.medias.envoyer(s,q.media_chemin,blob);}catch(e){return 'retry';}
if(r.ok) return 'ok';
let t='';try{t=await r.text();}catch(e){}
if(r.status===409||/duplicate|already exists/i.test(t)) return 'ok';   // le fichier est déjà parti lors d'un essai précédent
if(r.status>=400&&r.status<500&&r.status!==408&&r.status!==429&&r.status!==401) return 'refus';
return 'retry';
}

// Un média en attente est abandonné (message retiré de la file, ou refusé pour de bon) : sa copie quitte le téléphone
function oublierMediaEnAttente(q,s){
if(!q||!q.media_chemin) return;
if(typeof oublierPhotosLocales==='function') oublierPhotosLocales([q.media_chemin]);
if(q.fichier_parti&&s) Donnees.medias.supprimer(s,[q.media_chemin]).catch(()=>{});
}

// Après un redémarrage de l'appli : les médias en attente sont relus depuis la base du téléphone (même sans connexion)
async function chargerAttentesLocales(){
const uid=chatMoi||(lireSession()||{}).user_id;
if(!uid) return;
for(const q of fileMessages){
if(!q.media_type||!q.media_chemin||q.expediteur_id!==uid||urlsPhotos.has(q.media_chemin)) continue;
const b=await lireMediaLocal(uid,q.media_chemin);
if(b) urlsPhotos.set(q.media_chemin,URL.createObjectURL(b));
}
}

// ---------- geste « appui long » sur le micro (comme WhatsApp) ----------
// Appui long : l'enregistrement démarre. Relâcher : envoi. Glisser vers la GAUCHE puis relâcher : annulation.
// Glisser vers le HAUT : verrouillage (mains libres, avec les boutons ✕ et Envoyer, comme avant).
// Un simple toucher (moins de 0,35 s) fait comme avant : il démarre un enregistrement verrouillé (clic du bouton, ecran-liaisons.js).
(function(){
const DELAI_LONG=350;     // ms avant que l'appui devienne un appui long
const SEUIL_GESTE=70;     // px de glissement pour annuler ou verrouiller
const SEUIL_BOUGE=12;     // px : en dessous, le doigt est considéré immobile
const AIDE='◀ Glisser pour annuler · ▲ verrouiller';
let g=null;               // geste en cours : { id, x, y, minuteur, mode, relache, versAnnuler }
let ignorerJusqua=0;      // le clic qui suit un geste ne doit pas redémarrer un enregistrement

function surMicro(e){return !!(e&&e.target&&e.target.closest&&e.target.closest('#chat-micro-btn'));}
function aide(t){const e=document.querySelector('#chat .vocal-texte');if(e) e.textContent=t;}
function vibrer(n){try{if(navigator.vibrate) navigator.vibrate(n);}catch(e){}}
function finGeste(){if(g&&g.minuteur) clearTimeout(g.minuteur);g=null;}
function passerEnVerrouille(){const p=document.getElementById('chat');if(p) p.classList.remove('maintien');aide('Enregistrement…');}

// Le doigt est relevé (ou le geste est perdu) : on envoie, ou on annule si le doigt est resté à gauche
function terminer(gest){
const annuler=gest.versAnnuler;
gest.mode='fini';
finGeste();
ignorerJusqua=Date.now()+600;
if(annuler) annulerVocalChat();else envoyerVocalChat();
}

async function demarrerMaintien(gest){
if(g!==gest||gest.mode!=='attente') return;
gest.mode='maintien';
ignorerJusqua=Date.now()+86400000;   // remis à zéro au prochain appui
vibrer(25);
await demarrerVocalChat();           // affiche lui-même les erreurs (micro refusé, contact bloqué…)
if(gest.relache){                    // le doigt a été relevé pendant la demande d'autorisation du micro
if(enregVocal) terminer(gest);
return;
}
if(g!==gest) return;
if(!enregVocal){finGeste();return;}  // pas d'enregistrement : rien à faire
const p=document.getElementById('chat');
if(p) p.classList.add('maintien');
aide(AIDE);
}

document.addEventListener('pointerdown',function(e){
if(!surMicro(e)) return;
if(e.pointerType==='mouse'&&e.button!==0) return;
if(g){   // un ancien geste n'a jamais reçu sa fin : on le ferme proprement
if(g.mode==='maintien'&&enregVocal) passerEnVerrouille();   // l'enregistrement continue, avec ses boutons
finGeste();
}
ignorerJusqua=0;
const gest={id:e.pointerId,x:e.clientX,y:e.clientY,mode:'attente',relache:false,versAnnuler:false,minuteur:null};
g=gest;
gest.minuteur=setTimeout(function(){demarrerMaintien(gest);},DELAI_LONG);
});

document.addEventListener('pointermove',function(e){
if(!g||e.pointerId!==g.id) return;
const dx=e.clientX-g.x,dy=e.clientY-g.y;
if(g.mode==='attente'){
if(Math.hypot(dx,dy)>SEUIL_BOUGE){clearTimeout(g.minuteur);g.mode='abandon';}   // le doigt bouge avant l'appui long : ce n'est pas un appui long
return;
}
if(g.mode!=='maintien'||!enregVocal) return;
if(dy<-SEUIL_GESTE&&Math.abs(dy)>Math.abs(dx)){   // vers le haut : verrouillé
g.mode='verrouille';
g.versAnnuler=false;
passerEnVerrouille();
vibrer(30);
return;
}
const vers=dx<-SEUIL_GESTE;
if(vers!==g.versAnnuler){
g.versAnnuler=vers;
aide(vers?'Relâchez pour annuler':AIDE);
if(vers) vibrer(15);
}
});

function fin(e){
if(!g||e.pointerId!==g.id) return;
const gest=g;
if(e.type==='pointercancel'&&gest.mode==='maintien') gest.versAnnuler=true;   // le système reprend le geste (appel, alerte…) : on n'envoie rien
if(gest.mode==='attente'){finGeste();return;}   // simple toucher : le clic démarre l'enregistrement comme avant
if(gest.mode==='abandon'||gest.mode==='verrouille'){ignorerJusqua=Date.now()+600;finGeste();return;}
if(gest.mode==='maintien'){
if(enregVocal){terminer(gest);return;}
gest.relache=true;   // l'enregistrement n'a pas encore démarré (ou vient de se terminer seul)
ignorerJusqua=Date.now()+600;
finGeste();
}
}
document.addEventListener('pointerup',fin);
document.addEventListener('pointercancel',fin);

// Le clic qui suit un appui long (ou un glissement) ne doit pas relancer un enregistrement
document.addEventListener('click',function(e){
if(Date.now()<ignorerJusqua&&surMicro(e)){e.stopImmediatePropagation();e.preventDefault();}
},true);
// Pas de menu « copier / enregistrer » au toucher long sur le micro
document.addEventListener('contextmenu',function(e){if(surMicro(e)) e.preventDefault();});
})();
