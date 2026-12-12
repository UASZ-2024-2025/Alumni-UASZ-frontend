import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, Observable, of, startWith, Subject, switchMap, tap } from 'rxjs';
import { AlumniService } from '../../../api/generes/alumni/api/alumni.service';
import { StudentsService } from '../../../api/generes/alumni/api/students.service';
import { AlumniProfile } from '../../../api/generes/alumni/model/alumniProfile';
import { ProfileEntry } from '../../../api/generes/alumni/model/profileEntry';
import { ProfileFile } from '../../../api/generes/alumni/model/profileFile';
import { WorkExperience } from '../../../api/generes/alumni/model/workExperience';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Avatar } from '../../../commun/components/avatar/avatar';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { Icone } from '../../../commun/components/icone/icone';
import { ChampFichier } from '../../../commun/components/champ-fichier/champ-fichier';
import { Modale } from '../../../commun/components/modale/modale';
import { Spinner } from '../../../commun/components/spinner/spinner';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { PhotoProfil } from '../../../socle/mise-en-page/photo-profil';
import { nomComplet } from '../../annuaire/modeles/cartes';
import { GestionCv } from '../../profil-etudiant/composants/gestion-cv';
import { periode } from '../../profil-etudiant/modeles/cv.modele';
import { enregistrerFichier } from '../../profil-etudiant/services/cv-pdf.service';
import { FormulaireProfil, Valeurs } from '../composants/formulaire-profil';
import { VoirCv } from '../composants/voir-cv';
import {
  CHAMPS_APROPOS, CHAMPS_ENTETE, CHAMPS_EXPERIENCE, CHAMPS_VISIBILITE, ChampProfil, CONTRATS, SectionProfil, SECTIONS, TRACES_LIEN, domaine, libelleDepot, libelleLien, trierExperiences,
} from '../modeles/sections';

/** Formulaire ouvert dans la fenêtre modale. */
interface Saisie {
  titre: string;
  champs: ChampProfil[];
  valeurs: object;
  envoyer: (v: Valeurs) => Observable<unknown>;
}

type Image = 'photo' | 'banniere';

const IMAGES = {
  photo: { maxMo: 2, refus: 'Photo refusée : JPEG ou PNG, 2 Mo maximum.' },
  banniere: { maxMo: 4, refus: 'Image refusée : JPEG ou PNG, 4 Mo maximum.' },
};

/**
 * Profil professionnel d'un Alumni (ALUM-323). Sans identifiant dans l'adresse, c'est « Mon profil » : chaque
 * rubrique se modifie. Avec un identifiant (annuaire), c'est la vue visiteur : les rubriques vides disparaissent
 * et le serveur ne renvoie que ce que l'auteur laisse visible.
 */
