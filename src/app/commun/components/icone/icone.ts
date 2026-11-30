import { Component, input } from '@angular/core';

/**
 * Icône au trait (viewBox 16×16), décorative : <app-icone trace="M2 8h12" />.
 * Prend la couleur du texte ; la taille se règle avec width/height sur l'hôte (14 px par défaut).
 */
@Component({
  selector: 'app-icone',
  template: '<svg viewBox="0 0 16 16"><path [attr.d]="trace()" /></svg>',
  styles: `
    :host { display: inline-flex; flex: none; width: 14px; height: 14px; }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
  `,
  host: { 'aria-hidden': 'true' },
})
export class Icone {
  readonly trace = input.required<string>();
}
