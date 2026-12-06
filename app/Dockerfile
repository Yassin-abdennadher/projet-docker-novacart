# syntax=docker/dockerfile:1

# ---------- Étape 1 : installation des dépendances de production ----------
FROM node:20.18.1-alpine3.21 AS deps
WORKDIR /usr/src/app
# On copie d'abord uniquement les manifestes : le cache est conservé
# tant que les dépendances ne changent pas.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---------- Étape 2 : image finale, légère et non root ----------
FROM node:20.18.1-alpine3.21 AS runtime
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /usr/src/app
COPY --from=deps --chown=node:node /usr/src/app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src

# Utilisateur non root fourni par l'image officielle Node
USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
