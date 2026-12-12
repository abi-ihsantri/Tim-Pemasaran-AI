const { auth, onlyPost } = require('./_lib');

module.exports = async (req, res) => {
  if (!onlyPost(req, res) || !auth(req, res)) return;
  try {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return res.status(500).json({ error: 'ANTHROPIC_API_KEY belum diatur di Vercel.' });

    const { prompt, images = [] } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 40000) {
      return res.status(400).json({ error: 'Prompt tidak valid.' });
    }
    if (!Array.isArray(images) || images.length > 4) {
      return res.status(400).json({ error: 'Maksimal 4 gambar.' });
    }

    const content = [
      ...images.map(d => ({
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data: String(d) },
      })),
      { type: 'text', text: prompt },
    ];

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 1500,
        messages: [{ role: 'user', content }],
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      return res.status(502).json({ error: (j.error && j.error.message) || `Anthropic HTTP ${r.status}` });
    }
    const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    res.status(200).json({ text, truncated: j.stop_reason === 'max_tokens' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
