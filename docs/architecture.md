# Architecture NovaCart

Voir le schéma et le tableau des services dans le [README](../README.md#1-architecture).

Flux d'une requête : navigateur → `proxy:80` → `app:3000` → (`cache:6379` puis, si absent, `db:5432`).
Le réseau `private` est `internal` : ni `db` ni `cache` ne peuvent joindre l'extérieur ni être joints depuis l'hôte.
