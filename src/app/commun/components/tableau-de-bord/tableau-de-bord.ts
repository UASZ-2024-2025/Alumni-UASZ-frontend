import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { CompaniesService } from '../../../api/generes/alumni/api/companies.service';
import { AnalyticsReportsService } from '../../../api/generes/analyses-correspondances/api/analyticsReports.service';
import { DashboardService } from '../../../api/generes/analyses-correspondances/api/dashboard.service';
import { DashboardStats } from '../../../api/generes/analyses-correspondances/model/dashboardStats';
import { InsertionReportItem } from '../../../api/generes/analyses-correspondances/model/insertionReportItem';
import { InsertionReportResponse } from '../../../api/generes/analyses-correspondances/model/insertionReportResponse';
import { SkillsGapResponse } from '../../../api/generes/analyses-correspondances/model/skillsGapResponse';
import { UsersService } from '../../../api/generes/utilisateurs/api/users.service';
import { RoleName } from '../../../api/generes/utilisateurs/model/roleName';
import { User } from '../../../api/generes/utilisateurs/model/user';
import { UserStatus } from '../../../api/generes/utilisateurs/model/userStatus';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { libelleRole, libelleStatut, tonStatut } from '../../utilitaires/libelles';
import { messageErreur } from '../../utilitaires/messages-erreur';
import { Alerte } from '../alerte/alerte';
import { Badge } from '../badge/badge';
import { Bouton } from '../bouton/bouton';
import { Carte } from '../carte/carte';
import { Champ, OptionChamp } from '../champ/champ';
import { EntetePage } from '../entete-page/entete-page';
import { EtatVide } from '../etat-vide/etat-vide';
import { GraphiqueAnneau, SegmentAnneau } from '../graphique-anneau/graphique-anneau';
import { GraphiqueBarres, LigneGraphique } from '../graphique-barres/graphique-barres';
import { ColonneGraphique, GraphiqueColonnes } from '../graphique-colonnes/graphique-colonnes';
import { Icone } from '../icone/icone';
import { ColonneTableau, Tableau } from '../tableau/tableau';
import { BandeauAccueil, ChiffreBandeau } from './bandeau-accueil';
import {
  couleurStatut, inscriptionsParMois, LIBELLES_PLURIEL, nouveauxComptes, parDateDecroissante, ROLES_SUIVIS, serieMensuelle, tauxBorne, teinteRole,
} from './calculs';
import { CarteKpi, CarteKpiDonnees } from './carte-kpi';
import { GraphiqueInscriptions } from './graphique-inscriptions';
import { ICONES } from './icones';
import { JaugeInsertion } from './jauge-insertion';
import { Raccourci, Raccourcis } from './raccourcis';
import { RepartitionStatuts, SegmentStatut } from './repartition-statuts';

/** État de chargement d'un bloc ; chaque bloc est indépendant des autres. */
interface Etat<T> {
  statut: 'chargement' | 'ok' | 'erreur';
  donnees?: T;
  message?: string;
}
const enChargement = <T>(): Etat<T> => ({ statut: 'chargement' });

/** Bornes de l'année de promotion acceptées par le back (contrat 1.26.0 : sinon 400 INVALID_GRADUATION_YEAR). */
export const ANNEE_PROMOTION_MIN = 1990;
export const ANNEE_PROMOTION_MAX = 2100;

/**
 * Détail d'une ligne du rapport d'insertion : « 36/45 insérés · délai moyen 3 mois ».
 * Le délai est `null` (ou absent) quand aucun diplômé de la ligne n'a de délai connu (contrat 1.26.0).
 */
export function detailInsertion(r: InsertionReportItem): string {
  const base = `${r.employedCount ?? 0}/${r.totalGraduates ?? 0} insérés`;
  return r.averageMonthsToFirstJob == null ? `${base} · délai moyen inconnu` : `${base} · délai moyen ${r.averageMonthsToFirstJob} mois`;
}

function anneeValide(valeur: string): boolean {
  const n = Number(valeur);
  return Number.isInteger(n) && n >= ANNEE_PROMOTION_MIN && n <= ANNEE_PROMOTION_MAX;
}

