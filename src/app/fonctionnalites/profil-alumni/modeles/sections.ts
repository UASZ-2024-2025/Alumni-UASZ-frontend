import { AbstractControl, ValidationErrors } from '@angular/forms';
import { ProfileSection } from '../../../api/generes/alumni/model/profileSection';
import { WorkExperience } from '../../../api/generes/alumni/model/workExperience';
import { OptionChamp } from '../../../commun/components/champ/champ';

export interface ChampProfil {
  nom: string;
  libelle: string;
  /** « mots » : liste saisie séparée par des virgules ; « case » : case à cocher. */
  type?: 'text' | 'textarea' | 'date' | 'url' | 'number' | 'select' | 'case' | 'mots';
  options?: OptionChamp[];
  requis?: boolean;
  max?: number;
}

export interface SectionProfil {
  cle: ProfileSection;
  titre: string;
  element: string;
  champs: ChampProfil[];
}

const options = (...valeurs: string[]): OptionChamp[] => [
  { valeur: '', libelle: 'Non précisé' },
  ...valeurs.map((v) => ({ valeur: v, libelle: v })),
];

const titre = (libelle: string, max = 200): ChampProfil => ({ nom: 'title', libelle, requis: true, max });
const organisation = (libelle: string): ChampProfil => ({ nom: 'organization', libelle, max: 200 });
const precision = (libelle: string): ChampProfil => ({ nom: 'subtitle', libelle, max: 150 });
const debut: ChampProfil = { nom: 'startDate', libelle: 'Début', type: 'date' };
const fin: ChampProfil = { nom: 'endDate', libelle: 'Fin', type: 'date' };
const description: ChampProfil = { nom: 'description', libelle: 'Description', type: 'textarea', max: 2000 };
const lien = (libelle: string, nom = 'url'): ChampProfil => ({ nom, libelle, type: 'url', max: 500 });

/** Sections à éléments multiples, dans l'ordre d'affichage du profil (ALUM-323). */
export const SECTIONS: SectionProfil[] = [
  {
    cle: 'EDUCATION', titre: 'Formation', element: 'une formation',
    champs: [organisation('Établissement'), titre('Diplôme'), precision('Domaine'), debut, fin, description,
      { nom: 'activities', libelle: 'Activités et associations', type: 'textarea', max: 1000 }],
  },
  {
    cle: 'SKILL', titre: 'Compétences', element: 'une compétence',
    champs: [titre('Compétence', 60), precision('Catégorie'), { nom: 'featured', libelle: 'Compétence principale', type: 'case' }],
  },
  {
    cle: 'CERTIFICATION', titre: 'Certifications', element: 'une certification',
    champs: [titre('Nom'), organisation('Organisme'), { ...debut, libelle: 'Obtenue le' }, { ...fin, libelle: 'Expire le' },
      { nom: 'credentialId', libelle: 'Identifiant', max: 100 }, lien('Lien de vérification')],
  },
  {
    cle: 'PROJECT', titre: 'Projets', element: 'un projet',
    champs: [titre('Nom du projet'), precision('Votre rôle'), { ...debut, libelle: 'Date' }, description,
      { nom: 'tags', libelle: 'Technologies (séparées par des virgules)', type: 'mots' },
      lien('Démo ou portfolio'), lien('Dépôt GitHub', 'repositoryUrl')],
  },
  {
    cle: 'LANGUAGE', titre: 'Langues', element: 'une langue',
    champs: [titre('Langue', 60), { nom: 'subtitle', libelle: 'Niveau', type: 'select',
      options: options('Notions', 'Intermédiaire', 'Courant', 'Bilingue', 'Langue maternelle') }],
  },
  {
    cle: 'PUBLICATION', titre: 'Publications', element: 'une publication',
    champs: [titre('Titre'), organisation('Éditeur ou revue'), { ...debut, libelle: 'Date' }, description, lien('Lien')],
  },
  {
    cle: 'HONOR', titre: 'Distinctions', element: 'une distinction',
    champs: [titre('Titre'), organisation('Décernée par'), { ...debut, libelle: 'Date' }, description],
  },
  {
    cle: 'ASSOCIATION', titre: 'Associations', element: 'une association',
    champs: [titre('Association'), precision('Rôle'), debut, fin, description],
  },
  { cle: 'INTEREST', titre: "Centres d'intérêt", element: "un centre d'intérêt", champs: [titre("Centre d'intérêt", 60)] },
];

