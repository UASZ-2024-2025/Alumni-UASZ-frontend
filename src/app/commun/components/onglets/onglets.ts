import { Component, input, model } from '@angular/core';

export interface Onglet { cle: string; libelle: string; }

/**
 * Onglets génériques ; le contenu est affiché par le parent selon `actif`.
 *   <app-onglets [onglets]="onglets" [(actif)]="onglet" />
 *   @if (onglet() === 'profil') { … }
 */
@Component({
  selector: 'app-onglets',
  templateUrl: './onglets.html',
  styles: `
    :host { display: block; margin-bottom: 16px; }
    .onglets { display: inline-flex; gap: 4px; max-width: 100%; padding: 4px; border-radius: var(--rayon-m); background: var(--fond-segment); overflow-x: auto; }
    button { padding: 8px 16px; border: 0; border-radius: 9px; background: none; color: var(--mu); font: 700 var(--t-s) var(--police); cursor: pointer; white-space: nowrap; }
    button:hover { color: var(--g8); }
    button[aria-selected='true'] { background: var(--sf); color: var(--g8); box-shadow: var(--ombre-legere); }
    button:focus-visible { outline: 2px solid var(--g7); outline-offset: -2px; }
  `,
})
export class Onglets {
  readonly onglets = input.required<Onglet[]>();
  readonly actif = model.required<string>();

  /** Flèches gauche et droite pour passer d'un onglet à l'autre. */
  protected naviguer(evenement: KeyboardEvent, index: number): void {
    const decalage = evenement.key === 'ArrowRight' ? 1 : evenement.key === 'ArrowLeft' ? -1 : 0;
    if (!decalage) return;
    const liste = this.onglets();
    const suivant = liste[(index + decalage + liste.length) % liste.length];
    this.actif.set(suivant.cle);
    (evenement.currentTarget as HTMLElement).parentElement
      ?.querySelectorAll('button')[liste.indexOf(suivant)]
      ?.focus();
  }
}
