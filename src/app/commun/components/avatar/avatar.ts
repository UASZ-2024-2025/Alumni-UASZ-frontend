import { Component, computed, input } from '@angular/core';

/** Paires fond / texte de la charte, toutes au contraste AA. */
const TEINTES: readonly (readonly [string, string])[] = [
  ['var(--g1)', 'var(--g6)'],
  ['var(--ac-pale)', 'var(--ac-encre)'],
  ['var(--or-pale)', 'var(--wa)'],
  ['var(--g8-pale)', 'var(--g8)'],
  ['var(--bleu-pale)', 'var(--cv-bleu)'],
  ['var(--erreur-fond)', 'var(--dg)'],
];

/** Pastille d'initiales, ou photo si elle est fournie : <app-avatar nom="Awa Diop" [photo]="adresse" /> */
@Component({
  selector: 'app-avatar',
  template: '@if (photo()) { <img [src]="photo()" alt="" /> } @else { {{ initiales() }} }',
  styles: `
    :host {
      display: inline-grid; place-items: center; flex: none; width: 2.5rem; aspect-ratio: 1; border-radius: 50%;
      background: var(--avatar-fond, var(--g1)); color: var(--avatar-encre, var(--g8));
      font-size: 0.875rem; font-weight: 800; letter-spacing: 0.02em; user-select: none; overflow: hidden;
    }
    img { width: 100%; height: 100%; object-fit: cover; }
  `,
  host: {
    'aria-hidden': 'true',
    '[style.--avatar-fond]': 'teinte()[0]',
    '[style.--avatar-encre]': 'teinte()[1]',
  },
})
export class Avatar {
  readonly nom = input('');
  readonly photo = input('');
  /** Teinte stable par personne (comme sur les messageries) : même nom, même couleur. */
  protected readonly teinte = computed(() => {
    let h = 0;
    for (const c of this.nom()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return TEINTES[h % TEINTES.length];
  });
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
