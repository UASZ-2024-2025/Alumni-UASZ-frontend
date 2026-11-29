import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, Observable } from 'rxjs';
import { AnalyticsReportsService } from '../../../api/generes/analyses-correspondances/api/analyticsReports.service';
import { DashboardService } from '../../../api/generes/analyses-correspondances/api/dashboard.service';
import { DashboardStats } from '../../../api/generes/analyses-correspondances/model/dashboardStats';
import { InsertionReportResponse } from '../../../api/generes/analyses-correspondances/model/insertionReportResponse';
import { SkillsGapResponse } from '../../../api/generes/analyses-correspondances/model/skillsGapResponse';
import { UsersService } from '../../../api/generes/utilisateurs/api/users.service';
import { RoleName } from '../../../api/generes/utilisateurs/model/roleName';
import { User } from '../../../api/generes/utilisateurs/model/user';
import { UserStatus } from '../../../api/generes/utilisateurs/model/userStatus';
import { GraphiqueBarres, LigneGraphique } from '../../../commun/components/graphique-barres/graphique-barres';
import { ColonneGraphique, GraphiqueColonnes } from '../../../commun/components/graphique-colonnes/graphique-colonnes';
import { libelleRole, libelleStatut } from '../../../commun/utilitaires/libelles';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';

/** État de chargement d'un bloc ; chaque bloc est indépendant des autres. */
interface Etat<T> {
  statut: 'chargement' | 'ok' | 'erreur';
  donnees?: T;
  message?: string;
}
const enChargement = <T>(): Etat<T> => ({ statut: 'chargement' });

/** Nombre de comptes lus pour les inscriptions mensuelles et la table des dernières inscriptions. */
const TAILLE_ECHANTILLON = 100; // maximum accepté par l'API (size <= 100)
const MOIS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const JOUR_MS = 86_400_000;

/** Teinte (fond, encre, couleur pleine) par rôle, reprise dans les KPI, l'anneau et la table. */
const TEINTES: Record<string, { fond: string; encre: string; plein: string }> = {
  ALUMNI: { fond: '#e3ece9', encre: '#12443a', plein: '#12443a' },
  ETUDIANT: { fond: '#e5f4ef', encre: '#1e8f74', plein: '#20a284' },
  ENTREPRISE: { fond: '#eef6e1', encre: '#4f7a1a', plein: '#8dc63f' },
  ENSEIGNANT: { fond: '#eef1ef', encre: '#4c5c55', plein: '#c7d3cc' },
  ADMINISTRATEUR: { fond: '#e8eeeb', encre: '#3d5c50', plein: '#5b7f6f' },
};
const COULEURS_STATUT: Record<string, string> = { ACTIF: '#20a284', EN_ATTENTE: '#e0b23a', INACTIF: '#b8c4be', SUSPENDU: '#d0574a' };

/** Rôles suivis dans les KPI et le graphique d'inscriptions (les autres restent dans l'anneau). */
const ROLES_SUIVIS: RoleName[] = ['ALUMNI', 'ETUDIANT', 'ENTREPRISE'];

/** Tracés SVG (viewBox 16x16, trait) des icônes de la page. */
export const ICONES = {
  comptes: 'M6 7a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM1.5 14c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5M11 2.2a2.5 2.5 0 010 4.6M12.5 9.8c1.3.6 2 2.2 2 4.2',
  ALUMNI: 'M8 2l6.5 3L8 8 1.5 5zM4 6.6V10c0 1.2 1.8 2.5 4 2.5s4-1.3 4-2.5V6.6M14.5 5v4',
  ETUDIANT: 'M3 2h9a1 1 0 011 1v11H4a1 1 0 01-1-1zM6 6h4M6 9h4M3 12h10',
  ENTREPRISE: 'M3 14V3h7v11M10 7h3v7M5.5 5.5h2M5.5 8h2M5.5 10.5h2M2 14h12',
  valider: 'M8 14.5a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM5 8.2l2 2 4-4.2',
  ajouter: 'M6 7a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM1.5 14c0-2.5 2-4.5 4.5-4.5 1 0 1.9.3 2.6.8M12.5 9v5M10 11.5h5',
  promotions: 'M2 5h12v9H2zM6 5V3h4v2M2 9h12',
  rapport: 'M2 14V8m4 6V3m4 11V6m4 8V9',
  competences: 'M8 2v4M8 10v4M2 8h4M10 8h4M8 6a2 2 0 100 4 2 2 0 000-4z',
  fleche: 'M6 3l5 5-5 5',
  recherche: 'M7 12A5 5 0 107 2a5 5 0 000 10zM14 14l-3.5-3.5',
} as const;

