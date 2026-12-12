import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompaniesService } from '../../../api/generes/alumni/api/companies.service';
import { ReceivedRecommendation } from '../../../api/generes/alumni/model/receivedRecommendation';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { Carte } from '../../../commun/components/carte/carte';
import { EntetePage } from '../../../commun/components/entete-page/entete-page';
import { EtatVide } from '../../../commun/components/etat-vide/etat-vide';
import { Spinner } from '../../../commun/components/spinner/spinner';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';

/** Recommandations d'étudiants faites par des Alumni à l'entreprise connectée (ALUM-271). */
@Component({
  selector: 'app-recommandations-recues',
  imports: [DatePipe, RouterLink, Alerte, Bouton, Carte, EntetePage, EtatVide, Spinner],
  template: `
    <app-entete-page titre="Recommandations reçues" description="Des Alumni de l'UASZ vous recommandent ces étudiants pour vos recrutements." />

    @if (erreur(); as message) {
      <app-alerte>
        {{ message }}
        <app-bouton variante="secondaire" [petit]="true" (clic)="charger()">Réessayer</app-bouton>
      </app-alerte>
    }

    <div [attr.aria-busy]="chargement()">
      @if (chargement()) {
        <app-spinner libelle="Chargement des recommandations…" />
      } @else if (!erreur() && recommandations().length === 0) {
        <app-etat-vide scene="groupes" titre="Aucune recommandation pour le moment">
          Les étudiants que des Alumni vous recommandent apparaîtront ici.
        </app-etat-vide>
      } @else {
        <ul class="liste">
          @for (r of recommandations(); track r.id) {
            <li>
              <app-carte>
                <div class="reco">
                  <h2><a [routerLink]="['/annuaire', 'etudiants', r.studentId]">{{ r.studentName || 'Étudiant' }}</a></h2>
                  @if (r.studentSpecialty) { <p class="meta">{{ r.studentSpecialty }}</p> }
                  @if (r.comments) { <blockquote>« {{ r.comments }} »</blockquote> }
                  <p class="meta">
                    Recommandé par <strong>{{ r.recommenderName || 'un Alumni' }}</strong>
                    @if (r.createdAt) { le {{ r.createdAt | date: 'dd/MM/yyyy' }} }
                  </p>
                </div>
              </app-carte>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem; }
    .reco { display: grid; gap: 0.4rem; }
    h2 { margin: 0; font-size: 1.05rem; }
    .meta { margin: 0; color: var(--mu); }
    blockquote { margin: 0.25rem 0; padding-left: 0.75rem; border-left: 3px solid var(--bd); }
  `,
})
export class RecommandationsRecues {
  private readonly api = inject(CompaniesService);

  protected readonly recommandations = signal<ReceivedRecommendation[]>([]);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);

  constructor() {
    this.charger();
  }

  protected charger(): void {
    this.chargement.set(true);
    this.erreur.set(null);
    this.api.getMyCompanyRecommendations().subscribe({
      next: (liste) => {
        this.recommandations.set(liste);
        this.chargement.set(false);
      },
      error: (e) => {
        this.erreur.set(messageErreur(e, { 403: 'Page réservée aux comptes entreprise.' }));
        this.chargement.set(false);
      },
    });
  }
}