/** Comptes lus pour les inscriptions : toutes les pages de l'API (100 par page, son maximum), dans la limite de 20 pages. */
export const TAILLE_PAGE_COMPTES = 100;
export const PAGES_COMPTES_MAX = 20;

interface Comptes {
  liste: User[];
  total: number;
  /** vrai quand tous les comptes ont été lus : seules alors les inscriptions par date sont justes */
  complet: boolean;
}

/**
 * Tableau de bord (maquette « Admin Dashboard v2 ») : vue complète pour l'administrateur, écart de compétences seul pour l'enseignant.
 * Les blocs se chargent et échouent indépendamment ; chacun propose « Réessayer ».
 */
@Component({
  selector: 'app-tableau-de-bord',
  imports: [
    NgTemplateOutlet,
    DatePipe, FormsModule, RouterLink, Alerte, Badge, Bouton, Carte, Champ, EntetePage, EtatVide, GraphiqueAnneau, GraphiqueBarres,
    GraphiqueColonnes, Icone, Tableau, BandeauAccueil, CarteKpi, GraphiqueInscriptions, JaugeInsertion, Raccourcis, RepartitionStatuts,
  ],
  templateUrl: './tableau-de-bord.html',
  styleUrl: './tableau-de-bord.scss',
})
export class TableauDeBord implements OnInit {
  private readonly dashboard = inject(DashboardService);
  private readonly rapports = inject(AnalyticsReportsService);
  private readonly utilisateurs = inject(UsersService);
  private readonly entreprises = inject(CompaniesService);
  private readonly auth = inject(AuthentificationService);

  /**
   * Vue administrateur ou enseignant.
   * L'administrateur voit le tableau de bord complet.
   * L'enseignant voit uniquement l'écart de compétences (ALUM-268 ouvre getSkillsGapReport au rôle ENSEIGNANT).
   */
  readonly admin = input(false);
  /** Titre de page ; sans titre, l'administrateur voit le bandeau d'accueil. */
  readonly titre = input<string>();
  /** Date de référence des calculs (aujourd'hui) ; modifiable pour les tests. */
  readonly reference = input(new Date());

  protected readonly icones = ICONES;
  protected readonly stats = signal<Etat<DashboardStats>>(enChargement());
  protected readonly insertion = signal<Etat<InsertionReportResponse>>(enChargement());
  protected readonly competences = signal<Etat<SkillsGapResponse>>(enChargement());
  protected readonly parRole = signal<Etat<Record<string, number>>>(enChargement());
  protected readonly parStatut = signal<Etat<Record<string, number>>>(enChargement());
  protected readonly comptes = signal<Etat<Comptes>>(enChargement());
  /** Fiches entreprise pas encore validées (isPartner = false) : leur compte peut être déjà actif. */
  protected readonly entreprisesEnAttente = signal<Etat<number>>(enChargement());

  protected readonly specialites = signal<string[]>([]);
  protected readonly annee = signal('');
  protected readonly specialite = signal('');
  protected readonly optionsSpecialites = computed<OptionChamp[]>(() => [
    { valeur: '', libelle: 'Toutes les spécialités' },
    ...this.specialites().map((s) => ({ valeur: s, libelle: s })),
  ]);

  // --- Bandeau ---------------------------------------------------------------------------------

  protected readonly dateDuJour = computed(() =>
    new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(this.reference()),
  );
  protected readonly salutation = computed(() => `Bonjour, ${this.auth.utilisateur()?.firstName ?? 'Admin'}.`);
  protected readonly tauxInsertion = computed(() => tauxBorne(this.stats().donnees?.insertionRate));
  protected readonly chiffresBandeau = computed<ChiffreBandeau[]>(() => {
    const s = this.stats().donnees;
    const taux = this.tauxInsertion();
    return [
      { libelle: "Offres d'emploi", valeur: String(s?.jobOfferCount ?? '—') },
      { libelle: 'Stages', valeur: String(s?.internshipCount ?? '—') },
      { libelle: 'Insertion', valeur: taux === undefined ? '—' : `${taux} %` },
    ];
  });

  // --- Comptes ---------------------------------------------------------------------------------

