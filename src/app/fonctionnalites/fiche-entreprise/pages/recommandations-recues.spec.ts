import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { CompaniesService } from '../../../api/generes/alumni/api/companies.service';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { RecommandationsRecues } from './recommandations-recues';

describe('RecommandationsRecues', () => {
  const monter = (reponse: Observable<unknown>) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: CompaniesService, useValue: { getMyCompanyRecommendations: () => reponse } }],
    });
    const f = TestBed.createComponent(RecommandationsRecues);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  };

  it("liste l'étudiant, le commentaire et l'Alumni qui recommande", () => {
    const el = monter(of([{ id: 'r1', studentId: 's1', studentName: 'Awa Diop', studentSpecialty: 'Génie Logiciel',
      recommenderId: 'a1', recommenderName: 'Ernest Diatta', comments: 'Très rigoureuse', createdAt: '2026-12-01T10:00:00Z' }]));
    expect(el.textContent).toContain('Awa Diop');
    expect(el.textContent).toContain('Très rigoureuse');
    expect(el.textContent).toContain('Ernest Diatta');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/annuaire/etudiants/s1');
  });

  it('affiche un état vide sans recommandation', () => {
    expect(monter(of([])).textContent).toContain('Aucune recommandation pour le moment');
  });

  it("affiche l'erreur du service", () => {
    expect(monter(throwError(() => new ErreurApi(503, 'X', 'Service indisponible'))).textContent).toContain('Service indisponible');
  });
});
