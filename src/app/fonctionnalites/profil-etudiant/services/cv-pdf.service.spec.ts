import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { CvPdfService, enregistrerFichier } from './cv-pdf.service';

describe('CvPdfService (ALUM-272)', () => {
  afterEach(() => vi.restoreAllMocks());

  const monter = () => {
    const api = {
      downloadStudentCvPdf: vi.fn(() => of(new Blob(['%PDF-'], { type: 'application/pdf' }))),
      downloadCvFile: vi.fn(() => of(new Blob(['%PDF-'], { type: 'application/pdf' }))),
    };
    TestBed.configureTestingModule({ providers: [{ provide: StudentsService, useValue: api }] });
    return { api, service: TestBed.inject(CvPdfService) };
  };

  it('télécharge le PDF produit par le serveur, dans la langue demandée', async () => {
    const { api, service } = monter();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:cv');
    URL.revokeObjectURL = vi.fn();

    await service.telecharger('u1', 'Anglais', 'Resume_Awa.pdf');
    await service.telecharger('u1', 'Wolof', 'CV_Awa.pdf');
    await service.telechargerImporte('f1', 'cv.pdf');

    expect(api.downloadStudentCvPdf).toHaveBeenNthCalledWith(1, 'u1', 'Anglais');
    expect(api.downloadStudentCvPdf).toHaveBeenNthCalledWith(2, 'u1', 'Français');
    expect(api.downloadCvFile).toHaveBeenCalledWith('f1');
    expect(clic).toHaveBeenCalledTimes(3);
  });

  it('enregistre le fichier sous le nom donné', () => {
    let nom = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { nom = this.download; });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    enregistrerFichier(new Blob(['x']), 'CV_Awa_Ndiaye.pdf');
    expect(nom).toBe('CV_Awa_Ndiaye.pdf');
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
