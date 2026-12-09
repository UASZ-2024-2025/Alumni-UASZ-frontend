import { AvailabilityStatus } from '../../../api/generes/alumni/model/availabilityStatus';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { StudentProfile } from '../../../api/generes/alumni/model/studentProfile';
import { User } from '../../../api/generes/utilisateurs/model/user';

export const LANGUES_CV = ['Français', 'Anglais'] as const;
export type VersionCv = (typeof LANGUES_CV)[number];

/**
 * Modèles de CV, propres à chaque langue (ALUM-272) : le CV français a deux colonnes, photo et informations
 * personnelles ; le CV anglais (resume) une seule colonne, sans photo ni informations personnelles.
 * Le `code` est enregistré avec le CV (champ `template` du back) : ne jamais le renommer.
 * `accent` est le nom d'une variable de la charte (src/styles/_variables.scss) : aucune couleur en dur ici.
 * `colonnePleine` : colonne de gauche à l'accent plein (texte clair) ou fond clair (texte foncé).
 */
export const MODELES_CV = [
  { code: 'MODERN_BLUE', langue: 'Français', libelle: 'Moderne (bleu)', description: 'Colonne bleue, caractères sans empattement', accent: '--cv-bleu', colonnePleine: true, police: 'sans' },
  { code: 'UASZ_VERT', langue: 'Français', libelle: 'UASZ (vert)', description: 'Colonne verte aux couleurs de l’université', accent: '--g8', colonnePleine: true, police: 'sans' },
  { code: 'CLASSIC', langue: 'Français', libelle: 'Classique (noir et blanc)', description: 'Colonne claire, caractères à empattement', accent: '--tx', colonnePleine: false, police: 'serif' },
  { code: 'RESUME_CLASSIC', langue: 'Anglais', libelle: 'Classic resume', description: 'Une colonne, sobre, lisible par les logiciels de recrutement', accent: '--tx', colonnePleine: false, police: 'serif' },
  { code: 'RESUME_MODERN', langue: 'Anglais', libelle: 'Modern resume', description: 'Une colonne, titres en bleu', accent: '--cv-bleu', colonnePleine: false, police: 'sans' },
] as const;

export type ModeleCv = (typeof MODELES_CV)[number];

export const MODELE_PAR_DEFAUT: ModeleCv['code'] = 'MODERN_BLUE';
const MODELE_PAR_DEFAUT_ANGLAIS: ModeleCv['code'] = 'RESUME_CLASSIC';

/** Modèles proposés pour un CV de cette langue. */
export function modelesDeLangue(langue: string): ModeleCv[] {
  return MODELES_CV.filter((m) => m.langue === langueCv(langue));
}

export function langueCv(langue: string | null | undefined): VersionCv {
  return langue === 'Anglais' ? 'Anglais' : 'Français';
}

export function estAnglais(d: { langue: string }): boolean {
  return d.langue === 'Anglais';
}

/**
 * Modèle correspondant au code enregistré, dans le catalogue de la langue ; un code inconnu (ancien CV, autre
 * version du back) ou d'une autre langue retombe sur le premier modèle de la langue.
 */
export function modeleCv(code: string | null | undefined, langue: string = 'Français'): ModeleCv {
  const modeles = modelesDeLangue(langue);
  const parDefaut = langueCv(langue) === 'Anglais' ? MODELE_PAR_DEFAUT_ANGLAIS : MODELE_PAR_DEFAUT;
  return modeles.find((m) => m.code === code) ?? modeles.find((m) => m.code === parDefaut) ?? modeles[0];
}

export const NIVEAUX_LANGUE = ['Débutant', 'Intermédiaire', 'Avancé', 'Courant', 'Langue maternelle'] as const;

export const LIBELLES_DISPONIBILITE: Record<AvailabilityStatus, string> = {
  AVAILABLE_FOR_INTERNSHIP: 'Disponible pour un stage',
  AVAILABLE_FOR_JOB: 'Disponible pour un emploi',
  AVAILABLE_IMMEDIATELY: 'Disponible immédiatement',
  NOT_AVAILABLE: 'Non disponible',
};

