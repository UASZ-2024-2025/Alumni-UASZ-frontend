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
          listStudentCvs: () => of([{ id: 'v1', title: 'Ancien', language: 'Français' }]),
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

  it('envoie puis retire la photo, la bannière et les fichiers joints', () => {
    URL.createObjectURL = vi.fn(() => 'blob:image');
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    for (const nom of ['uploadAlumniPhoto', 'uploadAlumniBanner', 'deleteAlumniPhoto', 'deleteAlumniBanner',
      'addAlumniProfileFile', 'deleteAlumniProfileFile']) api[nom] = vi.fn(() => of(undefined));
    api['getAlumniPhoto'] = vi.fn(() => of(new Blob(['p'])));
    api['getAlumniBanner'] = vi.fn(() => of(new Blob(['b'])));
    api['getAlumniProfileFile'] = vi.fn(() => of(new Blob(['f'])));
    api['getAlumniById'].mockReturnValue(of({ ...profil, hasPhoto: true, hasBanner: true, entries: [
      { id: 'e2', section: 'PROJECT', title: 'Alumni', files: [{ id: 'f1', fileName: 'a.pdf' }] },
    ] }));
    creer();
    expect(el.querySelectorAll('img')).toHaveLength(2);

    const image = new File(['x'], 'a.png', { type: 'image/png' });
    for (const champ of el.querySelectorAll<HTMLInputElement>('.choisir input')) {
      Object.defineProperty(champ, 'files', { value: [image] });
      champ.dispatchEvent(new Event('change'));
    }
    expect(api['uploadAlumniPhoto']).toHaveBeenCalledWith('u1', image);
    expect(api['uploadAlumniBanner']).toHaveBeenCalledWith('u1', image);

    c['retirerImage']('photo');
    c['retirerImage']('banniere');
    c['joindre']({ id: 'e2' } as never, image);
    c['joindre']({ id: 'e2' } as never, null);
    c['retirerFichier']({ id: 'f1' });
    c['telechargerFichier']({ id: 'f1', fileName: 'a.pdf' });
    expect(api['addAlumniProfileFile']).toHaveBeenCalledTimes(1);
    expect(api['deleteAlumniProfileFile']).toHaveBeenCalledWith('u1', 'f1');
    expect(clic).toHaveBeenCalled();

    api['getAlumniProfileFile'].mockReturnValue(throwError(() => new ErreurApi(404, 'FILE_NOT_FOUND', 'x')));
    c['telechargerFichier']({ id: 'f1' });
    expect(c['erreur']()).toBe('Impossible de télécharger le fichier.');
    clic.mockRestore();
  });

  it('propose au propriétaire de télécharger ses anciens CV', () => {
    creer();
    expect(el.textContent).toContain('Télécharger « Ancien » (Français)');
  });

  it('refuse une image trop lourde ou d’un autre format sans appeler le serveur', () => {
    api['uploadAlumniPhoto'] = vi.fn(() => of(undefined));
    creer();
    for (const fichier of [new File(['x'], 'a.gif', { type: 'image/gif' }),
      new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' })]) {
      c['envoyerImage']('photo', { target: { files: [fichier], value: '' } } as never);
    }
    expect(api['uploadAlumniPhoto']).not.toHaveBeenCalled();
    expect(c['erreur']()).toContain('2 Mo');
  });

  it('supprime après confirmation seulement, et dit pourquoi un envoi est refusé', () => {
    creer();
    c['supprimerExperience'](sonatel);
    c['supprimerElement']({ id: 'e1', title: 'Java' } as never);
    expect(api['deleteAlumniExperience']).not.toHaveBeenCalled();
    expect(api['deleteAlumniProfileEntry']).not.toHaveBeenCalled();

    c['supprimerExperience'](sonatel);
    c['confirmerSuppression']();
    c['supprimerElement']({ id: 'e1', title: 'Java' } as never);
    c['confirmerSuppression']();
    expect(api['deleteAlumniExperience']).toHaveBeenCalledWith('u1', 'x1');
    expect(api['deleteAlumniProfileEntry']).toHaveBeenCalledWith('u1', 'e1');

    api['deleteAlumniPhoto'] = vi.fn(() => throwError(() => new ErreurApi(400, 'X', 'x')));
    c['retirerImage']('photo');
    expect(c['erreur']()).toBeTruthy();
  });

  it('ouvre chaque formulaire et ajoute, corrige ou convertit les saisies', () => {
    creer();
    c['modifierVisibilite']();
    expect(c['saisie']()?.titre).toBe('Confidentialité');
    c['modifierEntete']();
    c['enregistrer']({ graduationYear: '2021' });
    expect(api['updateAlumniProfile']).toHaveBeenLastCalledWith('u1', { graduationYear: 2021 });
    c['modifierEntete']();
    c['enregistrer']({ graduationYear: '' });
    expect(api['updateAlumniProfile']).toHaveBeenLastCalledWith('u1', { graduationYear: undefined });

    c['saisirExperience'](undefined, true);
    expect(c['saisie']()?.valeurs).toEqual({ employmentType: 'BENEVOLAT' });
    c['enregistrer']({ position: 'Mentor', endDate: '2024-01-01' });
    expect(api['addAlumniExperience']).toHaveBeenCalled();

    c['saisirElement'](SECTIONS[0], { id: 'e1' } as never);
    c['enregistrer']({ title: 'M2', startDate: '2020-01-01', endDate: '2021-01-01' });
    expect(api['updateAlumniProfileEntry']).toHaveBeenCalled();
    expect(c['duree']()).toBe('');
  });

  it('signale une session sans compte', () => {
    creer(undefined, '');
    expect(c['erreur']()).toBe('Session invalide : reconnectez-vous.');
  });
});
