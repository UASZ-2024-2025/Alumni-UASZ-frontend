/**
 * Paramètres communs aux tests de bout en bout (ALUM-189).
 *
 * Les valeurs viennent de l'environnement : le fichier .env.e2e (écrit par « npm run env ») est chargé
 * par playwright.config.ts. Aucun secret n'est écrit dans le dépôt.
 */
export const config = {
  /** Adresse de l'application : Caddy sert le front, l'API (/<service>/v1) et Mailpit (/mailpit/). */
  urlBase: process.env['E2E_BASE_URL'] ?? `http://localhost:${process.env['E2E_PORT'] ?? '8090'}`,
  /** Identifiants « utilisateur:mot de passe » de l'interface et de l'API de Mailpit. */
  identifiantsMailpit: process.env['MAILPIT_UI_AUTH'] ?? '',
  /** Administrateur créé au démarrage par user-service (BOOTSTRAP_ADMIN_*). */
  admin: {
    email: process.env['BOOTSTRAP_ADMIN_EMAIL'] ?? 'admin@alumni-uasz.sn',
    motDePasse: process.env['BOOTSTRAP_ADMIN_PASSWORD'] ?? '',
  },
} as const;

/** Préfixes des API, identiques aux chemins des contrats (environment.demo.ts du front). */
export const API = {
  utilisateurs: '/user-service/v1',
  alumni: '/alumni-student-company-service/v1',
  offres: '/job-offer-service/v1',
  analyses: '/analytics-matching-service/v1',
  messagerie: '/notification-messaging-service/v1',
} as const;
