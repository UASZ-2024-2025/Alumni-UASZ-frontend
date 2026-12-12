import { Component } from '@angular/core';
import { PageErreur } from '../../commun/components/page-erreur/page-erreur';

@Component({
  selector: 'app-acces-refuse',
  imports: [PageErreur],
  template: `<app-page-erreur code="403" titre="Accès réservé">Votre rôle ne donne pas accès à cette page. Si vous pensez que c'est une erreur, contactez l'administration.</app-page-erreur>`,
})
export class AccesRefuse {}