  protected readonly totalComptes = computed(() => somme(this.parRole().donnees));
  protected readonly actifs = computed(() => this.parStatut().donnees?.['ACTIF'] ?? 0);
  protected readonly enAttente = computed(() => this.parStatut().donnees?.['EN_ATTENTE'] ?? 0);
  protected readonly nbEntreprisesEnAttente = computed(() => this.entreprisesEnAttente().donnees ?? 0);
  private readonly recents = computed(() => parDateDecroissante(this.comptes().donnees?.liste ?? []));
  /** Comptes lus mais pas tous : les chiffres par date (nouveaux comptes, séries) ne sont pas affichés. */
  protected readonly partiel = computed(() => this.comptes().statut === 'ok' && !this.comptes().donnees?.complet);
  private readonly datesFiables = computed(() => this.comptes().statut === 'ok' && !!this.comptes().donnees?.complet);

  protected readonly kpis = computed<CarteKpiDonnees[]>(() => {
    const total = this.totalComptes();
    const roles = this.parRole().donnees;
    const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
    const fiable = this.datesFiables();
    const parDate = (role?: string) =>
      fiable
        ? { delta: nouveauxComptes(this.recents(), this.reference(), 30, role), serie: serieMensuelle(this.recents(), this.reference(), 7, role) }
        : {};
    return [
      {
        libelle: 'Comptes total', valeur: roles && total, detail: `${pct(this.actifs())} % actifs`, icone: ICONES.comptes,
        fond: 'var(--g1)', encre: 'var(--g6)', couleurSerie: 'var(--g7)', ...parDate(),
      },
      ...ROLES_SUIVIS.map((r) => {
        const t = teinteRole(r);
        const n = roles?.[r] ?? 0;
        return {
          libelle: LIBELLES_PLURIEL[r], valeur: roles && n, detail: `${pct(n)} % des comptes`, icone: ICONES[r],
          fond: t.fond, encre: t.encre, couleurSerie: t.plein, ...parDate(r),
        };
      }),
    ];
  });

  protected readonly inscriptions = computed(() => inscriptionsParMois(this.recents(), this.reference()));
  protected readonly sousTitreInscriptions = computed(() => {
    const c = this.comptes().donnees;
    const base = `Nouveaux comptes par mois, ${this.reference().getFullYear()}`;
    return this.partiel() && c ? `${base} · sur ${c.liste.length} des ${c.total} comptes` : base;
  });

  protected readonly segmentsRoles = computed<SegmentAnneau[]>(() =>
    Object.entries(this.parRole().donnees ?? {}).map(([r, n]) => ({ libelle: libelleRole(r), valeur: n, couleur: teinteRole(r).plein })),
  );
  protected readonly segmentsStatuts = computed<SegmentStatut[]>(() =>
    Object.values(UserStatus).map((s) => ({ libelle: libelleStatut(s), valeur: this.parStatut().donnees?.[s] ?? 0, couleur: couleurStatut(s) })),
  );

