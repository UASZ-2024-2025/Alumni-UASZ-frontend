import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, Observable, of, throwError } from 'rxjs';
import { CvFile } from '../../../api/generes/alumni/model/cvFile';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { ApplicationsService } from '../../../api/generes/offres-emploi/api/applications.service';
import { Application } from '../../../api/generes/offres-emploi/model/application';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { Champ } from '../../../commun/components/champ/champ';
import { ChampFichier } from '../../../commun/components/champ-fichier/champ-fichier';
import { Spinner } from '../../../commun/components/spinner/spinner';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { ApercuCv } from '../../profil-etudiant/composants/apercu-cv';
import { CvCandidat, chargerCvsCandidat } from '../services/cv-candidat';

export const LETTRE_MAX = 3000;
export const MESSAGE_DEJA_POSTULE = 'Vous avez déjà postulé à cette offre.';
export const LIEN_EDITEUR_CV = '/mon-espace/cv';
/** Taille maximale d'un CV importé en PDF (ALUM-273), comme côté serveur. */
export const TAILLE_MAX_CV_MO = 5;

/** Vide si le fichier est un PDF acceptable, sinon le message à afficher. */
export function verifierCvPdf(fichier: File): string | null {
  const pdf = fichier.type === 'application/pdf' || fichier.name.toLowerCase().endsWith('.pdf');
  if (!pdf) return 'Choisissez un fichier PDF.';
  if (fichier.size > TAILLE_MAX_CV_MO * 1024 * 1024) return `Le fichier dépasse ${TAILLE_MAX_CV_MO} Mo.`;
  return null;
}

/**
 * ALUM-204, ALUM-259, ALUM-273 : formulaire de candidature affiché dans la modale du détail d'une offre.
 * Le candidat (étudiant ou Alumni) choisit le CV joint : une version de son CV de la plateforme (français ou anglais)
 * ou un PDF importé (5 Mo au plus). Émet `envoyee` avec la candidature créée (201) et `dejaPostule` sur un 409.
 */
