/*
 * Legal pages in French — the version that prevails (« fait foi »).
 * `d` = { name, owner, status, siret, vat, publisher, address, phone,
 * email, updated } (content/legal/index.js fills the missing ones).
 * A section body: strings (paragraphs) and { list: [...] }.
 */

export const pending = 'à compléter';

export const notice = (d) => ({
  title: 'Mentions légales',
  description: `Éditeur, hébergement et informations légales du site ${d.name}.`,
  updated: `Dernière mise à jour : ${d.updated}`,
  sections: [
    {
      id: 'editeur',
      heading: 'Éditeur du site',
      body: [
        {
          list: [
            `Nom commercial : ${d.name}`,
            `Exploitant : ${d.owner}`,
            `Statut : ${d.status}`,
            `SIRET : ${d.siret}`,
            `TVA : ${d.vat}`,
            `Adresse : ${d.address}`,
            `Téléphone : ${d.phone}`,
            `E-mail : ${d.email}`,
          ],
        },
        `Directeur·rice de la publication : ${d.publisher}.`,
      ],
    },
    {
      id: 'hebergement',
      heading: 'Hébergement',
      body: [
        {
          list: [
            'Site : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — vercel.com',
            'Serveur de réservation et base de données : Amazon Web Services EMEA SARL, 38 avenue John F. Kennedy, L-1855 Luxembourg ; données hébergées dans la région de Paris (Union européenne) — aws.amazon.com',
          ],
        },
      ],
    },
    {
      id: 'activite',
      heading: 'Nature de l’activité',
      body: [
        'Les massages proposés sont des massages de bien-être, sans visée médicale ni thérapeutique. Ils ne remplacent ni un diagnostic ni un traitement médical ; en cas de doute sur votre santé, consultez un professionnel de santé.',
      ],
    },
    {
      id: 'propriete',
      heading: 'Propriété intellectuelle',
      body: [
        'Les textes, photographies, vidéos, logos et éléments graphiques du site sont protégés. Toute reproduction sans autorisation écrite est interdite. Les avis clients sont cités tels qu’ils ont été publiés sur Planity.',
      ],
    },
    {
      id: 'donnees',
      heading: 'Données personnelles et cookies',
      body: [
        'Le traitement de vos données et l’usage des cookies sont décrits dans la politique de confidentialité.',
      ],
      link: { href: '/confidentialite', label: 'Politique de confidentialité' },
    },
    {
      id: 'langue',
      heading: 'Langue',
      body: [
        'Le site est proposé en français, anglais, ukrainien et russe. En cas de différence entre les versions, la version française fait foi.',
      ],
    },
  ],
});

export const privacy = (d) => ({
  title: 'Politique de confidentialité',
  description: `Quelles données ${d.name} collecte, pourquoi, combien de temps et quels sont vos droits.`,
  updated: `Dernière mise à jour : ${d.updated}`,
  sections: [
    {
      id: 'responsable',
      heading: 'Responsable du traitement',
      body: [
        `${d.owner} (${d.name}), ${d.address}. Pour toute question sur vos données : ${d.email}.`,
      ],
    },
    {
      id: 'donnees',
      heading: 'Données collectées et finalités',
      body: [
        {
          list: [
            'Compte client : nom, adresse e-mail, numéro de téléphone, mode de connexion (Google ou mot de passe) — pour vous identifier et gérer vos réservations (exécution du contrat).',
            'Réservations : prestation, date et heure, historique des changements, coordonnées au moment de la réservation — pour organiser vos rendez-vous et vous envoyer les confirmations et rappels (exécution du contrat).',
            'Demandes de carte cadeau : montant ou prestation, commentaire, moyen de contact préféré — pour vous recontacter et finaliser la demande (mesures précontractuelles).',
            'Newsletter : adresse e-mail et preuve de votre accord — pour vous envoyer les offres et actualités du cabinet (consentement, retirable à tout moment).',
            'Données techniques : journaux de sécurité du serveur — pour protéger le service (intérêt légitime).',
          ],
        },
        'Nous ne vous demandons aucune donnée de santé. Merci de ne pas en indiquer dans les commentaires ; parlez-en directement à la praticienne si besoin.',
      ],
    },
    {
      id: 'destinataires',
      heading: 'Destinataires et sous-traitants',
      body: [
        'Vos données sont destinées uniquement au cabinet. Elles sont traitées pour notre compte par :',
        {
          list: [
            'Vercel Inc. (États-Unis) — hébergement du site ;',
            'Amazon Web Services EMEA SARL (région de Paris) — serveur de réservation et base de données ;',
            'Google Ireland Ltd — Firebase Authentication, connexion à votre compte ;',
            'Sendinblue SAS / Brevo (France) — envoi des e-mails et de la newsletter.',
          ],
        },
        'Certaines données peuvent être transférées aux États-Unis (Vercel, Google). Ces transferts sont encadrés par le EU-U.S. Data Privacy Framework ou par les clauses contractuelles types de la Commission européenne.',
        'Nous ne vendons ni ne louons vos données.',
      ],
    },
    {
      id: 'duree',
      heading: 'Durées de conservation',
      body: [
        {
          list: [
            'Compte, réservations et demandes de carte cadeau : tant que votre compte est actif.',
            'Après la suppression du compte : votre nom, votre adresse e-mail et votre numéro de téléphone sont effacés immédiatement ; l’historique des rendez-vous est anonymisé deux ans après la suppression (au plus tard un mois après ce délai).',
            'Newsletter : jusqu’à votre désinscription (lien dans chaque e-mail ou dans votre espace client).',
            'Journaux de sécurité : quelques mois au plus.',
          ],
        },
      ],
    },
    {
      id: 'droits',
      heading: 'Vos droits',
      body: [
        'Vous pouvez accéder à vos données, les rectifier, les effacer, en limiter le traitement, vous y opposer, demander leur portabilité et retirer votre consentement à tout moment. Vous pouvez aussi définir des directives sur le sort de vos données après votre décès.',
        `Vos coordonnées se modifient dans votre espace client, où vous pouvez aussi supprimer votre compte. Pour toute autre demande : ${d.email}. Nous répondons dans un délai d’un mois.`,
        'Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL (cnil.fr, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07).',
      ],
    },
    {
      id: 'cookies',
      heading: 'Cookies et stockage local',
      body: [
        'Le site n’utilise que des cookies et stockages nécessaires à son fonctionnement ; ils ne demandent pas votre accord :',
        {
          list: [
            'site_locale (cookie, 12 mois) — la langue choisie ;',
            'admin_locale (cookie, 12 mois) — la langue de l’espace d’administration ;',
            'Firebase Authentication (stockage du navigateur) — garder votre session ouverte ;',
            'account-hint (stockage local) — afficher l’entrée de votre compte sans attendre ;',
            'cookie-consent (stockage local, 6 à 13 mois) — mémoriser votre choix sur les cookies.',
          ],
        },
        'Aucun cookie publicitaire ni de mesure d’audience n’est utilisé. Si un service soumis à votre accord est ajouté (carte, paiement, statistiques), il ne sera activé qu’après votre choix dans le bandeau.',
      ],
      consentButton: 'Gérer les cookies',
    },
    {
      id: 'securite',
      heading: 'Sécurité',
      body: [
        'Les échanges avec le site sont chiffrés (HTTPS), l’accès aux données est limité aux personnes qui en ont besoin et les mots de passe ne sont jamais stockés en clair.',
      ],
    },
  ],
});
