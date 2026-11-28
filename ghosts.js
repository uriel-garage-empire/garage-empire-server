'use strict';
// Friend ghosts: each player's best race time per car. Friends can read each other's times to race them as ghosts.
// Ghost races never pay prizes or wear cars. Times come from the player's browser, so they are for fun only.
const express = require('express');

module.exports = function createGhosts({ pool, requireAuth, gate }) {
  const router = express.Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(requireAuth, gate);
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const q = (sql, p) => pool.query(sql, p).then(r => r.rows);
  let ready = null;
  const init = () => ready || (ready = pool.query(`CREATE TABLE IF NOT EXISTS ghost_runs (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cid INT NOT NULL,
    total DOUBLE PRECISION NOT NULL,
    react INT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, cid)
  )`).catch(e => { ready = null; throw e; }));

  // Save a run. Keeps only the best (lowest) total per car.
  router.post('/run', wrap(async (req, res) => {
    await init();
    const b = req.body || {};
    const cid = Number(b.cid), total = Number(b.total), react = Math.round(Number(b.react));
    if (!Number.isInteger(cid) || cid < 0 || cid > 999) return res.status(400).json({ error: 'Bad car' });
    if (!Number.isFinite(total) || total < 4 || total > 60) return res.status(400).json({ error: 'Bad time' });
    if (!Number.isFinite(react) || react < 0 || react > 1500) return res.status(400).json({ error: 'Bad reaction' });
    await q(`INSERT INTO ghost_runs (user_id, cid, total, react) VALUES ($1,$2,$3,$4)
      ON CONFLICT (user_id, cid) DO UPDATE SET total = LEAST(ghost_runs.total, EXCLUDED.total),
        react = CASE WHEN EXCLUDED.total < ghost_runs.total THEN EXCLUDED.react ELSE ghost_runs.react END,
        updated_at = CASE WHEN EXCLUDED.total < ghost_runs.total THEN now() ELSE ghost_runs.updated_at END`,
      [req.user.id, cid, total, react]);
    res.json({ ok: true });
  }));

  // Best times of my accepted friends (not banned, not blocked either way).
  router.get('/friends', wrap(async (req, res) => {
    await init();
    const me = req.user.id;
    const fr = await q(`SELECT CASE WHEN user_a=$1 THEN user_b ELSE user_a END::text AS id FROM friendships
      WHERE status='accepted' AND (user_a=$1 OR user_b=$1)`, [me]);
    const bl = await q('SELECT blocker::text AS a, blocked::text AS b FROM blocks WHERE blocker=$1 OR blocked=$1', [me]);
    const out = new Set(bl.map(r => (r.a === String(me) ? r.b : r.a)));
    const ids = fr.map(r => r.id).filter(id => !out.has(id));
    if (!ids.length) return res.json({ ghosts: [] });
    const rows = await q(`SELECT u.username, g.cid, g.total, g.react FROM ghost_runs g JOIN users u ON u.id = g.user_id
      WHERE g.user_id = ANY($1::bigint[]) AND NOT u.banned ORDER BY g.total ASC LIMIT 150`, [ids]);
    res.json({ ghosts: rows.map(r => ({ user: r.username, cid: r.cid, total: Number(r.total), react: r.react })) });
  }));

  return router;
};
