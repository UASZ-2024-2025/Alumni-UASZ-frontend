import { Avatar } from '../avatar/avatar';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * En-tête de la maquette : rôle et avatar. Le contenu projeté (la cloche) s'affiche avant le rôle.
 * Le nom et l'avatar ouvrent le profil (`lienProfil`, ALUM-277).
 */
@Component({
  imports: [Avatar, RouterLink],
  selector: 'app-entete-application',
  templateUrl: './entete-application.html',
  styleUrl: './entete-application.scss',
})
export class EnteteApplication {
  readonly role = input<string>('');
  readonly nom = input<string>('');
  readonly photo = input<string>('');
  readonly lienProfil = input<string | null>(null);
  readonly menu = output<void>();

}
