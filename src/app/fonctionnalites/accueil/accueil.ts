import { Observable, of } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlumniService } from '../../api/generes/alumni/api/alumni.service';
import { CompaniesService } from '../../api/generes/alumni/api/companies.service';
import { DashboardService } from '../../api/generes/analyses-correspondances/api/dashboard.service';
import { MatchingsService } from '../../api/generes/analyses-correspondances/api/matchings.service';
import { ApplicationsService } from '../../api/generes/offres-emploi/api/applications.service';
import { CompanyHomeService } from '../../api/generes/offres-emploi/api/companyHome.service';
import { OffersService } from '../../api/generes/offres-emploi/api/offers.service';
import { ProposalsService } from '../../api/generes/offres-emploi/api/proposals.service';
import { StudentHomeService } from '../../api/generes/offres-emploi/api/studentHome.service';
import { OfferStatus } from '../../api/generes/offres-emploi/model/offerStatus';
import { UsersService } from '../../api/generes/utilisateurs/api/users.service';
import { Bouton } from '../../commun/components/bouton/bouton';
import { EntetePage } from '../../commun/components/entete-page/entete-page';
import { AuthentificationService } from '../../socle/authentification/services/authentification.service';
import { AccueilEnseignant } from './accueil-enseignant';

/** Phrase d'accueil propre à chaque rôle (ALUM-231 étudiant, ALUM-234 Alumni, ALUM-237 entreprise). */
const INTRO: Record<string, string> = {
  ETUDIANT: 'Repérez les offres faites pour vous et suivez vos candidatures.',
  ALUMNI: 'Suivez vos propositions et vos candidatures, et restez en lien avec la communauté.',
  ENTREPRISE: 'Traitez les candidatures reçues et gérez vos offres.',
  ADMINISTRATEUR: 'Pilotez la plateforme : entreprises, comptes et statistiques.',
};

/** Un chiffre du tableau de bord : il mène à la page où l'on agit. */
export interface Bloc {
  libelle: string;
  lien: string;
  /** Texte affiché quand le chiffre vaut 0. */
  vide: string;
  source: () => Observable<number | string>;
}

interface EtatBloc extends Omit<Bloc, 'source'> {
  etat: 'chargement' | 'pret' | 'erreur';
  valeur?: number | string;
}

/**
 * Page d'accueil (ALUM-276) : un tableau de bord par rôle, l'action principale en premier et mise en avant.
 * Chaque chiffre mène à sa page ; les notifications restent dans la cloche de l'en-tête.
 * Un chiffre indisponible n'empêche pas d'afficher les autres.
 */
@Component({
  selector: 'app-accueil',
  imports: [AccueilEnseignant, Bouton, EntetePage, RouterLink],
  template: `
    @if (auth.role() === 'ENSEIGNANT') {
      <app-accueil-enseignant />
    } @else {
      <app-entete-page [titre]="salutation()">
        <p class="intro">{{ intro() }}</p>
      </app-entete-page>

      @if (enErreur()) {
        <div class="alerte" role="alert">
          Certains chiffres n'ont pas pu être chargés.
          <app-bouton variante="secondaire" [petit]="true" (clic)="charger()">Réessayer</app-bouton>
        </div>
      }
      <div class="blocs">
        @for (b of blocs(); track b.libelle; let premier = $first) {
          <a class="bloc" [class.principal]="premier" [routerLink]="b.lien" [attr.aria-busy]="b.etat === 'chargement'">
            <span class="libelle">{{ b.libelle }}</span>
            @switch (b.etat) {
              @case ('chargement') { <span class="valeur attente" aria-label="Chargement">…</span> }
              @case ('erreur') { <span class="valeur">—</span><span class="detail">Indisponible</span> }
              @default {
                <span class="valeur">{{ b.valeur }}</span>
                @if (b.valeur === 0) { <span class="detail">{{ b.vide }}</span> }
              }
            }
            <span class="aller" aria-hidden="true">→</span>
          </a>
        }
      </div>
    }
  `,
  styles: `
    .intro { margin: .25rem 0 0; color: var(--mu); }
    .alerte { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 14px; padding: 10px 14px;
      border: 1px solid var(--bd); border-radius: var(--rayon); background: var(--sf); }
    .blocs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr)); gap: 12px; }
    .bloc { position: relative; display: flex; flex-direction: column; gap: 4px; min-height: 110px; padding: 16px 18px;
      border: 1px solid var(--bd); border-radius: var(--rayon); background: var(--sf); color: inherit; text-decoration: none; }
    .bloc:hover { border-color: var(--g8); }
    .bloc:focus-visible { outline: 2px solid var(--g8); outline-offset: 2px; }
    .libelle { color: var(--mu); font-size: var(--t-s); font-weight: 600; }
    .valeur { font-size: 2rem; font-weight: 800; line-height: 1.1; }
    .attente { opacity: .4; }
    .detail { color: var(--mu); font-size: var(--t-xs); }
    .aller { position: absolute; right: 14px; bottom: 10px; color: var(--g8); font-weight: 700; }
    /* Action principale du rôle : deux colonnes, aux couleurs de l'université. */
    .principal { grid-column: span 2; background: var(--g8); border-color: var(--g8); color: #fff; }
    .principal .libelle, .principal .detail, .principal .aller { color: #ffffffd9; }
    .principal .valeur { font-size: 2.6rem; }
    @media (max-width: 520px) { .principal { grid-column: auto; } }
  `,
})
export class Accueil implements OnInit {
  protected readonly auth = inject(AuthentificationService);
  private readonly offres = inject(OffersService);
  private readonly candidatures = inject(ApplicationsService);
  private readonly propositions = inject(ProposalsService);
  private readonly matchings = inject(MatchingsService);
  private readonly accueilEtudiant = inject(StudentHomeService);
  private readonly accueilEntreprise = inject(CompanyHomeService);
  private readonly alumni = inject(AlumniService);
  private readonly entreprises = inject(CompaniesService);
  private readonly comptes = inject(UsersService);
  private readonly statistiques = inject(DashboardService);

