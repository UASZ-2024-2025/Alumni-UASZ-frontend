import { Component, input } from '@angular/core';
import { Icone } from '../icone/icone';

export interface CarteKpiDonnees {
  libelle: string;
  /** chiffre principal ; absent : tiret */
  valeur?: number;
  detail: string;
  icone: string;
  fond: string;
  encre: string;
  /** inscriptions des 30 derniers jours ; absent quand l'échantillon ne couvre pas tous les comptes */
  delta?: number;
  /** inscriptions des derniers mois (le dernier est le mois courant) ; absent dans le même cas */
  serie?: number[];
  couleurSerie: string;
}

/** Indicateur clé : pastille d'icône, libellé, nouveaux comptes du mois, chiffre et mini-histogramme. */
@Component({
  selector: 'app-carte-kpi',
  imports: [Icone],
  template: `
    @let k = donnees();
    <div class="tete">
      <span class="pastille" [style.background]="k.fond" [style.color]="k.encre"><app-icone [trace]="k.icone" /></span>
      <span class="libelle">{{ k.libelle }}</span>
      @if (k.delta) { <span class="delta" title="Nouveaux comptes sur 30 jours">+{{ k.delta }}</span> }
    </div>
    <div class="corps">
      <div class="valeur"><strong>{{ k.valeur ?? '—' }}</strong><span>{{ k.detail }}</span></div>
      @if (k.serie; as serie) {
        <div class="etincelle" aria-hidden="true">
          @for (v of serie; track $index; let dernier = $last) {
            <span [style.height.px]="hauteur(v, serie)" [style.background]="dernier ? k.couleurSerie : 'var(--bd)'"></span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 14px; padding: 20px; border: 1px solid var(--bd); border-radius: var(--rayon-l); background: var(--sf); }
    .tete { display: flex; align-items: center; gap: 10px; }
    .pastille { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: var(--rayon); }
    .libelle { color: var(--mu); font-size: var(--t-s); font-weight: 600; }
    .delta { margin-left: auto; padding: 3px 8px; border-radius: var(--rayon-pilule); background: var(--g1); color: var(--g6); font-size: 0.6875rem; font-weight: 700; }
    .corps { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
    .valeur { display: flex; flex-direction: column; gap: 2px; }
    strong { font-size: 2rem; font-weight: 800; line-height: 1; letter-spacing: -0.02em; }
    .valeur span { color: var(--discret); font-size: var(--t-xs); }
    .etincelle { display: flex; align-items: flex-end; gap: 3px; height: 36px; }
    .etincelle span { width: 6px; border-radius: 2px; }
  `,
})
export class CarteKpi {
  readonly donnees = input.required<CarteKpiDonnees>();

  /** 4 à 36 px, proportionnel au maximum de la série. */
  protected hauteur(v: number, serie: number[]): number {
    const max = Math.max(...serie);
    return max ? 4 + Math.round((v / max) * 32) : 4;
  }
}