/** Onglet « Tableau de bord » de l'administration (maquette « Admin Dashboard v2 »). */
@Component({
  selector: 'app-admin-tableau-de-bord',
  imports: [DatePipe, NgTemplateOutlet, FormsModule, RouterLink, GraphiqueBarres, GraphiqueColonnes],
  templateUrl: './tableau-de-bord.html',
  styleUrl: './tableau-de-bord.scss',
})
export class TableauDeBord implements OnInit {
  private readonly dashboard = inject(DashboardService);
  private readonly rapports = inject(AnalyticsReportsService);
  private readonly utilisateurs = inject(UsersService);
  private readonly auth = inject(AuthentificationService);

  protected readonly icones = ICONES;
  protected readonly aujourdhui = new Date();
  /** Ex. « jeudi 26 novembre 2026 » (Intl : la locale fr d'Angular n'est pas enregistrée). */
  protected readonly dateDuJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(this.aujourdhui);
  protected readonly prenom = computed(() => this.auth.utilisateur()?.firstName ?? 'Admin');

  protected readonly stats = signal<Etat<DashboardStats>>(enChargement());
  protected readonly insertion = signal<Etat<InsertionReportResponse>>(enChargement());
  protected readonly competences = signal<Etat<SkillsGapResponse>>(enChargement());
  protected readonly parRole = signal<Etat<Record<string, number>>>(enChargement());
  protected readonly parStatut = signal<Etat<Record<string, number>>>(enChargement());
  protected readonly comptes = signal<Etat<{ liste: User[]; total: number }>>(enChargement());

  protected readonly specialites = signal<string[]>([]);
  protected readonly annee = signal('');
  protected readonly specialite = signal('');

  // --- Comptes -------------------------------------------------------------------------------

  protected readonly totalComptes = computed(() => somme(this.parRole().donnees));
  protected readonly actifs = computed(() => this.parStatut().donnees?.['ACTIF'] ?? 0);
  protected readonly enAttente = computed(() => this.parStatut().donnees?.['EN_ATTENTE'] ?? 0);

  /** Comptes lus, du plus récent au plus ancien. */
  private readonly recents = computed(() =>
    [...(this.comptes().donnees?.liste ?? [])].sort((a, b) => horodatage(b.createdAt) - horodatage(a.createdAt)),
  );
  /** Vrai quand l'échantillon ne couvre pas tous les comptes : les inscriptions sont alors partielles. */
  protected readonly echantillonPartiel = computed(() => {
    const c = this.comptes().donnees;
    return !!c && c.total > c.liste.length;
  });

  protected readonly kpis = computed(() => {
    const total = this.totalComptes();
    const roles = this.parRole().donnees ?? {};
    const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
    const recents30 = (role?: string) =>
      this.recents().filter((u) => (!role || u.role === role) && Date.now() - horodatage(u.createdAt) <= 30 * JOUR_MS).length;
    const barres = (role: string | undefined, plein: string) =>
      this.serieMensuelle(role, 7).map((v, i, t) => ({ hauteur: hauteurEtincelle(v, t), couleur: i === t.length - 1 ? plein : '#dfe7e2' }));
    return [
      {
        libelle: 'Comptes total', valeur: total, detail: `${pct(this.actifs())} % actifs`, delta: recents30(),
        icone: ICONES.comptes, fond: '#e5f4ef', encre: '#1e8f74', barres: barres(undefined, '#20a284'),
      },
      ...ROLES_SUIVIS.map((r) => ({
        libelle: libelleRole(r) + (r === 'ALUMNI' ? '' : 's'), valeur: roles[r] ?? 0, detail: `${pct(roles[r] ?? 0)} % des comptes`,
        delta: recents30(r), icone: ICONES[r as keyof typeof ICONES], fond: TEINTES[r].fond, encre: TEINTES[r].encre,
        barres: barres(r, TEINTES[r].plein),
      })),
    ];
  });

