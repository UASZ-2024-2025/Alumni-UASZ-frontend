import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AlumniService } from '../../../api/generes/alumni/api/alumni.service';
import { WorkExperience } from '../../../api/generes/alumni/model/workExperience';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { datesCoherentes, ProfilAlumni } from './profil-alumni';

const atos: WorkExperience = { id: 'x1', companyName: 'Atos', position: 'Dev', startDate: '2022-01-01', endDate: '2023-06-30', isCurrent: false };
const sonatel: WorkExperience = { id: 'x2', companyName: 'Sonatel', position: 'Lead', startDate: '2023-07-01', isCurrent: true };

describe('ProfilAlumni (ALUM-271)', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<ProfilAlumni>;
  let c: ProfilAlumni;
  let el: HTMLElement;

  function creer(id = 'al-1'): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AlumniService, useValue: api },
        { provide: AuthentificationService, useValue: { utilisateur: () => (id ? { id } : null) } },
      ],
    });
    fixture = TestBed.createComponent(ProfilAlumni);
    c = fixture.componentInstance;
    fixture.detectChanges();
    el = fixture.nativeElement;
  }

  beforeEach(() => {
    api = {
      getAlumniById: vi.fn(() => of({ id: 'al-1', graduationYear: 2021, specialty: 'Génie Logiciel', linkedinUrl: null })),
      getAlumniExperiences: vi.fn(() => of([atos, sonatel])),
      updateAlumniProfile: vi.fn(() => of({ id: 'al-1', graduationYear: 2020 })),
      addAlumniExperience: vi.fn((_id: string, r: WorkExperience) => of({ ...r, id: 'x3' })),
      updateAlumniExperience: vi.fn((_id: string, xid: string, r: WorkExperience) => of({ ...r, id: xid })),
      deleteAlumniExperience: vi.fn(() => of(undefined)),
    };
  });

  it("charge le profil et déduit le poste actuel de l'expérience en cours", () => {
    creer();

    expect(c['formulaire'].getRawValue()).toEqual({ graduationYear: '2021', specialty: 'Génie Logiciel', linkedinUrl: '' });
    expect(c['posteActuel']()?.companyName).toBe('Sonatel');
    expect(el.textContent).toContain('Sonatel');
  });

  it("reprend les expériences du profil si la liste dédiée n'est pas lisible", () => {
    api['getAlumniExperiences'].mockReturnValue(throwError(() => new ErreurApi(503, 'X', 'x')));
    api['getAlumniById'].mockReturnValue(of({ id: 'al-1', experiences: [atos] }));
    creer();

    expect(c['experiences']().map((e) => e.id)).toEqual(['x1']);
    expect(c['posteActuel']()).toBeNull();
  });

  it('signale une session invalide ou un profil introuvable', () => {
    creer('');
    expect(c['erreur']()).toBe('Session invalide : reconnectez-vous.');
    TestBed.resetTestingModule();

    api['getAlumniById'].mockReturnValue(throwError(() => new ErreurApi(404, 'NOT_FOUND', 'x')));
    creer();
    expect(c['erreur']()).toBe('Profil Alumni introuvable.');
  });

  it('enregistre le profil, refuse un formulaire invalide et affiche les erreurs', () => {
    creer();
    c['formulaire'].controls.linkedinUrl.setValue('pas une url');
    c['enregistrer']();
    expect(api['updateAlumniProfile']).not.toHaveBeenCalled();

    c['formulaire'].patchValue({ linkedinUrl: 'https://linkedin.com/in/awa', specialty: '  ', graduationYear: '2020' });
    c['enregistrer']();
    expect(api['updateAlumniProfile']).toHaveBeenCalledWith('al-1', {
      graduationYear: 2020, specialty: undefined, linkedinUrl: 'https://linkedin.com/in/awa',
    });
    expect(c['succes']()).toBe(true);

    api['updateAlumniProfile'].mockReturnValue(throwError(() => new ErreurApi(400, 'VALIDATION_ERROR', 'x')));
    c['enregistrer']();
    expect(c['erreur']()).toBe('Certaines informations sont invalides.');
  });

  it("ajoute une expérience en cours : elle devient le poste actuel et la date de fin est vidée", () => {
    creer();
    c['experience'].setValue({ companyName: ' Orange ', position: ' CTO ', startDate: '2025-01-01', endDate: '2025-02-01', isCurrent: false, description: '' });
    c['experience'].controls.isCurrent.setValue(true);
    expect(c['experience'].controls.endDate.value).toBe('');

    c['ajouterExperience']();

    expect(api['addAlumniExperience']).toHaveBeenCalledWith('al-1', {
      companyName: 'Orange', position: 'CTO', startDate: '2025-01-01', endDate: undefined, isCurrent: true, description: undefined,
    });
    expect(c['posteActuel']()?.companyName).toBe('Orange');
    expect(c['experiences']().filter((e) => e.isCurrent).length).toBe(1);
    expect(c['succesExperience']()).toBe('Expérience ajoutée.');
  });

  it("n'envoie pas une expérience incomplète et affiche l'erreur du serveur", () => {
    creer();
    c['ajouterExperience']();
    expect(api['addAlumniExperience']).not.toHaveBeenCalled();

    api['addAlumniExperience'].mockReturnValue(throwError(() => new ErreurApi(400, 'INVALID_EXPERIENCE', 'x')));
    c['experience'].patchValue({ companyName: 'Orange', position: 'CTO', startDate: '2025-01-01' });
    c['ajouterExperience']();
    expect(c['erreurExperience']()).toBe("L'expérience est invalide : vérifiez les champs.");
  });

  it('modifie une expérience existante puis permet d’annuler une autre modification', () => {
    creer();
    c['modifier'](atos);
    expect(c['experience'].getRawValue().companyName).toBe('Atos');
    c['experience'].controls.position.setValue('Architecte');
    c['ajouterExperience']();

    expect(api['updateAlumniExperience']).toHaveBeenCalledWith('al-1', 'x1', expect.objectContaining({ position: 'Architecte', endDate: '2023-06-30' }));
    expect(c['experiences']().find((e) => e.id === 'x1')?.position).toBe('Architecte');
    expect(c['succesExperience']()).toBe('Expérience modifiée.');
    expect(c['edition']()).toBeNull();

    c['modifier'](sonatel);
    c['annulerEdition']();
    expect(c['edition']()).toBeNull();
    expect(c['experience'].getRawValue().companyName).toBe('');
  });

  it("termine le poste actuel à la date du jour : le profil n'a plus de poste actuel", () => {
    creer();
    c['terminer'](sonatel);

    const requete = api['updateAlumniExperience'].mock.calls[0][2];
    expect(requete.isCurrent).toBe(false);
    expect(requete.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(c['posteActuel']()).toBeNull();
    expect(c['succesExperience']()).toContain('Poste terminé');

    c['terminer']({ id: 'x9' });
    expect(api['updateAlumniExperience']).toHaveBeenCalledTimes(1);

    api['updateAlumniExperience'].mockReturnValue(throwError(() => new ErreurApi(403, 'FORBIDDEN', 'x')));
    c['terminer'](atos);
    expect(c['erreurExperience']()).toBe('Action non autorisée.');
    expect(c['operation']()).toBeNull();
  });

  it("supprime une expérience, y compris celle en cours d'édition, et affiche l'erreur", () => {
    creer();
    c['modifier'](atos);
    c['supprimer'](atos);

    expect(api['deleteAlumniExperience']).toHaveBeenCalledWith('al-1', 'x1');
    expect(c['experiences']().map((e) => e.id)).toEqual(['x2']);
    expect(c['edition']()).toBeNull();

    c['supprimer']({});
    expect(api['deleteAlumniExperience']).toHaveBeenCalledTimes(1);

    api['deleteAlumniExperience'].mockReturnValue(throwError(() => new ErreurApi(404, 'NOT_FOUND', 'x')));
    c['supprimer'](sonatel);
    expect(c['erreurExperience']()).toBe('Expérience introuvable.');
  });
});

describe('datesCoherentes', () => {
  const groupe = (startDate: string, endDate: string, isCurrent = false) =>
    new FormGroup({ startDate: new FormControl(startDate), endDate: new FormControl(endDate), isCurrent: new FormControl(isCurrent) });

  it('refuse une fin avant le début, sauf pour un poste en cours', () => {
    expect(datesCoherentes(groupe('2024-01-01', '2023-01-01'))).toEqual({ datesIncoherentes: true });
    expect(datesCoherentes(groupe('2024-01-01', '2023-01-01', true))).toBeNull();
    expect(datesCoherentes(groupe('2024-01-01', '2025-01-01'))).toBeNull();
  });
});
