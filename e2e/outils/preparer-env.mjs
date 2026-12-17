// Écrit e2e/.env.e2e : variables de l'environnement Docker Compose des tests de bout en bout (ALUM-189).
//
// Les secrets (JWT, mots de passe PostgreSQL, administrateur, Mailpit) sont tirés au hasard à chaque
// nouvelle machine : rien n'est écrit dans le dépôt (.env.e2e est ignoré par git).
// Un fichier existant n'est jamais écrasé : supprimez-le pour en générer un nouveau
// (puis « npm run stack:down », car la base garde les anciens mots de passe).
//
// Usage : npm run env
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const fichier = join(dirname(fileURLToPath(import.meta.url)), '..', '.env.e2e');

if (existsSync(fichier)) {
  console.log(`${fichier} existe déjà : conservé.`);
  process.exit(0);
}

/** Secret aléatoire sans caractère spécial (sûr dans une URL JDBC, un fichier .env ou un shell). */
const secret = (octets = 24) => randomBytes(octets).toString('hex');

const variables = {
  // Profils de deploy/demo/compose.yml : vm-a (Caddy, front, base, Mailpit, user-service) et vm-b (4 services)
  COMPOSE_PROFILES: 'vm-a,vm-b',
  // Caddy en HTTP simple sur le port 80 du conteneur (pas de certificat pour localhost)
  DEMO_DOMAIN: ':80',
  E2E_PORT: '8090',
  // Image du front construite depuis la branche testée par « npm run stack:up »
  FRONTEND_IMAGE: 'alumni-frontend',
  FRONTEND_TAG: 'e2e',
  JWT_SECRET: secret(48),
  PG_SUPERUSER_PASSWORD: secret(),
  USER_DB_PASSWORD: secret(),
  ALUMNI_STUDENT_COMPANY_DB_PASSWORD: secret(),
  JOB_OFFER_DB_PASSWORD: secret(),
  ANALYTICS_MATCHING_DB_PASSWORD: secret(),
  NOTIFICATION_MESSAGING_DB_PASSWORD: secret(),
  MAILPIT_UI_AUTH: `e2e:${secret(12)}`,
  BOOTSTRAP_ADMIN_EMAIL: 'admin@alumni-uasz.sn',
  // Lettres et chiffres : respecte la politique de mot de passe de user-service
  BOOTSTRAP_ADMIN_PASSWORD: `Admin${secret(12)}`,
};

const contenu = Object.entries(variables)
  .map(([cle, valeur]) => `${cle}=${valeur}`)
  .join('\n');
writeFileSync(fichier, `# Généré par « npm run env » (ALUM-189). Ne pas committer.\n${contenu}\n`);
console.log(`${fichier} créé.`);
