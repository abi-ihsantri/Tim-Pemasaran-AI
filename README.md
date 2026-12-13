# AI Team Builder Digital Marketing

Halaman statis (`index.html`) dengan backend Vercel Functions di folder `api/`.
Tidak bergantung pada claude.ai.

| Endpoint | Fungsi |
|---|---|
| `/api/generate` | Memanggil LLM (Anthropic / Gemini / Grok) untuk tiap anggota tim |
| `/api/instagram` | Posting Story/Feed lewat Instagram Graph API |
| `/api/meta-ads` | Membuat draf kampanye (PAUSED) dan membaca performa 7 hari |

Semua endpoint wajib header `x-app-password` yang cocok dengan `APP_PASSWORD`.

## Multi-Provider AI

Aplikasi ini mendukung **3 provider** LLM:

| Provider | Environment Variable | Status | Catatan |
|---|---|---|---|
| **Anthropic (Claude)** | `ANTHROPIC_API_KEY` + `LLM_PROVIDER=anthropic` | Berbayar | Versi original |
| **Google Gemini** | `GEMINI_API_KEY` + `LLM_PROVIDER=gemini` | **Gratis** | Direkomendasikan untuk hemat biaya |
| **xAI Grok** | `XAI_API_KEY` + `LLM_PROVIDER=grok` | Berbayar | Perlu top-up di console.x.ai |

Cukup set **satu** provider saja di Environment Variables Vercel.

### Cara deploy 3 versi berbeda

1. Buat 3 project di Vercel dari repository yang sama.
2. Di masing-masing project, set environment variables berbeda:

**Project Claude (original)**  
```
APP_PASSWORD=...
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

**Project Gemini (gratis)**  
```
APP_PASSWORD=...
LLM_PROVIDER=gemini
GEMINI_API_KEY=AIza...
```

**Project Grok**  
```
APP_PASSWORD=...
LLM_PROVIDER=grok
XAI_API_KEY=xai-...
```

3. Redeploy setelah mengubah environment variables.

## Environment variables (Vercel > Settings > Environment Variables)

Lihat `.env.example` untuk daftar lengkap.

Wajib:
- `APP_PASSWORD`
- Salah satu API key AI (`ANTHROPIC_API_KEY` / `GEMINI_API_KEY` / `XAI_API_KEY`)

Opsional Meta:
- `META_ACCESS_TOKEN`, `IG_USER_ID` (Instagram)
- `META_AD_ACCOUNT_ID`, `META_PAGE_ID` (Meta Ads)

Setelah menambah atau mengubah variabel, lakukan **Redeploy** agar berlaku.

## Keamanan

- Jangan simpan token di `index.html` atau di GitHub.
- Kampanye dibuat berstatus PAUSED. Aktifkan manual di Ads Manager setelah dicek.
