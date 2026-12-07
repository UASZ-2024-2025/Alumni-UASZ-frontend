import { Component, computed, input } from '@angular/core';

/** Pastille d'initiales : <app-avatar nom="Awa Diop" /> */
@Component({
  selector: 'app-avatar',
  template: '{{ initiales() }}',
  styles: `
    :host { display: inline-grid; place-items: center; flex: none; width: 2.5rem; aspect-ratio: 1; border-radius: 50%; background: var(--g1); color: var(--g8); font-size: 0.875rem; font-weight: 700; }
  `,
  host: { 'aria-hidden': 'true' },
})
export class Avatar {
  readonly nom = input('');
  protected readonly initiales = computed(() =>
    // première lettre de chaque mot : « (Awa) D. Diop » ou « 2024 Diop » ne donnent ni « ( » ni « 2 » (ALUM-271)
    this.nom()
      .split(/\s+/)
      .map((m) => m.match(/\p{L}/u)?.[0] ?? '')
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toLocaleUpperCase('fr') || '?',
  );
}
