import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { StudentProfile } from '../../../api/generes/alumni/model/studentProfile';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { Avatar } from '../../../commun/components/avatar/avatar';
import { Badge } from '../../../commun/components/badge/badge';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { PucesCompetences } from '../../../commun/components/puces-competences/puces-competences';
import { Spinner } from '../../../commun/components/spinner/spinner';
import { Modale } from '../../../commun/components/modale/modale';
import { VoirCv } from '../../profil-alumni/composants/voir-cv';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { ApercuCv } from '../../profil-etudiant/composants/apercu-cv';
import { Onglets } from '../../../commun/components/onglets/onglets';
import { cvInitial, depuisCvEnregistre, DonneesCv, formaterDate, LIBELLES_DISPONIBILITE, nomFichierPdf } from '../../profil-etudiant/modeles/cv.modele';
import { CvPdfService } from '../../profil-etudiant/services/cv-pdf.service';
import { PhotoCvService } from '../../profil-etudiant/services/photo-cv.service';
import { Recommander } from '../composants/recommander';
import { ProposerOffre } from '../../offres-emploi/composants/proposer-offre';
import { nomComplet } from '../modeles/cartes';

@Component({
  selector: 'app-fiche-etudiant',
  imports: [RouterLink, Alerte, ApercuCv, Onglets, Recommander, ProposerOffre, Avatar, Badge, Bouton, PucesCompetences, Spinner, FormsModule, Modale, VoirCv],
  templateUrl: './fiche-etudiant.html',
  styleUrls: ['../../profil-etudiant/pages/profil-etudiant.scss', '../annuaire.scss'],
})
export class FicheEtudiant implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(StudentsService);
  private readonly auth = inject(AuthentificationService);
  private readonly pdf = inject(CvPdfService);
  private readonly photos = inject(PhotoCvService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly libelles = LIBELLES_DISPONIBILITE;
  protected readonly formaterDate = formaterDate;

  protected readonly profil = signal<StudentProfile | null>(null);
  /** Versions du CV (française, anglaise) lisibles par le visiteur (ALUM-272, ALUM-274). */
  protected readonly cvs = signal<CvResponse[]>([]);
  /** Photo du CV français, lue à part (GET /students/{id}/cv/photo) ; `null` : les initiales s'affichent. */
  protected readonly photoCv = signal<string | null>(null);
  protected readonly langueAffichee = signal('Français');
  protected readonly cv = computed(() => this.cvs().find((c) => c.language === this.langueAffichee()) ?? this.cvs()[0] ?? null);
  protected readonly ongletsCv = computed(() =>
    this.cvs().map((c) => ({ cle: c.language ?? 'Français', libelle: c.language === 'Anglais' ? 'CV anglais' : 'CV français' })),
  );
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);
  protected readonly erreurCv = signal<string | null>(null);
  /** Le CV ne s'affiche qu'à la demande (ALUM-323). */
  protected readonly cvOuvert = signal(false);
  protected readonly telechargement = signal(false);

  protected readonly nom = computed(() => (this.profil() ? nomComplet(this.profil()!) : ''));
  protected readonly estProprietaire = computed(() => this.auth.utilisateur()?.id === this.profil()?.userId);
  protected readonly estAlumni = computed(() => this.auth.role() === 'ALUMNI');
  /**
   * Lecteurs du CV : propriétaire, Alumni, enseignant, administrateur, et entreprise dont la fiche est validée
   * (le serveur vérifie la validation et répond 403 sinon, ALUM-271).
   */
  protected readonly peutVoirCv = computed(
    () =>
      this.estProprietaire() || ['ALUMNI', 'ENSEIGNANT', 'ADMINISTRATEUR', 'ENTREPRISE'].includes(this.auth.role() ?? ''),
  );
  /** Proposer une offre (ALUM-271) : entreprise, Alumni ou administrateur, jamais sur sa propre fiche. */
  protected readonly peutProposer = computed(
    () => !this.estProprietaire() && ['ALUMNI', 'ENTREPRISE', 'ADMINISTRATEUR'].includes(this.auth.role() ?? ''),
  );
  protected readonly donneesCv = computed<DonneesCv | null>(() => {
    const p = this.profil();
    const c = this.cv();
    if (!p || !c) return null;
    const donnees = depuisCvEnregistre(c, cvInitial(null, p));
    // Pas de photo dans le CV anglais, comme dans l'éditeur.
    return c.language === 'Anglais' ? donnees : { ...donnees, photo: this.photoCv() };
  });
  protected readonly dispo = computed(() => {
    const s = this.profil()?.availabilityStatus;
    return s && s !== 'NOT_AVAILABLE' ? this.libelles[s] : null;
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        tap(() => {
          this.chargement.set(true);
          this.erreur.set(null);
          this.cvs.set([]);
          this.photoCv.set(null);
          this.cvOuvert.set(false);
          this.erreurCv.set(null);
        }),
        switchMap((p) => {
          const id = p.get('id') ?? '';
          return this.api.getStudentById(id).pipe(
            tap((profil) => this.profil.set(profil)),
            tap(() => this.chargement.set(false)),
            tap(() => this.chargerCv(id)),
            catchError((e) => {
              this.profil.set(null);
              this.erreur.set(
                messageErreur(e, {
                  404: 'Étudiant introuvable.',
                  // entreprise non validée : l'annuaire des étudiants s'ouvre après validation (ALUM-271)
                  403: this.auth.role() === 'ENTREPRISE'
                    ? 'Les profils étudiants sont visibles une fois votre entreprise validée par un administrateur.'
                    : 'Accès refusé.',
                }),
              );
              this.chargement.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private chargerCv(id: string): void {
    if (!this.peutVoirCv()) return;
    this.api.listStudentCvs(id).subscribe({
      next: (cvs) => {
        this.cvs.set(cvs);
        this.langueAffichee.set(cvs[0]?.language ?? 'Français');
        if (cvs.find((c) => c.language === 'Français')?.hasPhoto) this.chargerPhoto(id);
      },
      error: (e) => {
        // 404 = pas encore de CV : ce n'est pas une erreur à afficher en rouge.
        if (!(e instanceof ErreurApi && e.statut === 404)) {
          this.erreurCv.set(
            messageErreur(e, {
              403: this.auth.role() === 'ENTREPRISE'
                ? 'Le CV est visible une fois votre entreprise validée par un administrateur.'
                : 'Accès au CV refusé.',
            }),
          );
        }
      },
    });
  }

  /** Échec = on garde les initiales, sans message : la photo n'est pas essentielle à la lecture du CV. */
  private chargerPhoto(id: string): void {
    this.api.getStudentCvPhoto(id).subscribe({
      next: async (image) => {
        try {
          this.photoCv.set(await this.photos.carree(image));
        } catch {
          /* initiales */
        }
      },
      error: () => undefined,
    });
  }

  protected async telechargerCv(): Promise<void> {
    const donnees = this.donneesCv();
    const id = this.profil()?.id;
    if (!donnees || !id) return;
    this.telechargement.set(true);
    try {
      await this.pdf.telecharger(id, donnees.langue, nomFichierPdf(donnees));
    } catch (e) {
      this.erreurCv.set(
        e instanceof ErreurApi && e.statut === 404
          ? "Ce CV n'est plus consultable : son auteur l'a masqué."
          : 'Impossible de télécharger le PDF. Réessayez.',
      );
    } finally {
      this.telechargement.set(false);
    }
  }
}
