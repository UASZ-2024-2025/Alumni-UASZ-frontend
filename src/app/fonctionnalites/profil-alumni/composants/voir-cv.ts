import { Component, effect, ElementRef, inject, input, OnDestroy, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvFile } from '../../../api/generes/alumni/model/cvFile';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { Modale } from '../../../commun/components/modale/modale';
import { enregistrerFichier } from '../../profil-etudiant/services/cv-pdf.service';

/** « Voir le CV » : lit le PDF importé avec la session (jamais d'adresse publique) et l'affiche dans une fenêtre. */
@Component({
  selector: 'app-voir-cv',
  imports: [Alerte, Bouton, Modale],
  template: `
    <app-bouton [variante]="variante()" [chargement]="chargement()" (clic)="ouvrir()">Voir le CV</app-bouton>
    @if (erreur()) { <app-alerte>{{ erreur() }}</app-alerte> }
    <app-modale titre="CV" [large]="true" [ouvert]="!!adresse()" (fermer)="fermer()">
      <iframe #cadre title="CV au format PDF"></iframe>
      <app-bouton variante="secondaire" (clic)="telecharger()">Télécharger le PDF</app-bouton>
    </app-modale>
  `,
  styles: `iframe { display: block; width: 100%; height: 65dvh; margin-bottom: .8rem; border: 1px solid var(--bd); }`,
})
export class VoirCv implements OnDestroy {
  private readonly api = inject(StudentsService);
  private readonly cadre = viewChild<ElementRef<HTMLIFrameElement>>('cadre');

  readonly fichier = input.required<CvFile>();
  readonly variante = input<'principal' | 'secondaire'>('secondaire');

  protected readonly adresse = signal('');
  protected readonly chargement = signal(false);
  protected readonly erreur = signal<string | null>(null);
  private pdf: Blob | null = null;

  constructor() {
    // adresse « blob: » créée ici, d'un contenu typé PDF : posée sur le cadre sans désactiver la protection d'Angular
    effect(() => {
      const cadre = this.cadre()?.nativeElement;
      if (cadre && this.adresse()) cadre.src = this.adresse();
    });
  }

  protected async ouvrir(): Promise<void> {
    this.erreur.set(null);
    this.chargement.set(true);
    try {
      // type imposé : le contenu ne peut pas être interprété comme une page
      this.pdf = new Blob([await firstValueFrom(this.api.downloadCvFile(this.fichier().id!))], { type: 'application/pdf' });
      this.adresse.set(URL.createObjectURL(this.pdf));
    } catch {
      this.erreur.set("Ce CV n'est plus consultable.");
    } finally {
      this.chargement.set(false);
    }
  }

  protected telecharger(): void {
    if (this.pdf) enregistrerFichier(this.pdf, this.fichier().fileName ?? 'cv.pdf');
  }

  protected fermer(): void {
    if (this.adresse()) URL.revokeObjectURL(this.adresse());
    this.adresse.set('');
  }

  ngOnDestroy(): void {
    this.fermer();
  }
}
