# NovaCart — Conteneurisation avec Docker

Projet de fin de module : conteneurisation et déploiement automatisé de la plateforme e-commerce **NovaCart**
(Nginx + Node.js/Express + PostgreSQL + Redis) avec Docker et Docker Compose.

> Statut : la base du projet (arborescence, application, Dockerfile, `docker-compose.yml`) est en place.
> Les sections marquées **À compléter** sont prises en charge par les autres membres du groupe.

## 1. Architecture

```
                 Internet / navigateur
                          │  port 80
                 ┌────────▼────────┐
                 │  proxy (Nginx)  │   seul service publié
                 └────────┬────────┘
        ── réseau « public » ──────────────
                 ┌────────▼────────┐
                 │  app (Node.js)  │   Express, utilisateur non root
                 └───┬─────────┬───┘
        ── réseau « private » (internal : sans accès extérieur) ──
          ┌──────────▼──┐   ┌──▼───────────┐
          │ db (Postgres│   │ cache (Redis)│
          │  15) + volume│  └──────────────┘
          └─────────────┘
```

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

# 4. Vérifier
curl http://localhost/health
```

> Les commandes pour les environnements **développement / production**, le script `./test.sh`
> et l'arrêt/nettoyage seront documentés ici : **À compléter** (voir §6).

## 4. Choix techniques (base)

- **Images officielles à version précise**, jamais `latest` (reproductibilité).
- **Build multi-étapes** pour `app` : l'étape `deps` installe les dépendances de production, l'image finale
  ne contient que `node_modules` et le code. Le `package.json` est copié avant le code pour profiter du cache de build.
- **Utilisateur non root** : `app` tourne avec l'utilisateur `node` ; le proxy utilise l'image *unprivileged* de Nginx
  (écoute sur 8080, publié sur le port 80 de l'hôte).
- **HEALTHCHECK** sur `app` (`/health`), `proxy`, `db` (`pg_isready`) et `cache` (`redis-cli ping`).
- **`depends_on` avec `condition: service_healthy`** : `app` attend `db` et `cache`, `proxy` attend `app`.
- **Deux réseaux** : `public` (proxy ↔ app) et `private` (app ↔ db ↔ cache), ce dernier en `internal: true`
  donc sans aucun accès depuis l'extérieur. Seul `proxy` publie un port.
- **Volume nommé** `db_data` pour PostgreSQL : les données survivent à la suppression des conteneurs.
- **Configuration séparée du code** : variables dans `.env` (ignoré par Git), modèle sans valeur dans `.env.example` ;
  `DB_PASSWORD` est obligatoire (Compose refuse de démarrer sans).

## 5. Arborescence

```
.
├── app/                   # API Node.js
│   ├── Dockerfile
│   ├── package.json / package-lock.json
│   └── src/ (server.js, config.js)
├── proxy/                 # Nginx
│   ├── Dockerfile
│   └── nginx.conf
├── docs/
├── docker-compose.yml     # base commune
├── docker-compose.override.yml   # développement      (à venir)
├── docker-compose.prod.yml       # production          (à venir)
├── .env.example
├── .gitignore / .dockerignore
└── README.md
```

## 6. Répartition du travail

| Membre | Contenu |
|---|---|
| Salim | Tâches 1 et 2, base de la tâche 3 : arborescence, application Node, Dockerfile `app` et `proxy`, `docker-compose.yml` |
| Yassin | Fin de la tâche 3 et tâche 4 : environnements dev / prod, limites de ressources, secrets Docker |
| Yassine | Tâches 5 et 6 : supervision, `test.sh`, preuve de persistance, finalisation du README |

## 7. Difficultés rencontrées et solutions

*À compléter par le groupe.*

## 8. Sources

- Documentation Docker, Docker Compose et bonnes pratiques Dockerfile : https://docs.docker.com
- Documentation Nginx : https://nginx.org/en/docs/
- Image `nginxinc/nginx-unprivileged` (Docker Hub), utilisée telle quelle ; seul `nginx.conf` est de nous.
