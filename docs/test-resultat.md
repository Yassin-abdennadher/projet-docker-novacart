# Preuve de persistance

**Date :** 7 décembre 2026

**Commande exécutée :** `./test.sh` depuis Bash dans WSL

La sortie console complète est conservée dans [test-sortie.txt](test-sortie.txt).

Le script a démarré la pile, vérifié l'API et Redis, créé un article, supprimé les conteneurs,
puis recréé tous les services sans supprimer le volume PostgreSQL. Il a retrouvé l'article après
la recréation et a arrêté la pile en conservant le volume nommé.

Article utilisé comme preuve : `persistance-test-1796641911-2322`.

Extrait du résultat observé :

```text
{"status":"ok","app":"ok","db":"ok","cache":"ok"}
==> Suppression des conteneurs (le volume nommé est conservé)
==> Recréation de toute la pile
✔ Container novacart-cache-1 Healthy
✔ Container novacart-db-1    Healthy
✔ Container novacart-app-1   Healthy
✔ Container novacart-proxy-1 Started
SUCCÈS : API, cache Redis, compteur et persistance PostgreSQL vérifiés.
La pile a été arrêtée ; le volume PostgreSQL est conservé.
Article de preuve conservé en base : persistance-test-1796641911-2322
```

## Démonstration orale

Depuis un terminal Bash à la racine du dépôt, présenter les étapes suivantes :

1. Démarrer la pile et montrer les états de santé :

   ```bash
   docker compose up -d --build
   docker compose ps
   curl -sS http://localhost/health
   ```

2. Créer un article avec un nom unique et vérifier qu'il apparaît :

   ```bash
   ITEM="preuve-$(date +%s)"
   curl -sS -H 'Content-Type: application/json' \
     -d "{\"name\":\"$ITEM\"}" http://localhost/items
   curl -sS http://localhost/items | grep "$ITEM"
   ```

3. Supprimer les conteneurs sans supprimer le volume, puis recréer la pile :

   ```bash
   docker compose down
   docker compose up -d
   ```

4. Attendre que `docker compose ps` affiche les services sains, puis montrer que le même article
   existe toujours :

   ```bash
   curl -sS http://localhost/health
   curl -sS http://localhost/items | grep "$ITEM"
   ```

5. Arrêter la démonstration en conservant les données :

   ```bash
   docker compose down
   ```

Ne pas utiliser `docker compose down --volumes` pendant cette démonstration : cette option
supprime le volume PostgreSQL et les données qu'il contient. Pour la preuve écrite demandée,
lancer aussi `bash ./test.sh` et capturer son message final de succès.
