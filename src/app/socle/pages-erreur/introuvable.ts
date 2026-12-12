import { Component } from '@angular/core';
import { PageErreur } from '../../commun/components/page-erreur/page-erreur';

@Component({
  selector: 'app-introuvable',
  imports: [PageErreur],
  template: `<app-page-erreur code="404" titre="Cette page s'est perdue en chemin">L'adresse demandée n'existe pas ou a changé. Revenez à l'accueil pour reprendre votre navigation.</app-page-erreur>`,
})
export class Introuvable {}
