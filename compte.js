const CLE_SESSION='niohub_session_v2';
const GOOGLE_CLIENT_ID='50169831108-3s06f0e470g65mepslf0a54ht49hjaci.apps.googleusercontent.com';
function lireSession(){try{return JSON.parse(localStorage.getItem(CLE_SESSION)||'null');}catch(e){return null;}}
function enregistrerSession(s){localStorage.setItem(CLE_SESSION,JSON.stringify(s));}
function oublierSession(){
if(typeof retirerPushAuDepart==='function') retirerPushAuDepart();
// Les données du compte (messages, photos, copies hors ligne) ne sont pas effacées : elles restent gardées sur ce téléphone
// pendant NIOHUB_MASQUE_JOURS jours, même si un autre compte se connecte (voir masquerDonnees plus bas).
memoriserNomCompte(lireSession());
masquerDonnees((lireSession()||{}).user_id);
localStorage.removeItem(CLE_SESSION);
try{
// Ces deux-là ne sont liés à aucun compte : ils restent effacés tout de suite
Object.keys(localStorage).filter(k=>k.indexOf('niohub_chat_')===0||k==='niohub_file_messages_v1').forEach(k=>localStorage.removeItem(k));
if(typeof fileMessages!=='undefined') fileMessages=[];
}catch(e){}
}
// ---- Comptes gardés sur ce téléphone après la déconnexion ----
// Les copies gardées sur le téléphone (messages, photos, vocaux, copies hors ligne, favoris…) sont rangées par numéro de compte :
// un compte ne lit jamais celles d'un autre. À la déconnexion on note seulement « ce compte est gardé jusqu'à telle date »
// (NIOHUB_MASQUE_JOURS jours). On peut changer de compte autant de fois qu'on veut : se connecter avec un autre compte n'efface RIEN.
//  - le compte revient avant sa date : son compte à rebours est retiré, tout est là ;
//  - la date d'un compte est dépassée : seules SES données sont effacées (celles des autres comptes ne bougent pas).
const CLE_MASQUES='niohub_masques_comptes_v1';   // { numéroDeCompte: dateLimite }
const CLE_MASQUE='niohub_masque_v1';             // ancienne note (un seul compte) : reprise dans la liste, puis retirée
function joursGardes(){return (typeof NIOHUB_MASQUE_JOURS==='number'&&NIOHUB_MASQUE_JOURS>0)?NIOHUB_MASQUE_JOURS:30;}
function ecrireMasques(l){try{localStorage.setItem(CLE_MASQUES,JSON.stringify(l));return true;}catch(e){return false;}}
function lireMasques(){
let l={};
try{
const x=JSON.parse(localStorage.getItem(CLE_MASQUES)||'null');
if(x&&typeof x==='object'&&!Array.isArray(x)) l=x;
}catch(e){l={};}
Object.keys(l).forEach(u=>{if(typeof l[u]!=='number') l[u]=Date.now()+joursGardes()*86400000;});
try{
const a=JSON.parse(localStorage.getItem(CLE_MASQUE)||'null');
if(a&&a.uid&&typeof a.jusqu==='number'){
if(!(l[a.uid]>=a.jusqu)) l[a.uid]=a.jusqu;
if(ecrireMasques(l)) localStorage.removeItem(CLE_MASQUE);
}else if(localStorage.getItem(CLE_MASQUE)!==null){
localStorage.removeItem(CLE_MASQUE);
}
}catch(e){}
return l;
}
// Nom affiché dans Paramètres pour reconnaître un compte gardé (noté à la déconnexion : le numéro de compte seul ne dit rien à la personne)
const CLE_NOMS_COMPTES='niohub_noms_comptes_v1';   // { numéroDeCompte: { nom, email } }
function lireNomsComptes(){
try{const x=JSON.parse(localStorage.getItem(CLE_NOMS_COMPTES)||'null');return (x&&typeof x==='object'&&!Array.isArray(x))?x:{};}catch(e){return {};}
}
function ecrireNomsComptes(n){try{localStorage.setItem(CLE_NOMS_COMPTES,JSON.stringify(n));}catch(e){}}
function memoriserNomCompte(s){
try{
if(!s||!s.user_id) return;
const n=lireNomsComptes();
n[s.user_id]={nom:String(s.nom||'').slice(0,80),email:String(s.email||'').slice(0,120)};
ecrireNomsComptes(n);
}catch(e){}
}
function retirerNomCompte(uid){
try{const n=lireNomsComptes();if(n[uid]!==undefined){delete n[uid];ecrireNomsComptes(n);}}catch(e){}
}
function emailMasque(e){
const m=String(e||'').match(/^(.)[^@]*(@.+)$/);
return m?m[1]+'***'+m[2]:'';
}
// Comptes gardés (hors compte connecté) : [{ uid, nom, jours }] — le plus récent d'abord. Sert à l'écran Paramètres.
function listeComptesGardes(){
try{
const l=lireMasques();
const n=lireNomsComptes();
const sc=lireSession();
const connecte=sc&&sc.user_id;
return Object.keys(l).filter(u=>u!==connecte).sort((a,b)=>l[b]-l[a]).map(u=>{
const info=n[u]||{};
return {uid:u,nom:(info.nom&&info.nom.trim())||emailMasque(info.email)||'Compte sans nom',jours:Math.max(1,Math.ceil((l[u]-Date.now())/86400000))};
});
}catch(e){return [];}
}
function masquerDonnees(uid){
if(!uid) return;   // pas de compte connecté (ex. deuxième appel) : on garde les notes existantes
const l=lireMasques();
l[uid]=Date.now()+joursGardes()*86400000;
ecrireMasques(l);
}
// Les comptes dont les petites données restent sur ce téléphone : le compte connecté, les comptes gardés, l'invité
function comptesGardes(){
const g=new Set(['anon']);
try{
const sc=lireSession();
if(sc&&sc.user_id) g.add(sc.user_id);
Object.keys(lireMasques()).forEach(u=>g.add(u));
}catch(e){}
return g;
}
function retirerAccusesDuCompte(uid){
// Accusés de réception pas encore envoyés (messages.js) : on les retire aussi, sinon le serveur pourrait purger
// un message que ce téléphone ne possède déjà plus.
try{
const l=JSON.parse(localStorage.getItem('niohub_acks_v1')||'[]')||[];
localStorage.setItem('niohub_acks_v1',JSON.stringify(l.filter(a=>a&&a.uid!==uid)));
}catch(e){}
try{
if(typeof acksEnAttente!=='undefined'){
acksEnAttente=acksEnAttente.filter(a=>a&&a.uid!==uid);
if(typeof sauverAcks==='function') sauverAcks();
}
}catch(e){}
}
// Petits morceaux rangés par numéro de compte : favoris (favoris.js), « déjà vu » des notifications (notifications.js),
// messages supprimés pour moi (donnees-messages-locales.js), discussions épinglées (selection-conversations.js), messages épinglés (messages-epingles.js),
// rattrapage des accusés (messages.js). On garde seulement ceux du compte connecté, des comptes gardés et de l'invité.
const PREFIXES_PAR_COMPTE=['niohub_favoris_v2_','niohub_vu_v1_','niohub_masques_v1_','niohub_epingles_v1_','niohub_epingles_msg_v1_','niohub_media_signaux_v1_','niohub_rattrapage_acks_v1_','niohub_restrictions_v1_'];
function effacerPetitsDonnees(uid){
try{
Object.keys(localStorage).forEach(k=>{
PREFIXES_PAR_COMPTE.forEach(p=>{if(k===p+uid) localStorage.removeItem(k);});
});
}catch(e){}
}
function nettoyerComptesOublies(){
try{
const garder=comptesGardes();
try{const nn=lireNomsComptes();let ch=false;Object.keys(nn).forEach(u=>{if(!garder.has(u)){delete nn[u];ch=true;}});if(ch) ecrireNomsComptes(nn);}catch(e){}
Object.keys(localStorage).forEach(k=>{
PREFIXES_PAR_COMPTE.forEach(p=>{
if(k.indexOf(p)===0&&!garder.has(k.slice(p.length))) localStorage.removeItem(k);
});
});
}catch(e){}
}
// Efface TOUT ce qu'un seul compte a laissé sur ce téléphone (les autres comptes ne sont pas touchés)
function purgerCompteLocal(uid){
if(!uid||uid==='anon') return Promise.resolve();
try{effacerPetitsDonnees(uid);retirerAccusesDuCompte(uid);retirerNomCompte(uid);}catch(e){}
try{
if(typeof effacerDonneesDeCompte==='function'){   // messages, photos, vocaux et copies hors ligne de ce compte (donnees-messages-locales.js)
const p=effacerDonneesDeCompte(uid);
if(p&&typeof p.then==='function') return p.then(()=>{},()=>{});
}
}catch(e){}
return Promise.resolve();
}
// Bouton « Effacer » de Paramètres : efface les données d'UN compte gardé (jamais celles du compte connecté). Renvoie true si c'est fait.
async function effacerCompteGarde(uid){
try{
const sc=lireSession();
if(!uid||uid==='anon'||(sc&&sc.user_id===uid)) return false;
if(typeof effacerDonneesDeCompte!=='function') return false;
await purgerCompteLocal(uid);
const l=lireMasques();
delete l[uid];
ecrireMasques(l);
return true;
}catch(e){return false;}
}
function verifierMasque(uidConnecte){
try{
const l=lireMasques();
let change=false;
Object.keys(l).forEach(u=>{
if(uidConnecte&&u===uidConnecte){delete l[u];change=true;return;}   // ce compte est de retour : plus de compte à rebours
// Délai dépassé : on efface seulement les données de CE compte (si la suppression n'est pas encore disponible, la note reste pour plus tard)
if(Date.now()>=l[u]&&typeof effacerDonneesDeCompte==='function'){purgerCompteLocal(u);delete l[u];change=true;}
});
if(change) ecrireMasques(l);
}catch(e){}
}
verifierMasque((lireSession()||{}).user_id);   // à l'ouverture de l'appli
nettoyerComptesOublies();   // petits restes de comptes inconnus : effacés
function nomComplet(){const s=lireSession();return (s&&s.nom)||'';}
function mettreAJourSession(champs){
const s=lireSession();
if(!s) return;
Object.assign(s,champs);
enregistrerSession(s);
}
const MESSAGE_TEL='Numéro sénégalais invalide : 9 chiffres commençant par 7 (ex. 77 123 45 67).';
function normaliserTelephone(t){
let n=String(t||'').replace(/\D/g,'');
if(n.startsWith('00221')) n=n.slice(5);
else if(n.startsWith('221')&&(n.length>9||n[3]==='7')) n=n.slice(3);
return n;
}
function chiffresTelephone(t){return normaliserTelephone(t).slice(0,9);}
function formaterTelephone(t){
const n=chiffresTelephone(t);
return [n.slice(0,2),n.slice(2,5),n.slice(5,7),n.slice(7,9)].filter(Boolean).join(' ');
}
function telephoneValide(t){return /^7\d{8}$/.test(normaliserTelephone(t));}
function lienAppel(t){const n=chiffresTelephone(t);return n?'tel:+221'+n:'#';}
document.addEventListener('input',e=>{
const el=e.target;
if(!el||el.tagName!=='INPUT'||el.type!=='tel') return;
const f=formaterTelephone(el.value);
if(f===el.value) return;
const pos=el.selectionStart;
const chiffresAvant=pos==null?null:el.value.slice(0,pos).replace(/\D/g,'').length;
el.value=f;
if(chiffresAvant!==null){
let i=0,c=0;
while(i<f.length&&c<chiffresAvant){if(/\d/.test(f[i])) c++;i++;}
try{el.setSelectionRange(i,i);}catch(err){}
}
});
let uidActifPage=(lireSession()||{}).user_id||null;   // compte actif dans cette ouverture de l'appli (jamais remis à zéro à la déconnexion)
function sauverTokens(j){
const anc=lireSession()||{};
const meme=!j.user||anc.user_id===j.user.id;
const s={
access_token:j.access_token,
refresh_token:j.refresh_token||anc.refresh_token,
expires_at:Math.floor(Date.now()/1000)+(j.expires_in||3600),
user_id:(j.user&&j.user.id)||anc.user_id||null,
email:(j.user&&j.user.email)||anc.email||'',
nom:meme?(anc.nom||null):null,
telephone:meme?(anc.telephone||null):null,
adresse:meme?(anc.adresse||null):null
};
enregistrerSession(s);
verifierMasque(s.user_id);   // connexion ou renouvellement : ce compte retrouve ses données gardées
if(s.user_id){
const autreCompte=!!uidActifPage&&uidActifPage!==s.user_id;
uidActifPage=s.user_id;
if(autreCompte){try{location.reload();}catch(e){}}   // un autre compte que celui de cette ouverture : on repart d'une page propre, rien de l'ancien compte en mémoire
}
return s;
}
function traduire(j){return String(j.msg||j.error_description||j.error||'Connexion impossible. Réessayez.');}
let renouvellementSession=null;   // renouvellement du jeton en cours (partagé : un seul à la fois)
async function sessionValide(){
const s=lireSession();
if(!s||!s.access_token) return null;
if(s.expires_at-60>Date.now()/1000) return s;
// Coupure détectée (connexion.js) : on garde la session telle quelle, sans attendre le réseau
if(typeof reseauOk==='function'&&!reseauOk()) return s;
if(!renouvellementSession){
renouvellementSession=(async()=>{
try{
const r=await Donnees.auth.rafraichir(s.refresh_token);
if(!r.ok){
if(r.status===400||r.status===401||r.status===403){oublierSession();return null;}
return s;
}
return sauverTokens(await r.json());
}catch(e){
return s;
}finally{renouvellementSession=null;}
})();
}
// Connexion lente : on n'attend pas plus de 5 s ; le renouvellement continue et enregistre le nouveau jeton dès qu'il arrive
return Promise.race([renouvellementSession,new Promise(res=>setTimeout(()=>res(s),5000))]);
}
async function chargerProfil(s){
try{
const r=await Donnees.profils.mien(s);
if(!r.ok) return {erreur:true};
const lignes=await r.json();
return {profil:lignes[0]||null};
}catch(e){return {erreur:true};}
}
async function assurerProfil(s){
if(s.nom) return 'ok';
const res=await chargerProfil(s);
if(res.erreur) return 'erreur';
if(!res.profil) return 'creer';
s.nom=res.profil.nom;
s.telephone=res.profil.telephone;
s.adresse=res.profil.adresse||null;
s.photo=res.profil.photo||null;
enregistrerSession(s);
return 'ok';
}

