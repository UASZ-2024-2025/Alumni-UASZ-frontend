import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnalyticsReportsService } from '../../../api/generes/analyses-correspondances/api/analyticsReports.service';
import { DashboardService } from '../../../api/generes/analyses-correspondances/api/dashboard.service';
import { UsersService } from '../../../api/generes/utilisateurs/api/users.service';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { Statistiques } from './statistiques';

describe('Statistiques', () => {
  let dashboard: { getDashboardStats: ReturnType<typeof vi.fn> };
  let rapports: { getInsertionReport: ReturnType<typeof vi.fn>; getSkillsGapReport: ReturnType<typeof vi.fn> };
  let users: { listUsers: ReturnType<typeof vi.fn> };

  const monter = (admin: boolean) => {
    dashboard = { getDashboardStats: vi.fn(() => of({})) };
    rapports = {
      getInsertionReport: vi.fn(() => of({})),
      getSkillsGapReport: vi.fn(() =>
        of({
          skillsGapAnalysis: [
            { skillName: 'Java', demandPercentage: 80, supplyPercentage: 50, gap: 30 },
          ],
        }),
      ),
    };
    users = { listUsers: vi.fn(() => of({ totalElements: 0 })) };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthentificationService, useValue: { estAdministrateur: signal(admin), utilisateur: signal(null) } },
        { provide: DashboardService, useValue: dashboard },
        { provide: AnalyticsReportsService, useValue: rapports },
        { provide: UsersService, useValue: users },
      ],
    });
    const fixture = TestBed.createComponent(Statistiques);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it("affiche le tableau de bord complet à l'administrateur", () => {
    const el = monter(true);
    expect(el.querySelector('h1')!.textContent).toBe('Statistiques');
    expect(dashboard.getDashboardStats).toHaveBeenCalled();
    expect(rapports.getInsertionReport).toHaveBeenCalled();
    expect(rapports.getSkillsGapReport).toHaveBeenCalled();
    expect(users.listUsers).toHaveBeenCalled();
  });

  it("affiche à l'enseignant le rapport d'insertion et l'écart de compétences (ALUM-271)", () => {
    const el = monter(false);
    expect(el.querySelector('h1')!.textContent).toBe('Statistiques');
    expect(el.textContent).toContain('Écart de compétences');
    expect(el.textContent).toContain('Java');
    expect(el.textContent).toContain("Rapport d'insertion");
    expect(el.textContent).not.toContain('Statistiques bientôt disponibles');
    expect(rapports.getSkillsGapReport).toHaveBeenCalledTimes(1);
    expect(dashboard.getDashboardStats).not.toHaveBeenCalled();
    expect(rapports.getInsertionReport).toHaveBeenCalledTimes(1);
    expect(users.listUsers).not.toHaveBeenCalled();
  });
});
