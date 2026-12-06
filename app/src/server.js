'use strict';
const express = require('express');
const { Pool } = require('pg');
const { createClient } = require('redis');
const config = require('./config');

const app = express();
app.use(express.json());

const pool = new Pool(config.db);
const cache = createClient({ url: config.redisUrl });
cache.on('error', (err) => console.error('Redis:', err.message));

const ITEMS_KEY = 'items:all';

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
}

// Page d'accueil
app.get('/', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>NovaCart</title>
<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:4rem auto;padding:0 1rem}
code{background:#eee;padding:2px 6px;border-radius:4px}</style></head>
<body><h1>NovaCart</h1>
<p>Plateforme e-commerce conteneurisée (Nginx, Node.js, PostgreSQL, Redis).</p>
<ul>
<li><code>GET /health</code> : état de l'application, de la base et du cache</li>
<li><code>GET /items</code> : liste des articles (lecture via le cache Redis)</li>
<li><code>POST /items</code> {"name": "..."} : ajoute un article en base</li>
<li><code>GET /visits</code> : compteur de visites (Redis)</li>
</ul></body></html>`);
});

// Santé : vérifie la base et le cache
app.get('/health', async (_req, res) => {
  const status = { app: 'ok', db: 'ko', cache: 'ko' };
  try { await pool.query('SELECT 1'); status.db = 'ok'; } catch (_) { /* ko */ }
  try { await cache.ping(); status.cache = 'ok'; } catch (_) { /* ko */ }
  const healthy = status.db === 'ok' && status.cache === 'ok';
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', ...status });
});

// Lecture : cache d'abord, base ensuite (cache-aside)
app.get('/items', async (_req, res, next) => {
  try {
    const cached = await cache.get(ITEMS_KEY);
    if (cached) return res.json({ source: 'cache', items: JSON.parse(cached) });
    const { rows } = await pool.query('SELECT id, name, created_at FROM items ORDER BY id');
    await cache.set(ITEMS_KEY, JSON.stringify(rows), { EX: config.cacheTtl });
    res.json({ source: 'db', items: rows });
  } catch (err) { next(err); }
});

// Écriture : base, puis invalidation du cache
app.post('/items', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 200) return res.status(400).json({ error: 'champ "name" requis (1 à 200 caractères)' });
    const { rows } = await pool.query('INSERT INTO items (name) VALUES ($1) RETURNING id, name, created_at', [name]);
    await cache.del(ITEMS_KEY);
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// Compteur Redis
app.get('/visits', async (_req, res, next) => {
  try { res.json({ visits: await cache.incr('visits') }); } catch (err) { next(err); }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'erreur interne' });
});

async function connectWithRetry(label, fn, tries = 20) {
  for (let i = 1; i <= tries; i++) {
    try { await fn(); console.log(`${label} connecté`); return; }
    catch (err) {
      console.error(`${label} indisponible (${i}/${tries}): ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(`${label} injoignable`);
}

async function main() {
  await connectWithRetry('Redis', () => cache.connect());
  await connectWithRetry('PostgreSQL', initDb);
  const server = app.listen(config.port, () => console.log(`NovaCart écoute sur le port ${config.port}`));
  const stop = () => server.close(async () => { await pool.end(); await cache.quit(); process.exit(0); });
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((err) => { console.error(err); process.exit(1); });
