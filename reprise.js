/*
=====================================================================
NioHub : RÈGLES IMPORTANTES ET PROMPT DE REPRISE
=====================================================================
Ce fichier ne contient QUE des commentaires. Il n'est chargé nulle part
(ni index.html, ni sw.js, ni diagnostic.js) : il ne peut donc rien casser,
et le changer ne demande PAS de nouveau numéro de version.
À relire en premier avec GUIDE.md. À mettre à jour à chaque fin d'étape.

---------------------------------------------------------------------
1. QUI ET COMMENT
---------------------------------------------------------------------
- Le développeur est débutant et travaille depuis son téléphone.
- Toujours répondre en français, simplement.
- Après chaque étape : dire les RISQUES et proposer des TESTS.
- Ne coder qu'après avoir détaillé ce qui change et comment le tester.
- UNE seule modification à la fois : code, test, validation, puis la suivante.
- À chaque livraison ou fin d'étape : terminer par un prompt de reprise à jour.

---------------------------------------------------------------------
2. RÈGLES DE LIVRAISON
---------------------------------------------------------------------
- Tous les fichiers sont à la racine, sans dossier (l'envoi GitHub sur
  téléphone ne garde pas les dossiers). Deux fichiers ne portent jamais
  le même nom.
- Un nouveau fichier JS chargé par le site se déclare à 3 endroits :
  index.html (balise script), sw.js (liste FICHIERS) et, s'il définit une
  fonction importante, diagnostic.js (liste ATTENDUS).
- Deux fonctions ne portent jamais le même nom : la dernière chargée écrase
  l'autre, sans erreur.
- À chaque livraison qui change le site : changer NIOHUB_VERSION dans
  version.js (seule source), sinon les téléphones gardent d'anciennes copies.
- Livrer un ZIP à plat contenant seulement les fichiers modifiés.
- Vérifier la syntaxe avec node (node --check) avant de livrer.
- Supabase (SQL) : le code prêt à copier est donné dans la réponse, pas de
  fichier .sql à télécharger.
- Les couches ne se mélangent pas : écrans (HTML seulement), liaisons
  (ecran-liaisons.js), données (donnees-*.js : seuls échanges avec Supabase),
  moteur (logique sans HTML).

---------------------------------------------------------------------
3. PRINCIPE LOCAL-FIRST DES MESSAGES
---------------------------------------------------------------------
- Les messages sont stockés sur les téléphones (IndexedDB niohub_messages).
- Le serveur Supabase est une file temporaire, jusqu'à l'accusé (ACK) du
  destinataire.
- Les commandes et données commerciales restent sur Supabase.
- Sécurité de la purge : on ne supprime du serveur que si le message est
  sûrement enregistré sur les téléphones, et après un délai. Les 10 derniers
  messages de chaque discussion restent toujours sur le serveur.
- Les messages purgés vont dans messages_corbeille (14 jours) et peuvent être
  restaurés avec restaurer_messages_corbeille. Le nettoyage de la corbeille
  est planifié avec pg_cron (tous les jours à 03:00 UTC).

---------------------------------------------------------------------
4. OÙ EN EST LE CHANTIER
---------------------------------------------------------------------
Fait : étapes 1 à 5 (base locale, client_id, affichage local, accusés par
appareil, restriction UPDATE, purge avec corbeille et tâche de nettoyage).
La purge des messages elle-même reste manuelle : purger_messages(p_max, true).

À faire, une modification à la fois :
  a) FAIT, version p3w8n5t2x7 (2a + 2a-bis), à tester : sélection des messages
     reçus + « supprimer pour moi », vraiment effacé du téléphone. Numéros
     gardés dans localStorage niohub_masques_v1_<uid> (liste des masqués),
     message effacé de IndexedDB (supprimerMessagesLocaux) et jamais recopié
     quand le serveur le renvoie (enregistrerMessagesLocauxIds saute les
     masqués) ; filtre commun filtrerMessagesEfface dans menu-chat.js.
     Que mes messages choisis = suppression pour tout le monde comme avant ;
     au moins un message reçu = « pour moi » seulement.
     Conséquence connue : un message masqué avant son accusé n'est pas purgé
     du serveur (sens sûr).
  b) FAIT, version x4c9r6b1j8, à tester : fenêtre à 3 boutons « Supprimer pour
     tout le monde » / « Supprimer pour moi » / « Annuler » (choisirSuppression
     dans bandeau.js, vue dans ecran-bandeau.js, style .confirm-actions.colonne).
     « Pour tout le monde » seulement si TOUS les messages envoyés choisis sont
     encore sur le serveur (messagesEncoreSurServeur, via Donnees.messages.parIds) ;
     sinon (purgé, ou pas de connexion) « pour moi » seulement, avec explication.
     Un message reçu dans la sélection = « pour moi » seulement, comme en a).
  c) Étape 6 : médias en stockage temporaire (7 jours proposé, à valider).
  d) Étape 7 : sauvegarde Google facultative.
  e) Planifier la purge automatique des messages (après observation).
  f) Notifications push qui ne fonctionnent plus : à traiter séparément.
  g) Contrôle de la tâche de nettoyage de la corbeille le 16 décembre.

---------------------------------------------------------------------
5. PROMPT DE REPRISE (à coller au début d'une nouvelle conversation,
   avec le ZIP du dépôt)
---------------------------------------------------------------------
« Je continue NioHub (PWA JavaScript pur + Supabase, Sénégal). Lis d'abord
GUIDE.md et reprise.js dans le ZIP joint, puis version.js pour confirmer la
version. Je suis débutant, je travaille depuis mon téléphone : explique
simplement, en français, avec les risques et les tests. Ne code qu'après
m'avoir détaillé ce qui change et comment le tester, une modification à la
fois. Où on en est : chantier Local-First des messages, étapes 1 à 5 faites ;
points a et b livrés (version x4c9r6b1j8, à tester) ; prochaines : étape 6 (médias),
puis le reste de la liste de reprise.js. Termine chaque étape par
un prompt de reprise à jour. »
=====================================================================
*/