@Component({
  selector: 'app-profil-alumni',
  imports: [NgTemplateOutlet, FormsModule, RouterLink, Alerte, Avatar, Bouton, Icone, ChampFichier, Modale, Spinner, GestionCv, FormulaireProfil, VoirCv],
  templateUrl: './profil-alumni.html',
  styleUrl: './profil-alumni.scss',
})
export class ProfilAlumni implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AlumniService);
  private readonly etudiants = inject(StudentsService);
  private readonly auth = inject(AuthentificationService);
  private readonly photoCompte = inject(PhotoProfil);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly id = signal('');
  protected readonly edition = signal(false);
  protected readonly profil = signal<AlumniProfile | null>(null);
  protected readonly experiences = signal<WorkExperience[]>([]);
  protected readonly images = signal<Partial<Record<Image, string>>>({});
  protected readonly cvMasque = signal(false);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);
  protected readonly saisie = signal<Saisie | null>(null);
  protected readonly envoi = signal(false);
  protected readonly erreurSaisie = signal<string | null>(null);
  protected readonly suppression = signal<{ nom: string; action: () => Observable<unknown> } | null>(null);
  private readonly rechargement = new Subject<void>();

  protected readonly contrats = CONTRATS;
  protected readonly traces = TRACES_LIEN;
  protected readonly domaine = domaine;
  protected readonly libelleLien = libelleLien;
  protected readonly libelleDepot = libelleDepot;
  protected readonly nom = computed(() => (this.profil() ? nomComplet(this.profil()!) : ''));
  protected readonly estProprietaire = computed(() => this.auth.utilisateur()?.id === this.profil()?.userId);
  /** Le propriétaire qui consulte sa fiche publique la voit comme les autres. */
  private readonly apercu = computed(() => !this.edition() && this.estProprietaire());
  protected readonly montrerPro = computed(() => !(this.apercu() && this.profil()?.professionalVisible === false));
  protected readonly montrerContact = computed(() => !(this.apercu() && this.profil()?.contactVisible === false));
  protected readonly emplois = computed(() => this.experiences().filter((e) => e.employmentType !== 'BENEVOLAT'));
  protected readonly benevolat = computed(() => this.experiences().filter((e) => e.employmentType === 'BENEVOLAT'));
  protected readonly posteActuel = computed(() => this.emplois().find((e) => e.isCurrent) ?? null);
  protected readonly rubriques = computed(() =>
    SECTIONS.map((section) => ({
      ...section,
      elements: (this.montrerPro() ? (this.profil()?.entries ?? []) : [])
        .filter((e) => e.section === section.cle)
        // compétences principales d'abord, le reste de la plus récente à la plus ancienne
        .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || (b.startDate ?? '').localeCompare(a.startDate ?? '')),
    })).filter((r) => this.edition() || r.elements.length),
  );

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        tap((p) => {
          this.edition.set(!p.get('id'));
          this.id.set(p.get('id') ?? this.auth.utilisateur()?.id ?? '');
          this.profil.set(null);
          this.chargement.set(true);
          this.erreur.set(null);
          this.viderImages();
        }),
        // une seule lecture à la fois : une nouvelle action annule la précédente
        switchMap(() => this.rechargement.pipe(startWith(undefined), switchMap(() => this.lire()))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
    this.destroyRef.onDestroy(() => this.viderImages());
  }

  private lire(): Observable<unknown> {
    if (!this.id()) {
      this.erreur.set('Session invalide : reconnectez-vous.');
      this.chargement.set(false);
      return of(null);
    }
    return forkJoin({
      profil: this.api.getAlumniById(this.id()),
      experiences: this.api.getAlumniExperiences(this.id()).pipe(catchError(() => of(null))),
    }).pipe(
      tap(({ profil, experiences }) => {
        this.profil.set(profil);
        this.experiences.set(trierExperiences(experiences ?? profil.experiences ?? []));
        this.chargement.set(false);
        this.lireImage('photo', !!profil.hasPhoto);
        this.lireImage('banniere', !!profil.hasBanner);
        if (this.apercu()) this.lireCvMasque(profil.userId ?? '');
      }),
      catchError((e) => {
        this.erreur.set(messageErreur(e, { 404: 'Profil Alumni introuvable.', 403: 'Accès refusé.' }));
        this.chargement.set(false);
        return of(null);
      }),
    );
  }

  private recharger(): void {
    this.rechargement.next();
  }

  private lireCvMasque(userId: string): void {
    this.etudiants.getStudentById(userId).subscribe({ next: (p) => this.cvMasque.set(!!p.cvHidden), error: () => undefined });
  }

  /** Une image déjà affichée n'est pas relue : seuls l'envoi et le retrait la changent. */
  private lireImage(quoi: Image, presente: boolean): void {
    if (!presente || this.images()[quoi]) return;
    const lecture = quoi === 'photo' ? this.api.getAlumniPhoto(this.id()) : this.api.getAlumniBanner(this.id());
    lecture.subscribe({ next: (image) => this.remplacerImage(quoi, URL.createObjectURL(image)), error: () => undefined });
  }

  private remplacerImage(quoi: Image, url: string | undefined): void {
    const ancienne = this.images()[quoi];
    if (ancienne) URL.revokeObjectURL(ancienne);
    this.images.update((images) => ({ ...images, [quoi]: url }));
  }

  private viderImages(): void {
    this.remplacerImage('photo', undefined);
    this.remplacerImage('banniere', undefined);
    this.cvMasque.set(false);
  }

  protected duree(debut?: string, fin?: string, encours = false): string {
    return debut ? periode(debut, encours ? '' : (fin ?? debut), 'Français') : '';
  }

  // --- fenêtre de saisie -------------------------------------------------------------------------

  private ouvrir(saisie: Saisie): void {
    this.erreurSaisie.set(null);
    this.saisie.set(saisie);
  }

  protected enregistrer(valeurs: Valeurs): void {
    const saisie = this.saisie();
    if (!saisie || this.envoi()) return;
    this.envoi.set(true);
    this.erreurSaisie.set(null);
    saisie.envoyer(valeurs).subscribe({
      next: () => {
        this.envoi.set(false);
        this.saisie.set(null);
        this.recharger();
      },
      error: (e) => {
        this.envoi.set(false);
        this.erreurSaisie.set(messageErreur(e, { 400: 'Certaines informations sont invalides.', 403: 'Action non autorisée.' }));
      },
    });
  }

  private modifierProfil(titre: string, champs: ChampProfil[]): void {
    this.ouvrir({
      titre,
      champs,
      valeurs: this.profil() ?? {},
      envoyer: (v) => this.api.updateAlumniProfile(this.id(), {
        ...v,
        ...('graduationYear' in v ? { graduationYear: v['graduationYear'] ? Number(v['graduationYear']) : undefined } : {}),
      }),
    });
  }

  protected modifierEntete(): void { this.modifierProfil('Modifier le profil', CHAMPS_ENTETE); }
  protected modifierApropos(): void { this.modifierProfil('À propos', CHAMPS_APROPOS); }
  protected modifierVisibilite(): void { this.modifierProfil('Confidentialité', CHAMPS_VISIBILITE); }

  protected saisirExperience(e?: WorkExperience, benevole = false): void {
    this.ouvrir({
      titre: e ? "Modifier l'expérience" : 'Ajouter une expérience',
      champs: CHAMPS_EXPERIENCE,
      valeurs: e ?? (benevole ? { employmentType: 'BENEVOLAT' } : {}),
      envoyer: (v) => {
        const requete = {
          ...v,
          employmentType: v['employmentType'] || undefined,
          endDate: v['isCurrent'] || !v['endDate'] ? undefined : v['endDate'],
        } as unknown as Parameters<AlumniService['addAlumniExperience']>[1];
        return e?.id
          ? this.api.updateAlumniExperience(this.id(), e.id, requete)
          : this.api.addAlumniExperience(this.id(), requete);
      },
    });
  }

  protected saisirElement(section: SectionProfil, element?: ProfileEntry): void {
    this.ouvrir({
      titre: element ? `Modifier ${section.element}` : `Ajouter ${section.element}`,
      champs: section.champs,
      valeurs: element ?? {},
      envoyer: (v) => {
        const requete = {
          ...v,
          section: section.cle,
          startDate: v['startDate'] || undefined,
          endDate: v['endDate'] || undefined,
        } as unknown as Parameters<AlumniService['addAlumniProfileEntry']>[1];
        return element?.id
          ? this.api.updateAlumniProfileEntry(this.id(), element.id, requete)
          : this.api.addAlumniProfileEntry(this.id(), requete);
      },
    });
  }

  // --- actions directes --------------------------------------------------------------------------

  private executer(action: Observable<unknown>, refus: string, apres?: () => void): void {
    this.erreur.set(null);
    action.subscribe({
      next: () => {
        apres?.();
        this.recharger();
      },
      error: (e) => this.erreur.set(messageErreur(e, { 400: refus, 403: 'Action non autorisée.' })),
    });
  }

  protected supprimerExperience(e: WorkExperience): void {
    this.suppression.set({ nom: e.position ?? '', action: () => this.api.deleteAlumniExperience(this.id(), e.id!) });
  }

  protected supprimerElement(e: ProfileEntry): void {
    this.suppression.set({ nom: e.title ?? '', action: () => this.api.deleteAlumniProfileEntry(this.id(), e.id!) });
  }

  protected confirmerSuppression(): void {
    const s = this.suppression();
    this.suppression.set(null);
    if (s) this.executer(s.action(), 'Suppression impossible.');
  }

  protected envoyerImage(quoi: Image, choix: Event): void {
    const champ = choix.target as HTMLInputElement;
    const fichier = champ.files?.[0];
    champ.value = '';
    if (!fichier) return;
    const { maxMo, refus } = IMAGES[quoi];
    if (!['image/jpeg', 'image/png'].includes(fichier.type) || fichier.size > maxMo * 1024 * 1024) {
      this.erreur.set(refus);
      return;
    }
    this.executer(
      quoi === 'photo' ? this.api.uploadAlumniPhoto(this.id(), fichier) : this.api.uploadAlumniBanner(this.id(), fichier),
      refus,
      () => {
        this.remplacerImage(quoi, URL.createObjectURL(fichier));
        if (quoi === 'photo') this.photoCompte.definir(fichier);
      },
    );
  }

  protected retirerImage(quoi: Image): void {
    this.executer(
      quoi === 'photo' ? this.api.deleteAlumniPhoto(this.id()) : this.api.deleteAlumniBanner(this.id()),
      'Suppression impossible.',
      () => {
        this.remplacerImage(quoi, undefined);
        if (quoi === 'photo') this.photoCompte.definir(null);
      },
    );
  }

  protected joindre(element: ProfileEntry, fichier: File | null): void {
    if (fichier) {
      this.executer(this.api.addAlumniProfileFile(this.id(), element.id!, fichier), 'Fichier refusé : PDF, JPEG ou PNG, 5 Mo maximum.');
    }
  }

  protected retirerFichier(f: ProfileFile): void {
    this.executer(this.api.deleteAlumniProfileFile(this.id(), f.id!), 'Suppression impossible.');
  }

  protected telechargerFichier(f: ProfileFile): void {
    this.api.getAlumniProfileFile(this.id(), f.id!).pipe(map((b) => enregistrerFichier(b, f.fileName ?? 'fichier'))).subscribe({
      error: () => this.erreur.set('Impossible de télécharger le fichier.'),
    });
  }
}
