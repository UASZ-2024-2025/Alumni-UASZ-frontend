import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Illustration, SceneIllustration } from '../illustration/illustration';

/** Page d'erreur plein contenu (403, 404, 500) : <app-page-erreur code="404" titre="Page introuvable">message</app-page-erreur> */
@Component({
  selector: 'app-page-erreur',
  imports: [RouterLink, Illustration],
  template: `
    <section class="erreur">
      <app-illustration [scene]="scene()" />
      <p class="code">{{ code() }}</p>
      <h1>{{ titre() }}</h1>
      <p class="message"><ng-content /></p>
      <a class="btn btn--auto" routerLink="/">Retour à l'accueil</a>
    </section>
  `,
  styles: `
    .erreur {
      display: flex; flex-direction: column; align-items: center; gap: 10px;
      max-width: 520px; margin: clamp(16px, 6vh, 64px) auto 0; padding: 16px; text-align: center;
      animation: apparition 0.6s var(--courbe) both;
    }
    app-illustration { width: min(300px, 80vw); margin-bottom: 4px; }
    .code {
      margin: 0; padding: 4px 12px; border-radius: var(--rayon-pilule);
      background: var(--g1); color: var(--g6); font-size: var(--t-s); font-weight: 800; letter-spacing: 0.04em;
    }
    h1 { margin: 0; font: 400 clamp(1.9rem, 4vw, 2.6rem) / 1.1 var(--police-titre); color: var(--g9); }
    .message { margin: 0 0 10px; max-width: 40ch; color: var(--discret); font-size: var(--t-base); }
  `,
})
export class PageErreur {
  readonly code = input.required<string>();
  readonly titre = input.required<string>();
  /** Scène illustrée ; par défaut, déduite du code. */
  readonly illustration = input<SceneIllustration | null>(null);
  protected readonly scene = computed<SceneIllustration>(
    () => this.illustration() ?? (this.code() === '403' ? 'acces' : this.code() === '404' ? 'introuvable' : 'erreur'),
  );
}