function fermerAuth(){voirAccueil();}
function construireAuth(){
const a=document.createElement('div');
a.id='auth';
a.innerHTML=vueAuth();
document.body.appendChild(a);
}
function construireZoneProfil(){
const profil=document.getElementById('profil');
const avatar=profil.querySelector(':scope > .boutique');
if(avatar) avatar.style.display='none';
const zone=document.createElement('div');
zone.id='compte-zone';
profil.querySelector('header').insertAdjacentElement('afterend',zone);
}
const montrerOriginal=montrer;
montrer=function(vue){
const estAuth=vue==='auth';
const auth=document.getElementById('auth');
if(auth) auth.style.display=estAuth?'block':'none';
montrerOriginal(estAuth?'__aucune__':vue);
};
function chargerGoogle(){
return new Promise((ok,ko)=>{
if(window.google&&window.google.accounts&&window.google.accounts.id) return ok();
const s=document.createElement('script');
s.src='https://accounts.google.com/gsi/client';
s.onload=()=>ok();
s.onerror=()=>ko();
document.head.appendChild(s);
});
}
let googleInitialise=false;
async function rendrerBoutonGoogle(){
const zone=document.getElementById('g-bouton');
if(!zone) return;
try{
await chargerGoogle();
if(!googleInitialise){
google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:connexionGoogle});
googleInitialise=true;
}
zone.innerHTML='';
google.accounts.id.renderButton(zone,{theme:'outline',size:'large',shape:'pill',text:'continue_with',width:300});
}catch(e){
zone.textContent='Connexion Google indisponible pour le moment.';
}
}
function afficherConnexion(){
document.getElementById('auth-corps').innerHTML=vueConnexion();
montrer('auth');
rendrerBoutonGoogle();
}
function afficherErreurReseau(){
document.getElementById('auth-corps').innerHTML=vueErreurReseau();
montrer('auth');
}
function afficherCompletion(){
document.getElementById('auth-corps').innerHTML=vueCompletion();
montrer('auth');
}
async function connexionGoogle(reponse){
const msg=document.getElementById('c-msg');
if(msg) msg.textContent='';
try{
const r=await Donnees.auth.connexionGoogle(reponse.credential);
const j=await r.json();
if(!r.ok){if(msg) msg.textContent=traduire(j);return;}
sauverTokens(j);
await verifierAcces();
}catch(e){
if(msg) msg.textContent='Connexion impossible. Réessayez.';
}
}
async function verifierAcces(){
try{
if(!navigator.onLine){afficherErreurReseau();return;}
const s=await sessionValide();
if(!s||!s.user_id){afficherConnexion();return;}
const etat=await assurerProfil(s);
if(etat==='erreur'){afficherErreurReseau();return;}
if(etat==='creer'){afficherCompletion();return;}
montrer('accueil');
}catch(e){
afficherErreurReseau();
}
}
// Au démarrage : on reste sur l'accueil. La connexion n'est demandée que pour une action qui en a besoin.
async function verifierAccesSilencieux(){
try{
if(!navigator.onLine) return;
const s=await sessionValide();
if(!s||!s.user_id) return;
const etat=await assurerProfil(s);
if(etat==='erreur'||etat==='creer') return;
}catch(e){}
}
let profilEnCours=false;
async function creerProfil(){
if(profilEnCours) return;
const msg=document.getElementById('c-msg');
if(msg) msg.textContent='';
const prenom=document.getElementById('p-prenom').value.trim();
const nom=document.getElementById('p-nom').value.trim();
const tel=formaterTelephone(document.getElementById('p-tel').value);
const adresse=document.getElementById('p-adresse').value.trim();
if(!prenom||!nom||!tel){msg.textContent='Indiquez votre prénom, votre nom et votre téléphone.';return;}
if(!telephoneValide(tel)){msg.textContent=MESSAGE_TEL;return;}
const s=await sessionValide();
if(!s||!s.user_id){afficherConnexion();return;}
const complet=prenom+' '+nom;
const bouton=document.getElementById('p-valider');
profilEnCours=true;
if(bouton){bouton.disabled=true;bouton.textContent='Enregistrement…';}
const fin=()=>{profilEnCours=false;if(bouton){bouton.disabled=false;bouton.textContent='Enregistrer mon profil';}};
try{
let r=await Donnees.profils.creer(s,{user_id:s.user_id,nom:complet,telephone:tel,adresse:adresse||null},'return=representation');
if(r.status===409){
const res=await chargerProfil(s);
if(res.profil){
enregistrerSession(Object.assign(s,{nom:res.profil.nom,telephone:res.profil.telephone,adresse:res.profil.adresse||null}));
fin();
montrer('accueil');
return;
}
}
if(!r.ok) throw new Error(r.status);
}catch(e){
fin();
msg.textContent='Profil non enregistré. Vérifiez votre connexion et réessayez.';
return;
}
fin();
s.nom=complet;
s.telephone=tel;
s.adresse=adresse||null;
enregistrerSession(s);
montrer('accueil');
}
async function afficherProfilCarte(){
const s=await sessionValide();
if(!s||!s.user_id){afficherConnexion();return;}
const zone=document.getElementById('compte-zone');
const etat=await assurerProfil(s);
if(etat==='creer'){afficherCompletion();return;}
if(etat==='erreur'){zone.innerHTML=vueProfilErreur();return;}
const photo=urlSure(s.photo);
if(s.photo===undefined) chargerProfil(s).then(res=>{if(res.profil){mettreAJourSession({photo:res.profil.photo||null});if(res.profil.photo&&vueCourante==='profil') afficherProfilCarte();}});
zone.innerHTML=vueProfilCarte({initiale:(s.nom.trim().charAt(0)||'N').toUpperCase(),photo:photo,nom:s.nom,adresse:s.adresse||'Adresse non indiquée',telephone:s.telephone?formaterTelephone(s.telephone):''});
}
function seDeconnecter(){
oublierSession();
if(window.google&&window.google.accounts&&window.google.accounts.id) window.google.accounts.id.disableAutoSelect();
verifierAcces();
}
const ouvrirFormBoutiqueAvant=ouvrirFormBoutique;
ouvrirFormBoutique=async function(){
await ouvrirFormBoutiqueAvant();
const s=lireSession()||{};
const tel=document.getElementById('bt-tel');
const adr=document.getElementById('bt-adresse');
if(tel) tel.placeholder=s.telephone||'Téléphone';
if(adr) adr.placeholder=s.adresse||'Quartier, repère';
};
const enregistrerBoutiqueAvant=enregistrerBoutique;
enregistrerBoutique=async function(){
const s=lireSession()||{};
const tel=document.getElementById('bt-tel');
const adr=document.getElementById('bt-adresse');
if(tel&&!tel.value.trim()&&s.telephone) tel.value=formaterTelephone(s.telephone);
if(adr&&!adr.value.trim()&&s.adresse) adr.value=s.adresse;
return enregistrerBoutiqueAvant();
};
const voirProfilAvant=voirProfil;
voirProfil=function(){voirProfilAvant();afficherProfilCarte();};
construireAuth();
construireZoneProfil();
verifierAccesSilencieux();