export interface ExperienceCv {
  companyName: string;
  position: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface FormationCv {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
}

export interface LangueCv {
  language: string;
  proficiency: string;
}

/** Tout ce qu'il faut pour afficher l'aperçu et générer le PDF (identité + contenu éditable). */
export interface DonneesCv {
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  /** Afficher le téléphone du compte sur le CV (aperçu et PDF) ; vrai par défaut (ALUM-271). */
  afficherTelephone: boolean;
  /** Informations personnelles facultatives, CV français seulement (ALUM-272) : date ISO, l'âge est affiché. */
  dateNaissance: string;
  nationalite: string;
  permis: string;
  specialite: string;
  titre: string;
  langue: string;
  modele: string;
  resume: string;
  competences: string[];
  experiences: ExperienceCv[];
  formations: FormationCv[];
  langues: LangueCv[];
  /** Centres d'intérêt : repris du profil, non enregistrés avec le CV. */
  interets: string[];
  /**
   * Photo du CV (ALUM-256) déjà recadrée en carré, en data URL JPEG, ou `null` : les initiales s'affichent alors.
   * Enregistrée à part (PUT /students/{id}/cv/photo), jamais envoyée avec le CV.
   */
  photo: string | null;
}

export interface TitresSections {
  resume: string;
  experiences: string;
  formations: string;
  competences: string;
  langues: string;
  interets: string;
  contact: string;
  present: string;
}

const TITRES_SECTIONS: Record<string, TitresSections> = {
  Français: {
    resume: 'Profil',
    experiences: 'Expériences professionnelles',
    formations: 'Formation',
    competences: 'Compétences',
    langues: 'Langues',
    interets: 'Centres d’intérêt',
    contact: 'Contact',
    present: 'Aujourd’hui',
  },
  Anglais: {
    resume: 'Professional Summary',
    experiences: 'Experience',
    formations: 'Education',
    competences: 'Skills',
    langues: 'Languages',
    interets: 'Interests',
    contact: 'Contact',
    present: 'Present',
  },
};

/** Mise en page unique du CV (PDF et aperçu) : feuille A4 en mm, colonne gauche (contact, compétences, langues) et colonne principale. */
export const MISE_EN_PAGE_CV = { largeur: 210, hauteur: 297, colonneGauche: 64, marge: 8 } as const;

/** Initiales affichées en tête de la colonne gauche. */
export function initialesCv(d: Pick<DonneesCv, 'prenom' | 'nom'>): string {
  // lettres seulement : un prénom saisi « (Awa) » ou « 1Awa » ne donne pas « ( » ni « 1 » (ALUM-271)
  return [d.prenom, d.nom].map((v) => (v.match(/\p{L}/u)?.[0] ?? '').toLocaleUpperCase('fr')).join('') || 'CV';
}

export function titresSections(langue: string): TitresSections {
  return TITRES_SECTIONS[langue] ?? TITRES_SECTIONS['Français'];
}

/** Accord selon le genre du compte ; forme inclusive s'il n'est pas renseigné (ALUM-271). */
export function titreEtudiant(utilisateur: User | null): string {
  if (utilisateur?.gender === 'FEMALE') return 'Étudiante';
  if (utilisateur?.gender === 'MALE') return 'Étudiant';
  return 'Étudiant(e)';
}

/** CV vide pré-rempli avec ce que l'on sait déjà de l'étudiant (profil et compte). */
export function cvInitial(utilisateur: User | null, profil: StudentProfile | null): DonneesCv {
  return {
    prenom: profil?.firstName ?? utilisateur?.firstName ?? '',
    nom: profil?.lastName ?? utilisateur?.lastName ?? '',
    email: profil?.email ?? utilisateur?.email ?? '',
    telephone: utilisateur?.phone ?? '',
    afficherTelephone: true,
    dateNaissance: '',
    nationalite: '',
    permis: '',
    specialite: profil?.specialty ?? '',
    titre: profil?.specialty ? `${titreEtudiant(utilisateur)} en ${profil.specialty}` : '',
    langue: 'Français',
    modele: MODELE_PAR_DEFAUT,
    resume: profil?.bio ?? '',
    competences: [...(profil?.skills ?? [])],
    experiences: [],
    formations: [],
    langues: [{ language: 'Français', proficiency: 'Langue maternelle' }],
    interets: [...(profil?.interests ?? [])],
    photo: null,
  };
}

/** Reconstitue les données d'édition à partir du CV enregistré. */
export function depuisCvEnregistre(cv: CvResponse, base: DonneesCv): DonneesCv {
  return {
    ...base,
    titre: cv.title ?? base.titre,
    afficherTelephone: cv.showPhone ?? true,
    dateNaissance: cv.birthDate ?? '',
    nationalite: cv.nationality ?? '',
    permis: cv.drivingLicence ?? '',
    langue: langueCv(cv.language ?? base.langue),
    modele: modeleCv(cv.template ?? base.modele, cv.language ?? base.langue).code,
    resume: cv.summary ?? '',
    competences: [...(cv.skills ?? [])],
    experiences: (cv.experiences ?? []).map((e) => ({
      companyName: e.companyName ?? '',
      position: e.position ?? '',
      startDate: e.startDate ?? '',
      endDate: e.endDate ?? '',
      description: e.description ?? '',
    })),
    formations: (cv.educations ?? []).map((e) => ({
      institution: e.institution ?? '',
      degree: e.degree ?? '',
      fieldOfStudy: e.fieldOfStudy ?? '',
      startDate: e.startDate ?? '',
      endDate: e.endDate ?? '',
    })),
    langues: (cv.languages ?? []).map((l) => ({ language: l.language ?? '', proficiency: l.proficiency ?? '' })),
  };
}

const lignePleine = (...valeurs: string[]) => valeurs.some((v) => v.trim() !== '');

/** Retire les expériences, formations et langues entièrement vides (lignes ajoutées mais jamais remplies). */
export function ignorerLignesVides(d: DonneesCv): DonneesCv {
  return {
    ...d,
    experiences: d.experiences.filter((e) => lignePleine(e.companyName, e.position, e.description)),
    formations: d.formations.filter((f) => lignePleine(f.institution, f.degree, f.fieldOfStudy)),
    langues: d.langues.filter((l) => lignePleine(l.language)),
  };
}

const vide = (v: string) => (v.trim() === '' ? undefined : v.trim());

/** Corps de la requête PUT /students/{id}/cv (les lignes entièrement vides sont ignorées). */
export function versRequeteCv(brut: DonneesCv) {
  const d = ignorerLignesVides(brut);
  const francais = !estAnglais(d);
  return {
    title: d.titre.trim(),
    template: d.modele,
    language: d.langue,
    showPhone: d.afficherTelephone,
    // informations personnelles : jamais dans un CV anglais (ALUM-272)
    birthDate: francais ? vide(d.dateNaissance) : undefined,
    nationality: francais ? vide(d.nationalite) : undefined,
    drivingLicence: francais ? vide(d.permis) : undefined,
    summary: vide(d.resume),
    skills: d.competences,
    experiences: d.experiences
      .map((e) => ({
        companyName: vide(e.companyName),
        position: vide(e.position),
        startDate: vide(e.startDate),
        endDate: vide(e.endDate),
        description: vide(e.description),
      })),
    educations: d.formations
      .map((f) => ({
        institution: vide(f.institution),
        degree: vide(f.degree),
        fieldOfStudy: vide(f.fieldOfStudy),
        startDate: vide(f.startDate),
        endDate: vide(f.endDate),
      })),
    languages: d.langues
      .map((l) => ({ language: l.language.trim(), proficiency: vide(l.proficiency) })),
  };
}

/** « sept. 2025 » à partir de « 2025-09-01 » (sans passer par un fuseau horaire). */
export function formaterMois(iso: string, langue: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const date = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  // « Sep 2024 » en anglais (comme le PDF), « sept. 2024 » en français
  return new Intl.DateTimeFormat(langue === 'Anglais' ? 'en-US' : 'fr-FR', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** « 1 septembre 2026 » à partir de « 2026-09-01 ». */
export function formaterDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])),
  );
}

