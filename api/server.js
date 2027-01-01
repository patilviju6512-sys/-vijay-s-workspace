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

    CREATE TABLE IF NOT EXISTS payments (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider_order_id TEXT UNIQUE NOT NULL,
      provider_payment_id TEXT,
      amount_paise INTEGER NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'created',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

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

const aiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false });
app.post('/api/ai/chat', auth, aiLimiter, async (req,res) => {
  const message = String(req.body.message || '').trim();
  const tool = String(req.body.tool || 'AI Chat').slice(0,60);
  if (!message || message.length > 6000) return res.status(400).json({ error:'Message must be between 1 and 6000 characters.' });
  const used = await pool.query("SELECT COUNT(*)::int AS n FROM usage_events WHERE user_id=$1 AND created_at >= date_trunc('day', NOW())", [req.user.id]);
  const dailyLimit = req.user.plan === 'pro' ? 500 : 20;
  if (used.rows[0].n >= dailyLimit) return res.status(429).json({ error:'Daily free usage limit reached. Please try again tomorrow.' });

  // Free demo mode: exercises the authenticated chat route without calling a paid AI API.
  if (process.env.DEMO_MODE === 'true' || !process.env.OPENAI_API_KEY) {
    const reply = [
      'DEMO MODE — This is a sample response, not a live AI-generated answer.',
      '',
      'Your message was received by Webora:',
      message.slice(0, 500),
      '',
      'The chat interface, API connection, sign-in, and daily usage tracking are being tested. Live AI answers are disabled in free demo mode.'
    ].join('\\n');
    await pool.query('INSERT INTO usage_events(user_id,tool) VALUES($1,$2)', [req.user.id,tool]);
    return res.json({ reply, demo:true });
  }

  const system = tool === 'Writing Assistant'
    ? 'You are Webora Writing Assistant. Help create clear, original, useful writing. Ask for missing context when necessary.'
    : 'You are Webora AI, a helpful and accurate assistant. Be clear, safe, and concise.';
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method:'POST',
      headers:{ Authorization:'Bearer '+process.env.OPENAI_API_KEY, 'Content-Type':'application/json' },
      body:JSON.stringify({ model:process.env.OPENAI_MODEL || 'gpt-4.1-mini', messages:[{role:'system',content:system},{role:'user',content:message}], max_tokens:1200 })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error:data.error?.message || 'AI provider request failed.' });
    await pool.query('INSERT INTO usage_events(user_id,tool) VALUES($1,$2)', [req.user.id,tool]);
    res.json({ reply:data.choices?.[0]?.message?.content || 'No response returned.' });
  } catch (e) { console.error('AI request failed',e); res.status(502).json({ error:'AI service is temporarily unavailable.' }); }
});

app.get('/api/billing/config', (_req,res) => res.json({ enabled:!!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.WEBORA_PRO_PRICE_PAISE), keyId:process.env.RAZORPAY_KEY_ID || null }));
app.post('/api/billing/order', auth, async (req,res) => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET || !process.env.WEBORA_PRO_PRICE_PAISE)
    return res.status(503).json({ error:'Payments are not configured yet. A verified merchant account is required.' });
  const amount = Number(process.env.WEBORA_PRO_PRICE_PAISE);
  if (!Number.isInteger(amount) || amount < 100) return res.status(500).json({ error:'Invalid Pro plan price configuration.' });
  try {
    const authHeader = Buffer.from(process.env.RAZORPAY_KEY_ID+':'+process.env.RAZORPAY_KEY_SECRET).toString('base64');
    const rr = await fetch('https://api.razorpay.com/v1/orders', { method:'POST', headers:{Authorization:'Basic '+authHeader,'Content-Type':'application/json'}, body:JSON.stringify({amount,currency:'INR',receipt:'webora_'+req.user.id+'_'+Date.now(),notes:{user_id:String(req.user.id),plan:'pro'}}) });
    const order = await rr.json();
    if (!rr.ok) return res.status(502).json({ error:order.error?.description || 'Could not create payment order.' });
    await pool.query('INSERT INTO payments(user_id,provider_order_id,amount_paise) VALUES($1,$2,$3)',[req.user.id,order.id,amount]);
    res.json({ orderId:order.id, amount:order.amount, currency:order.currency, keyId:process.env.RAZORPAY_KEY_ID });
  } catch { res.status(502).json({ error:'Payment provider unavailable.' }); }
});
app.post('/api/billing/verify', auth, async (req,res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !process.env.RAZORPAY_KEY_SECRET) return res.status(400).json({ error:'Payment verification data is incomplete.' });
  const expected = (await import('node:crypto')).createHmac('sha256',process.env.RAZORPAY_KEY_SECRET).update(razorpay_order_id+'|'+razorpay_payment_id).digest('hex');
  const a=Buffer.from(expected), b=Buffer.from(String(razorpay_signature));
  if (a.length!==b.length || !(await import('node:crypto')).timingSafeEqual(a,b)) return res.status(400).json({ error:'Payment signature verification failed.' });
  const result=await pool.query("UPDATE payments SET provider_payment_id=$1,status='paid' WHERE provider_order_id=$2 AND user_id=$3 AND status='created' RETURNING id",[razorpay_payment_id,razorpay_order_id,req.user.id]);
  if (!result.rowCount) return res.status(409).json({ error:'Order not found or already processed.' });
  await pool.query("UPDATE users SET plan='pro' WHERE id=$1",[req.user.id]);
  res.json({ ok:true, plan:'pro' });
});

app.use((err,_req,res,_next) => { console.error(err); res.status(500).json({ error:'Unexpected server error.' }); });

initDb().then(() => app.listen(port,'0.0.0.0',() => console.log('Webora API listening on',port)))
  .catch(err => { console.error('Database initialization failed',err); process.exit(1); });
