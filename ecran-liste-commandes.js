// Éléments communs aux listes « Mes achats » et « Commandes » : puces de filtre et lignes
// (en deux blocs, avec la poubelle qui apparaît au balayage). Uniquement du HTML, aucune logique.
// Les données arrivent prêtes depuis achats.js et boutique.js. Les gestes (balayage, appui long) : liste-commandes.js.
// Les clics déclarent leur intention avec data-action (voir ecran-liaisons.js). Le style : style.css.

const ICONE_POUBELLE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/></svg>';

// Les puces de filtre. l = [{ cle, libelle, actif }] ; action = nom de l'action du clic (data-arg = cle)
function vuePuces(l,action){
return l.map(p=>`<button type="button" class="cmd-puce${p.actif?' on':''}" data-action="${esc(action)}" data-arg="${esc(p.cle)}">${esc(p.libelle)}</button>`).join('');
}

// La liste en deux blocs : en cours, puis terminées.
// d = { ouvrir (action d'un clic sur la ligne), supprimer (action de la poubelle), titreFini,
//       items:[{ arg (donnée de l'action ouvrir), id (donnée de l'action supprimer), fond (valeur CSS prête), produit, quantite,
//                second (client ou boutique), total (texte prêt ou ''), statut, couleur, date (texte prêt), enCours }] }
function vueListeCmd(d){
const ligne=c=>`<div class="cmd-swipe"><button type="button" class="cmd-poubelle" data-action="${esc(d.supprimer)}" data-arg="${esc(c.id)}" aria-label="Supprimer">${ICONE_POUBELLE}</button><div class="cmd-ligne" data-action="${esc(d.ouvrir)}" data-arg="${esc(c.arg)}"><div class="cmd-photo" style="background:${c.fond}"></div><div class="cmd-corps"><div class="cmd-haut"><div class="name">${esc(c.produit)} × ${esc(c.quantite)}</div><span class="cmd-statut" style="color:${c.couleur}">${esc(c.statut)}</span></div>${c.second?`<div class="cmd-client">${esc(c.second)}</div>`:''}${c.total?`<div class="cmd-prix">${esc(c.total)}</div>`:''}<div class="cmd-date">${esc(c.date)}</div></div><span class="cmd-fleche">›</span></div></div>`;
const bloc=(titre,items)=>items.length?`<div class="titre-section">${titre} (${items.length})</div><div class="liste cmd-bloc">${items.map(ligne).join('')}</div>`:'';
return bloc('En cours',d.items.filter(c=>c.enCours))+bloc(d.titreFini,d.items.filter(c=>!c.enCours));
}
