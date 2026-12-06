'use strict';
const fs = require('fs');

// Lit un secret : d'abord le fichier (Docker secret), sinon la variable d'environnement.
function readSecret(name, fallback = '') {
  const file = process.env[`${name}_FILE`];
  if (file) {
    try {
      return fs.readFileSync(file, 'utf8').trim();
    } catch (err) {
      console.error(`Impossible de lire le secret ${file}: ${err.message}`);
    }
  }
  return process.env[name] || fallback;
}

module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),
  db: {
    host: process.env.DB_HOST || 'db',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'novacart',
    database: process.env.DB_NAME || 'novacart',
    password: readSecret('DB_PASSWORD'),
  },
  redisUrl: `redis://${process.env.CACHE_HOST || 'cache'}:${process.env.CACHE_PORT || '6379'}`,
  cacheTtl: parseInt(process.env.CACHE_TTL || '30', 10),
};
