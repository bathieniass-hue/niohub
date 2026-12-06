// Écrans de la messagerie (liste des conversations, discussion) : uniquement du HTML, aucune logique.
// Les données arrivent prêtes depuis messages.js. Les boutons déclarent leur intention avec
// data-action (voir ecran-liaisons.js). Le style : style.css (.conv…, .chat-…, .bulle…).

const ICONE_APPEL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>';
const ICONE_WHATSAPP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.3z"/></svg>';

// Pastille ronde d'une personne. d = { fond (valeur CSS prête), initiale } ; id facultatif
function vueAvatar(classe,d,id){
return '<div class="'+classe+'"'+(id?' id="'+id+'"':'')+' style="background:'+d.fond+'">'+esc(d.initiale)+'</div>';
}

// Boutons Appeler / WhatsApp. d = { tel (adresse tel:), wa (adresse WhatsApp) }
function vueBoutonsContact(d){
return '<a class="chat-action appel" href="'+d.tel+'" aria-label="Appeler">'+ICONE_APPEL+'</a><a class="chat-action whatsapp" href="'+d.wa+'" target="_blank" rel="noopener" aria-label="Continuer sur WhatsApp">'+ICONE_WHATSAPP+'</a>';
}

// Épingle (liste des conversations). barree = true : « désépingler » ; classe facultative (ex. petit repère sur une ligne)
function vueIconeEpingle(barree,classe){
return '<svg'+(classe?' class="'+classe+'"':'')+' viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.8a2 2 0 0 0-1.1-1.8l-1.8-.9A2 2 0 0 1 15 10.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>'+(barree?'<path d="M3 3l18 18"/>':'')+'</svg>';
}

// ----- liste des conversations -----
function vueConversationsPage(){
return '<div class="entete-ecran"><button class="retour-carre" data-action="fermerListe" aria-label="Retour">←</button><button class="retour-carre conv-annuler" data-action="annulerSelectionConv" aria-label="Fermer la sélection">←</button><span class="titre-ecran">Messages</span><span class="conv-compte" id="conv-compte"></span><button type="button" class="conv-epingler" id="conv-epingler" data-action="epinglerSelectionConv" aria-label="Épingler">'+vueIconeEpingle(false)+'</button><button type="button" class="conv-supprimer" data-action="supprimerSelectionConv" aria-label="Supprimer les discussions choisies">'+ICONE_POUBELLE+'</button></div><div id="conv-corps" class="conv-liste"><div class="chat-vide">Chargement…</div></div>';
}

// l = [{ i, nonLus, avatar:{fond,initiale}, titre, quand, produit, vous (true si mon message), apercu, epingle (true si épinglée) }]
function vueConversationsListe(l){
if(!l.length) return '<div class="chat-vide">Aucun message pour l\'instant.<br>Ouvrez un produit et touchez « Message » pour écrire au vendeur.</div>';
return l.map(c=>`<div class="conv${c.nonLus?' nonlu':''}" data-action="ouvrirConversation" data-arg="${c.i}">${vueAvatar('conv-img',c.avatar)}<div class="conv-corps"><div class="conv-haut"><span class="conv-nom">${esc(c.titre)}</span><span class="conv-heure">${c.epingle?vueIconeEpingle(false,'conv-pin'):''}${esc(c.quand)}</span></div><div class="conv-produit">${c.produit?'À propos de : '+esc(c.produit):''}</div><div class="conv-apercu">${c.vous?'Vous : ':''}${esc(c.apercu)}</div></div>${c.nonLus?`<span class="conv-nonlus">${c.nonLus}</span>`:''}</div>`).join('');
}

function vueConversationsErreur(){
return '<div class="chat-vide">Impossible de charger vos messages. Vérifiez votre connexion. <button class="auth-lien" style="width:auto;margin:0 0 0 6px" data-action="reessayerListe">Réessayer</button></div>';
}

