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

export const MENUS: Record<RoleApplicatif, ElementMenu[]> = {
  ALUMNI: [
    ...dans('Mon espace', [
      { libelle: 'Annuaire', chemin: '/annuaire' },
      { libelle: 'Profil Alumni', chemin: '/espace-alumni/profil' },
      { libelle: 'Offres', chemin: '/offres-emploi' },
      { libelle: 'Propositions envoyées', chemin: '/propositions' },
    ]),
    groupes,
    ...commun,
  ],
  ETUDIANT: [
    ...dans('Mon espace', [
      { libelle: 'Profil étudiant', chemin: '/mon-espace/profil' },
      { libelle: 'Mon CV', chemin: '/mon-espace/cv' },
      { libelle: 'Annuaire', chemin: '/annuaire' },
      { libelle: 'Offres', chemin: '/offres-emploi' },
      { libelle: 'Mes candidatures', chemin: '/candidatures' },
      { libelle: 'Correspondances', chemin: '/correspondances' },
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
