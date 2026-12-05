// Écrans « Mes achats » (liste) et « Achat » (détail) : uniquement du HTML, aucune logique.
// Reçoivent des données déjà prêtes (voir achats.js). Les boutons déclarent leur intention avec
// data-action (voir ecran-liaisons.js).

// Cadre de la liste : en-tête avec la loupe à droite, zone fixe (barre de recherche cachée ouverte par la loupe + puces de filtre), zone « Chargement… »
function vueAchats(){
return '<header><button class="retour" data-action="retourAchats">←</button><span style="font-weight:bold;font-size:20px">Mes achats</span><button type="button" class="rch-btn rch-btn-filtre cmd-loupe" data-action="achatsRecherche" aria-label="Rechercher un achat"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button><button type="button" class="retour-carre cmd-annuler" data-action="annulerSelectionCmd" aria-label="Fermer la sélection">←</button><span class="cmd-compte"></span><button type="button" class="cmd-supprimer" data-action="supprimerSelectionAchats" aria-label="Supprimer les achats choisis">'+ICONE_POUBELLE+'</button></header><div class="cmd-fixe"><div id="ach-barre" class="cmd-barre"><input id="ach-recherche" type="search" enterkeyhint="search" placeholder="Rechercher un achat" autocomplete="off"><button type="button" class="rch-btn rch-btn-filtre" data-action="achatsRecherche" aria-label="Fermer la recherche">✕</button></div><div id="ach-puces" class="cmd-puces"></div></div><div id="liste-achats" class="cmd-liste cmd-centre">Chargement…</div>';
}

// Liste des achats en deux blocs (voir vueListeCmd dans ecran-liste-commandes.js).
// d = { achats:[{ id, fond (valeur CSS prête), produit, quantite, vendeur, total (texte prêt ou ''), statut, couleur, date (texte prêt), enCours }] }
function vueAchatsListe(d){
return vueListeCmd({ouvrir:'achatDetail',supprimer:'supprimerAchat',titreFini:'Livrés ou annulés',items:d.achats.map(c=>Object.assign({},c,{arg:c.id,second:c.vendeur}))});
}

function vueAchatsErreur(){
return 'Erreur de chargement. Vérifiez votre connexion. <button class="auth-lien" style="width:auto;margin:0 0 0 6px" data-action="achats">Réessayer</button>';
}

// Détail d'un achat : photo (petite) suivie des informations, rangées par blocs (comme le détail d'une commande).
// d = { id, fond (valeur CSS prête), produit, quantite, total, statut, couleur, boutique, adresse, paiement,
//       commande (date prête), fin (« Livrée le … » / « Annulée le … » ou ''), peutAvis, peutAnnuler }
function vueAchatDetail(d){
const ligne=(lib,val)=>`<div class="cmd-det-ligne"><span class="cmd-det-lib">${esc(lib)}</span><span class="cmd-det-val">${esc(val)}</span></div>`;
return `<header><button class="retour" data-action="achatsListe">←</button><span style="font-weight:bold;font-size:20px">Achat</span><span></span></header>
<div class="cmd-det-tete"><div class="cmd-det-photo" style="background:${d.fond}"></div><div class="cmd-det-resume"><div class="name">${esc(d.produit)}</div><div class="cmd-det-qte">Quantité : ${esc(d.quantite)}</div><div class="price">${esc(d.total)}</div><span class="cmd-det-badge" style="color:${d.couleur};border-color:${d.couleur}">${esc(d.statut)}</span></div></div>
<div class="cmd-det-bloc"><div class="cmd-det-titre">Boutique</div>${ligne('Nom',d.boutique)}</div>
<div class="cmd-det-bloc"><div class="cmd-det-titre">Commande</div>${ligne('Paiement',d.paiement)}${ligne('Livraison',d.adresse)}${ligne('Passée le',d.commande)}${d.fin?ligne('Fin',d.fin):''}</div>
<div style="font-size:12px;color:#6B6254">Le paiement se règle directement avec le vendeur, à la livraison ou par Wave / Orange Money.</div>
<a id="ach-wa" class="btn2" style="display:block;text-align:center;text-decoration:none;line-height:52px;margin-top:14px" href="#" target="_blank" rel="noopener">Contacter le vendeur</a>
${d.peutAvis?`<button class="btn" style="margin-top:12px" data-action="avisAchat" data-arg="${esc(d.id)}">Donner un avis</button>`:''}
${d.peutAnnuler?`<button class="btn2" style="margin-top:12px;color:#B4291A;border-color:#B4291A" data-action="annulerAchat" data-arg="${esc(d.id)}">Annuler cet achat</button><div style="font-size:12px;color:#6B6254;margin-top:6px">Vous pouvez annuler tant que le vendeur n'a pas expédié la commande.</div>`:''}`;
}

// Bouton « Contacter le vendeur » : lien WhatsApp (ou vide s'il n'y a pas de numéro)
function vueContactVendeur(lien){
const a=document.getElementById('ach-wa');
if(!a) return;
if(lien){
a.href=lien;
}else{
a.textContent='Numéro du vendeur indisponible';
a.style.opacity='.5';
a.removeAttribute('target');
}
}
