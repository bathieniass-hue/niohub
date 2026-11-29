// Données : blocages, discussions effacées et signalements entre personnes.
// Tables Supabase : blocages, discussions_effacees, signalements (voir supabase-menu-chat.sql).
Donnees.contacts={
// Personnes que j'ai bloquées
blocages(s){return Donnees._lire(s,'blocages?select=bloque_id&bloqueur_id=eq.'+s.user_id);},
bloquer(s,id){return Donnees._ecrire(s,'POST','blocages',{bloqueur_id:s.user_id,bloque_id:id},'resolution=ignore-duplicates,return=minimal');},
debloquer(s,id){return Donnees._ecrire(s,'DELETE','blocages?bloqueur_id=eq.'+s.user_id+'&bloque_id=eq.'+id,undefined,'return=minimal');},
// Discussions que j'ai effacées : les messages d'avant cette date ne s'affichent plus pour moi
effacements(s){return Donnees._lire(s,'discussions_effacees?select=acheteur_id,vendeur_id,efface_le&user_id=eq.'+s.user_id);},
// Fonction serveur : note l'heure d'effacement (heure du serveur) et la renvoie
effacer(s,acheteurId,vendeurId){return Donnees._rpc(s,'effacer_discussion',{p_acheteur:acheteurId,p_vendeur:vendeurId});},
// corps = { signale_id, acheteur_id, vendeur_id, motif, extrait }
signaler(s,corps){return Donnees._ecrire(s,'POST','signalements',Object.assign({auteur_id:s.user_id},corps),'return=minimal');}
};
