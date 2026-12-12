import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { EntetePage } from '../entete-page/entete-page';
import { EtatVide } from '../etat-vide/etat-vide';

/**
 * Page provisoire d'une fonctionnalité pas encore développée.
 * Lit `data.titre` et `data.ticket` de la route ; à remplacer par la vraie page.
 */
@Component({
  selector: 'app-page-en-construction',
  imports: [EntetePage, EtatVide],
  template: `
    <app-entete-page [titre]="titre" description="Cet écran est en préparation : il arrive dans une prochaine version." />
    <app-etat-vide titre="Bientôt disponible">Cet écran est en cours de développement ({{ ticket }}).</app-etat-vide>
  `,
})
export class PageEnConstruction {
  private readonly data = inject(ActivatedRoute).snapshot.data;
  protected readonly titre = (this.data['titre'] as string | undefined) ?? 'Page';
  protected readonly ticket = (this.data['ticket'] as string | undefined) ?? 'ticket à préciser';
}
