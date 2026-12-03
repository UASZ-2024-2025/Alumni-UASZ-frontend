import { Component, computed, input } from '@angular/core';

export interface SegmentStatut { libelle: string; valeur: number; couleur: string; }

/** Barre empilée des statuts de compte et une case par statut (nombre et pourcentage). */
@Component({
  selector: 'app-repartition-statuts',
  template: `
    <div class="barre" aria-hidden="true">
      @for (s of lignes(); track s.libelle) { <span [style.width.%]="s.pourcentage" [style.background]="s.couleur"></span> }
    </div>
    <ul>
      @for (s of lignes(); track s.libelle) {
        <li>
          <span class="nom"><span class="point" [style.background]="s.couleur"></span>{{ s.libelle }}</span>
          <strong>{{ s.valeur }} <small>{{ s.pourcentage }} %</small></strong>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 18px; }
    .barre { display: flex; height: 12px; overflow: hidden; border-radius: 6px; background: var(--gris-pale); }
    ul { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0; padding: 0; list-style: none; }
    li { display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; border: 1px solid var(--bd); border-radius: var(--rayon-m); }
    .nom { display: flex; align-items: center; gap: 6px; color: var(--mu); font-size: var(--t-xs); }
    .point { width: 8px; height: 8px; border-radius: 50%; }
    strong { font-size: 1.375rem; font-weight: 800; }
    small { color: var(--discret); font-size: var(--t-xs); font-weight: 600; }
    @media (max-width: 600px) { ul { grid-template-columns: 1fr; } }
  `,
})
export class RepartitionStatuts {
  readonly segments = input.required<SegmentStatut[]>();
  protected readonly lignes = computed(() => {
    const total = this.segments().reduce((t, s) => t + s.valeur, 0);
    return this.segments().map((s) => ({ ...s, pourcentage: total ? Math.round((s.valeur / total) * 100) : 0 }));
  });
}
