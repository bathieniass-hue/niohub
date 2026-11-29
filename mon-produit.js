// Mon produit : consultation, modification (écran à part) et activation/désactivation d'un produit de la boutique.
// LOGIQUE SEULE : le HTML est dans ecran-mon-produit.js (et ecran-catalogue.js pour la liste), le style dans style.css (.mp-…, .mpv-…),
// les clics dans ecran-liaisons.js.
// Dépend de app.js (distants, montrer, sessionValide, chargerProduits, images), boutique.js (creerPage),
// details-produit.js (listes, lireErreurSupabase, limites) et ajout-produit.js (PHOTOS_MAX, extrasDe, formaterPrixSaisie).
VUES.push('monproduit','modifprod');

let mpId=null;                 // produit en cours de modification
let mpPhotos=[];               // [{src, blob, mini, existant, urlTeleversee}]
let mpAnciennes=[];            // photos déjà publiées, pour nettoyer celles qu'on retire
let mpAvaitExtras=false;
let mpOrigine='mesproduits';   // d'où l'on vient : 'mesproduits' ou 'monproduit'
let mpCouleurs=[];
let mpEnCours=false;
let monProduitOrigine=null;    // { vue, y } : l'écran d'où l'on a ouvert le produit (accueil, recherche, Mes produits…)

const pageMonProduit=creerPage('monproduit');
const pageModifProduit=creerPage('modifprod');
pageModifProduit.innerHTML=vueModifProduit({categories:CATEGORIES_PRODUIT,etats:ETATS_PRODUIT,couleurs:COULEURS_PRODUIT});
document.getElementById('mp-prix').addEventListener('input',()=>{
const c=document.getElementById('mp-prix');
c.value=formaterPrixSaisie(c.value);
});

// Ouvrir un de SES produits (accueil, recherche, favoris, vitrine…) ouvre le même écran que depuis « Mes produits »
// (ce fichier est chargé après les autres enveloppes de ouvrir() : celle-ci passe en premier)
const ouvrirAvantMonProduit=ouvrir;
ouvrir=function(i){
const p=tous()[i];
const s=lireSession();
if(p&&p.id&&p.user_id&&s&&s.user_id&&p.user_id===s.user_id){voirMonProduit(Number(p.id));return;}
ouvrirAvantMonProduit(i);
};

// Barre de recherche de « Mes produits » (la liste est dessinée par app.js)
const champMesProduits=document.getElementById('mp-recherche');
champMesProduits.addEventListener('input',()=>dessinerMesProduits());
champMesProduits.addEventListener('keydown',e=>{if(e.key==='Enter') lancerRechercheMesProduits();});

// Bouton Rechercher (ou touche Rechercher du clavier) : on affiche le résultat et le clavier se ferme
function lancerRechercheMesProduits(){
dessinerMesProduits();
champMesProduits.blur();
pageMesProduits.classList.remove('saisie');
}

// Pendant la saisie c'est le bouton Rechercher ; au repos (clavier fermé) il devient le bouton Filtre
const pageMesProduits=document.getElementById('mesproduits');
champMesProduits.addEventListener('focus',()=>pageMesProduits.classList.add('saisie'));
champMesProduits.addEventListener('blur',()=>setTimeout(()=>{
if(document.activeElement!==champMesProduits) pageMesProduits.classList.remove('saisie');
},200));
// toucher le bouton Rechercher ne doit pas faire perdre le focus avant que le clic soit pris en compte
document.getElementById('mp-btn-go').addEventListener('mousedown',e=>e.preventDefault());

// Le produit (à moi) d'après son numéro, ou null avec un message
async function monProduitOuErreur(id,verbe){
const s=await sessionValide();
const p=distants.find(x=>x.id===id);
if(!p||!s||p.user_id!==s.user_id){bandeau('Vous ne pouvez '+verbe+' que vos produits.','erreur');return null;}
return {p:p,s:s};
}

// ---------- Consultation ----------
async function voirMonProduit(id){
const r=await monProduitOuErreur(id,'consulter');
if(!r) return;
const p=r.p;
if(vueCourante!=='monproduit'&&vueCourante!=='modifprod') monProduitOrigine={vue:vueCourante,y:window.scrollY};
const photos=[p.photo].concat(extrasDe(p)).map(urlSure).filter(Boolean);
const couleurs=String(p.couleurs||'').split(',').map(x=>x.trim()).filter(Boolean).map(n=>{
const c=COULEURS_PRODUIT.find(x=>x.nom===n);
return {nom:n,hex:c?c.hex:'#D9B26F'};
});
pageMonProduit.innerHTML=vueMonProduit({
id:Number(p.id),
actif:p.actif!==false,
photos:photos,
nom:p.nom,
prix:p.prix,
categorie:p.categorie||'',
etat:p.etat||'',
couleurs:couleurs,
desc:p.desc==='Pas de description.'?'':p.desc
});
montrer('monproduit');
}

