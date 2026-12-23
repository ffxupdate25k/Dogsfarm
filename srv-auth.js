const { BOT_TOKEN, ADMIN_IDS } = require('./srv-config');
const { pool, getSettings } = require('./srv-db');
const crypto = require('crypto');
const { verifyInitData } = require('./srv-initdata');
const svc = require('./srv-services');
const { HttpError, wrap } = require('./srv-errors');

const parseRef = (p) => {
  const m = /^ref_?(\d{1,15})$/.exec(p || '');
  return m ? Number(m[1]) : null;
};

// Every API call carries "Authorization: tma <initData>". We verify it, then load (or create) the user.
const requireAuth = wrap(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('tma ')) throw new HttpError(401, 'Open this app from Telegram.');
  const data = verifyInitData(header.slice(4), BOT_TOKEN);
  if (!data || !data.user || !data.user.id) throw new HttpError(401, 'Session expired. Close the app and open it again.');
  req.user = await svc.registerUser(data.user, parseRef(data.start_param));
  if (!req.user.app_opened_at) await pool.query('UPDATE users SET app_opened_at=now() WHERE id=$1', [req.user.id]);
  const adminRow = await pool.query('SELECT 1 FROM admin_users WHERE user_id = $1 LIMIT 1', [req.user.id]);
  req.isAdmin = ADMIN_IDS.includes(Number(req.user.id)) || adminRow.rowCount > 0;
  if (!req.isAdmin && !req.user.banned && !req.user.ip_hash && !req.user.ip_exempt && (await getSettings()).ip_check_enabled) {
    const ip = req.get('cf-connecting-ip') || String(req.get('x-forwarded-for') || '').split(',')[0].trim() || req.socket.remoteAddress;
    const hash = crypto.createHmac('sha256', BOT_TOKEN).update(String(ip)).digest('hex');
    await pool.query('INSERT INTO ip_accounts (ip_hash,user_id) VALUES ($1,$2) ON CONFLICT (ip_hash) DO NOTHING', [hash, req.user.id]);
    const owner = await pool.query('SELECT user_id FROM ip_accounts WHERE ip_hash=$1', [hash]);
    req.user.banned = String(owner.rows[0].user_id) !== String(req.user.id);
    await pool.query('UPDATE users SET ip_hash=$1, banned=$2 WHERE id=$3', [hash, req.user.banned, req.user.id]);
  }
  if (req.user.banned && !req.isAdmin) throw new HttpError(403, 'Your Dogs Farm account has been banned. Contact support.');
  next();
});

// Blocks everything except the gate itself until the user is in every required channel.
// Admins are exempt so a channel mistake can never lock them out of the panel.
const requireGate = wrap(async (req, res, next) => {
  if (req.isAdmin) return next();
  const g = await svc.checkGate(req.user.id);
  if (!g.passed) throw new HttpError(403, 'Join the required channels to continue.', { gate: true });
  next();
});

function requireAdmin(req, res, next) {
  if (!req.isAdmin) return next(new HttpError(403, 'Admins only.'));
  next();
}

module.exports = { requireAuth, requireGate, requireAdmin };
