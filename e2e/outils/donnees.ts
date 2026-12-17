import { randomBytes } from 'node:crypto';

/**
 * Données de test : chaque exécution crée ses propres comptes et offres, avec un suffixe unique.
 * Les tests ne dépendent donc ni de l'ordre d'exécution, ni des données laissées par une exécution précédente.
 */

/** Rôles proposés à l'auto-inscription (RoleName du contrat user-service). */
export type RoleInscription = 'ETUDIANT' | 'ALUMNI' | 'ENSEIGNANT' | 'ENTREPRISE';

export interface CompteTest {
  prenom: string;
  nom: string;
  email: string;
  motDePasse: string;
  role: RoleInscription;
}

/** Respecte la politique du back : 8 à 72 caractères, au moins une lettre et un chiffre. */
export const MOT_DE_PASSE_TEST = 'Parcours-E2e-2026';

/** Suffixe court et unique (horodatage + aléa), utilisable dans un email ou un intitulé. */
export function suffixeUnique(): string {
  return `${Date.now().toString(36)}${randomBytes(2).toString('hex')}`;
}

/**
 * Nouveau compte, jamais inscrit. Domaine en .test (réservé, RFC 2606) : aucun email ne peut partir
 * vers une vraie adresse, et Mailpit capte tout de toute façon.
 */
export function nouveauCompte(role: RoleInscription, prenom: string, nom = 'Parcours'): CompteTest {
  const suffixe = suffixeUnique();
  return {
    prenom,
    nom,
    email: `${prenom.toLowerCase()}.${suffixe}@e2e.alumni-uasz.test`,
    motDePasse: MOT_DE_PASSE_TEST,
    role,
  };
}
