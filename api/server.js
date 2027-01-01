import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 10000);
const required = ['DATABASE_URL', 'JWT_SECRET'];
for (const key of required) if (!process.env[key]) console.error('Missing required environment variable:', key);
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) process.exit(1);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
});
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: (process.env.CORS_ORIGIN || 'https://webora-ai.onrender.com').split(',').map(x => x.trim()), credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL,
      email VARCHAR(254) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
      plan VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS usage_events (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
      tool VARCHAR(60) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS usage_events_user_created_idx ON usage_events(user_id, created_at DESC);
  `);
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const existing = await pool.query('SELECT id FROM users WHERE email=$1', [email]);
    if (!existing.rowCount) {
      const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
      await pool.query('INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4)', ['Webora Admin', email, hash, 'admin']);
      console.log('Initial admin account created');
    }
  }
}
const sign = user => jwt.sign({ sub: String(user.id), role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d', issuer: 'webora-api' });
async function auth(req,res,next) {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i,'');
    if (!token) return res.status(401).json({ error: 'Sign in required' });
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: 'webora-api' });
    const result = await pool.query('SELECT id,name,email,role,plan,created_at FROM users WHERE id=$1', [payload.sub]);
    if (!result.rowCount) return res.status(401).json({ error: 'Account not found' });
    req.user = result.rows[0]; next();
  } catch { res.status(401).json({ error: 'Session expired. Please sign in again.' }); }
}
const adminOnly = (req,res,next) => req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Admin access required' });

app.get('/health', async (_req,res) => {
  try { await pool.query('SELECT 1'); res.json({ ok:true, service:'webora-api', database:'connected' }); }
  catch { res.status(503).json({ ok:false, database:'unavailable' }); }
});
app.post('/api/auth/register', async (req,res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (name.length < 2 || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || password.length > 128)
      return res.status(400).json({ error:'Enter a valid name and email; password must be 10–128 characters.' });
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email,role,plan,created_at', [name,email,hash]);
    const user = result.rows[0];
    res.status(201).json({ token:sign(user), user });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error:'An account with this email already exists.' });
    res.status(500).json({ error:'Could not create account.' });
  }
});
app.post('/api/auth/login', async (req,res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const result = await pool.query('SELECT id,name,email,password_hash,role,plan,created_at FROM users WHERE email=$1', [email]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password,user.password_hash))) return res.status(401).json({ error:'Email or password is incorrect.' });
  delete user.password_hash;
  res.json({ token:sign(user), user });
});
app.get('/api/me', auth, (req,res) => res.json({ user:req.user }));
app.post('/api/usage', auth, async (req,res) => {
  const tool = String(req.body.tool || '').slice(0,60);
  if (!tool) return res.status(400).json({ error:'Tool is required.' });
  await pool.query('INSERT INTO usage_events(user_id,tool) VALUES($1,$2)', [req.user.id,tool]);
  res.status(201).json({ ok:true });
});
app.get('/api/admin/overview', auth, adminOnly, async (_req,res) => {
  const [users, recent, usage] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE role=\'admin\')::int AS admins, COUNT(*) FILTER (WHERE plan=\'pro\')::int AS pro FROM users'),
    pool.query('SELECT id,name,email,role,plan,created_at FROM users ORDER BY created_at DESC LIMIT 20'),
    pool.query('SELECT COUNT(*)::int AS total FROM usage_events WHERE created_at > NOW() - INTERVAL \'30 days\'')
  ]);
  res.json({ stats:users.rows[0], recentUsers:recent.rows, usageLast30Days:usage.rows[0].total });
});
app.use((err,_req,res,_next) => { console.error(err); res.status(500).json({ error:'Unexpected server error.' }); });

initDb().then(() => app.listen(port,'0.0.0.0',() => console.log('Webora API listening on',port)))
  .catch(err => { console.error('Database initialization failed',err); process.exit(1); });
