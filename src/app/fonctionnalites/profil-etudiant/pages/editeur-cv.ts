import { CaseACocher } from '../../../commun/components/case-a-cocher/case-a-cocher';
import { Component, computed, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, firstValueFrom, forkJoin, map, of, startWith } from 'rxjs';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { EntetePage } from '../../../commun/components/entete-page/entete-page';
import { Carte } from '../../../commun/components/carte/carte';
import { Champ } from '../../../commun/components/champ/champ';
import { ChampFichier } from '../../../commun/components/champ-fichier/champ-fichier';
import { Onglets } from '../../../commun/components/onglets/onglets';
import { PucesCompetences } from '../../../commun/components/puces-competences/puces-competences';
import { Spinner } from '../../../commun/components/spinner/spinner';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { ApercuCv } from '../composants/apercu-cv';
import { SelecteurModeleCv } from '../composants/selecteur-modele-cv';
import {
  autreVersion,
  cvInitial,
  depuisCvEnregistre,
  DonneesCv,
  ignorerLignesVides,
  langueCv,
  modeleCv,
  NIVEAUX_LANGUE,
  nomFichierPdf,
  versRequeteCv,
  VersionCv,
} from '../modeles/cv.modele';
import { CvPdfService } from '../services/cv-pdf.service';
import { PhotoCvService, TAILLE_MAX_PHOTO_MO, verifierPhoto } from '../services/photo-cv.service';

/** « la version française », « le CV français » : accords de chaque langue dans les textes. */
const NOM_VERSION: Record<VersionCv, string> = { Français: 'française', Anglais: 'anglaise' };
const NOM_CV: Record<VersionCv, string> = { Français: 'français', Anglais: 'anglais' };

/** Une étape du formulaire, telle que la montre la barre de progression. */
interface EtapeCv {
  id: string;
  libelle: string;
  faite: boolean;
  facultative?: boolean;
}

/**
 * Éditeur du CV (ALUM-109), en deux versions distinctes (ALUM-272) : un CV français et un CV anglais, enregistrés
 * séparément, chacun avec ses modèles. La version manquante peut être pré-remplie à partir de l'autre ; rien n'est
 * enregistré avant que l'auteur ne relise et n'enregistre. Le PDF vient du serveur (une page A4).
 * Ouvert aux étudiants et aux Alumni (ALUM-273).
 */
