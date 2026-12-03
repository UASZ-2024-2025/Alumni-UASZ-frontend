import { Component, input } from '@angular/core';

/**
 * Surface blanche de la maquette : <app-carte titre="Inscriptions" sousTitre="Par mois">…</app-carte>
 * Un élément marqué `action` se place à droite du titre : <app-carte titre="…"><a action>Tout voir</a>…</app-carte>
 */
@Component({
  selector: 'app-carte',
  templateUrl: './carte.html',
  styleUrl: './carte.scss',
})
export class Carte {
  readonly titre = input<string>();
  readonly sousTitre = input<string>();
}
