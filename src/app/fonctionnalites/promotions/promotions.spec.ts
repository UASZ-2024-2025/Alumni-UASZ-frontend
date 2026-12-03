import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { PromotionsService } from '../../api/generes/alumni/api/promotions.service';
import { Promotion } from '../../api/generes/alumni/model/promotion';
import { ToastService } from '../../commun/services/toast.service';
import { Promotions } from './promotions';

const p2024: Promotion = { id: 'p1', academicYear: 2024, specialty: 'Informatique', graduateCount: 12 };
const p2025: Promotion = { id: 'p2', academicYear: 2025, specialty: 'Réseaux', graduateCount: 4 };

describe('Promotions (lecture seule enseignant)', () => {
  let api: Record<'listPromotions' | 'getPromotionGraduates', ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<Promotions>;
  let el: HTMLElement;

  const monter = () => {
    fixture = TestBed.createComponent(Promotions);
    fixture.detectChanges();
    el = fixture.nativeElement;
  };

  beforeEach(() => {
    api = {
      listPromotions: vi.fn(() => of([p2024, p2025])),
      getPromotionGraduates: vi.fn(() =>
        of([{ id: 's1', firstName: 'Awa', lastName: 'Fall', email: 'awa@uasz.sn' }]),
      ),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: PromotionsService, useValue: api },
        { provide: ToastService, useValue: { succes: vi.fn() } },
      ],
    });
  });

  it('liste les promotions sans bouton ni formulaire de création', () => {
    monter();
    const annees = [...el.querySelectorAll('tbody tr td:first-child')].map((c) =>
      c.textContent!.trim(),
    );
    expect(annees).toEqual(['2025', '2024']);
    expect(el.textContent).not.toContain('Ajouter une promotion');
    expect(el.querySelector('form.formulaire')).toBeNull();
  });

  it("affiche l'état vide sans inciter à créer une promotion", () => {
    api.listPromotions.mockReturnValue(of([]));
    monter();
    expect(el.textContent).toContain('Aucune promotion enregistrée.');
    expect(el.textContent).not.toContain('Créez la première promotion');
  });

  it('permet de consulter les diplômés d’une promotion', () => {
    monter();
    el.querySelector<HTMLButtonElement>('button[aria-label^="Voir les diplômés 2025"]')!.click();
    fixture.detectChanges();
    expect(api.getPromotionGraduates).toHaveBeenCalledWith('p2');
    expect(el.textContent).toContain('Awa Fall');
  });
});
