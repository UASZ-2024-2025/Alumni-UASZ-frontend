import { Component, ElementRef, forwardRef, input, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Sélection d'un fichier (CV, photo…). La valeur du formulaire est un `File` ou `null`.
 * Un fichier trop gros est refusé avec un message ; la validation finale reste côté back.
 *   <app-champ-fichier libelle="CV (PDF)" accept="application/pdf" [tailleMaxMo]="5" formControlName="cv" />
 */
@Component({
  selector: 'app-champ-fichier',
  template: `
    <div class="champ">
      <label [attr.for]="id">{{ libelle() }}</label>
      <input #champ [id]="id" type="file" [accept]="accept()" [disabled]="desactive()" [attr.aria-invalid]="erreur() ? true : null"
        [attr.aria-describedby]="erreur() ? id + '-err' : null" (change)="choisir($any($event.target))" (blur)="contact()" />
      @if (erreur(); as message) {
        <span class="erreur" [id]="id + '-err'">{{ message }}</span>
      }
    </div>
  `,
  styles: `
    .champ { display: flex; flex-direction: column; gap: 0.3rem; }
    label { font-size: 0.8125rem; font-weight: 600; }
    .erreur { color: var(--dg); font-size: 0.8125rem; }
    /* Le bouton natif du navigateur prend l'allure des boutons de l'application. */
    input {
      max-width: 100%;
      padding: 6px;
      border: 1.5px dashed var(--bord-pointille);
      border-radius: var(--rayon-m);
      background: var(--fond-doux);
      color: var(--mu);
      font: var(--t-s) var(--police);
      cursor: pointer;
      transition: border-color var(--duree);
    }
    input:hover:not(:disabled) { border-color: var(--g7); }
    input:disabled { cursor: not-allowed; opacity: 0.6; }
    input::file-selector-button {
      margin-right: 10px;
      padding: 7px 14px;
      border: 1px solid var(--bd);
      border-radius: var(--rayon-pilule);
      background: var(--sf);
      color: var(--g8);
      font: 700 var(--t-s) var(--police);
      cursor: pointer;
      box-shadow: var(--ombre-legere);
    }
  `,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ChampFichier), multi: true }],
})
export class ChampFichier implements ControlValueAccessor {
  private static prochainId = 0;

  readonly libelle = input.required<string>();
  readonly accept = input('');
  readonly tailleMaxMo = input(5);
  protected readonly id = `fichier-${ChampFichier.prochainId++}`;
  protected readonly erreur = signal<string | null>(null);
  protected readonly desactive = signal(false);
  private readonly champ = viewChild<ElementRef<HTMLInputElement>>('champ');
  private surChangement: (v: File | null) => void = () => undefined;
  protected contact: () => void = () => undefined;

  writeValue(v: File | null): void {
    if (v) return;
    this.erreur.set(null);
    // Vider l'input, sinon rechoisir le même fichier ne déclenche pas « change ».
    const champ = this.champ()?.nativeElement;
    if (champ) champ.value = '';
  }
  registerOnChange(fn: (v: File | null) => void): void { this.surChangement = fn; }
  registerOnTouched(fn: () => void): void { this.contact = fn; }
  setDisabledState(d: boolean): void { this.desactive.set(d); }

  protected choisir(champ: HTMLInputElement): void {
    const fichier = champ.files?.[0] ?? null;
    if (fichier && fichier.size > this.tailleMaxMo() * 1024 * 1024) {
      this.erreur.set(`Le fichier dépasse ${this.tailleMaxMo()} Mo.`);
      champ.value = '';
      this.surChangement(null);
      return;
    }
    this.erreur.set(null);
    this.surChangement(fichier);
  }
}
