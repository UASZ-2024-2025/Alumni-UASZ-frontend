import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { iconePourUrl } from '../barre-laterale/barre-laterale';

/**
 * En-tête de page : l'icône de la page, son titre (h1), une phrase qui dit ce qu'on y fait,
 * des repères projetés (compteurs, offre concernée…) et les actions à droite.
 *   <app-entete-page titre="Promotions" description="Les promotions de l'université et leurs diplômés.">
 *     <p>3 promotion(s)</p>
 *     <app-bouton actions>Ajouter</app-bouton>
 *   </app-entete-page>
 * L'icône vient de l'entrée de menu correspondant à l'adresse ; `icone` (tracé SVG 16x16) la remplace.
 */
@Component({
  selector: 'app-entete-page',
  template: `
    <header class="entete-page">
      <span class="pastille" aria-hidden="true">
        <svg viewBox="0 0 16 16"><path [attr.d]="trace()" /></svg>
      </span>
      <div class="texte">
        <h1>{{ titre() }}</h1>
        @if (description(); as d) { <p class="description">{{ d }}</p> }
        <div class="reperes"><ng-content /></div>
      </div>
      <div class="actions"><ng-content select="[actions]" /></div>
    </header>
  `,
  styles: `
    :host { display: block; margin-bottom: 1.5rem; }
    .entete-page {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px 20px;
      padding: 22px 24px;
      border: 1px solid var(--bd);
      border-radius: var(--rayon-xl);
      background:
        radial-gradient(60% 120% at 100% 0%, color-mix(in srgb, var(--g1) 80%, transparent), transparent 70%),
        linear-gradient(120deg, var(--sf) 40%, var(--g0));
      box-shadow: var(--ombre-carte);
      animation: apparition 0.5s var(--courbe) both;
    }
    /* Silhouette du campus, discrète, côté droit. */
    .entete-page::after {
      content: '';
      position: absolute;
      inset: auto -10px -6px auto;
      z-index: -1;
      width: min(340px, 45%);
      aspect-ratio: 320 / 120;
      background: var(--motif-campus) right bottom / contain no-repeat;
      opacity: 0.22;
      mask-image: linear-gradient(90deg, transparent, #000 40%);
    }
    .pastille {
      display: grid;
      place-items: center;
      flex: none;
      align-self: flex-start;
      width: 52px;
      height: 52px;
      border-radius: 16px;
      background: linear-gradient(145deg, var(--g7), var(--g8) 55%, var(--g9));
      box-shadow: 0 8px 18px -8px rgba(15, 58, 49, 0.55), inset 0 1px 0 rgb(255 255 255 / 18%);
    }
    .pastille svg { width: 24px; height: 24px; fill: none; stroke: var(--ac); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
    .texte { flex: 1 1 22rem; min-width: 0; }
    h1 { margin: 0; color: var(--g9); font: 400 clamp(1.6rem, 2.4vw, 2rem) / 1.1 var(--police-titre); letter-spacing: -0.01em; }
    .description { max-width: 62ch; margin: 6px 0 0; color: var(--discret); font-size: var(--t-m); line-height: 1.55; }
    /* Repères projetés (compteurs, offre concernée…) : des pastilles. */
    .reperes { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .reperes:not(:has(*)) { display: none; }
    :host ::ng-deep .reperes > p {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      padding: 4px 12px;
      border-radius: var(--rayon-pilule);
      background: var(--sf);
      box-shadow: inset 0 0 0 1px var(--bd);
      color: var(--g6);
      font-size: var(--t-s);
      font-weight: 600;
    }
    .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; }
    .actions:empty { display: none; }
    @media (max-width: 600px) {
      .entete-page { padding: 18px 16px; gap: 12px 14px; }
      .pastille { width: 42px; height: 42px; border-radius: 13px; }
      .pastille svg { width: 20px; height: 20px; }
      .actions { width: 100%; }
      :host ::ng-deep .actions > app-bouton { flex: 1 1 auto; display: block; }
      :host ::ng-deep .actions .btn { width: 100%; }
    }
    @media (prefers-reduced-motion: reduce) { .entete-page { animation: none; } }
  `,
})
export class EntetePage {
  private readonly router = inject(Router);
  readonly titre = input.required<string>();
  /** Ce que la page permet de faire, en une phrase. */
  readonly description = input<string>();
  /** Tracé SVG (viewBox 16x16) qui remplace l'icône déduite de l'adresse. */
  readonly icone = input<string>();
  protected readonly trace = computed(() => this.icone() ?? iconePourUrl(this.router.url));
}