  protected readonly salutation = computed(() => {
    const prenom = this.auth.utilisateur()?.firstName?.trim();
    return prenom ? `Bonjour ${prenom}` : 'Bonjour';
  });
  protected readonly intro = computed(() => INTRO[this.auth.role() ?? ''] ?? '');
  protected readonly blocs = signal<EtatBloc[]>([]);
  protected readonly enErreur = computed(() => this.blocs().some((b) => b.etat === 'erreur'));

  ngOnInit(): void {
    if (this.auth.role() !== 'ENSEIGNANT') {
      this.charger();
    }
  }

  protected charger(): void {
    const blocs = this.blocsDuRole();
    this.blocs.set(blocs.map(({ libelle, lien, vide }) => ({ libelle, lien, vide, etat: 'chargement' })));
    blocs.forEach((bloc, i) => {
      const maj = (changement: Partial<EtatBloc>) =>
        this.blocs.update((l) => l.map((b, j) => (j === i ? { ...b, ...changement } : b)));
      bloc.source().subscribe({
        next: (valeur) => maj({ etat: 'pret', valeur }),
        error: () => maj({ etat: 'erreur' }),
      });
    });
  }

  /** Ordre des blocs par rôle : le premier est l'action principale (ALUM-276). */
  private blocsDuRole(): Bloc[] {
    const moi = this.auth.utilisateur()?.id ?? '';
    const offresOuvertes: Bloc = {
      libelle: 'Offres ouvertes',
      lien: '/offres-emploi',
      vide: 'Aucune offre ouverte',
      source: () => this.offres.searchOffers(undefined, undefined, undefined, undefined, undefined, OfferStatus.Open, 0, 1)
        .pipe(map((r) => r.totalElements ?? 0)),
    };
    const mesCandidatures: Bloc = {
      libelle: 'Mes candidatures',
      lien: '/candidatures',
      vide: 'Aucune candidature envoyée',
      source: () => this.candidatures.listMyApplications(undefined, undefined, 0, 1).pipe(map((r) => r.totalElements ?? 0)),
    };
    switch (this.auth.role()) {
      case 'ETUDIANT':
        return [
          offresOuvertes,
          {
            libelle: 'Offres recommandées',
            lien: '/recommandations',
            vide: 'Complétez votre profil pour en recevoir',
            source: () => this.matchings.getMatchingOffersForStudent(moi).pipe(map((l) => l.length)),
          },
          mesCandidatures,
          {
            libelle: 'Propositions reçues',
            lien: '/candidatures',
            vide: 'Aucune proposition pour l’instant',
            source: () => this.accueilEtudiant.getMyStudentHomeSummary().pipe(map((r) => r.proposalsReceived)),
          },
        ];
      case 'ALUMNI':
        return [
          offresOuvertes,
          mesCandidatures,
          {
            libelle: 'Propositions envoyées',
            lien: '/propositions',
            vide: 'Proposez une offre depuis l’annuaire',
            source: () => this.propositions.listProposals(undefined, moi).pipe(map((l) => l.length)),
          },
          {
            libelle: 'Recommandations faites',
            lien: '/annuaire',
            vide: 'Recommandez un étudiant depuis l’annuaire',
            source: () => this.alumni.getMyAlumniHomeSummary().pipe(map((r) => r.recommendationsGiven)),
          },
        ];
      case 'ENTREPRISE': {
        // un seul appel pour les trois chiffres de l'entreprise
        const resume = this.accueilEntreprise.getMyCompanyHomeSummary().pipe(shareReplay(1));
        return [
          {
            libelle: 'Candidatures reçues',
            lien: '/offres-emploi/mes-offres',
            vide: 'Aucune candidature pour l’instant',
            source: () => resume.pipe(map((r) => r.applicationsByOffer.reduce((t, o) => t + o.applications, 0))),
          },
          {
            libelle: 'Mes offres actives',
            lien: '/offres-emploi/mes-offres',
            vide: 'Publiez votre première offre',
            source: () => resume.pipe(map((r) => r.activeOffers)),
          },
          {
            // les candidats suggérés se consultent offre par offre, depuis « Mes offres »
            libelle: 'Candidats suggérés',
            lien: '/offres-emploi/mes-offres',
            vide: '',
            source: () => of('Par offre'),
          },
          {
            libelle: 'Propositions envoyées',
            lien: '/propositions',
            vide: 'Proposez une offre depuis l’annuaire',
            source: () => resume.pipe(map((r) => r.proposalsSent)),
          },
        ];
      }
      case 'ADMINISTRATEUR':
        return [
          {
            libelle: 'Entreprises à valider',
            lien: '/administration/entreprises',
            vide: 'Aucune fiche en attente',
            source: () => this.entreprises.searchCompanies(undefined, false, 0, 1).pipe(map((r) => r.totalElements ?? 0)),
          },
          {
            libelle: 'Comptes',
            lien: '/administration/utilisateurs',
            vide: 'Aucun compte',
            source: () => this.comptes.listUsers(undefined, undefined, 0, 1).pipe(map((r) => r.totalElements ?? 0)),
          },
          {
            libelle: 'Taux d’insertion',
            lien: '/statistiques',
            vide: 'Pas encore de données',
            source: () => this.statistiques.getDashboardStats()
              .pipe(map((r) => (r.insertionRate == null ? 0 : `${Math.round(r.insertionRate)} %`))),
          },
        ];
      default:
        return [];
    }
  }
}
