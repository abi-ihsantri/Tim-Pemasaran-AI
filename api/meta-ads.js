const { auth, onlyPost, graph, isHttps } = require('./_lib');

const OBJECTIVES = {
  traffic: { objective: 'OUTCOME_TRAFFIC', goal: 'LINK_CLICKS' },
  awareness: { objective: 'OUTCOME_AWARENESS', goal: 'REACH' },
};

module.exports = async (req, res) => {
  if (!onlyPost(req, res) || !auth(req, res)) return;
  const made = {}; // id yang sudah terbuat, supaya bisa dilaporkan jika langkah berikutnya gagal
  try {
    const raw = process.env.META_AD_ACCOUNT_ID;
    if (!raw) return res.status(500).json({ error: 'META_AD_ACCOUNT_ID belum diatur di Vercel.' });
    const acct = 'act_' + String(raw).replace(/^act_/, '');
    const b = req.body || {};

    if (b.action === 'insights') {
      const j = await graph(`${acct}/insights`, {
        params: {
          level: 'campaign',
          date_preset: 'last_7d',
          fields: 'campaign_name,spend,impressions,clicks,ctr,cpc',
          limit: '25',
        },
      });
      return res.status(200).json({ rows: j.data || [] });
    }

    if (b.action === 'create') {
      const o = OBJECTIVES[b.objective];
      const budget = Number(b.dailyBudget);
      const countries = Array.isArray(b.countries) ? b.countries.map(c => String(c).toUpperCase()) : [];
      const ageMin = Number(b.ageMin) || 18;
      const ageMax = Number(b.ageMax) || 45;

      if (!o) return res.status(400).json({ error: 'Objective tidak valid.' });
      if (!b.name || String(b.name).length > 100) return res.status(400).json({ error: 'Nama kampanye wajib diisi (maks 100 karakter).' });
      if (!Number.isInteger(budget) || budget <= 0) return res.status(400).json({ error: 'Budget harian harus bilangan bulat positif.' });
      if (!isHttps(b.link)) return res.status(400).json({ error: 'Tautan tujuan harus diawali https://' });
      if (!countries.length || countries.some(c => !/^[A-Z]{2}$/.test(c))) return res.status(400).json({ error: 'Kode negara tidak valid (contoh: ID).' });
      if (ageMin < 18 || ageMax > 65 || ageMin > ageMax) return res.status(400).json({ error: 'Rentang usia tidak valid (18-65).' });

      // Semua objek dibuat dalam status PAUSED. Tidak ada iklan yang tayang atau memakai budget sebelum Anda mengaktifkannya di Ads Manager.
      const camp = await graph(`${acct}/campaigns`, {
        method: 'POST',
        params: { name: b.name, objective: o.objective, status: 'PAUSED', special_ad_categories: [] },
      });
      made.campaign_id = camp.id;

      const adset = await graph(`${acct}/adsets`, {
        method: 'POST',
        params: {
          name: `${b.name} - Ad Set`,
          campaign_id: camp.id,
          daily_budget: String(budget),
          billing_event: 'IMPRESSIONS',
          optimization_goal: o.goal,
          bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
          targeting: {
            geo_locations: { countries },
            age_min: ageMin,
            age_max: ageMax,
            targeting_automation: { advantage_audience: 0 },
          },
          status: 'PAUSED',
        },
      });
      made.adset_id = adset.id;

      const pageId = process.env.META_PAGE_ID;
      if (b.imageUrl && pageId) {
        if (!isHttps(b.imageUrl)) throw new Error('Tautan gambar iklan harus diawali https://');
        const creative = await graph(`${acct}/adcreatives`, {
          method: 'POST',
          params: {
            name: `${b.name} - Creative`,
            object_story_spec: {
              page_id: pageId,
              link_data: {
                link: b.link,
                message: String(b.message || '').slice(0, 2000),
                name: String(b.headline || '').slice(0, 100),
                picture: b.imageUrl,
                call_to_action: { type: 'LEARN_MORE', value: { link: b.link } },
              },
            },
          },
        });
        made.creative_id = creative.id;

        const ad = await graph(`${acct}/ads`, {
          method: 'POST',
          params: { name: `${b.name} - Ad`, adset_id: adset.id, creative: { creative_id: creative.id }, status: 'PAUSED' },
        });
        made.ad_id = ad.id;
      }

      return res.status(200).json({ made, note: pageId && b.imageUrl ? 'Kampanye, ad set, dan iklan dibuat dalam status PAUSED.' : 'Kampanye dan ad set dibuat dalam status PAUSED (iklan tidak dibuat karena gambar atau META_PAGE_ID kosong).' });
    }

    res.status(400).json({ error: 'Aksi tidak dikenal.' });
  } catch (e) {
    res.status(500).json({ error: e.message, made });
  }
};
