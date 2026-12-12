import { Component, input, OnInit, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { CaseACocher } from '../../../commun/components/case-a-cocher/case-a-cocher';
import { Champ } from '../../../commun/components/champ/champ';
import { ChampProfil, datesCoherentes } from '../modeles/sections';

export type Valeurs = Record<string, string | boolean | string[]>;

/** Formulaire décrit par une liste de champs : toutes les rubriques du profil s'en servent (ALUM-323). */
@Component({
  selector: 'app-formulaire-profil',
  imports: [ReactiveFormsModule, Alerte, Bouton, CaseACocher, Champ],
  template: `
    <form [formGroup]="formulaire" (ngSubmit)="envoyer()" novalidate>
      @if (erreur()) { <app-alerte>{{ erreur() }}</app-alerte> }
      @for (c of champs(); track c.nom) {
        @if (c.type === 'case') {
          <app-case-a-cocher [libelle]="c.libelle" [formControlName]="c.nom" />
        } @else {
          <app-champ [libelle]="c.libelle" [type]="c.type === 'mots' ? 'text' : (c.type ?? 'text')" [options]="c.options ?? []"
            [requis]="!!c.requis" [longueurMax]="c.max ?? null" [lignes]="5" [formControlName]="c.nom" [erreur]="messageDe(c)" />
        }
      }
      @if (formulaire.errors?.['datesIncoherentes']) { <app-alerte>La date de fin précède la date de début.</app-alerte> }
      <div class="actions">
        <app-bouton variante="secondaire" (clic)="annuler.emit()">Annuler</app-bouton>
        <app-bouton type="submit" [chargement]="envoi()">Enregistrer</app-bouton>
      </div>
    </form>
  `,
  styles: `
    form { display: grid; gap: .8rem; }
    .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .6rem; }
  `,
})
export class FormulaireProfil implements OnInit {
  readonly champs = input.required<ChampProfil[]>();
  readonly valeurs = input<object>({});
  readonly envoi = input(false);
  readonly erreur = input<string | null>(null);
  readonly valider = output<Valeurs>();
  readonly annuler = output<void>();

  formulaire = new FormGroup<Record<string, FormControl>>({});

  ngOnInit(): void {
    const valeurs = this.valeurs() as Record<string, unknown>;
    this.formulaire = new FormGroup(
      Object.fromEntries(this.champs().map((c) => [c.nom, new FormControl(saisie(c, valeurs[c.nom]), {
        nonNullable: true,
        validators: [
          ...(c.requis ? [Validators.required] : []),
          ...(c.type === 'url' ? [Validators.pattern(/^$|^https?:\/\/\S+$/i)] : []),
          ...(c.type === 'number' ? [Validators.min(1900), Validators.max(2100)] : []),
        ],
      })])),
      { validators: datesCoherentes },
    );
  }

  protected messageDe(c: ChampProfil): string | null {
    const champ = this.formulaire.controls[c.nom];
    if (!champ.touched || champ.valid) return null;
    if (champ.hasError('required')) return 'Ce champ est obligatoire.';
    if (c.type === 'url') return 'Saisissez une adresse commençant par http:// ou https://.';
    return 'Valeur invalide.';
  }

  protected envoyer(): void {
    if (this.formulaire.invalid) {
      this.formulaire.markAllAsTouched();
      return;
    }
    const brut = this.formulaire.getRawValue() as Record<string, unknown>;
    this.valider.emit(Object.fromEntries(this.champs().map((c) => {
      const v = brut[c.nom];
      if (c.type === 'case') return [c.nom, !!v];
      const texte = String(v ?? '').trim();
      return [c.nom, c.type === 'mots' ? texte.split(',').map((m) => m.trim()).filter(Boolean) : texte];
    })));
  }
}

function saisie(c: ChampProfil, v: unknown): string | boolean {
  if (c.type === 'case') return !!v;
  return Array.isArray(v) ? v.join(', ') : String(v ?? '');
}