  protected readonly colonnesDerniers: ColonneTableau[] = [
    { cle: 'membre', libelle: 'Membre' },
    { cle: 'role', libelle: 'Rôle' },
    { cle: 'creation', libelle: 'Inscrit le' },
    { cle: 'statut', libelle: 'Statut' },
  ];
  protected readonly derniers = computed(() => (this.datesFiables() ? this.recents().slice(0, 5) : []));
  protected readonly libelleRole = libelleRole;
  protected readonly libelleStatut = libelleStatut;
  protected readonly tonStatut = tonStatut;
  protected readonly teinteRole = teinteRole;
  protected nomComplet(u: User): string {
    return `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || (u.email ?? '?');
  }

  protected readonly raccourcis = computed<Raccourci[]>(() => [
    { chemin: '/administration/utilisateurs', parametres: A_VALIDER, titre: 'Valider les comptes', detail: `${this.siCharge(this.parStatut(), this.enAttente())} en attente`, icone: ICONES.valider, fond: 'var(--attention-fond)', encre: 'var(--wa)' },
    { chemin: '/administration/utilisateurs', titre: 'Gérer les utilisateurs', detail: `${this.siCharge(this.parRole(), this.totalComptes())} comptes`, icone: ICONES.ajouter, fond: 'var(--g1)', encre: 'var(--g6)' },
    { chemin: '/administration/promotions', titre: 'Promotions', detail: 'Créer et organiser les promotions', icone: ICONES.promotions, fond: 'var(--g8-pale)', encre: 'var(--g8)' },
    { chemin: '/administration/entreprises', titre: 'Entreprises partenaires', detail: this.nbEntreprisesEnAttente() > 0 ? `${this.nbEntreprisesEnAttente()} fiche${this.nbEntreprisesEnAttente() > 1 ? 's' : ''} à valider` : `${this.stats().donnees?.companyCount ?? '—'} entreprises`, icone: ICONES.ENTREPRISE, fond: 'var(--ac-pale)', encre: 'var(--ac-encre)' },
  ]);

  // --- Rapports --------------------------------------------------------------------------------

  /** Taux d'insertion par promotion (insérés / diplômés, toutes spécialités confondues). */
  protected readonly colonnesInsertion = computed<ColonneGraphique[]>(() => {
    const parAnnee = new Map<number, { inseres: number; diplomes: number }>();
    for (const r of this.insertion().donnees?.reportData ?? []) {
      if (r.graduationYear === undefined) continue;
      const cumul = parAnnee.get(r.graduationYear) ?? { inseres: 0, diplomes: 0 };
      cumul.inseres += r.employedCount ?? 0;
      cumul.diplomes += r.totalGraduates ?? 0;
      parAnnee.set(r.graduationYear, cumul);
    }
    return [...parAnnee.entries()]
      .sort(([a], [b]) => a - b)
      .map(([annee, c]) => ({ libelle: String(annee), valeur: c.diplomes ? Math.round((c.inseres / c.diplomes) * 100) : 0 }));
  });

  /** Effectifs du rapport affiché (le taux global du back est calculé sur ces mêmes totaux). */
  protected readonly totauxInsertion = computed(() => {
    const lignes = this.insertion().donnees?.reportData ?? [];
    return {
      diplomes: lignes.reduce((somme, r) => somme + (r.totalGraduates ?? 0), 0),
      emplois: lignes.reduce((somme, r) => somme + (r.employedCount ?? 0), 0),
    };
  });

  protected readonly lignesInsertion = computed<LigneGraphique[]>(() =>
    (this.insertion().donnees?.reportData ?? []).map((r) => ({
      libelle: `${r.graduationYear ?? '?'} · ${r.specialty ?? '?'}`,
      valeur: r.insertionRate ?? 0,
      detail: detailInsertion(r),
    })),
  );

  protected readonly lignesCompetences = computed<LigneGraphique[]>(() =>
    (this.competences().donnees?.skillsGapAnalysis ?? []).map((c) => ({
      libelle: c.skillName ?? '?',
      valeur: c.demandPercentage ?? 0,
      secondaire: c.supplyPercentage ?? 0,
      detail: `écart ${c.gap ?? 0}`,
    })),
  );

  /** Lien vers la liste des comptes déjà filtrée sur « En attente ». */
  protected readonly aValider = A_VALIDER;

  /** Le nombre si le bloc est chargé, sinon un tiret (chargement ou erreur). */
  private siCharge(etat: Etat<unknown>, n: number): string {
    return etat.statut === 'ok' ? String(n) : '—';
  }

  ngOnInit(): void {
    if (!this.admin()) {
      // Enseignant : rapport d'insertion (ALUM-271) et écart de compétences (ALUM-268)
      this.chargerInsertion();
      this.chargerCompetences();
      return;
    }
    this.chargerStats();
    this.chargerRepartitions();
    this.chargerEntreprisesEnAttente();
    this.chargerComptes();
    this.chargerInsertion();
    this.chargerCompetences();
  }

  /** Une requête par valeur (page de taille 1) : seul `totalElements` nous intéresse. */
  protected chargerRepartitions(): void {
    this.compter(this.parRole, Object.values(RoleName), (r) => this.utilisateurs.listUsers(r as RoleName, undefined, 0, 1));
    this.compter(this.parStatut, Object.values(UserStatus), (s) => this.utilisateurs.listUsers(undefined, s as UserStatus, 0, 1));
  }

  protected chargerEntreprisesEnAttente(): void {
    this.entreprisesEnAttente.set(enChargement());
    this.entreprises.searchCompanies(undefined, false, 0, 1).subscribe({
      next: (r) => this.entreprisesEnAttente.set({ statut: 'ok', donnees: r.totalElements ?? r.content?.length ?? 0 }),
      error: (e) => this.entreprisesEnAttente.set({ statut: 'erreur', message: messageErreur(e) }),
    });
  }

  /** Lit toutes les pages de comptes (dans la limite de PAGES_COMPTES_MAX) pour dater les inscriptions. */
  protected chargerComptes(): void {
    this.comptes.set(enChargement());
    const page = (n: number) => this.utilisateurs.listUsers(undefined, undefined, n, TAILLE_PAGE_COMPTES);
    page(0)
      .pipe(
        switchMap((premiere) => {
          const total = premiere.totalElements ?? premiere.content?.length ?? 0;
          const pages = Math.min(Math.ceil(total / TAILLE_PAGE_COMPTES), PAGES_COMPTES_MAX);
          const suivantes = Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page(i + 1));
          return (suivantes.length ? forkJoin(suivantes) : of([])).pipe(
            map((reste) => {
              const liste = [premiere, ...reste].flatMap((r) => r.content ?? []);
              return { liste, total, complet: liste.length >= total };
            }),
          );
        }),
      )
      .subscribe({
        next: (donnees) => this.comptes.set({ statut: 'ok', donnees }),
        error: (e) => this.comptes.set({ statut: 'erreur', message: messageErreur(e) }),
      });
  }

  protected chargerStats(): void {
    this.stats.set(enChargement());
    this.dashboard.getDashboardStats().subscribe({
      next: (donnees) => this.stats.set({ statut: 'ok', donnees }),
      error: (e) => this.stats.set({ statut: 'erreur', message: messageErreur(e) }),
    });
  }

  protected filtrer(): void {
    const annee = this.annee();
    // même règle que le back (400 sinon) : on évite l'aller-retour et on explique tout de suite
    if (annee && !anneeValide(annee)) {
      this.insertion.set({
        statut: 'erreur',
        message: `L'année de promotion doit être comprise entre ${ANNEE_PROMOTION_MIN} et ${ANNEE_PROMOTION_MAX}.`,
      });
      return;
    }
    this.chargerInsertion(annee, this.specialite());
  }

  protected chargerInsertion(annee?: string, specialite?: string): void {
    const filtre = !!annee || !!specialite;
    this.insertion.set(enChargement());
    // 400 et 503 : le message du back est précis (année invalide, données des diplômés indisponibles)
    this.rapports.getInsertionReport(annee ? Number(annee) : undefined, specialite === '' ? undefined : specialite).subscribe({
      next: (donnees) => {
        this.insertion.set({ statut: 'ok', donnees });
        // la liste des spécialités vient de la première réponse non filtrée
        if (!filtre) {
          const noms = (donnees.reportData ?? []).map((r) => r.specialty ?? '');
          this.specialites.set([...new Set(noms.filter(Boolean))].sort((a, b) => a.localeCompare(b)));
        }
      },
      error: (e) => this.insertion.set({ statut: 'erreur', message: messageErreur(e) }),
    });
  }

  protected chargerCompetences(): void {
    this.competences.set(enChargement());
    this.rapports.getSkillsGapReport().subscribe({
      next: (donnees) => this.competences.set({ statut: 'ok', donnees }),
      error: (e) => this.competences.set({ statut: 'erreur', message: messageErreur(e) }),
    });
  }

  private compter(cible: WritableSignal<Etat<Record<string, number>>>, valeurs: string[], appel: (v: string) => Observable<{ totalElements?: number }>): void {
    cible.set(enChargement());
    forkJoin(valeurs.map(appel)).subscribe({
      next: (reponses) => cible.set({ statut: 'ok', donnees: Object.fromEntries(valeurs.map((v, i) => [v, reponses[i].totalElements ?? 0])) }),
      error: (e) => cible.set({ statut: 'erreur', message: messageErreur(e) }),
    });
  }
}

/** Paramètres d'URL de la liste des utilisateurs filtrée sur les comptes en attente. */
const A_VALIDER = { statut: 'EN_ATTENTE' };

const somme = (d?: Record<string, number>): number => Object.values(d ?? {}).reduce((t, n) => t + n, 0);