// ----- discussion -----
function vueChatPage(){
return `<div class="entete-ecran"><button class="retour-carre" id="chat-retour" data-action="fermerChat" aria-label="Retour">←</button><button class="retour-carre" id="chat-annuler" data-action="annulerSelection" aria-label="Annuler la sélection">←</button><div class="chat-avatar" id="chat-avatar"></div><span class="chat-compte" id="chat-compte"></span><div class="chat-identite"><span class="titre-ecran" id="chat-titre"></span><span class="chat-statut" id="chat-statut">en ligne</span></div><div class="chat-actions" id="chat-actions"></div><button type="button" class="chat-epingler" id="chat-epingler" data-action="epinglerMessages" aria-label="Épingler">${vueIconeEpingle(false)}</button><button type="button" class="chat-supprimer" data-action="supprimerSelection" aria-label="Supprimer les messages choisis"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/></svg></button><button type="button" class="chat-plus" data-action="menuChat" aria-label="Plus d’options"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></button></div>
<div id="chat-epingles"></div>
<div id="chat-produit"></div>
<div id="chat-fil"></div>
<div class="chat-saisie"><div class="chat-erreur" id="chat-erreur"></div><div class="chat-bloque"><span>Contact bloqué.</span><button type="button" data-action="basculerBlocage">Débloquer</button></div><div class="chat-champ"><div class="chat-reponse"><div class="chat-reponse-corps"><div class="chat-reponse-nom" id="chat-reponse-nom"></div><div class="chat-reponse-texte" id="chat-reponse-texte"></div></div><button type="button" class="chat-reponse-fermer" data-action="annulerReponse" aria-label="Annuler la réponse">✕</button></div><div class="chat-champ-ligne"><textarea id="chat-texte" rows="1" placeholder="Écrire un message…" maxlength="1000" autocomplete="off"></textarea><button type="button" id="chat-photo-btn" class="chat-photo" data-action="choisirPhotoChat" aria-label="Envoyer une photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg></button></div></div><div class="chat-vocal" id="chat-vocal"><button type="button" class="vocal-annuler" data-action="annulerVocalChat" aria-label="Annuler l'enregistrement">✕</button><span class="vocal-point"></span><span class="vocal-temps" id="chat-vocal-temps">0:00</span><span class="vocal-texte">Enregistrement…</span><button type="button" class="vocal-envoyer" data-action="envoyerVocalChat" aria-label="Envoyer le vocal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z"/></svg></button></div><input type="file" id="chat-photo-fichier" accept="image/*" hidden><button type="button" id="chat-micro-btn" class="chat-micro" data-action="demarrerVocalChat" aria-label="Enregistrer un message vocal"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button><button id="chat-envoyer" class="chat-envoyer" data-action="envoyerChat" aria-label="Envoyer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button></div>`;
}

// Bandeau des messages épinglés, sous l'en-tête fixe. d = { texte (début du message), total (1 à 3), position (0 = la plus ancienne) }
// Un seul message est montré ; à droite, un trait par message épinglé (aucun s'il n'y en a qu'un), le trait du message montré en vert.
function vueEpinglesChat(d){
let traits='';
if(d.total>1){
traits='<span class="ce-traits">';
for(let i=0;i<d.total;i++) traits+='<i class="ce-trait'+(i===d.position?' actif':'')+'"></i>';
traits+='</span>';
}
return '<div class="chat-epingle" data-action="epingleSuivante" role="button" aria-label="Aller au message épinglé"><span class="ce-icone">'+vueIconeEpingle(false)+'</span><span class="ce-texte">'+esc(d.texte)+'</span>'+traits+'</div>';
}

// Produit dont on parle. d = { nom, prix, ouvrable, fond (valeur CSS prête) }
function vueProduitChat(d){
return `<div class="chat-produit${d.ouvrable?' cliquable':''}"${d.ouvrable?' data-action="voirProduitChat"':''}><div class="cp-img" style="background:${d.fond}"></div><div class="cp-txt"><div class="cp-nom">${esc(d.nom)}</div><div class="cp-prix">${esc(d.prix)}</div></div>${d.ouvrable?'<span class="cp-voir">Voir ›</span>':''}</div>`;
}

function vueChatVide(texte){
return '<div class="chat-vide">'+texte+'</div>';
}

function vueChatErreur(){
return '<div class="chat-vide">Impossible de charger la conversation. Vérifiez votre connexion.<br><button class="auth-lien" style="width:auto" data-action="reessayerChat">Réessayer</button></div>';
}

// Coches sous l'heure d'un de mes messages. etat = 'attente' (pas encore parti) | 'envoye' | 'distribue' | 'lu'
// Pour « distribué » et « lu », la 2e coche passe devant la 1re, qui est coupée autour d'elle (comme WhatsApp).
function vueCoches(etat){
const trace='fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
if(etat==='attente') return '<svg class="coches attente" viewBox="0 0 24 24" aria-label="En attente d’envoi" '+trace+'><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
if(etat==='envoye') return '<svg class="coches" viewBox="0 0 24 24" aria-label="Envoyé" '+trace+'><path d="M6 12.5l3.5 3.5L18.5 7"/></svg>';
return '<svg class="coches'+(etat==='lu'?' lu':'')+'" viewBox="0 0 24 24" aria-label="'+(etat==='lu'?'Lu':'Distribué')+'" '+trace+'><path d="M2 12.5L5.5 16L6.4 15.1"/><path d="M11.1 10.4L14.5 7"/><path d="M8.5 12.5l3.5 3.5L21 7"/></svg>';
}

