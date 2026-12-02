let produitOuvert=null;
let commandeEnCours=false;

const ouvrirAvantCommande=ouvrir;
ouvrir=function(i){
produitOuvert=tous()[i];
ouvrirAvantCommande(i);
afficherBoutiqueFiche(produitOuvert.user_id||null);
};

function prixNombre(texte){
return parseInt(String(texte||'').replace(/\D/g,''),10)||0;
}

async function voirCommande(){
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil pour commander.');montrer('profil');return;}
if(!produitOuvert||!produitOuvert.user_id||!produitOuvert.id){bandeau('Ce produit de démonstration ne peut pas être commandé.');return;}
if(produitOuvert.user_id===s.user_id){bandeau('Vous ne pouvez pas commander votre propre produit.','erreur');return;}
document.getElementById('cmd-produit').textContent=produitOuvert.nom;
document.getElementById('cmd-photo').style.background=fondImage(urlMiniature(produitOuvert.photo),produitOuvert.couleur||'#D9B26F');
document.getElementById('cmd-nom').value=nomComplet();
document.getElementById('cmd-tel').value=formaterTelephone(s.telephone);
document.getElementById('cmd-adresse').value=s.adresse||'';
document.getElementById('cmd-quantite').value='1';
document.getElementById('cmd-msg').textContent='';
majCommandeQuantite();
dessinerBoutiqueCommande(produitOuvert.user_id);
montrer('commande');
}

// Quantité : le champ caché cmd-quantite est la valeur ; ici on met à jour le (×N), le total et les boutons (−) (+)
const QUANTITE_MAX=100;
function majCommandeQuantite(){
const champ=document.getElementById('cmd-quantite');
if(!champ||!produitOuvert) return;
const q=Math.min(QUANTITE_MAX,Math.max(1,parseInt(champ.value,10)||1));
champ.value=String(q);
const unite=prixNombre(produitOuvert.prix);
document.getElementById('cmd-qte-val').textContent=q;
document.getElementById('cmd-badge').textContent='×'+q;
document.getElementById('cmd-total').textContent=unite?(unite*q).toLocaleString('fr-FR')+' FCFA':String(produitOuvert.prix||'');
document.getElementById('cmd-unite').textContent=(unite&&q>1)?unite.toLocaleString('fr-FR')+' FCFA l\'unité':'';
document.getElementById('cmd-moins').disabled=q<=1;   // grisé quand la quantité est 1
document.getElementById('cmd-plus').disabled=q>=QUANTITE_MAX;
}

function changerQuantite(delta){
const champ=document.getElementById('cmd-quantite');
if(!champ) return;
champ.value=String((parseInt(champ.value,10)||1)+delta);
majCommandeQuantite();
}

// Informations de la boutique (photo, nom, téléphone, lieu) : depuis le cache, sinon demandées au serveur
async function dessinerBoutiqueCommande(userId){
const zone=document.getElementById('cmd-boutique');
if(!zone) return;
let b=boutiquesCache.find(x=>x.user_id===userId);
if(!b){
zone.innerHTML=vueCommandeBoutiqueChargement();
try{
const r=await Donnees.boutiques.deVendeur(userId);
if(r.ok) b=(await r.json())[0];
}catch(e){}
if(!produitOuvert||produitOuvert.user_id!==userId) return;   // l'écran a changé entre-temps
}
zone.innerHTML=b?vueCommandeBoutique({fond:fondImage(b.logo,'#F2B233'),initiale:(b.nom||'N').charAt(0).toUpperCase(),aLogo:!!urlSure(b.logo),nom:b.nom||'Boutique',telephones:telephonesBoutique(b),adresse:b.adresse||'Adresse non indiquée'}):'';
}

function retourFiche(){montrer('fiche');}

async function envoyerCommande(){
if(commandeEnCours) return;
commandeEnCours=true;
const msg=document.getElementById('cmd-msg');
const bouton=document.querySelector('#commande .btn');
const texteBouton=bouton?bouton.textContent:'';
if(bouton){bouton.disabled=true;bouton.textContent='Envoi en cours…';}
try{
msg.textContent='';
const s=await sessionValide();
if(!s||!s.user_id){bandeau('Connectez-vous dans Profil pour commander.');montrer('profil');return;}
if(!produitOuvert||!produitOuvert.user_id||!produitOuvert.id){msg.textContent='Produit introuvable. Retournez à la fiche et réessayez.';return;}
if(produitOuvert.user_id===s.user_id){msg.textContent='Vous ne pouvez pas commander votre propre produit.';return;}
const nom=document.getElementById('cmd-nom').value.trim();
const tel=formaterTelephone(document.getElementById('cmd-tel').value);
const adresse=document.getElementById('cmd-adresse').value.trim();
const quantite=Number(document.getElementById('cmd-quantite').value);
const paiement=document.getElementById('cmd-paiement').value;
if(!nom||!tel){msg.textContent='Indiquez votre nom et votre téléphone.';return;}
if(!telephoneValide(tel)){msg.textContent=MESSAGE_TEL;return;}
if(!Number.isInteger(quantite)||quantite<1||quantite>100){msg.textContent='La quantité doit être un nombre entre 1 et 100.';return;}
if(nom.length>80||adresse.length>200){msg.textContent='Le nom ou l\'adresse est trop long.';return;}
const prixUnitaire=prixNombre(produitOuvert.prix);
const corps={
produit_id:produitOuvert.id,
produit:produitOuvert.nom,
quantite:quantite,
nom_client:nom,
telephone:tel,
adresse:adresse||null,
paiement:paiement,
vendeur_id:produitOuvert.user_id,
acheteur_id:s.user_id
};
const r=await Donnees.commandes.creer(s,corps);
if(!r.ok) throw new Error(r.status);
const total=prixUnitaire*quantite;
bandeau('Commande envoyée au vendeur'+(total?' · Total : '+total.toLocaleString('fr-FR')+' FCFA':'')+'.\n\nAucun paiement n\'a été fait dans l\'application. Le vendeur vous contactera : convenez avec lui du paiement ('+paiement+') et de la livraison.','succes',{duree:9000});
voirAccueil();
}catch(e){
msg.textContent='Erreur, commande non envoyée. Réessayez.';
}finally{
commandeEnCours=false;
if(bouton){bouton.disabled=false;bouton.textContent=texteBouton;}
}
}
