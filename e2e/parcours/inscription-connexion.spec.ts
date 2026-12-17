import { expect, test } from '@playwright/test';
import { nouveauCompte } from '../outils/donnees';
import { lienDeConfirmation } from '../outils/mailpit';
import { connecterCompte } from '../outils/ui';

/**
 * Parcours « Inscription puis connexion » (ALUM-189), entièrement à l'écran :
 * un nouvel étudiant s'inscrit, confirme son adresse par le lien reçu par email, puis se connecte.
 */
test('un étudiant s’inscrit, confirme son email puis se connecte', async ({ page, request }) => {
  const compte = nouveauCompte('ETUDIANT', 'Awa', 'Diatta');

  await test.step('inscription', async () => {
    await page.goto('/inscription');
    await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(compte.nom);
    await page.getByRole('textbox', { name: 'Prénom' }).fill(compte.prenom);
    await page.getByRole('textbox', { name: 'Email' }).fill(compte.email);
    await page.getByRole('combobox', { name: 'Vous êtes' }).selectOption({ label: 'Étudiant' });
    await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(compte.motDePasse);
    await page.getByRole('textbox', { name: 'Confirmer le mot de passe' }).fill(compte.motDePasse);
    await page.getByRole('button', { name: "S'inscrire" }).click();

    await expect(page.getByRole('heading', { name: 'Vérifiez votre email' })).toBeVisible();
  });

  await test.step('connexion refusée tant que l’email n’est pas confirmé', async () => {
    await page.goto('/connexion');
    await page.getByRole('textbox', { name: 'Email' }).fill(compte.email);
    await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(compte.motDePasse);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/connexion/);
  });

  await test.step('confirmation par le lien reçu par email', async () => {
    // L'email est capté par Mailpit ; le lien pointe vers le front (/confirmation-email?token=...).
    const lien = await lienDeConfirmation(request, compte.email);
    await page.goto(lien);
    await expect(page.getByRole('heading', { name: "Confirmation de l'email" })).toBeVisible();
    await expect(page.getByText('Votre compte est activé.')).toBeVisible();
  });

  await test.step('connexion', async () => {
    await connecterCompte(page, compte);
    await expect(page.getByRole('heading', { name: `Bonjour ${compte.prenom}` })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ouvrir mon profil' })).toContainText(
      compte.prenom,
    );
  });
});
