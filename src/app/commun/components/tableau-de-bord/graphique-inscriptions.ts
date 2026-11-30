import { Component, computed, input } from '@angular/core';
import { graduations, LIBELLES_PLURIEL, MoisInscriptions, ROLES_SUIVIS, teinteRole } from './calculs';

/** Histogramme empilé des inscriptions par mois et par rôle suivi, avec sa légende. */
@Component({
  selector: 'app-graphique-inscriptions',
  template: `
    <ul class="legende">
      @for (l of legende; track l.libelle) {
        <li><span class="carre" [style.background]="l.couleur"></span>{{ l.libelle }}</li>
      }
    </ul>
    <div class="histogramme" role="img" [attr.aria-label]="resume()">
      <div class="axe" aria-hidden="true">
        @for (g of echelle(); track $index) { <span>{{ g }}</span> }
      </div>
      <div class="zone">
        @for (m of colonnes(); track m.libelle) {
          <div class="mois" [title]="m.libelle + ' : ' + m.total">
            <div class="pile">
              @for (s of m.segments; track s.couleur) {
                <span [style.height.%]="s.hauteur" [style.background]="s.couleur"></span>
              }
            </div>
            <span class="libelle">{{ m.libelle }}</span>
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    .legende { display: flex; flex-wrap: wrap; gap: 16px; margin: 0; padding: 0; list-style: none; color: var(--mu); font-size: var(--t-xs); }
    .legende li { display: flex; align-items: center; gap: 6px; }
    .carre { width: 10px; height: 10px; border-radius: 3px; }
    .histogramme { display: flex; gap: 10px; padding-bottom: 22px; }
    .axe { display: flex; flex-direction: column; justify-content: space-between; height: 200px; margin-block: -6px; color: var(--discret); font-size: 0.6875rem; text-align: right; }
    .zone {
      flex: 1; display: flex; align-items: flex-end; gap: 10px; height: 200px; border-bottom: 1px solid var(--bd);
      background: repeating-linear-gradient(to top, transparent 0 calc(25% - 1px), var(--ligne) calc(25% - 1px) 25%);
    }
    .mois { position: relative; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; }
    .pile { display: flex; flex-direction: column; justify-content: flex-end; width: 100%; max-width: 28px; height: 100%; }
    .pile span:first-child { border-radius: 6px 6px 0 0; }
    .libelle { position: absolute; bottom: -20px; color: var(--discret); font-size: 0.6875rem; }
  `,
})
export class GraphiqueInscriptions {
  readonly mois = input.required<MoisInscriptions[]>();

  protected readonly legende = ROLES_SUIVIS.map((r) => ({ libelle: LIBELLES_PLURIEL[r], couleur: teinteRole(r).plein }));
  protected readonly echelle = computed(() => graduations(Math.max(1, ...this.mois().map((m) => m.total))));
  /** Segments du haut vers le bas : entreprises, étudiants, Alumni (comme la maquette). */
  protected readonly colonnes = computed(() => {
    const haut = this.echelle()[0];
    return this.mois().map((m) => ({
      libelle: m.libelle,
      total: m.total,
      segments: [...ROLES_SUIVIS].reverse().map((r) => ({ couleur: teinteRole(r).plein, hauteur: (m.parRole[r] / haut) * 100 })),
    }));
  });
  protected readonly resume = computed(() => 'Inscriptions par mois : ' + this.mois().map((m) => `${m.libelle} ${m.total}`).join(', '));
}
