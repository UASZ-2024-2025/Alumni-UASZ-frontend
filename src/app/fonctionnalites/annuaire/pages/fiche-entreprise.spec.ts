import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlumniService } from '../../../api/generes/alumni/api/alumni.service';
import { CompaniesService } from '../../../api/generes/alumni/api/companies.service';
import { OffersService } from '../../../api/generes/offres-emploi/api/offers.service';
import { FicheEntreprise } from './fiche-entreprise';

describe('FicheEntreprise : offres ouvertes (ALUM-274)', () => {
  const monter = (offres: ReturnType<typeof vi.fn>) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'c1' })) } },
        { provide: CompaniesService, useValue: { getCompanyById: vi.fn(() => of({ id: 'c1', name: 'Sonatel', sector: 'Télécoms', contactEmail: 'rh@sonatel.sn' })) } },
        { provide: AlumniService, useValue: { searchAlumni: vi.fn(() => of({ content: [], totalElements: 0 })) } },
        { provide: OffersService, useValue: { searchOffers: offres } },
      ],
    });
    const fixture = TestBed.createComponent(FicheEntreprise);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it("liste les offres ouvertes de l'entreprise, avec un lien vers chacune", () => {
    const offres = vi.fn(() => of({ content: [{ id: 'o1', title: 'Développeur Java', type: 'JOB', location: 'Dakar' }] }));
    const el = monter(offres);
    expect(offres).toHaveBeenCalledWith(undefined, undefined, 'c1', undefined, undefined, 'OPEN', 0, 20);
    expect(el.textContent).toContain('rh@sonatel.sn');
    expect(el.querySelector('a[href="/offres-emploi/o1"]')!.textContent).toContain('Développeur Java');
  });

  it('dit quand il n’y a aucune offre, et quand elles ne se chargent pas', () => {
    expect(monter(vi.fn(() => of({ content: [] }))).textContent).toContain('Aucune offre ouverte');
    TestBed.resetTestingModule();
    expect(monter(vi.fn(() => throwError(() => new Error('x')))).textContent).toContain("n'ont pas pu être chargées");
  });
});
