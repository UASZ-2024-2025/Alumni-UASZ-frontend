import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PromotionsService } from '../../../api/generes/alumni/api/promotions.service';
import { Promotion } from '../../../api/generes/alumni/model/promotion';
import { ErreurApi } from '../../modeles/erreur-api.model';
import { ConfirmationService } from '../../services/confirmation.service';
import { ToastService } from '../../services/toast.service';
import { ListePromotions } from './liste-promotions';

const p2024: Promotion = { id: 'p1', academicYear: 2024, specialty: 'Informatique', graduateCount: 12 };
const p2025: Promotion = { id: 'p2', academicYear: 2025, specialty: 'Réseaux', graduateCount: 0 };

describe('ListePromotions : modification et suppression (ALUM-271)', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let toast: { succes: ReturnType<typeof vi.fn>; erreur: ReturnType<typeof vi.fn> };
  let confirmation: { demander: ReturnType<typeof vi.fn> };
  let fixture: ComponentFixture<ListePromotions>;
  let c: ListePromotions;

  beforeEach(() => {
    api = {
      listPromotions: vi.fn(() => of([p2024, p2025])),
      createPromotion: vi.fn(() => of({ id: 'p3', academicYear: 2026, specialty: 'Data' })),
      updatePromotion: vi.fn((id: string, r: Promotion) => of({ ...r, id })),
      deletePromotion: vi.fn(() => of(undefined)),
      getPromotionGraduates: vi.fn(() => of([])),
    };
    toast = { succes: vi.fn(), erreur: vi.fn() };
    confirmation = { demander: vi.fn(() => Promise.resolve(true)) };
    TestBed.configureTestingModule({
      providers: [
        { provide: PromotionsService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmationService, useValue: confirmation },
      ],
    });
    fixture = TestBed.createComponent(ListePromotions);
    c = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('trie les promotions de la plus récente à la plus ancienne', () => {
    expect(c['promotions']().map((p) => p.id)).toEqual(['p2', 'p1']);
  });

  it('pré-remplit la modale et enregistre la modification', () => {
    c['modifier'](p2024);
    expect(c['enEdition']()).toBe(p2024);
    expect(c['formulaire'].getRawValue()).toEqual({ academicYear: 2024, specialty: 'Informatique' });

    c['formulaire'].controls.specialty.setValue('  Génie Logiciel ');
    c['enregistrer']();

    expect(api['updatePromotion']).toHaveBeenCalledWith('p1', { academicYear: 2024, specialty: 'Génie Logiciel' });
    expect(api['createPromotion']).not.toHaveBeenCalled();
    expect(toast.succes).toHaveBeenCalledWith('Promotion 2024 · Génie Logiciel modifiée.');
    expect(c['formulaireOuvert']()).toBe(false);
    expect(c['enEdition']()).toBeNull();
  });

  it("crée une promotion quand aucune n'est en cours de modification", () => {
    c['modifier'](p2024);
    c['ajouter']();
    expect(c['enEdition']()).toBeNull();
    c['formulaire'].setValue({ academicYear: 2026, specialty: 'Data' });
    c['enregistrer']();

    expect(api['createPromotion']).toHaveBeenCalledWith({ academicYear: 2026, specialty: 'Data' });
    expect(toast.succes).toHaveBeenCalledWith('Promotion 2026 · Data créée.');
  });

  it("n'envoie pas un formulaire invalide et explique un refus du serveur", () => {
    c['ajouter']();
    c['enregistrer']();
    expect(api['createPromotion']).not.toHaveBeenCalled();

    api['updatePromotion'].mockReturnValue(throwError(() => new ErreurApi(409, 'PROMOTION_ALREADY_EXISTS', 'Elle existe déjà.')));
    c['modifier'](p2024);
    c['enregistrer']();
    expect(c['erreur']()).toBe('Elle existe déjà.');
  });

  it('supprime une promotion après confirmation', async () => {
    await c['supprimer'](p2024);

    expect(confirmation.demander).toHaveBeenCalledWith(expect.objectContaining({ danger: true, libelleConfirmer: 'Supprimer' }));
    expect(api['deletePromotion']).toHaveBeenCalledWith('p1');
    expect(c['promotions']().map((p) => p.id)).toEqual(['p2']);
    expect(toast.succes).toHaveBeenCalledWith('Promotion 2024 · Informatique supprimée.');
  });

  it('ne supprime rien sans confirmation ni identifiant', async () => {
    confirmation.demander.mockReturnValue(Promise.resolve(false));
    await c['supprimer'](p2024);
    await c['supprimer']({ academicYear: 2020 });

    expect(api['deletePromotion']).not.toHaveBeenCalled();
  });

  it("affiche l'erreur de suppression", async () => {
    api['deletePromotion'].mockReturnValue(throwError(() => new ErreurApi(404, 'NOT_FOUND', 'x')));
    await c['supprimer'](p2024);

    expect(c['erreur']()).toBe("Cette promotion n'existe plus.");
    expect(c['suppression']()).toBeNull();
  });

  it("traduit un refus d'accès pour l'administration", () => {
    api['listPromotions'].mockReturnValue(throwError(() => new ErreurApi(403, 'FORBIDDEN', 'x')));
    c['charger']();

    expect(c['erreur']()).toBe("Action réservée à l'administrateur.");
  });
});
