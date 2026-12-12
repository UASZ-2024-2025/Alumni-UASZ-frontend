import { Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { modelesDeLangue } from '../modeles/cv.modele';

/**
 * Choix du modèle de CV, avec une miniature par modèle (couleurs de la charte) :
 * <app-selecteur-modele-cv libelle="Modèle" formControlName="modele" />
 * La valeur est le code du modèle (MODELES_CV). Seuls les modèles de la langue du CV sont proposés (ALUM-272).
 * L'aperçu du CV se met à jour dès que la valeur change.
 */
@Component({
  selector: 'app-selecteur-modele-cv',
  template: `
    <fieldset [disabled]="desactive()">
      <legend>{{ libelle() }}</legend>
      <div class="choix">
        @for (m of modeles(); track m.code) {
          <label [class.actif]="m.code === valeur()" [style.--accent]="'var(' + m.accent + ')'">
            <input type="radio" [name]="nom" [value]="m.code" [checked]="m.code === valeur()" (change)="choisir(m.code)" (blur)="contact()" />
            <span class="mini" [class.pleine]="m.colonnePleine" [class.une-colonne]="m.langue === 'Anglais'" aria-hidden="true">
              <span class="colonne"></span>
              <span class="page"><i></i><i></i><i></i><i></i></span>
            </span>
            <span class="libelle">{{ m.libelle }}</span>
            <span class="description">{{ m.description }}</span>
          </label>
        }
      </div>
    </fieldset>
  `,
  styles: `
    fieldset { min-width: 0; margin: 0 0 1rem; padding: 0; border: 0; }
    legend { margin-bottom: 6px; padding: 0; font-size: var(--t-s); font-weight: 600; }
    .choix { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: 0.6rem; }
    label {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      padding: 0.5rem;
      border: 2px solid var(--bd);
      border-radius: var(--rayon);
      background: var(--sf);
      cursor: pointer;
    }
    label { transition: border-color var(--duree), background var(--duree); }
    label:hover { border-color: var(--g7); }
    label.actif { border-color: var(--g8); background: var(--g0); }
    /* Pastille de sélection, dessinée en SVG. */
    label.actif::after {
      content: '';
      position: absolute;
      top: 6px;
      right: 6px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--g8) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3.5 8.5l3 3 6-7'/%3E%3C/svg%3E") center / 12px no-repeat;
    }
    label:has(input:focus-visible) { outline: 2px solid var(--g8); outline-offset: 2px; }
    fieldset:disabled label { cursor: not-allowed; opacity: 0.6; }
    /* Le bouton radio couvre toute la carte : clic et clavier fonctionnent, sans être dessiné. */
    input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
    .mini {
      display: grid;
      grid-template-columns: 32% 1fr;
      width: 4.5rem;
      margin: 0 auto;
      aspect-ratio: 210 / 297;
      overflow: hidden;
      border: 1px solid var(--bd);
      background: var(--sf);
    }
    .colonne { background: var(--g0); }
    .pleine .colonne { background: var(--accent); }
    .une-colonne { grid-template-columns: 1fr; }
    .une-colonne .colonne { display: none; }
    .page { display: flex; flex-direction: column; gap: 0.2rem; padding: 0.3rem; }
    .page i { display: block; height: 3px; border-radius: 2px; background: var(--mu); opacity: 0.35; }
    .page i:first-child { width: 70%; height: 5px; background: var(--accent); opacity: 1; }
    .libelle { font-size: var(--t-s); font-weight: 600; }
    .description { color: var(--mu); font-size: var(--t-xs); }
  `,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelecteurModeleCv), multi: true }],
})
export class SelecteurModeleCv implements ControlValueAccessor {
  private static prochainNom = 0;

  readonly libelle = input.required<string>();
  readonly langue = input<string>('Français');
  protected readonly modeles = computed(() => modelesDeLangue(this.langue()));
  protected readonly nom = `modele-cv-${SelecteurModeleCv.prochainNom++}`;
  protected readonly valeur = signal('');
  protected readonly desactive = signal(false);
  private surChangement: (v: string) => void = () => undefined;
  protected contact: () => void = () => undefined;

  writeValue(v: string | null): void { this.valeur.set(v ?? ''); }
  registerOnChange(fn: (v: string) => void): void { this.surChangement = fn; }
  registerOnTouched(fn: () => void): void { this.contact = fn; }
  setDisabledState(d: boolean): void { this.desactive.set(d); }

  protected choisir(v: string): void {
    this.valeur.set(v);
    this.surChangement(v);
  }
}
