import { inject, Provider } from '@angular/core';
import { CanMatchFn, Routes } from '@angular/router';
import { StudentsService } from '../../api/generes/alumni/api/students.service';
import { BASE_PATH as BASE_PATH_ALUMNI } from '../../api/generes/alumni/variables';
import { ApplicationsService } from '../../api/generes/offres-emploi/api/applications.service';
import { MatchingsService } from '../../api/generes/analyses-correspondances/api/matchings.service';
import { BASE_PATH as BASE_PATH_ANALYSES } from '../../api/generes/analyses-correspondances/variables';
import { OffersService } from '../../api/generes/offres-emploi/api/offers.service';
import { ProposalsService } from '../../api/generes/offres-emploi/api/proposals.service';
import { BASE_PATH as BASE_PATH_OFFRES } from '../../api/generes/offres-emploi/variables';
import { AuthentificationService } from '../../socle/authentification/services/authentification.service';
import { roleGuard } from '../../socle/gardes-routes/role.guard';
import { environment } from '../../../environments/environment';

const ROLES_OFFRES = ['ALUMNI', 'ETUDIANT', 'ENTREPRISE', 'ADMINISTRATEUR'];

// Provisoire : à retirer quand le BASE_PATH sera déclaré dans app.config.ts
const fournisseursOffres: Provider[] = [
  { provide: BASE_PATH_OFFRES, useValue: environment.urlsApi.offres },
  { provide: BASE_PATH_ALUMNI, useValue: environment.urlsApi.alumni },
  OffersService,
  ApplicationsService,
  ProposalsService,
  StudentsService, // CV de l'étudiant pour le formulaire de candidature (ALUM-204)
];

// Matching (ALUM-186) : service analytics-matching
const fournisseursMatching: Provider[] = [
  { provide: BASE_PATH_ANALYSES, useValue: environment.urlsApi.analyses },
  MatchingsService,
];

/** Les étudiants et les Alumni postulent et suivent leurs candidatures (ALUM-273). */
const estCandidat: CanMatchFn = () =>
  ['ETUDIANT', 'ALUMNI'].includes(inject(AuthentificationService).role() ?? '');

/** Squelette (AL-49) : remplacer chaque enConstruction par la vraie page. */
export const OFFRES_EMPLOI_ROUTES: Routes = [
  {
    path: 'offres-emploi',
    title: "Offres d'emploi",
    canActivate: [roleGuard],
    data: { roles: ROLES_OFFRES, titre: "Offres d'emploi", ticket: 'AL-49' },
    providers: fournisseursOffres,
    loadComponent: () => import('./pages/liste-offres').then((m) => m.ListeOffres),
  },
  {
    path: 'candidatures',
    title: 'Mes candidatures',
    canMatch: [estCandidat],
    providers: fournisseursOffres,
    loadComponent: () => import('./pages/mes-candidatures').then((m) => m.MesCandidatures),
  },
  {
    path: 'offres-emploi/mes-offres',
    title: 'Mes offres',
    canActivate: [roleGuard],
    data: { roles: ['ENTREPRISE'], titre: 'Mes offres', ticket: 'ALUM-131' },
    loadComponent: () => import('./pages/mes-offres').then((m) => m.MesOffres),
  },
  {
    path: 'offres-emploi/:id/candidatures',
    title: 'Candidatures reçues',
    canActivate: [roleGuard],
    data: { roles: ['ENTREPRISE'], titre: 'Candidatures reçues', ticket: 'ALUM-208' },
    loadComponent: () => import('./pages/candidatures-offre').then((m) => m.CandidaturesOffre),
  },
  {
    path: 'offres-emploi/publier',
    title: 'Publier une offre',
    canActivate: [roleGuard],
    data: { roles: ['ENTREPRISE'], titre: 'Publier une offre', ticket: 'ALUM-131' },
    loadComponent: () => import('./pages/publier-offre').then((m) => m.PublierOffre),
  },
  {
    path: 'offres-emploi/:id/candidats-suggeres',
    title: 'Candidats suggérés',
    canActivate: [roleGuard],
    // l'auteur de l'offre : entreprise, ou Alumni qui publie (ALUM-274)
    data: { roles: ['ENTREPRISE', 'ALUMNI'], titre: 'Candidats suggérés', ticket: 'ALUM-186' },
    providers: fournisseursMatching,
    loadComponent: () => import('./pages/candidats-suggeres').then((m) => m.CandidatsSuggeres),
  },
  {
    // Après les routes fixes (mes-offres, publier), sinon :id les capte
    path: 'offres-emploi/:id',
    title: "Détail de l'offre",
    canActivate: [roleGuard],
    data: { roles: ROLES_OFFRES, titre: "Détail de l'offre", ticket: 'AL-49' },
    providers: fournisseursOffres,
    loadComponent: () => import('./pages/detail-offre').then((m) => m.DetailOffre),
  },
  {
    // Entreprise : les candidatures se consultent offre par offre, depuis « Mes offres » (ALUM-208)
    path: 'candidatures',
    pathMatch: 'full',
    redirectTo: 'offres-emploi/mes-offres',
  },
  {
    path: 'propositions',
    title: 'Propositions envoyées',
    canActivate: [roleGuard],
    data: { roles: ['ALUMNI', 'ENTREPRISE'] },
    providers: fournisseursOffres,
    loadComponent: () => import('./pages/propositions-envoyees').then((m) => m.PropositionsEnvoyees),
  },
  {
    path: 'recommandations',
    title: 'Recommandations',
    canActivate: [roleGuard],
    data: { roles: ['ETUDIANT'], titre: 'Recommandations', ticket: 'ALUM-186' },
    providers: fournisseursMatching,
    loadComponent: () => import('./pages/offres-recommandees').then((m) => m.OffresRecommandees),
  },
  // Ancienne adresse (avant ALUM-277) : les liens déjà envoyés restent valables.
  { path: 'correspondances', pathMatch: 'full', redirectTo: 'recommandations' },
];
