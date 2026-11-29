import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface LienNavigation { chemin: string; libelle: string; exact?: boolean; }

/**
 * Menu de liens routés d'une section (le lien actif est souligné et marqué aria-current).
 *   <app-sous-navigation libelleAria="Administration" [liens]="liens" />
 * Les chemins sont relatifs à la route courante ('.' pour la page d'accueil de la section, avec exact).
 * Par défaut, contrôle segmenté (fond gris, lien actif en pastille blanche) ; variante="onglets" : liens soulignés.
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
    nav.pilules { display: inline-flex; flex-wrap: wrap; gap: 4px; max-width: 100%; padding: 4px; border: none; border-radius: 12px; background: #e8ece8; }
    nav.pilules a { padding: 8px 16px; border: none; border-radius: 9px; color: #5f6f67; font: 700 13px Manrope, var(--police); }
    nav.pilules a:hover { color: #12443a; }
    nav.pilules a.actif { background: #fff; color: #12443a; box-shadow: 0 1px 3px #0000001a; }
  `,
})
export class SousNavigation {
  readonly liens = input.required<LienNavigation[]>();
  readonly libelleAria = input.required<string>();
  readonly variante = input<'onglets' | 'pilules'>('pilules');
}
