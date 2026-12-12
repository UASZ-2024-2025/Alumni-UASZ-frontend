import { Component, computed, output, signal } from '@angular/core';
import { CATEGORIES_EMOJI, CategorieEmoji, CLE_RECENTS, MAX_RECENTS } from './emojis';

function lireRecents(): string[] {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE_RECENTS) ?? '[]');
    return Array.isArray(brut) ? brut.filter((e): e is string => typeof e === 'string').slice(0, MAX_RECENTS) : [];
  } catch {
    return [];
  }
}

/**
 * ALUM-260 : panneau d'émojis par catégories, comme WhatsApp (onglet « Récents » mémorisé dans le navigateur).
 * Le parent l'affiche et le place ; `choisi` émet l'émoji cliqué, `fermer` sur Échap.
 *   <app-selecteur-emoji (choisi)="inserer($event)" (fermer)="ouvert.set(false)" />
 */
/** Onglets de catégories dessinés au trait (comme les messageries), à la place d'émojis. */
const ICONES_CATEGORIES: Record<string, string> = {
  recents: 'M8 2.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM8 5v3l2 1.5',
  smileys: 'M8 2.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM6 6.5v.5M10 6.5v.5M5.5 9.5c.6 1 1.4 1.5 2.5 1.5s1.9-.5 2.5-1.5',
  gestes: 'M5.5 8V3.8a1 1 0 012 0V7.5M7.5 7V3a1 1 0 012 0v4M9.5 7V4a1 1 0 012 0v5c0 2.5-1.6 4.5-4 4.5-1.6 0-2.7-.8-3.4-2L2.6 8.4a1 1 0 011.6-1.1L5.5 9',
  coeurs: 'M8 13.5S2.5 10.4 2.5 6.4A2.9 2.9 0 018 4.7a2.9 2.9 0 015.5 1.7c0 4-5.5 7.1-5.5 7.1z',
  fete: 'M2.5 13.5l3.2-8.3 5.1 5.1zM9 2.5v1.5M12.5 4l-1 1M13.5 7.5H12M10.5 2.5l-.5 1',
  etudes: 'M8 3L1.5 6 8 9l6.5-3zM4 7.3v3c0 1 1.8 2.2 4 2.2s4-1.2 4-2.2v-3',
  nature: 'M8 14V7M8 9c-3 0-4.5-2-4.5-4.5C6.5 4.5 8 6 8 9zM8 8c0-3 1.5-5 4.5-5C12.5 6 11 8 8 8z',
  lieux: 'M8 14s4.5-4.1 4.5-7.5a4.5 4.5 0 00-9 0C3.5 9.9 8 14 8 14zM8 8a1.6 1.6 0 100-3.2A1.6 1.6 0 008 8z',
};

@Component({
  selector: 'app-selecteur-emoji',
  template: `
    <div class="panneau" role="dialog" aria-label="Émojis" (keydown.escape)="fermer.emit(); $event.stopPropagation()">
      <div class="onglets" role="tablist" aria-label="Catégories d'émojis">
        @for (c of categories(); track c.cle) {
          <button type="button" role="tab" class="onglet" [attr.aria-selected]="c.cle === active().cle"
            [attr.aria-label]="c.libelle" [title]="c.libelle" (click)="actif.set(c.cle)"><svg class="icone-cat" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="iconeCategorie(c.cle)" /></svg></button>
        }
      </div>
      <p class="titre">{{ active().libelle }}</p>
      <div class="grille" role="tabpanel" [attr.aria-label]="active().libelle">
        @for (e of active().emojis; track e) {
          <button type="button" class="emoji" [attr.aria-label]="e" (click)="choisir(e)">{{ e }}</button>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .icone-cat { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
    .panneau {
      display: flex; flex-direction: column; width: min(340px, calc(100vw - 24px)); height: 320px;
      border: 1px solid var(--bd); border-radius: var(--rayon-l); background: var(--sf); box-shadow: var(--ombre-flottante);
      overflow: hidden;
    }
    .onglets { display: flex; gap: 2px; padding: 6px 6px 0; border-bottom: 1px solid var(--bd); overflow-x: auto; }
    .onglet {
      flex: none; width: 36px; height: 34px; border: 0; border-bottom: 3px solid transparent; background: none;
      font-size: 1.15rem; line-height: 1; cursor: pointer; filter: grayscale(0.6); opacity: 0.75;
    }
    .onglet[aria-selected='true'] { border-bottom-color: var(--g8); filter: none; opacity: 1; }
    .onglet:hover { filter: none; opacity: 1; }
    .titre { margin: 8px 10px 4px; color: var(--mu); font-size: var(--t-xs); font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
    .grille {
      flex: 1; display: grid; grid-template-columns: repeat(auto-fill, minmax(36px, 1fr)); align-content: start;
      gap: 2px; padding: 0 6px 8px; overflow-y: auto;
    }
    .emoji {
      width: 100%; aspect-ratio: 1; border: 0; border-radius: var(--rayon-s); background: none;
      font-size: 1.45rem; line-height: 1; cursor: pointer;
      font-family: 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif;
    }
    .emoji:hover, .emoji:focus-visible { background: var(--g0); outline: none; }
    .onglet:focus-visible, .emoji:focus-visible { box-shadow: inset 0 0 0 2px var(--g8); }
  `,
})
export class SelecteurEmoji {
  protected iconeCategorie(cle: string): string {
    return ICONES_CATEGORIES[cle] ?? ICONES_CATEGORIES['smileys'];
  }
  readonly choisi = output<string>();
  readonly fermer = output<void>();

  private readonly recents = signal<string[]>(lireRecents());
  protected readonly categories = computed<CategorieEmoji[]>(() => {
    const recents = this.recents();
    return recents.length
      ? [{ cle: 'recents', libelle: 'Récents', icone: '', emojis: recents }, ...CATEGORIES_EMOJI]
      : [...CATEGORIES_EMOJI];
  });
  /** Ouvert sur « Récents » quand il y en a, sinon sur les smileys. */
  protected readonly actif = signal(this.recents().length ? 'recents' : 'smileys');
  protected readonly active = computed(() => this.categories().find((c) => c.cle === this.actif()) ?? this.categories()[0]);

  protected choisir(emoji: string): void {
    const recents = [emoji, ...this.recents().filter((e) => e !== emoji)].slice(0, MAX_RECENTS);
    // la catégorie affichée ne bouge pas pendant qu'on clique : « Récents » est mis à jour à la prochaine ouverture
    try {
      localStorage.setItem(CLE_RECENTS, JSON.stringify(recents));
    } catch {
      // stockage plein ou interdit : l'émoji est quand même inséré
    }
    this.choisi.emit(emoji);
  }
}
