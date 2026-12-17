import { expect, test } from '@playwright/test';
import { candidatureDeposee, entrepriseValidee, etudiantActif } from '../outils/api';
import { suffixeUnique } from '../outils/donnees';
import { connecterCompte, ouvrirNotifications } from '../outils/ui';

/**
 * Parcours « Recruteur : publier, traiter, notification » (ALUM-189).
 * Préparé par l'API : une entreprise validée et un étudiant actif.
 * À l'écran : le recruteur publie une offre ; l'étudiant y postule (API) ; le recruteur est notifié de la
 * candidature, la passe « en cours d'examen » ; l'étudiant reçoit la notification du changement de statut.
 */
test('un recruteur publie une offre, traite une candidature et l’étudiant est notifié', async ({
  page,
  browser,
  request,
}) => {
  const entreprise = await entrepriseValidee(request);
  const etudiant = await etudiantActif(request, 'Fatou');
  const intitule = `Stage développeur Angular ${suffixeUnique()}`;

  await connecterCompte(page, entreprise.compte);

  let idOffre = '';
  await test.step('publication d’une offre', async () => {
    await page.goto('/offres-emploi/publier');
    await page.getByRole('textbox', { name: 'Intitulé du poste' }).fill(intitule);
    await page.getByRole('combobox', { name: "Type d'offre" }).selectOption({ label: 'Stage' });
    await page.getByRole('textbox', { name: 'Lieu' }).fill('Ziguinchor');
    await page
      .getByRole('textbox', { name: 'Description' })
      .fill('Stage de six mois sur le front Angular.');
    const competences = page.getByRole('textbox', { name: 'Compétences requises' });
    await competences.fill('Angular');
    await competences.press('Enter');
    await page.getByRole('button', { name: "Publier l'offre" }).click();

    // Après publication, le front affiche « Mes offres ».
    const ligne = page.getByRole('table', { name: 'Liste de mes offres' }).getByRole('row', {
      name: new RegExp(intitule),
    });
    await expect(ligne).toBeVisible();
    await ligne.getByRole('link', { name: 'Voir les candidatures' }).click();
    await expect(page.getByRole('heading', { name: 'Candidatures reçues' })).toBeVisible();
    idOffre = page.url().match(/offres-emploi\/([\w-]+)\/candidatures/)?.[1] ?? '';
    expect(idOffre).not.toBe('');
  });

  // L'étudiant postule par l'API : sa partie du parcours est couverte par etudiant.spec.ts.
  await candidatureDeposee(request, etudiant, idOffre);

  await test.step('le recruteur est notifié de la candidature', async () => {
    await expect(async () => {
      await page.reload();
      const centre = await ouvrirNotifications(page);
      await expect(centre.getByRole('button', { name: /Nouvelle candidature/ })).toContainText(
        intitule,
        {
          timeout: 2_000,
        },
      );
    }).toPass({ timeout: 30_000 });
    await page.keyboard.press('Escape');
  });

  await test.step('traitement de la candidature', async () => {
    const nomEtudiant = `${etudiant.prenom} ${etudiant.nom}`;
    const ligne = page.getByRole('row', { name: new RegExp(nomEtudiant) });
    await expect(ligne).toContainText('Envoyée');
    await ligne
      .getByRole('combobox', { name: 'Nouveau statut' })
      .selectOption({ label: "En cours d'examen" });
    await ligne.getByRole('button', { name: 'Appliquer' }).click();
    await expect(page.getByRole('status')).toContainText(`Candidature de ${nomEtudiant}`);
    await expect(ligne.getByRole('cell').nth(3)).toHaveText("En cours d'examen");
  });

  await test.step('l’étudiant reçoit la notification du changement de statut', async () => {
    // Session séparée : l'étudiant se connecte dans son propre navigateur.
    const contexte = await browser.newContext();
    const pageEtudiant = await contexte.newPage();
    await connecterCompte(pageEtudiant, etudiant);
    await expect(async () => {
      await pageEtudiant.reload();
      const centre = await ouvrirNotifications(pageEtudiant);
      await expect(
        centre.getByRole('button', { name: /Mise à jour de votre candidature/ }),
      ).toContainText(/en cours d.examen/, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await contexte.close();
  });
});
