# NovaCart — Conteneurisation avec Docker

Projet de fin de module : conteneurisation et déploiement automatisé de la plateforme e-commerce **NovaCart**
(Nginx + Node.js/Express + PostgreSQL + Redis) avec Docker et Docker Compose.

> Statut : la base du projet (arborescence, application, Dockerfile, `docker-compose.yml`) est en place.
> Les sections marquées **À compléter** sont prises en charge par les autres membres du groupe.

## 1. Architecture
Internet / navigateur
│ port 80
┌────────▼────────┐
│ proxy (Nginx) │ seul service publié
└────────┬────────┘
── réseau « public » ──────────────
┌────────▼────────┐
│ app (Node.js) │ Express, utilisateur non root
└───┬─────────┬───┘
── réseau « private » (internal : sans accès extérieur) ──
┌──────────▼──┐ ┌──▼───────────┐
│ db (Postgres│ │ cache (Redis)│
│ 15) + volume│ └──────────────┘
└─────────────┘



| Service | Rôle | Image | Réseaux |
|---|---|---|---|
| `proxy` | Reverse proxy, unique point d'entrée (80 → 8080) | `nginxinc/nginx-unprivileged:1.27.3-alpine3.20` | public |
| `app` | API Node.js (Express) | `node:20.18.1-alpine3.21` (build multi-étapes) | public, private |
| `db` | Base de données | `postgres:15.10-alpine3.21` | private |
| `cache` | Cache applicatif | `redis:7.4.1-alpine3.20` | private |

Routes de l'application :

| Route | Description |
|---|---|
| `GET /` | Page d'accueil |
| `GET /health` | État de l'application, de la base et du cache (200 ou 503) |
| `GET /items` | Lit les articles : cache Redis d'abord, sinon PostgreSQL |
| `POST /items` | Écrit un article en base (`{"name": "..."}`) et invalide le cache |
| `GET /visits` | Compteur de visites stocké dans Redis |

## 2. Prérequis

- Docker Engine ≥ 24
- Docker Compose ≥ 2 (commande `docker compose`)
- Git, un éditeur de texte et un terminal

## 3. Installation et utilisation