  /** Inscriptions de l'année en cours, mois par mois jusqu'au mois courant, empilées par rôle. */
  protected readonly inscriptions = computed(() => {
    const annee = this.aujourdhui.getFullYear();
    const mois = Array.from({ length: this.aujourdhui.getMonth() + 1 }, (_, i) => ({
      libelle: MOIS[i], ALUMNI: 0, ETUDIANT: 0, ENTREPRISE: 0,
    }));
    for (const u of this.recents()) {
      const d = new Date(u.createdAt ?? '');
      if (d.getFullYear() !== annee || !ROLES_SUIVIS.includes(u.role as RoleName)) continue;
      mois[d.getMonth()][u.role as 'ALUMNI' | 'ETUDIANT' | 'ENTREPRISE']++;
    }
    const max = Math.max(1, ...mois.map((m) => m.ALUMNI + m.ETUDIANT + m.ENTREPRISE));
    const echelle = graduations(max);
    const haut = echelle[0];
    return {
      echelle,
      mois: mois.map((m) => ({
        libelle: m.libelle,
        total: m.ALUMNI + m.ETUDIANT + m.ENTREPRISE,
        segments: ROLES_SUIVIS.map((r) => ({ role: r, hauteur: (m[r as 'ALUMNI'] / haut) * 100, couleur: TEINTES[r].plein })).reverse(),
      })),
    };
  });
  protected readonly resumeInscriptions = computed(
    () => 'Inscriptions par mois : ' + this.inscriptions().mois.map((m) => `${m.libelle} ${m.total}`).join(', '),
  );
  protected readonly legendeInscriptions = ROLES_SUIVIS.map((r) => ({ libelle: libelleRole(r) + (r === 'ALUMNI' ? '' : 's'), couleur: TEINTES[r].plein }));

  protected readonly anneauRoles = computed(() => anneau(this.parRole().donnees, (r) => TEINTES[r]?.plein ?? '#c7d3cc', libelleRole));
  protected readonly repartitionStatuts = computed(() => {
    const donnees = this.parStatut().donnees ?? {};
    const total = somme(donnees);
    return Object.values(UserStatus).map((s) => ({
      libelle: libelleStatut(s),
      valeur: donnees[s] ?? 0,
      pourcentage: total ? Math.round(((donnees[s] ?? 0) / total) * 100) : 0,
      couleur: COULEURS_STATUT[s] ?? '#b8c4be',
    }));
  });

  protected readonly dernieresInscriptions = computed(() =>
    this.recents().slice(0, 5).map((u) => {
      const nom = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || (u.email ?? '?');
      const teinte = TEINTES[u.role ?? ''] ?? TEINTES['ENSEIGNANT'];
      return {
        id: u.id ?? u.email, nom, email: u.email ?? '', role: libelleRole(u.role), statut: libelleStatut(u.status),
        couleurStatut: COULEURS_STATUT[u.status ?? ''] ?? '#b8c4be', creeLe: u.createdAt,
        initiales: nom.split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase(),
        fond: teinte.fond, encre: teinte.encre,
      };
    }),
  );

  // --- Insertion -----------------------------------------------------------------------------

  protected readonly tauxInsertion = computed(() => {
    const t = this.stats().donnees?.insertionRate;
    return t === undefined || t === null ? undefined : Math.round(Math.min(100, Math.max(0, t)) * 10) / 10;
  });
  /** Demi-jauge : conic-gradient sur 180° (de -90° à +90°). */
  protected readonly jauge = computed(() => {
    const t = this.tauxInsertion() ?? 0;
    const fin = t / 2;
    return `conic-gradient(from -90deg, #20a284 0 ${fin}%, #e3e9e5 ${fin}% 50%, transparent 50% 100%)`;
  });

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

