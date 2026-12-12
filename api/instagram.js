const { auth, onlyPost, graph, isHttps } = require('./_lib');

const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = async (req, res) => {
  if (!onlyPost(req, res) || !auth(req, res)) return;
  try {
    const igId = process.env.IG_USER_ID;
    if (!igId) return res.status(500).json({ error: 'IG_USER_ID belum diatur di Vercel.' });
    const { action, type, image_url, caption } = req.body || {};

    if (action === 'whoami') {
      const j = await graph(igId, { params: { fields: 'username' } });
      return res.status(200).json({ username: j.username });
    }

    if (action === 'publish') {
      if (!isHttps(image_url)) return res.status(400).json({ error: 'Tautan gambar harus diawali https://' });
      if (type !== 'story' && type !== 'feed') return res.status(400).json({ error: 'Jenis posting tidak valid.' });

      const params = { image_url };
      if (type === 'story') params.media_type = 'STORIES';
      else params.caption = String(caption || '').slice(0, 2200);

      const container = await graph(`${igId}/media`, { method: 'POST', params });

      // Tunggu sampai Instagram selesai memproses gambar.
      for (let i = 0; i < 10; i++) {
        const s = await graph(container.id, { params: { fields: 'status_code' } });
        if (s.status_code === 'FINISHED') break;
        if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') {
          throw new Error('Instagram gagal memproses gambar (status ' + s.status_code + ').');
        }
        await sleep(2000);
      }

      const pub = await graph(`${igId}/media_publish`, { method: 'POST', params: { creation_id: container.id } });
      return res.status(200).json({ id: pub.id });
    }

    res.status(400).json({ error: 'Aksi tidak dikenal.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
