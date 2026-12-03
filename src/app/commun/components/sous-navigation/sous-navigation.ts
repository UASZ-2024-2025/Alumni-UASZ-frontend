import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface LienNavigation { chemin: string; libelle: string; exact?: boolean; }

/**
 * Menu de liens routés d'une section ; le lien actif est marqué aria-current.
 *   <app-sous-navigation libelleAria="Administration" variante="pilules" [liens]="liens" />
 * Les chemins sont relatifs à la route courante ('.' pour la page d'accueil de la section, avec exact).
 * Variantes : « onglets » (par défaut, lien actif souligné) ou « pilules » (contrôle segmenté, lien actif en pastille blanche).
 */
@Component({
  selector: 'app-sous-navigation',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav [attr.aria-label]="libelleAria()" [class.pilules]="variante() === 'pilules'">
      @for (l of liens(); track l.chemin) {
        <a [routerLink]="l.chemin" routerLinkActive="actif" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: !!l.exact }">{{ l.libelle }}</a>
      }
    </nav>
  `,
  styles: `
    :host { display: block; margin-bottom: 1.25rem; }
    nav { display: flex; gap: 4px; border-bottom: 1px solid var(--bd); overflow-x: auto; }
    a { padding: 8px 14px; border-bottom: 3px solid transparent; color: var(--mu); text-decoration: none; white-space: nowrap; }
    a:hover { color: var(--g8); }
    a.actif { border-bottom-color: var(--g8); color: var(--g8); font-weight: 600; }
    a:focus-visible { outline: 2px solid var(--g8); outline-offset: -2px; }
    nav.pilules { display: inline-flex; flex-wrap: wrap; gap: 4px; max-width: 100%; padding: 4px; border: none; border-radius: 12px; background: var(--fond-segment); }
    nav.pilules a { padding: 8px 16px; border: none; border-radius: 9px; color: var(--mu); font: 700 var(--t-s) var(--police); }
    nav.pilules a:hover { color: var(--g8); }
    nav.pilules a.actif { background: var(--sf); color: var(--g8); box-shadow: var(--ombre-legere); }
  `,
})
export class SousNavigation {
  readonly liens = input.required<LienNavigation[]>();
  readonly libelleAria = input.required<string>();
  readonly variante = input<'onglets' | 'pilules'>('onglets');
}
