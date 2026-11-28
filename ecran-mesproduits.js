// Écran « mesproduits » : uniquement du HTML, aucune logique.
// Les boutons déclarent leur intention avec data-action (voir liaisons.js).
(window.Ecrans=window.Ecrans||{})['mesproduits']=`<div id="mesproduits" class="page">
<header><button class="retour" data-action="boutique">←</button><span style="font-weight:bold;font-size:20px">Mes produits</span><button type="button" class="mp-entete-btn" data-action="ajouterProduit" data-arg="mesproduits">+ Ajouter</button></header>
<input id="mp-recherche" type="search" placeholder="Rechercher dans mes produits" autocomplete="off">
<div id="bmes" class="mp-liste">Chargement…</div>
</div>
`;
