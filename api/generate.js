const { auth, onlyPost } = require('./_lib');

module.exports = async (req, res) => {
  if (!onlyPost(req, res) || !auth(req, res)) return;

  try {
    const { prompt, images = [] } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 40000) {
      return res.status(400).json({ error: 'Prompt tidak valid.' });
    }
    if (!Array.isArray(images) || images.length > 4) {
      return res.status(400).json({ error: 'Maksimal 4 gambar.' });
    }

    const provider = (process.env.LLM_PROVIDER || '').toLowerCase().trim();

    let text = '';
    let truncated = false;

    // ========== 1. ANTHROPIC (Claude) ==========
    // Aktif jika LLM_PROVIDER=anthropic ATAU hanya ANTHROPIC_API_KEY yang di-set
    if (
      provider === 'anthropic' ||
      (!provider && process.env.ANTHROPIC_API_KEY) ||
      (provider === '' && process.env.ANTHROPIC_API_KEY)
    ) {
      const key = process.env.ANTHROPIC_API_KEY;
      if (!key) {
        return res.status(500).json({ error: 'ANTHROPIC_API_KEY belum diatur di Vercel.' });
      }

      const content = [
        ...images.map((d) => ({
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
          model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
          max_tokens: 1500,
          messages: [{ role: 'user', content }],
        }),
      });

      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        return res
          .status(502)
          .json({ error: (j.error && j.error.message) || `Anthropic HTTP ${r.status}` });
      }

      text = (j.content || [])
        .filter((c) => c.type === 'text')
        .map((c) => c.text)
        .join('');
      truncated = j.stop_reason === 'max_tokens';
    }

    // ========== 2. GEMINI ==========
    else if (
      provider === 'gemini' ||
      provider === 'google' ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY
    ) {
      const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
      if (!key) {
        return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Vercel.' });
      }

      const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

      const parts = [{ text: prompt }];
      for (const d of images) {
        parts.push({
          inline_data: {
            mime_type: 'image/jpeg',
            data: String(d),
          },
        });
      }

      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              maxOutputTokens: 1500,
            },
          }),
        }
      );

      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        return res.status(502).json({
          error: (j.error && j.error.message) || `Gemini HTTP ${r.status}`,
        });
      }

      const candidate = j.candidates && j.candidates[0];
      text =
        (candidate &&
          candidate.content &&
          candidate.content.parts &&
          candidate.content.parts.map((p) => p.text).join('')) ||
        '';
      truncated = candidate && candidate.finishReason === 'MAX_TOKENS';
    }

    // ========== 3. GROK (xAI) ==========
    else if (provider === 'grok' || provider === 'xai' || process.env.XAI_API_KEY) {
      const key = process.env.XAI_API_KEY;
      if (!key) {
        return res.status(500).json({ error: 'XAI_API_KEY belum diatur di Vercel.' });
      }

      const model = process.env.XAI_MODEL || 'grok-4';

      // xAI API (OpenAI-compatible). Image support still limited, so we send text for now.
      const messages = [{ role: 'user', content: prompt }];

      const r = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 1500,
        }),
      });

      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        return res.status(502).json({
          error: (j.error && j.error.message) || `xAI HTTP ${r.status}`,
        });
      }

      text =
        (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) ||
        '';
      truncated = j.choices && j.choices[0] && j.choices[0].finish_reason === 'length';
    }

    // ========== Tidak ada provider ==========
    else {
      return res.status(500).json({
        error:
          'Tidak ada provider AI yang dikonfigurasi. Set LLM_PROVIDER=anthropic|gemini|grok atau salah satu API key (ANTHROPIC_API_KEY / GEMINI_API_KEY / XAI_API_KEY).',
      });
    }

    res.status(200).json({ text, truncated });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
