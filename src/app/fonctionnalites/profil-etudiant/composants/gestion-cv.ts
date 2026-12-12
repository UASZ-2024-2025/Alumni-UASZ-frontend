import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvFile } from '../../../api/generes/alumni/model/cvFile';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { ChampFichier } from '../../../commun/components/champ-fichier/champ-fichier';
import { CaseACocher } from '../../../commun/components/case-a-cocher/case-a-cocher';
import { Modale } from '../../../commun/components/modale/modale';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { TAILLE_MAX_CV_MO, verifierCvPdf } from '../../offres-emploi/composants/formulaire-candidature';
import { CvPdfService } from '../services/cv-pdf.service';
import { VoirCv } from '../../profil-alumni/composants/voir-cv';

/**
 * Bloc « Mon CV » des profils (ALUM-273, ALUM-275) : accès à l'éditeur (versions française et anglaise),
 * CV importé en PDF (5 Mo au plus) et, l'interrupteur « Masquer mon CV ».
 * Un CV masqué disparaît de l'annuaire, des candidats suggérés et des téléchargements des autres ;
 * son auteur le voit toujours et peut le réafficher.
 */
@Component({
  selector: 'app-gestion-cv',
  imports: [ReactiveFormsModule, Alerte, Bouton, CaseACocher, ChampFichier, Modale, VoirCv],
  template: `
    <h2>Mon CV</h2>
    @if (lienEditeur()) {
      <p class="lecture-seule">Deux versions distinctes, en français et en anglais, téléchargeables séparément.</p>
      <div class="ligne">
        <app-bouton variante="secondaire" [lien]="lienEditeur()">Modifier mon CV</app-bouton>
      </div>
    }

    @if (masquable()) {
      <div class="visibilite">
        <app-case-a-cocher libelle="Masquer mon CV" [formControl]="champMasque" />
        <p class="lecture-seule" role="status">
          {{ masque()
            ? 'Votre CV est masqué : il n’apparaît plus dans l’annuaire ni dans les candidats suggérés. Vous seul le voyez.'
            : 'Votre CV est publié : entreprises, enseignants et Alumni peuvent le consulter.' }}
        </p>
      </div>
    }

    @if (anciens().length) {
      <p class="lecture-seule">CV créés avec l'ancien éditeur : vous pouvez les télécharger et les joindre à une candidature.</p>
      <div class="ligne">
        @for (cv of anciens(); track cv.id) {
          <app-bouton variante="discret" [petit]="true" (clic)="telechargerAncien(cv)">Télécharger « {{ cv.title }} » ({{ cv.language }})</app-bouton>
        }
      </div>
    }

    <h3>CV importé (PDF)</h3>
    @if (fichier(); as f) {
      <div class="ligne">
        <span class="nom-fichier">{{ f.fileName }}</span>
        <app-voir-cv [fichier]="f" />
        <app-bouton variante="discret" [petit]="true" (clic)="telecharger(f)">Télécharger</app-bouton>
        <app-bouton variante="discret" [petit]="true" (clic)="confirmation.set(true)">Supprimer</app-bouton>
      </div>
      <app-modale titre="Supprimer le CV" [ouvert]="confirmation()" (fermer)="confirmation.set(false)">
        <p>Supprimer votre CV importé ? Les candidatures déjà envoyées le gardent.</p>
        <div class="ligne">
          <app-bouton variante="secondaire" (clic)="confirmation.set(false)">Annuler</app-bouton>
          <app-bouton variante="danger" (clic)="supprimer()">Supprimer</app-bouton>
        </div>
      </app-modale>
    } @else {
      <p class="lecture-seule">Aucun CV importé. Vous pourrez aussi en joindre un au moment de postuler.</p>
    }
    <app-champ-fichier [libelle]="(fichier() ? 'Remplacer' : 'Importer') + ' mon CV (PDF, ' + tailleMax + ' Mo max.)'"
      accept="application/pdf" [tailleMaxMo]="tailleMax" [formControl]="champ" />
    @if (erreur(); as message) { <app-alerte>{{ message }}</app-alerte> }
    @if (succes(); as message) { <app-alerte type="succes">{{ message }}</app-alerte> }
  `,
  styles: `
    :host { display: grid; gap: .6rem; }
    h2, h3 { margin: 0; }
    h3 { margin-top: .4rem; font-size: 1rem; }
    .ligne { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; }
    .nom-fichier { font-weight: 600; overflow-wrap: anywhere; }
    .lecture-seule { margin: 0; color: var(--mu); font-size: var(--t-s); }
    .visibilite { display: grid; gap: .3rem; padding: .75rem 1rem; border: 1px solid var(--bd); border-radius: var(--rayon-m); background: var(--g0); }
  `,
})
export class GestionCv implements OnInit {
  private readonly api = inject(StudentsService);
  private readonly auth = inject(AuthentificationService);
  private readonly pdf = inject(CvPdfService);

