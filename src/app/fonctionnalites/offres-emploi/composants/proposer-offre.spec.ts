import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { OffersService } from '../../../api/generes/offres-emploi/api/offers.service';
import { ProposalsService } from '../../../api/generes/offres-emploi/api/proposals.service';
import { JobOffer } from '../../../api/generes/offres-emploi/model/jobOffer';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { ProposerOffre } from './proposer-offre';

const offre = (id: string, publisherId = 'autre'): JobOffer =>
  ({ id, title: `Offre ${id}`, companyName: 'Sonatel', publisherId }) as JobOffer;

describe('ProposerOffre (ALUM-271)', () => {
  let offresApi: { searchOffers: ReturnType<typeof vi.fn> };
  let propositions: { createProposal: ReturnType<typeof vi.fn> };
  let fixture: ComponentFixture<ProposerOffre>;
  let el: HTMLElement;
  let c: ProposerOffre;

  function creer(role = 'ALUMNI', offreId: string | null = null): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: OffersService, useValue: offresApi },
        { provide: ProposalsService, useValue: propositions },
        { provide: AuthentificationService, useValue: { utilisateur: () => ({ id: 'moi', companyId: 'ent-1' }), role: () => role } },
      ],
    });
    fixture = TestBed.createComponent(ProposerOffre);
    fixture.componentRef.setInput('etudiantId', 'etu-1');
    fixture.componentRef.setInput('nomEtudiant', 'Awa Diop');
    fixture.componentRef.setInput('offreId', offreId);
    fixture.detectChanges();
    el = fixture.nativeElement;
    c = fixture.componentInstance;
  }

  const ouvrir = () => {
    c['ouvrir']();
    fixture.detectChanges();
  };

  beforeEach(() => {
    offresApi = { searchOffers: vi.fn(() => of({ content: [offre('o1'), offre('o2')], totalElements: 2 })) };
    propositions = { createProposal: vi.fn(() => of({})) };
  });

  it('un Alumni voit toutes les offres ouvertes', () => {
    creer();
    ouvrir();

    expect(offresApi.searchOffers).toHaveBeenCalledWith(undefined, undefined, undefined, undefined, undefined, 'OPEN', 0, 20);
    expect(el.querySelectorAll('option').length).toBe(3);
  });

  it("une entreprise ne voit que les offres qu'elle a publiées", () => {
    offresApi.searchOffers.mockReturnValue(of({ content: [offre('o1', 'moi'), offre('o2')], totalElements: 2 }));
    creer('ENTREPRISE');
    ouvrir();

    expect(offresApi.searchOffers).toHaveBeenCalledWith(undefined, undefined, 'ent-1', undefined, undefined, 'OPEN', 0, 20);
    expect(c['offres']().map((o) => o.id)).toEqual(['o1']);
  });

  it('cherche une offre par texte et invite à préciser si tout ne tient pas sur la page', () => {
    creer();
    ouvrir();
    offresApi.searchOffers.mockReturnValue(of({ content: [offre('o3')], totalElements: 45 }));
    c['formulaire'].controls.recherche.setValue('  java ');
    c['rechercher']();
    fixture.detectChanges();

    expect(offresApi.searchOffers).toHaveBeenLastCalledWith('java', undefined, undefined, undefined, undefined, 'OPEN', 0, 20);
    expect(el.textContent).toContain('1 offres affichées sur 45');
  });

  it('dit quand aucune offre ne correspond à la recherche', () => {
    creer();
    ouvrir();
    offresApi.searchOffers.mockReturnValue(of({ content: [], totalElements: 0 }));
    c['formulaire'].controls.recherche.setValue('cobol');
    c['rechercher']();
    fixture.detectChanges();

    expect(el.textContent).toContain('Aucune offre ouverte ne correspond à cette recherche.');
  });

  it("affiche l'erreur du chargement des offres", () => {
    offresApi.searchOffers.mockReturnValue(throwError(() => new ErreurApi(503, 'X', 'Service indisponible')));
    creer();
    ouvrir();

    expect(el.textContent).toContain('Service indisponible');
  });

  it("exige le choix d'une offre avant l'envoi", () => {
    creer();
    ouvrir();
    c['envoyer']();

    expect(propositions.createProposal).not.toHaveBeenCalled();
    expect(c['formulaire'].controls.offerId.hasError('required')).toBe(true);
  });

  it("envoie la proposition avec l'offre imposée et le message", () => {
    creer('ALUMINI', 'o9');
    ouvrir();
    expect(offresApi.searchOffers).not.toHaveBeenCalled();
    c['formulaire'].controls.message.setValue('  Profil idéal  ');
    c['envoyer']();
    fixture.detectChanges();

    expect(propositions.createProposal).toHaveBeenCalledWith({ offerId: 'o9', studentId: 'etu-1', message: 'Profil idéal' });
    expect(el.textContent).toContain('Proposition envoyée : Awa Diop');
  });

  it.each([
    ['STUDENT_ALREADY_APPLIED', 'Cet étudiant a déjà postulé à cette offre'],
    ['PROPOSAL_ALREADY_PENDING', 'attend déjà la réponse de cet étudiant'],
    ['AUTRE', 'Cette proposition existe déjà.'],
  ])('traduit le conflit %s', (code, attendu) => {
    propositions.createProposal.mockReturnValue(throwError(() => new ErreurApi(409, code, 'message du serveur')));
    creer('ALUMINI', 'o9');
    ouvrir();
    c['envoyer']();
    fixture.detectChanges();

    expect(el.textContent).toContain(attendu);
  });

  it("traduit l'offre fermée", () => {
    propositions.createProposal.mockReturnValue(throwError(() => new ErreurApi(400, 'OFFER_NOT_OPEN', 'x')));
    creer('ALUMINI', 'o9');
    ouvrir();
    c['envoyer']();
    fixture.detectChanges();

    expect(el.textContent).toContain("Cette offre n'est plus ouverte aux propositions.");
  });
});
