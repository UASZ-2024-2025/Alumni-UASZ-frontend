import { inject, Injectable, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { AlumniService } from '../../api/generes/alumni/api/alumni.service';

/** Photo du compte connecté, affichée par l'en-tête et la barre latérale (ALUM-323 : seuls les Alumni en ont une). */
@Injectable({ providedIn: 'root' })
export class PhotoProfil {
  private readonly api = inject(AlumniService);
  private readonly _adresse = signal('');
  readonly adresse = this._adresse.asReadonly();
  private lecture?: Subscription;

  /** @param idAlumni compte de l'Alumni connecté ; absent pour les autres rôles. */
  charger(idAlumni: string | null): void {
    // une réponse tardive ne doit pas s'afficher sur le compte suivant
    this.lecture?.unsubscribe();
    this.definir(null);
    // pas de photo (404) : les initiales restent
    if (idAlumni) this.lecture = this.api.getAlumniPhoto(idAlumni).subscribe({ next: (image) => this.definir(image), error: () => undefined });
  }

  definir(image: Blob | null): void {
    if (this._adresse()) URL.revokeObjectURL(this._adresse());
    this._adresse.set(image ? URL.createObjectURL(image) : '');
  }
}
