import { Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { OffersService } from '../../../api/generes/offres-emploi/api/offers.service';
import { ProposalsService } from '../../../api/generes/offres-emploi/api/proposals.service';
import { JobOffer } from '../../../api/generes/offres-emploi/model/jobOffer';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { Champ, OptionChamp } from '../../../commun/components/champ/champ';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';

const TAILLE_PAGE = 20;

/** Conflits renvoyés par createProposal (ALUM-271). */
const MESSAGES_409: Record<string, string> = {
  STUDENT_ALREADY_APPLIED: 'Cet étudiant a déjà postulé à cette offre : inutile de la lui proposer.',
  PROPOSAL_ALREADY_PENDING: 'Une proposition de cette offre attend déjà la réponse de cet étudiant.',
};

/**
 * « Proposer une offre » à un étudiant (ALUM-271). Une entreprise propose ses propres offres ouvertes ;
 * un Alumni ou un administrateur, n'importe quelle offre ouverte. Avec `offreId`, l'offre est déjà choisie
 * (candidats suggérés pour une offre).
 */
@Component({
  selector: 'app-proposer-offre',
  imports: [ReactiveFormsModule, Alerte, Bouton, Champ],
  template: `
    @if (succes()) { <app-alerte type="succes">Proposition envoyée : {{ nomEtudiant() }} est prévenu(e).</app-alerte> }

    @if (!ouvert()) {
      <app-bouton [variante]="variante()" (clic)="ouvrir()">Proposer une offre</app-bouton>
    } @else {
      <form class="formulaire" [formGroup]="formulaire" (ngSubmit)="envoyer()" novalidate>
        <h3>Proposer une offre à {{ nomEtudiant() }}</h3>
        @if (erreur()) { <app-alerte>{{ erreur() }}</app-alerte> }
        @if (!offreId()) {
          <div class="recherche">
            <app-champ libelle="Rechercher une offre" formControlName="recherche" placeholder="Titre, entreprise ou compétence"
              (keydown.enter)="$event.preventDefault(); rechercher()" />
            <app-bouton variante="secondaire" (clic)="rechercher()">Rechercher</app-bouton>
          </div>
          @if (chargement()) {
            <p>Chargement des offres…</p>
          } @else if (offres().length === 0) {
            <p class="vide">{{ formulaire.controls.recherche.value.trim() ? 'Aucune offre ouverte ne correspond à cette recherche.' : 'Aucune offre ouverte à proposer pour le moment.' }}</p>
          } @else {
            <app-champ libelle="Offre" type="select" [options]="optionsOffres()" formControlName="offerId"
              [erreur]="formulaire.controls.offerId.touched && formulaire.controls.offerId.invalid ? 'Choisissez une offre.' : null" />
            @if (total() > offres().length) {
              <p class="aide">{{ offres().length }} offres affichées sur {{ total() }} : précisez la recherche pour trouver les autres.</p>
            }
          }
        }
        <app-champ libelle="Message (facultatif)" type="textarea" [lignes]="3" formControlName="message"
          placeholder="Pourquoi cette offre lui correspond" />
        <div class="actions">
          <app-bouton type="submit" [chargement]="envoi()">{{ envoi() ? 'Envoi…' : 'Envoyer la proposition' }}</app-bouton>
          <app-bouton variante="secondaire" (clic)="ouvert.set(false)">Annuler</app-bouton>
        </div>
      </form>
    }
  `,
  styles: `
    :host { display: block; }
    .formulaire { display: flex; flex-direction: column; gap: 0.9rem; padding: 1rem; background: var(--g0); border: 1px solid var(--bd); border-radius: 14px; }
    h3 { margin: 0; font: 800 1rem var(--police); color: var(--tx); }
    .actions { display: flex; gap: 0.6rem; flex-wrap: wrap; }
    .recherche { display: flex; gap: 0.6rem; align-items: flex-end; flex-wrap: wrap; }
    .recherche app-champ { flex: 1 1 14rem; }
    .aide { margin: 0; color: var(--mu); font-size: 0.875rem; }
  `,
})
export class ProposerOffre {
  private readonly fb = inject(FormBuilder);
  private readonly offresApi = inject(OffersService);
  private readonly propositions = inject(ProposalsService);
  private readonly auth = inject(AuthentificationService);

  /** Identifiant du profil ou du compte de l'étudiant (le serveur accepte les deux). */
  readonly etudiantId = input.required<string>();
  readonly nomEtudiant = input('cet étudiant');
  readonly offreId = input<string | null>(null);
  readonly variante = input<'principal' | 'secondaire'>('principal');

  protected readonly ouvert = signal(false);
  protected readonly chargement = signal(false);
  protected readonly envoi = signal(false);
  protected readonly succes = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly offres = signal<JobOffer[]>([]);
  /** Nombre d'offres ouvertes correspondant à la recherche (au-delà de la page affichée). */
  protected readonly total = signal(0);
  protected readonly optionsOffres = computed<OptionChamp[]>(() => [
    { valeur: '', libelle: 'Choisir une offre…' },
    ...this.offres().map((o) => ({ valeur: o.id ?? '', libelle: `${o.title ?? 'Offre'} · ${o.companyName ?? ''}` })),
  ]);

  protected readonly formulaire = this.fb.nonNullable.group({
    offerId: [''],
    recherche: [''],
    message: ['', Validators.maxLength(2000)],
  });

  protected ouvrir(): void {
    this.succes.set(false);
    this.erreur.set(null);
    this.ouvert.set(true);
    if (this.offreId() || this.offres().length) return;
    this.rechercher();
  }

  /** Offres ouvertes, filtrées par le serveur sur le texte saisi ; une page à la fois. */
  protected rechercher(): void {
    const moi = this.auth.utilisateur();
    const entreprise = this.auth.role() === 'ENTREPRISE';
    const texte = this.formulaire.controls.recherche.value.trim() || undefined;
    this.chargement.set(true);
    this.erreur.set(null);
    this.formulaire.controls.offerId.setValue('');
    this.offresApi
      .searchOffers(texte, undefined, entreprise ? (moi?.companyId ?? undefined) : undefined, undefined, undefined, 'OPEN', 0, TAILLE_PAGE)
      .subscribe({
        next: (r) => {
          const liste = r.content ?? [];
          // une entreprise ne propose que les offres qu'elle a publiées (règle du serveur)
          this.offres.set(entreprise ? liste.filter((o) => o.publisherId === moi?.id) : liste);
          this.total.set(Math.max(r.totalElements ?? 0, this.offres().length));
          this.chargement.set(false);
        },
        error: (e) => {
          this.erreur.set(messageErreur(e));
          this.chargement.set(false);
        },
      });
  }

  protected envoyer(): void {
    const v = this.formulaire.getRawValue();
    const offerId = this.offreId() ?? v.offerId;
    if (!offerId) {
      this.formulaire.controls.offerId.setErrors({ required: true });
      this.formulaire.markAllAsTouched();
      return;
    }
    this.envoi.set(true);
    this.erreur.set(null);
    this.propositions
      .createProposal({ offerId, studentId: this.etudiantId(), message: v.message.trim() || undefined })
      .subscribe({
        next: () => {
          this.envoi.set(false);
          this.ouvert.set(false);
          this.succes.set(true);
          this.formulaire.reset();
        },
        error: (e) => {
          this.envoi.set(false);
          this.erreur.set(
            messageErreur(e, {
              400: "Cette offre n'est plus ouverte aux propositions.",
              409: MESSAGES_409[e instanceof ErreurApi ? e.code : ''] ?? 'Cette proposition existe déjà.',
              403: 'Vous ne pouvez pas proposer cette offre.',
              404: 'Offre ou étudiant introuvable.',
            }),
          );
        },
      });
  }
}
