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
  Marque du téléphone, visible par l'ADMINISTRATEUR seulement : FAIT et TESTÉ (version d4k8s3w7n2). Table appareils_infos (aucun droit pour
     les utilisateurs, lecture admin via est_admin()), écriture par la fonction enregistrer_appareil_info. App : appareil-info.js
     (detecterAppareilNioHub, declarerInfoAppareil ; appelée par assurerAppareil dans messages.js ; Donnees.messages.enregistrerAppareilInfo).
     Android + Chrome = marque et modèle ; iPhone = « iPhone » sans modèle. Attention : Donnees est un « const » (pas dans window) : tester avec typeof Donnees.
     Admin : carte « Présence et téléphones » sur la fiche d'un profil (carteAppareils dans admin.js).

  Présence « en ligne » (demande du développeur) : l'administrateur voit « en ligne » dès que l'appli est ouverte ; entre utilisateurs, seulement
     quand l'autre est dans la section Messages.
     Livraison 1 FAIT, version f9r2c6j5v8, à tester : SQL appliqué (table presence_utilisateurs lisible par l'admin seulement ; fonctions
     signaler_presence(p_messages), definir_statut_visible(p_visible), statut_en_ligne(p_autre) : conversation existante + pas de blocage + les deux visibles).
     App : presence.js (signal de vie toutes les 30 s quand l'appli est visible ; « en ligne » = signal de moins de 75 s) et donnees-presence.js
     (nouveaux, déclarés dans index.html, sw.js ; presence.js aussi dans diagnostic.js). Admin : ligne « En ligne maintenant / Dernière activité ».
     Livraison 1 : FAIT et TESTÉ (version f9r2c6j5v8).
     Livraison 2 FAIT, version h5t9y3m6c4, TESTÉE : « en ligne » sous le nom dans l'en-tête du chat (div .chat-identite + span #chat-statut dans
     ecran-messages.js ; affiché par la classe « en-ligne » sur #chat, style.css fin du fichier) ; presence.js enveloppe ouvrirChat, fermerChat et
     voirConversations (signal immédiat en entrant dans Messages), vérifie l'autre personne (Donnees.presence.estEnLigne) à l'ouverture puis toutes les 30 s ;
     réglage « Statut en ligne : Visible / Masqué » dans Paramètres (ecran-parametres.js, parametres.js, action statutVisible dans ecran-liaisons.js ;
     choisirStatutVisible dans presence.js ; gardé sur le serveur par compte ; section cachée si non connecté). Masqué = on ne se montre pas ET on ne voit
     plus les autres ; l'administration voit toujours (dit dans le texte des Paramètres). Règle serveur testée (transaction annulée) : en ligne = oui ;
     signal de plus de 75 s, masqué, bloqué, inconnu = non. Limite : jusqu'à ~75 s de retard après la sortie de Messages ou la fermeture de l'appli.
     Livraison 3 FAIT, version k3w8n5d2r7, à tester : signal « hors ligne » (fonction serveur signaler_hors_ligne ; Donnees.presence.horsLigne en fetch keepalive
     avec la session en mémoire, envoyé sur visibilitychange=hidden et pagehide, une seule fois grâce à « parti ») ; entrée/sortie de Messages = signal immédiat
     (enveloppe de montrer() dans presence.js) ; vérification de l'autre dans le chat toutes les 15 s (lecture seule), signal de vie toujours toutes les 30 s ;
     colonne presence_utilisateurs.en_ligne (en ligne = en_ligne ET signal de moins de 75 s) ; vu_messages remis à null hors Messages.
     Temps passé : table presence_jours (user_id, jour UTC = heure du Sénégal, secondes_app, secondes_messages), alimentée par signaler_presence (écart depuis le signal
     précédent, 45 s max) et signaler_hors_ligne (30 s max) ; nettoyage pg_cron « nettoyer-presence-jours » chaque nuit à 03:10 (plus de 90 jours supprimés).
     Admin : carte « Temps en ligne » (carteTemps dans admin.js : aujourd'hui, 7 jours, 30 jours, détail par jour). Texte des Paramètres mis à jour (temps passé).
     Testé côté serveur (transaction annulée) : 20 s + 10 s = 30 s cumulés, hors ligne immédiat, un utilisateur ne peut pas lire presence_jours.
     Livraison 3 TESTÉE par le développeur (version k3w8n5d2r7).
     Livraison 4 FAIT, version m6p2v8s4x9, à tester : ÉCONOMIES SUPABASE (offre gratuite). Signal de vie toutes les 60 s (au lieu de 30), « en ligne » = signal de
     moins de 150 s (serveur statut_en_ligne et admin.js) ; le temps passé reste « en attente » sur la ligne de présence (colonnes secondes_attente et
     secondes_attente_messages) et n'est écrit dans presence_jours que toutes les 300 s ou à la sortie (signaler_hors_ligne) : une écriture sur deux en moins ;
     pause d'inactivité : 2 min sans toucher (touchstart, pointerdown, keydown, scroll, click) = « hors ligne » puis plus aucun signal, le premier toucher relance
     (verification locale toutes les 20 s, sans requête). La vérification de l'autre dans le chat reste à 15 s (lecture seule), en pause aussi. L'admin additionne le
     temps en attente aux totaux (carteTemps). Testé côté serveur (transaction annulée) : 60 s en attente, 340 s transférées au-delà de 300 s, sortie = 375 s, hors ligne.
     Contrôle gratuit conseillé : Supabase > Usage (Egress, Realtime Messages) pour voir la marge (quotas gratuits : 5 Go de sorties, 2 millions de messages Realtime).
     Idée possible plus tard : Realtime Presence (zéro écriture), non testable sans deux téléphones ; bouton « Actualiser » et liste « en ligne maintenant » dans l'admin.
     Livraison 5 FAIT (admin.js seulement, pas de nouvelle version : admin n'est pas dans le cache de l'appli), à tester : bouton « Actualiser » sur la fiche d'un profil
     (zonePresence : relit seulement Présence, Téléphones et Temps en ligne, affiche « Mis à jour à hh:mm:ss », ne touche pas aux champs en cours de modification) ;
     filtre « En ligne maintenant » dans l'onglet Profils (filtrerEnLigne : lit presence_utilisateurs, en_ligne ET signal de moins de 150 s, 100 personnes au plus,
     puis ouvre la liste avec user_id=in.(...) ; bouton Actualiser dans la barre du filtre, sans ajouter d'étape au bouton Retour). Aucun SQL, aucun réglage nouveau.
     Demande du développeur : l'application admin demande beaucoup de réglages, garder les nouveautés simples (brancher sur l'existant, ni écran ni réglage en plus).
     Livraison 5 TESTÉE ou en cours de test par le développeur (admin : Actualiser + filtre En ligne maintenant).
     Livraison 6 FAIT, version p2q7h4t9z5, à tester : PLUSIEURS COMPTES SUR UN TÉLÉPHONE. Demande du développeur : changer de compte toujours possible, la
     connexion d'un autre compte n'efface plus rien, chaque compte ne charge que ses propres données et produits. Avant : une seule note « masqué » (niohub_masque_v1),
     un autre compte effaçait tout. Maintenant (compte.js) : liste niohub_masques_comptes_v1 = { numéroDeCompte: dateLimite } ; à la déconnexion le compte y est ajouté
     (NIOHUB_MASQUE_JOURS jours, config.js) ; la connexion d'un compte le retire de la liste ; seul un compte dont la date est dépassée est effacé, et SEUL lui
     (purgerCompteLocal -> effacerDonneesDeCompte dans donnees-messages-locales.js, qui appelle effacerMessagesLocauxDe, effacerMediasLocauxDe (donnees-medias.js)
     et effacerDonneesHorsLigneDe (donnees-hors-ligne.js)). comptesGardes() = compte connecté + comptes de la liste + « anon » (utilisé par nettoyerComptesOublies et
     par messages.js pour les accusés en attente). L'ancienne note à un seul compte est reprise dans la liste puis retirée (lireMasques). Clé niohub_rattrapage_acks_v1_
     ajoutée aux données par compte. Si un AUTRE compte se connecte dans la même ouverture de l'appli (variable uidActifPage dans sauverTokens), la page se recharge
     une fois pour ne rien garder en mémoire de l'ancien compte. Rangement par compte déjà en place : niohub_donnees (clé uid|url), niohub_messages (uid|id, index uid),
     niohub_medias (uid|chemin), petites données par préfixe ; « Mes produits » = catalogue public filtré par user_id du compte connecté (app.js, mesProduitsListe).
     Testé en simulation : liste des comptes, expiration d'un seul compte, migration, effacement par compte dans les trois bases (fausse IndexedDB). Reste à tester sur téléphone.
     Pour tester l'expiration : mettre NIOHUB_MASQUE_JOURS=0.003 dans config.js (environ 4 minutes), puis remettre 30.
     Livraison 7 FAIT, version r8c3w6k1d4, à tester : bouton « Effacer » des COMPTES GARDÉS dans Paramètres (section « Comptes gardés sur ce téléphone », cachée s'il n'y
     en a pas). compte.js : noms des comptes notés à la déconnexion (niohub_noms_comptes_v1 : nom, e-mail ; sans nom, e-mail masqué c***@domaine), listeComptesGardes()
     (hors compte connecté, avec jours restants), effacerCompteGarde(uid) (refuse le compte connecté, appelle purgerCompteLocal qui renvoie maintenant une promesse),
     nettoyage des noms inconnus. parametres.js : demanderEffacerCompte (confirmation « perdus définitivement » car le serveur ne garde plus les messages déjà
     confirmés par ce téléphone ; puis bandeau). ecran-parametres.js + style.css (.compte-garde…) + action effacerCompte dans ecran-liaisons.js. Testé en simulation.
     À FAIRE par le développeur : mentionner le temps passé dans conditions.html (à sa décision).

  MODE HORS LIGNE (demande du développeur, 4 étapes, UNE à la fois) :
     Règles voulues : plus de message « connexion lente » (seulement la boucle qui tourne) ; les produits déjà chargés restent en place et la suite
     se charge toute seule au retour de la connexion ; copie du téléphone affichée tout de suite, même avec connexion lente.
     Hors ligne OK : base de l'app, discussions et messages récents, envoi mis en attente (texte, vocaux ET photos), favoris, profil, anciens achats,
     menu, produits déjà chargés. En ligne seulement : nouveau produit (refusé dès l'ouverture), message/commande/achat neufs, modifier profil ou boutique,
     mes produits, infos d'un produit, boutiques, avis, commander, modifier/supprimer/désactiver un produit.
     Étape 1 FAIT, version b7n4x2q8f5, à tester : détection réelle de la connexion + bandeau. Nouveaux fichiers connexion.js (logique) et ecran-connexion.js
     (HTML), déclarés dans index.html, sw.js et diagnostic.js ; style #bandeau-connexion à la fin de style.css. Contrôle par une petite demande HEAD sur
     version.js (aucune donnée Supabase) : toutes les 30 s en ligne, toutes les 4 s hors ligne, jamais quand l'appli est cachée ; 2 échecs de suite avant
     le bandeau (délai de réponse 6 s) ; mode avion = immédiat. Bandeau fixe en haut (wifi barré rouge « Vous êtes hors ligne »), puis wifi vert
     « Connexion rétablie » 2,5 s et fermeture. Autres fichiers : connexionEnLigne(), verifierConnexion() et l'événement window « niohub-connexion »
     (detail.enLigne). L'ancien message « connexion lente » (app.js, fin de liste) et l'attente de 6 s de donnees-hors-ligne.js existent encore (étapes 2 et 3).
     Testé en simulation (coupure, Wi-Fi sans internet, mode avion, réseau qui ne répond pas, appli cachée). Reste à tester sur téléphone, clair et sombre.
     Étape 2 FAIT, version k5d2m8r6x1, à tester (livraison cumulative avec l'étape 1) : produits. app.js : plus aucun message « connexion lente » / « hors ligne » ;
       seule la boucle (.roue, sans texte) tourne en fin de liste tant qu'il reste des produits à charger (hors ligne, connexion lente, suite du catalogue en cours) ;
       la liste ne rétrécit plus hors ligne (au moins les produits déjà affichés restent, minimum PRODUITS_HORS_LIGNE=12) ; produits révélés UN par UN toutes les 60 ms
       (DELAI_REVELATION) avec 4 blocs très clairs (NB_BLOCS_ATTENTE, .sk-carte) qui tiennent la place des suivants ; reseauOk() remplace navigator.onLine dans la liste ;
       au retour de la vraie connexion (événement niohub-connexion) : premier chargement refait s'il avait échoué, sinon la suite reprend là où elle s'était arrêtée
       (verifierSentinelle) ; sans connexion ni copie : blocs clairs + boucle ; connexion présente mais serveur en panne : message « Impossible de charger… ».
       pwa.js : l'ancien écouteur 'online' (rechargement) retiré, remplacé par celui d'app.js. ecran-catalogue.js : vueFinChargement = boucle seule, vueSqueletteGrille(n).
       Testé dans un faux navigateur avec les vrais fichiers (en ligne, coupure, retour, démarrage hors ligne avec et sans copie, suite bloquée) : tout conforme.
       Reste à tester sur téléphone. Si les blocs clairs (230 px) ne correspondent pas à la hauteur d'une vraie carte, ajuster .sk-carte dans style.css.
     Étape 3 FAIT, version w3p8c5h2n7, à tester (livraison cumulative des étapes 1 à 3) : la copie du téléphone passe avant le réseau.
       messages.js : voirConversations, rafraichirListe, ouvrirChat et chargerChat partent de lireSession() (session gardée sur le téléphone, aucun réseau) et affichent
       tout de suite la liste et la discussion depuis la base locale ; contacts, boutiques et restrictions se chargent EN ARRIÈRE-PLAN et redessinent seulement si
       quelque chose a changé ; messages écrits sans connexion (file d'envoi) visibles même sans copie. Avant, ouvrirChat attendait chargerBoutiquesCache() sans limite
       (la discussion ne s'affichait JAMAIS avec une connexion lente ; liste : 3 s ; jeton expiré : jamais).
       menu-chat.js : blocages et discussions effacées gardés sur le téléphone (clé niohub_restrictions_v1_<compte>, ajoutée à PREFIXES_PAR_COMPTE de compte.js donc
       purgée avec le compte) via restrictionsLocales(uid) ; les messages effacés ne réapparaissent donc jamais, même hors ligne.
       compte.js : sessionValide() ne bloque plus : coupure détectée = session rendue tout de suite ; connexion lente = au plus 5 s d'attente, le renouvellement continue
       en arrière-plan et enregistre le nouveau jeton à son arrivée ; un seul renouvellement à la fois (renouvellementSession).
       donnees-hors-ligne.js : DELAI_LENT 6000 -> 2500 ms ; coupure détectée par connexion.js = copie du téléphone rendue immédiatement (le réseau continue en arrière-plan
       pour mettre la copie à jour). Limite connue : si le serveur répond APRÈS que la copie a été montrée, les écrans autres que la liste des discussions et la
       discussion ne se redessinent pas tout seuls (ils se mettent à jour à leur prochaine actualisation).
       Testé dans un faux navigateur avec les vrais fichiers, avant/après : connexion lente = liste 25 ms et discussion 26 ms (avant : 3,2 s et jamais) ; jeton expiré +
       connexion lente = 25 ms (avant : jamais) ; discussion effacée, contact bloqué, message en attente, renouvellement du jeton rapide / très lent / coupure : conformes.
       Reste à tester sur téléphone, avec les étapes 1 et 2, en une seule fois (demande du développeur).
     Étape 4 à faire : actions « en ligne seulement » refusées dès le début (ajout de produit surtout) ; vocaux ET photos mis en attente
       (messages-photos.js ligne ~55 et messages-vocaux.js lignes ~43 et ~123 refusent aujourd'hui sans connexion) ; la file doit survivre à la fermeture de l'appli.

  Zone d'écriture du chat (demande du développeur) : FAIT, version w5c8n3d7p4, à tester. Champ vide : le bouton rond de droite
     est le micro (vocal) et « Envoyer » est caché ; dès qu'on écrit, « Envoyer » remplace le micro (classe #chat.avec-texte,
     déjà gérée par ajusterChampChat). Le bouton photo est maintenant DANS le champ d'écriture, à droite (.chat-champ-ligne), et
     disparaît dès qu'on écrit. Changements : ecran-messages.js (balisage) et style.css (fin du fichier). Pas testé visuellement
     par Claude (pas de navigateur) : à regarder sur téléphone, clair et sombre, avec une réponse citée et un texte sur plusieurs lignes.

  Épingler des messages dans une discussion (demande du développeur) : FAIT, version k2n7w4v9c3 (construite sur la version r6t3w8n2d5
     avec les vocaux), à tester. Nouveau fichier messages-epingles.js (déclaré dans index.html, sw.js et diagnostic.js). Appui long sur
     un message (sélection du chat), puis bouton épingle à côté de la poubelle (« désépingler » si tous les messages choisis le sont déjà).
     Maximum 3 par discussion. Bandeau #chat-epingles sous l'en-tête fixe, pleine largeur : icône épingle + début du message coupé par « … »
     (« Photo » pour une photo, « Message vocal (1:15) » pour un vocal), un seul message montré ; à droite, un trait vertical par message
     épinglé (aucun s'il n'y en a qu'un), le trait du message montré en vert. Toucher le bandeau : va au message (allerAuMessage) puis
     le bandeau passe au suivant, du plus récent au plus ancien, avec reboucle. Épingles gardées sur le téléphone, par compte et par
     discussion (niohub_epingles_msg_v1_<uid>, { 'vendeur|acheteur': [{id,t,d}] }) : l'autre personne ne les voit pas ; elles suivent
     la règle du masquage (PREFIXES_PAR_COMPTE dans compte.js). Message supprimé (pour moi ou pour tout le monde) ou discussion effacée =
     épingle retirée (majEpinglesChat(true) après chaque redessin du fil). Un message pas encore parti ne peut pas être épinglé.

  Épingler des discussions (demande du développeur) : FAIT, version h3p8v5n2w6, à tester. En sélection (liste Messages), un bouton
     épingle apparaît à côté de la poubelle (« désépingler », icône barrée, si toutes les discussions choisies sont déjà épinglées).
     Les épinglées passent en haut de la liste (classées par dernier message dans chaque groupe), avec un petit repère épingle à côté
     de l'heure. Épingles gardées sur le téléphone, par compte (niohub_epingles_v1_<uid>, dans selection-conversations.js), pas sur
     le serveur ; elles suivent la règle du masquage (PREFIXES_PAR_COMPTE dans compte.js). Une discussion effacée perd son épingle.
     Pas de limite du nombre d'épingles pour l'instant (à ajouter si besoin).

  Sélection de discussions dans la liste Messages (demande du développeur) : FAIT, version g6d2s9u4k7, à tester.
     Nouveau fichier selection-conversations.js (déclaré dans index.html, sw.js et diagnostic.js) : appui long = discussion choisie
     (clé « vendeur|acheteur »), toucher = choisir/retirer, ← ferme la sélection, poubelle en haut. Supprimer une discussion =
     « Effacer la discussion » du menu du chat (Donnees.contacts.effacer, serveur : heure d'effacement, tous mes appareils) pour
     plusieurs à la fois, + effacement réel des copies du téléphone (messages, photos, brouillons pas encore partis) + messages non
     lus marqués lus. L'autre personne garde ses messages ; un nouveau message fait réapparaître la discussion sans les anciens.
     Les photos que j'ai envoyées restent sur le serveur jusqu'à l'étape 6c (suppression après 7 jours).

  Listes « Mes achats » et « Commandes » (demande du développeur) : FAIT, version r4w7j2e8x5, à tester :
     1) filtres espacés du titre (style.css, .cmd-fixe), 2) texte au milieu quand la liste est vide, en chargement ou en erreur
     (messageListeCmd / contenuListeCmd, classe cmd-centre), 3) appui long = sélection (selectionCmd dans liste-commandes.js ;
     en-tête .page.sel-cmd : ← ferme la sélection, nombre choisi, poubelle ; supprimerSelectionAchats dans achats.js,
     supprimerSelectionCommandes dans boutique.js). Choix du développeur : les produits en cours peuvent être choisis,
     mais seuls les livrés/annulés sont supprimés (les autres restent, avec un message). Une seule confirmation.
     Le balayage + poubelle rouge est inchangé. Changer de filtre, chercher ou quitter l'écran ferme la sélection.
     Attention : annulerSelection / supprimerSelection existent déjà pour les messages (messages.js) : d'où les noms ...Cmd.

  Réglages avant 6b (décidés avec le développeur) : données du compte masquées 30 jours après la déconnexion.
  A) FAIT, version m5q8d3w6r2, à tester : à la déconnexion on n'efface plus tout, on note « masqué jusqu'à »
     (localStorage niohub_masque_v1 = {uid, jusqu}, durée NIOHUB_MASQUE_JOURS dans config.js, 30 jours).
     verifierMasque (compte.js) tourne à l'ouverture de l'appli et dans sauverTokens (connexion/renouvellement) :
     même compte avant la date = tout revient ; date dépassée ou autre compte = tout effacé (effacerDonneesHorsLigne,
     qui efface aussi messages et photos). File d'attente des messages et caches de discussion restent effacés
     tout de suite. Risque connu : après expiration, anciens messages et photos perdus (le serveur n'en garde que 10 par discussion).
     Test 3 (expiration) : ZIP de test avec une durée de quelques minutes, puis remettre 30.
  B) FAIT, version t7h2k9c5b4, à tester : favoris rangés par compte (niohub_favoris_v2_<uid>, ..._anon sans connexion,
     fonctions cleFavoris / migrerAnciensFavoris dans favoris.js). L'ancienne liste niohub_favoris est déplacée une seule fois
     dans le premier compte connecté (choix du développeur) puis supprimée. Les favoris d'un compte suivent la règle du masquage :
     effacés à l'expiration ou si un autre compte se connecte (purgerDonneesMasquees dans compte.js). Favoris seulement sur le téléphone
     (pas sur le serveur) : perdus après expiration.
  C) FAIT, version c8n3v6y1p9, à tester : derniers petits caches rangés par compte. Au masquage/expiration/changement de compte :
     « déjà vu » des notifications (niohub_vu_v1_<uid>), messages supprimés pour moi (niohub_masques_v1_<uid>), favoris et accusés
     pas encore envoyés (niohub_acks_v1) du compte sont effacés (purgerDonneesMasquees, retirerAccusesDuCompte dans compte.js).
     À l'ouverture, nettoyerComptesOublies efface les restes des comptes qui ne sont ni connecté, ni masqué, ni invité ;
     messages.js abandonne les accusés d'un tel compte (sens sûr : le serveur ne purge pas ces messages).
     Gardés volontairement (réglages du téléphone, pas du compte) : thème, installation, id de l'appareil, catalogue public,
     réglages de notifications (niohub_notif_sys, niohub_push_actif : voir point f).
  À TESTER encore : expiration réelle (ZIP de test à durée courte) ; ouverture sans connexion longtemps après.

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
  c) Étape 6 : médias dans les messages (décidé avec le développeur : photos
     d'abord, puis vocaux, puis suppression du serveur après 7 jours).
     6a-1 FAIT (SQL appliqué par Claude via le connecteur Supabase) : colonnes
     messages.media_type / media_chemin / media_duree ; bucket PRIVÉ
     messages-medias (800 Ko, JPEG) ; chemin <vendeur>/<acheteur>/<fichier>.jpg ;
     3 règles « medias … » (ajouter, voir, supprimer les siens).
     6a-2 FAIT et TESTÉ (version k9v2m7c4z1) : bouton photo dans le chat, réduction
     sous 750 Ko, envoi avec connexion seulement, photo dans la bulle, toucher =
     agrandir, copie gardée sur le téléphone (base séparée niohub_medias, effacée
     à la déconnexion), photo reçue téléchargée dès l'arrivée du message,
     supprimer pour moi / pour tout le monde efface aussi la photo.
     Nouveaux fichiers chargés : donnees-medias.js et messages-photos.js
     (déclarés dans index.html, sw.js, diagnostic.js).
     Message photo = texte « 📷 Photo » (aperçus et notifications).
     6b-1 FAIT (SQL appliqué par Claude) : bucket messages-medias ouvert à
     audio/webm, audio/mp4, audio/ogg, audio/mpeg, limite 1 Mo.
     6b-2 FAIT, version r6t3w8n2d5, à tester : micro dans le chat (visible quand le
     champ est vide), enregistrement 2 minutes max avec chrono, annuler / envoyer,
     envoi avec connexion seulement, bulle de lecture (lecture/pause, progression,
     durée), copie locale (même base niohub_medias que les photos, donc même règle de
     masquage du compte) et suppression comme les photos. Message vocal = texte
     « 🎤 Message vocal », media_type 'vocal', media_duree en secondes.
     Nouveau fichier chargé : messages-vocaux.js (déclaré dans index.html, sw.js,
     diagnostic.js). Réutilise obtenirPhoto / urlPhotoPrete de messages-photos.js.
     Point à surveiller : un vocal enregistré sur Android (webm) peut ne pas se
     lire sur un vieil iPhone (mp4 chez eux) : tester entre les deux.
     6c FAIT (SQL et fonction appliqués par Claude via le connecteur Supabase ; côté app : version q8f4z2b6t1, à tester) :
     suppression automatique des médias du serveur. Règle décidée avec le développeur : un fichier est supprimé du stockage
     après 7 jours SEULEMENT si le destinataire a signalé « média bien enregistré sur mon téléphone » (messages.media_enregistre),
     ou s'il n'a aucun message, ou si son message est supprimé ; au plus tard après 30 jours, quoi qu'il arrive.
     Serveur : colonne messages.media_enregistre (défaut false ; messages déjà lus remplis à true) ; fonction
     confirmer_medias_enregistres(p_chemins text[]) (appelable par les comptes connectés, ne change que les messages dont je suis
     le destinataire, 100 chemins au plus) ; fonction medias_expires(p_jours, p_jours_max, p_limite, p_prefixe) réservée au serveur ;
     table config_interne (secret, illisible depuis l'appli) + verifier_secret_interne ; Edge Function « nettoyer-medias »
     (sans JWT, protégée par l'en-tête x-cron-secret ; corps facultatif { jours, jours_max, prefixe, essai }) ; tâche pg_cron
     « nettoyer-medias-messages » tous les jours à 03:30 UTC. Les fichiers sont supprimés par l'API de stockage (pas par SQL,
     qui laisserait les fichiers). Les messages ne sont jamais modifiés : un média supprimé du serveur reste sur les téléphones
     qui l'ont, les autres voient « indisponible ».
     App : messages-photos.js (noterMediaEnregistre, envoyerSignauxMedias) : après chaque copie locale réussie d'un média reçu,
     le chemin attend dans localStorage niohub_media_signaux_v1_<uid> (par compte, règle du masquage) puis part par lots de 50 ;
     sans connexion il reste en attente (réessai au retour de la connexion et à chaque arrivée de messages) ; rattrapage dans
     precharcherPhotosRecues pour les copies déjà présentes que le serveur ne connaît pas encore. Donnees.medias.signalerEnregistres
     dans donnees-medias.js. Aucun nouveau fichier.
     Tests faits par Claude : essai à blanc de la fonction (0 fichier à supprimer, mauvais secret refusé 401), fonction confirmer
     (expéditeur et étranger : 0 ; destinataire : 1 ; deuxième fois : 0, puis annulé). RESTE À FAIRE : (1) test réel de suppression
     sur un fichier de test, avec l'accord du développeur : appeler la fonction avec { "jours":0, "jours_max":0, "prefixe":"<chemin>" }
     (essai:false) ; (2) vérifier après le 12 décembre que les fichiers du 5 décembre ont disparu du stockage.
  d) Étape 7 : sauvegarde Google facultative.
  e) Planifier la purge automatique des messages (après observation).
  f) Notifications push : FONCTIONNENT de nouveau (confirmé par le développeur le 6 décembre) ; plus rien à faire.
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
points a et b livrés ; étape 6a-2 (photos) testée et validée. 6b (vocaux) livrée en version r6t3w8n2d5, à tester (surtout lecture entre Android et iPhone). Avant 6b, il y avait eu de petits réglages (données du compte, puis affichage des listes achats/commandes : sélection par appui long, version r4w7j2e8x5 ; puis sélection et suppression de discussions dans Messages, version g6d2s9u4k7 ; puis épingler des discussions, version h3p8v5n2w6 ; puis épingler des messages, version k2n7w4v9c3) :
A livré (données masquées 30 jours après déconnexion), B (favoris par compte) et C (petits caches) livrés, dernière version c8n3v6y1p9, à tester ; puis
test d'expiration ; zone d'écriture du chat (micro / envoyer, photo dans le champ), version w5c8n3d7p4, à tester ; 6c (suppression des médias du serveur : 7 jours après « bien enregistré » par le destinataire, 30 jours au plus) est faite côté serveur et côté app (version q8f4z2b6t1, à tester) ; il reste son test réel de suppression, puis le reste de la liste de reprise.js. Chantier en cours : MODE HORS LIGNE en 4 étapes (voir reprise.js, bloc « MODE HORS LIGNE »), étapes 1 (détection + bandeau), 2 (produits) et 3 (copie du téléphone d'abord) livrées, version w3p8c5h2n7, à tester ensemble ; étape 4 à faire. Les livraisons 6 et 7 (comptes gardés) et les épingles restent à tester. Le connecteur Supabase est connecté : tu peux appliquer
le SQL toi-même, mais montre-le moi et attends mon « Oui ». Termine chaque étape par
un prompt de reprise à jour. »
=====================================================================
*/
