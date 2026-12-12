import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { VoirCv } from './voir-cv';

describe('VoirCv (ALUM-323)', () => {
  const api = { downloadCvFile: vi.fn() };

  function monter() {
    TestBed.configureTestingModule({ providers: [{ provide: StudentsService, useValue: api }] });
    const fixture = TestBed.createComponent(VoirCv);
    fixture.componentRef.setInput('fichier', { id: 'cv1', fileName: 'cv.pdf' });
    fixture.detectChanges();
    return { fixture, c: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:cv');
    URL.revokeObjectURL = vi.fn();
    api.downloadCvFile.mockReturnValue(of(new Blob(['%PDF-'])));
  });

  it('affiche le PDF dans la fenêtre, le télécharge puis libère le fichier à la fermeture', async () => {
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { fixture, c, el } = monter();
    await c['ouvrir']();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.querySelector('iframe')!.getAttribute('src')).toBe('blob:cv');
    c['telecharger']();
    expect(clic).toHaveBeenCalled();

    c['fermer']();
    fixture.detectChanges();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:cv');
    expect(el.querySelector('iframe')).toBeNull();
    clic.mockRestore();
  });

  it("explique qu'un CV devenu illisible ne s'ouvre plus", async () => {
    api.downloadCvFile.mockReturnValue(throwError(() => new Error('404')));
    const { fixture, c, el } = monter();
    await c['ouvrir']();
    fixture.detectChanges();

    expect(el.textContent).toContain("Ce CV n'est plus consultable.");
    expect(el.querySelector('iframe')).toBeNull();
  });
});
