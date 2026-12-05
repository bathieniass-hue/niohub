// Listes « Mes achats » et « Commandes » : logique commune (filtres par puces, balayage pour supprimer, appui long pour choisir plusieurs lignes).
// L'affichage : ecran-liste-commandes.js (vuePuces, vueListeCmd). Le style : style.css (.cmd-puce, .cmd-swipe, .cmd-poubelle).
// Les clics de la poubelle passent par ecran-liaisons.js (actions supprimerAchat, supprimerCommande). L'appui long, lui, choisit la ligne (sélection, plus bas).

const PUCES_CMD=[
{cle:'tout',libelle:'Tout'},
{cle:'encours',libelle:'En cours'},
{cle:'preparer',libelle:'À préparer'},
{cle:'expediee',libelle:'Expédiée'},
{cle:'livree',libelle:'Livrée'},
{cle:'annulee',libelle:'Annulée'}
];

function commandeTerminee(st){return st==='Livrée'||st==='Annulée';}

// Le statut st est-il retenu par la puce « cle » ?
function statutCorrespond(cle,st){
switch(cle){
case 'encours':return !commandeTerminee(st);
case 'preparer':return st==='À préparer';
case 'expediee':return st==='Expédiée';
case 'livree':return st==='Livrée';
case 'annulee':return st==='Annulée';
default:return true;
}
}

function pucesPourFiltre(cle){
return PUCES_CMD.map(p=>({cle:p.cle,libelle:p.libelle,actif:p.cle===cle}));
}

// Change seulement la puce allumée (la rangée garde sa position), puis la fait glisser doucement vers le milieu
function marquerPuce(idZone,cle){
const zone=document.getElementById(idZone);
if(!zone) return;
let choisie=null;
zone.querySelectorAll('.cmd-puce').forEach(b=>{
const on=b.getAttribute('data-arg')===cle;
b.classList.toggle('on',on);
if(on) choisie=b;
});
if(choisie) zone.scrollTo({left:choisie.offsetLeft-(zone.clientWidth-choisie.offsetWidth)/2,behavior:'smooth'});
}

// ---------- messages au milieu de l'écran (liste vide, chargement, erreur) ----------
function messageListeCmd(zone,texte){zone.classList.add('cmd-centre');zone.textContent=texte;}
function contenuListeCmd(zone,html){zone.classList.remove('cmd-centre');zone.innerHTML=html;}

// ---------- sélection (appui long) ----------
// Appui long sur une ligne : elle est choisie ; ensuite un simple toucher choisit ou retire d'autres lignes.
// En-tête (style.css, .page.sel-cmd) : la flèche ← ferme la sélection, le nombre choisi s'affiche, la poubelle remplace la loupe.
// La suppression elle-même est propre à chaque écran : supprimerSelectionAchats (achats.js), supprimerSelectionCommandes (boutique.js).
const selectionCmd=new Set();   // identifiants (texte) des lignes choisies
let pageSelectionCmd='';        // page concernée : 'achats-page' ou 'commandes-page'

function majSelectionCmd(){
const page=pageSelectionCmd?document.getElementById(pageSelectionCmd):null;
document.querySelectorAll('.page.sel-cmd').forEach(p=>{if(p!==page) p.classList.remove('sel-cmd');});
if(!page){selectionCmd.clear();return;}
// On ne garde que les lignes encore affichées (la liste a pu être redessinée)
const presents=new Set();
page.querySelectorAll('.cmd-swipe .cmd-poubelle').forEach(b=>presents.add(b.getAttribute('data-arg')));
Array.from(selectionCmd).forEach(id=>{if(!presents.has(id)) selectionCmd.delete(id);});
page.classList.toggle('sel-cmd',selectionCmd.size>0);
const n=page.querySelector('.cmd-compte');
if(n) n.textContent=selectionCmd.size?(selectionCmd.size+(selectionCmd.size>1?' sélectionnés':' sélectionné')):'';
page.querySelectorAll('.cmd-swipe').forEach(z=>{
const b=z.querySelector('.cmd-poubelle');
z.classList.toggle('choisie',!!b&&selectionCmd.has(b.getAttribute('data-arg')));
});
}

function basculerSelectionCmd(zone){
const b=zone.querySelector('.cmd-poubelle');
const page=zone.closest('.page');
if(!b||!page) return;
if(pageSelectionCmd!==page.id){selectionCmd.clear();pageSelectionCmd=page.id;}
const id=b.getAttribute('data-arg');
if(selectionCmd.has(id)) selectionCmd.delete(id);
else selectionCmd.add(id);
fermerLignesCmd();
majSelectionCmd();
}

