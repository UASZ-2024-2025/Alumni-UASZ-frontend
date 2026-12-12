import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvResponse } from '../../../api/generes/alumni/model/cvResponse';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { MODELE_PAR_DEFAUT } from '../modeles/cv.modele';
import { CvPdfService } from '../services/cv-pdf.service';
import { EditeurCv } from './editeur-cv';

const cv = (template: string): CvResponse => ({ id: 'cv-1', title: 'Développeuse Java', template, language: 'Français', skills: [] });
const attendre = () => new Promise((r) => setTimeout(r));

describe('EditeurCv : choix du modèle', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let pdf: { telecharger: ReturnType<typeof vi.fn> };
  let fixture: ReturnType<typeof TestBed.createComponent<EditeurCv>>;
  let el: HTMLElement;

  const ouvrir = async (enregistre: CvResponse | null) => {
    api['listStudentCvs'].mockReturnValue(of(enregistre ? [enregistre] : []));
    fixture = TestBed.createComponent(EditeurCv);
    (fixture.componentInstance as unknown as { delaiAuto: number }).delaiAuto = 0;
    fixture.detectChanges();
    await attendre();
    fixture.detectChanges();
    el = fixture.nativeElement;
  };

  const radio = (code: string) => el.querySelector<HTMLInputElement>(`app-selecteur-modele-cv input[value="${code}"]`)!;
  const coche = () => [...el.querySelectorAll<HTMLInputElement>('app-selecteur-modele-cv input:checked')].map((r) => r.value);
  const modeleApercu = () => el.querySelector('app-apercu-cv article')?.getAttribute('data-modele');
  const etat = () => el.querySelector('.actions-cv .etat')?.textContent?.trim() ?? '';
  const bouton = (texte: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === texte) as HTMLButtonElement;
  const choisir = (code: string) => {
    radio(code).click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    api = {
      getStudentById: vi.fn(() => of({ id: 's-1', userId: 'u-1', firstName: 'Awa', lastName: 'Diop' })),
      listStudentCvs: vi.fn(),
      getStudentCvPhoto: vi.fn(() => throwError(() => new ErreurApi(404, 'PHOTO_NOT_FOUND', 'Aucune'))),
      updateStudentCv: vi.fn(() => of(cv('CLASSIC'))),
    };
    pdf = { telecharger: vi.fn(() => Promise.resolve()) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: StudentsService, useValue: api },
        { provide: CvPdfService, useValue: pdf },
        { provide: AuthentificationService, useValue: { role: () => 'ETUDIANT', utilisateur: () => ({ id: 'u-1', firstName: 'Awa', lastName: 'Diop' }) } },
      ],
    });
  });

  it('retrouve le modèle enregistré à la visite suivante', async () => {
    await ouvrir(cv('CLASSIC'));

    expect(coche()).toEqual(['CLASSIC']);
    expect(modeleApercu()).toBe('CLASSIC');
    expect(etat()).toBe('Toutes les modifications sont enregistrées');
  });

  it('propose le modèle par défaut tant qu’aucun CV n’est enregistré', async () => {
    await ouvrir(null);

    expect(coche()).toEqual([MODELE_PAR_DEFAUT]);
    expect(modeleApercu()).toBe(MODELE_PAR_DEFAUT);
  });

  it('remplace un modèle inconnu par le modèle par défaut', async () => {
    await ouvrir(cv('ANCIEN_MODELE'));

    expect(coche()).toEqual([MODELE_PAR_DEFAUT]);
    expect(modeleApercu()).toBe(MODELE_PAR_DEFAUT);
  });

  it('met l’aperçu à jour dès qu’on choisit un modèle', async () => {
    await ouvrir(cv('MODERN_BLUE'));
    choisir('UASZ_VERT');
    expect(modeleApercu()).toBe('UASZ_VERT');

    choisir('CLASSIC');
    expect(modeleApercu()).toBe('CLASSIC');
  });

  it('enregistre tout seul le modèle choisi avec le CV (champ template), sans bouton à presser', async () => {
    await ouvrir(cv('MODERN_BLUE'));
    expect(bouton('Enregistrer le CV français')).toBeUndefined();
    choisir('UASZ_VERT');
    expect(etat()).toContain('Modifications en cours');
    await attendre();
    await attendre();
    fixture.detectChanges();

    expect(api['updateStudentCv']).toHaveBeenCalledTimes(1);
    expect(api['updateStudentCv'].mock.calls[0][1].template).toBe('UASZ_VERT');
    expect(etat()).toBe('Toutes les modifications sont enregistrées');
  });

  it("n'enregistre rien tant que le titre manque, et le dit", async () => {
    await ouvrir(cv('MODERN_BLUE'));
    const champ = el.querySelector<HTMLInputElement>('app-champ[formcontrolname="titre"] input')!;
    champ.value = '';
    champ.dispatchEvent(new Event('input'));
    await attendre();
    fixture.detectChanges();

    expect(api['updateStudentCv']).not.toHaveBeenCalled();
    expect(etat()).toBe('Ajoutez un titre pour enregistrer');
  });

  it('enregistre le modèle choisi avant de télécharger le PDF du serveur', async () => {
    await ouvrir(cv('MODERN_BLUE'));
    choisir('CLASSIC');
    bouton('Télécharger le CV français (PDF)').click();
    await attendre();
    await attendre();

    expect(api['updateStudentCv'].mock.calls[0][1].template).toBe('CLASSIC');
    expect(pdf.telecharger).toHaveBeenCalledWith('u-1', 'Français', expect.stringMatching(/^CV/));
  });
});
