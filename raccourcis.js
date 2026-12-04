// Accueil : raccourcis, filtres de catégories, repli de la barre, page Favoris, retour Android. Logique seulement.
// L'affichage : ecran-raccourcis.js (vue…). Le style : style.css. Les clics : ecran-liaisons.js.
VUES.push('favoris');


// Liste des catégories pour l'affichage : [{nom, i, actif}] (nom '' = « Tout »)
function listeCategories(){
return [''].concat(CATEGORIES_PRODUIT).map(c=>({nom:c,i:CATEGORIES_PRODUIT.indexOf(c),actif:c===categorieActive}));
}

function afficherRaccourcis(){
const zone=document.getElementById('cats');
if(!zone) return;
zone.innerHTML=vueRaccourcis();
}
afficherRaccourcis();

function creerFenetreCategories(){
if(document.getElementById('categories-fond')) return;
const fond=document.createElement('div');
fond.id='categories-fond';
fond.innerHTML=vueCategoriesBoite();
fond.onclick=e=>{if(e.target.id==='categories-fond') fermerCategories();};
document.body.appendChild(fond);
}

function ouvrirCategories(){
creerFenetreCategories();
const liste=document.getElementById('categories-liste');
liste.innerHTML=vueCategoriesListe(listeCategories());
document.getElementById('categories-fond').style.display='flex';
}

function fermerCategories(){
const fond=document.getElementById('categories-fond');
if(fond) fond.style.display='none';
}

function choisirCategorieModal(c){
choisirCategorie(c);
fermerCategories();
montrer('accueil');
}

function dessinerFiltres(){
const zone=document.getElementById('filtres');
if(!zone) return;
zone.innerHTML=vueFiltres(listeCategories());
}

function installerFiltres(){
if(document.getElementById('filtres')) return;
const haut=document.getElementById('haut');
const cats=document.getElementById('cats');
const zone=document.createElement('div');
zone.id='filtres';
if(haut) haut.appendChild(zone);
else if(cats) cats.insertAdjacentElement('afterend',zone);
else return;
dessinerFiltres();
}

function centrerCategorieActive(){
const actif=document.querySelector('#filtres .filtre.on');
if(!actif||!actif.scrollIntoView) return;
actif.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});
}

function choisirCategorie(c){
categorieActive=c;
// Changer de catégorie raccourcit la liste : la page remonte toute seule, mais ça ne doit pas faire revenir les raccourcis
gardeParcours=Date.now()+700;
setTimeout(()=>window.dispatchEvent(new Event('scroll')),760);   // revérifie la position une fois la garde terminée
if(barreBasCachee){miniVisible=true;appliquerBarresBas();}
dessinerFiltres();
afficherGrille();
centrerCategorieActive();
// Barre repliée : on place la nouvelle liste juste sous la barre (sans vide, sans faire revenir les raccourcis)
const haut=document.getElementById('haut');
if(haut&&haut.classList.contains('compact')){
const placer=()=>window.scrollTo(0,hautCache);
placer();requestAnimationFrame(placer);setTimeout(placer,120);
}
}

document.addEventListener('DOMContentLoaded',installerFiltres);

// ---------- Défilement de l'accueil : « parcours » ----------
// La barre du haut (en-tête + recherche + 4 raccourcis + catégories) est FIXE et hors du flux de la page :
// la replier ou la déplier ne déplace jamais la liste de produits, donc le défilement reste fluide.
// Les apparitions/disparitions (raccourcis, grande barre, petite barre) sont déclenchées une seule fois à un
// seuil, puis jouées par le CSS en glissant (durée fixe, indépendante de la vitesse du doigt).
// En descendant : les raccourcis partent (après HAUTEUR_MIN_REPLI), puis la grande barre du bas (après HAUTEUR_MIN_BARRE).
// Ils ne reviennent pas en remontant, seulement près du haut. En remontant un peu, la petite barre du bas apparaît.
const SEUIL_DEFILEMENT=8;
const HAUTEUR_MIN_REPLI=260;   // raccourcis : disparaissent après ce défilement
const HAUTEUR_MIN_BARRE=420;   // grande barre du bas : disparaît plus tard, plus doucement
const PAS_REMONTEE=36;         // remontée (en px) qui fait apparaître la petite barre
const PAS_DESCENTE=24;         // descente (en px) qui la fait disparaître
let dernierY=0,verrouMesure=0,montee=0,descente=0;
let barreBasCachee=false,miniVisible=false,gardeParcours=0;   // gardeParcours : jusqu'à cette heure, remonter ne réinitialise pas (changement de catégorie)

// Hauteurs de la barre du haut, mesurées quand elle est dépliée : --haut-h (barre entière, sert de marge à la liste)
// et --haut-cache (ce qui disparaît en mode replié : en-tête + raccourcis)
let hautCache=170;
function mesurerHaut(){
const haut=document.getElementById('haut');
if(!haut||haut.classList.contains('compact')||Date.now()<verrouMesure) return;
const h=haut.offsetHeight;
if(!h) return;
const ent=document.getElementById('rep-entete'),cats=document.getElementById('rep-cats');
hautCache=(ent?ent.offsetHeight:0)+(cats?cats.offsetHeight:0);
const racine=document.documentElement.style;
racine.setProperty('--haut-h',h+'px');
racine.setProperty('--haut-cache',hautCache+'px');
}
function observerHaut(){
const haut=document.getElementById('haut');
if(!haut||haut.dataset.obs) return;
haut.dataset.obs='1';
mesurerHaut();
if(window.ResizeObserver) new ResizeObserver(mesurerHaut).observe(haut);
}
document.addEventListener('DOMContentLoaded',observerHaut);
window.addEventListener('load',observerHaut);
window.addEventListener('resize',mesurerHaut);