  protected readonly lignesInsertion = computed<LigneGraphique[]>(() =>
    (this.insertion().donnees?.reportData ?? []).map((r) => ({
      libelle: `${r.graduationYear ?? '?'} · ${r.specialty ?? '?'}`,
      valeur: r.insertionRate ?? 0,
      detail: `${r.employedCount ?? 0}/${r.totalGraduates ?? 0} insérés`,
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

  ngOnInit(): void {
    this.chargerStats();
    this.chargerRepartitions();
    this.chargerComptes();
    this.chargerInsertion();
    this.chargerCompetences();
  }

  /** Une requête par valeur (page de taille 1) : seul `totalElements` nous intéresse. */
  protected chargerRepartitions(): void {
    this.compter(this.parRole, Object.values(RoleName), (r) => this.utilisateurs.listUsers(r as RoleName, undefined, 0, 1));
    this.compter(this.parStatut, Object.values(UserStatus), (s) => this.utilisateurs.listUsers(undefined, s as UserStatus, 0, 1));
  }

  protected chargerComptes(): void {
    this.comptes.set(enChargement());
    this.utilisateurs.listUsers(undefined, undefined, 0, TAILLE_ECHANTILLON).subscribe({
      next: (r) => {
        const liste = r.content ?? [];
        this.comptes.set({ statut: 'ok', donnees: { liste, total: r.totalElements ?? liste.length } });
      },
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
    this.chargerInsertion(this.annee(), this.specialite());
  }

  protected chargerInsertion(annee?: string, specialite?: string): void {
    const filtre = !!annee || !!specialite;
    this.insertion.set(enChargement());
    this.rapports.getInsertionReport(annee ? Number(annee) : undefined, specialite || undefined).subscribe({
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

  /** Inscriptions des `n` derniers mois (le dernier élément est le mois courant). */
  private serieMensuelle(role: string | undefined, n: number): number[] {
    const serie = new Array<number>(n).fill(0);
    const ref = this.aujourdhui.getFullYear() * 12 + this.aujourdhui.getMonth();
    for (const u of this.recents()) {
      if (role && u.role !== role) continue;
      const d = new Date(u.createdAt ?? '');
      const ecart = ref - (d.getFullYear() * 12 + d.getMonth());
      if (ecart >= 0 && ecart < n) serie[n - 1 - ecart]++;
    }
    return serie;
  }
}

const somme = (d?: Record<string, number>): number => Object.values(d ?? {}).reduce((t, n) => t + n, 0);
const horodatage = (iso?: string): number => {
  const t = Date.parse(iso ?? '');
  return Number.isNaN(t) ? 0 : t;
};
/** Hauteur d'une barre d'étincelle (4 à 36 px), proportionnelle au maximum de la série. */
const hauteurEtincelle = (v: number, serie: number[]): number => {
  const max = Math.max(...serie);
  return max ? 4 + Math.round((v / max) * 32) : 4;
};
/** Cinq graduations entières, de la plus haute à 0. */
const graduations = (max: number): number[] => {
  const pas = Math.max(1, Math.ceil(max / 4));
  return [4, 3, 2, 1, 0].map((i) => i * pas);
};
/** Anneau en conic-gradient et sa légende, à partir d'un décompte par clé. */
const anneau = (d: Record<string, number> | undefined, couleur: (cle: string) => string, libelle: (cle: string) => string) => {
  const entrees = Object.entries(d ?? {});
  const total = entrees.reduce((t, [, n]) => t + n, 0);
  let debut = 0;
  const arcs: string[] = [];
  const legende = entrees.map(([cle, n]) => {
    const fin = total ? debut + (n / total) * 100 : debut;
    arcs.push(`${couleur(cle)} ${debut}% ${fin}%`);
    debut = fin;
    return { libelle: libelle(cle), valeur: n, couleur: couleur(cle) };
  });
  return { total, legende, fond: total ? `conic-gradient(${arcs.join(', ')})` : '#e3e9e5' };
};
