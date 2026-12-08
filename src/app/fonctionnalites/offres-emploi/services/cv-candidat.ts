import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { User } from '../../../api/generes/utilisateurs/model/user';
import { cvInitial, depuisCvEnregistre, DonneesCv } from '../../profil-etudiant/modeles/cv.modele';

export interface CvCandidat {
  cv: CvResponse;
  /** Données de l'aperçu, identiques à celles de l'éditeur de CV. */
  donnees: DonneesCv;
}

/**
 * ALUM-259, ALUM-272 : versions (française, anglaise) du CV d'un candidat, prêtes à afficher.
 * `etudiantId` : identifiant du profil ou du compte. Liste vide : pas de CV, ou CV masqué par son auteur (ALUM-275).
 * Le profil ne sert qu'à l'identité (nom, e-mail) : s'il ne se charge pas, l'aperçu reste affiché avec `nomAffiche`.
 */
export function chargerCvsCandidat(
  api: StudentsService,
  etudiantId: string,
  options: { utilisateur?: User | null; nomAffiche?: string } = {},
): Observable<CvCandidat[]> {
  return forkJoin({
    cvs: api.listStudentCvs(etudiantId),
    profil: api.getStudentById(etudiantId).pipe(catchError(() => of(null))),
  }).pipe(
    map(({ cvs, profil }) => {
      const base = cvInitial(options.utilisateur ?? null, profil);
      if (!base.prenom && !base.nom && options.nomAffiche) base.prenom = options.nomAffiche;
      return cvs.map((cv) => ({ cv, donnees: depuisCvEnregistre(cv, base) }));
    }),
  );
}
