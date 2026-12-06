// Données : messages entre acheteurs et vendeurs
// filtre = fragment de requête fourni par filtreConversation()
Donnees.messages={
toutes(s){return Donnees._lire(s,'messages?select=*&order=created_at.desc&limit=500');},
nonLus(s){return Donnees._lire(s,'messages?select=id&lu=eq.false&expediteur_id=neq.'+s.user_id+'&limit=99');},
// Détail des non lus (pour les notifications)
nonLusDetail(s,uid){return Donnees._lire(s,'messages?select=id,expediteur,expediteur_id,texte,produit,produit_id,vendeur_id,acheteur_id,created_at&lu=eq.false&expediteur_id=neq.'+uid+'&order=created_at.desc&limit=99');},
conversation(s,filtre,incremental){return Donnees._lire(s,'messages?select=*&'+filtre+(incremental?'&order=created_at.desc&limit=40':'&order=created_at.asc&limit=300'));},
// Prévient l'expéditeur que ses messages sont arrivés sur mon téléphone (colonne distribue)
marquerDistribues(s,ids){return Donnees._ecrire(s,'PATCH','messages?id=in.('+ids.join(',')+')&distribue=eq.false&expediteur_id=neq.'+s.user_id,{distribue:true},'return=minimal');},
marquerLus(s,filtre){return Donnees._ecrire(s,'PATCH','messages?'+filtre+'&expediteur_id=neq.'+s.user_id+'&lu=eq.false',{lu:true},'return=minimal');},
// Messages complets à partir de leurs identifiants (notifications : on ne connaît d'abord qu'une partie du message)
parIds(s,ids){return Donnees._lire(s,'messages?select=*&id=in.('+ids.join(',')+')');},
// Ce téléphone existe (une ligne par téléphone et par compte ; voir supabase-appareils-receptions.sql)
enregistrerAppareil(s,appareilId){return Donnees._ecrire(s,'POST','appareils?on_conflict=user_id,id',{id:appareilId,user_id:s.user_id,vu_le:new Date().toISOString()},'resolution=merge-duplicates,return=minimal');},
// Marque / modèle de ce téléphone : réservé à l'administrateur (fonction serveur, aucune lecture possible côté utilisateur)
enregistrerAppareilInfo(s,appareilId,info){return Donnees._rpc(s,'enregistrer_appareil_info',{p_appareil:appareilId,p_marque:info.marque||'',p_modele:info.modele||'',p_systeme:info.systeme||''});},
// Accusé de réception : ce téléphone a ENREGISTRÉ ces messages (un accusé par message et par téléphone, les doublons sont ignorés)
accuser(s,appareilId,ids){return Donnees._ecrire(s,'POST','receptions?on_conflict=message_id,appareil_id',ids.map(id=>({message_id:id,appareil_id:appareilId,user_id:s.user_id})),'resolution=ignore-duplicates,return=minimal');},
envoyer(s,corps){return Donnees._ecrire(s,'POST','messages',corps,'return=representation');},
supprimer(s,id){return Donnees._rpc(s,'supprimer_mon_message',{p_id:String(id)});},
contactsAcheteurs(s){return Donnees._rpc(s,'contacts_acheteurs');},
// Connexion temps réel (messages reçus instantanément) ; renvoie le WebSocket
ouvrirTempsReel(){return new WebSocket(SUPABASE_URL.replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(SUPABASE_KEY)+'&vsn=1.0.0');}
};
