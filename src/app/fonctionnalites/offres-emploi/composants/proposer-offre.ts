import { Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { OffersService } from '../../../api/generes/offres-emploi/api/offers.service';
import { ProposalsService } from '../../../api/generes/offres-emploi/api/proposals.service';
import { JobOffer } from '../../../api/generes/offres-emploi/model/jobOffer';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { Champ, OptionChamp } from '../../../commun/components/champ/champ';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';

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
          @if (chargement()) {
            <p>Chargement des offres…</p>
          } @else if (offres().length === 0) {
            <p class="vide">Aucune offre ouverte à proposer pour le moment.</p>
          } @else {
            <app-champ libelle="Offre" type="select" [options]="optionsOffres()" formControlName="offerId"
              [erreur]="formulaire.controls.offerId.touched && formulaire.controls.offerId.invalid ? 'Choisissez une offre.' : null" />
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
  protected readonly optionsOffres = computed<OptionChamp[]>(() => [
    { valeur: '', libelle: 'Choisir une offre…' },
    ...this.offres().map((o) => ({ valeur: o.id ?? '', libelle: `${o.title ?? 'Offre'} · ${o.companyName ?? ''}` })),
  ]);

  protected readonly formulaire = this.fb.nonNullable.group({
    offerId: [''],
    message: ['', Validators.maxLength(2000)],
  });

  protected ouvrir(): void {
    this.succes.set(false);
    this.erreur.set(null);
    this.ouvert.set(true);
    if (this.offreId() || this.offres().length) return;
    const moi = this.auth.utilisateur();
    const entreprise = this.auth.role() === 'ENTREPRISE';
    this.chargement.set(true);
    this.offresApi
      .searchOffers(undefined, undefined, entreprise ? (moi?.companyId ?? undefined) : undefined, undefined, undefined, 'OPEN', 0, 100)
      .subscribe({
        next: (r) => {
          const liste = r.content ?? [];
          // une entreprise ne propose que les offres qu'elle a publiées (règle du serveur)
          this.offres.set(entreprise ? liste.filter((o) => o.publisherId === moi?.id) : liste);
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
              403: 'Vous ne pouvez pas proposer cette offre.',
              404: 'Offre ou étudiant introuvable.',
            }),
          );
        },
      });
  }
}
