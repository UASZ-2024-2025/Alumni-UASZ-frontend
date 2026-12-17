import { expect, Locator, Page } from '@playwright/test';
import { CompteTest } from './donnees';

/**
 * Gestes d'écran partagés par les parcours. Les éléments sont trouvés par leur rôle et leur nom accessible
 * (libellés visibles par l'utilisateur), jamais par une classe CSS ou une structure de page.
 */

/** Connexion par l'écran de connexion ; rend la main une fois l'accueil affiché. */
export async function seConnecter(page: Page, email: string, motDePasse: string): Promise<void> {
  await page.goto('/connexion');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  // exact : le bouton « Afficher le mot de passe » contient aussi ces mots.
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(motDePasse);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).not.toHaveURL(/\/connexion/);
}

/** Connexion d'un compte de test. */
export function connecterCompte(page: Page, compte: CompteTest): Promise<void> {
  return seConnecter(page, compte.email, compte.motDePasse);
}

/** Ouvre le centre de notifications (la cloche de l'en-tête) et le renvoie. */
export async function ouvrirNotifications(page: Page): Promise<Locator> {
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Notifications/ })
    .click();
  const centre = page.getByRole('region', { name: 'Centre de notifications' });
  await expect(centre).toBeVisible();
  return centre;
}
