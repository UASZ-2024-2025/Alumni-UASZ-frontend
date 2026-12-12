import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompaniesService } from '../../../api/generes/alumni/api/companies.service';
import { ReceivedRecommendation } from '../../../api/generes/alumni/model/receivedRecommendation';
import { Avatar } from '../../../commun/components/avatar/avatar';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { EntetePage } from '../../../commun/components/entete-page/entete-page';
import { EtatVide } from '../../../commun/components/etat-vide/etat-vide';
import { Spinner } from '../../../commun/components/spinner/spinner';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';

/** Recommandations d'étudiants faites par des Alumni à l'entreprise connectée (ALUM-271). */
@Component({
  selector: 'app-recommandations-recues',
  imports: [DatePipe, RouterLink, Avatar, Bouton, EntetePage, EtatVide, Spinner],
  template: `
    <app-entete-page titre="Recommandations reçues" description="Des Alumni de l'UASZ vous recommandent ces étudiants pour vos recrutements.">
      @if (!chargement() && !erreur() && recommandations().length) {
        <p aria-live="polite">{{ recommandations().length }} étudiant{{ recommandations().length > 1 ? 's recommandés' : ' recommandé' }}</p>
      }
    </app-entete-page>

    <div [attr.aria-busy]="chargement()">
      @if (chargement()) {
        <app-spinner libelle="Chargement des recommandations…" />
      } @else if (erreur(); as message) {
        <app-etat-vide scene="erreur" titre="Les recommandations n'ont pas pu être chargées">
          {{ message }}
          <app-bouton action variante="secondaire" (clic)="charger()">Réessayer</app-bouton>
        </app-etat-vide>
      } @else if (recommandations().length === 0) {
        <app-etat-vide scene="groupes" titre="Aucune recommandation pour le moment">
          Les étudiants que des Alumni vous recommandent apparaîtront ici.
        </app-etat-vide>
      } @else {
        <ul class="liste">
          @for (r of recommandations(); track r.id) {
            <li>
              <article class="reco">
                <header class="etudiant">
                  <app-avatar class="avatar" [nom]="r.studentName || 'Étudiant'" />
                  <div>
                    <h2><a [routerLink]="['/annuaire', 'etudiants', r.studentId]">{{ r.studentName || 'Étudiant' }}</a></h2>
                    @if (r.studentSpecialty) { <p class="meta">{{ r.studentSpecialty }}</p> }
                  </div>
                </header>
                @if (r.comments) {
                  <blockquote>
                    <svg class="guillemet" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 7H6a2 2 0 00-2 2v4h4v4H4M20 7h-4a2 2 0 00-2 2v4h4v4h-4" /></svg>
                    {{ r.comments }}
                  </blockquote>
                }
                <footer class="par">
                  <app-avatar class="mini" [nom]="r.recommenderName || 'Alumni'" />
                  <span>Recommandé par <strong>{{ r.recommenderName || 'un Alumni' }}</strong>
                    @if (r.createdAt) { <br /><small>le {{ r.createdAt | date: 'dd/MM/yyyy' }}</small> }
                  </span>
                  <app-bouton class="voir" variante="secondaire" [petit]="true" [lien]="['/annuaire', 'etudiants', r.studentId]">Voir la fiche</app-bouton>
                </footer>
              </article>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 16px; margin: 0; padding: 0; list-style: none; }
    .reco {
      position: relative; display: flex; flex-direction: column; gap: 14px; height: 100%; box-sizing: border-box;
      padding: 20px; border: 1px solid var(--bd); border-radius: var(--rayon-l); background: var(--sf); box-shadow: var(--ombre-carte);
      transition: box-shadow var(--duree) var(--courbe), transform var(--duree) var(--courbe);
      animation: apparition .45s var(--courbe) both;
    }
    .reco:hover { box-shadow: var(--ombre-survol); transform: translateY(-2px); }
    .etudiant { display: flex; align-items: center; gap: 12px; }
    .avatar { width: 52px; height: 52px; font-size: 1.05rem; box-shadow: 0 0 0 3px var(--sf), 0 0 0 5px var(--g1); }
    h2 { margin: 0; font: 700 1.0625rem/1.3 var(--police); }
    h2 a { color: var(--g9); text-decoration: none; }
    h2 a:hover { color: var(--g6); text-decoration: underline; }
    .meta { margin: 2px 0 0; color: var(--mu); font-size: var(--t-s); }
    blockquote { position: relative; margin: 0; padding: 14px 16px 14px 44px; border-radius: var(--rayon-m); background: var(--g0); color: var(--tx); line-height: 1.55; white-space: pre-line; }
    .guillemet { position: absolute; top: 14px; left: 14px; width: 20px; height: 20px; fill: none; stroke: var(--g7); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .par { display: flex; align-items: center; gap: 10px; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--ligne); color: var(--mu); font-size: var(--t-s); }
    .par strong { color: var(--tx); }
    .mini { width: 30px; height: 30px; font-size: 0.7rem; }
    .voir { margin-left: auto; }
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
