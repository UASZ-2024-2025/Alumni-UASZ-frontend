## Alumni UASZ – Frontend
## A lire avant de coder svp 

Interface web de la plateforme Alumni de l'Université Assane Seck de Ziguinchor (UASZ). Elle consomme cinq services back décrits par des contrats OpenAPI et propose des espaces adaptés à cinq rôles : `ALUMNI`, `ETUDIANT`, `ENSEIGNANT`, `ENTREPRISE`, `ADMINISTRATEUR`.

## Sommaire

1. [Choix technologiques](#1-choix-technologiques)
2. [Prérequis et installation](#2-prérequis-et-installation)
3. [Commandes utiles](#3-commandes-utiles)
4. [Tester sans le back (mock)](#4-tester-sans-le-back-mock)
5. [Architecture](#5-architecture)
6. [Authentification et rôles](#6-authentification-et-rôles)
7. [Règles d'équipe](#7-règles-déquipe)
8. [Client API généré](#8-client-api-généré)
9. [Qualité du code avec SonarQube](#9-qualité-du-code-avec-sonarqube)
10. [État d'avancement](#10-état-davancement)
11. [Points ouverts](#11-points-ouverts)

---

## 1. Choix technologiques

| Élément | Choix | Justification |
|---|---|---|
| Framework | Angular 21 | Cohérence avec le générateur `typescript-angular`, TypeScript natif, intercepteurs et gardes intégrés, injection de dépendances adaptée à un travail en équipe, composants standalone et lazy loading |
| Langage | TypeScript 5.9 | Les modèles générés depuis les contrats sont typés de bout en bout |
| Client API | `openapi-generator-cli` (typescript-angular) | Aucun appel HTTP écrit à la main : les contrats restent la source de vérité |
| Tests | Vitest | Test runner par défaut d'Angular 21 |
| Tests de bout en bout | Playwright | Navigateur réel sur toute la plateforme en Docker Compose, attentes automatiques (pas de délais fixes), traces et vidéos des échecs |
| Qualité | SonarQube Community | Détection des bugs, vulnérabilités, duplications et suivi de la couverture |

**Stockage du JWT.** Les jetons sont conservés dans le `localStorage`, via un seul service (`jeton.service.ts`). C'est un compromis : ce stockage est exposé en cas de faille XSS. Une alternative plus sûre (refresh token en cookie `HttpOnly`) demanderait une évolution côté back. Changer de stockage ne modifie que ce fichier.

## 2. Prérequis et installation

- Node.js `^20.19.0 || ^22.12.0 || ^24.0.0` et npm 11
- Git
- Java uniquement pour régénérer les clients API
- Docker Desktop uniquement pour SonarQube

```bash
git clone <url-du-depot>
cd alumni-frontend
npm install
```

## 3. Commandes utiles

| Commande | Rôle |
|---|---|
| `npm start` | Lance l'application sur http://localhost:4200 (configuration `development`) |
| `npm run mock` | Lance le faux back (ports 8081 à 8084, voir section 4) |
| `npm run build` | Build de production |
| `npm test` | Lance les tests Vitest |
| `npm run api:generate` | Régénère les clients depuis les contrats |

L'adresse du back vient de `src/environments/` : `environment.development.ts` en local, `environment.ts` en production. Le remplacement est déclaré dans `angular.json` (`fileReplacements`, configuration `development`). Après toute modification de `angular.json`, relancer `npm start`.

### Lancer les tests

| Commande | Rôle |
|---|---|
| `npx ng test --watch=false` | Lance toute la suite Vitest une fois |
| `npx ng test` | Mode « watch » : relance les tests à chaque modification |
| `npx ng test --watch=false --include="src/app/fonctionnalites/offres-emploi/**/*.spec.ts"` | Lance seulement les tests des offres d'emploi |
| `npx ng test --coverage --watch=false` | Tests avec rapport de couverture (voir section 9.4) |

Un test est un fichier `*.spec.ts` placé à côté du code qu'il vérifie. Avant de pousser, lancer `npm run build` puis `npx ng test --watch=false`, comme le fait la CI.

**Simuler une erreur de l'API dans un test.** Les composants ne reçoivent jamais un `HttpErrorResponse` brut : `erreur.interceptor.ts` le transforme en `ErreurApi`. Dans un test de composant, il faut donc faire lancer une `ErreurApi` :

```ts
import { ErreurApi } from '../../../commun/modeles/erreur-api.model';

service.mesOffres.mockReturnValue(
  throwError(() => new ErreurApi(403, 'COMPANY_NOT_VALIDATED', 'Message du back.')),
);
```

Avec un `HttpErrorResponse`, `messageErreur()` renvoie toujours « Une erreur est survenue. ». Les tests du **service** (qui passent par `HttpTestingController`, sans intercepteur) vérifient, eux, le statut HTTP brut.

### Tests de bout en bout (Playwright)

Le dossier `e2e/` (ALUM-189) joue les parcours clés dans Chromium, sur toute la plateforme lancée en Docker Compose : Caddy, ce front (construit depuis la branche courante), PostgreSQL, Mailpit et les 5 microservices. L'environnement réutilise `deploy/demo/compose.yml` du dépôt `uasz-alumni-backend`, avec la surcharge `e2e/compose.e2e.yml`.

| Fichier | Parcours vérifié |
|---|---|
| `parcours/inscription-connexion.spec.ts` | Inscription d'un étudiant, connexion refusée avant confirmation, lien de confirmation lu dans Mailpit, connexion |
| `parcours/etudiant.spec.ts` | Profil (spécialité, compétences), CV (enregistrement automatique), candidature avec ce CV, suivi dans « Mes candidatures » |
| `parcours/recruteur.spec.ts` | Publication d'une offre, notification « Nouvelle candidature », passage en « En cours d'examen », notification reçue par l'étudiant |
| `parcours/administrateur.spec.ts` | Connexion de l'administrateur et tableau de bord (indicateurs, graphiques, dernières inscriptions) |

Prérequis : Docker (Docker Desktop sous Windows, Compose 2.24 ou plus) et le dépôt `uasz-alumni-backend` cloné à côté de ce dépôt (sinon, indiquer son dossier dans `BACKEND_DIR`).

```bash
cd e2e
npm ci
npx playwright install chromium   # une seule fois
npm run env                       # écrit .env.e2e (secrets aléatoires, ignoré par git)
npm run stack:up                  # construit le front et démarre la plateforme sur http://localhost:8090
npm test                          # joue les parcours
npm run rapport                   # ouvre le rapport HTML (captures, vidéos et traces des échecs)
npm run stack:down                # arrête tout et efface les données
```

Chaque exécution crée ses propres comptes (emails en `@e2e.alumni-uasz.test`) et ses propres offres : les tests ne dépendent ni de l'ordre, ni des données d'une exécution précédente. Ce qui précède un parcours (compte activé, entreprise validée, offre publiée) est préparé par l'API dans `e2e/outils/api.ts` ; seul le parcours lui-même est joué à l'écran. Les éléments sont trouvés par leur rôle et leur libellé accessible (`getByRole`) : renommer un bouton ou un champ visible demande de mettre à jour le test.

## 4. Tester sans le back (mock)

Dans deux terminaux : `npm run mock`, puis `npm start`.

Le mock écoute sur les ports `8081` à `8084` (un même programme sert les quatre services, ports par défaut des contrats). Le service des offres d'emploi répond sur `http://localhost:8083/v1`.

Mot de passe de tous les comptes : `password123`.

| Email | Rôle |
|---|---|
| alumni@uasz.sn | ALUMNI |
| etudiant@uasz.sn | ETUDIANT |
| enseignant@uasz.sn | ENSEIGNANT |
| entreprise@uasz.sn | ENTREPRISE |
| entreprise-attente@uasz.sn | ENTREPRISE (entreprise non validée) |
| admin@uasz.sn | ADMINISTRATEUR |

Le mock sert aussi le service notifications (port 8085) : chaque compte a quatre notifications, et un nouveau message arrive toutes les 45 s pour voir le compteur de la cloche monter sans recharger.

Le jeton d'accès du mock expire après 20 secondes et le refresh token est à usage unique. Pour vérifier le rafraîchissement automatique : se connecter, attendre plus de 20 s, puis cliquer sur « Appeler une ressource protégée » sur la page d'accueil. Dans l'onglet Network : un 401, un `refresh-token`, puis la requête rejouée en 200. Avec « 3 appels en parallèle », le terminal du mock ne doit afficher qu'un seul `[refresh]`.

### Données de test des offres d'emploi

| Compte | Comportement |
|---|---|
| `entreprise@uasz.sn` | Possède 3 offres (Sonatel) visibles dans « Mes offres » ; peut en publier de nouvelles |
| `entreprise-attente@uasz.sn` | Entreprise non validée : `POST /offers` renvoie `403 COMPANY_NOT_VALIDATED` ; sert à tester ce refus |
| Autres rôles | `403 FORBIDDEN` à la publication |

Le mock contient aussi une offre d'une autre entreprise (Orange Digital Center), qui ne doit **jamais** apparaître dans « Mes offres ». Les données sont en mémoire : relancer `npm run mock` les remet à zéro.

**Candidatures reçues (ALUM-208).** Depuis « Mes offres », le lien « Voir » ouvre `/offres-emploi/<id>/candidatures`. Le mock applique les règles du service des offres :

| Cas | Comportement |
|---|---|
| Offre « Développeur Full Stack » | 3 candidatures (dont Moussa Ndiaye, visible aussi dans « Mes candidatures » du compte `etudiant@uasz.sn`) |
| Offre « Stage Data Analyst » | 1 candidature |
| Offre « Ingénieur DevOps » | Aucune candidature : état vide |
| Offre « Développeur Java » (Orange Digital Center) | `403 FORBIDDEN` pour `entreprise@uasz.sn` : à ouvrir en collant son id dans l'URL |
| Changement de statut | Transitions du back : `SUBMITTED` vers `UNDER_REVIEW` ou `REJECTED`, `UNDER_REVIEW` vers `SHORTLISTED` ou `REJECTED`, `SHORTLISTED` vers `ACCEPTED` ou `REJECTED` ; toute autre renvoie `400 INVALID_STATUS_TRANSITION` |

`scripts/mock-api.js` est un outil de test, il n'est pas inclus dans le build.

Groupes de discussion (`/groupes`) : le mock applique les règles du contrat messagerie 1.1.0 (rôles OWNER/ADMIN/MEMBER, réglages, préférences, messages système).

| Compte | Ce qu'il permet de vérifier |
|---|---|
| enseignant@uasz.sn | Propriétaire de « Promo GL 2025 » et « Annonces UFR SET » : réglages, rôles, retrait, suppression |
| alumni@uasz.sn | Admin de « Promo GL 2025 » : retire des membres, mais pas la propriétaire, et ne gère pas les rôles |
| etudiant@uasz.sn | Simple membre ; « Annonces UFR SET » en lecture seule ; `/groupes/g3` répond « Accès réservé aux membres » |
| entreprise@uasz.sn | Pas d'accès aux groupes (403) |

## 5. Architecture

```
alumni-frontend/
├── contrat/                 Contrats OpenAPI (propriété de l'équipe back)
├── scripts/                 mock-api.js
├── src/
│   ├── environments/        URLs d'API par environnement
│   └── app/
│       ├── api/generes/     Clients générés (ne pas modifier)
│       ├── socle/           Fondations transverses
│       │   ├── authentification/   modeles/, services/, stockage/
│       │   ├── intercepteurs-http/
│       │   ├── gardes-routes/
│       │   └── mise-en-page/
│       ├── commun/          Composants, modèles et utilitaires partagés
│       ├── fonctionnalites/ Un dossier par fonctionnalité métier (lazy loading)
│       ├── app.config.ts
│       ├── app.routes.ts
│       └── app.ts
├── angular.json
└── package.json
```

Règles de dépendance :

- `fonctionnalites` peut utiliser `socle`, `commun` et `api/generes`. Jamais l'inverse.
- Une fonctionnalité n'importe pas le code d'une autre. Ce qui est partagé monte dans `commun`.
- `socle` est modifié rarement, par le référent désigné, après revue.

### Rôle des fichiers du socle

| Fichier | Rôle |
|---|---|
| `app.config.ts` | Branche routeur, `HttpClient`, intercepteurs (ordre : erreur, jeton, renouvellement) et adresse du back |
| `app.routes.ts` | Table des routes : connexion publique, zone protégée, lazy loading |
| `session.model.ts` | Modèle de session et type `RoleApplicatif` (`RoleName` plus `ENTREPRISE`) |
| `jeton.service.ts` | Seul accès au stockage de la session |
| `authentification.service.ts` | Connexion, déconnexion, refresh partagé, signaux `utilisateur()`, `role()`, `estConnecte()` |
| `jeton.interceptor.ts` | Ajoute `Authorization: Bearer` aux requêtes de l'API |
| `renouvellement.interceptor.ts` | Sur 401 : refresh, rejeu de la requête, retour à `/connexion` si échec |
| `erreur.interceptor.ts` | Normalise toute erreur en `ErreurApi` |
| `utilitaires-api.ts` | Reconnaît les URLs de l'API et les URLs d'authentification publiques |
| `authentification.guard.ts` | Redirige vers `/connexion` si non connecté |
| `role.guard.ts` | Contrôle `data.roles` de la route |
| `coquille-principale.ts` | Layout : barre de navigation, nom, rôle, déconnexion |
| `menus.config.ts` | Liens de menu par rôle |
| `erreur-api.model.ts` | Format unique des erreurs (`statut`, `code`, `message`) |

## 6. Authentification et rôles

1. **Connexion** : `AuthentificationService.connecter` appelle `loginUser` du client généré, puis enregistre la session.
2. **Requête** : le jeton est ajouté automatiquement. Les pages n'ont rien à faire.
3. **Jeton expiré** : le back répond 401, l'intercepteur appelle `refresh-token` une seule fois (même si plusieurs requêtes échouent en parallèle) et rejoue la requête.
4. **Refresh refusé** : la session est effacée, retour sur `/connexion`.
5. **Déconnexion** : `logoutUser` en meilleur effort, session locale effacée dans tous les cas.

Pour protéger une route par rôle :

```ts
{
  path: 'statistiques',
  canActivate: [roleGuard],
  data: { roles: ['ENSEIGNANT', 'ADMINISTRATEUR'] },
  loadChildren: () =>
    import('./fonctionnalites/statistiques/statistiques.routes').then(m => m.STATISTIQUES_ROUTES),
}
```

Pour afficher un lien de menu, l'ajouter dans `menus.config.ts` pour les rôles concernés.

## 7. Règles d'équipe

### Conventions

- Appels API uniquement via les services générés, jamais via `HttpClient` direct dans un composant.
- Aucune lecture ou écriture directe dans `localStorage` : passer par `JetonService`.
- Noms de dossiers et de fichiers en français, minuscules avec tirets.
- Composants standalone, signals pour l'état local, `@if` et `@for` dans les templates.
- Les erreurs d'un `subscribe` sont des `ErreurApi` : afficher `e.message`.

Pour ajouter une fonctionnalité pas à pas : [`docs/ajouter-une-fonctionnalite.md`](docs/ajouter-une-fonctionnalite.md).

### Fichiers à ne pas modifier

| Catégorie | Fichiers | Pourquoi |
|---|---|---|
| Interdits | `src/app/api/generes/**`, contrats YAML, `package-lock.json` | Générés ou propriété d'une autre équipe. Corriger le contrat et régénérer |
| Réservés au référent socle | `app.config.ts`, intercepteurs, `utilitaires-api.ts`, `authentification.service.ts`, `jeton.service.ts`, gardes, `session.model.ts`, `erreur-api.model.ts`, `coquille-principale.ts`, page de connexion | Une régression casse l'authentification de toute l'application |
| Ajout autorisé d'une ligne | `app.routes.ts`, `menus.config.ts`, `environment*.ts` | Ajouter la route, les liens ou l'URL de sa fonctionnalité sans toucher à celles des autres |
| Temporaire | `fonctionnalites/accueil/accueil.ts` | Page d'essai des appels protégés, à remplacer par la vraie page d'accueil |

### Git

- Une branche par fonctionnalité : `feature/offres-emploi`, `feature/messagerie`, etc.
- Pull Request obligatoire vers `develop` (jamais directement sur `develop` ni `main`).
- Relecture du référent obligatoire pour `socle/`, `app.config.ts` et `api/generes/` (le fichier `.github/CODEOWNERS` reste à créer par le propriétaire du dépôt).
- Titre de PR au format Conventional Commits (voir [Règles de contribution](#règles-de-contribution-actives-sur-develop-et-main)) : c'est lui qui devient le message du commit sur `develop`.

### Intégration continue (GitHub Actions)

Chaque PR vers `develop` ou `main` lance deux workflows (`.github/workflows/`) ; les tests de bout en bout tournent donc avant chaque livraison sur `main` :

| Workflow | Check | Rôle |
|---|---|---|
| `ci.yml` | `Build et tests frontend` | `npm ci`, `npm run build`, `ng test --watch=false` |
| `ci.yml` | `Tests de bout en bout` | plateforme en Docker Compose, parcours Playwright, rapport `rapport-playwright` téléchargeable dans le run |
| `ci.yml` | `CI success` | récapitulatif : échoue si le build, un test unitaire ou un test de bout en bout échoue |
| `pr-title.yml` | `Titre de PR (Conventional Commits)` | le titre doit suivre `type(scope): description` |

Avant de pousser, lancer en local : `npm run build` puis `npx ng test --watch=false`.

### Règles de contribution (actives sur `develop` et `main`)

Ces règles sont imposées par GitHub (ruleset `protect-main-develop`) : le bouton de fusion reste bloqué tant qu'elles ne sont pas toutes respectées. Le backend (`uasz-alumni-backend`) applique les mêmes.

| Règle | Détail |
|---|---|
| Pull Request obligatoire | Jamais de push direct sur `develop` ni `main` ; une branche par tâche (`feature/AL-XX-...`, `fix/...`, `docs/...`) |
| 1 approbation | Par un autre membre de l'équipe, et par le propriétaire du code (CODEOWNERS) quand il y en a un ; un nouveau push annule l'approbation |
| Conversations résolues | Tous les commentaires de relecture doivent être résolus |
| Checks obligatoires | `CI success` (build, tests unitaires et de bout en bout) et `Titre de PR (Conventional Commits)` doivent être verts |
| Branche à jour | La PR doit contenir le dernier état de `develop` (bouton *Update branch*) |
| Squash merge uniquement | Toute la PR devient un seul commit, dont le message est le **titre de la PR** |

#### Format du titre de PR

```text
type(scope): description courte (AL-XX)
```

- `type` : `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert` ;
- `scope` (facultatif) : la partie concernée, ex. `profils`, `offres`, `socle`, `admin` ;
- la référence du ticket Jira à la fin, entre parenthèses, quand il y en a une.

| Correct | Refusé (et pourquoi) |
|---|---|
| `feat(profils): éditeur de CV (AL-48)` | `AL-48: éditeur de CV` (le ticket n'est pas un type) |
| `fix(socle): rafraîchissement du jeton expiré` | `Feature/offres emploi` (nom de branche, pas de type) |
| `test(admin): tests de la liste des utilisateurs` | `Mise à jour` (pas de type ni de description utile) |

Si le check du titre est rouge, il suffit de **modifier le titre de la PR** : le contrôle se relance tout seul, sans nouveau commit.

## 8. Client API généré

Les cinq clients sont générés depuis `contrats-api/` vers `src/app/api/generes/` :

| Contrat | Dossier généré |
|---|---|
| `user-service.yaml` | `utilisateurs/` |
| `alumni-student-company-service.yaml` | `alumni/` |
| `job-offer-service.yaml` | `offres-emploi/` |
| `notification-messaging-service.yaml` | `notifications-messagerie/` |
| `analytics-matching-service.yaml` | `analyses-correspondances/` |

Les clients générés sont commités pour que chacun travaille sur les mêmes fichiers sans installer Java. Quand un contrat change, une seule personne régénère (`npm run api:generate`) et commite le résultat. Les fichiers `git_push.sh` et `.openapi-generator-ignore` produits dans chaque dossier peuvent être supprimés.

Chaque client a son propre `BASE_PATH`. Pour brancher un nouveau service : ajouter son URL dans `urlsApi` des environnements (ce qui l'inclut automatiquement dans le filtre des intercepteurs), puis déclarer son `BASE_PATH` dans `app.config.ts` avec un alias d'import.

Le client `offres-emploi` est branché : son `BASE_PATH` est déclaré dans `app.config.ts` (alias `BASE_PATH_OFFRES`) et son URL se trouve dans `urlsApi.offres` des fichiers `environment*.ts` (`http://localhost:8083/v1` en développement). Sans ce `BASE_PATH`, le client généré appelle le premier serveur du contrat (la production) et la page affiche « Serveur injoignable ».

## 9. Qualité du code avec SonarQube

Même dispositif que le backend, décrit en détail dans [sonar/README.md](sonar/README.md).

En local (Docker Desktop lancé, depuis Git Bash) :

```bash
./sonar/sonar.sh up       # SonarQube local, instance partagée avec le backend
./sonar/sonar.sh init     # une seule fois : mot de passe admin + token
./sonar/sonar.sh scan     # tests Vitest + couverture + analyse
```

Résultats : http://localhost:9000/dashboard?id=alumni-uasz_alumni-frontend

En CI, le workflow « Sonar » analyse chaque Pull Request sur SonarCloud (organisation `uasz-2024-2025`) et échoue si la quality gate échoue.

## 10. État d'avancement

| Élément | État |
|---|---|
| Projet, arborescence, contrats et clients générés | Fait |
| Socle d'authentification (jeton, service, intercepteurs, gardes) | Code écrit, validation en cours |
| Page de connexion et layout avec menus par rôle | Code écrit, validation en cours |
| Mock du back pour les tests | Fait |
| Tests unitaires et SonarQube | Fait (suite Vitest, analyse locale) |
| Administration (tableau de bord, utilisateurs, entreprises partenaires) | Fait (AL-51) |
| Squelettes des fonctionnalités, pages 403 et 404, composants communs | Fait, voir `docs/ajouter-une-fonctionnalite.md` |
| Offres d'emploi côté entreprise : « Mes offres » et « Publier une offre » | Fait (AL-49), tests unitaires inclus |
| Candidatures reçues par offre et changement de statut par le recruteur (ALUM-208) | Fait : `/offres-emploi/:id/candidatures`, refus 403 géré, tests unitaires inclus |
| Tests de bout en bout des parcours clés (ALUM-189) | Fait : Playwright sur Docker Compose, 4 parcours, en CI sur chaque PR |
| Cloche et centre de notifications (ALUM-160) | Fait : compteur de non-lus avec polling toutes les 30 s, panneau, « tout marquer comme lu », lien vers l'écran concerné |
| Autres fonctionnalités métier | À faire (AL-48, AL-50, et le reste d'AL-49 : catalogue, candidatures, propositions) |

### Fonctionnalités à développer

| Domaine | Contenu |
|---|---|
| Utilisateurs | Inscription, confirmation d'email, mot de passe oublié, administration des comptes et des statuts |
| Alumni, étudiants, entreprises | Annuaire, profils, CV, expériences, promotions, recommandations |
| Offres d'emploi | Catalogue, candidatures, propositions (la publication et « Mes offres » côté entreprise sont faites) |
| Messagerie et notifications | Notifications, messages privés, groupes de discussion |
| Correspondances et statistiques | Matching offres et candidats, tableau de bord, rapport d'insertion, écart de compétences |
| Transverse | Composants communs, pages 403 et 404, toasts d'erreur, tests |

Les rôles associés à chaque fonctionnalité sont des propositions à confirmer avec l'équipe back.

### Offres d'emploi (espace entreprise) : ce qui est fait

Rôle concerné : `ENTREPRISE` (route protégée par `roleGuard`).

| Route | Page | Contenu |
|---|---|---|
| `/offres-emploi/mes-offres` | `pages/mes-offres.ts` | Tableau paginé (10 par page) des offres de l'entreprise : intitulé, type (Emploi/Stage), lieu, statut (badge Ouverte/Clôturée/Archivée), date de publication. États de chargement, vide et erreur gérés |
| `/offres-emploi/publier` | `pages/publier-offre.ts` | Formulaire réactif : intitulé, type, mode de travail, lieu, description, compétences requises (puces), durée en mois (visible uniquement pour un stage), fourchette salariale, date limite. Validation côté front, toast de succès et redirection vers « Mes offres » |

Les deux pages passent par `services/offres-entreprise.service.ts`, qui appelle le client généré `OffersService` (`searchOffers` filtré par `companyId`, et `createOffer`). Les messages d'erreur sont propres à chaque écran :

| Statut | Message affiché |
|---|---|
| 400 | Certaines informations sont invalides (publication) |
| 401 | Votre session a expiré, reconnectez-vous |
| 403 | Entreprise non encore validée |
| 404 | Entreprise introuvable |
| 0 | Serveur injoignable (réseau) |

**Tests** (`*.spec.ts` dans le même dossier) : affichage et libellés du tableau, pagination, états vide et chargement, validation du formulaire, durée réservée aux stages, redirection après publication, et un test par code d'erreur. Le service est testé avec `HttpTestingController` (URL, méthode, paramètres `companyId`, `page`, `size`, propagation des erreurs). Voir la section 3 pour lancer les tests.

## 11. Points ouverts

- Le rôle `ENTREPRISE` n'existe pas dans le `RoleName` généré depuis `user-service.yaml` (seulement `ALUMNI`, `ETUDIANT`, `ENSEIGNANT`, `ADMINISTRATEUR`). Il est géré côté frontend. À confirmer avec l'équipe back.
- Seuls les clients `utilisateurs`, `offres-emploi` et `notifications-messagerie` sont configurés dans `app.config.ts` (le dernier pour la cloche, présente dans toute la coquille). Les autres services restent à brancher.
- `OffresEntrepriseService` utilise un identifiant d'entreprise fixe (`ID_ENTREPRISE_MOCK`) en attendant de pouvoir lire l'id de l'entreprise connectée (session ou profil). À remplacer quand le back l'exposera.
- Les rôles des routes `offres-emploi/*` (`ENTREPRISE`) sont à confirmer avec l'équipe back.
- Le back doit renvoyer le même format d'erreur (`code`, `message`) pour que les messages s'affichent correctement.
- Le script `scripts/generate-api.js` appelé par `npm run api:generate` n'est pas dans le dépôt (les clients sont déjà générés et commités).
- Le back doit autoriser CORS pour `http://localhost:4200` pour les tests en local.

