import { Routes } from '@angular/router';
import { BASE_PATH as BASE_PATH_ALUMNI } from '../../api/generes/alumni/variables';
import { PromotionsService } from '../../api/generes/alumni/api/promotions.service';
import { environment } from '../../../environments/environment';
import { roleGuard } from '../../socle/gardes-routes/role.guard';

/** Promotions en lecture seule pour l'enseignant (et accessible à l'administrateur). */
export const PROMOTIONS_ROUTES: Routes = [
  {
    path: 'promotions',
    title: 'Promotions',
    canActivate: [roleGuard],
    data: { roles: ['ENSEIGNANT', 'ADMINISTRATEUR'] },
    // Provisoire, comme dans administration.routes.ts : à retirer quand les BASE_PATH seront déclarés dans app.config.ts
    providers: [{ provide: BASE_PATH_ALUMNI, useValue: environment.urlsApi.alumni }, PromotionsService],
    loadComponent: () => import('./promotions').then((m) => m.Promotions),
  },
];