// ← de la consultation : on retourne là où l'on était (accueil à la même position, recherche, Mes produits…)
function retourMonProduit(){
const o=monProduitOrigine;
monProduitOrigine=null;
if(!o||!o.vue||o.vue==='mesproduits'||o.vue==='monproduit'||o.vue==='modifprod'){voirMesProduits();return;}
montrer(o.vue);
const y=o.y||0;
if(y>0){
window.scrollTo(0,y);
requestAnimationFrame(()=>window.scrollTo(0,y));
setTimeout(()=>window.scrollTo(0,y),80);
setTimeout(()=>window.scrollTo(0,y),250);
}
}

// ---------- Activer / désactiver ----------
async function basculerProduit(id){
const r=await monProduitOuErreur(id,'modifier');
if(!r) return;
const p=r.p;
const actif=p.actif===false;   // désactivé → on l'active ; actif → on le désactive
try{
const rep=await Donnees.produits.definirActif(r.s,id,actif);
if(!rep.ok){
const detail=await lireErreurSupabase(rep);
bandeau(/actif/i.test(detail)?'Impossible : la colonne « actif » manque dans la table produits.':'Impossible de modifier ce produit. Réessayez.','erreur');
return;
}
const lignes=await rep.json();
if(!lignes.length) throw new Error('refusé');
}catch(e){
bandeau('Impossible de modifier ce produit. Vérifiez votre connexion et réessayez.','erreur');
return;
}
p.actif=actif;
try{sauverCatalogueLocal();}catch(e){}
try{afficherGrille();}catch(e){}   // l'accueil montre ou cache le produit aussitôt
bandeau(actif?'Produit activé : il est de nouveau visible.':'Produit désactivé : il n\'est plus visible par les acheteurs.');
if(vueCourante==='monproduit') voirMonProduit(id);
else voirMesProduits();
}

// ---------- Modification (écran à part) ----------
function libererPhotosModif(){
mpPhotos.forEach(ph=>{if(ph.blob&&ph.src) try{URL.revokeObjectURL(ph.src);}catch(e){}});
mpPhotos=[];
}

function dessinerModif(){
document.getElementById('mp-mini').innerHTML=vueMiniaturesModif(mpPhotos.map(ph=>ph.src),mpPhotos.length<PHOTOS_MAX);
document.querySelectorAll('#mp-couleurs .dp-sw').forEach(b=>b.classList.toggle('on',mpCouleurs.includes(b.dataset.c)));
}

async function modifierProduit(id){
const r=await monProduitOuErreur(id,'modifier');
if(!r) return;
const p=r.p;
mpId=p.id;
mpOrigine=vueCourante==='monproduit'?'monproduit':'mesproduits';
libererPhotosModif();
const extras=extrasDe(p);
const urls=[p.photo].concat(extras).filter(Boolean);
mpAnciennes=urls.slice();
mpAvaitExtras=extras.length>0;
mpPhotos=urls.map(u=>({src:urlSure(u)||'',blob:null,mini:null,existant:u,urlTeleversee:null}));
mpCouleurs=p.couleurs?String(p.couleurs).split(',').map(x=>x.trim()).filter(Boolean):[];
document.getElementById('mp-nom').value=p.nom||'';
document.getElementById('mp-prix').value=formaterPrixSaisie(String(p.prix).replace(/\D/g,''));
document.getElementById('mp-desc').value=p.desc==='Pas de description.'?'':(p.desc||'');
document.getElementById('mp-categorie').value=p.categorie||'';
document.getElementById('mp-etat').value=p.etat||'';
dessinerModif();
montrer('modifprod');
}

async function choisirPhotoModif(ev){
const fichiers=[...ev.target.files];
ev.target.value='';
for(const f of fichiers){
if(mpPhotos.length>=PHOTOS_MAX){bandeau('Vous pouvez ajouter '+PHOTOS_MAX+' photos au maximum.');break;}
if(!f.type.startsWith('image/')){bandeau('Choisissez une photo (image).','erreur');continue;}
try{
const img=await chargerImageDepuis(f);
const source=recadrerLimites(img);
const blob=await reduireImage(source,800,0.75);
const mini=await reduireImage(source,360,0.7);
if(!blob||!mini) throw new Error('image');
mpPhotos.push({src:URL.createObjectURL(blob),blob:blob,mini:mini,existant:null,urlTeleversee:null});
}catch(err){
bandeau('Cette photo ne peut pas être lue. Essayez-en une autre.','erreur');
}
}
dessinerModif();
}