```bash
# 1. Cloner le projet
git clone https://github.com/Yassin-abdennadher/projet-docker-novacart.git
cd projet-docker-novacart

# 2. Configurer l'environnement (renseigner DB_PASSWORD dans .env)
cp .env.example .env

# 3. Lancer la pile
docker compose up -d --build
docker compose ps

# 4. Vérifier l'état de la pile et l'API
curl http://localhost/health

# 5. Lancer les vérifications fonctionnelles et de persistance
bash ./test.sh
Le script test.sh démarre la pile, vérifie l'API, le cache Redis et le compteur de visites,
crée un article de preuve, détruit puis recrée tous les conteneurs et vérifie que l'article est
toujours présent. Il arrête ensuite la pile en conservant le volume db_data. Le script requiert
Bash et curl.
Si PROXY_PORT n'est pas 80, indiquez l'URL correspondante, par exemple
BASE_URL=http://localhost:8080 bash ./test.sh.

Le résultat de l'exécution de test.sh et les étapes de démonstration orale sont consignés dans
docs/test-resultat.md. La sortie complète du test est conservée dans
docs/test-sortie.txt.

Pour arrêter les conteneurs en conservant les données :

bash
docker compose down
Pour supprimer aussi les données persistantes (action irréversible) :

bash
docker compose down --volumes
Supervision
Les quatre services ont un HEALTHCHECK. docker compose ps affiche leur état de santé ;
docker compose logs -f permet de suivre les journaux. Le script monitor.sh rafraîchit l'état
des conteneurs toutes les cinq secondes (arrêt avec Ctrl+C) :

bash
bash ./monitor.sh
Pour suivre un seul service : docker compose logs -f app (remplacer app par proxy, db ou cache).

4. Choix techniques
Images officielles à version précise, jamais latest (reproductibilité).

Build multi-étapes pour app : l'étape deps installe les dépendances de production, l'image finale
ne contient que node_modules et le code. Le package.json est copié avant le code pour profiter du cache de build.

Utilisateur non root : app tourne avec l'utilisateur node ; le proxy utilise l'image unprivileged de Nginx
(écoute sur 8080, publié sur le port 80 de l'hôte).

HEALTHCHECK sur app (/health), proxy, db (pg_isready) et cache (redis-cli ping).

depends_on avec condition: service_healthy : app attend db et cache, proxy attend app.

Deux réseaux : public (proxy ↔ app) et private (app ↔ db ↔ cache), ce dernier en internal: true
donc sans aucun accès depuis l'extérieur. Seul proxy publie un port.

Volume nommé db_data pour PostgreSQL : les données survivent à la suppression des conteneurs.

Configuration séparée du code : variables dans .env (ignoré par Git), modèle sans valeur dans .env.example ;
DB_PASSWORD est obligatoire (Compose refuse de démarrer sans).

Deux environnements par fichiers de surcharge :

dev (docker-compose.override.yml, chargé automatiquement) : code de app/src monté en volume,
node --watch (rechargement auto), ports de débogage publiés (app, db, cache, configurables via .env).
Le réseau private n'y est plus internal : Docker ne permet pas de publier de ports sur un réseau interne.

prod (docker-compose.prod.yml) : images figées (tags précis), restart: unless-stopped, limites CPU/mémoire
par service, aucun port publié sauf le proxy, réseau private interne conservé, proxy en système de fichiers
en lecture seule.

Secrets : en production le mot de passe de la base n'est plus une variable d'environnement. Il est fourni par un
secret Docker Compose (secrets.db_password, source : variable DB_PASSWORD du .env non versionné) monté dans
/run/secrets/db_password. PostgreSQL le lit via POSTGRES_PASSWORD_FILE, l'application via DB_PASSWORD_FILE.
Rien de sensible dans Git ni dans les images.

Vérification : docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app env | grep DB_
ne montre que DB_PASSWORD_FILE.

5. Arborescence

.
├── app/                   # API Node.js
│   ├── Dockerfile
│   ├── package.json / package-lock.json
│   └── src/ (server.js, config.js)
├── proxy/                 # Nginx
│   ├── Dockerfile
│   └── nginx.conf
├── docs/
├── docker-compose.yml            # base commune
├── docker-compose.override.yml   # développement
├── docker-compose.prod.yml       # production
├── .env.example
├── .gitignore / .dockerignore
├── monitor.sh             # supervision des états de santé Compose
├── test.sh                # vérifications API, cache et persistance
└── README.md
6. Répartition du travail
Membre	Contenu
Salim	Tâches 1 et 2, base de la tâche 3 : arborescence, application Node, Dockerfile app et proxy, docker-compose.yml
Yassin	Fin de la tâche 3 et tâche 4 : environnements dev / prod, limites de ressources, secrets Docker
Yassine	Tâches 5 et 6 : supervision, test.sh, preuve de persistance, finalisation du README
7. Difficultés rencontrées et solutions
Difficulté	Solution
L'application peut démarrer avant que PostgreSQL ou Redis accepte les connexions.	Contrôles de santé Compose, dépendances service_healthy et reconnexion avec tentatives dans l'application.
Les données PostgreSQL disparaissent si elles restent dans le système de fichiers éphémère d'un conteneur.	Volume nommé db_data, vérifié par test.sh après destruction et recréation de toute la pile.
Une panne d'un service peut être difficile à repérer.	HEALTHCHECK sur chaque service, docker compose ps et suivi des journaux avec docker compose logs -f.
8. Sources
Documentation Docker, Docker Compose et bonnes pratiques Dockerfile : https://docs.docker.com

Documentation Nginx : https://nginx.org/en/docs/

Image nginxinc/nginx-unprivileged (Docker Hub), utilisée telle quelle ; seul nginx.conf est de nous.



Ensuite, dans le terminal :

```bash
git add README.md
git commit -m "README: documente les environnements dev/prod et la gestion des secrets"
git pull --rebase origin master
git push origin master