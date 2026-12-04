// Favoris : logique seulement (liste dans le stockage du téléphone, état du bouton cœur).
// Le dessin du cœur : ecran-fiche.js + style.css. Le clic : ecran-liaisons.js (action « favori »).
let ficheCle=null;

function cleProduit(p){
return p.id?'id:'+p.id:'nom:'+p.nom;
}

// Les favoris sont rangés par compte : niohub_favoris_v2_<numéro du compte>, ou ..._anon quand personne n'est connecté.
// Après une déconnexion ils restent masqués (voir compte.js : verifierMasque) puis sont effacés avec les autres données du compte.
const PREFIXE_FAVORIS='niohub_favoris_v2_';
function idCompteFavoris(){
try{
const s=(typeof lireSession==='function')?lireSession():null;
return (s&&s.user_id)||'anon';
}catch(e){return 'anon';}
}
function cleFavoris(){return PREFIXE_FAVORIS+idCompteFavoris();}
// Ancienne liste unique (niohub_favoris) : déplacée une seule fois dans le premier compte connecté, puis supprimée
function migrerAnciensFavoris(){
try{
if(idCompteFavoris()==='anon') return;
const ancien=localStorage.getItem('niohub_favoris');
if(ancien===null) return;
const cle=cleFavoris();
if(localStorage.getItem(cle)===null) localStorage.setItem(cle,ancien);
if(localStorage.getItem(cle)!==null) localStorage.removeItem('niohub_favoris');
}catch(e){}
}

function lireFavoris(){
try{
migrerAnciensFavoris();
const l=JSON.parse(localStorage.getItem(cleFavoris())||'[]');
return Array.isArray(l)?l:[];
}catch(e){return [];}
}

function ecrireFavoris(liste){
// Peut échouer en navigation privée ou si le stockage est plein : on ne bloque pas l'application
try{localStorage.setItem(cleFavoris(),JSON.stringify(liste));}catch(e){}
}

// Retire des favoris les produits qui n'existent plus (supprimés par leur vendeur)
function nettoyerFavoris(){
if(chargementEchoue||!distants.length||!finCatalogue) return;
const ids=new Set(distants.map(p=>'id:'+p.id));
const favs=lireFavoris();
const gardes=favs.filter(k=>!String(k).startsWith('id:')||ids.has(k));
if(gardes.length!==favs.length) ecrireFavoris(gardes);
}

// Met à jour l'état du bouton cœur (le dessin est dans ecran-fiche.js et style.css)
function majBoutonFavori(){
const b=document.getElementById('btn-favori');
if(!b) return;
const est=lireFavoris().includes(ficheCle);
b.classList.toggle('actif',est);
b.setAttribute('aria-label',est?'Retirer des favoris':'Ajouter aux favoris');
}

function basculerFavori(){
if(!ficheCle) return;
const liste=lireFavoris();
ecrireFavoris(liste.includes(ficheCle)?liste.filter(x=>x!==ficheCle):liste.concat([ficheCle]));
majBoutonFavori();
}

const ouvrirAvantFavoris=ouvrir;
ouvrir=function(i){
ouvrirAvantFavoris(i);
ficheCle=cleProduit(tous()[i]);
majBoutonFavori();
};