  /** Éditeur de CV de la plateforme (étudiants seulement) ; absent : CV importé uniquement. */
  readonly lienEditeur = input<string | null>(null);
  /** Publier ou masquer son CV. */
  readonly masquable = input(false);

  protected readonly tailleMax = TAILLE_MAX_CV_MO;
  protected readonly champ = new FormControl<File | null>(null);
  protected readonly fichier = signal<CvFile | null>(null);
  /** Versions créées avec l'éditeur, pour qui n'y a plus accès (ALUM-323). */
  protected readonly anciens = signal<CvResponse[]>([]);
  protected readonly champMasque = new FormControl(false, { nonNullable: true });
  protected readonly masque = signal(false);
  protected readonly enCours = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly succes = signal<string | null>(null);
  protected readonly confirmation = signal(false);

  constructor() {
    this.champ.valueChanges.subscribe((f) => {
      if (f) this.importer(f);
    });
    this.champMasque.valueChanges.subscribe((v) => this.changerVisibilite(v));
  }

  ngOnInit(): void {
    const id = this.auth.utilisateur()?.id;
    if (!id) return;
    this.api.getMyCvFile().subscribe({
      next: (f) => this.fichier.set(f),
      error: (e) => {
        if (!(e instanceof ErreurApi && e.statut === 404)) this.erreur.set(messageErreur(e));
      },
    });
    if (!this.lienEditeur()) {
      this.api.listStudentCvs(id).subscribe({ next: (cvs) => this.anciens.set(cvs), error: () => undefined });
    }
    if (this.masquable()) {
      this.api.getStudentById(id).subscribe({ next: (p) => this.afficherMasque(!!p.cvHidden), error: () => undefined });
    }
  }

  protected changerVisibilite(masquer: boolean): void {
    const id = this.auth.utilisateur()?.id;
    if (!id) return;
    this.erreur.set(null);
    this.succes.set(null);
    this.enCours.set(true);
    this.champMasque.disable({ emitEvent: false });
    this.masque.set(masquer);
    this.api.updateStudentCvVisibility(id, { hidden: masquer }).subscribe({
      next: (p) => {
        this.enCours.set(false);
        this.champMasque.enable({ emitEvent: false });
        this.afficherMasque(!!p.cvHidden);
        this.succes.set(p.cvHidden ? 'CV masqué.' : 'CV de nouveau visible.');
      },
      error: (e) => {
        this.enCours.set(false);
        this.champMasque.enable({ emitEvent: false });
        this.afficherMasque(!masquer);
        this.erreur.set(messageErreur(e, { 403: 'Vous ne pouvez masquer que votre propre CV.' }));
      },
    });
  }

  /** Met l'état affiché à jour sans renvoyer de requête. */
  private afficherMasque(masque: boolean): void {
    this.masque.set(masque);
    this.champMasque.setValue(masque, { emitEvent: false });
  }

  private importer(f: File): void {
    this.erreur.set(null);
    this.succes.set(null);
    const refus = verifierCvPdf(f);
    if (refus) {
      this.erreur.set(refus);
      this.champ.reset(null, { emitEvent: false });
      return;
    }
    this.enCours.set(true);
    this.api.uploadCvFile(f).subscribe({
      next: (fichier) => {
        this.enCours.set(false);
        this.fichier.set(fichier);
        this.champ.reset(null, { emitEvent: false });
        this.succes.set('CV importé.');
      },
      error: (e) => {
        this.enCours.set(false);
        this.champ.reset(null, { emitEvent: false });
        this.erreur.set(messageErreur(e, { 400: `Fichier refusé : choisissez un PDF de ${TAILLE_MAX_CV_MO} Mo maximum.` }));
      },
    });
  }

  protected async telechargerAncien(cv: CvResponse): Promise<void> {
    try {
      await this.pdf.telecharger(this.auth.utilisateur()!.id!, cv.language ?? '', `${cv.title ?? 'cv'}.pdf`);
    } catch {
      this.erreur.set('Impossible de télécharger le fichier. Réessayez.');
    }
  }

  protected supprimer(): void {
    this.confirmation.set(false);
    this.erreur.set(null);
    this.succes.set(null);
    this.api.deleteMyCvFile().subscribe({
      next: () => {
        this.fichier.set(null);
        this.succes.set('CV supprimé.');
      },
      error: (e) => this.erreur.set(messageErreur(e)),
    });
  }

  protected async telecharger(f: CvFile): Promise<void> {
    try {
      await this.pdf.telechargerImporte(f.id!, f.fileName ?? 'cv.pdf');
    } catch {
      this.erreur.set('Impossible de télécharger le fichier. Réessayez.');
    }
  }
}
