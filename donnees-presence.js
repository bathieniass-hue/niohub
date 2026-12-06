// Données : présence (en ligne). Fonctions serveur seulement : la table presence_utilisateurs n'est lisible que par l'administrateur.
Donnees.presence={
// Signal de vie : renvoie (true/false) si mon statut est visible des autres. p_messages = je suis dans la section Messages.
signaler(s,dansMessages){return Donnees._rpc(s,'signaler_presence',{p_messages:!!dansMessages});},
// Réglage « Afficher mon statut en ligne »
definirVisible(s,visible){return Donnees._rpc(s,'definir_statut_visible',{p_visible:!!visible});},
// Cette personne est-elle en ligne dans Messages (et ai-je le droit de le savoir) ?
estEnLigne(s,autreId){return Donnees._rpc(s,'statut_en_ligne',{p_autre:autreId});}
};
