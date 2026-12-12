import { OfferMatchResult } from '../../../api/generes/analyses-correspondances/model/offerMatchResult';

/**
 * ALUM-279 : textes d'une offre recommandée « à la LinkedIn » (raisons, contexte, fraîcheur, clôture).
 * Fonctions pures : la date du jour est passée en paramètre, les dates se comparent en jours calendaires locaux.
 */

type Offre = Partial<OfferMatchResult>;

const MODES: Record<string, string> = { ON_SITE: 'Sur site', HYBRID: 'Hybride', REMOTE: 'Télétravail' };
const TYPES: Record<string, string> = { INTERNSHIP: 'Stage', JOB: 'Emploi' };

/** Une offre publiée depuis 7 jours ou moins est « Nouvelle » ; la clôture s'annonce à 7 jours ou moins. */
const JOURS_RECENTS = 7;
const MS_PAR_JOUR = 86_400_000;

/** Jours calendaires de `depuis` à `jusqua` (heure ignorée, insensible aux changements d'heure). */
const joursEntre = (depuis: Date, jusqua: Date): number =>
  Math.round(
    (Date.UTC(jusqua.getFullYear(), jusqua.getMonth(), jusqua.getDate()) -
      Date.UTC(depuis.getFullYear(), depuis.getMonth(), depuis.getDate())) /
      MS_PAR_JOUR,
  );

/** « 2026-12-31 » lu comme une date locale (et non minuit UTC, qui décalerait d'un jour à l'ouest de Greenwich). */
const dateLocale = (iso: string): Date => {
  const [annee, mois, jour] = iso.slice(0, 10).split('-').map(Number);
  return new Date(annee, mois - 1, jour);
};

const ageEnJours = (o: Offre, aujourdhui: Date): number | null =>
  o.publishedAt ? Math.max(0, joursEntre(new Date(o.publishedAt), aujourdhui)) : null;

export function raisons(o: Offre): string[] {
  const communes = o.matchingSkills?.length ?? 0;
  const exigees = communes + (o.missingSkills?.length ?? 0);
  const lignes: string[] = [];
  // « 0 compétence sur 2 » serait une raison contre l'offre : la ligne n'apparaît que s'il y a des compétences communes
  if (communes > 0) {
    lignes.push(
      communes > 1
        ? `${communes} compétences sur ${exigees} correspondent à votre profil`
        : `${communes} compétence sur ${exigees} correspond à votre profil`,
    );
  }
  if (o.matchingInterests?.length) {
    lignes.push(`Correspond à vos centres d'intérêt : ${o.matchingInterests.join(', ')}`);
  }
  if (o.availabilityMatch) {
    lignes.push('Vous êtes disponible pour ce type d’offre');
  }
  return lignes;
}

export function ligneContexte(o: Offre): string {
  return [o.companyName, o.location, o.remoteType && MODES[o.remoteType], o.offerType && TYPES[o.offerType]]
    .filter((partie): partie is string => !!partie)
    .join(' · ');
}

export function estNouvelle(o: Offre, aujourdhui: Date): boolean {
  const age = ageEnJours(o, aujourdhui);
  return age !== null && age <= JOURS_RECENTS;
}

export function libellePublication(o: Offre, aujourdhui: Date): string | null {
  const age = ageEnJours(o, aujourdhui);
  if (age === null) return null;
  if (age === 0) return "Publiée aujourd'hui";
  if (age === 1) return 'Publiée hier';
  return `Publiée il y a ${age} jours`;
}

export function libelleCloture(o: Offre, aujourdhui: Date): string | null {
  if (!o.deadline) return null;
  const restants = joursEntre(aujourdhui, dateLocale(o.deadline));
  if (restants < 0 || restants > JOURS_RECENTS) return null;
  if (restants === 0) return "Clôture aujourd'hui";
  if (restants === 1) return 'Clôture demain';
  return `Clôture dans ${restants} jours`;
}
