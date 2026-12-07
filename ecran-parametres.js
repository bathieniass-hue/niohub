// Écran « Paramètres » : uniquement du HTML, aucune logique.
// Reçoit des données déjà prêtes (voir parametres.js). Les boutons déclarent leur intention
// avec data-action (voir ecran-liaisons.js). Le style : style.css (.theme-…).
// d = { theme:'sombre'|'clair', statutVisible:true|false (null = non connecté : section cachée), comptes:[{uid,nom,jours}] (comptes gardés, section cachée s'il n'y en a pas), delai:nombre de jours, notifications:HTML prêt du réglage des notifications (ou '') }
function vueParametres(d){
return '<header><button class="retour" data-action="profil">←</button><span style="font-weight:bold;font-size:20px">Paramètres</span><span></span></header>'
+'<div class="titre-section" style="margin-top:6px">Apparence</div>'
+'<div class="theme-choix">'
+'<button type="button" class="theme-opt'+(d.theme==='sombre'?' on':'')+'" data-action="theme" data-arg="sombre">Sombre</button>'
+'<button type="button" class="theme-opt'+(d.theme==='clair'?' on':'')+'" data-action="theme" data-arg="clair">Clair</button>'
+'</div>'
+'<div style="font-size:13px;color:#6B6254;margin-top:10px">Votre choix est gardé sur ce téléphone.</div>'
+(d.statutVisible===null||d.statutVisible===undefined?'':
'<div class="titre-section" style="margin-top:18px">Statut en ligne</div>'
+'<div class="theme-choix">'
+'<button type="button" class="theme-opt'+(d.statutVisible?' on':'')+'" data-action="statutVisible" data-arg="oui">Visible</button>'
+'<button type="button" class="theme-opt'+(d.statutVisible?'':' on')+'" data-action="statutVisible" data-arg="non">Masqué</button>'
+'</div>'
+'<div style="font-size:13px;color:#6B6254;margin-top:10px">Visible : les personnes avec qui vous avez échangé voient « en ligne » quand vous êtes dans Messages. Masqué : vous ne le montrez pas, mais vous ne voyez plus non plus celui des autres. L\'administration de NioHub voit toujours quand l\'application est ouverte et combien de temps vous y passez.</div>')
+((d.comptes&&d.comptes.length)?
'<div class="titre-section" style="margin-top:18px">Comptes gardés sur ce téléphone</div>'
+d.comptes.map(c=>'<div class="compte-garde"><div class="compte-garde-nom">'+esc(c.nom)+'<span>Gardé encore '+c.jours+' jour'+(c.jours>1?'s':'')+'</span></div><button type="button" class="compte-garde-btn" data-action="effacerCompte" data-arg="'+esc(c.uid)+'">Effacer</button></div>').join('')
+'<div style="font-size:13px;color:#6B6254;margin-top:10px">Quand vous vous reconnectez avec un de ces comptes, ses messages, photos et vocaux sont retrouvés. Sans connexion pendant '+(d.delai||30)+' jours, ils sont effacés automatiquement.</div>':'')
+d.notifications;
}
