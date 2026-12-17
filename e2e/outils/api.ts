import { APIRequestContext, expect } from '@playwright/test';
import { API, config } from './config';
import { CompteTest, nouveauCompte, suffixeUnique } from './donnees';
import { jetonDeConfirmation } from './mailpit';

/**
 * Mise en place des données par l'API, avant un parcours.
 *
 * Un parcours ne teste à l'écran que ce qui le concerne ; ce qui le précède (compte déjà activé, entreprise
 * déjà validée, offre déjà publiée...) est préparé ici, par les mêmes routes que le front, sur le même
 * environnement Docker Compose. Les routes et les corps de requête sont ceux des contrats OpenAPI.
 */

export interface Session {
  jeton: string;
  idUtilisateur: string;
  idEntreprise?: string;
}

export interface EntrepriseTest {
  compte: CompteTest;
  idEntreprise: string;
  nom: string;
}

export interface OffreTest {
  id: string;
  intitule: string;
}

/** En-tête d'authentification d'une session. */
function bearer(session: Session): Record<string, string> {
  return { Authorization: `Bearer ${session.jeton}` };
}

/** Échoue avec le corps de la réponse, pour un diagnostic lisible dans le rapport. */
async function verifier(reponse: Awaited<ReturnType<APIRequestContext['get']>>, action: string) {
  expect(reponse.ok(), `${action} : ${reponse.status()} ${await reponse.text()}`).toBeTruthy();
}

/** Inscription puis confirmation de l'email (lien lu dans Mailpit) : le compte est ACTIF. */
export async function inscrireEtActiver(
  request: APIRequestContext,
  compte: CompteTest,
): Promise<void> {
  const inscription = await request.post(`${API.utilisateurs}/auth/register`, {
    data: {
      firstName: compte.prenom,
      lastName: compte.nom,
      email: compte.email,
      password: compte.motDePasse,
      role: compte.role,
    },
  });
  await verifier(inscription, 'inscription');

  const token = await jetonDeConfirmation(request, compte.email);
  const confirmation = await request.post(`${API.utilisateurs}/auth/confirm-email`, {
    data: { token },
  });
  await verifier(confirmation, 'confirmation de l’email');
}

/** Connexion par l'API (POST /auth/login). */
export async function connecter(
  request: APIRequestContext,
  email: string,
  motDePasse: string,
): Promise<Session> {
  const reponse = await request.post(`${API.utilisateurs}/auth/login`, {
    data: { email, password: motDePasse },
  });
  await verifier(reponse, `connexion de ${email}`);
  const { accessToken, user } = (await reponse.json()) as {
    accessToken: string;
    user: { id: string; companyId?: string };
  };
  return { jeton: accessToken, idUtilisateur: user.id, idEntreprise: user.companyId };
}

/** Connexion de l'administrateur créé au démarrage de user-service. */
export function connecterAdmin(request: APIRequestContext): Promise<Session> {
  return connecter(request, config.admin.email, config.admin.motDePasse);
}

/**
 * Compte ETUDIANT actif. Son profil est créé en asynchrone par user-service à l'activation (ALUM-83) :
 * on attend qu'il soit lisible avant de rendre la main.
 */
export async function etudiantActif(
  request: APIRequestContext,
  prenom: string,
): Promise<CompteTest> {
  const compte = nouveauCompte('ETUDIANT', prenom);
  await inscrireEtActiver(request, compte);
  const session = await connecter(request, compte.email, compte.motDePasse);
  await expect
    .poll(
      async () =>
        (
          await request.get(`${API.alumni}/students/${session.idUtilisateur}`, {
            headers: bearer(session),
          })
        ).status(),
      { message: 'profil étudiant créé', timeout: 30_000 },
    )
    .toBe(200);
  return compte;
}

/**
 * Compte ENTREPRISE actif, avec sa fiche entreprise validée par l'administrateur (partenaire) :
 * seul ce cas peut publier des offres (sinon 403 COMPANY_NOT_VALIDATED).
 */
