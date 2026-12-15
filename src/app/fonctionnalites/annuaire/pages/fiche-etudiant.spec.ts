import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { StudentProfile } from '../../../api/generes/alumni/model/studentProfile';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { PhotoCvService } from '../../profil-etudiant/services/photo-cv.service';
import { FicheEtudiant } from './fiche-etudiant';

describe('FicheEtudiant : bouton Contacter', () => {
  let el: HTMLElement;

  const creer = (profil: Partial<StudentProfile>, moiId = 'u-2') => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 's1' })) } },
        { provide: AuthentificationService, useValue: { utilisateur: () => ({ id: moiId }), role: () => 'ETUDIANT' } },
        {
          provide: StudentsService,
          useValue: {
            getStudentById: vi.fn(() => of({ id: 's1', ...profil } as StudentProfile)),
            listStudentCvs: vi.fn(() => NEVER),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(FicheEtudiant);
    fixture.detectChanges();
    el = fixture.nativeElement;
  };

  it("ouvre le fil de messagerie avec l'identifiant du compte (userId)", () => {
    creer({ userId: 'u-9' });
    const lien = el.querySelector('a[href="/messagerie/u-9"]');
    expect(lien?.textContent).toContain('Contacter');
  });

  it('masque le bouton sur son propre profil', () => {
    creer({ userId: 'u-2' });
    expect(el.textContent).not.toContain('Contacter');
  });

  it("masque le bouton quand le profil n'a pas de userId", () => {
    creer({});
    expect(el.textContent).not.toContain('Contacter');
  });
});

describe('FicheEtudiant : entreprise (ALUM-271)', () => {
  const creer = (role: string, profil: () => unknown, cv: () => unknown) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 's1' })) } },
        { provide: AuthentificationService, useValue: { utilisateur: () => ({ id: 'rh-1' }), role: () => role } },
        { provide: StudentsService, useValue: { getStudentById: vi.fn(profil), listStudentCvs: vi.fn(cv) } },
      ],
    });
    const fixture = TestBed.createComponent(FicheEtudiant);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const etudiant = () => of({ id: 's1', userId: 'u-1', firstName: 'Awa', lastName: 'Diop' } as StudentProfile);
  const refus = () => throwError(() => new ErreurApi(403, 'COMPANY_NOT_VALIDATED', 'x'));

  it("une entreprise non validée est invitée à attendre la validation pour voir l'étudiant", () => {
    expect(creer('ENTREPRISE', refus, () => NEVER).textContent).toContain('visibles une fois votre entreprise validée');
  });

  it('une entreprise non validée ne voit pas le CV, avec la raison', () => {
    expect(creer('ENTREPRISE', etudiant, refus).textContent).toContain('Le CV est visible une fois votre entreprise validée');
  });

  it("un refus d'accès au CV reste générique pour les autres rôles, et l'absence de CV n'est pas une erreur", () => {
    expect(creer('ALUMNI', etudiant, refus).textContent).toContain('Accès au CV refusé.');
    TestBed.resetTestingModule();
    const el = creer('ALUMNI', etudiant, () => throwError(() => new ErreurApi(404, 'CV_NOT_FOUND', 'x')));
    expect(el.textContent).not.toContain('refusé');
  });

  it('une entreprise peut proposer une offre à l’étudiant', () => {
    expect(creer('ENTREPRISE', etudiant, () => NEVER).querySelector('app-proposer-offre')).not.toBeNull();
  });

  it('un étudiant ne propose pas d’offre', () => {
    expect(creer('ETUDIANT', etudiant, () => NEVER).querySelector('app-proposer-offre')).toBeNull();
  });
});