@Component({
  selector: 'app-formulaire-candidature',
  imports: [ReactiveFormsModule, Alerte, ApercuCv, Bouton, Champ, ChampFichier, Spinner],
  template: `
    @if (chargementCv()) {
      <app-spinner libelle="Chargement de votre CV…" />
    } @else if (erreurCv(); as message) {
      <app-alerte>{{ message }}</app-alerte>
      <div class="pied">
        <app-bouton variante="secondaire" (clic)="chargerCv()">Réessayer</app-bouton>
      </div>
    } @else if (!versions().length && !fichier()) {
      <div class="sans-cv">
        <p><strong>Vous n'avez pas encore de CV.</strong></p>
        <p>{{ lienEditeurCv ? 'Créez-le sur la plateforme en quelques minutes, ou importez' : 'Importez' }} votre CV en PDF ({{ tailleMaxCv }} Mo maximum).</p>
        <app-champ-fichier libelle="Importer mon CV (PDF)" accept="application/pdf" [tailleMaxMo]="tailleMaxCv" [formControl]="champImport" />
        @if (importEnCours()) { <app-spinner libelle="Import du CV…" /> }
        @if (erreurImport(); as message) { <app-alerte>{{ message }}</app-alerte> }
      </div>
      <div class="pied">
        <app-bouton variante="secondaire" (clic)="annuler.emit()">Fermer</app-bouton>
        @if (lienEditeurCv) { <app-bouton [lien]="lienEditeurCv">Créer mon CV</app-bouton> }
      </div>
    } @else {
      <form class="formulaire" [formGroup]="formulaire" (ngSubmit)="soumettre()" novalidate>
        @if (erreur(); as message) { <app-alerte>{{ message }}</app-alerte> }

        <section class="etape" aria-labelledby="etape-cv">
          <h3 id="etape-cv"><span class="numero" aria-hidden="true">1</span> Votre CV</h3>
          <fieldset class="choix-cv">
            <legend class="visuellement-cache">CV joint à la candidature</legend>
            @for (v of versions(); track v.cv.id) {
              <label class="cv-joint" [class.choisi]="choix.value === 'cv:' + v.cv.id">
                <input type="radio" name="choix-cv" [value]="'cv:' + v.cv.id" [attr.value]="'cv:' + v.cv.id" [formControl]="choix" />
                <div class="cv-texte">
                  <p class="cv-titre">{{ v.cv.title || 'Mon CV' }}</p>
                  <p class="cv-etat">CV {{ v.cv.language === 'Anglais' ? 'anglais' : 'français' }} de la plateforme</p>
                </div>
              </label>
            }
            @if (fichier(); as f) {
              <label class="cv-joint" [class.choisi]="choix.value === 'fichier:' + f.id">
                <input type="radio" name="choix-cv" [value]="'fichier:' + f.id" [attr.value]="'fichier:' + f.id" [formControl]="choix" />
                <div class="cv-texte">
                  <p class="cv-titre">{{ f.fileName }}</p>
                  <p class="cv-etat">CV importé (PDF)</p>
                </div>
              </label>
            }
          </fieldset>
          <div class="cv-actions">
            @if (dossier()) {
              <app-bouton variante="secondaire" [petit]="true" [etendu]="apercuOuvert()" controle="apercu-cv-candidature"
                (clic)="apercuOuvert.set(!apercuOuvert())">{{ apercuOuvert() ? "Masquer l'aperçu" : "Voir l'aperçu" }}</app-bouton>
            }
            @if (lienEditeurCv) { <app-bouton variante="discret" [petit]="true" [lien]="lienEditeurCv">Modifier mon CV</app-bouton> }
          </div>
          <app-champ-fichier [libelle]="fichier() ? 'Remplacer mon CV importé (PDF, ' + tailleMaxCv + ' Mo max.)' : 'Importer un CV en PDF (' + tailleMaxCv + ' Mo max.)'"
            accept="application/pdf" [tailleMaxMo]="tailleMaxCv" [formControl]="champImport" />
          @if (importEnCours()) { <app-spinner libelle="Import du CV…" /> }
          @if (erreurImport(); as message) { <app-alerte>{{ message }}</app-alerte> }
          @if (apercuOuvert() && dossier(); as d) {
            <div id="apercu-cv-candidature" class="apercu">
              <app-apercu-cv [donnees]="d.donnees" />
            </div>
          }
        </section>

        <section class="etape" aria-labelledby="etape-lettre">
          <h3 id="etape-lettre"><span class="numero" aria-hidden="true">2</span> Votre lettre de motivation</h3>
          <app-champ libelle="Lettre de motivation" [libelleCache]="true" type="textarea" [lignes]="10" [requis]="true"
            [placeholder]="exempleLettre" formControlName="coverLetter" [erreur]="erreurLettre()" />
          <p class="aide">
            <span>Expliquez pourquoi cette offre vous intéresse et ce que vous pouvez apporter.</span>
            <span class="compteur" [class.limite]="formulaire.controls.coverLetter.value.length > lettreMax">
              {{ formulaire.controls.coverLetter.value.length }} / {{ lettreMax }}
            </span>
          </p>
        </section>

        <div class="pied">
          <app-bouton variante="secondaire" [desactive]="envoi()" (clic)="annuler.emit()">Annuler</app-bouton>
          <app-bouton type="submit" [chargement]="envoi()">Envoyer ma candidature</app-bouton>
        </div>
      </form>
    }
  `,
  styles: `
    .formulaire { display: grid; gap: 20px; }
    .etape { display: grid; gap: 10px; }
    h3 { display: flex; align-items: center; gap: 8px; margin: 0; font: 600 1rem/1.3 var(--police); color: var(--tx); }
    .numero {
      display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%;
      background: var(--g8); color: #fff; font-size: var(--t-s); font-weight: 700;
    }
    .choix-cv { display: grid; gap: 8px; margin: 0; padding: 0; border: 0; }
    .visuellement-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .cv-joint {
      display: flex; align-items: center; gap: 12px; padding: 12px 14px; cursor: pointer;
      border: 1px solid var(--bd); border-radius: var(--rayon-m); background: var(--g0);
    }
    .cv-joint.choisi { border-color: var(--g8); box-shadow: inset 0 0 0 1px var(--g8); }
    .cv-joint input { accent-color: var(--g8); }
    .cv-texte { flex: 1 1 180px; min-width: 0; }
    .cv-titre { margin: 0; font-weight: 600; color: var(--tx); overflow-wrap: anywhere; }
    .cv-etat { margin: 2px 0 0; color: var(--mu); font-size: var(--t-s); }
    .cv-actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .apercu { max-height: 60vh; overflow-y: auto; padding: 12px; border-radius: var(--rayon-m); background: var(--g0); }
    .aide { display: flex; justify-content: space-between; gap: 12px; margin: -4px 0 0; color: var(--mu); font-size: var(--t-s); }
    .compteur { flex: none; }
    .limite { color: var(--dg); font-weight: 600; }
    .pied { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .5rem; }
    .sans-cv { display: grid; gap: .5rem; }
    .sans-cv p { margin: 0; color: var(--tx); }
    app-alerte { display: block; }
  `,
})
export class FormulaireCandidature implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly candidaturesApi = inject(ApplicationsService);
  private readonly etudiantsApi = inject(StudentsService);
  private readonly auth = inject(AuthentificationService);

  readonly offreId = input.required<string>();
  readonly etudiantId = input.required<string>();
  readonly envoyee = output<Application>();
  readonly dejaPostule = output<void>();
  readonly annuler = output<void>();

  protected readonly lettreMax = LETTRE_MAX;
  protected readonly tailleMaxCv = TAILLE_MAX_CV_MO;
  /** Un Alumni n'a plus d'éditeur de CV (ALUM-323) : il joint le PDF de son profil. */
  protected readonly lienEditeurCv = this.auth.role() === 'ALUMNI' ? null : LIEN_EDITEUR_CV;
  protected readonly exempleLettre =
    'Madame, Monsieur,\n\nActuellement étudiant(e) en …, je souhaite vous proposer ma candidature pour …';
  /** Versions du CV de la plateforme (française d'abord). */
  protected readonly versions = signal<CvCandidat[]>([]);
  /** Dernier CV importé en PDF. */
  protected readonly fichier = signal<CvFile | null>(null);
  /** Choix du CV joint : « cv:<id> » ou « fichier:<id> ». */
  protected readonly choix = new FormControl('', { nonNullable: true, validators: Validators.required });
  private readonly choixCourant = signal('');
  /** Version de la plateforme choisie, pour l'aperçu. */
  protected readonly dossier = computed(() => this.versions().find((v) => `cv:${v.cv.id}` === this.choixCourant()) ?? null);
  protected readonly champImport = new FormControl<File | null>(null);
  protected readonly importEnCours = signal(false);
  protected readonly erreurImport = signal<string | null>(null);
  protected readonly apercuOuvert = signal(false);
  protected readonly chargementCv = signal(true);
  protected readonly erreurCv = signal<string | null>(null);
  protected readonly envoi = signal(false);
  protected readonly erreur = signal<string | null>(null);

  protected readonly formulaire = this.fb.group({
    coverLetter: ['', [Validators.required, Validators.maxLength(LETTRE_MAX)]],
  });

  constructor() {
    this.choix.valueChanges.subscribe((v) => this.choixCourant.set(v));
    this.champImport.valueChanges.subscribe((f) => {
      if (f) this.importer(f);
    });
  }

  ngOnInit(): void {
    this.chargerCv();
  }

  /** Les versions du CV et le CV importé ; 404 = pas encore de CV de ce type. */
  protected chargerCv(): void {
    this.chargementCv.set(true);
    this.erreurCv.set(null);
    const absent = <T>(vide: T) =>
      catchError<T, Observable<T>>((e) => (e instanceof ErreurApi && e.statut === 404 ? of(vide) : throwError(() => e)));
    forkJoin({
      versions: this.lienEditeurCv
        ? chargerCvsCandidat(this.etudiantsApi, this.etudiantId(), { utilisateur: this.auth.utilisateur() }).pipe(absent<CvCandidat[]>([]))
        : of<CvCandidat[]>([]),
      fichier: this.etudiantsApi.getMyCvFile().pipe(absent<CvFile | null>(null)),
    }).subscribe({
      next: ({ versions, fichier }) => {
        this.versions.set(versions);
        this.fichier.set(fichier);
        // la première version de la plateforme (française), sinon le CV importé
        const premier = versions[0]?.cv.id ? `cv:${versions[0].cv.id}` : fichier?.id ? `fichier:${fichier.id}` : '';
        this.choix.setValue(premier);
        this.chargementCv.set(false);
      },
      error: (e) => {
        this.erreurCv.set(messageErreur(e));
        this.chargementCv.set(false);
      },
    });
  }

  /** Import d'un CV en PDF : il remplace le précédent et devient le CV joint. */
  private importer(f: File): void {
    const refus = verifierCvPdf(f);
    this.erreurImport.set(refus);
    if (refus) {
      this.champImport.reset(null, { emitEvent: false });
      return;
    }
    this.importEnCours.set(true);
    this.etudiantsApi.uploadCvFile(f).subscribe({
      next: (fichier) => {
        this.importEnCours.set(false);
        this.fichier.set(fichier);
        this.choix.setValue(`fichier:${fichier.id}`);
        this.champImport.reset(null, { emitEvent: false });
      },
      error: (e) => {
        this.importEnCours.set(false);
        this.champImport.reset(null, { emitEvent: false });
        this.erreurImport.set(messageErreur(e, { 400: `Fichier refusé : choisissez un PDF de ${TAILLE_MAX_CV_MO} Mo maximum.` }));
      },
    });
  }

  protected erreurLettre(): string | null {
    const c = this.formulaire.controls.coverLetter;
    if (!c.touched) return null;
    if (c.hasError('maxlength')) return `La lettre ne doit pas dépasser ${LETTRE_MAX} caractères.`;
    if (c.invalid || !c.value.trim()) return 'La lettre de motivation est obligatoire.';
    return null;
  }

  protected soumettre(): void {
    const { coverLetter } = this.formulaire.getRawValue();
    const [type, id] = this.choix.value.split(':');
    if (this.formulaire.invalid || !coverLetter.trim() || !id) {
      this.formulaire.markAllAsTouched();
      return;
    }
    this.erreur.set(null);
    this.envoi.set(true);
    this.candidaturesApi
      .submitApplication(this.offreId(), {
        studentId: this.etudiantId(),
        ...(type === 'fichier' ? { cvFileId: id } : { cvId: id }),
        coverLetter: coverLetter.trim(),
      })
      .subscribe({
        next: (candidature) => {
          this.envoi.set(false);
          this.envoyee.emit(candidature);
        },
        error: (e) => {
          this.envoi.set(false);
          if (e instanceof ErreurApi && e.statut === 409) {
            this.dejaPostule.emit();
            return;
          }
          this.erreur.set(
            messageErreur(e, {
              400: 'La candidature est incomplète. Vérifiez votre CV et votre lettre.',
              404: "Cette offre n'existe plus.",
            }),
          );
        },
      });
  }
}
