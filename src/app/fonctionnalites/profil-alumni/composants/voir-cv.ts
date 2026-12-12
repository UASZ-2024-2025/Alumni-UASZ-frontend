import { Component, inject, input, OnDestroy, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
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
      @if (adresse(); as source) { <iframe [src]="source" title="CV au format PDF"></iframe> }
      <app-bouton variante="secondaire" (clic)="telecharger()">Télécharger le PDF</app-bouton>
    </app-modale>
  `,
  styles: `iframe { display: block; width: 100%; height: 65dvh; margin-bottom: .8rem; border: 1px solid var(--bd); }`,
})
export class VoirCv implements OnDestroy {
  private readonly api = inject(StudentsService);
  private readonly nettoyeur = inject(DomSanitizer);

  readonly fichier = input.required<CvFile>();
  readonly variante = input<'principal' | 'secondaire'>('secondaire');

  protected readonly adresse = signal<SafeResourceUrl | null>(null);
  protected readonly chargement = signal(false);
  protected readonly erreur = signal<string | null>(null);
  private pdf: Blob | null = null;
  private url = '';

  protected async ouvrir(): Promise<void> {
    this.erreur.set(null);
    this.chargement.set(true);
    try {
      // type imposé : le contenu ne peut pas être interprété comme une page
      this.pdf = new Blob([await firstValueFrom(this.api.downloadCvFile(this.fichier().id!))], { type: 'application/pdf' });
      this.url = URL.createObjectURL(this.pdf);
      this.adresse.set(this.nettoyeur.bypassSecurityTrustResourceUrl(this.url));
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
    this.adresse.set(null);
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = '';
  }

  ngOnDestroy(): void {
    this.fermer();
  }
}