// Photo dans une bulle. e.media = { chemin, src (adresse prête, ou ''), indispo (true si la photo n'existe plus) }
function vuePhotoBulle(e){
const m=e.media;
return '<div class="bulle-photo'+(m.src?' prete':'')+'" data-action="voirPhotoChat" data-arg="'+esc(e.mid)+'"><img data-media="'+esc(m.chemin)+'" alt="Photo" draggable="false"'+(m.src?' src="'+esc(m.src)+'"':'')+'><span class="bulle-photo-etat">'+(m.src?'':(m.indispo?'Photo indisponible':'Chargement…'))+'</span></div>';
}

// Durée d'un vocal : 75 secondes devient 1:15
function dureeVocalTexte(secondes){
const s=Math.max(0,Math.round(Number(secondes)||0));
return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}

// Vocal dans une bulle (e.media.type === 'vocal') : bouton lecture, barre de progression, durée
function vueVocalBulle(e){
const m=e.media;
return '<div class="bulle-vocal'+(m.indispo?' indispo':'')+'" data-media="'+esc(m.chemin)+'" data-vocal="'+esc(e.mid)+'" data-duree="'+esc(String(m.duree||0))+'"><button type="button" class="vocal-lecture" data-action="lireVocalChat" data-arg="'+esc(e.mid)+'" aria-label="Écouter le vocal"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="vocal-play" d="M8 5.5v13l11-6.5z"/><path class="vocal-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button><div class="vocal-barre"><span class="vocal-progres"></span></div><span class="vocal-duree">'+(m.indispo?'Indisponible':dureeVocalTexte(m.duree))+'</span></div>';
}

// Photo agrandie (un toucher n'importe où la ferme)
function vueVisionneusePhoto(src){
return '<div class="visionneuse" id="visionneuse" data-action="fermerPhotoChat"><button type="button" class="visionneuse-fermer" data-action="fermerPhotoChat" aria-label="Fermer">✕</button><img src="'+esc(src)+'" alt="Photo"></div>';
}

// Le fil. l = liste d'éléments :
//  { type:'jour', texte } | { type:'sujet', texte, produitId ('' si non cliquable) }
//  { type:'supprime', miens, heure, premier } | { type:'bulle', miens, premier (true si c'est le 1er message d'une série du même auteur : la bulle a alors sa « queue » >), attente, actionnable (tout message non supprimé : appui long = le choisir pour le supprimer), mid, texte (HTML prêt), heure, etat ('' si ce n'est pas mon message),
//    media (null, ou { chemin, src, indispo } : photo à la place du texte),
//    citation (null, ou { id ('' si le message d'origine n'est plus là), auteur, moi (true si c'est mon message), texte } : le message auquel celui-ci répond) }
// La bulle s'adapte à son texte ; l'heure (et les coches) se place en bas à droite, à côté du texte s'il y a de la place.
function vueFilChat(l){
return l.map(e=>{
if(e.type==='jour') return '<div class="chat-jour">'+esc(e.texte)+'</div>';
if(e.type==='sujet') return '<div class="chat-sujet'+(e.produitId?' cliquable':'')+'"><span'+(e.produitId?' data-action="ouvrirProduitId" data-arg="'+esc(e.produitId)+'"':'')+'>À propos de : '+esc(e.texte)+'</span></div>';
if(e.type==='supprime') return '<div class="bulle '+(e.miens?'moi':'autre')+(e.premier?' queue':'')+' supprime">'+(e.premier?'<span class="bulle-queue"></span>':'')+'<i>Message supprimé</i><span class="bulle-meta"><span class="bulle-heure">'+esc(e.heure)+'</span></span></div>';
return '<div class="bulle '+(e.miens?'moi':'autre')+(e.premier?' queue':'')+(e.attente?' attente':'')+(e.actionnable?' touchable':'')+'"'+(e.actionnable?' data-attente="'+(e.attente?'1':'')+'"':'')+' data-mid="'+esc(e.mid)+'">'+(e.premier?'<span class="bulle-queue"></span>':'')+(e.citation?'<div class="bulle-citation '+(e.citation.moi?'de-moi':'de-autre')+(e.citation.id?' cliquable':'')+'"'+(e.citation.id?' data-action="allerAuMessage" data-arg="'+esc(e.citation.id)+'"':'')+'><div class="bulle-citation-nom">'+esc(e.citation.auteur)+'</div><div class="bulle-citation-texte">'+esc(e.citation.texte)+'</div></div>':'')+(e.media?(e.media.type==='vocal'?vueVocalBulle(e):vuePhotoBulle(e)):'<span class="bulle-txt">'+e.texte+'</span>')+'<span class="bulle-meta"><span class="bulle-heure">'+esc(e.heure)+'</span>'+(e.etat?vueCoches(e.etat):'')+'</span></div>';
}).join('');
}
