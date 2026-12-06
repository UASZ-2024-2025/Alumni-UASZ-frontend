import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CompaniesService } from '../../../api/generes/alumni/api/companies.service';
import { AnalyticsReportsService } from '../../../api/generes/analyses-correspondances/api/analyticsReports.service';
import { DashboardService } from '../../../api/generes/analyses-correspondances/api/dashboard.service';
import { UsersService } from '../../../api/generes/utilisateurs/api/users.service';
import { User } from '../../../api/generes/utilisateurs/model/user';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { ErreurApi } from '../../modeles/erreur-api.model';
import { TableauDeBord } from './tableau-de-bord';

const stats = { alumniCount: 320, studentCount: 1450, companyCount: 23, insertionRate: 68.4, internshipCount: 87, jobOfferCount: 42 };
const insertion = {
  overallInsertionRate: 68.4,
  reportData: [
    { graduationYear: 2023, specialty: 'Réseaux', totalGraduates: 30, employedCount: 18, insertionRate: 60 },
    { graduationYear: 2024, specialty: 'Génie Logiciel', totalGraduates: 45, employedCount: 36, insertionRate: 80 },
  ],
};
const competences = {
  topRequiredSkills: ['Angular'],
  skillsGapAnalysis: [{ skillName: 'Angular', demandPercentage: 80, supplyPercentage: 45, gap: 35 }],
};
const REFERENCE = new Date(2026, 10, 30, 10);
const comptes: User[] = [
  { id: '1', firstName: 'Awa', lastName: 'Diatta', email: 'awa@uasz.sn', role: 'ALUMNI', status: 'ACTIF', createdAt: '2026-11-20T09:00:00' },
  { id: '2', firstName: 'Moussa', lastName: 'Sané', email: 'moussa@uasz.sn', role: 'ETUDIANT', status: 'EN_ATTENTE', createdAt: '2026-11-25T09:00:00' },
  { id: '3', firstName: 'Ancien', lastName: 'Compte', email: 'ancien@uasz.sn', role: 'ETUDIANT', status: 'ACTIF', createdAt: '2026-02-01T09:00:00' },
];
const panne = (message: string) => throwError(() => new ErreurApi(500, 'X', message));

const insertionAvecDelais = {
  overallInsertionRate: 60,
  reportData: [
    { graduationYear: 2024, specialty: 'Génie Logiciel', totalGraduates: 4, employedCount: 3, insertionRate: 75, averageMonthsToFirstJob: 3.7 },
    { graduationYear: 2023, specialty: 'Cybersécurité', totalGraduates: 1, employedCount: 0, insertionRate: 0, averageMonthsToFirstJob: null },
  ],
};

