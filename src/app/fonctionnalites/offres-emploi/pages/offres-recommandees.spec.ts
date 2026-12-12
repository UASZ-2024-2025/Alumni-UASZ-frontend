import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { MatchingsService } from '../../../api/generes/analyses-correspondances/api/matchings.service';
import { OfferMatchResult } from '../../../api/generes/analyses-correspondances/model/offerMatchResult';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { OffresRecommandees } from './offres-recommandees';

const RECENTE = new Date(Date.now() - 2 * 86_400_000).toISOString();
const ANCIENNE = new Date(Date.now() - 20 * 86_400_000).toISOString();
const dansJours = (jours: number) => {
  const d = new Date();
  d.setDate(d.getDate() + jours);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Ordre du backend (classement par pertinence et fraîcheur) : la page ne le modifie pas
const OFFRES: OfferMatchResult[] = [
  {
    offerId: 'o1', offerTitle: 'Développeur Java', companyName: 'Sonatel', matchScore: 60,
    matchingSkills: ['Java'], missingSkills: ['Kubernetes', 'Docker'], matchingInterests: ['Cloud'],
    availabilityMatch: true, location: 'Dakar', remoteType: 'HYBRID', offerType: 'JOB',
    publishedAt: RECENTE, deadline: dansJours(5),
  },
  {
    offerId: 'o2', offerTitle: 'Développeur Angular', companyName: 'Orange', matchScore: 90,
    matchingSkills: ['Angular', 'TypeScript'], missingSkills: [], publishedAt: ANCIENNE,
  },
];

describe('OffresRecommandees', () => {
  let api: { getMatchingOffersForStudent: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    api = { getMatchingOffersForStudent: vi.fn() };
    TestBed.configureTestingModule({
      imports: [OffresRecommandees],
      providers: [
        provideRouter([]),
        { provide: MatchingsService, useValue: api },
        { provide: AuthentificationService, useValue: { utilisateur: () => ({ id: 'e1' }) } },
      ],
    });
  });

  const monter = async (reponse$: Observable<OfferMatchResult[]>) => {
    api.getMatchingOffersForStudent.mockReturnValue(reponse$);
    const fixture: ComponentFixture<OffresRecommandees> = TestBed.createComponent(OffresRecommandees);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };

  it("demande les recommandations de l'étudiant connecté sans score minimum", async () => {
    await monter(of(OFFRES));
    expect(api.getMatchingOffersForStudent).toHaveBeenCalledWith('e1');
  });

  it("n'affiche ni note, ni formule, ni filtre de score", async () => {
    const { el } = await monter(of(OFFRES));
    expect(el.textContent).not.toContain('%');
    expect(el.textContent).not.toContain('Score minimum');
    expect(el.querySelector('app-barre-score')).toBeNull();
  });

  it("garde l'ordre du backend", async () => {
    const { el } = await monter(of(OFFRES));
    const titres = [...el.querySelectorAll('ul.propositions > li h2')].map((h) => h.textContent?.trim());
    expect(titres).toEqual(['Développeur Java', 'Développeur Angular']);
  });

  it('explique pourquoi chaque offre est proposée, avec son contexte', async () => {
    const { el } = await monter(of(OFFRES));
    const [premiere, seconde] = [...el.querySelectorAll('ul.propositions > li')].map((li) => li.textContent ?? '');
    expect(premiere).toContain('Sonatel · Dakar · Hybride · Emploi');
    expect(premiere).toContain('1 compétence sur 3 correspond à votre profil');
    expect(premiere).toContain("Correspond à vos centres d'intérêt : Cloud");
    expect(premiere).toContain('Vous êtes disponible pour ce type d’offre');
    expect(premiere).toContain('Publiée il y a 2 jours');
    expect(premiere).toContain('Clôture dans 5 jours');
    expect(seconde).toContain('2 compétences sur 2 correspondent à votre profil');
    expect(seconde).not.toContain('centres d');
    expect(seconde).not.toContain('Clôture');
  });

  it('signale les offres récentes', async () => {
    const { el } = await monter(of(OFFRES));
    const cartes = el.querySelectorAll('ul.propositions > li');
    expect(cartes[0].querySelector('app-badge')?.textContent).toContain('Nouvelle');
    expect(cartes[1].querySelector('app-badge')).toBeNull();
  });

  it('range le détail des compétences dans une partie dépliable', async () => {
    const { el } = await monter(of(OFFRES));
    const detail = el.querySelector('ul.propositions > li details');
    expect(detail?.querySelector('summary')?.textContent).toContain('Voir les compétences');
    expect(detail?.textContent).toContain('Kubernetes');
  });

  it('annonce le nombre d’offres sélectionnées', async () => {
    const { el } = await monter(of(OFFRES));
    expect(el.textContent).toContain('2 offres sélectionnées pour vous');
  });

  it('affiche un état vide qui invite à compléter le CV', async () => {
    const { el } = await monter(of([]));
    expect(el.textContent).toContain('Aucune offre recommandée');
    expect(el.textContent).toContain(
      "Complétez vos compétences et vos centres d'intérêt dans votre CV pour recevoir des recommandations.",
    );
  });

  it("affiche un message clair quand le profil étudiant est introuvable", async () => {
    const { el } = await monter(throwError(() => new ErreurApi(404, 'NOT_FOUND', 'Introuvable')));
    expect(el.textContent).toContain('profil étudiant est introuvable');
  });

  it('invite à se reconnecter quand la session a expiré', async () => {
    const { el } = await monter(throwError(() => new ErreurApi(401, 'UNAUTHORIZED', 'Expirée')));
    expect(el.textContent).toContain('Votre session a expiré');
  });
});
