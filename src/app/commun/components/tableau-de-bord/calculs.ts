import { User } from '../../../api/generes/utilisateurs/model/user';

/**
 * Calculs du tableau de bord administrateur, sans Angular : séries d'inscriptions, graduations, jauge.
 * Les couleurs renvoient aux variables de la charte (src/styles/_variables.scss).
 */

export type RoleSuivi = 'ALUMNI' | 'ETUDIANT' | 'ENTREPRISE';
/** Rôles détaillés dans les indicateurs et le graphique des inscriptions (les autres restent dans l'anneau). */
export const ROLES_SUIVIS: RoleSuivi[] = ['ALUMNI', 'ETUDIANT', 'ENTREPRISE'];

/** Libellé pluriel d'un rôle suivi (« Alumni » est invariable). */
export const LIBELLES_PLURIEL: Record<RoleSuivi, string> = { ALUMNI: 'Alumni', ETUDIANT: 'Étudiants', ENTREPRISE: 'Entreprises' };

export interface Teinte { fond: string; encre: string; plein: string; }
const TEINTE_NEUTRE: Teinte = { fond: 'var(--gris-pale)', encre: 'var(--encre-douce)', plein: 'var(--gris-clair)' };
const TEINTES: Record<string, Teinte> = {
  ALUMNI: { fond: 'var(--g8-pale)', encre: 'var(--g8)', plein: 'var(--g8)' },
  ETUDIANT: { fond: 'var(--g1)', encre: 'var(--g6)', plein: 'var(--g7)' },
  ENTREPRISE: { fond: 'var(--ac-pale)', encre: 'var(--ac-encre)', plein: 'var(--ac)' },
  ENSEIGNANT: TEINTE_NEUTRE,
  ADMINISTRATEUR: { fond: 'var(--gris-pale)', encre: 'var(--encre-douce)', plein: 'var(--gris-vert)' },
};
export const teinteRole = (role?: string): Teinte => TEINTES[role ?? ''] ?? TEINTE_NEUTRE;

const COULEURS_STATUT: Record<string, string> = {
  ACTIF: 'var(--statut-actif)',
  EN_ATTENTE: 'var(--statut-attente)',
  INACTIF: 'var(--statut-inactif)',
  SUSPENDU: 'var(--statut-suspendu)',
};
export const couleurStatut = (statut?: string): string => COULEURS_STATUT[statut ?? ''] ?? 'var(--statut-inactif)';

export const MOIS_COURTS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const JOUR_MS = 86_400_000;

/** Horodatage d'une date ISO ; 0 si absente ou illisible (le compte est alors classé en dernier). */
export const horodatage = (iso?: string): number => {
  const t = Date.parse(iso ?? '');
  return Number.isNaN(t) ? 0 : t;
};

/** Comptes du plus récent au plus ancien. */
export const parDateDecroissante = (comptes: User[]): User[] =>
  [...comptes].sort((a, b) => horodatage(b.createdAt) - horodatage(a.createdAt));

/** Comptes créés dans les `jours` précédant `reference`, éventuellement pour un seul rôle. */
export function nouveauxComptes(comptes: User[], reference: Date, jours: number, role?: string): number {
  const depuis = reference.getTime() - jours * JOUR_MS;
  return comptes.filter((u) => (!role || u.role === role) && horodatage(u.createdAt) > depuis && horodatage(u.createdAt) <= reference.getTime()).length;
}

/** Inscriptions des `n` derniers mois civils (le dernier élément est le mois de `reference`). */
export function serieMensuelle(comptes: User[], reference: Date, n: number, role?: string): number[] {
  const serie = new Array<number>(n).fill(0);
  const ref = reference.getFullYear() * 12 + reference.getMonth();
  for (const u of comptes) {
    if (role && u.role !== role) continue;
    const t = horodatage(u.createdAt);
    if (!t) continue;
    const d = new Date(t);
    const ecart = ref - (d.getFullYear() * 12 + d.getMonth());
    if (ecart >= 0 && ecart < n) serie[n - 1 - ecart]++;
  }
  return serie;
}

export interface MoisInscriptions { libelle: string; total: number; parRole: Record<RoleSuivi, number>; }

/** Inscriptions de l'année de `reference`, de janvier au mois courant, par rôle suivi. */
export function inscriptionsParMois(comptes: User[], reference: Date): MoisInscriptions[] {
  const mois = Array.from({ length: reference.getMonth() + 1 }, (_, i) => ({
    libelle: MOIS_COURTS[i],
    total: 0,
    parRole: { ALUMNI: 0, ETUDIANT: 0, ENTREPRISE: 0 } as Record<RoleSuivi, number>,
  }));
  for (const u of comptes) {
    if (!ROLES_SUIVIS.includes(u.role as RoleSuivi)) continue;
    const t = horodatage(u.createdAt);
    if (!t) continue;
    const d = new Date(t);
    if (d.getFullYear() !== reference.getFullYear() || d.getMonth() > reference.getMonth()) continue;
    mois[d.getMonth()].parRole[u.role as RoleSuivi]++;
    mois[d.getMonth()].total++;
  }
  return mois;
}

/** Cinq graduations entières régulières, de la plus haute à 0, couvrant `max`. */
export function graduations(max: number): number[] {
  const pas = Math.max(1, Math.ceil(max / 4));
  return [4, 3, 2, 1, 0].map((i) => i * pas);
}

/** Taux borné à [0, 100] et arrondi au dixième ; `undefined` si absent. */
export function tauxBorne(taux?: number | null): number | undefined {
  if (taux === undefined || taux === null || !Number.isFinite(taux)) return undefined;
  return Math.round(Math.min(100, Math.max(0, taux)) * 10) / 10;
}
