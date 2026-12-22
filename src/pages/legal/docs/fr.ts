import type { LegalSet } from "./types";

// Marqueurs : {holder} {holderId} {address} {email} {domain}. Ne constitue pas un conseil juridique : à faire relire par un professionnel avant publication.
export const fr: LegalSet = {
  notice: {
    title: "Mentions légales",
    intro: "Informations générales sur ce site et son éditeur, conformément à l'article 10 de la loi espagnole 34/2002 sur les services de la société de l'information et le commerce électronique (LSSI-CE).",
    sections: [
      { h: "1. Éditeur du site", p: ["Éditeur : {holder}.", "Numéro fiscal (NIF/CIF) : {holderId}.", "Adresse : {address}.", "E-mail de contact : {email}.", "Site web : {domain}."] },
      { h: "2. Activité", p: ["Convivo est une plateforme gratuite qui met en relation des personnes qui cherchent une chambre, en proposent une ou veulent former un groupe pour louer un logement. Convivo n'est pas une agence immobilière, n'intervient pas dans les contrats de location et ne perçoit aucune commission à ce titre."] },
      { h: "3. Conditions d'utilisation", p: ["L'accès au site et son utilisation confèrent la qualité d'utilisateur et impliquent l'acceptation des présentes Mentions légales, des Conditions d'utilisation et de la Politique de confidentialité. L'utilisateur s'engage à utiliser le site dans le respect de la loi, de la bonne foi et de l'ordre public."] },
      { h: "4. Propriété intellectuelle et industrielle", p: ["Le design, le code, les textes, les logos et les autres éléments du site appartiennent à l'éditeur ou sont utilisés sous licence, et sont protégés par la législation sur la propriété intellectuelle et industrielle. Leur reproduction, distribution ou modification est interdite sans autorisation expresse.", "Les contenus publiés par les utilisateurs (photos, textes, messages) restent les leurs ; en les publiant, ils accordent à Convivo la licence limitée décrite dans les Conditions d'utilisation."] },
      { h: "5. Responsabilité", p: ["L'éditeur ne garantit pas l'exactitude des annonces ni des profils publiés par les utilisateurs et n'est pas responsable des accords qu'ils concluent entre eux. Il applique des mesures de vérification et de modération, mais ne peut pas contrôler toutes les informations.", "L'éditeur n'est pas responsable des interruptions de service pour des raisons techniques ni des liens vers des sites tiers, dont il ne contrôle pas le contenu."] },
      { h: "6. Signalement de contenus illicites", p: ["Si tu repères un contenu contraire à la loi ou à tes droits, utilise le bouton de signalement de l'application ou écris à {email} en indiquant le contenu et le motif. Nous l'examinerons dans les meilleurs délais."] },
      { h: "7. Droit applicable et juridiction", p: ["Les présentes Mentions légales sont régies par le droit espagnol. En cas de litige, et si tu es consommateur, tu peux saisir les tribunaux de ton lieu de résidence conformément aux règles de protection des consommateurs."] },
    ],
  },
  privacy: {
    title: "Politique de confidentialité",
    intro: "Nous t'expliquons ici, sans astérisque, quelles données nous traitons, pourquoi, avec qui nous les partageons et quels droits tu as en vertu du Règlement (UE) 2016/679 (RGPD) et de la loi organique espagnole 3/2018.",
    sections: [
      { h: "1. Responsable du traitement", p: ["{holder}, numéro fiscal {holderId}, domicilié à {address}. Contact pour toute question de confidentialité : {email}."] },
      { h: "2. Quelles données nous traitons", p: [
        "Compte : adresse e-mail et mot de passe (conservé uniquement sous forme d'empreinte chiffrée irréversible), et données de sécurité du compte (validation en deux étapes, passkeys, sessions ouvertes).",
        "Profil que tu renseignes : nom, date de naissance, localisation, genre, profession, description, préférences de vie commune, photos et, si tu les ajoutes, Instagram, téléphone et vidéo de présentation.",
        "Annonces de chambres : adresse approximative, prix, caractéristiques, photos et disponibilité.",
        "Vérifications facultatives : pièce d'identité (conservée dans un espace privé que seule l'équipe de vérification peut voir) et, pour vérifier un logement, une photo prise sur place avec sa position, utilisée une seule fois pour contrôler l'adresse.",
        "Utilisation de la plateforme : likes, matchs, messages, notes vocales et photos envoyées dans la discussion, demandes de chambre, visites, avis, favoris, recherches enregistrées, blocages et signalements.",
        "Données techniques : adresse IP, type de navigateur et identifiant aléatoire de l'appareil (conservé uniquement sous forme d'empreinte chiffrée) pour la sécurité du compte, t'avertir des connexions depuis de nouveaux appareils et détecter les fraudes et les comptes en double. Journaux d'erreurs de l'application.",
        "Statistiques d'usage agrégées et anonymes (pages vues et événements), sans cookies ni identifiants personnels.",
      ] },
      { h: "3. Pourquoi et sur quelle base légale", p: [
        "Te fournir le service (créer ton compte, te montrer des profils compatibles, permettre les discussions, les demandes et les visites) : exécution du contrat (art. 6.1.b RGPD).",
        "Sécurité, prévention de la fraude et des arnaques, détection des abus, modération et limites anti-spam : intérêt légitime (art. 6.1.f).",
        "Vérifier ton identité ou ton logement, t'envoyer des notifications push et utiliser ta position quand tu l'autorises : consentement (art. 6.1.a), que tu peux retirer à tout moment sans effet sur ce qui précède.",
        "E-mails du service (confirmation d'e-mail, récupération de mot de passe, alertes de sécurité, rappels de visites) : exécution du contrat et obligations de sécurité. Tu peux désactiver le récapitulatif hebdomadaire et les alertes facultatives dans les paramètres.",
        "Répondre à tes demandes de contact et de support : intérêt légitime et mesures précontractuelles.",
        "Respecter les obligations légales et répondre aux demandes des autorités : art. 6.1.c.",
      ] },
      { h: "4. Décisions automatisées", p: ["Le pourcentage de compatibilité et l'ordre des profils sont calculés automatiquement à partir des préférences que tu indiques ; le détecteur de messages suspects affiche seulement un avertissement. Aucune de ces fonctions ne produit d'effets juridiques à ton égard. Les décisions de vérification, de blocage ou d'exclusion sont prises par une personne."] },
      { h: "5. Qui d'autre accède à tes données", p: [
        "Ton profil, tes photos et ton annonce sont vus par les autres utilisateurs de la plateforme selon le fonctionnement du service. Les messages de discussion ne sont vus que par les participants.",
        "Sous-traitants : Supabase (base de données, stockage de fichiers et avis en temps réel, dans l'Union européenne), Vercel (hébergement du site et de l'API) et le fournisseur d'e-mail utilisé par l'éditeur pour envoyer les messages du service. Un contrat de sous-traitance conforme à l'art. 28 RGPD est en place avec eux.",
        "Lors d'un appel vidéo, l'audio et la vidéo passent directement entre les deux appareils ; un serveur STUN, qui connaît ton adresse IP, sert à les connecter. La carte utilise des tuiles OpenStreetMap/CARTO et la recherche d'adresses passe par notre serveur, qui ne révèle pas ton IP.",
        "Nous ne vendons pas tes données et ne les utilisons pas pour de la publicité personnalisée sans ton consentement. Si des annonces sont activées, elles seront affichées avec ton consentement préalable (voir la Politique de cookies).",
      ] },
      { h: "6. Transferts internationaux", p: ["Certains prestataires (par exemple l'hébergement) peuvent traiter des données en dehors de l'Espace économique européen. Ils s'appuient alors sur les garanties du RGPD : décision d'adéquation, Cadre de protection des données UE-États-Unis ou clauses contractuelles types."] },
      { h: "7. Durée de conservation", p: [
        "Tant que tu conserves ton compte. Si tu le supprimes dans les paramètres, nous effaçons ton profil, tes photos, messages, matchs, notifications et fichiers privés.",
        "Journaux de sécurité (connexions, audit, appareils) : 12 mois. Journaux d'erreurs résolues : 6 mois. Statistiques agrégées : aucune donnée personnelle.",
        "Après la suppression, nous pouvons conserver, sous forme bloquée, les données strictement nécessaires pour traiter d'éventuelles réclamations pendant les délais de prescription légaux, ainsi que l'empreinte d'une identité exclue afin d'empêcher une nouvelle inscription.",
      ] },
      { h: "8. Tes droits", p: [
        "Tu peux exercer tes droits d'accès, de rectification, d'effacement, d'opposition, de limitation et de portabilité, et retirer ton consentement, en écrivant à {email}. Dans les paramètres, tu peux aussi modifier ton profil, télécharger toutes tes données dans un fichier JSON et supprimer ton compte.",
        "Nous répondrons sous un mois. Si tu estimes que tes données n'ont pas été traitées correctement, tu peux introduire une réclamation auprès de l'Agence espagnole de protection des données (www.aepd.es) ou de la CNIL (www.cnil.fr).",
      ] },
      { h: "9. Mineurs", p: ["Convivo est réservé aux personnes de 16 ans ou plus. Si nous détectons le compte d'une personne mineure, nous le supprimerons."] },
      { h: "10. Sécurité", p: ["Chiffrement en transit (HTTPS), mots de passe protégés par des algorithmes de dérivation de clés, sessions avec cookies protégés, validation en deux étapes et passkeys facultatives, isolation des données de chaque utilisateur dans la base de données et fichiers privés avec liens temporaires. En cas de violation présentant un risque pour toi, nous te le communiquerions conformément à la loi."] },
      { h: "11. Modifications de cette politique", p: ["Si nous la modifions de façon importante, nous te préviendrons dans l'application ou par e-mail. La date de la dernière révision figure en en-tête."] },
    ],
  },
  cookies: {
    title: "Politique de cookies et de stockage",
    intro: "Convivo n'utilise que le stockage indispensable au fonctionnement de l'application et à la mémorisation de tes préférences. Nous n'utilisons pas de cookies de suivi ni de publicité personnalisée sans ton consentement.",
    sections: [
      { h: "1. De quoi il s'agit et ce que nous utilisons", p: ["Les cookies et technologies similaires (stockage local du navigateur, cache de l'application) enregistrent des informations sur ton appareil. Voici tout ce que nous utilisons."] },
      { h: "2. Strictement nécessaires (sans consentement)", p: [
        "__Host-cv_sid · cookie · 30 jours · Maintient ta session ouverte. Il est sécurisé (HTTPS uniquement) et inaccessible aux scripts.",
        "cv-device · stockage local · jusqu'à suppression · Identifiant aléatoire de l'appareil pour la sécurité du compte et les alertes de nouvelle connexion.",
        "br-consent · stockage local · jusqu'à modification · Mémorise ton choix en matière de cookies.",
        "Cache de l'application (service worker) · jusqu'à mise à jour · Permet de l'installer et de l'ouvrir rapidement.",
      ] },
      { h: "3. De préférences (activés quand tu les utilises)", p: [
        "br-lang · stockage local · Langue choisie.",
        "br-theme · stockage local · Thème clair ou sombre.",
        "cv-first-steps-dismissed, br-onboarding, cv-contract-* · stockage local · Mémorisent que tu as fermé le guide des premiers pas, ta progression à l'inscription et les brouillons de contrat.",
        "br-ref, br-join-token, br-pair-token, cv-login-logged · stockage de session · Seulement pendant la visite : appliquent les invitations et évitent d'enregistrer plusieurs fois la même connexion.",
      ] },
      { h: "4. Mesure d'audience", p: ["Nous mesurons les visites et l'usage avec un système propre, sans cookies, sans identifiants et sans conserver ton IP : uniquement des compteurs agrégés (page, date, type d'appareil, langue et site d'origine). Si tu choisis « Nécessaires uniquement » ou si ton navigateur envoie le signal Do Not Track (DNT) ou Global Privacy Control, nous ne comptons plus ta visite."] },
      { h: "5. Tiers", p: [
        "Par défaut, nous ne chargeons ni publicité ni mesure d'audience de tiers.",
        "Carte : les images de la carte sont servies par OpenStreetMap et CARTO, qui reçoivent ton IP quand tu les consultes.",
        "Vidéos de présentation d'une annonce (YouTube en mode confidentialité renforcée ou Vimeo) : chargées uniquement quand tu ouvres une annonce qui en contient une ; elles peuvent déposer leurs propres cookies.",
        "Publicité (Google AdSense) : si elle est activée, elle ne se chargera que si tu choisis « Tout accepter » ; avec « Nécessaires uniquement », des annonces non personnalisées pourront être affichées.",
      ] },
      { h: "6. Comment modifier ton choix ou effacer les données", p: ["Tu peux modifier ton choix à tout moment avec le bouton ci-dessous et effacer le stockage depuis les paramètres de ton navigateur (ta session sera fermée)."] },
    ],
  },
  terms: {
    title: "Conditions d'utilisation",
    intro: "Ces conditions régissent l'utilisation de Convivo. En créant un compte ou en utilisant la plateforme, tu les acceptes. Lis-les tranquillement : elles sont courtes et claires.",
    sections: [
      { h: "1. Ce qu'est Convivo", p: ["Une plateforme gratuite pour trouver une chambre, en proposer une ou former un groupe pour louer. Convivo met seulement les personnes en relation : il n'est pas partie aux accords entre elles, n'est pas une agence immobilière, ne gère ni paiements, ni cautions, ni contrats et ne garantit pas qu'une chambre soit disponible ni qu'un utilisateur tienne ses engagements."] },
      { h: "2. Ton compte", p: ["Tu dois avoir 16 ans ou plus et fournir des informations exactes. Tu es responsable de ton mot de passe et de ce qui se passe dans ton compte ; nous te recommandons d'activer la validation en deux étapes. Un seul compte par personne est autorisé."] },
      { h: "3. Règles de conduite", p: [
        "Interdit : publier des annonces fausses ou trompeuses ou de logements que tu ne peux pas proposer ; demander de l'argent, des cautions ou des réservations avant que le logement ait été vu et qu'un contrat ait été signé ; usurper l'identité d'autrui ; discriminer, harceler, menacer ou envoyer des contenus offensants, sexuels ou illégaux ; faire du spam, utiliser des bots ou collecter les données d'autres utilisateurs ; chercher à contourner la sécurité ou les limites du service.",
        "Les annonces ne peuvent pas contenir de conditions discriminatoires fondées sur des motifs protégés par la loi.",
      ] },
      { h: "4. Vérifications et badges", p: ["Les badges (e-mail, téléphone, identité, logement vérifié, avis) indiquent que certains contrôles ont été effectués, mais ne constituent pas une garantie sur la personne ni sur le logement. Visite toujours le logement avant de payer quoi que ce soit."] },
      { h: "5. Tes contenus", p: ["Les contenus que tu publies t'appartiennent. Tu nous accordes une licence gratuite, non exclusive et limitée pour les héberger, les montrer aux autres utilisateurs selon le fonctionnement du service et les adapter techniquement (par exemple, compresser les photos). Tu garantis avoir le droit de les publier et qu'ils ne portent pas atteinte aux droits de tiers."] },
      { h: "6. Modération et signalements", p: ["Tu peux signaler et bloquer tout utilisateur. Nous examinons les signalements et pouvons retirer des contenus, limiter des fonctions, suspendre ou exclure les comptes qui ne respectent pas ces conditions, en te prévenant dans la mesure du possible. Un compte exclu peut se voir interdire une nouvelle inscription."] },
      { h: "7. Disponibilité et modifications", p: ["Nous faisons notre possible pour que le service fonctionne en continu, mais des interruptions ou des changements peuvent survenir. Nous pouvons modifier ou retirer des fonctions ; en cas de changement important de ces conditions, nous te le communiquerons."] },
      { h: "8. Responsabilité", p: ["Convivo est proposé « en l'état » et gratuitement. Sauf dans les cas où la loi n'autorise pas l'exclusion (notamment la responsabilité en cas de dol ou de faute lourde et les droits auxquels les consommateurs ne peuvent pas renoncer), nous ne répondons pas des dommages découlant des accords entre utilisateurs, des informations qu'ils publient ou des interruptions du service."] },
      { h: "9. Suppression du compte", p: ["Tu peux supprimer ton compte à tout moment dans les paramètres. Tes données seront effacées conformément à la Politique de confidentialité."] },
      { h: "10. Droit applicable et contact", p: ["Ces conditions sont régies par le droit espagnol. Si tu es consommateur, tu conserves les droits que te reconnaît la réglementation de ton lieu de résidence. Pour toute question ou réclamation, écris à {email}."] },
    ],
  },
};