@Component({
  selector: 'app-editeur-cv',
  imports: [ReactiveFormsModule, Alerte, ApercuCv, Bouton, CaseACocher, EntetePage, Carte, Champ, ChampFichier, Onglets, PucesCompetences, SelecteurModeleCv, Spinner],
  templateUrl: './editeur-cv.html',
  styleUrls: ['./profil-etudiant.scss', './editeur-cv.scss'],
})
export class EditeurCv implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(StudentsService);
  private readonly auth = inject(AuthentificationService);
  private readonly pdf = inject(CvPdfService);
  private readonly photos = inject(PhotoCvService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly niveaux = NIVEAUX_LANGUE.map((n) => ({ valeur: n, libelle: n }));
  protected readonly onglets = [
    { cle: 'Français', libelle: 'CV français' },
    { cle: 'Anglais', libelle: 'CV anglais' },
  ];
  protected readonly nomVersion = NOM_VERSION;
  protected readonly nomCv = NOM_CV;
  protected readonly lienProfil = this.auth.role() === 'ALUMNI' ? '/espace-alumni/profil' : '/mon-espace/profil';

  protected readonly formulaire = this.fb.group({
    titre: ['', [Validators.required, Validators.maxLength(150)]],
    modele: [modeleCv(null).code as string, Validators.required],
    afficherTelephone: [true],
    dateNaissance: [''],
    nationalite: ['', Validators.maxLength(80)],
    permis: ['', Validators.maxLength(50)],
    resume: ['', Validators.maxLength(2000)],
    competences: [[] as string[]],
    experiences: this.fb.array<FormGroup>([]),
    formations: this.fb.array<FormGroup>([]),
    langues: this.fb.array<FormGroup>([]),
  });
  private readonly identite = signal<DonneesCv>(cvInitial(null, null));

  /** Langue de la version affichée ; les deux versions sont indépendantes. */
  protected readonly langue = signal<VersionCv>('Français');
  /** Versions enregistrées, par langue. */
  private readonly versions = signal<Partial<Record<VersionCv, CvResponse>>>({});
  /** Saisie non enregistrée de l'autre onglet, gardée le temps de la visite. */
  private readonly brouillons: Partial<Record<VersionCv, DonneesCv>> = {};

  // ----- Photo du CV (ALUM-256) : enregistrée dès qu'elle est choisie, à part du reste du CV ; CV français seulement -----
  protected readonly taillePhotoMo = TAILLE_MAX_PHOTO_MO;
  protected readonly champPhoto = new FormControl<File | null>(null);
  protected readonly photo = signal<string | null>(null);
  protected readonly photoEnCours = signal(false);
  protected readonly erreurPhoto = signal<string | null>(null);
  protected readonly succesPhoto = signal<string | null>(null);

  private readonly valeurs = toSignal(
    this.formulaire.valueChanges.pipe(
      startWith(null),
      map(() => this.formulaire.getRawValue()),
    ),
    { initialValue: this.formulaire.getRawValue() },
  );

  /** Données pour l'aperçu : identité du compte + contenu du formulaire. */
  protected readonly donnees = computed<DonneesCv>(() => {
    const v = this.valeurs();
    const francais = this.langue() === 'Français';
    return ignorerLignesVides({
      ...this.identite(),
      titre: v.titre,
      modele: v.modele,
      langue: this.langue(),
      afficherTelephone: v.afficherTelephone,
      dateNaissance: francais ? v.dateNaissance : '',
      nationalite: francais ? v.nationalite : '',
      permis: francais ? v.permis : '',
      resume: v.resume,
      competences: v.competences,
      experiences: v.experiences as DonneesCv['experiences'],
      formations: v.formations as DonneesCv['formations'],
      langues: v.langues as DonneesCv['langues'],
      // ni photo ni centres d'intérêt dans un CV anglais
      interets: francais ? this.identite().interets : [],
      photo: francais ? this.photo() : null,
    });
  });

  protected readonly anglais = computed(() => this.langue() === 'Anglais');

  /** Étapes du CV, dans l'ordre du formulaire ; une étape facultative ne compte pas dans la progression. */
  protected readonly etapes = computed<EtapeCv[]>(() => {
    const d = this.donnees();
    const etapes: EtapeCv[] = [
      { id: 'cv-essentiel', libelle: "L'essentiel", faite: !!d.titre.trim() && !!d.resume.trim() },
      { id: 'cv-experiences', libelle: 'Expériences', faite: d.experiences.length > 0 },
      { id: 'cv-formation', libelle: 'Formation', faite: d.formations.length > 0 },
      { id: 'cv-competences', libelle: 'Compétences', faite: d.competences.length > 0 },
      { id: 'cv-langues', libelle: 'Langues', faite: d.langues.length > 0 },
    ];
    if (!this.anglais()) {
      const infos = !!(d.photo || d.dateNaissance || d.nationalite || d.permis);
      etapes.push({ id: 'cv-infos', libelle: 'Informations personnelles', faite: infos, facultative: true });
    }
    etapes.push({ id: 'cv-apparence', libelle: 'Apparence', faite: false, facultative: true });
    return etapes;
  });
  protected readonly progression = computed(() => {
    const comptees = this.etapes().filter((e) => !e.facultative);
    return Math.round((comptees.filter((e) => e.faite).length / comptees.length) * 100);
  });
  protected readonly autreLangue = computed<VersionCv>(() => (this.anglais() ? 'Français' : 'Anglais'));
  /** La version affichée n'est pas encore enregistrée. */
  protected readonly nouveau = computed(() => !this.versions()[this.langue()]);
  /** L'autre version existe (enregistrée ou en cours de saisie) : elle peut servir de point de départ. */
  protected readonly autreDisponible = computed(() => {
    this.versions();
    return !!this.versions()[this.autreLangue()] || !!this.brouillons[this.autreLangue()];
  });
  /** Le CV enregistré dépasse une page : le PDF sera réduit puis coupé (ALUM-272). */
  protected readonly tropLong = computed(() => this.versions()[this.langue()]?.onePage === false);

  protected readonly chargement = signal(true);
  protected readonly enregistrement = signal(false);
  protected readonly telechargement = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly succes = signal<string | null>(null);
  protected readonly preRempli = signal(false);

  // ----- Enregistrement automatique : chaque saisie part au serveur peu après, sans bouton à presser -----
  /** Délai après la dernière frappe (modifiable par les tests). */
  protected delaiAuto = 1500;
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** Vrai pendant qu'on remplit le formulaire par programme (chargement, changement de langue) : rien à enregistrer. */
  private applicationEnCours = false;
  /** Compte les saisies : une saisie faite pendant l'envoi relance un enregistrement. */
  private modifications = 0;
  private relancer = false;
  /** Raison pour laquelle la saisie ne peut pas encore partir (titre manquant, dates incohérentes). */
  protected readonly attente = signal<string | null>(null);

  /** Où en est la version affichée. Lu à chaque rendu (formulaire.dirty). */
  protected etat(): string {
    if (this.enregistrement()) return 'Enregistrement…';
    if (this.attente()) return this.attente()!;
    if (this.erreur() && this.formulaire.dirty) return 'Non enregistré';
    if (this.formulaire.dirty) return 'Modifications en cours…';
    return this.nouveau() ? 'Pas encore enregistré' : 'Toutes les modifications sont enregistrées';
  }

  /** Ton de la pastille d'état : à jour, en cours, ou à corriger. */
  protected tonEtat(): 'ok' | 'en-cours' | 'attention' {
    if (this.attente() || (this.erreur() && this.formulaire.dirty)) return 'attention';
    if (this.enregistrement() || this.formulaire.dirty || this.nouveau()) return 'en-cours';
    return 'ok';
  }

  get experiences(): FormArray<FormGroup> { return this.formulaire.controls.experiences; }
  get formations(): FormArray<FormGroup> { return this.formulaire.controls.formations; }
  get langues(): FormArray<FormGroup> { return this.formulaire.controls.langues; }

  private get id(): string | undefined {
    return this.auth.utilisateur()?.id;
  }

  ngOnInit(): void {
    const utilisateur = this.auth.utilisateur();
    const id = utilisateur?.id;
    if (!id) {
      this.erreur.set('Session invalide : reconnectez-vous.');
      this.chargement.set(false);
      return;
    }

    forkJoin({
      profil: this.api.getStudentById(id),
      cvs: this.api.listStudentCvs(id).pipe(catchError((e) => (e instanceof ErreurApi && e.statut === 404 ? of([]) : Promise.reject(e)))),
    }).subscribe({
      next: ({ profil, cvs }) => {
        this.identite.set(cvInitial(utilisateur, profil));
        const versions: Partial<Record<VersionCv, CvResponse>> = {};
        for (const cv of cvs) versions[langueCv(cv.language)] = cv;
        this.versions.set(versions);
        // on ouvre la version française, sinon l'anglaise si c'est la seule
        this.langue.set(!versions['Français'] && versions['Anglais'] ? 'Anglais' : 'Français');
        this.afficherVersion();
        this.chargement.set(false);
        // Sans CV enregistré, une photo peut déjà exister : on la demande quand même.
        if (!versions['Français'] || versions['Français'].hasPhoto) this.chargerPhoto(id);
      },
      error: (e) => {
        this.erreur.set(messageErreur(e, { 404: 'Profil introuvable.', 403: 'Accès refusé.' }));
        this.chargement.set(false);
      },
    });
  }

  constructor() {
    this.formulaire.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.applicationEnCours) return;
      this.modifications++;
      this.planifier();
    });
    // En quittant la page, la dernière saisie part quand même.
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.minuterie);
      if (this.formulaire.dirty) void this.sauvegarder(true);
    });
    // Pas de second choix tant que le premier n'est pas enregistré, sinon le retour arrière se trompe de photo.
    effect(() => {
      if (this.photoEnCours()) this.champPhoto.disable({ emitEvent: false });
      else this.champPhoto.enable({ emitEvent: false });
    });
    this.champPhoto.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((fichier) => {
        if (fichier) void this.envoyerPhoto(fichier);
      });
  }

  /** Passe à l'autre version ; la saisie en cours est gardée pour le retour. */
  protected changerLangue(cle: string): void {
    const vers = langueCv(cle);
    if (vers === this.langue()) return;
    if (this.formulaire.dirty) {
      this.brouillons[this.langue()] = this.donnees();
      // la saisie de la langue quittée part tout de suite, avec ses propres données
      clearTimeout(this.minuterie);
      void this.sauvegarder(true);
    }
    this.langue.set(vers);
    this.attente.set(null);
    this.erreur.set(null);
    this.succes.set(null);
    this.afficherVersion();
  }

  /** Affiche le brouillon de la langue, sinon la version enregistrée, sinon un CV pré-rempli avec le profil. */
  private afficherVersion(): void {
    const langue = this.langue();
    const enregistre = this.versions()[langue];
    const base = { ...this.identite(), langue, modele: modeleCv(null, langue).code };
    const brouillon = this.brouillons[langue];
    this.preRempli.set(false);
    this.appliquer(brouillon ?? (enregistre ? depuisCvEnregistre(enregistre, base) : base));
    if (brouillon) this.formulaire.markAsDirty();
    else this.formulaire.markAsPristine();
  }

  /** Création assistée (ALUM-272) : pré-remplit cette version à partir de l'autre, sans rien enregistrer. */
  protected creerDepuisAutre(): void {
    const autre = this.autreLangue();
    const source = this.brouillons[autre] ?? depuisCvEnregistre(this.versions()[autre]!, { ...this.identite(), langue: autre });
    this.appliquer(autreVersion({ ...source, photo: this.photo() }, this.langue()));
    this.formulaire.markAsDirty();
    this.preRempli.set(true);
    this.planifier();
  }

  /** Photo déjà enregistrée : en cas d'échec, le CV garde simplement les initiales. */
  private chargerPhoto(id: string): void {
    this.api.getStudentCvPhoto(id).subscribe({
      next: async (image) => {
        try {
          this.photo.set(await this.photos.carree(image));
        } catch {
          this.erreurPhoto.set("Votre photo n'a pas pu être affichée.");
        }
      },
      error: (e: ErreurApi) => {
        if (e.statut !== 404) this.erreurPhoto.set("Votre photo n'a pas pu être chargée.");
      },
    });
  }

  /** Aperçu immédiat, puis enregistrement ; en cas de refus, l'ancienne photo revient. */
  private async envoyerPhoto(fichier: File): Promise<void> {
    const id = this.id;
    this.erreurPhoto.set(null);
    this.succesPhoto.set(null);
    const refus = verifierPhoto(fichier);
    if (refus) {
      this.erreurPhoto.set(refus);
      this.champPhoto.reset(null, { emitEvent: false });
      return;
    }
    if (!id) return;

    let apercu: string;
    try {
      apercu = await this.photos.carree(fichier);
    } catch {
      this.erreurPhoto.set("Cette image n'a pas pu être lue. Essayez avec une autre photo.");
      this.champPhoto.reset(null, { emitEvent: false });
      return;
    }
    const precedente = this.photo();
    this.photo.set(apercu);
    this.photoEnCours.set(true);
    this.api.updateStudentCvPhoto(id, fichier).subscribe({
      next: () => {
        this.photoEnCours.set(false);
        this.succesPhoto.set(precedente ? 'Photo remplacée.' : 'Photo ajoutée.');
        this.champPhoto.reset(null, { emitEvent: false });
      },
      error: (e) => {
        this.photoEnCours.set(false);
        this.photo.set(precedente);
        this.champPhoto.reset(null, { emitEvent: false });
        this.erreurPhoto.set(
          messageErreur(e, {
            400: `Photo refusée : choisissez une image JPEG ou PNG de ${TAILLE_MAX_PHOTO_MO} Mo maximum.`,
            403: 'Vous ne pouvez modifier que votre propre photo.',
          }),
        );
      },
    });
  }

  protected supprimerPhoto(): void {
    const id = this.id;
    if (!id) return;
    this.erreurPhoto.set(null);
    this.succesPhoto.set(null);
    this.photoEnCours.set(true);
    this.api.deleteStudentCvPhoto(id).subscribe({
      next: () => {
        this.photoEnCours.set(false);
        this.photo.set(null);
        this.succesPhoto.set('Photo supprimée.');
      },
      error: (e) => {
        this.photoEnCours.set(false);
        this.erreurPhoto.set(messageErreur(e, { 403: 'Vous ne pouvez supprimer que votre propre photo.' }));
      },
    });
  }

  private appliquer(d: DonneesCv): void {
    this.applicationEnCours = true;
    try {
      this.remplir(d);
    } finally {
      this.applicationEnCours = false;
    }
  }

  private remplir(d: DonneesCv): void {
    this.formulaire.patchValue({
      titre: d.titre,
      modele: modeleCv(d.modele, this.langue()).code,
      afficherTelephone: d.afficherTelephone,
      dateNaissance: d.dateNaissance,
      nationalite: d.nationalite,
      permis: d.permis,
      resume: d.resume,
      competences: d.competences,
    });
    this.experiences.clear();
    d.experiences.forEach((e) => this.experiences.push(this.groupeExperience(e)));
    this.formations.clear();
    d.formations.forEach((f) => this.formations.push(this.groupeFormation(f)));
    this.langues.clear();
    d.langues.forEach((l) => this.langues.push(this.groupeLangue(l)));
  }

  private groupeExperience(e?: Partial<DonneesCv['experiences'][number]>): FormGroup {
    return this.fb.group({
      companyName: [e?.companyName ?? ''],
      position: [e?.position ?? ''],
      startDate: [e?.startDate ?? ''],
      endDate: [e?.endDate ?? ''],
      description: [e?.description ?? '', Validators.maxLength(2000)],
    });
  }

  private groupeFormation(f?: Partial<DonneesCv['formations'][number]>): FormGroup {
    return this.fb.group({
      institution: [f?.institution ?? ''],
      degree: [f?.degree ?? ''],
      fieldOfStudy: [f?.fieldOfStudy ?? ''],
      startDate: [f?.startDate ?? ''],
      endDate: [f?.endDate ?? ''],
    });
  }

  private groupeLangue(l?: Partial<DonneesCv['langues'][number]>): FormGroup {
    return this.fb.group({ language: [l?.language ?? ''], proficiency: [l?.proficiency ?? 'Intermédiaire'] });
  }

  protected ajouterExperience(): void { this.experiences.push(this.groupeExperience()); }
  protected ajouterFormation(): void { this.formations.push(this.groupeFormation()); }
  protected ajouterLangue(): void { this.langues.push(this.groupeLangue()); }
  protected retirer(tableau: FormArray<FormGroup>, index: number): void {
    tableau.removeAt(index);
    this.formulaire.markAsDirty();
  }

  /** Amène une section à l'écran (barre des étapes, lien « Aperçu »). */
  protected aller(id: string): void {
    document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  /** Dates incohérentes : la fin précède le début. */
  protected datesInvalides(g: FormGroup): boolean {
    const { startDate, endDate } = g.getRawValue() as { startDate: string; endDate: string };
    return !!startDate && !!endDate && endDate < startDate;
  }

  /**
   * La saisie peut-elle partir ? En automatique, un titre manquant ou des dates incohérentes mettent l'enregistrement
   * en attente avec une indication discrète ; à la demande (téléchargement, nouvel essai), c'est une erreur.
   */
  private versionValide(auto: boolean): boolean {
    let raison: string | null = null;
    if (this.formulaire.invalid) {
      this.formulaire.controls.titre.markAsTouched();
      raison = auto ? 'Ajoutez un titre pour enregistrer' : 'Renseignez au minimum le titre du CV.';
    } else if ([...this.experiences.controls, ...this.formations.controls].some((g) => this.datesInvalides(g))) {
      raison = auto ? 'Corrigez les dates pour enregistrer' : 'Dans une expérience ou une formation, la date de fin précède la date de début.';
    }
    if (raison && auto) this.attente.set(raison);
    else if (raison) this.erreur.set(raison);
    return !raison;
  }

  /** Programme l'enregistrement automatique après la dernière saisie. */
  private planifier(): void {
    clearTimeout(this.minuterie);
    this.attente.set(null);
    this.minuterie = setTimeout(() => {
      if (!this.formulaire.dirty) return;
      if (this.enregistrement()) this.relancer = true;
      else void this.sauvegarder(true);
    }, this.delaiAuto);
  }

  /** Nouvel essai après un échec d'enregistrement. */
  protected enregistrer(): void {
    clearTimeout(this.minuterie);
    void this.sauvegarder(false);
  }

  /** Enregistre la version affichée ; vrai si elle l'est. Les données sont lues avant l'envoi. */
  private async sauvegarder(auto: boolean): Promise<boolean> {
    const id = this.id;
    this.erreur.set(null);
    this.succes.set(null);
    this.attente.set(null);
    if (!id || !this.versionValide(auto)) return false;

    const langue = this.langue();
    const requete = versRequeteCv(this.donnees());
    const saisies = this.modifications;
    this.enregistrement.set(true);
    try {
      const cv = await firstValueFrom(this.api.updateStudentCv(id, requete));
      this.versions.update((v) => ({ ...v, [langue]: cv }));
      if (this.langue() !== langue) {
        // on a changé de langue pendant l'envoi : le brouillon gardé est celui qui vient de partir
        delete this.brouillons[langue];
      } else if (saisies === this.modifications) {
        delete this.brouillons[langue];
        this.formulaire.markAsPristine();
        this.preRempli.set(false);
      }
      return true;
    } catch (e) {
      this.erreur.set(messageErreur(e, { 400: 'Certaines informations du CV sont invalides.', 403: 'Vous ne pouvez modifier que votre propre CV.' }));
      return false;
    } finally {
      this.enregistrement.set(false);
      if (this.relancer || (this.formulaire.dirty && saisies !== this.modifications && this.langue() === langue)) {
        this.relancer = false;
        this.planifier();
      }
    }
  }

  /** Le PDF est produit par le serveur à partir de la version enregistrée : on enregistre d'abord si besoin. */
  protected async telecharger(): Promise<void> {
    const id = this.id;
    if (!id) return;
    clearTimeout(this.minuterie);
    if ((this.formulaire.dirty || this.nouveau()) && !(await this.sauvegarder(false))) return;
    this.telechargement.set(true);
    try {
      await this.pdf.telecharger(id, this.langue(), nomFichierPdf(this.donnees()));
    } catch {
      this.erreur.set('Impossible de télécharger le PDF. Réessayez.');
    } finally {
      this.telechargement.set(false);
    }
  }
}
