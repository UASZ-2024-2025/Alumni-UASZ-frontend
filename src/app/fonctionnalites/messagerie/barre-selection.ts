import { Component, input, output } from '@angular/core';

/**
 * Barre d'un message sélectionné par appui long, à la place de l'en-tête du fil comme sur WhatsApp :
 * fermer, puis Copier, Modifier et Supprimer selon ce que permet le message.
 *   <app-barre-selection [modifiable]="…" [supprimable]="…" (copier)="…" (modifier)="…" (supprimer)="…" (fermer)="…" />
 */
@Component({
  selector: 'app-barre-selection',
  template: `
    <div class="barre" role="toolbar" aria-label="Message sélectionné">
      <button type="button" aria-label="Fermer" title="Fermer" (click)="fermer.emit()">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
      <span class="titre">1 message</span>
      @if (copiable()) {
        <button type="button" aria-label="Copier" title="Copier" (click)="copier.emit()">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5h7v8h-7zM3.5 10.5v-8h7" /></svg>
        </button>
      }
      @if (modifiable()) {
        <button type="button" aria-label="Modifier" title="Modifier" (click)="modifier.emit()">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z" /></svg>
        </button>
      }
      @if (supprimable()) {
        <button type="button" aria-label="Supprimer" title="Supprimer" (click)="supprimer.emit()">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4h10M6 4V2.5h4V4M4.5 4l.7 9.5h5.6l.7-9.5" /></svg>
        </button>
      }
    </div>
  `,
  styles: `
    :host { position: absolute; z-index: 15; top: 0; left: 0; right: 0; }
    .barre {
      display: flex; align-items: center; gap: 4px; min-height: 64px; box-sizing: border-box; padding: 8px 10px;
      border-bottom: 1px solid var(--bd); background: var(--g8); color: #fff; animation: apparition .12s ease-out;
    }
    .titre { flex: 1; margin-left: 6px; font-weight: 700; }
    button {
      display: grid; place-items: center; flex: none; width: 44px; height: 44px; border: 0; border-radius: 50%;
      background: none; color: inherit; cursor: pointer;
    }
    button:hover, button:focus-visible { background: rgb(255 255 255 / 14%); outline: none; }
    svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    @keyframes apparition { from { opacity: 0; } }
  `,
})
export class BarreSelection {
  readonly copiable = input(true);
  readonly modifiable = input(false);
  readonly supprimable = input(false);
  readonly copier = output<void>();
  readonly modifier = output<void>();
  readonly supprimer = output<void>();
  readonly fermer = output<void>();
}
