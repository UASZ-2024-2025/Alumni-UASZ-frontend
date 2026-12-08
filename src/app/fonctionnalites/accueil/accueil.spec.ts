import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlumniService } from '../../api/generes/alumni/api/alumni.service';
import { CompaniesService } from '../../api/generes/alumni/api/companies.service';
import { DashboardService } from '../../api/generes/analyses-correspondances/api/dashboard.service';
import { MatchingsService } from '../../api/generes/analyses-correspondances/api/matchings.service';
import { ApplicationsService } from '../../api/generes/offres-emploi/api/applications.service';
import { CompanyHomeService } from '../../api/generes/offres-emploi/api/companyHome.service';
import { OffersService } from '../../api/generes/offres-emploi/api/offers.service';
import { ProposalsService } from '../../api/generes/offres-emploi/api/proposals.service';
import { StudentHomeService } from '../../api/generes/offres-emploi/api/studentHome.service';
import { UsersService } from '../../api/generes/utilisateurs/api/users.service';
import { ErreurApi } from '../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../socle/authentification/services/authentification.service';
import { Accueil } from './accueil';

describe('Accueil (ALUM-276)', () => {
  const panne = () => throwError(() => new ErreurApi(503, 'X', 'Service indisponible'));

  const monter = (role: string, surcharges: Record<string, unknown> = {}) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthentificationService, useValue: { role: () => role, utilisateur: () => ({ id: 'u1', firstName: 'Awa' }) } },
        { provide: OffersService, useValue: { searchOffers: () => of({ totalElements: 7 }) } },
        { provide: ApplicationsService, useValue: { listMyApplications: () => of({ totalElements: 3 }) } },
        { provide: ProposalsService, useValue: { listProposals: () => of([{}, {}]) } },
        { provide: MatchingsService, useValue: surcharges['matchings'] ?? { getMatchingOffersForStudent: () => of([{}, {}, {}, {}, {}]) } },
        { provide: StudentHomeService, useValue: { getMyStudentHomeSummary: () => of({ proposalsReceived: 0 }) } },
        {
          provide: CompanyHomeService,
          useValue: { getMyCompanyHomeSummary: () => of({ activeOffers: 2, proposalsSent: 1, applicationsByOffer: [{ applications: 4 }, { applications: 5 }] }) },
        },
        { provide: AlumniService, useValue: { getMyAlumniHomeSummary: () => of({ recommendationsGiven: 6 }) } },
        { provide: CompaniesService, useValue: { searchCompanies: () => of({ totalElements: 2 }) } },
        { provide: UsersService, useValue: { listUsers: () => of({ totalElements: 40 }) } },
        { provide: DashboardService, useValue: { getDashboardStats: () => of({ insertionRate: 61.6 }) } },
      ],
    });
    const fixture = TestBed.createComponent(Accueil);
    fixture.detectChanges();
    return fixture;
  };
  const blocs = (el: HTMLElement) =>
    [...el.querySelectorAll<HTMLAnchorElement>('a.bloc')].map((a) => ({
      texte: [...a.querySelectorAll('span')].map((x) => x.textContent!.trim()).join(' '),
      lien: a.getAttribute('href'),
      principal: a.classList.contains('principal'),
    }));

  it('commence, pour l’étudiant, par ses offres recommandées, mises en avant', () => {
    const el = monter('ETUDIANT').nativeElement as HTMLElement;
    expect(el.querySelector('h1')!.textContent).toContain('Awa');
    const b = blocs(el);
    expect([...el.querySelectorAll('a.bloc .libelle')].map((x) => x.textContent)).toEqual(['Offres recommandées', 'Mes candidatures', 'Propositions reçues', 'Offres ouvertes']);
    expect(b[0]).toEqual({ texte: expect.stringContaining('5'), lien: '/recommandations', principal: true });
    expect(b.filter((x) => x.principal)).toHaveLength(1);
    // un chiffre nul dit quoi faire
    expect(b[2].texte).toContain('Aucune proposition');
    // les notifications restent dans la cloche
    expect(el.textContent).not.toContain('Notifications non lues');
  });

  it('donne à chaque rôle son action principale, et chaque chiffre mène à sa page', () => {
    expect(blocs(monter('ALUMNI').nativeElement)[0]).toEqual(
      { texte: expect.stringContaining('Propositions envoyées 2'), lien: '/propositions', principal: true });
    TestBed.resetTestingModule();
    const entreprise = blocs(monter('ENTREPRISE').nativeElement);
    expect(entreprise[0]).toEqual({ texte: expect.stringContaining('Candidatures reçues 9'), lien: '/offres-emploi/mes-offres', principal: true });
    expect(entreprise.map((x) => x.texte)).toContain('Candidats suggérés Par offre →');
    TestBed.resetTestingModule();
    const admin = blocs(monter('ADMINISTRATEUR').nativeElement);
    expect(admin.map((x) => x.lien)).toEqual(['/administration/entreprises', '/administration/utilisateurs', '/statistiques']);
    expect(admin[2].texte).toContain('62 %');
  });

  it('montre « Indisponible » pour un chiffre en panne, sans bloquer les autres, et permet de réessayer', () => {
    let appels = 0;
    const matchings = { getMatchingOffersForStudent: () => (++appels === 1 ? panne() : of([{}])) };
    const fixture = monter('ETUDIANT', { matchings });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    expect(blocs(el)[0].texte).toContain('Indisponible');
    expect(blocs(el)[1].texte).toContain('3');

    (el.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')).toBeNull();
    expect(blocs(el)[0].texte).toContain('1');
  });

  it('laisse l’enseignant sur son propre accueil', () => {
    const el = monter('ENSEIGNANT').nativeElement as HTMLElement;
    expect(el.querySelector('app-accueil-enseignant')).not.toBeNull();
    expect(el.querySelector('a.bloc')).toBeNull();
  });
});
