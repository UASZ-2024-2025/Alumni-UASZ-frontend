import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, UrlTree } from '@angular/router';
import { AuthentificationService } from '../../socle/authentification/services/authentification.service';
import { Promotions } from './promotions';
import { PROMOTIONS_ROUTES } from './promotions.routes';

describe('Accès à /promotions (ALUM-269)', () => {
  const route = PROMOTIONS_ROUTES[0];
  const tester = (role: string | null) => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthentificationService, useValue: { role: signal(role) } }],
    });
    const snapshot = { data: route.data } as unknown as ActivatedRouteSnapshot;
    return TestBed.runInInjectionContext(() => (route.canActivate![0] as any)(snapshot, {}));
  };

  it.each(['ENSEIGNANT', 'ADMINISTRATEUR'])('laisse passer %s', (role) => {
    expect(tester(role)).toBe(true);
  });

  it.each(['ETUDIANT', 'ALUMNI', 'ENTREPRISE', null])('redirige %s vers /acces-refuse', (role) => {
    const resultat = tester(role);
    expect(resultat).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(resultat)).toBe('/acces-refuse');
  });

  it('charge la page Promotions en lecture seule', async () => {
    const composant = await (route.loadComponent as () => Promise<unknown>)();
    expect(composant).toBe(Promotions);
  });
});
