import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { GestionCv } from './gestion-cv';

describe('GestionCv (ALUM-273, ALUM-275)', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;

  const monter = (masquable: boolean) => {
    const fixture = TestBed.createComponent(GestionCv);
    fixture.componentRef.setInput('lienEditeur', '/espace-alumni/cv');
    fixture.componentRef.setInput('masquable', masquable);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };
  const caseMasquer = (el: HTMLElement) => el.querySelector<HTMLInputElement>('input[type="checkbox"]');

  beforeEach(() => {
    api = {
      getMyCvFile: vi.fn(() => throwError(() => new ErreurApi(404, 'CV_FILE_NOT_FOUND', 'Aucun'))),
      getStudentById: vi.fn(() => of({ id: 's1', cvHidden: false })),
      updateStudentCvVisibility: vi.fn((_: string, r: { hidden: boolean }) => of({ id: 's1', cvHidden: r.hidden })),
      uploadCvFile: vi.fn(() => of({ id: 'f-1', fileName: 'cv.pdf' })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: StudentsService, useValue: api },
        { provide: AuthentificationService, useValue: { utilisateur: () => ({ id: 'u-1' }) } },
      ],
    });
  });

  it("masque puis réaffiche le CV de l'Alumni inséré", () => {
    const { fixture, el } = monter(true);
    expect(el.textContent).toContain('Masquer mon CV');
    expect(caseMasquer(el)!.checked).toBe(false);

    caseMasquer(el)!.click();
    fixture.detectChanges();
    expect(api['updateStudentCvVisibility']).toHaveBeenCalledWith('u-1', { hidden: true });
    expect(el.textContent).toContain('Votre CV est masqué');

    caseMasquer(el)!.click();
    fixture.detectChanges();
    expect(api['updateStudentCvVisibility']).toHaveBeenLastCalledWith('u-1', { hidden: false });
    expect(el.textContent).toContain('Votre CV est publié');
  });

  it("revient à l'état précédent si le serveur refuse", () => {
    api['updateStudentCvVisibility'].mockReturnValue(throwError(() => new ErreurApi(403, 'FORBIDDEN', 'Non')));
    const { fixture, el } = monter(true);
    caseMasquer(el)!.click();
    fixture.detectChanges();
    expect(caseMasquer(el)!.checked).toBe(false);
    expect(el.textContent).toContain('Vous ne pouvez masquer que votre propre CV.');
  });

  it('supprime le CV importé après confirmation', () => {
    api['getMyCvFile'].mockReturnValue(of({ id: 'f-1', fileName: 'cv.pdf' }));
    api['deleteMyCvFile'] = vi.fn(() => of(undefined));
    const { fixture, el } = monter(false);
    const cliquer = (libelle: string, dans: Element = el) => {
      [...dans.querySelectorAll('button')].find((b) => b.textContent?.trim() === libelle)!.click();
      fixture.detectChanges();
    };

    cliquer('Supprimer');
    expect(api['deleteMyCvFile']).not.toHaveBeenCalled();
    cliquer('Supprimer', el.querySelector(':scope > app-modale')!); // l'autre fenêtre est celle de « Voir le CV »

    expect(api['deleteMyCvFile']).toHaveBeenCalled();
    expect(el.textContent).toContain('CV supprimé.');
    expect(el.textContent).toContain('Aucun CV importé');
  });

  it("sans interrupteur, propose tout de même l'import d'un PDF", () => {
    const { fixture, el } = monter(false);
    expect(caseMasquer(el)).toBeNull();
    expect(el.textContent).toContain('Aucun CV importé');

    const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [new File(['%PDF-'], 'cv.pdf', { type: 'application/pdf' })] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(api['uploadCvFile']).toHaveBeenCalled();
    expect(el.textContent).toContain('CV importé.');
  });
});
