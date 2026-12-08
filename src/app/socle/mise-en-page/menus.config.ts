import { RoleApplicatif } from '../authentification/modeles/session.model';

export interface ElementMenu {
  libelle: string;
  chemin: string;
  /** Intitulé du groupe affiché au-dessus de l'entrée dans la barre latérale. */
  section?: string;
}

const COMMUNAUTE = 'Communauté';
/** Place les entrées dans une section de la barre latérale. */
const dans = (section: string, elements: ElementMenu[]): ElementMenu[] => elements.map((e) => ({ ...e, section }));

// Les notifications ne figurent pas ici : elles s'ouvrent depuis la cloche de l'en-tête.
const commun: ElementMenu[] = dans(COMMUNAUTE, [{ libelle: 'Messagerie', chemin: '/messagerie' }]);
/** Groupes de discussion : étudiants, Alumni, enseignants (et administrateur), pas les entreprises. */
const groupes: ElementMenu = { libelle: 'Groupes', chemin: '/groupes', section: COMMUNAUTE };

/**
 * Profil de chaque rôle : il s'ouvre d'un clic sur le nom et l'avatar de l'en-tête (ALUM-277), il ne figure donc pas
 * dans la barre latérale.
 */
export const PROFILS: Record<RoleApplicatif, string> = {
  ALUMNI: '/espace-alumni/profil',
  ETUDIANT: '/mon-espace/profil',
  ENSEIGNANT: '/profil',
  ENTREPRISE: '/entreprise/ma-fiche',
  ADMINISTRATEUR: '/profil',
};

export const MENUS: Record<RoleApplicatif, ElementMenu[]> = {
  ALUMNI: [
    ...dans('Mon espace', [
      { libelle: 'Mon CV', chemin: '/espace-alumni/cv' },
      { libelle: 'Annuaire', chemin: '/annuaire' },
      { libelle: 'Offres', chemin: '/offres-emploi' },
      { libelle: 'Mes candidatures', chemin: '/candidatures' },
      { libelle: 'Propositions envoyées', chemin: '/propositions' },
    ]),
    groupes,
    ...commun,
  ],
  ETUDIANT: [
    ...dans('Mon espace', [
      { libelle: 'Mon CV', chemin: '/mon-espace/cv' },
      { libelle: 'Annuaire', chemin: '/annuaire' },
      { libelle: 'Offres', chemin: '/offres-emploi' },
      { libelle: 'Mes candidatures', chemin: '/candidatures' },
      { libelle: 'Recommandations', chemin: '/recommandations' },
    ]),
    groupes,
    ...commun,
  ],
  ENSEIGNANT: [
    ...dans('Mon espace', [
      { libelle: 'Annuaire', chemin: '/annuaire' },
      { libelle: 'Statistiques', chemin: '/statistiques' },
      { libelle: 'Promotions', chemin: '/promotions' },
    ]),
    groupes,
    ...commun,
  ],
  ENTREPRISE: [
    ...dans('Mon espace', [
      { libelle: 'Ma fiche entreprise', chemin: '/entreprise/ma-fiche' },
      { libelle: 'Recommandations reçues', chemin: '/entreprise/recommandations' },
      { libelle: 'Annuaire', chemin: '/annuaire' },
      { libelle: 'Mes offres', chemin: '/offres-emploi/mes-offres' },
      { libelle: 'Publier une offre', chemin: '/offres-emploi/publier' },
      { libelle: 'Propositions envoyées', chemin: '/propositions' },
    ]),
    ...commun,
  ],
  ADMINISTRATEUR: [
    ...dans('Pilotage', [
      { libelle: 'Administration', chemin: '/administration' },
      { libelle: 'Annuaire', chemin: '/annuaire' },
      { libelle: 'Entreprises', chemin: '/administration/entreprises' },
      { libelle: 'Offres', chemin: '/offres-emploi' },
    ]),
    groupes,
    ...commun,
  ],
};
