import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationsService } from '../../api/generes/notifications-messagerie/api/notifications.service';
import { Alerte } from '../../commun/components/alerte/alerte';
import { Bouton } from '../../commun/components/bouton/bouton';
import { Carte } from '../../commun/components/carte/carte';
import { CarteStat } from '../../commun/components/carte-stat/carte-stat';
import { EntetePage } from '../../commun/components/entete-page/entete-page';
import { Spinner } from '../../commun/components/spinner/spinner';
import { messageErreur } from '../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../socle/authentification/services/authentification.service';

/** Page d'accueil de l'enseignant (ALUM-240) : salutation, notifications et raccourcis. */
@Component({
  selector: 'app-accueil-enseignant',
  imports: [RouterLink, Alerte, Bouton, Carte, CarteStat, EntetePage, Spinner],
  template: `
    <app-entete-page [titre]="salutation()">
      <p class="intro">Consultez l’annuaire et échangez avec les étudiants et les Alumni.</p>
    </app-entete-page>

    @if (chargement()) {
      <app-spinner libelle="Chargement de votre activité…" />
    } @else {
      @if (erreur(); as message) {
        <app-alerte>
          {{ message }}
          <app-bouton variante="secondaire" [petit]="true" (clic)="charger()">Réessayer</app-bouton>
        </app-alerte>
      } @else {
        <div class="chiffres">
          <app-carte-stat libelle="Notifications non lues" [valeur]="nonLues()" />
        </div>
      }

      <app-carte titre="Raccourcis">
        <ul class="raccourcis">
          <li><a class="btn btn--auto btn--secondaire" routerLink="/annuaire">Consulter l’annuaire</a></li>
          <li><a class="btn btn--auto btn--secondaire" routerLink="/statistiques">Statistiques</a></li>
          <li><a class="btn btn--auto btn--secondaire" routerLink="/promotions">Promotions</a></li>
        </ul>
      </app-carte>
    }
  `,
  styles: `
    .intro { margin: .25rem 0 0; color: var(--mu); }
    .chiffres { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr)); gap: 10px; margin-bottom: 14px; }
    app-alerte, app-carte { display: block; margin-bottom: 14px; }
    .raccourcis { display: flex; flex-wrap: wrap; gap: 10px; margin: 0; padding: 0; list-style: none; }
  `,
})
export class AccueilEnseignant implements OnInit {
  private readonly auth = inject(AuthentificationService);
  private readonly notifications = inject(NotificationsService);

  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);
  protected readonly nonLues = signal<number | undefined>(undefined);

  protected readonly salutation = computed(() => {
    const prenom = this.auth.utilisateur()?.firstName?.trim();
    return prenom ? `Bonjour ${prenom}` : 'Bonjour';
  });

  ngOnInit(): void {
    this.charger();
  }

  protected charger(): void {
    this.erreur.set(null);
    this.chargement.set(true);
    this.notifications.getUnreadNotificationCount().subscribe({
      next: (r) => {
        this.nonLues.set(r.unreadCount ?? 0);
        this.chargement.set(false);
      },
      error: (e) => {
        this.erreur.set(messageErreur(e));
        this.chargement.set(false);
      },
    });
  }
}
