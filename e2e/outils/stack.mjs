// Démarre ou arrête l'environnement Docker Compose des tests de bout en bout (ALUM-189).
//
//   npm run stack:up    construit l'image du front (branche courante), puis lance toute la plateforme
//                       (deploy/demo/compose.yml du back + compose.e2e.yml) et attend qu'elle soit prête ;
//   npm run stack:down  arrête tout et supprime les volumes (base et emails repartent à zéro).
//
// Variables facultatives :
//   BACKEND_DIR     dossier du dépôt uasz-alumni-backend (défaut : ../../uasz-alumni-backend, à côté du front)
//   E2E_SKIP_BUILD  « 1 » pour réutiliser l'image alumni-frontend:e2e déjà construite
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dossierE2e = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dossierFront = resolve(dossierE2e, '..');
const dossierBack = resolve(
  dossierE2e,
  process.env.BACKEND_DIR ?? join('..', '..', 'uasz-alumni-backend'),
);
const composeDemo = join(dossierBack, 'deploy', 'demo', 'compose.yml');
const fichierEnv = join(dossierE2e, '.env.e2e');

/** Lance une commande en affichant sa sortie ; arrête le script si elle échoue. */
function executer(commande, args, options = {}) {
  console.log(`> ${commande} ${args.join(' ')}`);
  const resultat = spawnSync(commande, args, { stdio: 'inherit', ...options });
  if (resultat.status !== 0) process.exit(resultat.status ?? 1);
}

if (!existsSync(composeDemo)) {
  console.error(
    `Introuvable : ${composeDemo}\n` +
      'Clonez uasz-alumni-backend à côté du frontend, ou indiquez son dossier dans BACKEND_DIR.',
  );
  process.exit(1);
}
if (!existsSync(fichierEnv)) {
  console.error('Fichier .env.e2e absent : lancez d’abord « npm run env ».');
  process.exit(1);
}

const compose = [
  'compose',
  '--project-name',
  'alumni-e2e',
  '--env-file',
  fichierEnv,
  '--file',
  composeDemo,
  '--file',
  join(dossierE2e, 'compose.e2e.yml'),
];

const action = process.argv[2];
if (action === 'up') {
  if (process.env.E2E_SKIP_BUILD !== '1') {
    executer('docker', [
      'build',
      '--build-arg',
      'CONFIGURATION=demo',
      '--tag',
      'alumni-frontend:e2e',
      dossierFront,
    ]);
  }
  executer('docker', [...compose, 'up', '--detach', '--wait', '--wait-timeout', '600']);
  console.log('Plateforme prête. Lancez « npm test ».');
} else if (action === 'down') {
  executer('docker', [...compose, 'down', '--volumes', '--remove-orphans']);
} else if (action === 'logs') {
  executer('docker', [...compose, 'logs', '--no-color', '--timestamps']);
} else {
  console.error('Usage : node outils/stack.mjs up|down|logs');
  process.exit(1);
}
