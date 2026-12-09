import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { langueCv } from '../modeles/cv.modele';

/** Enregistre un fichier reçu (Blob) sous le nom donné, comme un téléchargement du navigateur. */
export function enregistrerFichier(fichier: Blob, nom: string): void {
  const url = URL.createObjectURL(fichier);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * PDF du CV (ALUM-272) : généré par le serveur à partir de la version enregistrée (française ou anglaise), sur une
 * page A4, dans son modèle. Le navigateur ne fait que l'enregistrer : un seul rendu, le même pour tous les lecteurs.
 */
@Injectable({ providedIn: 'root' })
export class CvPdfService {
  private readonly api = inject(StudentsService);

  /** @param etudiantId identifiant du profil ou du compte de l'auteur du CV */
  async telecharger(etudiantId: string, langue: string, nomFichier: string): Promise<void> {
    const pdf = await firstValueFrom(this.api.downloadStudentCvPdf(etudiantId, langueCv(langue)));
    enregistrerFichier(pdf, nomFichier);
  }

  /** CV importé en PDF (ALUM-273). */
  async telechargerImporte(fichierId: string, nomFichier: string): Promise<void> {
    enregistrerFichier(await firstValueFrom(this.api.downloadCvFile(fichierId)), nomFichier);
  }
}