export function periode(debut: string, fin: string, langue: string): string {
  const d = formaterMois(debut, langue);
  const f = formaterMois(fin, langue);
  if (!d && !f) return '';
  return `${d || '…'} – ${f || titresSections(langue).present}`;
}

export function nomFichierPdf(d: Pick<DonneesCv, 'prenom' | 'nom' | 'langue'>): string {
  const base = `${estAnglais(d) ? 'Resume' : 'CV'} ${d.prenom} ${d.nom}`
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_');
  return `${base || 'CV'}.pdf`;
}

/** Moyens de contact affichés sur le CV : le téléphone seulement si l'étudiant le montre (ALUM-271). */
export function contactsCv(d: Pick<DonneesCv, 'email' | 'telephone' | 'afficherTelephone'>): string[] {
  return [d.email, d.afficherTelephone ? d.telephone : ''].filter(Boolean);
}

/** Âge à partir d'une date ISO (« 2001-03-15 »), ou `null` si la date est absente ou à venir. */
export function ageCv(dateNaissance: string, aujourdhui = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateNaissance);
  if (!m) return null;
  const [annee, mois, jour] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = aujourdhui.getFullYear() - annee;
  if (aujourdhui.getMonth() + 1 < mois || (aujourdhui.getMonth() + 1 === mois && aujourdhui.getDate() < jour)) age--;
  return age >= 0 ? age : null;
}

