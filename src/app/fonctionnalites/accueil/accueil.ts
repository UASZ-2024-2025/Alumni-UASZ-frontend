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
import { AuthentificationService } from '../../socle/authentification/services/authentification.service';
import { AccueilEnseignant } from './accueil-enseignant';
import { iconeMenu } from '../../commun/components/barre-laterale/barre-laterale';
import { SceneCampus } from '../../commun/components/scene-campus/scene-campus';

/** Phrase d'accueil propre à chaque rôle (ALUM-231 étudiant, ALUM-234 Alumni, ALUM-237 entreprise). */
const INTRO: Record<string, string> = {
  ETUDIANT: 'Repérez les offres faites pour vous et suivez vos candidatures.',
  ALUMNI: 'Suivez vos propositions et vos candidatures, et restez en lien avec la communauté.',
  ENTREPRISE: 'Traitez les candidatures reçues et gérez vos offres.',
  ADMINISTRATEUR: 'Pilotez la plateforme : entreprises, comptes et statistiques.',
};

/** Bouton du bandeau d'accueil, selon la page de l'action principale. */
const APPELS: Record<string, string> = {
  '/offres-emploi': 'Parcourir les offres',
  '/offres-emploi/mes-offres': 'Traiter les candidatures',
  '/administration/entreprises': 'Valider les entreprises',
  '/candidatures': 'Suivre mes candidatures',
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
  imports: [AccueilEnseignant, Bouton, RouterLink, SceneCampus],
  template: `
    @if (auth.role() === 'ENSEIGNANT') {
      <app-accueil-enseignant />
    } @else {
      <section class="bandeau">
        <div class="bandeau-texte">
          <p class="date">{{ aujourdhui }}</p>
          <h1>{{ salutation() }}</h1>
          <p class="intro">{{ intro() }}</p>
          @if (blocs()[0]; as premier) {
            <a class="btn btn--accent btn--auto" [routerLink]="premier.lien">{{ appel(premier.lien) }}</a>
          }
        </div>
        <app-scene-campus class="campus" />
      </section>

      @if (enErreur()) {
        <div class="alerte" role="alert">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 5v3.5M8 11h.01M2 13.5L8 2.5l6 11z" /></svg>
          <span class="alerte-texte">Certains chiffres n'ont pas pu être chargés.</span>
          <app-bouton variante="secondaire" [petit]="true" (clic)="charger()">Réessayer</app-bouton>
        </div>
      }
      <div class="blocs">
        @for (b of blocs(); track b.libelle; let premier = $first; let i = $index) {
          <a class="bloc" [class.principal]="premier" [routerLink]="b.lien" [attr.aria-busy]="b.etat === 'chargement'" [style.animation-delay.ms]="80 + i * 60">
            <svg class="pictogramme" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="icone(b.lien)" /></svg>
            <span class="libelle">{{ b.libelle }}</span>
            @switch (b.etat) {
              @case ('chargement') { <span class="valeur attente" aria-label="Chargement"></span> }
              @case ('erreur') { <span class="valeur">—</span><span class="detail">Indisponible</span> }
              @default {
                <span class="valeur">{{ b.valeur }}</span>
                @if (b.valeur === 0) { <span class="detail">{{ b.vide }}</span> }
              }
            }
            <svg class="aller" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
          </a>
        }
      </div>
    }
  `,
  styles: `
    /* Bandeau d'accueil : la salutation devant le campus. */
    .bandeau {
      position: relative; isolation: isolate; overflow: hidden; display: flex; align-items: center;
      min-height: 210px; margin-bottom: 20px; padding: 30px 32px; border-radius: var(--rayon-xl); color: #fff;
      background:
        radial-gradient(60% 90% at 100% 100%, color-mix(in srgb, var(--or) 16%, transparent), transparent 60%),
        linear-gradient(120deg, var(--g9), var(--g8) 60%, color-mix(in srgb, var(--g8) 80%, var(--g7)));
      box-shadow: var(--ombre-flottante);
      animation: apparition 0.6s var(--courbe) both;
    }
    .bandeau-texte { position: relative; z-index: 1; max-width: 34rem; }
    .date { margin: 0 0 6px; color: var(--lat-texte); font-size: var(--t-s); font-weight: 600; }
    .date::first-letter { text-transform: uppercase; }
    h1 { margin: 0; color: #fff; font: 400 clamp(2rem, 3.4vw, 2.75rem) / 1.08 var(--police-titre); letter-spacing: -0.015em; }
    .intro { margin: 10px 0 20px; color: color-mix(in srgb, #fff 82%, var(--g7)); font-size: var(--t-base); line-height: 1.55; }
    .campus { position: absolute; inset: 0 0 0 38%; z-index: 0; mask-image: linear-gradient(90deg, transparent, #000 35%); }

    .alerte { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 14px; padding: 10px 14px;
      border: 1px solid color-mix(in srgb, var(--or) 45%, var(--bd)); border-radius: var(--rayon-m); background: var(--or-pale); color: var(--wa); font-weight: 600; }
    .alerte svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    .alerte-texte { flex: 1; min-width: 12rem; }

    /* Les quatre blocs tiennent sur une ligne dès que la place le permet, sinon 2 × 2, puis 1 sur téléphone. */
    :host { display: block; container-type: inline-size; }
    .blocs { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
    @container (min-width: 520px) { .blocs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @container (min-width: 860px) { .blocs { grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr)); } }
    .bloc {
      position: relative; display: flex; flex-direction: column; gap: 2px; min-height: 132px; padding: 18px 20px;
      border: 1px solid var(--bd); border-radius: var(--rayon-l); background: var(--sf); color: inherit; text-decoration: none;
      box-shadow: var(--ombre-carte);
      transition: transform var(--duree) var(--courbe), box-shadow var(--duree), border-color var(--duree);
      animation: apparition 0.5s var(--courbe) both;
    }
    .bloc:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--g7) 40%, var(--bd)); box-shadow: var(--ombre-survol); }
    .bloc:focus-visible { outline: 2px solid var(--g8); outline-offset: 3px; }
    .pictogramme {
      width: 38px; height: 38px; margin-bottom: 12px; padding: 9px; box-sizing: border-box; border-radius: 12px;
      background: var(--g1); fill: none; stroke: var(--g6); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round;
    }
    .libelle { color: var(--discret); font-size: var(--t-s); font-weight: 700; }
    .valeur { color: var(--g9); font-size: 2.1rem; font-weight: 800; line-height: 1.1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
    .attente { width: 3.5rem; height: 2.1rem; margin-top: 2px; border-radius: 8px;
      background: linear-gradient(90deg, var(--gris-pale), var(--g1), var(--gris-pale)) 0 0 / 200% 100%; animation: reflet 1.2s linear infinite; }
    .detail { color: var(--discret); font-size: var(--t-xs); }
    .aller { position: absolute; top: 20px; right: 18px; width: 18px; height: 18px; fill: none; stroke: var(--g7); stroke-width: 1.6;
      stroke-linecap: round; stroke-linejoin: round; opacity: 0.5; transition: transform var(--duree) var(--courbe), opacity var(--duree); }
    .bloc:hover .aller { transform: translateX(3px); opacity: 1; }

    /* Action principale du rôle : la colonne la plus large, aux couleurs de l'université. */
    .principal { border-color: transparent; color: #fff;
      background:
        url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 80' fill='none' stroke='%238dc63f' stroke-width='1.4'%3E%3Cpath opacity='.35' d='M0 40c25-8 45-8 70 0s45 8 70 0 45-8 70 0 45 8 70 0 45-8 70 0 45 8 50 0'/%3E%3Cpath opacity='.18' d='M0 60c25-8 45-8 70 0s45 8 70 0 45-8 70 0 45 8 70 0 45-8 70 0 45 8 50 0'/%3E%3C/svg%3E") right bottom / 70% auto no-repeat,
        linear-gradient(135deg, var(--g8), var(--g9)); }
    .principal .libelle, .principal .detail { color: var(--lat-texte); }
    .principal .valeur { color: #fff; font-size: 2.8rem; }
    .principal .pictogramme { background: rgb(255 255 255 / 10%); stroke: var(--ac); }
    .principal .aller { stroke: var(--ac); opacity: 0.9; }
    .principal .attente { background: linear-gradient(90deg, rgb(255 255 255 / 8%), rgb(255 255 255 / 18%), rgb(255 255 255 / 8%)) 0 0 / 200% 100%; }
    @keyframes reflet { to { background-position: -200% 0; } }

    @media (max-width: 720px) {
      .bandeau { min-height: 0; padding: 24px 20px 120px; border-radius: var(--rayon-l); }
      .campus { inset: auto 0 0 0; height: 130px; mask-image: none; }
    }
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
  /** Date du jour en toutes lettres, par exemple « samedi 12 décembre ». */
  protected readonly aujourdhui = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  /** Libellé du bouton du bandeau : l'action principale du rôle. */
  protected appel(lien: string): string {
    return APPELS[lien] ?? 'Commencer';
  }
  protected icone(lien: string): string {
    return iconeMenu(lien);
  }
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
