import type { PluginDefaultTranslationsObject, PluginLanguage } from '../types'

/** The platform's panel strings in French, key for key with `en.ts`. */
export const frTranslations: PluginDefaultTranslationsObject = {
  core: {
    'agents.updatedVia.description':
      'Comment est arrivé le dernier enregistrement : REST pour le panneau ou le site, MCP pour un agent d’IA agissant pour la personne de « Mis à jour par », local pour le serveur lui-même (un amorçage, une importation, une tâche). Vide pour un enregistrement antérieur à ce relevé.',
    'agents.updatedVia.label': 'Dernier enregistrement via',
    'capabilities.assignRoles':
      'Attribuer et retirer les rôles de quiconque, partout sur le site. Seul le rôle de super-utilizateur la comporte.',
    'capabilities.manage':
      'Modifier ou supprimer n’importe quel fichier de la médiathèque, quelle que soit la personne qui l’a ajouté. Un fichier est partagé par toutes les pages qui l’affichent ; cela revient donc à l’administrateur du contenu.',
    'capabilities.panel':
      'Entrer dans le panneau d’administration. Elle ouvre la porte et rien de ce qu’il y a derrière : ce qui y figure découle des autres capacités détenues.',
    'capabilities.removeAccounts':
      'Supprimer un compte depuis le panneau d’administration. Chacun ferme le sien depuis la page de son compte. Aucun rôle ne la comporte : elle revient au super-utilizateur.',
    'capabilities.runJobs':
      'Exécuter la file de tâches à la main. Les tâches font des appels réels et facturés ; le planificateur les exécute avec son secret. Aucun rôle ne la comporte : elle revient au super-utilizateur.',
    'capabilities.siteIdentity':
      'Modifier l’identité du site : son nom et sa description, son image de partage et ce qui est indiqué aux moteurs de recherche et aux aperçus de liens.',
    'capabilities.upload':
      'Ajouter un fichier à la médiathèque. Tout rôle dont le travail joint une image la comporte : celle d’un article, d’un produit, d’un lieu, d’un événement.',
    'content.capabilities.manageAlbums':
      'Créer, modifier et supprimer des albums photo non publiés ; dire qui peut voir un album ou une photo ; vérifier chaque photo et dire qui y figure ; modifier ou supprimer n’importe quelle photo. Lire tous les albums et toutes les photos, publiés ou non. Publier un album, ou modifier ou supprimer un album publié, demande aussi la capacité de publier.',
    'content.capabilities.manageHeaderAndFooter':
      'Modifier l’en-tête et le pied de page du site : leurs menus, leurs colonnes et leurs bandeaux.',
    'content.capabilities.manageForms':
      'Créer et supprimer des formulaires, dire qui un formulaire avertit, et lire et supprimer ce que les visiteurs ont envoyé par leur biais.',
    'content.capabilities.updateLegalDocuments':
      'Modifier le texte des documents juridiques (conditions, confidentialité, etc.) non publiés. Pas la liste des documents qui existent. Publier une nouvelle version, ce qui demande à chaque membre d’accepter à nouveau, ou modifier un document publié, demande aussi la capacité de publier.',
    'content.capabilities.manageLegalDocuments':
      'Créer ou supprimer un document juridique : un acte structurel aux conséquences de conformité, puisque les boutiques d’applications et les prestataires de paiement y renvoient. Supprimer un document publié, ou en créer un déjà publié, demande aussi la capacité de publier. Aucun rôle ne l’inclut : elle est réservée au super-utilizateur.',
    'content.capabilities.managePages':
      'Créer, modifier et supprimer des pages non publiées, et lire une page ou un article pas encore publié. En publier une, ou modifier ou supprimer une page publiée, demande aussi la capacité de publier.',
    'content.capabilities.addPhotos':
      'Ajouter des photos à un album, et modifier ou supprimer les photos ajoutées par son titulaire tant qu’elles attendent d’être vérifiées. Lire tous les albums et toutes les photos dans le panneau. Ne vérifie jamais une photo, ne dit pas qui peut la voir et ne publie aucun album.',
    'content.capabilities.managePosts':
      'Créer, modifier et supprimer n’importe quel article non publié, quel qu’en soit l’auteur, et lire une page ou un article pas encore publié. En publier un, ou modifier ou supprimer un article publié, demande aussi la capacité de publier.',
    'content.capabilities.publishContent':
      'Publier des pages, des articles, des albums photo et des documents juridiques, ainsi que les biographies, lieux, installations, entrées de chronologie et citations tenus à leurs côtés, en annuler la publication, et modifier ou supprimer ce qui est publié. Elle atteint ce que son titulaire tient ou écrit déjà : toutes les pages pour qui tient les pages, n’importe quel article pour qui tient tous les articles, les siens pour qui écrit, les albums pour qui les tient, les documents juridiques pour qui en tient le texte. Seule, elle n’atteint rien. Qui tient ou écrit sans elle enregistre des brouillons qu’un titulaire publiera.',
    'content.capabilities.manageRedirects':
      'Créer, modifier et supprimer des redirections d’une adresse vers une autre.',
    'content.capabilities.reindexSearch':
      'Écrire l’index de recherche à la main. Le site le tient à jour à mesure que les documents sont publiés. Aucun rôle ne l’inclut : elle est réservée au super-utilizateur.',
    'content.capabilities.manageTags':
      'Créer, modifier et supprimer les étiquettes sous lesquelles les articles sont classés.',
    'content.capabilities.authorPosts':
      'Écrire des articles : en créer un, et modifier ou supprimer les articles où son titulaire figure comme auteur tant qu’ils ne sont pas publiés, et aucun autre. Ajouter une étiquette ou une catégorie dont un article a besoin. Lire une page ou un article pas encore publié. En publier un demande aussi la capacité de publier.',
    'content.roles.administrator.description':
      'Chaque page, article, étiquette, album, photo et fichier média, les formulaires et ce que les visiteurs ont envoyé par leur biais, les redirections, l’en-tête, le pied de page, le texte des documents juridiques et l’identité du site. Ne peut ni gérer les comptes ni attribuer de rôles, ni créer ou supprimer un document juridique.',
    'content.roles.administrator.label': 'Administrateur du contenu',
    'content.roles.author.description':
      'Écrit des articles et téléverse des médias ; modifie et supprime uniquement les articles où il figure, tant qu’ils sont des brouillons, et ajoute une étiquette ou une catégorie dont un article a besoin. Ne publie rien. Pas de pages, pas de globaux, pas les articles des autres.',
    'content.roles.author.label': 'Auteur',
    'content.roles.editor.description':
      'Chaque page, article, étiquette, album, photo et fichier média. Pas les formulaires, les redirections, l’en-tête et le pied de page ni les documents juridiques. Pour un site qui sépare la rédaction de la gestion du module de contenu ; la plupart attribuent plutôt l’administrateur.',
    'content.roles.editor.label': 'Éditeur',
    'content.roles.photographer.description':
      'Ajoute des photos aux albums, et modifie ou supprime les siennes tant qu’elles ne sont pas vérifiées. Voit tous les albums et toutes les photos dans le panneau, vérifiés ou non. Ne vérifie rien, ne dit rien de qui peut voir une photo et ne publie rien.',
    'content.roles.photographer.label': 'Photographe',
    'donation.capabilities.readDonations':
      'Lire tous les dons et tous les dons récurrents, quel qu’en soit l’auteur, avec la note interne à côté, et télécharger le reçu de tout don finalizé. Un donateur lit les siens sans cette capacité.',
    'donation.capabilities.manageDonations':
      'Saisir un don arrivé par chèque, en espèces ou par un service de paiement, le corriger ou le supprimer, indiquer à quel lieu un don est destiné, corriger l’enregistrement d’un don récurrent, confirmer un don depuis la boîte de réception des paiements et envoyer le reçu d’un don.',
    'donation.roles.administrator.description':
      'Répond des dons : tout ce que peut faire le responsable de la saisie des dons, ainsi que les entités juridiques dont le nom, le numéro d’identification fiscale, l’adresse et la signature figurent sur les reçus et les lettres annuelles.',
    'donation.roles.administrator.label': 'Administrateur des dons',
    'donation.roles.recorder.description':
      'Tient le registre des dons : lit tous les dons et dons récurrents, saisit ceux qui arrivent hors du prestataire de paiement par carte, les corrige, indique à quel lieu un don est destiné, les confirme depuis la boîte de réception des paiements et envoie les reçus. Ne modifie pas les entités juridiques qu’imprime un reçu.',
    'donation.roles.recorder.label': 'Responsable de la saisie des dons',
    'grants.chooseRole':
      'Choisissez un rôle. La vue Rôles indique ce que chacun permet.',
    'grants.description':
      'Les rôles que détient ce compte. Un rôle est une fonction déclarée dans le code ; la vue Rôles indique ce que chacun permet. Seul un super-utilizateur modifie ceci, et une attribution dont la date de fin est passée n’accorde rien.',
    'grants.fixedOnceSaved':
      'Fixé une fois enregistré : mettez fin à cette attribution et ajoutez-en une autre pour le changer.',
    'grants.grant': 'Attribution {{number}}',
    'grants.locationsDescription':
      'Où le rôle s’applique : il est attribué par lieu et ne fait rien ailleurs.',
    'grants.noPanel': 'Pas de panneau d’administration.',
    'grants.notDeclared': '{{role}} (non déclaré)',
    'grants.notDeclaredDescription':
      'Ce site ne déclare pas ce rôle ; il n’accorde rien.',
    'grants.noteDescription':
      'Pourquoi : « bénévole à l’accueil pour la fête d’automne ».',
    'grants.opensPanel': 'Ouvre le panneau d’administration.',
    'grants.plural': 'Attributions',
    'grants.role': 'Rôle',
    'grants.roleAndKey': '{{label}} ({{key}})',
    'grants.roleDescription':
      'Sous la forme <module>:<rôle>, par exemple reservation:check-in. Fixé une fois enregistré : mettez fin à cette attribution et ajoutez-en une autre pour le changer.',
    'grants.singular': 'Attribution',
    'grants.twoFactorEnforced':
      'Demande la vérification en deux étapes : n’accorde rien tant qu’elle n’est pas activée.',
    'grants.twoFactorNotEnforced':
      'Demande la vérification en deux étapes (non imposée ici).',
    'grants.until': ' · jusqu’au {{day}}',
    'grants.untilDescription':
      'Quand l’attribution prend fin. Lue à chaque contrôle, personne n’a donc à penser à la retirer. Vide : jusqu’à révocation.',
    'location.capabilities.manageActivities':
      'Créer et modifier ce qui revient dans chaque lieu : ses cours, ses réunions et ses autres séances régulières, quand ils ont lieu au fil de l’année, qui les anime et comment y participer.',
    'location.capabilities.manageLegalEntities':
      'Créer et modifier les entités juridiques : la raison sociale, le numéro d’identification fiscale, l’adresse postale, la signature et le signataire qu’impriment les reçus et les lettres pour les lieux qui les indiquent.',
    'location.capabilities.manageLocations':
      'Créer et modifier les lieux depuis lesquels l’organization exerce : nom, adresse, téléphones, ce que d’autres modules conservent sur un lieu (ses réglages de réservation, si les commandes y sont retirées), l’entité juridique à laquelle il appartient, et lequel est le lieu principal.',
    'location.capabilities.updateTimeZones':
      'Corriger le fuseau horaire d’un lieu déjà enregistré : chaque séance du lieu, passées comprises, garde son heure dans le fuseau corrigé. Aucun rôle ne l’inclut : elle est réservée au super-utilizateur.',
    'location.roles.administrator.description':
      'Tient à jour les lieux depuis lesquels l’organization exerce et les entités juridiques auxquelles ils appartiennent : ajoute et modifie les lieux et ce qui revient dans chacun, marque le lieu principal, et tient à jour le nom, le numéro d’identification fiscale, l’adresse et le signataire de chaque entité juridique. Ne désigne personne à une tâche : les rôles, et où ils s’appliquent, sont attribués par le super-utilizateur.',
    'location.roles.administrator.label': 'Administrateur des lieux',
    'media.luminanceDescription':
      'Mesurée automatiquement au téléversement. Détermine le voile de contraste du texte posé sur cette image.',
    'meta.contactEmailDescription':
      'Utilizée comme adresse d’expédition (« from ») des e-mails transactionnels.',
    'meta.defaultOgImageDescription':
      'Image de partage social (Open Graph) par défaut pour les pages et articles qui n’en définissent pas.',
    'meta.siteDescriptionDescription':
      'Un court slogan ou une description, utilizé à défaut pour les métadonnées des pages et le manifeste de l’application web. Traduit automatiquement comme le contenu ordinaire.',
    'meta.siteNameDescription':
      'Le nom complet de l’organization. La traduction automatique est volontairement ignorée pour ce champ : saisissez vous-même une variante par langue si vous voulez un nom différent selon la langue ; sinon, cette valeur de la langue par défaut s’applique partout.',
    'meta.siteNameShortDescription':
      'Un nom court (par ex. pour l’onglet du navigateur ou le libellé de l’icône sur l’écran d’accueil). Comme le nom du site, il ne se traduit qu’à la main.',
    'meta.siteTwitterHandleDescription':
      'Par ex. @VotreOrg — utilizé comme identifiant du créateur de la carte Twitter/X.',
    'nudges.done': 'Fait',
    'nudges.progress': '{{done}} sur {{total}} faits',
    'nudges.requiredHeading': 'Requiert votre attention',
    'nudges.stepsHeading': 'Mise en place du site',
    'payment.capabilities.reconcilePayments':
      'Traiter la boîte de réception des paiements : lire ce qui est arrivé hors du prestataire de paiement par carte, importer l’export d’une banque, mettre une ligne de côté, tenir ce qui est mémorisé d’un payeur et lire l’identifiant client Stripe d’un compte. Affecter un paiement à un don, une réservation ou une commande demande aussi la capacité propre à ce module.',
    'payment.capabilities.managePaymentInstructions':
      'Indiquer où envoyer l’argent qui ne passe pas par le prestataire de paiement par carte : à l’ordre de qui libeller un chèque, l’adresse ou le lien d’un service de paiement, les coordonnées bancaires ; et relier le compte bancaire de l’organization à la boîte de réception des paiements. Une adresse modifiée détourne l’argent, donc aucun rôle ne la porte : elle revient au super-utilizateur.',
    'payment.roles.bookkeeper.description':
      'Traite la boîte de réception des paiements : lit ce qui est arrivé par virement, par chèque ou par un service de paiement, importe l’export de la banque, met des lignes de côté et tient ce qui est mémorisé d’un payeur. Pour affecter un paiement à un don, une réservation ou une commande, il lui faut aussi le rôle de ce module.',
    'payment.roles.bookkeeper.label': 'Comptable',
    'policy.addressLookup': 'Recherche d’adresse (Google)',
    'policy.altText': 'Descriptions d’images par un modèle de vision',
    'policy.bankFeed': 'Le flux bancaire (Stripe Financial Connections)',
    'policy.bankFeedReadMinutes':
      'Minutes entre deux lectures du flux bancaire',
    'policy.formSubmissionsKeptDays':
      'Jours de conservation des envois du formulaire qui les garde le plus longtemps, parmi les formulaires qui les suppriment',
    'policy.formsKeptForever':
      'Un formulaire qui conserve ses envois pour toujours',
    'policy.machineTranslation':
      'Traduction automatique des pages rédigées par l’équipe',
    'policy.texts': 'Messages texte',
    'policy.unfoundZelleBusinessDays':
      'Jours ouvrés avant l’envoi d’un e-mail au sujet d’un Zelle signalé introuvable',
    'publication.capabilities.managePublicationFiles':
      'Ajouter les fichiers d’une publication et les remplacer, et lire tous les fichiers quelle que soit leur restriction d’accès. Pas en supprimer.',
    'publication.capabilities.managePublications':
      'Créer, modifier, publier et supprimer les publications, leurs entrées et les séries qui les regroupent, dire qui peut lire chacune, et les lire toutes, publiées ou non, quelle que soit leur restriction d’accès.',
    'publication.capabilities.readRestrictedPublications':
      'Lire et télécharger les publications publiées marquées comme restreintes. Elle n’agit sur rien d’elle-même : un site l’intègre à un rôle qui lui est propre, pour les personnes à qui s’adresse une publication restreinte (les membres du conseil, un comité).',
    'publication.capabilities.deletePublicationFiles':
      'Supprimer un fichier d’une publication. Un fichier est ce que les lecteurs ont téléchargé et ce qu’est une édition ; en supprimer un n’est pas du ménage. Aucun rôle ne la porte : elle revient au super-utilizateur.',
    'publication.roles.administrator.description':
      'Tout ce qui touche aux publications : les crée, les modifie, les publie et les supprime, ainsi que leurs entrées et leurs séries, dit qui peut lire chacune et tient leurs fichiers. Lit toutes les publications quelle que soit leur restriction d’accès.',
    'publication.roles.administrator.label': 'Administrateur des publications',
    'publication.roles.librarian.description':
      'Tient les fichiers des publications : ajoute et remplace les PDF et les livres numériques, et lit tous les fichiers quelle que soit leur restriction d’accès. Ne modifie pas une publication et ne dit pas qui peut la lire.',
    'publication.roles.librarian.label': 'Bibliothécaire',
    'reservation.capabilities.manageBookings':
      'Lire et modifier toute inscription ou tout séjour : hors des délais en libre-service, au-delà de la capacité avec un motif, se porter garant d’une inscription, réserver pour un invité hébergé par le personnel, ouvrir une page de paiement pour le compte de quelqu’un.',
    'reservation.capabilities.confirmStays':
      'Confirmer un séjour dans n’importe quel lieu, que vous y soyez coordinateur ou non.',
    'reservation.capabilities.coordinateEventsAt':
      'Tenir l’accueil des événements des lieux que nomme votre attribution, et y confirmer une inscription au-delà de la capacité, depuis la liste d’attente ou en attente du personnel. Les événements ailleurs ne sont pas affichés.',
    'reservation.capabilities.coordinateStaysAt':
      'Lire les séjours des lieux que nomme votre attribution, leur attribuer des chambres et les confirmer. Les séjours ailleurs ne sont pas affichés.',
    'reservation.capabilities.checkInGuestsAt':
      'Tenir l’accueil d’un événement, dans les lieux que nomme votre attribution : voir qui est inscrit, enregistrer l’arrivée des personnes, noter l’argent reçu à l’accueil, inscrire une personne venue sans inscription, ajouter un nom à un groupe tant qu’il reste de la place. Là où un événement nomme son équipe d’accueil, seulement pour celles qu’il nomme.',
    'reservation.capabilities.manageEvents':
      'Créer et modifier des événements : leurs séances, leur capacité, leurs prix, leur décharge et leurs liens.',
    'reservation.capabilities.stayWithoutCharge':
      'Séjourner sans frais : chaque séjour que vous demandez ne coûte rien, pour tout votre groupe. Un coordinateur le confirme toujours.',
    'reservation.capabilities.manageStaySetup':
      'Configurer les séjours : types de séjour avec leurs prix et leurs décharges, chambres et plannings.',
    'reservation.policy.appleWallet': 'Billets dans Apple Wallet',
    'reservation.policy.googleWallet': 'Billets dans Google Wallet',
    'reservation.policy.selfServiceHours':
      'Heures avant une réservation pendant lesquelles un invité peut encore la modifier ou l’annuler',
    'reservation.roles.administrator.description':
      'Gère les événements et les séjours : tout ce que peuvent faire les rôles ci-dessous sauf séjourner sans frais, configure les événements, les types de séjour, les chambres, les prix et les décharges, et confirme un séjour partout.',
    'reservation.roles.administrator.label': 'Administrateur des réservations',
    'reservation.roles.bookings.description':
      'S’occupe des inscriptions et des séjours une fois créés : lit et modifie n’importe lesquels, au-delà de la capacité avec un motif, se porte garant, réserve pour un invité hébergé par le personnel. Ne configure ni événements ni prix, et ne confirme un séjour que là où il a aussi reçu le rôle Coordinateur des séjours.',
    'reservation.roles.bookings.label': 'Inscriptions et réservations',
    'reservation.roles.check-in.description':
      'Tient, depuis le site, l’accueil des événements des lieux que nomme l’attribution ou, là où un événement nomme son équipe d’accueil, de ceux qui nomment la personne : trouve une inscription, enregistre l’arrivée des personnes, note l’argent reçu, inscrit une personne venue sans inscription. Pas de panneau d’administration, et aucune inscription lue ailleurs qu’à l’accueil. Attribué par lieu ; donnez-lui une date de fin pour un bénévole.',
    'reservation.roles.check-in.label': 'Accueil',
    'reservation.roles.event-coordinator.description':
      'S’occupe des événements des lieux que nomme l’attribution : tient leur accueil, voit leurs inscriptions et aucune autre, et en confirme une au-delà de la capacité, depuis la liste d’attente ou en s’en portant garant. Attribué par lieu.',
    'reservation.roles.event-coordinator.label': 'Coordinateur des événements',
    'reservation.roles.free-stay.description':
      'Séjourne dans n’importe quel lieu sans frais : chaque séjour que ce compte demande ne coûte rien, pour tout son groupe, et un coordinateur le confirme toujours. Ne fait partie d’aucun autre rôle ; attribuez-le en plus de ce que détient déjà un membre du personnel ou un bénévole, avec une date de fin pour un bénévole.',
    'reservation.roles.free-stay.label': 'Séjours sans frais',
    'reservation.roles.stay-coordinator.description':
      'Confirme les séjours des lieux que nomme l’attribution : voit ces séjours et aucun autre, attribue une chambre, confirme ou refuse. Attribué par lieu.',
    'reservation.roles.stay-coordinator.label': 'Coordinateur des séjours',
    'roleWords.superuser.description':
      'Tout, sur chaque module, et le seul rôle qui attribue ou retire les rôles de quiconque. Jamais attribué depuis le panneau : en ligne de commande avec `payload users:grant-role`, ou par BOOTSTRAP_ADMIN_EMAILS. Réservez-le à la ou aux deux personnes qui gèrent le site.',
    'roleWords.superuser.label': 'Super-utilizateur',
    'roles.bootReportClean':
      'Le rapport de démarrage ne contient aucun avertissement.',
    'roles.dashboardHeading': 'Ce que vous avez à faire ici',
    'roles.everyCapability': 'Toutes les capacités, de tous les modules.',
    'roles.everyRole': 'Tous les rôles de ce site',
    'roles.denyByDefaultHeading': 'Ce que le socle changerait',
    'roles.denyByDefaultIn': 'Le socle de refus par défaut est en mode',
    'roles.denyByDefaultMode': 'sur ce site.',
    'roles.denyByDefaultReport':
      'Depuis le démarrage de ce serveur, en mode « report » : les opérations que l’accès propre d’une collection a laissé passer et que le socle refuserait.',
    'roles.forPanelPeople':
      'Cette vue est destinée aux personnes qui travaillent dans le panneau d’administration.',
    'roles.fromRoles': 'D’après les rôles que détient votre compte.',
    'roles.grantsEnding':
      'Attributions qui prennent fin dans les {{days}} prochains jours :',
    'roles.heldBy': 'Détenu par :',
    'roles.holdsNoRole': 'Votre compte ne détient aucun rôle sur ce site.',
    'roles.intro':
      'Un rôle est une fonction déclarée dans le code : un ensemble de capacités, qui sont ce que demandent les contrôles du site. Cette page est lue à partir de ces déclarations ; elle dit donc ce que fait le site. Rien ne peut être modifié ici : ce qu’un rôle accorde se modifie dans le code, et qui le détient sur un compte, par un super-utilizateur.',
    'roles.nobody': 'personne',
    'roles.none': 'aucune.',
    'roles.notDeclared': '(non déclarée)',
    'roles.notInForce': '{{roles}} : pas encore en vigueur.',
    'roles.roles': 'Rôles',
    'roles.saysWhat': 'indiquent ce que chacun permet.',
    'roles.siteState': 'L’état du site',
    'roles.tagAudience': 'un public : {{label}}',
    'roles.tagFromShell': 'attribué en ligne de commande uniquement',
    'roles.tagNoPanel': 'pas de panneau d’administration',
    'roles.tagNotEnforced': ' (non imposée ici)',
    'roles.tagOff': 'désactivé : livré, non proposé',
    'roles.tagOn': 'activé',
    'roles.tagPanel': 'ouvre le panneau d’administration',
    'roles.tagTwoFactor': 'demande la vérification en deux étapes',
    'roles.twoFactorEnforced':
      'Un rôle qui demande la vérification en deux étapes n’accorde rien tant que son titulaire ne l’a pas activée.',
    'roles.twoFactorNotEnforced':
      'La vérification en deux étapes n’est pas imposée sur ce site : un rôle qui la demande fonctionne sans elle.',
    'roles.untilDay': ' (jusqu’au {{day}})',
    'roles.waitingOne':
      'Ce rôle demande la vérification en deux étapes, et votre compte ne l’a pas activée. Activez-la depuis la page de sécurité de votre compte sur le site, puis revenez.',
    'roles.waitingMany':
      'Ces rôles demandent la vérification en deux étapes, et votre compte ne l’a pas activée. Activez-la depuis la page de sécurité de votre compte sur le site, puis revenez.',
    'roles.whereItWorks': 'Où il s’applique :',
    'roles.yoursUntil': 'À vous jusqu’au',
    'store.capabilities.manageProducts':
      'Créer, modifier, publier et supprimer les produits, leurs variantes et options, les prix, les images et les catégories et collections qui les regroupent, et lire un produit pas encore publié.',
    'store.capabilities.manageStoreSettings':
      'Tenir les règles de la boutique : codes promo, tarifs d’expédition et autres réglages ; supprimer une commande, et lire et corriger les paniers, les adresses enregistrées et les relevés de paiement des clients.',
    'store.capabilities.manageOrders':
      'Lire toutes les commandes et ce qui a été payé pour chacune, en marquer une expédiée ou retirée, enregistrer un paiement reçu au retrait et régler une commande depuis la boîte de réception des paiements. Un client lit et annule les siennes sans cette capacité.',
    'store.capabilities.manageInventory':
      'Modifier la quantité d’un produit ou d’une variante que détient chaque lieu, et rien d’autre à son sujet ; lire un produit pas encore publié.',
    'store.roles.administrator.description':
      'Répond de la boutique : tout ce que peuvent faire le marchandiseur et la préparation des commandes, ainsi que les codes promo, les tarifs d’expédition, les réglages et la suppression d’une commande.',
    'store.roles.administrator.label': 'Administrateur de la boutique',
    'store.roles.fulfillment.description':
      'Traite les commandes de tous les lieux : lit chacune, la marque expédiée ou retirée, enregistre un paiement reçu au retrait et règle une commande depuis la boîte de réception des paiements. Ne modifie ni produit, ni prix, ni code promo.',
    'store.roles.fulfillment.label': 'Préparation des commandes',
    'store.roles.merchandiser.description':
      'Tient ce que vend la boutique : produits, variantes, prix, images, les catégories et collections qui les regroupent, et les stocks. Ne lit aucune commande ni aucun client.',
    'store.roles.merchandiser.label': 'Marchandiseur',
    'store.roles.inventory-manager.description':
      'Tient les stocks de chaque lieu, et rien d’autre d’un produit. Ne lit aucune commande ni aucun client.',
    'store.roles.inventory-manager.label': 'Magasinier',
    'subscription.capabilities.readIssues':
      'Lire ce qui a été envoyé, à qui et quand ; voir ce que ferait le renvoi d’un document ; et retirer un numéro programmé qui n’est pas encore parti.',
    'subscription.capabilities.manageIssueRecords':
      'Écrire ou supprimer à la main l’enregistrement d’un numéro, et lire les jetons de confirmation et de désabonnement d’un abonné. Le module écrit les numéros lui-même, et supprimer un numéro envoyé détruit la trace de ce qui a été envoyé à qui. Aucun rôle ne la porte : elle revient au super-utilizateur.',
    'subscription.capabilities.resendIssues':
      'Renvoyer un document publié à tous les abonnés de ses étiquettes, en consignant la raison. Rédiger ne fait pas de quelqu’un celui qui appuie sur « Envoyer ».',
    'subscription.capabilities.manageSubscribers':
      'Lire la liste des abonnés et la liste des adresses à ne jamais écrire, ajouter une adresse à l’une ou l’autre, corriger une ligne et retirer un abonné. Pas retirer une adresse de la liste des adresses à ne jamais écrire : ce serait écrire à quelqu’un qui a demandé le silence.',
    'subscription.capabilities.removeSuppressions':
      'Retirer une adresse de la liste des adresses à ne jamais écrire, ce qui permet de lui écrire de nouveau après qu’elle a demandé le silence, a été rejetée ou a été effacée. Aucun rôle ne la porte : elle revient au super-utilizateur.',
    'subscription.roles.administrator.description':
      'Répond de ce qui est envoyé : tout ce que peut faire le gestionnaire de listes, et renvoie en plus un document publié. Ne retire aucune adresse de la liste des adresses à ne jamais écrire.',
    'subscription.roles.administrator.label': 'Administrateur des abonnements',
    'subscription.roles.list-manager.description':
      'Lit ce qui a été envoyé et à qui, tient la liste des adresses à ne jamais écrire, prévisualize un second envoi et retire un numéro programmé. Ne renvoie rien.',
    'subscription.roles.list-manager.label': 'Gestionnaire de listes',
    'users.preferences': 'Préférences',
    'users.publicIdDescription':
      'Référence externe dérivée par le système. Unicité non garantie. Jamais modifiable.',
    'users.themeDescription':
      'Le thème préféré : système, clair ou sombre. Jamais une valeur par défaut à l’inscription.',
    'profile.capabilities.create':
      'Créer un compte pour une personne qui n’en a pas, après l’avoir cherchée : un chèque d’un nouveau donateur, un hôte qui a réservé par téléphone. L’adresse e-mail donnée reste non vérifiée jusqu’à ce que son titulaire se connecte avec elle, et une adresse que détient déjà un compte est refusée. Un second compte pour une même personne est difficile à défaire ; c’est pourquoi peu de gens ont cette capacité.',
    'profile.capabilities.updateUsers':
      'Corriger la fiche d’une autre personne à sa demande : son nom, la façon de s’adresser à elle, sa langue et son fuseau horaire, sa date de naissance, ses relations, ses adresses et ses numéros de téléphone. Un numéro modifié ainsi reste non vérifié jusqu’à ce que son titulaire le vérifie. Ni ses adresses e-mail, ni rien d’autre qui prouve qui elle est.',
    'profile.capabilities.eraseUsers':
      'Effacer définitivement le compte d’une personne. Aucun rôle ne la porte : elle revient au super-utilizateur.',
    'profile.capabilities.find':
      'Trouver une personne qui a un compte, pour lui rattacher un enregistrement ou voir à qui il appartient : son nom, son adresse e-mail et son numéro de téléphone principal, et rien d’autre de sa fiche.',
    'profile.capabilities.manageCredentials':
      'Modifier ce qui prouve qui est une personne et comment elle se connecte : les adresses e-mail et leur vérification, un téléphone vérifié par un autre moyen, les réglages de la vérification en deux étapes, l’acceptation des conditions, la restriction d’âge, et les dates auxquelles un compte est passé en compte commémoratif, a été effacé ou a fait l’objet d’une demande de suppression ; lire les relevés de connexion. Aucun rôle ne la porte : elle revient au super-utilizateur.',
    'profile.capabilities.manageUserRecords':
      'Supprimer une note ou un document, modifier la note d’un collègue et faire le ménage dans les demandes de fusion.',
    'profile.capabilities.memorializeUsers':
      'Passer en compte commémoratif le compte d’une personne décédée. Aucun rôle ne la porte : elle revient au super-utilizateur.',
    'profile.capabilities.mergeUsers':
      'Lancer la fusion de deux comptes qui sont la même personne, la mener à bien une fois que les deux boîtes aux lettres ont confirmé, et annuler une demande devenue caduque.',
    'profile.capabilities.readUsers':
      'Lire toute la fiche d’une personne : comment la joindre, ses adresses, ses dates et ses relations, et ce que le compte a traversé. Pas qui détient quel rôle, ce que seul le super-utilizateur lit.',
    'profile.capabilities.reassignUserRecords':
      'Déplacer les enregistrements d’une personne vers un autre compte. Aucun rôle ne la porte : elle revient au super-utilizateur.',
    'profile.capabilities.writeUserRecords':
      'Rédiger des notes sur une personne et déposer des documents pour elle, lire toutes les notes, tous les documents et toutes les entrées du journal, et renvoyer un e-mail de vérification qui n’est jamais arrivé.',
    'profile.roles.administrator.description':
      'Répond du registre des personnes : tout ce que peut faire le registraire, et en plus crée un compte pour une personne qui n’en a pas, supprime une note ou un document, modifie la note d’un collègue et fait le ménage dans les demandes de fusion. N’efface pas un compte et ne le passe pas en compte commémoratif, ne déplace pas d’enregistrements entre comptes et n’attribue pas de rôles : cela revient au super-utilizateur.',
    'profile.roles.administrator.label': 'Administrateur des personnes',
    'profile.roles.registrar.description':
      'Tient le registre des personnes : lit la fiche d’une personne et la corrige à sa demande, rédige des notes et dépose des documents pour elle, lit le journal de ce qu’un compte a traversé, fusionne deux comptes qui sont une même personne et renvoie un e-mail de vérification. Ne crée de compte pour personne : cela revient à l’administrateur des personnes.',
    'profile.roles.registrar.label': 'Registraire',
    'profile.policy.accountRecoveryDays':
      'Jours pendant lesquels un compte fermé peut être rouvert',
    'profile.policy.appleSignIn': 'Connexion avec Apple',
    'profile.policy.birthdate':
      'Une date de naissance demandée, stockée chiffrée',
    'profile.policy.firstNameRequired': 'Un prénom demandé à l’inscription',
    'profile.policy.googleSignIn': 'Connexion avec Google',
    'profile.policy.knownBrowserDays':
      'Jours pendant lesquels un navigateur reste reconnu après une connexion',
    'profile.policy.lastSignInMethodDays':
      'Jours pendant lesquels la dernière méthode de connexion est mémorisée',
    'profile.policy.minimumAgeYears': 'Âge minimum pour un compte, en années',
    'profile.policy.sessionDays': 'Durée d’une session, en jours',
    'profile.policy.trustedDeviceDays':
      'Jours pendant lesquels un appareil de confiance dispense du second facteur',
    'profile.policy.tiers':
      'La place d’une personne dans l’organization (un niveau comme bénévole), enregistrée par l’équipe',
    'profile.policy.turnstile':
      'Protection contre le spam à l’inscription (Cloudflare Turnstile)',
  },
}

/** French as one of Payload's languages, for the map in `../index.ts`. */
export const fr: PluginLanguage = {
  dateFNSKey: 'fr',
  translations: frTranslations,
}