function annulerSelectionCmd(){
selectionCmd.clear();
majSelectionCmd();
}

// Quitter l'écran ferme la sélection
const montrerAvantSelectionCmd=montrer;
montrer=function(vue){
if(selectionCmd.size&&vue!==pageSelectionCmd) annulerSelectionCmd();
montrerAvantSelectionCmd(vue);
};

// ---------- balayage vers la gauche (poubelle) et appui long ----------
const LARGEUR_POUBELLE=72;   // même valeur que dans style.css (.cmd-poubelle)
const DUREE_APPUI=500;
let gesteCmd=null;
let clicBloque=false;
let minuteurClic=null;

function fermerLignesCmd(sauf){
document.querySelectorAll('.cmd-swipe.ouvert').forEach(el=>{if(el!==sauf) el.classList.remove('ouvert');});
}

function bloquerClic(){
clicBloque=true;
clearTimeout(minuteurClic);
minuteurClic=setTimeout(()=>{clicBloque=false;},450);
}

function finirGeste(){
if(!gesteCmd) return;
clearTimeout(gesteCmd.minuteur);
gesteCmd.ligne.style.transform='';
gesteCmd.zone.classList.remove('glisse');
gesteCmd=null;
}

document.addEventListener('pointerdown',function(e){
if(e.pointerType==='mouse'&&e.button!==0) return;
const zone=e.target.closest?e.target.closest('.cmd-swipe'):null;
fermerLignesCmd(zone);   // toucher ailleurs referme la ligne ouverte
finirGeste();
if(!zone||e.target.closest('.cmd-poubelle')) return;
clicBloque=false;
if(selectionCmd.size) return;   // en sélection : pas de balayage ni d'appui long, un toucher choisit ou retire (voir plus bas)
gesteCmd={zone:zone,ligne:zone.querySelector('.cmd-ligne'),x:e.clientX,y:e.clientY,base:zone.classList.contains('ouvert')?-LARGEUR_POUBELLE:0,mode:'',pos:0,minuteur:null};
gesteCmd.minuteur=setTimeout(function(){
if(!gesteCmd||gesteCmd.mode) return;
const zoneChoisie=gesteCmd.zone;
finirGeste();
if(navigator.vibrate) navigator.vibrate(15);
basculerSelectionCmd(zoneChoisie);   // l'appui long choisit la ligne
bloquerClic();                       // le clic qui suit le relâchement ne doit ni ouvrir la ligne ni la retirer
},DUREE_APPUI);
});

document.addEventListener('pointermove',function(e){
const g=gesteCmd;
if(!g||g.mode==='vertical') return;
const dx=e.clientX-g.x,dy=e.clientY-g.y;
if(!g.mode){
if(Math.abs(dx)<8&&Math.abs(dy)<8) return;
clearTimeout(g.minuteur);
if(Math.abs(dx)>Math.abs(dy)){g.mode='horizontal';g.zone.classList.add('glisse');}
else{g.mode='vertical';return;}
}
g.pos=Math.max(-LARGEUR_POUBELLE,Math.min(0,g.base+dx));
g.ligne.style.transform='translateX('+g.pos+'px)';
});

function relacherGeste(){
const g=gesteCmd;
if(!g) return;
if(g.mode==='horizontal'){
bloquerClic();
const ouvre=g.pos<-LARGEUR_POUBELLE/2;
finirGeste();
g.zone.classList.toggle('ouvert',ouvre);
}else{
finirGeste();
}
}
document.addEventListener('pointerup',relacherGeste);
document.addEventListener('pointercancel',relacherGeste);

// Pas de menu du navigateur pendant l'appui long
document.addEventListener('contextmenu',function(e){
if(e.target.closest&&e.target.closest('.cmd-swipe')) e.preventDefault();
});

// Avant les liaisons : un clic qui termine un balayage ou un appui long n'ouvre rien ;
// toucher une ligne ouverte la referme au lieu de l'ouvrir
document.addEventListener('click',function(e){
const poubelle=e.target.closest?e.target.closest('.cmd-poubelle'):null;
if(poubelle) return;
if(clicBloque){e.preventDefault();e.stopPropagation();return;}
const ligneChoix=e.target.closest?e.target.closest('.cmd-swipe'):null;
if(ligneChoix&&selectionCmd.size){e.preventDefault();e.stopPropagation();basculerSelectionCmd(ligneChoix);return;}
const zone=e.target.closest?e.target.closest('.cmd-swipe.ouvert'):null;
if(zone){e.preventDefault();e.stopPropagation();zone.classList.remove('ouvert');}
},true);
