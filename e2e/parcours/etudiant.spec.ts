import { expect, test } from '@playwright/test';
import { entrepriseValidee, etudiantActif, offrePubliee } from '../outils/api';
import { connecterCompte } from '../outils/ui';

/**
 * Parcours « Étudiant : profil et CV, puis candidature » (ALUM-189).
 * Préparé par l'API : un étudiant actif et une offre ouverte d'une entreprise validée.
 * À l'écran : l'étudiant complète son profil, rédige son CV, postule avec ce CV et retrouve sa candidature.
 */
test('un étudiant complète son profil et son CV, puis postule à une offre', async ({
  page,
  request,
}) => {
  const entreprise = await entrepriseValidee(request);
  const offre = await offrePubliee(request, entreprise);
  const etudiant = await etudiantActif(request, 'Moussa');

  await connecterCompte(page, etudiant);

  await test.step('profil', async () => {
    await page.goto('/mon-espace/profil');
    await page.getByRole('combobox', { name: 'Spécialité' }).fill('Génie logiciel');
    await page.getByRole('spinbutton', { name: 'Année de promotion' }).fill('2026');
    await page
      .getByRole('textbox', { name: 'Présentation' })
      .fill('Étudiant en M2, passionné par le web.');
    // Champ à étiquettes : Entrée ajoute la compétence saisie.
    const competences = page.getByRole('textbox', { name: 'Compétences' });
    await competences.fill('Angular');
    await competences.press('Enter');
    await page.getByRole('button', { name: 'Enregistrer mon profil' }).click();

    await expect(page.getByText('Profil enregistré.')).toBeVisible();
  });

  await test.step('CV', async () => {
    await page.goto('/mon-espace/cv');
    await page.getByRole('textbox', { name: 'Titre du CV' }).fill('Développeur Angular junior');
    await page.getByRole('textbox', { name: 'Profil' }).fill('Front-end Angular et TypeScript.');
    // Enregistrement automatique après la saisie : on attend l'état affiché, sans délai fixe.
    await expect(
      page.getByRole('complementary', { name: 'Aperçu et enregistrement du CV' }),
    ).toContainText('Toutes les modifications sont enregistrées');
  });

  await test.step('candidature avec ce CV', async () => {
    await page.goto('/offres-emploi');
    await page.getByRole('searchbox', { name: 'Rechercher une offre' }).fill(offre.intitule);
    await page.getByRole('link', { name: offre.intitule }).click();
    await expect(page.getByRole('heading', { level: 1, name: offre.intitule })).toBeVisible();

    await page.getByRole('button', { name: 'Postuler' }).click();
    const dialogue = page.getByRole('dialog', { name: "Postuler à l'offre" });
    await expect(dialogue.getByRole('radio', { name: /Développeur Angular junior/ })).toBeChecked();
    await dialogue
      .getByRole('textbox', { name: 'Lettre de motivation' })
      .fill('Votre stage correspond exactement à mon projet de fin d’études.');
    await dialogue.getByRole('button', { name: 'Envoyer ma candidature' }).click();
    await expect(dialogue).toBeHidden();
  });

  await test.step('suivi dans « Mes candidatures »', async () => {
    await page
      .getByRole('navigation', { name: 'Navigation principale' })
      .getByRole('link', { name: 'Mes candidatures' })
      .click();
    const ligne = page.getByRole('row', { name: new RegExp(offre.intitule) });
    await expect(ligne).toBeVisible();
    await expect(ligne).toContainText('Envoyée');
  });
});