export const CONTRATS: Record<string, string> = {
  CDI: 'CDI', CDD: 'CDD', STAGE: 'Stage', ALTERNANCE: 'Alternance', FREELANCE: 'Freelance', INTERIM: 'Intérim', BENEVOLAT: 'Bénévolat',
};

export const CHAMPS_EXPERIENCE: ChampProfil[] = [
  { nom: 'position', libelle: 'Poste', requis: true, max: 150 },
  { nom: 'companyName', libelle: 'Entreprise ou organisation', requis: true, max: 150 },
  { nom: 'employmentType', libelle: 'Type de contrat', type: 'select',
    options: [{ valeur: '', libelle: 'Non précisé' }, ...Object.entries(CONTRATS).map(([valeur, libelle]) => ({ valeur, libelle }))] },
  { nom: 'location', libelle: 'Lieu', max: 150 },
  { ...debut, requis: true },
  fin,
  { nom: 'isCurrent', libelle: "C'est mon poste actuel", type: 'case' },
  description,
  { nom: 'skills', libelle: 'Compétences développées (séparées par des virgules)', type: 'mots' },
];

export const CHAMPS_ENTETE: ChampProfil[] = [
  { nom: 'headline', libelle: 'Titre professionnel', max: 220 },
  { nom: 'industry', libelle: "Domaine ou secteur d'activité", max: 100 },
  { nom: 'location', libelle: 'Localisation', max: 150 },
  { nom: 'specialty', libelle: 'Formation (spécialité)', max: 150 },
  { nom: 'graduationYear', libelle: 'Année de diplôme', type: 'number' },
  { nom: 'linkedinUrl', libelle: 'Profil LinkedIn', type: 'url', max: 300 },
  { nom: 'bannerTheme', libelle: "Couleur de la bannière (sans image)", type: 'select', options: [
    { valeur: 'UASZ', libelle: 'Vert UASZ' }, { valeur: 'EMERAUDE', libelle: 'Émeraude' },
    { valeur: 'NUIT', libelle: 'Nuit' }, { valeur: 'SOLEIL', libelle: 'Soleil' }] },
];

export const CHAMPS_APROPOS: ChampProfil[] = [{ nom: 'about', libelle: 'À propos de vous', type: 'textarea', max: 2600 }];

export const CHAMPS_VISIBILITE: ChampProfil[] = [
  { nom: 'profileVisible', libelle: 'Mon profil est visible', type: 'case' },
  { nom: 'professionalVisible', libelle: 'Mes informations professionnelles sont visibles', type: 'case' },
  { nom: 'contactVisible', libelle: 'Mes coordonnées (email, LinkedIn) sont visibles', type: 'case' },
];

/** Les expériences en cours d'abord, puis de la plus récente à la plus ancienne. */
export function trierExperiences(liste: WorkExperience[]): WorkExperience[] {
  return [...liste].sort((a, b) => {
    if (!!a.isCurrent !== !!b.isCurrent) return a.isCurrent ? -1 : 1;
    return (b.startDate ?? '').localeCompare(a.startDate ?? '');
  });
}

/** La date de fin ne peut pas précéder la date de début. */
export function datesCoherentes(g: AbstractControl): ValidationErrors | null {
  const d = g.get('startDate')?.value as string;
  const f = g.get('endDate')?.value as string;
  const encours = g.get('isCurrent')?.value as boolean;
  return !encours && d && f && f < d ? { datesIncoherentes: true } : null;
}

/** Nom du site d'un lien, sans « www. » ; vide si l'adresse est illisible. */
export function domaine(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const LIBELLES_LIEN: Partial<Record<ProfileSection, string>> = {
  CERTIFICATION: 'Vérifier la certification', PROJECT: 'Voir le projet', PUBLICATION: 'Lire la publication',
};

export function libelleLien(section: ProfileSection): string {
  return LIBELLES_LIEN[section] ?? 'Consulter';
}

export function libelleDepot(url: string): string {
  const site = domaine(url);
  return site === 'github.com' ? 'GitHub' : site === 'gitlab.com' ? 'GitLab' : 'Code source';
}

/** Tracés des icônes de liens (voir app-icone). */
export const TRACES_LIEN = {
  externe: 'M9.5 2.5h4v4M13.5 2.5 7.5 8.5M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3',
  code: 'M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5',
  email: 'M2 3.5h12v9H2zM2.5 4l5.5 4.5L13.5 4',
};
