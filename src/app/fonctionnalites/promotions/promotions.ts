import { Component } from '@angular/core';
import { GestionPromotions } from '../administration/pages/gestion-promotions';

/** Page /promotions : consultation en lecture seule des promotions et de leurs diplômés. */
@Component({
  selector: 'app-promotions',
  imports: [GestionPromotions],
  template: '<app-gestion-promotions [lectureSeule]="true" />',
})
export class Promotions {}
