import { Component, input } from '@angular/core';
import { Illustration, SceneIllustration } from '../illustration/illustration';

/**
 * Message affiché quand une liste est vide, avec une illustration animée :
 * <app-etat-vide titre="Aucun résultat" scene="recherche">…</app-etat-vide>
 * Un élément marqué `action` devient le prochain pas proposé : <app-bouton action [lien]="'/offres-emploi'">Voir les offres</app-bouton>
 * « compact » réduit l'illustration (menus, panneaux étroits).
 */
@Component({
  selector: 'app-etat-vide',
  imports: [Illustration],
  host: { '[class.compact]': 'compact()' },
  template: `
    <div class="vide">
      <app-illustration [scene]="scene()" />
      <b>{{ titre() }}</b>
      <span class="texte"><ng-content /></span>
      <div class="action"><ng-content select="[action]" /></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .vide {
      display: flex; flex-direction: column; align-items: center; gap: 6px;
      padding: 28px 20px 32px; border-radius: var(--rayon-l); text-align: center;
      background: radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--g1) 55%, var(--sf)), var(--sf) 70%);
      border: 1px solid var(--bd); color: var(--discret); font-size: var(--t-m);
      animation: apparition 0.5s var(--courbe) both;
    }
    app-illustration { width: 168px; margin-bottom: 6px; }
    b { color: var(--g9); font-size: var(--t-base); font-weight: 800; letter-spacing: -0.01em; }
    .texte { max-width: 42ch; line-height: 1.55; }
    .texte:empty { display: none; }
    .action { margin-top: 10px; }
    .action:empty { display: none; }
    :host(.compact) .vide { padding: 18px 14px; border: 0; background: none; }
    :host(.compact) app-illustration { width: 112px; }
  `,
})
export class EtatVide {
  readonly titre = input.required<string>();
  readonly scene = input<SceneIllustration>('vide');
  readonly compact = input(false);
}
