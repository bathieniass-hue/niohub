// Écrans « Mon produit » (consultation) et « Modifier le produit » : uniquement du HTML, aucune logique.
// Les boutons déclarent leur intention avec data-action (voir ecran-liaisons.js). Le style est dans style.css (.mp-…, .mpv-…).
// La logique (ouvrir, enregistrer, activer/désactiver) est dans mon-produit.js.
// Réutilise fondPhotoAjout() (ecran-ajout.js) pour les fonds de photo.

// Consultation, sans rien modifier.
// d = { id, actif, photos:[adresse sûre], nom, prix, categorie, etat, couleurs:[{nom,hex}], desc ('' si aucune) }
function vueMonProduit(d){
const photos=d.photos.length
?`<div class="mpv-photos${d.photos.length===1?' une':''}">${d.photos.map(src=>`<div class="mpv-photo" style="background:${fondPhotoAjout(src)}"></div>`).join('')}</div>`
:'<div class="mpv-photos une"><div class="mpv-photo"></div></div>';
const couleurs=d.couleurs.length
?`<span class="mpv-couleurs">${d.couleurs.map(c=>`<span class="mpv-coul"><i style="background:${c.hex}"></i>${esc(c.nom)}</span>`).join('')}</span>`
:'—';
const ligne=(lib,val)=>`<div class="mpv-ligne"><span class="mpv-lib">${lib}</span><span class="mpv-val">${val}</span></div>`;
return `<header><button class="retour" data-action="monProduitRetour">←</button><span style="font-weight:bold;font-size:20px">Mon produit</span><button type="button" class="mp-entete-btn" data-action="modifierProduit" data-arg="${d.id}">Modifier</button></header>
${photos}
<div class="mpv-nom">${esc(d.nom)}</div>
<div class="price">${esc(d.prix)}</div>
<div class="mp-etat${d.actif?' on':''}">${d.actif?'Visible par les acheteurs':'Désactivé : non visible par les acheteurs'}</div>
<div class="mpv-info">${ligne('Catégorie',d.categorie?esc(d.categorie):'—')}${ligne('État',d.etat?esc(d.etat):'—')}${ligne('Couleur',couleurs)}${ligne('Description',d.desc?`<span class="mpv-desc">${esc(d.desc)}</span>`:'—')}</div>
<div class="mpv-actions"><button type="button" class="btn2 danger" data-action="supprimerProduit" data-arg="${d.id}">Supprimer</button><button type="button" class="btn2" data-action="basculerProduit" data-arg="${d.id}">${d.actif?'Désactiver':'Activer'}</button></div>`;
}

// Modification : page complète, créée une fois (les champs sont remplis par le moteur).
// d = { categories:[nom], etats:[nom], couleurs:[{nom,hex}] }
function vueModifProduit(d){
return `<header><button class="retour" data-action="modifRetour">←</button><span style="font-weight:bold;font-size:20px">Modifier le produit</span><span></span></header>
<input type="file" id="mp-photo" accept="image/*" multiple style="display:none" data-change="modifChoisirPhoto">
<label>Photos</label>
<div class="ap-miniatures" id="mp-mini"></div>
<div class="ep-aide">Jusqu'à 3 photos. La première est la photo principale.</div>
<label>Nom du produit</label>
<input id="mp-nom" placeholder="Ex. Boubou brodé" maxlength="100">
<label>Prix (FCFA)</label>
<input id="mp-prix" type="text" inputmode="numeric" autocomplete="off" placeholder="Ex. 25.000">
<div class="prix-alerte" id="mp-prix-alerte" hidden></div>
<label>Catégorie</label>
<select id="mp-categorie"><option value="">Choisir</option>${d.categories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
<label>État</label>
<select id="mp-etat"><option value="">Non précisé</option>${d.etats.map(e=>`<option value="${esc(e)}">${esc(e)}</option>`).join('')}</select>
<label>Couleurs</label>
<div class="mp-couleurs" id="mp-couleurs">${d.couleurs.map(c=>`<button type="button" class="dp-sw" data-c="${esc(c.nom)}" data-action="modifCouleur" data-arg="${esc(c.nom)}"><div class="dp-pastille" style="background:${c.hex}"></div>${esc(c.nom.toLowerCase())}</button>`).join('')}</div>
<label>Description</label>
<textarea id="mp-desc" placeholder="Description et détails"></textarea>
<div class="mp-barre"><button type="button" class="btn2" data-action="modifRetour">Annuler</button><button type="button" class="btn" id="mp-enregistrer" data-action="modifEnregistrer">Enregistrer</button></div>`;
}

// Photos de la modification : petites cases avec croix + case « + ». fonds = adresses des photos, peutAjouter = reste de la place
function vueMiniaturesModif(fonds,peutAjouter){
return fonds.map(function(f,i){
return `<div class="ap-case" style="background:${fondPhotoAjout(f)}"><button type="button" class="ap-x" aria-label="Retirer cette photo" data-action="modifRetirerPhoto" data-arg="${i}">×</button></div>`;
}).join('')+(peutAjouter
?`<button type="button" class="ap-case ap-plus" aria-label="Ajouter des photos" data-action="ouvrir" data-arg="mp-photo">+</button>`
:'');
}

// Fenêtre « Filtrer » de Mes produits (le fond sombre est créé par mon-produit.js).
// d = { tris:[{valeur,nom,actif}], statuts:[{valeur,nom,actif}] }
function vueFiltreMesProduits(d){
const puces=(groupe,l)=>l.map(x=>`<button type="button" class="filtre tout${x.actif?' on':''}" data-valeur="${esc(x.valeur)}" data-action="filtreMesChoix" data-arg="${groupe}|${esc(x.valeur)}">${esc(x.nom)}</button>`).join('');
return `<div id="mpf-boite"><div id="mpf-entete"><span id="mpf-titre">Filtrer</span><button type="button" class="retour" data-action="filtreMesFermer" aria-label="Fermer">✕</button></div>
<div class="titre-section">Trier par</div><div class="rch-chips" id="mpf-tri">${puces('tri',d.tris)}</div>
<div class="titre-section">Affichage</div><div class="rch-chips" id="mpf-statut">${puces('statut',d.statuts)}</div>
<div class="filtre-actions"><button type="button" class="btn2" data-action="filtreMesReinit">Réinitialiser</button><button type="button" class="btn" data-action="filtreMesAppliquer">Appliquer</button></div></div>`;
}
