import { OptionChamp } from '../../../commun/components/champ/champ';

export const SCORES_MINIMUM: OptionChamp[] = [
  { valeur: '0', libelle: 'Tous les scores' },
  { valeur: '50', libelle: '50 % et plus' },
  { valeur: '70', libelle: '70 % et plus' },
  { valeur: '85', libelle: '85 % et plus' },
];

export const SCORE_MINIMUM_PAR_DEFAUT = '50';

/** Formule du score (MatchScoreCalculator, analytics-matching-service), expliquée aux utilisateurs (ALUM-271). */
export const EXPLICATION_SCORE =
  "Le score de compatibilité (sur 100) compte pour 70 % les compétences de l'offre présentes dans le profil, " +
  "pour 20 % les centres d'intérêt et pour 10 % la disponibilité. Une information non renseignée compte à moitié.";
