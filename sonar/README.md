# SonarQube : configuration partagée

Même organisation que dans `uasz-alumni-backend` (dossier `sonar/`). Tout est versionné ici : un `git pull` donne à chacun la même configuration.

| Fichier | Rôle |
|---|---|
| `docker-compose.yml` | SonarQube Community + PostgreSQL en local, **la même instance que le backend** |
| `sonar.properties` | Sources, exclusions et chemin de la couverture |
| `sonar.sh` | Commande unique (up, init, scan, down...) |
| `.sonar-token` | Token personnel généré par `init` (**ignoré par git**) |

Prérequis : Docker Desktop pour l'instance locale, Node et `npm ci` déjà lancé. Ni Java ni scanner à installer : `sonar.sh` utilise `npx @sonar/scan`, qui télécharge le moteur d'analyse. Sous Windows, lancer les commandes depuis Git Bash (ou `bash sonar/sonar.sh ...`).

## Démarrage

```bash
git pull
./sonar/sonar.sh up       # 1 à 2 min au premier lancement (ne fait rien si l'instance du backend tourne déjà)
./sonar/sonar.sh init     # une seule fois : mot de passe admin + token
./sonar/sonar.sh scan     # tests Vitest + couverture + analyse
./sonar/sonar.sh open     # http://localhost:9000
```

Le projet apparaît sous la clé `alumni-uasz_alumni-frontend`, à côté des 5 services du backend.

`up` et `down` pilotent le même projet Docker Compose (`alumni-sonar`) depuis les deux dépôts. `reset` supprime donc aussi les analyses locales du backend.

## Modifier la configuration pour toute l'équipe

Éditer `sonar/sonar.properties`, committer, pousser. Les autres récupèrent le changement au prochain `git pull`.

## SonarCloud (analyse de chaque PR dans la CI)

Le workflow `.github/workflows/sonar.yml` analyse chaque PR et chaque poussée sur `develop`/`main` sur SonarCloud, dans l'organisation `uasz-2024-2025` déjà utilisée par le backend. La clé du projet est `uasz-2024-2025_alumni-frontend`. Le job échoue si la quality gate échoue.

Mise en place, une seule fois :

1. Le projet est créé automatiquement par le workflow (`sonar.sh cloud-init`, sans effet s'il existe déjà). À la main :

   ```bash
   export SONAR_HOST_URL=https://sonarcloud.io SONAR_ORGANIZATION=uasz-2024-2025 SONAR_TOKEN=<token>
   ./sonar/sonar.sh cloud-init
   ```

2. Dans le projet SonarCloud, choisir la *New Code Definition* « Reference branch : develop » (ou « Previous version »). Sans ce réglage, la quality gate ne sait pas quel code est nouveau.
3. Dans GitHub (*Settings > Secrets and variables > Actions*) : variables `SONAR_HOST_URL` = `https://sonarcloud.io` et `SONAR_ORGANIZATION` = `uasz-2024-2025`, secret `SONAR_TOKEN`. Le workflow s'active alors tout seul.
4. Une fois le check vert sur develop, ajouter « Qualité (SonarCloud) » aux checks obligatoires du ruleset de develop/main.

Pour analyser sa branche sur SonarCloud depuis son poste, exporter les mêmes variables puis lancer `./sonar/sonar.sh scan`.

## Couverture de tests

`scan` lance `ng test --watch=false --coverage` : le builder Angular produit `coverage/alumni-frontend/lcov.info` (réglage `coverageReporters` d'`angular.json`), que Sonar lit. Pour réutiliser un rapport déjà produit : `SONAR_SKIP_TESTS=true ./sonar/sonar.sh scan`.

Le client généré (`src/app/api/generes`) et les environnements sont exclus de l'analyse ; les routes, `main.ts` et `app.config.ts` sont exclus de la couverture.

## Lire les résultats

- **Bugs, Vulnerabilities, Security Hotspots, Code Smells** : problèmes détectés.
- **Coverage** : part du code exécutée par les tests.
- **Duplications** : code copié-collé.
- **Quality Gate** : verdict global, calculé sur le nouveau code.

## Dépannage

- **Le conteneur redémarre en boucle** : `wsl -d docker-desktop sysctl -w vm.max_map_count=262144` (Windows) ou `sudo sysctl -w vm.max_map_count=262144` (Linux).
- **Mot de passe admin déjà changé** (ancienne instance lancée à la main) : exporter `SONAR_ADMIN_PASSWORD`, ou `./sonar/sonar.sh reset`.
- **Port 9000 occupé** : `SONAR_PORT=9001 ./sonar/sonar.sh up` (réutiliser la même variable pour `init` et `scan`).
- **Ancien conteneur `sonarqube` créé avec `docker run`** : `docker rm -f sonarqube`, puis `./sonar/sonar.sh up`.
