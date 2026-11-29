// Écran « mesproduits » : uniquement du HTML, aucune logique.
// Les boutons déclarent leur intention avec data-action (voir liaisons.js).
(window.Ecrans=window.Ecrans||{})['mesproduits']=`<div id="mesproduits" class="page">
<header><button class="retour" data-action="boutique">←</button><span style="font-weight:bold;font-size:20px">Mes produits</span><button type="button" class="mp-entete-btn" data-action="ajouterProduit" data-arg="mesproduits">+ Ajouter</button></header>
<div class="mp-barre-rech"><input id="mp-recherche" type="search" enterkeyhint="search" placeholder="Rechercher dans mes produits" autocomplete="off"><button type="button" id="mp-btn-go" class="rch-btn rch-btn-go" data-action="mesProduitsRechercher" aria-label="Rechercher"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button><button type="button" id="mp-btn-filtre" class="rch-btn rch-btn-filtre" data-action="filtreMesOuvrir" aria-label="Filtrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg></button></div>
<div id="bmes" class="mp-liste">Chargement…</div>
</div>
`;
