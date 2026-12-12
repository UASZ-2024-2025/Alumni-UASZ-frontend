import { Component, input } from '@angular/core';

/**
 * Indicateur de chargement, une toque lancée : <app-spinner libelle="Chargement des utilisateurs…" />
 * `compact` : petite roue en ligne, à côté d'un champ ou dans un panneau étroit, sans faire sauter la mise en page.
 */
@Component({
  selector: 'app-spinner',
  template: `
    <div class="spinner" [class.compact]="compact()" role="status">
      @if (compact()) {
        <span class="roue" aria-hidden="true"></span>
      } @else {
      <svg class="toque" viewBox="0 0 64 56" aria-hidden="true">
        <path class="plateau" d="M32 8 4 20l28 12 28-12z" />
        <path class="calotte" d="M16 27v12c0 4 7 8 16 8s16-4 16-8V27l-16 7z" />
        <path class="cordon" d="M52 23v16" />
        <circle class="gland" cx="52" cy="41" r="3.5" />
      </svg>
      <span class="ombre" aria-hidden="true"></span>
      }
      {{ libelle() }}
    </div>
  `,
  styles: `
    .spinner { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 1.5rem 1rem; color: var(--mu); text-align: center; }
    .compact { flex-direction: row; gap: 10px; padding: .5rem 0; text-align: start; }
    .roue { width: 18px; height: 18px; flex: none; border: 3px solid var(--g1); border-top-color: var(--g8); border-radius: 50%; animation: tour 0.8s linear infinite; }
    @keyframes tour { to { transform: rotate(360deg); } }
    .toque { width: 48px; height: 42px; overflow: visible; animation: lancer 1.4s cubic-bezier(0.4, 0, 0.3, 1) infinite; }
    .plateau { fill: var(--g8); }
    .calotte { fill: var(--g7); }
    .cordon { fill: none; stroke: var(--or); stroke-width: 2.5; }
    .gland { fill: var(--or); }
    .ombre { width: 30px; height: 5px; margin-bottom: 4px; border-radius: 50%; background: var(--g9); opacity: 0.14; animation: ombre 1.4s ease-in-out infinite; }
    @keyframes lancer { 0%, 100% { transform: translateY(4px); } 50% { transform: translateY(-12px) rotate(-14deg); } }
    @keyframes ombre { 50% { transform: scale(0.55); opacity: 0.07; } }
    @media (prefers-reduced-motion: reduce) { .toque, .ombre { animation: none; } .roue { animation-duration: 2.5s; } }
  `,
})
export class Spinner {
  readonly libelle = input('Chargement…');
  readonly compact = input(false);
}
