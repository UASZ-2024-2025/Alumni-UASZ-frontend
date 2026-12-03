import { Component, computed, input } from '@angular/core';

/** Demi-jauge d'un taux en pourcentage ; sans taux, jauge vide et tiret. */
@Component({
  selector: 'app-jauge-insertion',
  template: `
    <div class="jauge" role="img" [attr.aria-label]="libelle()">
      <div class="arc" [style.background]="fond()"><div class="trou"></div></div>
      <span class="valeur" [class.inactif]="taux() === undefined">{{ taux() ?? '—' }} %</span>
    </div>
  `,
  styles: `
    :host { display: block; }
    .jauge { position: relative; width: 220px; height: 110px; margin: 8px auto 0; overflow: hidden; }
    .arc { display: grid; place-items: center; width: 220px; height: 220px; border-radius: 50%; }
    .trou { width: 170px; height: 170px; border-radius: 50%; background: var(--sf); }
    .valeur { position: absolute; inset: auto 0 0; font: 400 2.5rem/1 var(--police-titre); text-align: center; }
    .inactif { color: var(--discret); }
  `,
})
export class JaugeInsertion {
  /** pourcentage 0-100 */
  readonly taux = input<number>();
  protected readonly libelle = computed(() => (this.taux() === undefined ? "Taux d'insertion indisponible" : `Taux d'insertion : ${this.taux()} %`));
  /** conic-gradient sur la moitié haute (de -90° à +90°) */
  protected readonly fond = computed(() => {
    const fin = (this.taux() ?? 0) / 2;
    return `conic-gradient(from -90deg, var(--g7) 0 ${fin}%, var(--gris-pale) ${fin}% 50%, transparent 50% 100%)`;
  });
}