function retirerPhotoModif(i){
const ph=mpPhotos[Number(i)];
if(ph&&ph.blob&&ph.src) try{URL.revokeObjectURL(ph.src);}catch(e){}
mpPhotos.splice(Number(i),1);
dessinerModif();
}

function basculerCouleurModif(nom){
mpCouleurs=mpCouleurs.includes(nom)?mpCouleurs.filter(x=>x!==nom):mpCouleurs.concat([nom]);
dessinerModif();
}

function retourModif(){
if(mpEnCours) return;
const id=mpId;
libererPhotosModif();
mpId=null;
if(mpOrigine==='monproduit'&&id!==null) voirMonProduit(id);
else voirMesProduits();
}

async function nettoyerTelechargeesModif(s){
for(const ph of mpPhotos){
if(ph.urlTeleversee){await supprimerPhotoStockee(ph.urlTeleversee,s);ph.urlTeleversee=null;}
}
}

async function enregistrerModif(){
if(mpEnCours||mpId===null) return;
mpEnCours=true;
const bouton=document.getElementById('mp-enregistrer');
bouton.disabled=true;
bouton.textContent='Enregistrement…';
try{
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil pour modifier.');montrer('profil');return;}
if(boutiqueActuelle&&boutiqueActuelle.statut&&boutiqueActuelle.statut!=='validee'){bandeau(boutiqueActuelle.statut==='suspendue'?'Votre boutique est suspendue : vous ne pouvez pas modifier vos produits.':'Votre boutique est en attente de validation.','erreur');return;}
const nom=document.getElementById('mp-nom').value.trim();
const prixSaisi=String(document.getElementById('mp-prix').value).replace(/\D/g,'');
const desc=document.getElementById('mp-desc').value.trim();
if(!nom||!prixSaisi){bandeau('Indiquez au moins le nom et le prix.','erreur');return;}
const prix=Math.round(Number(prixSaisi));
if(!(prix>0)||prix>PRIX_MAX){bandeau('Le prix doit être un nombre entre 1 et '+PRIX_MAX.toLocaleString('fr-FR')+' FCFA.','erreur');return;}
if(nom.length>100){bandeau('Le nom est trop long (100 caractères maximum).','erreur');return;}
if(desc.length>2000){bandeau('La description est trop longue (2000 caractères maximum).','erreur');return;}
if(!mpPhotos.length){bandeau('Gardez au moins une photo.','erreur');return;}
if(mpPhotos.some(ph=>ph.blob&&ph.blob.size>PHOTO_MAX)){bandeau('Une photo est trop lourde. Choisissez-en une plus légère.','erreur');return;}
const corps={
nom:nom,
prix:prix.toLocaleString('fr-FR')+' FCFA',
description:desc||null,
categorie:document.getElementById('mp-categorie').value||'Autres',
etat:document.getElementById('mp-etat').value||null,
couleurs:mpCouleurs.length?mpCouleurs.join(', '):null
};
try{
try{
for(const ph of mpPhotos){
if(ph.blob&&!ph.urlTeleversee) ph.urlTeleversee=await televerserPhoto(ph.blob,ph.mini,s);
}
}catch(e){
await nettoyerTelechargeesModif(s);
bandeau('Envoi des photos impossible. Vérifiez votre connexion ou réessayez avec d\'autres photos.','erreur');
return;
}
const urls=mpPhotos.map(ph=>ph.urlTeleversee||ph.existant).filter(Boolean);
corps.photo=urls[0];
const extras=urls.slice(1);
if(extras.length||mpAvaitExtras) corps.photos=JSON.stringify(extras);
const r=await Donnees.produits.enregistrer(s,mpId,corps);
if(!r.ok){
const detail=await lireErreurSupabase(r);
await nettoyerTelechargeesModif(s);
bandeau('Enregistrement impossible. '+detail,'erreur');
return;
}
const lignes=await r.json();
if(!lignes.length){
await nettoyerTelechargeesModif(s);
bandeau('Enregistrement impossible : produit non trouvé ou non autorisé.','erreur');
return;
}
const garde=new Set(urls);
for(const u of mpAnciennes){if(!garde.has(u)) await supprimerPhotoStockee(u,s);}
}catch(e){
await nettoyerTelechargeesModif(s);
bandeau('Enregistrement impossible. Vérifiez votre connexion et réessayez.','erreur');
return;
}
const id=mpId;
mpId=null;
libererPhotosModif();
await chargerProduits();
if(mpOrigine==='monproduit') await voirMonProduit(Number(id));
else await voirMesProduits();
}finally{
mpEnCours=false;
bouton.disabled=false;
bouton.textContent='Enregistrer';
}
}