describe('TableauDeBord', () => {
  let dashboard: { getDashboardStats: ReturnType<typeof vi.fn> };
  let utilisateurs: { listUsers: ReturnType<typeof vi.fn> };
  let entreprises: { searchCompanies: ReturnType<typeof vi.fn> };
  let rapports: { getInsertionReport: ReturnType<typeof vi.fn>; getSkillsGapReport: ReturnType<typeof vi.fn> };

  /** listUsers : page de taille 1 = décompte (5 par rôle et par statut) ; sinon les comptes, paginés. */
  const listeParDefaut = (role?: string, statut?: string, page = 0, taille = 20) => {
    if (taille === 1) return of({ content: [], totalElements: role === 'ALUMNI' ? 10 : statut === 'EN_ATTENTE' ? 2 : 5 });
    return of({ content: comptes.slice(page * taille, (page + 1) * taille), totalElements: comptes.length });
  };

  const monter = (options: { admin?: boolean; titre?: string } = {}) => {
    const fixture = TestBed.createComponent(TableauDeBord);
    fixture.componentRef.setInput('admin', options.admin ?? true);
    fixture.componentRef.setInput('reference', REFERENCE);
    if (options.titre) fixture.componentRef.setInput('titre', options.titre);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };
  const boutonReessayer = (el: HTMLElement, bloc: string) =>
    [...el.querySelectorAll('app-carte')].find((c) => c.querySelector('h2')?.textContent === bloc)!.querySelector('app-alerte button') as HTMLButtonElement;

  beforeEach(() => {
    utilisateurs = { listUsers: vi.fn(listeParDefaut) };
    dashboard = { getDashboardStats: vi.fn(() => of(stats)) };
    entreprises = { searchCompanies: vi.fn(() => of({ content: [], totalElements: 0 })) };
    rapports = { getInsertionReport: vi.fn(() => of(insertion)), getSkillsGapReport: vi.fn(() => of(competences)) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: DashboardService, useValue: dashboard },
        { provide: AnalyticsReportsService, useValue: rapports },
        { provide: UsersService, useValue: utilisateurs },
        { provide: CompaniesService, useValue: entreprises },
        { provide: AuthentificationService, useValue: { utilisateur: signal({ firstName: 'Fatou' }) } },
      ],
    });
  });

  it("accueille l'administrateur par son prénom, avec la date et les chiffres clés", () => {
    const { el } = monter();
    expect(el.querySelector('h1')!.textContent).toBe('Bonjour, Fatou.');
    expect(el.textContent).toContain('lundi 30 novembre 2026');
    expect(el.textContent).toContain('68.4 %');
    expect(el.textContent).toContain('2 comptes attendent votre validation');
  });

  it('signale aussi les fiches entreprise en attente de validation', () => {
    utilisateurs.listUsers.mockImplementation((role?: string, statut?: string, page = 0, taille = 20) =>
      taille === 1 ? of({ content: [], totalElements: statut === 'EN_ATTENTE' ? 0 : 5 }) : of({ content: [], totalElements: 0 }),
    );
    entreprises.searchCompanies.mockReturnValue(of({ content: [], totalElements: 2 }));
    const { el } = monter();
    expect(entreprises.searchCompanies).toHaveBeenCalledWith(undefined, false, 0, 1);
    expect(el.textContent).toContain('2 fiches entreprise');
    expect(el.textContent).toContain('attendent votre validation');
    expect(el.textContent).not.toContain("Aucun compte n'attend de validation");
    expect(el.textContent).toContain('2 fiches à valider');
  });

  it('affiche les 4 indicateurs avec les nouveaux comptes sur 30 jours', () => {
    const { el } = monter();
    const kpis = [...el.querySelectorAll('app-carte-kpi')];
    expect(kpis.length).toBe(4);
    // 5 rôles : ALUMNI 10, les 4 autres 5 → 30 comptes
    expect(kpis[0].querySelector('strong')!.textContent).toBe('30');
    expect(kpis[0].querySelector('.delta')!.textContent).toBe('+2');
    expect(kpis[1].textContent).toContain('33 % des comptes');
    expect(kpis[0].querySelectorAll('.etincelle span').length).toBe(7);
  });

  it('trace les inscriptions de l’année et liste les dernières, la plus récente en premier', () => {
    const { el } = monter();
    expect(el.querySelector('app-graphique-inscriptions [role="img"]')!.getAttribute('aria-label')).toContain('Nov 2');
    const lignes = el.querySelectorAll('app-tableau tbody tr');
    expect(lignes.length).toBe(3);
    expect(lignes[0].textContent).toContain('Moussa Sané');
    expect(lignes[0].textContent).toContain('En attente');
  });

  it('lit toutes les pages de comptes', () => {
    const nombreux = Array.from({ length: 230 }, (_, i) => ({ id: String(i), role: 'ETUDIANT', createdAt: '2026-11-01T09:00:00' }) as User);
    utilisateurs.listUsers.mockImplementation((role?: string, statut?: string, page = 0, taille = 20) =>
      taille === 1 ? of({ content: [], totalElements: 1 }) : of({ content: nombreux.slice(page * taille, (page + 1) * taille), totalElements: nombreux.length }),
    );
    const { el } = monter();
    const pages = utilisateurs.listUsers.mock.calls.filter((c) => c[3] === 100).map((c) => c[2]);
    expect(pages).toEqual([0, 1, 2]);
    expect(el.querySelector('.kpis + .note')).toBeNull();
    expect(el.querySelector('app-carte-kpi .delta')!.textContent).toBe('+230');
  });

  it("signale l'échantillon partiel et n'affiche alors aucun chiffre daté", () => {
    utilisateurs.listUsers.mockImplementation((role?: string, statut?: string, page = 0, taille = 20) =>
      taille === 1 ? of({ content: [], totalElements: 1 }) : of({ content: comptes, totalElements: 5000 }),
    );
    const { el } = monter();
    expect(utilisateurs.listUsers.mock.calls.filter((c) => c[3] === 100).length).toBe(20);
    expect(el.querySelector('.kpis + .note')!.textContent).toContain('ne sont pas calculés');
    expect(el.querySelector('app-carte-kpi .delta')).toBeNull();
    expect(el.querySelector('app-carte-kpi .etincelle')).toBeNull();
    expect(el.textContent).toContain('des 5000 comptes');
    expect(el.querySelector('app-tableau')).toBeNull();
  });

  it('chaque bloc en erreur propose « Réessayer » sans bloquer les autres', () => {
    dashboard.getDashboardStats.mockReturnValueOnce(panne('Stats indisponibles'));
    rapports.getSkillsGapReport.mockReturnValueOnce(panne('Compétences indisponibles'));
    const { fixture, el } = monter();
    expect(el.textContent).toContain('Stats indisponibles');
    expect(el.textContent).toContain('Compétences indisponibles');
    expect(el.querySelectorAll('app-carte-kpi').length).toBe(4);
    expect(el.querySelectorAll('app-graphique-barres').length).toBe(1);

    boutonReessayer(el, 'Écart de compétences').click();
    boutonReessayer(el, "Taux d'insertion global").click();
    fixture.detectChanges();
    expect(rapports.getSkillsGapReport).toHaveBeenCalledTimes(2);
    expect(dashboard.getDashboardStats).toHaveBeenCalledTimes(2);
    expect(el.querySelectorAll('app-graphique-barres').length).toBe(2);
    expect(el.querySelector('app-jauge-insertion')).toBeTruthy();
  });

  it('les comptes en erreur se rechargent avec « Réessayer »', () => {
    utilisateurs.listUsers.mockImplementation((role?: string, statut?: string, page = 0, taille = 20) =>
      taille === 1 ? listeParDefaut(role, statut, page, taille) : panne('Comptes indisponibles'),
    );
    const { fixture, el } = monter();
    expect(el.textContent).toContain('Comptes indisponibles');
    utilisateurs.listUsers.mockImplementation(listeParDefaut);
    boutonReessayer(el, 'Inscriptions sur la plateforme').click();
    fixture.detectChanges();
    expect(el.querySelector('app-graphique-inscriptions')).toBeTruthy();
  });

  it("raccourcis : un tiret tant que les décomptes de comptes manquent", () => {
    utilisateurs.listUsers.mockImplementation(() => panne('Comptes indisponibles'));
    const texte = monter().el.querySelector('app-raccourcis')!.textContent;
    expect(texte).toContain('— en attente');
    expect(texte).toContain('— comptes');
  });

  it('« Traiter les validations » et « Valider les comptes » ouvrent la liste filtrée sur En attente', () => {
    const { el } = monter();
    const liens = [...el.querySelectorAll('a')].filter((a) => /Traiter les validations|Valider les comptes/.test(a.textContent!));
    expect(liens.length).toBe(2);
    for (const a of liens) expect(a.getAttribute('href')).toBe('/administration/utilisateurs?statut=EN_ATTENTE');
  });

  it("jauge : libellé lisible avec ou sans taux", () => {
    expect(monter().el.querySelector('app-jauge-insertion [role="img"]')!.getAttribute('aria-label')).toBe("Taux d'insertion : 68.4 %");
  });

  it("jauge sans taux : « indisponible », sans pourcentage", () => {
    dashboard.getDashboardStats.mockReturnValue(of({}));
    expect(monter().el.querySelector('app-jauge-insertion [role="img"]')!.getAttribute('aria-label')).toBe("Taux d'insertion indisponible");
  });

  it('alimente la liste des spécialités et filtre le rapport', async () => {
    const { el } = monter();
    await Promise.resolve(); // ngModel branche ses contrôles en microtâche
    const options = [...el.querySelectorAll('select option')].map((o) => o.textContent!.trim());
    expect(options).toEqual(['Toutes les spécialités', 'Génie Logiciel', 'Réseaux']);

    const annee = el.querySelector('input[type="number"]') as HTMLInputElement;
    annee.value = '2023';
    annee.dispatchEvent(new Event('input'));
    const choix = el.querySelector('select') as HTMLSelectElement;
    choix.value = 'Réseaux';
    choix.dispatchEvent(new Event('change'));
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(rapports.getInsertionReport).toHaveBeenLastCalledWith(2023, 'Réseaux');
  });

  it("affiche un état vide quand il n'y a aucune donnée", () => {
    rapports.getInsertionReport.mockReturnValue(of({ overallInsertionRate: 0, reportData: [] }));
    rapports.getSkillsGapReport.mockReturnValue(of({ skillsGapAnalysis: [] }));
    const texte = monter().el.textContent;
    expect(texte).toContain("Aucune donnée d'insertion");
    expect(texte).toContain('Aucune donnée de compétences');
  });

  it('avec un titre (page Statistiques), remplace le bandeau par un en-tête de page', () => {
    const { el } = monter({ titre: 'Statistiques' });
    expect(el.querySelector('h1')!.textContent).toBe('Statistiques');
    expect(el.querySelector('app-bandeau-accueil')).toBeNull();
  });

  it("pour l'enseignant : rapport d'insertion et écart de compétences, sans les API administrateur (ALUM-271)", () => {
    const { el } = monter({ admin: false });
    expect(el.querySelector('h1')!.textContent).toBe('Statistiques');
    expect(el.textContent).toContain('Écart de compétences');
    expect(el.textContent).toContain('Angular');
    expect(el.textContent).toContain("Rapport d'insertion");
    expect(el.querySelector('app-carte-kpi')).toBeNull();
    expect(dashboard.getDashboardStats).not.toHaveBeenCalled();
    expect(rapports.getInsertionReport).toHaveBeenCalledTimes(1);
    expect(rapports.getSkillsGapReport).toHaveBeenCalledTimes(1);
    expect(utilisateurs.listUsers).not.toHaveBeenCalled();
  });

  it("affiche le délai moyen d'accès au premier emploi, ou « inconnu » quand il est null", () => {
    rapports.getInsertionReport.mockReturnValue(of(insertionAvecDelais));
    const texte = monter().el.textContent!;
    expect(texte).toContain('3/4 insérés · délai moyen 3.7 mois');
    expect(texte).toContain('0/1 insérés · délai moyen inconnu');
  });

  it('affiche les effectifs derrière le taux global', () => {
    rapports.getInsertionReport.mockReturnValue(of(insertionAvecDelais));
    const texte = monter().el.textContent!;
    expect(texte).toContain('Taux global : 60 %');
    expect(texte).toContain('3 en emploi sur 5 diplômés');
  });

  it("affiche le message du back quand les données des diplômés sont indisponibles (503)", () => {
    rapports.getInsertionReport.mockReturnValue(
      throwError(() => new ErreurApi(503, 'ALUMNI_SERVICE_UNAVAILABLE', 'Les données des diplômés sont momentanément indisponibles : réessayez plus tard')),
    );
    const { el } = monter();
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('momentanément indisponibles');
  });

  it("refuse une année de promotion hors bornes sans appeler le back", async () => {
    const fixture = TestBed.createComponent(TableauDeBord);
    fixture.componentRef.setInput('admin', true);
    fixture.detectChanges();
    await Promise.resolve(); // ngModel branche ses contrôles en microtâche
    const el = fixture.nativeElement as HTMLElement;

    const annee = el.querySelector('input[type="number"]') as HTMLInputElement;
    annee.value = '1800';
    annee.dispatchEvent(new Event('input'));
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(rapports.getInsertionReport).toHaveBeenCalledTimes(1); // le chargement initial seulement
    expect(el.textContent).toContain('comprise entre 1990 et 2100');
  });
});
