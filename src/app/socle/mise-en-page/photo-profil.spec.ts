import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AlumniService } from '../../api/generes/alumni/api/alumni.service';
import { PhotoProfil } from './photo-profil';

describe('PhotoProfil (ALUM-323)', () => {
  const lire = vi.fn();

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    lire.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: AlumniService, useValue: { getAlumniPhoto: lire } }] });
  });

  it("charge la photo de l'Alumni et la libère au changement de compte", () => {
    const photo = TestBed.inject(PhotoProfil);
    lire.mockReturnValue(of(new Blob(['p'])));
    photo.charger('u1');
    expect(photo.adresse()).toBe('blob:photo');

    photo.charger(null);
    expect(photo.adresse()).toBe('');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo');
    expect(lire).toHaveBeenCalledTimes(1);
  });

  it('ignore la réponse tardive du compte précédent', () => {
    const photo = TestBed.inject(PhotoProfil);
    const lente = new Subject<Blob>();
    lire.mockReturnValue(lente);
    photo.charger('u1');
    photo.charger(null);
    lente.next(new Blob(['p']));
    expect(photo.adresse()).toBe('');
  });

  it('garde les initiales quand il n’y a pas de photo', () => {
    const photo = TestBed.inject(PhotoProfil);
    lire.mockReturnValue(throwError(() => new Error('404')));
    photo.charger('u1');
    expect(photo.adresse()).toBe('');
  });
});
