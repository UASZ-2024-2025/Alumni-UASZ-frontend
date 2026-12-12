import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { MatchingsService } from '../../../api/generes/analyses-correspondances/api/matchings.service';
import { OfferMatchResult } from '../../../api/generes/analyses-correspondances/model/offerMatchResult';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { Badge } from '../../../commun/components/badge/badge';
import { Carte } from '../../../commun/components/carte/carte';
import { EntetePage } from '../../../commun/components/entete-page/entete-page';
import { EtatVide } from '../../../commun/components/etat-vide/etat-vide';
import { PucesCompetences } from '../../../commun/components/puces-competences/puces-competences';
import { Spinner } from '../../../commun/components/spinner/spinner';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';
import { estNouvelle, libelleCloture, libellePublication, ligneContexte, raisons } from './raisons-offre';

const ERREURS: Record<number, string> = {
  401: 'Votre session a expiré. Reconnectez-vous.',
  404: "Votre profil étudiant est introuvable : complétez-le pour recevoir des recommandations.",
};

/**
 * ALUM-186, ALUM-279 : « Offres recommandées pour vous », à la LinkedIn. Pas de note affichée : chaque offre dit
 * pourquoi elle est proposée. L'ordre (pertinence et fraîcheur) et les exclusions (offres postulées ou expirées)
 * viennent du backend.
 */
@Component({
  selector: 'app-offres-recommandees',
  imports: [FormsModule, RouterLink, Alerte, Badge, Carte, EntetePage, EtatVide, PucesCompetences, Spinner],
  templateUrl: './offres-recommandees.html',
  styleUrl: '../offres-emploi.scss',
})
export class OffresRecommandees implements OnInit {
  private readonly api = inject(MatchingsService);
  private readonly etudiantId = inject(AuthentificationService).utilisateur()?.id ?? '';
  private requete?: Subscription;

  protected readonly offres = signal<OfferMatchResult[]>([]);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);
  protected aujourdhui = new Date();

  protected readonly raisons = raisons;
  protected readonly ligneContexte = ligneContexte;
  protected readonly estNouvelle = estNouvelle;

  ngOnInit(): void {
    this.charger();
  }

  /** « Publiée il y a 2 jours · Clôture dans 5 jours », parties absentes omises. */
  protected dates(o: OfferMatchResult): string {
    return [libellePublication(o, this.aujourdhui), libelleCloture(o, this.aujourdhui)].filter(Boolean).join(' · ');
  }

  protected charger(): void {
    // Une nouvelle demande annule la précédente : la réponse la plus lente ne peut plus écraser la plus récente
    this.requete?.unsubscribe();

    if (!this.etudiantId) {
      this.offres.set([]);
      this.chargement.set(false);
      this.erreur.set(ERREURS[404]);
      return;
    }

    this.chargement.set(true);
    this.erreur.set(null);
    this.aujourdhui = new Date();
    this.requete = this.api.getMatchingOffersForStudent(this.etudiantId).subscribe({
      next: (liste) => {
        this.offres.set(liste ?? []);
        this.chargement.set(false);
      },
      error: (e) => {
        this.offres.set([]);
        this.chargement.set(false);
        this.erreur.set(messageErreur(e, ERREURS));
      },
    });
  }
}
