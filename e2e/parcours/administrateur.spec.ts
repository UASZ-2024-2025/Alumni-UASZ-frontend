import { expect, test } from '@playwright/test';
import { config } from '../outils/config';
import { etudiantActif } from '../outils/api';
import { seConnecter } from '../outils/ui';

/**
 * Parcours « Administrateur : tableau de bord » (ALUM-189).
 * L'administrateur créé au démarrage se connecte et consulte le tableau de bord : indicateurs, graphiques
 * et dernières inscriptions sont chargés depuis les services (un étudiant est inscrit juste avant).
 */
test('l’administrateur consulte le tableau de bord', async ({ page, request }) => {
  await etudiantActif(request, 'Ibrahima');

  await seConnecter(page, config.admin.email, config.admin.motDePasse);
  await page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name: 'Administration' })
    .click();

  await expect(page.getByRole('heading', { level: 1, name: /^Bonjour/ })).toBeVisible();

  const indicateurs = page.getByRole('region', { name: 'Indicateurs clés' });
  await expect(indicateurs).toBeVisible();
  // Au moins l'administrateur et l'étudiant inscrit ci-dessus.
  const total = indicateurs
    .getByRole('listitem')
    .filter({ hasText: 'Comptes total' })
    .getByRole('strong');
  await expect.poll(async () => Number(await total.textContent())).toBeGreaterThanOrEqual(2);
  await expect(indicateurs.getByRole('listitem').filter({ hasText: 'Étudiants' })).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Comptes par rôle' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Comptes par statut' })).toBeVisible();

  const dernieres = page.getByRole('table', { name: 'Dernières inscriptions' });
  await expect(dernieres.getByRole('row')).not.toHaveCount(0);
  await expect(dernieres.getByRole('row').nth(1)).toBeVisible();
});