export async function entrepriseValidee(request: APIRequestContext): Promise<EntrepriseTest> {
  const compte = nouveauCompte('ENTREPRISE', 'Recruteur');
  await inscrireEtActiver(request, compte);
  const recruteur = await connecter(request, compte.email, compte.motDePasse);

  const nom = `Entreprise E2E ${suffixeUnique()}`;
  const creation = await request.post(`${API.alumni}/companies`, {
    headers: bearer(recruteur),
    data: { name: nom, sector: 'Numérique', contactEmail: compte.email },
  });
  await verifier(creation, 'création de la fiche entreprise');
  const { id: idEntreprise } = (await creation.json()) as { id: string };

  const admin = await connecterAdmin(request);
  const validation = await request.put(`${API.alumni}/companies/${idEntreprise}`, {
    headers: bearer(admin),
    data: { isPartner: true },
  });
  await verifier(validation, 'validation de l’entreprise par l’administrateur');

  // Le rattachement du compte à sa fiche (User.companyId) est fait en asynchrone par user-service (ALUM-168) :
  // le front en a besoin pour publier, on attend qu'il apparaisse à la connexion.
  await expect
    .poll(async () => (await connecter(request, compte.email, compte.motDePasse)).idEntreprise, {
      message: 'compte entreprise rattaché à sa fiche',
      timeout: 30_000,
    })
    .toBe(idEntreprise);

  return { compte, idEntreprise, nom };
}

/** Offre de stage ouverte, publiée par l'entreprise. */
export async function offrePubliee(
  request: APIRequestContext,
  entreprise: EntrepriseTest,
): Promise<OffreTest> {
  const recruteur = await connecter(request, entreprise.compte.email, entreprise.compte.motDePasse);
  const intitule = `Stage développeur Angular ${suffixeUnique()}`;
  const reponse = await request.post(`${API.offres}/offers`, {
    headers: bearer(recruteur),
    data: {
      title: intitule,
      type: 'INTERNSHIP',
      description: 'Stage de fin d’études : développement du front Angular de la plateforme.',
      companyId: entreprise.idEntreprise,
      location: 'Ziguinchor',
      remoteType: 'HYBRID',
      requiredSkills: ['Angular', 'TypeScript'],
      durationMonths: 6,
    },
  });
  await verifier(reponse, 'publication de l’offre');
  const { id } = (await reponse.json()) as { id: string };
  return { id, intitule };
}

/**
 * L'étudiant enregistre son CV français de la plateforme (PUT /students/{id}/cv).
 * Renvoie l'identifiant du CV.
 */
export async function cvEnregistre(
  request: APIRequestContext,
  etudiant: CompteTest,
): Promise<string> {
  const session = await connecter(request, etudiant.email, etudiant.motDePasse);
  const reponse = await request.put(`${API.alumni}/students/${session.idUtilisateur}/cv`, {
    headers: bearer(session),
    data: { title: 'Développeur Angular', template: 'MODERN_BLUE', language: 'Français' },
  });
  await verifier(reponse, 'enregistrement du CV');
  const { id } = (await reponse.json()) as { id: string };
  return id;
}

/**
 * L'étudiant enregistre son CV puis postule à l'offre avec ce CV (POST /offers/{id}/applications).
 * Renvoie l'identifiant de la candidature.
 */
export async function candidatureDeposee(
  request: APIRequestContext,
  etudiant: CompteTest,
  idOffre: string,
): Promise<string> {
  const cvId = await cvEnregistre(request, etudiant);
  const session = await connecter(request, etudiant.email, etudiant.motDePasse);
  const reponse = await request.post(`${API.offres}/offers/${idOffre}/applications`, {
    headers: bearer(session),
    data: { studentId: session.idUtilisateur, cvId },
  });
  await verifier(reponse, 'dépôt de la candidature');
  const { id } = (await reponse.json()) as { id: string };
  return id;
}
