// Menu des trois points de la discussion : le menu, la liste des motifs de signalement et la fiche d'un contact.
// Uniquement du HTML, aucune logique (voir menu-chat.js). Les clics déclarent leur intention avec data-action (ecran-liaisons.js).
// Le style : style.css (.menu-chat, .motif, .profil-contact ; les fenêtres réutilisent .confirm-fond / .confirm-boite).

// Petit menu sous les trois points. d = { voir ('Voir la boutique' ou 'Voir le profil'), bloque (true si le contact est déjà bloqué) }
function vueMenuChat(d){
return '<div class="menu-chat-fond"><div class="menu-chat" role="menu">'
+'<button type="button" role="menuitem" data-action="voirContactChat">'+esc(d.voir)+'</button>'
+'<button type="button" role="menuitem" data-action="effacerDiscussion">Effacer la discussion</button>'
+'<button type="button" role="menuitem" class="danger" data-action="basculerBlocage">'+(d.bloque?'Débloquer':'Bloquer')+'</button>'
+'<button type="button" role="menuitem" class="danger" data-action="signalerContact">Signaler</button>'
+'</div></div>';
}

// Fenêtre « Signaler » : un bouton par motif. l = [{ cle, libelle }]
function vueMotifsSignalement(l){
return '<div class="confirm-fond feuille-chat"><div class="confirm-boite" role="dialog" aria-modal="true"><div class="confirm-titre">Signaler ce contact</div><div class="confirm-texte">Pourquoi le signalez-vous ?</div><div class="motifs">'
+l.map(m=>'<button type="button" class="motif" data-action="signalerMotif" data-arg="'+esc(m.cle)+'">'+esc(m.libelle)+'</button>').join('')
+'</div><div class="confirm-actions"><button type="button" class="confirm-non" data-action="fermerFeuilleChat">Annuler</button></div></div></div>';
}

// Fiche d'un client (vue par le vendeur). d = { avatar:{ fond, initiale }, nom, role, tel (adresse tel: ou ''), wa (adresse WhatsApp ou '') }
function vueProfilContact(d){
return '<div class="confirm-fond feuille-chat"><div class="confirm-boite profil-contact" role="dialog" aria-modal="true"><div class="profil-contact-avatar" style="background:'+d.avatar.fond+'">'+esc(d.avatar.initiale)+'</div><div class="confirm-titre">'+esc(d.nom)+'</div><div class="confirm-texte">'+esc(d.role)+'</div>'
+(d.tel?'<div class="confirm-actions"><a class="confirm-non lien-bouton" href="'+esc(d.tel)+'">Appeler</a><a class="confirm-oui lien-bouton" href="'+esc(d.wa)+'" target="_blank" rel="noopener">WhatsApp</a></div>':'')
+'<div class="confirm-actions"><button type="button" class="confirm-non" data-action="fermerFeuilleChat">Fermer</button></div></div></div>';
}
