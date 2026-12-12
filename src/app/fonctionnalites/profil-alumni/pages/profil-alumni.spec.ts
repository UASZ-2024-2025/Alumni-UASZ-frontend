import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlumniService } from '../../../api/generes/alumni/api/alumni.service';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { SECTIONS } from '../modeles/sections';
import { ProfilAlumni } from './profil-alumni';

const profil = {
  id: 'p1', userId: 'u1', firstName: 'Awa', lastName: 'Diop', email: 'awa@uasz.sn', about: 'Développeuse Java',
  entries: [{ id: 'e1', section: 'SKILL', title: 'Java' }], cvFile: { id: 'cv1', fileName: 'cv.pdf' }, contactVisible: true,
};
const sonatel = { id: 'x1', companyName: 'Sonatel', position: 'Dev', startDate: '2023-01-01', isCurrent: true };

describe('ProfilAlumni (ALUM-323)', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<ProfilAlumni>;
  let c: ProfilAlumni;
  let el: HTMLElement;

  function creer(idRoute?: string, compte = 'u1'): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap(idRoute ? { id: idRoute } : {})) } },
        { provide: AlumniService, useValue: api },
        { provide: StudentsService, useValue: {
          getStudentById: () => of({ cvHidden: false }),
          getMyCvFile: () => throwError(() => new ErreurApi(404, 'CV_NOT_FOUND', 'x')),
        } },
        { provide: AuthentificationService, useValue: { utilisateur: () => (compte ? { id: compte } : null), role: () => 'ALUMNI' } },
      ],
    });
    fixture = TestBed.createComponent(ProfilAlumni);
    c = fixture.componentInstance;
    fixture.detectChanges();
    el = fixture.nativeElement;
  }

  const titres = () => [...el.querySelectorAll('h2')].map((h) => h.textContent?.trim()).filter(Boolean);

  beforeEach(() => {
    api = {
      getAlumniById: vi.fn(() => of(profil)),
      getAlumniExperiences: vi.fn(() => of([sonatel])),
      updateAlumniProfile: vi.fn(() => of(profil)),
      addAlumniExperience: vi.fn(() => of(sonatel)),
      updateAlumniExperience: vi.fn(() => of(sonatel)),
      deleteAlumniExperience: vi.fn(() => of(undefined)),
      addAlumniProfileEntry: vi.fn(() => of({})),
      updateAlumniProfileEntry: vi.fn(() => of({})),
      deleteAlumniProfileEntry: vi.fn(() => of(undefined)),
    };
  });

  it('le visiteur ne voit que les rubriques remplies, sans bouton de modification', () => {
    creer('p1', 'autre');

    expect(titres()).toEqual(['À propos', 'Expériences', 'Compétences']);
    expect(el.textContent).not.toContain('Modifier');
    expect(el.textContent).toContain('Voir le CV');
  });

  it('présente chaque lien avec un libellé clair et le nom du site', () => {
    api['getAlumniById'].mockReturnValue(of({ ...profil, linkedinUrl: 'https://linkedin.com/in/awa', entries: [
      { id: 'e2', section: 'PROJECT', title: 'Alumni', url: 'https://www.example.org/demo', repositoryUrl: 'https://github.com/awa/x' },
    ] }));
    creer('p1', 'autre');

    const liens = [...el.querySelectorAll('a.lien')].map((a) => a.textContent!.replace(/\s+/g, ' ').trim());
    expect(liens).toEqual(['awa@uasz.sn', 'Profil LinkedIn', 'Voir le projet example.org', 'GitHub']);
  });

  it('le propriétaire a toutes les rubriques et ses actions', () => {
    creer();

    for (const s of SECTIONS) expect(titres()).toContain(s.titre);
    expect(titres()).toContain('Bénévolat');
    expect(el.textContent).toContain('Modifier le profil');
  });

  it("l'aperçu du propriétaire respecte ses réglages de visibilité", () => {
    api['getAlumniById'].mockReturnValue(of({ ...profil, professionalVisible: false, contactVisible: false }));
    creer('p1');

    expect(titres()).toEqual([]);
    expect(el.textContent).not.toContain('awa@uasz.sn');
  });

  it('enregistre un élément de section et une expérience terminée', () => {
    creer();

    c['saisirElement'](SECTIONS[0]);
    c['enregistrer']({ title: 'Master', startDate: '', endDate: '' });
    expect(api['addAlumniProfileEntry']).toHaveBeenCalledWith('u1',
      { title: 'Master', section: 'EDUCATION', startDate: undefined, endDate: undefined });

    c['saisirExperience'](sonatel);
    c['enregistrer']({ position: 'Lead', isCurrent: true, endDate: '2024-01-01', employmentType: '' });
    expect(api['updateAlumniExperience']).toHaveBeenCalledWith('u1', 'x1',
      { position: 'Lead', isCurrent: true, endDate: undefined, employmentType: undefined });
    expect(c['saisie']()).toBeNull();
  });

  it('signale un profil introuvable et garde la saisie en cas de refus', () => {
    creer();
    api['updateAlumniProfile'].mockReturnValue(throwError(() => new ErreurApi(400, 'VALIDATION_ERROR', 'x')));
    c['modifierApropos']();
    c['enregistrer']({ about: 'x' });
    expect(c['saisie']()).not.toBeNull();
    expect(c['erreurSaisie']()).toBeTruthy();
    TestBed.resetTestingModule();

    api['getAlumniById'].mockReturnValue(throwError(() => new ErreurApi(404, 'ALUMNI_NOT_FOUND', 'x')));
    creer('p9', 'autre');
    expect(c['erreur']()).toBe('Profil Alumni introuvable.');
  });
});
