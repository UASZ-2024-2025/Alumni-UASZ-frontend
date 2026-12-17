import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/**
 * Tests de bout en bout des parcours clés (ALUM-189), sur l'environnement Docker Compose de la démo.
 * Prérequis : npm run env (une fois), puis npm run stack:up. Voir la section « Tests de bout en bout » du README.
 */

// Secrets de l'environnement de test, générés par « npm run env » (jamais commités). En CI, même fichier.
if (existsSync('.env.e2e')) {
  process.loadEnvFile('.env.e2e');
}

const CI = !!process.env['CI'];

export default defineConfig({
  testDir: './parcours',
  // Les parcours créent chacun leurs comptes et leurs offres : ils peuvent tourner en parallèle.
  fullyParallel: true,
  // test.only oublié : la CI échoue au lieu de ne lancer qu'un test.
  forbidOnly: CI,
  // Une seule reprise en CI, pour absorber un aléa réseau ; un test qui ne passe qu'à la reprise est signalé « flaky ».
  retries: CI ? 1 : 0,
  // 2 navigateurs en parallèle : les 5 services Java partagent la machine.
  workers: 2,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: CI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? `http://localhost:${process.env['E2E_PORT'] ?? '8090'}`,
    locale: 'fr-FR',
    timezoneId: 'Africa/Dakar',
    // Trace, capture et vidéo seulement en cas d'échec : elles sont dans le rapport HTML (artefact en CI).
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
