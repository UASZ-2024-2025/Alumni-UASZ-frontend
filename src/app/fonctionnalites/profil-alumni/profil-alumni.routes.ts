import { Routes } from '@angular/router';
import { FOURNISSEURS_ALUMNI } from '../annuaire/fournisseurs-alumni';

export const PROFIL_ALUMNI_ROUTES: Routes = [
  {
    path: '',
    providers: FOURNISSEURS_ALUMNI,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'profil' },
      { path: 'profil', title: 'Mon profil Alumni', loadComponent: () => import('./pages/profil-alumni').then((m) => m.ProfilAlumni) },
      // CV de l'Alumni (ALUM-273) : même éditeur que l'étudiant, versions française et anglaise
      { path: 'cv', title: 'Mon CV', loadComponent: () => import('../profil-etudiant/pages/editeur-cv').then((m) => m.EditeurCv) },
    ],
  },
];
