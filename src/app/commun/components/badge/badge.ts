import { Component, input } from '@angular/core';

/** `or` : distinction rare (offre « Nouvelle »), or « soleil de Casamance » de la charte. */
export type TonBadge = 'neutre' | 'ok' | 'attention' | 'erreur' | 'or';

/** Pastille de statut : <app-badge ton="ok">Actif</app-badge> */
@Component({
  selector: 'app-badge',
  templateUrl: './badge.html',
  styleUrl: './badge.scss',
})
export class Badge {
  readonly ton = input<TonBadge>('neutre');
}
