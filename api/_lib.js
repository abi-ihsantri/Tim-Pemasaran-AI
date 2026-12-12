const crypto = require('crypto');

// Semua endpoint dilindungi password agar orang lain tidak bisa memakai kuota AI atau akun iklan Anda.
function auth(req, res) {
  const need = process.env.APP_PASSWORD;
  if (!need) {
    res.status(500).json({ error: 'APP_PASSWORD belum diatur di Vercel (Settings > Environment Variables).' });
    return false;
  }
  const got = String(req.headers['x-app-password'] || '');
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update(need).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Password salah.' });
    return false;
  }
  return true;
}

function onlyPost(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Gunakan metode POST.' });
    return false;
  }
  return true;
}

// Panggilan ke Meta Graph API. Token dikirim lewat header, tidak pernah lewat URL.
async function graph(path, { method = 'GET', params = {} } = {}) {
  const token = process.env.META_ACCESS_TOKEN;
  if (!token) throw new Error('META_ACCESS_TOKEN belum diatur di Vercel.');
  const version = process.env.META_GRAPH_VERSION || 'v23.0';
  const url = new URL(`https://graph.facebook.com/${version}/${path}`);
  const enc = v => (typeof v === 'string' ? v : JSON.stringify(v));
  const opt = { method, headers: { Authorization: `Bearer ${token}` } };
  if (method === 'GET') {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, enc(v));
  } else {
    const form = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) form.set(k, enc(v));
    opt.body = form;
  }
  const r = await fetch(url, opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error((j.error && j.error.message) || `Meta HTTP ${r.status}`);
  return j;
}

const isHttps = u => typeof u === 'string' && /^https:\/\/\S+$/.test(u);

module.exports = { auth, onlyPost, graph, isHttps };
