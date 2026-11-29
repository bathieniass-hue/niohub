// Mes achats : logique seulement (chargement, recherche, annulation, avis, contact vendeur).
// L'affichage : ecran-achats.js (vueAchats…). Les clics : ecran-liaisons.js (actions achatDetail, achatsRecherche, achatsListe, retourAchats, avisAchat, annulerAchat).
const PAGE_ACHATS='achats-page';
const PAGE_ACHAT_DETAIL='achats-detail';
let achatsCache=[];
let origineAchats='accueil';
let filtreAchats='tout';

const montrerAvantAchats=montrer;
montrer=function(vue){
  [PAGE_ACHATS,PAGE_ACHAT_DETAIL].forEach(id=>{const el=document.getElementById(id);if(el&&id!==vue) el.style.display='none';});
  montrerAvantAchats(vue);
};

function pageAchats(id){
  let p=document.getElementById(id);
  if(!p){
    p=document.createElement('div');
    p.id=id;
    p.className='page';
    document.body.appendChild(p);
  }
  return p;
}

function afficherPageAchats(id){
  montrer(id);
  const el=document.getElementById(id);
  if(el) el.style.display='block';
  window.scrollTo(0,0);
}

function retourListeAchats(){
  dessinerListeAchats(); // le statut affiché est à jour (annulation faite depuis le détail)
  afficherPageAchats(PAGE_ACHATS);
}

function retourAchats(){
  montrer(origineAchats==='profil'?'profil':'accueil');
}

function couleurStatut(st){
  if(st==='Livrée') return '#0E6B47';
  if(st==='Expédiée') return '#1B5FA8';
  if(st==='Annulée') return '#B4291A';
  return '#B4541A';
}

function achatParId(id){
  return achatsCache.find(c=>String(c.id)===String(id))||null;
}

async function voirAchats(){
  origineAchats=(typeof vueCourante!=='undefined'&&vueCourante==='profil')?'profil':'accueil';
  const s=await sessionValide();
  if(!s||!s.user_id){bandeau('Connectez-vous dans Profil.');montrer('profil');return;}
  const p=pageAchats(PAGE_ACHATS);
  p.innerHTML=vueAchats();
  installerRechercheAchats();
  filtreAchats='tout';
  document.getElementById('ach-puces').innerHTML=vuePuces(pucesPourFiltre(filtreAchats),'achatsFiltre');
  afficherPageAchats(PAGE_ACHATS);
  try{
    const r=await Donnees.commandes.deAcheteur(s);
    if(!r.ok) throw new Error(r.status);
    achatsCache=(await r.json()).filter(c=>!c.masque_acheteur);   // les achats supprimés par l'acheteur ne reviennent pas
    try{
      // Les photos viennent du catalogue et les noms des boutiques du cache des boutiques : on les complète si besoin
      if(achatsCache.some(c=>c.produit_id&&!distants.some(x=>String(x.id)===String(c.produit_id)))) await assurerCatalogueComplet();
      if(!boutiquesCache.length) await chargerBoutiquesCache();
    }catch(e){}
    dessinerListeAchats();
  }catch(e){
    document.getElementById('liste-achats').innerHTML=vueAchatsErreur();
  }
}

// Dessine la liste d'après achatsCache et la recherche : au chargement, au retour du détail et pendant la frappe
function dessinerListeAchats(){
  const zone=document.getElementById('liste-achats');
  if(!zone) return;
  if(!achatsCache.length){zone.textContent='Vous n\'avez pas encore passé de commande.';return;}
  const champ=document.getElementById('ach-recherche');
  const q=(champ?champ.value:'').trim().toLowerCase();
  const l=[];
  achatsCache.forEach(c=>{
    const st=c.statut||'À préparer';
    const b=boutiquesCache.find(x=>x.user_id===c.vendeur_id);
    const vendeur=b&&b.nom?b.nom:'';
    const texte=[c.produit,vendeur,st].map(t=>String(t||'').toLowerCase()).join(' ');
    if(q&&!texte.includes(q)) return;
    if(!statutCorrespond(filtreAchats,st)) return;
    l.push({id:c.id,fond:fondProduitCommande(c),produit:c.produit,quantite:c.quantite,vendeur:vendeur,total:c.total?Number(c.total).toLocaleString('fr-FR')+' FCFA':'',statut:st,couleur:couleurStatut(st),date:dateCommandeTexte(c),enCours:st!=='Livrée'&&st!=='Annulée'});
  });
  if(!l.length){zone.textContent=q?'Aucun achat ne correspond à « '+q+' ».':'Aucun achat dans cette catégorie.';return;}
  zone.innerHTML=vueAchatsListe({achats:l});
}

// Loupe en haut à droite : ouvre ou ferme la barre de recherche des achats
function basculerRechercheAchats(){
  const barre=document.getElementById('ach-barre');
  const champ=document.getElementById('ach-recherche');
  if(!barre||!champ) return;
  const ouvre=!barre.classList.contains('ouvert');
  barre.classList.toggle('ouvert',ouvre);
  if(ouvre){champ.focus();}
  else{champ.value='';champ.blur();dessinerListeAchats();}
}

// Puces du haut (Tout, En cours, À préparer…) : la liste ne montre que les achats de ce statut
function choisirFiltreAchats(cle){
  filtreAchats=cle;
  marquerPuce('ach-puces',cle);
  dessinerListeAchats();
}

function installerRechercheAchats(){
  const champ=document.getElementById('ach-recherche');
  if(!champ) return;
  champ.addEventListener('input',()=>dessinerListeAchats());
  champ.addEventListener('keydown',e=>{if(e.key==='Enter') champ.blur();});
}

