import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icone } from '../icone/icone';
import { ICONES } from './icones';

export interface Raccourci {
  chemin: string;
  /** paramètres d'URL, ex. { statut: 'EN_ATTENTE' } pour ouvrir la liste déjà filtrée */
  parametres?: Record<string, string>;
  titre: string;
  detail: string;
  icone: string;
  fond: string;
  encre: string;
}

/** Liste de liens vers les écrans de gestion, avec une ligne de contexte chacun. */
@Component({
  selector: 'app-raccourcis',
  imports: [RouterLink, Icone],
  template: `
    <ul>
      @for (r of liens(); track r.titre) {
        <li>
          <a [routerLink]="r.chemin" [queryParams]="r.parametres">
            <span class="pastille" [style.background]="r.fond" [style.color]="r.encre"><app-icone [trace]="r.icone" /></span>
            <span class="texte"><b>{{ r.titre }}</b><small>{{ r.detail }}</small></span>
            <app-icone class="fleche" [trace]="fleche" />
          </a>
        </li>
      }
    </ul>
  `,
  styles: `
    ul { display: flex; flex-direction: column; margin: -8px 0 0; padding: 0; list-style: none; }
    li + li { border-top: 1px solid var(--ligne); }
    a { display: flex; align-items: center; gap: 12px; padding: 10px 4px; border-radius: var(--rayon-s); color: var(--tx); text-decoration: none; }
    a:hover { background: var(--fond-doux); color: var(--g8); }
    a:focus-visible { outline: 2px solid var(--g7); outline-offset: -2px; }
    .pastille { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%; }
    .texte { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: var(--t-s); }
    small { color: var(--discret); font-size: 0.6875rem; }
    .fleche { margin-left: auto; color: var(--discret); }
  `,
})
export class Raccourcis {
  readonly liens = input.required<Raccourci[]>();
  protected readonly fleche = ICONES.fleche;
}
