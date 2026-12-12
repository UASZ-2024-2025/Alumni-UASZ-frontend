import { Component } from '@angular/core';
import { SceneCampus } from '../scene-campus/scene-campus';

/** Écran d'authentification : bandeau illustré à gauche, formulaire projeté à droite (empilés sur mobile). */
@Component({
  selector: 'app-mise-en-page-auth',
  imports: [SceneCampus],
  templateUrl: './mise-en-page-auth.html',
  styleUrl: './mise-en-page-auth.scss',
})
export class MiseEnPageAuth {}
