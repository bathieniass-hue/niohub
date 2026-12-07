// Bandeau de connexion : uniquement du HTML, aucune logique (voir connexion.js).
// Le style est dans style.css (#bandeau-connexion, classes cx-hors / cx-ok / ouvert).

// Le bandeau vide, à poser dans la page
function vueBandeauConnexion(){
const b=document.createElement('div');
b.id='bandeau-connexion';
b.setAttribute('role','status');
b.setAttribute('aria-live','polite');
return b;
}

// Contenu du bandeau : etat = 'hors' (wifi barré + « Vous êtes hors ligne ») ou 'ok' (wifi + « Connexion rétablie »)
function vueContenuConnexion(etat){
const barre=etat!=='ok';
const icone='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
+'<path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.4a10 10 0 0 1 14 0"/><path d="M8.5 15.9a5 5 0 0 1 7 0"/>'
+'<circle cx="12" cy="19.4" r="0.7" fill="currentColor"/>'
+(barre?'<path d="M3 3l18 18"/>':'')
+'</svg>';
return icone+'<span>'+(barre?'Vous êtes hors ligne':'Connexion rétablie')+'</span>';
}
