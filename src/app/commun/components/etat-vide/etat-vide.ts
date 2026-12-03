import { Component, input } from '@angular/core';

/** Message affiché quand une liste est vide : <app-etat-vide titre="Aucun résultat">…</app-etat-vide> */
@Component({
  selector: 'app-etat-vide',
  template: '<div class="vide"><b>{{ titre() }}</b><ng-content /></div>',
  styles: `
    .vide { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 28px 16px; border: 1px dashed var(--bord-pointille); border-radius: var(--rayon-m); background: var(--fond-doux); color: var(--discret); font-size: var(--t-s); text-align: center; }
    b { color: var(--tx); font-weight: 800; }
  `,
})
export class EtatVide {
  readonly titre = input.required<string>();
}