// Seuils (liés à la hauteur masquée, pour qu'il n'y ait jamais de vide entre la barre repliée et la liste)
function seuilReplier(){return Math.max(HAUTEUR_MIN_REPLI,hautCache+40);}
function seuilRevenir(){return Math.max(10,hautCache-40);}

// Les 4 raccourcis s'estompent progressivement pendant le défilement (--p de 0 à 1), puis le repli complet se joue tout seul.
// Opacité/échelle seulement : rien ne change de taille, donc le défilement reste fluide.
function majProgres(y){
const haut=document.getElementById('haut');
if(!haut) return;
const p=Math.min(1,Math.max(0,y/(seuilReplier()*0.85)));
haut.style.setProperty('--p',p.toFixed(3));
}

function basculerBarre(compact){
const haut=document.getElementById('haut');
if(!haut) return;
haut.classList.toggle('compact',compact);
verrouMesure=Date.now()+700;   // pas de mesure pendant l'animation
}

// Affiche la bonne barre du bas selon l'état (uniquement sur l'accueil)
function appliquerBarresBas(){
const menu=document.getElementById('menu');
const mini=document.getElementById('menu-mini');
const surAccueil=vueCourante==='accueil';
if(menu) menu.classList.toggle('cache',surAccueil&&barreBasCachee);
if(mini) mini.classList.toggle('visible',surAccueil&&barreBasCachee&&miniVisible);
}

// Retour près du haut : tout revient comme au départ
function reinitialiserParcours(){
const haut=document.getElementById('haut');
if(haut&&haut.classList.contains('compact')) basculerBarre(false);
barreBasCachee=false;miniVisible=false;montee=0;descente=0;dernierY=window.scrollY;
appliquerBarresBas();
}

window.addEventListener('scroll',()=>{
const haut=document.getElementById('haut');
const acc=document.getElementById('accueil');
if(!haut||!acc||acc.style.display==='none') return;
const y=window.scrollY;
majProgres(y);
if(y<=seuilRevenir()){
if(Date.now()<gardeParcours){dernierY=y;return;}
if(haut.classList.contains('compact')||barreBasCachee||miniVisible) reinitialiserParcours();
dernierY=y;
return;
}
const dy=y-dernierY;
if(Math.abs(dy)<SEUIL_DEFILEMENT) return;
if(dy>0){montee=0;descente+=dy;}else{descente=0;montee-=dy;}
if(dy>0&&y>seuilReplier()&&!haut.classList.contains('compact')) basculerBarre(true);
if(dy>0&&y>HAUTEUR_MIN_BARRE&&!barreBasCachee){barreBasCachee=true;appliquerBarresBas();}
if(barreBasCachee){
if(dy<0&&montee>=PAS_REMONTEE&&!miniVisible){miniVisible=true;appliquerBarresBas();}
else if(dy>0&&descente>=PAS_DESCENTE&&miniVisible){miniVisible=false;appliquerBarresBas();}
}
dernierY=y;
},{passive:true});

const montrerAvantBarre=montrer;
montrer=function(vue){
montrerAvantBarre(vue);
observerHaut();
majProgres(window.scrollY);
if(vue==='accueil'&&!restaurationScroll&&window.scrollY<=10) reinitialiserParcours();
else appliquerBarresBas();   // autre écran : barres normales ; retour sur l'accueil à mi-parcours : on retrouve l'état d'avant
};

// ---------- Favoris ----------
function creerPageFavoris(){
if(document.getElementById('favoris')) return;
const p=document.createElement('div');
p.id='favoris';
p.className='page';
p.style.display='none';
document.body.appendChild(p);
}
creerPageFavoris();

function rendreFavoris(){
const page=document.getElementById('favoris');
nettoyerFavoris();
const favs=lireFavoris();
const liste=tous().filter(p=>favs.includes(cleProduit(p)));
page.innerHTML=vueFavoris({cartes:liste.map(p=>carteProduitHTML(p,tous().indexOf(p)))});
}

function voirFavoris(){
rendreFavoris();
montrer('favoris');
}

// ---------- Retour Android : identique au bouton ← de l’écran ----------
let profondeurHistoire=0;
let retourTelephoneEnCours=false;

function pousserSentinelle(){
try{
history.pushState({niohub:true},'','#niohub');
profondeurHistoire++;
}catch(e){}
}

const montrerAvantRetourAndroid=montrer;
montrer=function(vue){
const precedent=vueCourante;
if(retourTelephoneEnCours){
retourTelephoneEnCours=false;
montrerAvantRetourAndroid(vue);
if(vue==='accueil'){
try{history.replaceState({niohub:false},'','#accueil');}catch(e){}
}
return;
}
if(vue==='accueil'&&profondeurHistoire>0){
const n=profondeurHistoire;
profondeurHistoire=0;
try{history.go(-n);}catch(e){}
montrerAvantRetourAndroid(vue);
return;
}
montrerAvantRetourAndroid(vue);
if(vue!==precedent&&vue!=='accueil') pousserSentinelle();
};

window.addEventListener('popstate',()=>{
if(vueCourante==='accueil') return;
profondeurHistoire=Math.max(0,profondeurHistoire-1);
retourTelephoneEnCours=true;
const page=document.getElementById(vueCourante);
const bouton=page&&(page.querySelector('.retour')||page.querySelector('.retour-carre'));
if(bouton){bouton.click();return;}
montrer('accueil');
});