describe('FicheEtudiant : CV français et anglais (ALUM-274, ALUM-275)', () => {
  const FR = { id: 'cv-fr', title: 'Développeuse', language: 'Français', skills: [] };
  const EN = { id: 'cv-en', title: 'Developer', language: 'Anglais', skills: [] };
  const creer = (role: string, cvs: unknown[], profil: Partial<StudentProfile> = {}, moi = 'rh-1') => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 's1' })) } },
        { provide: AuthentificationService, useValue: { utilisateur: () => ({ id: moi }), role: () => role } },
        {
          provide: StudentsService,
          useValue: {
            getStudentById: vi.fn(() => of({ id: 's1', userId: 'u-1', firstName: 'Awa', lastName: 'Diop', ...profil } as StudentProfile)),
            listStudentCvs: vi.fn(() => of(cvs)),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(FicheEtudiant);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };

  const voirCv = (fixture: { detectChanges: () => void }, el: HTMLElement) => {
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Voir le CV'))!.click();
    fixture.detectChanges();
  };

  it('une entreprise voit les deux versions et télécharge chacune', () => {
    const { fixture, el } = creer('ENTREPRISE', [FR, EN]);
    expect(el.querySelector('app-apercu-cv')).toBeNull();
    voirCv(fixture, el);
    expect(el.textContent).toContain('Télécharger le CV français (PDF)');
    [...el.querySelectorAll<HTMLButtonElement>('app-onglets button')].find((b) => b.textContent?.includes('CV anglais'))!.click();
    fixture.detectChanges();
    expect(el.querySelector('app-apercu-cv')!.textContent).toContain('Developer');
    expect(el.textContent).toContain('Télécharger le CV anglais (PDF)');
  });

  it("ne propose rien quand le CV est masqué", () => {
    const { el } = creer('ENTREPRISE', [], { cvHidden: true });
    expect(el.querySelector('app-apercu-cv')).toBeNull();
    expect(el.textContent).not.toContain('Voir le CV');
  });

  it('son auteur voit toujours son CV masqué, avec un rappel', () => {
    const { fixture, el } = creer('ALUMNI', [FR], { cvHidden: true }, 'u-1');
    voirCv(fixture, el);
    expect(el.querySelector('app-apercu-cv')).not.toBeNull();
    expect(el.textContent).toContain('Votre CV est masqué');
  });

  it("un étudiant ne voit pas le CV d'un autre étudiant", () => {
    const { el } = creer('ETUDIANT', [FR]);
    expect(el.querySelector('app-apercu-cv')).toBeNull();
  });
});

describe('FicheEtudiant : photo du CV', () => {
  const creer = (hasPhoto: boolean, photo$ = of(new Blob(['x'], { type: 'image/png' }))) => {
    const getStudentCvPhoto = vi.fn(() => photo$);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 's1' })) } },
        { provide: AuthentificationService, useValue: { utilisateur: () => ({ id: 'rh-1' }), role: () => 'ALUMNI' } },
        { provide: PhotoCvService, useValue: { carree: vi.fn(async () => 'data:image/jpeg;base64,AAA') } },
        {
          provide: StudentsService,
          useValue: {
            getStudentById: vi.fn(() => of({ id: 's1', userId: 'u-1', firstName: 'Awa', lastName: 'Diop' } as StudentProfile)),
            listStudentCvs: vi.fn(() => of([{ id: 'cv-fr', title: 'Dev', language: 'Français', hasPhoto, skills: [] }])),
            getStudentCvPhoto,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(FicheEtudiant);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, getStudentCvPhoto };
  };
  const ouvrir = async (fixture: { detectChanges: () => void; whenStable: () => Promise<unknown> }, el: HTMLElement) => {
    await fixture.whenStable();
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Voir le CV'))!.click();
    fixture.detectChanges();
  };

  it("affiche la photo de l'étudiant dans son CV", async () => {
    const { fixture, el, getStudentCvPhoto } = creer(true);
    await ouvrir(fixture, el);
    expect(getStudentCvPhoto).toHaveBeenCalledWith('s1');
    expect(el.querySelector('app-apercu-cv img.photo')?.getAttribute('src')).toBe('data:image/jpeg;base64,AAA');
  });

  it("ne demande pas la photo quand l'étudiant n'en a pas", async () => {
    const { fixture, el, getStudentCvPhoto } = creer(false);
    await ouvrir(fixture, el);
    expect(getStudentCvPhoto).not.toHaveBeenCalled();
    expect(el.querySelector('app-apercu-cv img.photo')).toBeNull();
  });

  it('garde les initiales si la photo ne se charge pas', async () => {
    const { fixture, el } = creer(true, throwError(() => new ErreurApi(500, 'ERR', 'x')) as never);
    await ouvrir(fixture, el);
    expect(el.querySelector('app-apercu-cv img.photo')).toBeNull();
  });
});
