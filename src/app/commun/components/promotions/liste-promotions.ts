import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PromotionsService } from '../../../api/generes/alumni/api/promotions.service';
import { Promotion } from '../../../api/generes/alumni/model/promotion';
import { StudentProfile } from '../../../api/generes/alumni/model/studentProfile';
import { ErreurApi } from '../../modeles/erreur-api.model';
import { ConfirmationService } from '../../services/confirmation.service';
import { ToastService } from '../../services/toast.service';
import { messageErreur } from '../../utilitaires/messages-erreur';
import { Alerte } from '../alerte/alerte';
import { Bouton } from '../bouton/bouton';
import { Carte } from '../carte/carte';
import { Champ } from '../champ/champ';
import { EntetePage } from '../entete-page/entete-page';
import { EtatVide } from '../etat-vide/etat-vide';
import { Modale } from '../modale/modale';
import { Spinner } from '../spinner/spinner';
import { ColonneTableau, Tableau } from '../tableau/tableau';

/** Liste des promotions et consultation de leurs diplômés ; création réservée au mode complet (`lectureSeule = false`). */
@Component({
  selector: 'app-liste-promotions',
  imports: [ReactiveFormsModule, Alerte, Bouton, Carte, Champ, EtatVide, Modale, Spinner, Tableau, EntetePage],
  templateUrl: './liste-promotions.html',
  styleUrl: './liste-promotions.scss',
})
export class ListePromotions {
  private readonly api = inject(PromotionsService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirmation = inject(ConfirmationService);

  /** En mode lecture seule (espace enseignant), la création est masquée ; seule la consultation des promotions et de leurs diplômés reste active. */
  readonly lectureSeule = input(false);

  protected readonly colonnes: ColonneTableau[] = [
    { cle: 'annee', libelle: 'Année' },
    { cle: 'specialite', libelle: 'Spécialité' },
    { cle: 'diplomes', libelle: 'Diplômés' },
    { cle: 'actions', libelle: 'Actions' },
  ];
  protected readonly promotions = signal<Promotion[]>([]);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);
  protected readonly formulaireOuvert = signal(false);
  protected readonly envoi = signal(false);
  /** Promotion modifiée dans la modale (ALUM-271) ; null pour une création. */
  protected readonly enEdition = signal<Promotion | null>(null);
  protected readonly suppression = signal<string | null>(null);

  protected readonly consultee = signal<Promotion | null>(null);
  protected readonly diplomes = signal<StudentProfile[]>([]);
  protected readonly chargementDiplomes = signal(false);
  protected readonly erreurDiplomes = signal<string | null>(null);

  protected readonly formulaire = this.fb.group({
    academicYear: [null as number | null, [Validators.required, Validators.min(2000), Validators.max(2100)]],
    specialty: ['', [Validators.required, Validators.maxLength(150)]],
  });

  constructor() {
    this.charger();
  }

  private formaterErreur(e: unknown, parStatut: Record<number, string> = {}): string {
    if (!this.lectureSeule() && e instanceof ErreurApi && !parStatut[e.statut]) {
      if (e.statut === 403) return "Action réservée à l'administrateur.";
      if (e.statut === 400 || e.statut === 422) return `Données invalides : ${e.message}`;
    }
    return messageErreur(e, parStatut);
  }

  protected charger(): void {
    this.chargement.set(true);
    this.erreur.set(null);
    this.api.listPromotions().subscribe({
      next: (liste) => {
        // années récentes d'abord, puis par spécialité
        this.promotions.set(
          [...liste].sort(
            (a, b) => (b.academicYear ?? 0) - (a.academicYear ?? 0) || (a.specialty ?? '').localeCompare(b.specialty ?? '', 'fr'),
          ),
        );
        this.chargement.set(false);
      },
      error: (e) => {
        this.erreur.set(this.formaterErreur(e));
        this.chargement.set(false);
      },
    });
  }

  protected ajouter(): void {
    this.erreur.set(null);
    this.enEdition.set(null);
    this.formulaire.reset();
    this.formulaireOuvert.set(true);
  }

  protected modifier(p: Promotion): void {
    this.erreur.set(null);
    this.enEdition.set(p);
    this.formulaire.reset({ academicYear: p.academicYear ?? null, specialty: p.specialty ?? '' });
    this.formulaireOuvert.set(true);
  }

  protected annuler(): void {
    this.formulaireOuvert.set(false);
    this.enEdition.set(null);
    this.formulaire.reset();
  }

  protected async supprimer(p: Promotion): Promise<void> {
    if (!p.id) return;
    const nom = `${p.academicYear} · ${p.specialty}`;
    const ok = await this.confirmation.demander({
      titre: 'Supprimer la promotion',
      message: `Supprimer la promotion ${nom} ? Les profils des diplômés ne sont pas modifiés.`,
      libelleConfirmer: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    const id = p.id;
    this.suppression.set(id);
    this.api.deletePromotion(id).subscribe({
      next: () => {
        this.suppression.set(null);
        this.promotions.update((l) => l.filter((x) => x.id !== id));
        this.toast.succes(`Promotion ${nom} supprimée.`);
      },
      error: (e) => {
        this.suppression.set(null);
        this.erreur.set(this.formaterErreur(e, { 404: "Cette promotion n'existe plus." }));
      },
    });
  }

  protected enregistrer(): void {
    if (this.formulaire.invalid) {
      this.formulaire.markAllAsTouched();
      return;
    }
    const { academicYear, specialty } = this.formulaire.getRawValue();
    this.envoi.set(true);
    this.erreur.set(null);
    const requete = { academicYear: Number(academicYear), specialty: specialty.trim() };
    const edition = this.enEdition();
    const envoi = edition?.id ? this.api.updatePromotion(edition.id, requete) : this.api.createPromotion(requete);
    envoi.subscribe({
      next: (p) => {
        this.envoi.set(false);
        this.toast.succes(`Promotion ${p.academicYear} · ${p.specialty} ${edition ? 'modifiée' : 'créée'}.`);
        this.annuler();
        this.charger();
      },
      error: (e) => {
        this.envoi.set(false);
        this.erreur.set(this.formaterErreur(e));
      },
    });
  }

  protected voirDiplomes(p: Promotion): void {
    if (!p.id) return;
    this.consultee.set(p);
    this.diplomes.set([]);
    this.erreurDiplomes.set(null);
    this.chargementDiplomes.set(true);
    this.api.getPromotionGraduates(p.id).subscribe({
      next: (l) => {
        this.diplomes.set(l);
        this.chargementDiplomes.set(false);
      },
      error: (e) => {
        this.erreurDiplomes.set(this.formaterErreur(e, { 404: "Cette promotion n'existe plus." }));
        this.chargementDiplomes.set(false);
      },
    });
  }

  protected fermerDiplomes(): void {
    this.consultee.set(null);
  }
}
