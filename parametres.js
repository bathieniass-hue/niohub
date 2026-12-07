// Paramètres : pour l'instant, le choix du thème (sombre par défaut, ou clair). Logique seulement.
// L'affichage : ecran-parametres.js (vueParametres). Les clics : ecran-liaisons.js (actions « theme », « profil »).
// Le choix est gardé sur le téléphone (localStorage) et appliqué dès l'ouverture de la page (voir index.html).

const CLE_THEME='niohub_theme';

function themeActuel(){
try{return localStorage.getItem(CLE_THEME)==='clair'?'clair':'sombre';}catch(e){return 'sombre';}
}

function appliquerTheme(t){
const sombre=t!=='clair';
document.documentElement.classList.toggle('sombre',sombre);
document.body.classList.toggle('sombre',sombre);
const m=document.querySelector('meta[name="theme-color"]');
if(m) m.setAttribute('content',sombre?'#07130C':'#FBF7EE');
}

function choisirTheme(t){
try{localStorage.setItem(CLE_THEME,t);}catch(e){}
appliquerTheme(t);
dessinerParametres();
}

VUES.push('parametres');
VUES_MENU['parametres']=2;
creerPage('parametres');

function dessinerParametres(){
document.getElementById('parametres').innerHTML=vueParametres({
theme:themeActuel(),
statutVisible:(typeof lireSession==='function'&&lireSession()&&lireSession().access_token&&typeof statutVisibleActuel==='function')?statutVisibleActuel():null,
comptes:typeof listeComptesGardes==='function'?listeComptesGardes():[],
delai:(typeof joursGardes==='function')?joursGardes():30,
notifications:typeof blocNotificationsReglage==='function'?blocNotificationsReglage():''
});
}

// Bouton « Effacer » d'un compte gardé : confirmation, puis effacement de CE compte seulement (compte.js : effacerCompteGarde)
async function demanderEffacerCompte(uid){
const c=(typeof listeComptesGardes==='function'?listeComptesGardes():[]).find(x=>x.uid===uid);
if(!c) return;
const ok=await confirmer('Les messages, photos et vocaux de « '+c.nom+' » gardés sur ce téléphone seront supprimés. Ceux qui ne sont plus sur le serveur seront perdus définitivement.',{titre:'Effacer les données de ce compte ?',ok:'Effacer',danger:true});
if(!ok) return;
const fait=await effacerCompteGarde(uid);
dessinerParametres();
bandeau(fait?'Données de « '+c.nom+' » effacées de ce téléphone.':'Effacement impossible pour le moment.',fait?'succes':'erreur');
}

function voirParametres(){
dessinerParametres();
montrer('parametres');
}
