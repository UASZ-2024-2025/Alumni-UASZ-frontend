import { Component } from '@angular/core';
import { ListePromotions } from '../../commun/components/promotions/liste-promotions';

/** Page /promotions : consultation en lecture seule des promotions et de leurs diplômés. */
@Component({
  selector: 'app-promotions',
  imports: [ListePromotions],
  template: '<app-liste-promotions [lectureSeule]="true" />',
})
export class Promotions {}