/** Âge, nationalité et permis affichés sur le CV français ; rien sur le CV anglais. */
export function informationsPersonnelles(d: Pick<DonneesCv, 'langue' | 'dateNaissance' | 'nationalite' | 'permis'>): string[] {
  if (estAnglais(d)) return [];
  const age = ageCv(d.dateNaissance);
  return [age === null ? '' : `${age} ans`, d.nationalite.trim() ? `Nationalité : ${d.nationalite.trim()}` : '', d.permis.trim()]
    .filter(Boolean);
}

/** Une réalisation par ligne (puces du CV anglais) ; les puces saisies à la main sont retirées. */
export function realisations(description: string): string[] {
  return description
    .split('\n')
    .map((l) => l.trim().replace(/^[-*•]\s*/, ''))
    .filter(Boolean);
}

/** Traductions proposées pour la création assistée (ALUM-272) : l'étudiant relit et corrige avant d'enregistrer. */
const TRADUCTIONS: [string, string][] = [
  ['Langue maternelle', 'Native'],
  ['Courant', 'Fluent'],
  ['Avancé', 'Advanced'],
  ['Intermédiaire', 'Intermediate'],
  ['Débutant', 'Beginner'],
  ['Français', 'French'],
  ['Anglais', 'English'],
  ['Arabe', 'Arabic'],
  ['Espagnol', 'Spanish'],
  ['Allemand', 'German'],
  ['Portugais', 'Portuguese'],
  ['Chinois', 'Chinese'],
  ['Wolof', 'Wolof'],
  ['Licence', "Bachelor's degree"],
  ['Master', "Master's degree"],
  ['Doctorat', 'PhD'],
  ['Baccalauréat', 'High school diploma'],
  ['Génie logiciel', 'Software engineering'],
  ['Informatique', 'Computer science'],
  ['Stagiaire', 'Intern'],
  ['Stage', 'Internship'],
  ['Développeur', 'Developer'],
  ['Développeuse', 'Developer'],
  ['Ingénieur', 'Engineer'],
  ['Ingénieure', 'Engineer'],
  ['Chef de projet', 'Project manager'],
  ['Université Assane Seck de Ziguinchor', 'Assane Seck University of Ziguinchor'],
];

/** Traduit un libellé connu (insensible à la casse), sinon le garde tel quel. */
export function traduire(texte: string, vers: VersionCv): string {
  const t = texte.trim();
  if (!t) return texte;
  const paire = TRADUCTIONS.find(([fr, en]) => (vers === 'Anglais' ? fr : en).toLocaleLowerCase('fr') === t.toLocaleLowerCase('fr'));
  return paire ? (vers === 'Anglais' ? paire[1] : paire[0]) : texte;
}

/**
 * Création assistée de l'autre version (ALUM-272) : reprend le contact, les formations, les expériences, les
 * compétences et les langues, traduit les libellés connus. Le résumé est laissé à écrire ; photo et informations
 * personnelles ne passent jamais dans le CV anglais.
 */
export function autreVersion(d: DonneesCv, vers: VersionCv): DonneesCv {
  const anglais = vers === 'Anglais';
  const tr = (v: string) => traduire(v, vers);
  return {
    ...d,
    langue: vers,
    modele: modeleCv(null, vers).code,
    titre: anglais ? tr(d.titre).replace(/^Étudiant(?:e|\(e\))? en (.+)$/u, '$1 student') : tr(d.titre),
    resume: '',
    dateNaissance: anglais ? '' : d.dateNaissance,
    nationalite: anglais ? '' : d.nationalite,
    permis: anglais ? '' : d.permis,
    photo: anglais ? null : d.photo,
    experiences: d.experiences.map((e) => ({ ...e, position: tr(e.position) })),
    formations: d.formations.map((f) => ({ ...f, degree: tr(f.degree), fieldOfStudy: tr(f.fieldOfStudy), institution: tr(f.institution) })),
    langues: d.langues.map((l) => ({ language: tr(l.language), proficiency: tr(l.proficiency) })),
  };
}
