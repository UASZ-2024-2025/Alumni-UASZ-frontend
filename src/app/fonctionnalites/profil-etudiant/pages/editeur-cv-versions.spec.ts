import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { CvPdfService } from '../services/cv-pdf.service';
import { EditeurCv } from './editeur-cv';

const FR: CvResponse = {
  id: 'cv-fr', title: 'Développeuse Java', template: 'UASZ_VERT', language: 'Français', summary: 'Bonjour',
  birthDate: '2001-12-09', nationality: 'Sénégalaise', skills: ['Java'],
  experiences: [{ companyName: 'Sonatel', position: 'Stagiaire', startDate: '2024-09-01' }],
  languages: [{ language: 'Anglais', proficiency: 'Courant' }],
};
const EN: CvResponse = { id: 'cv-en', title: 'Java developer', template: 'RESUME_MODERN', language: 'Anglais', skills: [] };
const attendre = () => new Promise((r) => setTimeout(r));

describe('EditeurCv : versions française et anglaise (ALUM-272)', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let pdf: { telecharger: ReturnType<typeof vi.fn> };
  let fixture: ReturnType<typeof TestBed.createComponent<EditeurCv>>;
  let el: HTMLElement;

  const ouvrir = async (versions: CvResponse[], role = 'ETUDIANT') => {
    api['listStudentCvs'].mockReturnValue(of(versions));
    TestBed.overrideProvider(AuthentificationService, {
      useValue: { role: () => role, utilisateur: () => ({ id: 'u-1', firstName: 'Awa', lastName: 'Diop' }) },
    });
    fixture = TestBed.createComponent(EditeurCv);
    (fixture.componentInstance as unknown as { delaiAuto: number }).delaiAuto = 0;
    fixture.detectChanges();
    await attendre();
    fixture.detectChanges();
    el = fixture.nativeElement;
  };
  const onglet = (texte: string) => {
    [...el.querySelectorAll<HTMLButtonElement>('app-onglets button')].find((b) => b.textContent?.trim() === texte)!.click();
    fixture.detectChanges();
  };
  const bouton = (debut: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim().startsWith(debut));
  const modeles = () => [...el.querySelectorAll<HTMLInputElement>('app-selecteur-modele-cv input')].map((r) => r.value);
  const titre = () => el.querySelector<HTMLInputElement>('app-champ[formcontrolname="titre"] input')!.value;

  beforeEach(() => {
    api = {
      getStudentById: vi.fn(() => of({ id: 's-1', userId: 'u-1', firstName: 'Awa', lastName: 'Diop' })),
      listStudentCvs: vi.fn(),
      getStudentCvPhoto: vi.fn(() => throwError(() => new ErreurApi(404, 'PHOTO_NOT_FOUND', 'Aucune'))),
      updateStudentCv: vi.fn((_: string, r: { language: string }) => of({ ...(r.language === 'Anglais' ? EN : FR), id: 'nouveau', onePage: true })),
    };
    pdf = { telecharger: vi.fn(() => Promise.resolve()) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: StudentsService, useValue: api },
        { provide: CvPdfService, useValue: pdf },
        { provide: AuthentificationService, useValue: {} },
      ],
    });
  });

  it('garde deux CV distincts, chacun avec ses modèles', async () => {
    await ouvrir([FR, EN]);
    expect(titre()).toBe('Développeuse Java');
    expect(modeles()).toEqual(['MODERN_BLUE', 'UASZ_VERT', 'CLASSIC']);
    expect(el.textContent).toContain('Informations personnelles');

    onglet('CV anglais');
    expect(titre()).toBe('Java developer');
    expect(modeles()).toEqual(['RESUME_CLASSIC', 'RESUME_MODERN']);
    // ni photo ni informations personnelles dans le CV anglais
    expect(el.textContent).not.toContain('Informations personnelles');
    expect(el.querySelector('.vignette-photo')).toBeNull();
    expect(el.textContent).toContain('Professional Summary');
  });

  it('montre la progression du CV, sans compter les étapes facultatives', async () => {
    await ouvrir([FR, EN]);
    const jauge = () => el.querySelector('.parcours [role="progressbar"]')!.getAttribute('aria-valuenow');
    const faites = () => [...el.querySelectorAll('.parcours .etape.faite')].map((b) => b.textContent!.replace(/\(.*\)/, '').trim());
    // essentiel, expériences, compétences et langues remplis ; la formation manque
    expect(jauge()).toBe('80');
    expect(faites()).toEqual(["L'essentiel", 'Expériences', 'Compétences', 'Langues', 'Informations personnelles']);

    onglet('CV anglais');
    expect(jauge()).toBe('0');
    expect(el.querySelector('.parcours')!.textContent).not.toContain('Informations personnelles');
  });

  it('crée la version anglaise à partir de la française, sans écraser la française, puis l’enregistre seule', async () => {
    await ouvrir([FR]);
    onglet('CV anglais');
    bouton('Créer la version anglaise')!.click();
    fixture.detectChanges();

    expect(titre()).toBe('Développeuse Java');
    expect(el.textContent).toContain('pré-remplie à partir de la version française');
    expect(api['updateStudentCv']).not.toHaveBeenCalled();

    await attendre();
    await attendre();
    expect(api['updateStudentCv']).toHaveBeenCalledTimes(1);
    const requete = api['updateStudentCv'].mock.calls[0][1];
    expect(requete).toMatchObject({ language: 'Anglais', template: 'RESUME_CLASSIC', summary: undefined, birthDate: undefined });
    expect(requete.experiences[0]).toMatchObject({ position: 'Intern', companyName: 'Sonatel' });

    // la version française n'a pas bougé
    onglet('CV français');
    expect(titre()).toBe('Développeuse Java');
  });

  it('enregistre la saisie de la langue quittée, avec ses propres données', async () => {
    await ouvrir([FR, EN]);
    const champ = el.querySelector<HTMLInputElement>('app-champ[formcontrolname="titre"] input')!;
    champ.value = 'Développeuse Java senior';
    champ.dispatchEvent(new Event('input'));
    onglet('CV anglais');
    await attendre();
    await attendre();

    expect(api['updateStudentCv']).toHaveBeenCalledTimes(1);
    expect(api['updateStudentCv'].mock.calls[0][1]).toMatchObject({ language: 'Français', title: 'Développeuse Java senior' });
    expect(titre()).toBe('Java developer');
  });

  it("ne propose pas la création assistée quand l'autre version n'existe pas", async () => {
    await ouvrir([]);
    onglet('CV anglais');
    expect(bouton('Créer la version')).toBeUndefined();
  });

  it('prévient quand le CV enregistré dépasse une page', async () => {
    await ouvrir([{ ...FR, onePage: false }]);
    expect(el.textContent).toContain('dépasse une page A4');
  });

  it('télécharge le PDF de la version affichée, depuis le serveur', async () => {
    await ouvrir([FR, EN]);
    onglet('CV anglais');
    bouton('Télécharger le CV anglais')!.click();
    await attendre();
    expect(api['updateStudentCv']).not.toHaveBeenCalled();
    expect(pdf.telecharger).toHaveBeenCalledWith('u-1', 'Anglais', expect.stringMatching(/^Resume/));
  });

  it("ouvre l'éditeur aux Alumni, avec le lien vers leur profil", async () => {
    await ouvrir([], 'ALUMNI');
    expect(el.querySelector('a[href="/espace-alumni/profil"]')).not.toBeNull();
  });
});
