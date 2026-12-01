import { Component } from '@angular/core';
import { ListePromotions } from '../../../commun/components/promotions/liste-promotions';

/** Page /administration/promotions : gestion complète des promotions (création et consultation). */
@Component({
  selector: 'app-gestion-promotions',
  imports: [ListePromotions],
  template: '<app-liste-promotions [lectureSeule]="false" />',
})
export class GestionPromotions {}
