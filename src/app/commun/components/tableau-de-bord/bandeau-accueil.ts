import { Component, input } from '@angular/core';

export interface ChiffreBandeau { libelle: string; valeur: string; }

/**
 * Bandeau vert d'accueil : surtitre (date), titre, message et actions projetés, chiffres clés à droite.
 *   <app-bandeau-accueil surtitre="lundi 30 novembre 2026" titre="Bonjour, Awa." [chiffres]="chiffres">
 *     <p>Message</p>
 *     <div actions>…</div>
 *   </app-bandeau-accueil>
 */
@Component({
  selector: 'app-bandeau-accueil',
  template: `
    <section class="bandeau" aria-labelledby="titre-bandeau">
      <span class="deco anneau" aria-hidden="true"></span>
      <span class="deco disque" aria-hidden="true"></span>
      <div class="texte">
        <span class="surtitre">{{ surtitre() }}</span>
        <h1 id="titre-bandeau">{{ titre() }}</h1>
        <ng-content />
        <div class="actions"><ng-content select="[actions]" /></div>
      </div>
      <dl class="chiffres" [attr.aria-busy]="chargement()">
        @for (c of chiffres(); track c.libelle) {
          <div><dt>{{ c.libelle }}</dt><dd>{{ c.valeur }}</dd></div>
        }
      </dl>
    </section>
  `,
  styleUrl: './bandeau-accueil.scss',
})
export class BandeauAccueil {
  readonly surtitre = input('');
  readonly titre = input.required<string>();
  readonly chiffres = input<ChiffreBandeau[]>([]);
  readonly chargement = input(false);
}
