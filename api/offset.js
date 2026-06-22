// ============================================================
// /api/offset.js
//
// Serverless function for the shared cut-off speed offset.
// Uses the official Redis client (node-redis) against the
// KV_REDIS_URL environment variable provided by the Vercel
// "Redis - Official Redis for Vercel" integration.
//
// Endpoints:
//   GET  /api/offset          → { offset: 0.5, updated_at: "..." }
//   POST /api/offset {value}  → writes and returns the new value
// ============================================================

import { createClient } from 'redis';

const KEY_OFFSET = 'turbine:cutoff_offset';
const KEY_UPDATED = 'turbine:cutoff_offset_updated_at';

const MIN_OFFSET = -10;
const MAX_OFFSET = 10;

// Singleton client — reused across warm invocations
let client = null;
async function getClient() {
  if (client && client.isOpen) return client;
  const url = process.env.KV_REDIS_URL || process.env.REDIS_URL;
  if (!url) throw new Error('KV_REDIS_URL env var not set');
  client = createClient({ url });
  client.on('error', (err) => console.error('[redis] error', err));
  await client.connect();
  return client;
}

export default async function handler(req, res) {
  // Permissive CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const redis = await getClient();

    if (req.method === 'GET') {
      const [rawOffset, updatedAt] = await Promise.all([
        redis.get(KEY_OFFSET),
        redis.get(KEY_UPDATED)
      ]);
      const offset = rawOffset !== null ? parseFloat(rawOffset) : 0;
      return res.status(200).json({
        ok: true,
        offset: isFinite(offset) ? offset : 0,
        updated_at: updatedAt || null
      });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const raw = body.value;
      const value = typeof raw === 'number' ? raw : parseFloat(raw);

      if (!isFinite(value)) {
        return res.status(400).json({ ok: false, error: 'value must be a number' });
      }
      if (value < MIN_OFFSET || value > MAX_OFFSET) {
        return res.status(400).json({
          ok: false,
          error: `value must be between ${MIN_OFFSET} and ${MAX_OFFSET}`
        });
      }

      const rounded = Math.round(value * 10) / 10;  // snap to 0.1 m/s
      const now = new Date().toISOString();
      await Promise.all([
        redis.set(KEY_OFFSET, String(rounded)),
        redis.set(KEY_UPDATED, now)
      ]);

      return res.status(200).json({
        ok: true,
        offset: rounded,
        updated_at: now
      });
    }

    return res.status(405).json({ ok: false, error: 'method not allowed' });

  } catch (err) {
    console.error('[/api/offset] error:', err);
    return res.status(500).json({ ok: false, error: err.message || 'internal error' });
  }
}