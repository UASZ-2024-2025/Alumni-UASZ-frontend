import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';
import { messageErreur } from '../../../commun/utilitaires/messages-erreur';
import { MiseEnPageAuth } from '../../../commun/components/mise-en-page-auth/mise-en-page-auth';
import { Alerte } from '../../../commun/components/alerte/alerte';
import { OngletsAuth } from '../../../commun/components/onglets-auth/onglets-auth';
import { Champ } from '../../../commun/components/champ/champ';
import { Bouton } from '../../../commun/components/bouton/bouton';
import { AuthentificationService } from '../../../socle/authentification/services/authentification.service';

@Component({
  selector: 'app-connexion',
  imports: [ReactiveFormsModule, RouterLink, MiseEnPageAuth, Alerte, OngletsAuth, Champ, Bouton],
  templateUrl: './connexion.html',
})
export class Connexion {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthentificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly formulaire = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly erreur = signal<string | null>(null);
  protected readonly chargement = signal(false);
  protected readonly compteNonActive = signal(false);
  protected readonly info = this.route.snapshot.queryParamMap.get('info');

  protected soumettre(): void {
    if (this.formulaire.invalid) {
      this.formulaire.markAllAsTouched();
      return;
    }
    this.erreur.set(null);
    this.compteNonActive.set(false);
    this.chargement.set(true);
    const { email, password } = this.formulaire.getRawValue();

    this.auth.connecter(email, password).subscribe({
      next: () => {
        const cible = this.route.snapshot.queryParamMap.get('redirection');
        const sure = cible && cible.startsWith('/') && !cible.startsWith('//') ? cible : '/';
        this.router.navigateByUrl(sure);
      },
      error: (e: ErreurApi) => {
        this.chargement.set(false);
        // compte en attente de validation : renvoyer l'email de confirmation ne servirait à rien
        this.compteNonActive.set(e.statut === 403 && e.code !== 'ACCOUNT_PENDING_APPROVAL');
        this.erreur.set(
          messageErreur(e, {
            401: 'Email ou mot de passe incorrect.',
            403: "Votre compte n'est pas activé ou a été suspendu. Si vous venez de vous inscrire, confirmez votre email.",
          }),
        );
      },
    });
  }
}