// ---------- Filtre de « Mes produits » (trier, affichage) ----------
const MP_FILTRES_DEFAUT={tri:'recent',statut:'tous'};
let mpFiltres=Object.assign({},MP_FILTRES_DEFAUT);
const MP_TRIS=[{valeur:'recent',nom:'Plus récents d\'abord'},{valeur:'ancien',nom:'Plus anciens d\'abord'},{valeur:'az',nom:'Nom : A à Z'},{valeur:'za',nom:'Nom : Z à A'},{valeur:'prix-desc',nom:'Plus chers d\'abord'},{valeur:'prix-asc',nom:'Moins chers d\'abord'}];
const MP_STATUTS=[{valeur:'tous',nom:'Tous'},{valeur:'actifs',nom:'Visibles'},{valeur:'inactifs',nom:'Désactivés'}];

function mpFiltresActifs(){
return mpFiltres.tri!=='recent'||mpFiltres.statut!=='tous';
}

// Appelée par dessinerMesProduits (app.js)
function passeFiltresMesProduits(l){
if(mpFiltres.statut==='actifs') return l.actif!==false;
if(mpFiltres.statut==='inactifs') return l.actif===false;
return true;
}

// Trie la liste en place (le tri est stable : à égalité, l'ordre d'origine reste)
function trierMesProduits(liste){
const t=mpFiltres.tri;
const date=l=>{const d=Date.parse(l.date||'');return Number.isFinite(d)?d:0;};
const nom=(a,b)=>String(a.nom).localeCompare(String(b.nom),'fr',{sensitivity:'base'});
if(t==='recent') liste.sort((a,b)=>date(b)-date(a));
else if(t==='ancien') liste.sort((a,b)=>date(a)-date(b));
else if(t==='az') liste.sort(nom);
else if(t==='za') liste.sort((a,b)=>nom(b,a));
else if(t==='prix-desc') liste.sort((a,b)=>prixNombre(b.prix)-prixNombre(a.prix));
else if(t==='prix-asc') liste.sort((a,b)=>prixNombre(a.prix)-prixNombre(b.prix));
}

function majBoutonFiltreMes(){
const b=document.getElementById('mp-btn-filtre');
if(b) b.classList.toggle('actif',mpFiltresActifs());
}

function creerFenetreFiltresMes(){
let fond=document.getElementById('mpf-fond');
if(fond) return fond;
fond=document.createElement('div');
fond.id='mpf-fond';
fond.onclick=e=>{if(e.target.id==='mpf-fond') fermerFiltresMes();};
document.body.appendChild(fond);
return fond;
}

function ouvrirFiltresMes(){
const fond=creerFenetreFiltresMes();
fond.innerHTML=vueFiltreMesProduits({
tris:MP_TRIS.map(t=>({valeur:t.valeur,nom:t.nom,actif:t.valeur===mpFiltres.tri})),
statuts:MP_STATUTS.map(t=>({valeur:t.valeur,nom:t.nom,actif:t.valeur===mpFiltres.statut}))
});
fond.style.display='flex';
}

function fermerFiltresMes(){
const fond=document.getElementById('mpf-fond');
if(fond) fond.style.display='none';
}

// Une puce choisie (arg = « groupe|valeur ») : une seule active par groupe
function choisirFiltreMes(arg){
const k=String(arg).indexOf('|');
const groupe=String(arg).slice(0,k);
const valeur=String(arg).slice(k+1);
const zone=document.getElementById('mpf-'+groupe);
if(!zone) return;
zone.querySelectorAll('.filtre').forEach(b=>b.classList.toggle('on',b.getAttribute('data-valeur')===valeur));
}

function valeurChoisieMes(groupe,defaut){
const b=document.querySelector('#mpf-'+groupe+' .filtre.on');
return b?b.getAttribute('data-valeur'):defaut;
}

function appliquerFiltresMes(){
mpFiltres={tri:valeurChoisieMes('tri','recent'),statut:valeurChoisieMes('statut','tous')};
fermerFiltresMes();
majBoutonFiltreMes();
dessinerMesProduits();
window.scrollTo(0,0);
}

function reinitialiserFiltresMes(){
mpFiltres=Object.assign({},MP_FILTRES_DEFAUT);
fermerFiltresMes();
majBoutonFiltreMes();
dessinerMesProduits();
window.scrollTo(0,0);
}
