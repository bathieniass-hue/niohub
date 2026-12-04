// Écran « commande » : uniquement du HTML, aucune logique.
// Les boutons déclarent leur intention avec data-action (voir ecran-liaisons.js).
// Le style : style.css (.cmd-produit-…, .cmd-boutique…, .cmd-stepper…).
(window.Ecrans=window.Ecrans||{})['commande']=`<div id="commande" class="page">
<header><button class="retour" data-action="retourFiche">←</button><span style="font-weight:bold">Commander</span><span></span></header>
<div class="cmd-produit-carte">
<div class="cmd-produit-photo" id="cmd-photo"></div>
<div class="cmd-produit-infos">
<div class="cmd-produit-ligne"><div class="cmd-produit-nom" id="cmd-produit"></div><div class="cmd-qte-badge" id="cmd-badge">×1</div></div>
<div class="cmd-produit-total" id="cmd-total"></div>
<div class="cmd-produit-unite" id="cmd-unite"></div>
</div>
</div>
<div class="cmd-boutique" id="cmd-boutique"></div>
<label>Votre nom</label>
<input id="cmd-nom" placeholder="Ex. Fatou Diop">
<label>Téléphone</label>
<div class="champ-tel"><span class="indicatif">+221</span><input id="cmd-tel" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="77 123 45 67" maxlength="20"></div>
<label>Adresse de livraison</label>
<input id="cmd-adresse" placeholder="Quartier, repère">
<label>Quantité</label>
<div class="cmd-stepper"><button type="button" id="cmd-moins" data-action="qteMoins" aria-label="Diminuer la quantité">−</button><input id="cmd-qte-val" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" value="1" aria-label="Quantité (touchez pour écrire)"><button type="button" id="cmd-plus" data-action="qtePlus" aria-label="Augmenter la quantité">+</button></div>
<input type="hidden" id="cmd-quantite" value="1">
<label>Paiement</label>
<select id="cmd-paiement" style="width:100%;padding:12px;border:1px solid #E6DECB;border-radius:12px;background:#fff;font-size:15px">
<option>À la livraison</option>
<option>Wave</option>
<option>Orange Money</option>
</select>
<div id="cmd-msg" class="msg"></div>
<button class="btn" style="margin-top:14px" data-action="confirmerCommande">Confirmer la commande</button>
</div>
`;

// Boutique du produit. d = { fond (valeur CSS prête), initiale, aLogo, nom, telephones (HTML déjà protégé, peut être vide), adresse }
function vueCommandeBoutique(d){
return `<div class="avatar" style="width:52px;height:52px;font-size:18px;background:${d.fond}">${d.aLogo?'':esc(d.initiale)}</div><div class="cmd-boutique-corps"><div class="cmd-boutique-nom">${esc(d.nom)}</div>${d.telephones?`<div class="cmd-boutique-ligne"><span>Tél.</span> ${d.telephones}</div>`:''}<div class="cmd-boutique-ligne"><span>Lieu</span> ${esc(d.adresse)}</div></div>`;
}
function vueCommandeBoutiqueChargement(){
return '<div class="cmd-boutique-ligne">Chargement de la boutique…</div>';
}
