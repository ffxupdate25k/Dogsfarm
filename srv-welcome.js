// Builds a safe Telegram HTML welcome message and inserts configured custom emojis.
// Admins can put {1}, {2}, {3}... in the welcome text and provide matching custom emoji IDs.
function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseEmojiIds(raw) {
  return String(raw || '').split(/[,\s]+/).map(s => s.trim()).filter(Boolean).slice(0, 50);
}

function buildWelcomeHtml(text, rawIds, user = {}) {
  const ids = parseEmojiIds(rawIds);
  let html = escapeHtml(text)
    .replace(/\{firstname\}/gi, escapeHtml(user.first_name || 'User'))
    .replace(/\{lastname\}/gi, escapeHtml(user.last_name || ''))
    .replace(/\{fullname\}/gi, escapeHtml(((user.first_name||'') + ' ' + (user.last_name||'')).trim() || 'User'))
    .replace(/\{username\}/gi, escapeHtml(user.username ? '@'+user.username : 'No username'))
    .replace(/\{userid\}/gi, String(user.id || ''));
  ids.forEach((id, i) => {
    const n = i + 1;
    // The inner emoji is a normal fallback character; Telegram replaces it with the custom emoji entity.
    const tag = `<tg-emoji emoji-id="${id}">⭐</tg-emoji>`;
    html = html.split(`{${n}}`).join(tag);
  });
  return html;
}

module.exports = { buildWelcomeHtml, parseEmojiIds };

async function sendWelcome(from) {
  const { pool, getSettings } = require('./srv-db');
  const { PUBLIC_URL } = require('./srv-config');
  const tgApi = require('./srv-telegram');
  const claim = await pool.query('UPDATE users SET bot_blocked=FALSE, bot_welcome_sent_at=now() WHERE id=$1 AND bot_welcome_sent_at IS NULL RETURNING id', [from.id]);
  if (!claim.rowCount) return;
  const s = await getSettings();
  const extra = { parse_mode: 'HTML', ...(PUBLIC_URL ? { reply_markup: { inline_keyboard: [[{ text: 'Open Dogs Farm', web_app: { url: PUBLIC_URL } }]] } } : {}) };
  const text = buildWelcomeHtml(s.welcome_text, s.welcome_emoji_ids, from);
  try {
    if (s.welcome_photo_url) await tgApi.sendPhoto(from.id, s.welcome_photo_url, text, extra);
    else await tgApi.sendMessage(from.id, text, extra);
  } catch (e) {
    await pool.query('UPDATE users SET bot_welcome_sent_at=NULL WHERE id=$1', [from.id]);
    console.error('Welcome message:', e.message);
  }
}
module.exports.sendWelcome = sendWelcome;
