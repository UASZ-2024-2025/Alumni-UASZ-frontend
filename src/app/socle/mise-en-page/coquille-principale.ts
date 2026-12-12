import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { BarreLaterale, ICONE_ACCUEIL, iconeMenu } from '../../commun/components/barre-laterale/barre-laterale';
import { EnteteApplication } from '../../commun/components/entete-application/entete-application';
import { DialogueConfirmation } from '../../commun/components/dialogue-confirmation/dialogue-confirmation';
import { Toasts } from '../../commun/components/toasts/toasts';
import { PiedDePage } from '../../commun/components/pied-de-page/pied-de-page';
import { AuthentificationService } from '../authentification/services/authentification.service';
import { ClocheNotifications } from '../notifications/cloche-notifications';
import { MENUS, PROFILS } from './menus.config';
import { PhotoProfil } from './photo-profil';
import { libelleRole } from '../../commun/utilitaires/libelles';

@Component({
  selector: 'app-coquille-principale',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BarreLaterale, EnteteApplication, PiedDePage, Toasts, DialogueConfirmation, ClocheNotifications],
  template: `
    <div class="cadre">
      <div class="lateral" [class.ouvert]="menuOuvert()" (click)="menuOuvert.set(false)">
        <app-barre-laterale [elements]="menu()" [nom]="nomComplet()" [photo]="photo.adresse()" [role]="libelleRole()" (deconnexion)="auth.deconnecter()" (click)="$event.stopPropagation()" />
      </div>
      <div class="voile" [class.ouvert]="menuOuvert()" (click)="menuOuvert.set(false)"></div>
      <div class="colonne">
        <app-entete-application [nom]="nomComplet()" [photo]="photo.adresse()" [role]="libelleRole()" [lienProfil]="lienProfil()" (menu)="menuOuvert.set(true)"><app-cloche-notifications /></app-entete-application>
        <main class="contenu"><router-outlet /></main>
        <app-pied-de-page />
      </div>
    </div>
    <!-- Mobile : onglets du bas, comme les applications de réseau social -->
    <nav class="onglets-mobile" aria-label="Navigation rapide">
      <a routerLink="/" routerLinkActive="actif" [routerLinkActiveOptions]="{ exact: true }">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="iconeAccueil" /></svg><span>Accueil</span>
      </a>
      @for (e of raccourcis(); track e.chemin) {
        <a [routerLink]="e.chemin" routerLinkActive="actif">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="icone(e.chemin)" /></svg><span>{{ e.court ?? e.libelle }}</span>
        </a>
      }
      <button type="button" (click)="menuOuvert.set(true)" [attr.aria-expanded]="menuOuvert()">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11" /></svg><span>Menu</span>
      </button>
    </nav>
    <app-toasts />
    <app-dialogue-confirmation />
  `,
  styles: `
    /* Sur grand écran, toute l'application (barre latérale comprise) est centrée ; le vide se répartit à gauche et à droite. */
    :host { display: block; background: var(--fond-ecran); }
    .cadre {
      display: grid; grid-template-columns: 264px minmax(0, 1fr); height: 100dvh;
      max-width: var(--largeur-app); margin-inline: auto; background: var(--g0);
      box-shadow: 0 0 0 1px var(--bd), 0 0 40px rgba(15, 58, 49, 0.08);
    }
    .lateral { height: 100dvh; overflow: hidden; }
    .colonne { display: flex; flex-direction: column; height: 100dvh; min-width: 0; }
    .contenu { flex: 1; overflow-y: auto; padding: 28px var(--marge-page) 56px; }
    .voile { display: none; }
    .onglets-mobile { display: none; }
    @media (max-width: 800px) {
      .cadre { grid-template-columns: minmax(0, 1fr); box-shadow: none; }
      .lateral { position: fixed; inset: 0 auto 0 0; z-index: 20; width: 280px; max-width: 85vw; transform: translateX(-100%); transition: transform 0.2s ease; }
      .lateral.ouvert { transform: none; box-shadow: 0 0 40px rgba(0, 0, 0, 0.3); }
      .voile.ouvert { display: block; position: fixed; inset: 0; z-index: 10; background: var(--voile); }
      .contenu { padding: 16px 14px calc(76px + env(safe-area-inset-bottom)); }
      app-pied-de-page { display: none; }
      .onglets-mobile {
        position: fixed; inset: auto 0 0; z-index: 9; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;
        padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
        border-top: 1px solid color-mix(in srgb, var(--bd) 80%, transparent);
        background: color-mix(in srgb, var(--sf) 88%, transparent); backdrop-filter: saturate(1.4) blur(14px);
      }
      .onglets-mobile a, .onglets-mobile button {
        position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0;
        padding: 6px 2px; border: 0; border-radius: var(--rayon); background: none; color: var(--discret);
        font: 600 10.5px/1.2 var(--police); text-decoration: none; cursor: pointer;
      }
      .onglets-mobile span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .onglets-mobile svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; transition: transform var(--duree) var(--courbe); }
      .onglets-mobile .actif { color: var(--g8); }
      .onglets-mobile .actif svg { transform: translateY(-1px); stroke-width: 1.8; }
      .onglets-mobile .actif::before { content: ''; position: absolute; top: -6px; width: 24px; height: 3px; border-radius: 0 0 3px 3px; background: var(--g7); }
    }
  `,
})
export class CoquillePrincipale {
  protected readonly menuOuvert = signal(false);
  protected readonly auth = inject(AuthentificationService);
  protected readonly photo = inject(PhotoProfil);

  private readonly idAlumni = computed(() => (this.auth.role() === 'ALUMNI' ? (this.auth.utilisateur()?.id ?? null) : null));

  constructor() {
    effect(() => {
      const id = this.idAlumni();
      untracked(() => this.photo.charger(id));
    });
    // Sur mobile, le tiroir se referme dès qu'une navigation aboutit.
    inject(Router).events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.menuOuvert.set(false));
  }

  protected readonly menu = computed(() => {
    const role = this.auth.role();
    return role ? (MENUS[role] ?? []) : [];
  });
  /** Les trois premières entrées du menu, en accès direct sur mobile. */
  protected readonly raccourcis = computed(() => this.menu().slice(0, 3));
  protected readonly iconeAccueil = ICONE_ACCUEIL;
  protected icone(chemin: string): string {
    return iconeMenu(chemin);
  }
  protected readonly lienProfil = computed(() => {
    const role = this.auth.role();
    return role ? PROFILS[role] : null;
  });
  protected readonly libelleRole = computed(() => libelleRole(this.auth.role()));
  protected readonly nomComplet = computed(() => {
    const u = this.auth.utilisateur();
    return u ? `${u.firstName} ${u.lastName}` : '';
  });
}