async function telephoneVendeur(commande){
  try{
    // 1) La boutique exacte de la commande (si la colonne boutique_id existe)
    if(commande.boutique_id){
      const r=await Donnees.boutiques.telephoneParId(commande.boutique_id);
      if(r.ok){
        const l=await r.json();
        if(l[0]&&l[0].telephone) return l[0].telephone;
      }
    }
    // 2) Repli : la boutique la plus récente du vendeur (plus fiable que la plus ancienne)
    if(commande.vendeur_id){
      const r=await Donnees.boutiques.telephoneParVendeur(commande.vendeur_id);
      if(!r.ok) return '';
      const l=await r.json();
      return (l[0]&&l[0].telephone)||'';
    }
    return '';
  }catch(e){return '';}
}

// Resynchronise un seul achat (statut à jour, sans recharger toute la liste)
async function rafraichirAchat(id){
  const s=await sessionValide();
  if(!s||!s.user_id) return;
  try{
    const r=await Donnees.commandes.statutPourAcheteur(s,id);
    if(!r.ok) return;
    const l=await r.json();
    if(!l[0]) return;
    const c=achatParId(id);
    if(c) c.statut=l[0].statut;
  }catch(e){}
}

function voirAchatDetail(id){
  const c=achatParId(id);
  if(!c) return;
  const st=c.statut||'À préparer';
  const total=c.total?Number(c.total).toLocaleString('fr-FR')+' FCFA':'Non indiqué';
  const boutique=boutiquesCache.find(x=>x.user_id===c.vendeur_id);
  const fini=commandeTerminee(st);
  const p=pageAchats(PAGE_ACHAT_DETAIL);
  p.innerHTML=vueAchatDetail({
    id:c.id,
    fond:fondProduitCommande(c),
    produit:c.produit,
    quantite:String(c.quantite),
    total:total,
    statut:st,
    couleur:couleurStatut(st),
    boutique:(boutique&&boutique.nom)||'Non indiquée',
    adresse:c.adresse||'Non indiquée',
    paiement:c.paiement||'Non indiqué',
    commande:dateLongue(c.created_at),
    fin:(fini&&c.updated_at)?(st==='Livrée'?'Livrée le ':'Annulée le ')+dateLongue(c.updated_at):'',
    peutAvis:st==='Livrée',
    peutAnnuler:st==='À préparer'
  });
  afficherPageAchats(PAGE_ACHAT_DETAIL);
  telephoneVendeur(c).then(t=>vueContactVendeur(t?lienWhatsapp(t):''));
}

function donnerAvisAchat(id){
  const c=achatParId(id);
  if(!c) return;
  avisVendeurCourant=c.vendeur_id;
  voirAvis();
}

async function annulerAchat(id){
  const c=achatParId(id);
  if(!c) return;
  if(!(await confirmer('Votre commande de « '+(c.produit||'')+' » sera annulée et le vendeur sera prévenu.',{titre:'Annuler cet achat ?',ok:'Annuler l\'achat',danger:true}))) return;
  const s=await sessionValide();
  if(!s||!s.user_id){bandeau('Connectez-vous dans Profil.');return;}
  try{
    const r=await Donnees.commandes.annulerAchat(s,c.id);
    if(!r.ok) throw new Error(r.status);
    const ok=await r.json();
    if(ok===true){
      c.statut='Annulée';
      bandeau('Achat annulé');
      voirAchatDetail(id); // reste sur le détail, statut à jour
    }else{
      // Le serveur dit non (déjà expédié) : on resynchronise pour que le bouton disparaisse
      await rafraichirAchat(id);
      bandeau('Cet achat ne peut plus être annulé : le vendeur l\'a déjà expédié.','erreur');
      voirAchatDetail(id);
    }
  }catch(e){
    bandeau('Annulation impossible. Vérifiez votre connexion.','erreur');
  }
}

// Supprimer un achat de sa liste (balayage + poubelle, ou appui long) : seulement s'il est livré ou annulé.
// Le vendeur garde sa commande de son côté.
async function supprimerAchat(id){
  const c=achatParId(id);
  if(!c) return;
  const st=c.statut||'À préparer';
  if(!commandeTerminee(st)){
    fermerLignesCmd();
    bandeau(st==='Expédiée'
      ?'Cet achat est déjà expédié : vous pourrez le supprimer une fois livré ou annulé.'
      :'Cet achat est en cours : annulez-le d\'abord pour pouvoir le supprimer.','erreur');
    return;
  }
  if(!(await confirmer('« '+(c.produit||'')+' » sera retiré de votre liste. Le vendeur garde cette commande de son côté.',{titre:'Supprimer cet achat ?',ok:'Supprimer',annuler:'Annuler',danger:true}))){fermerLignesCmd();return;}
  const s=await sessionValide();
  if(!s||!s.user_id){bandeau('Connectez-vous dans Profil.');return;}
  try{
    const r=await Donnees.commandes.masquerAchat(s,c.id);
    if(!r.ok) throw new Error(r.status);
    if((await r.json())!==true){
      bandeau('Cet achat ne peut pas être supprimé pour le moment.','erreur');
      return;
    }
  }catch(e){
    bandeau('Suppression impossible. Vérifiez votre connexion.','erreur');
    return;
  }
  achatsCache=achatsCache.filter(x=>String(x.id)!==String(id));
  bandeau('Achat supprimé');
  dessinerListeAchats();
}
