# AI Team Builder Digital Marketing

Halaman statis (`index.html`) dengan backend Vercel Functions di folder `api/`.
Tidak bergantung pada claude.ai.

| Endpoint | Fungsi |
|---|---|
| `/api/generate` | Memanggil Anthropic API untuk tiap anggota tim |
| `/api/instagram` | Posting Story/Feed lewat Instagram Graph API |
| `/api/meta-ads` | Membuat draf kampanye (PAUSED) dan membaca performa 7 hari |

Semua endpoint wajib header `x-app-password` yang cocok dengan `APP_PASSWORD`.

## Environment variables (Vercel > Settings > Environment Variables)

Lihat `.env.example`. Wajib: `APP_PASSWORD`, `ANTHROPIC_API_KEY`.
Untuk Instagram: `META_ACCESS_TOKEN`, `IG_USER_ID`.
Untuk Meta Ads: `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`, dan `META_PAGE_ID` (untuk membuat iklan).

Setelah menambah atau mengubah variabel, lakukan Redeploy agar berlaku.

## Keamanan

- Jangan simpan token di `index.html` atau di GitHub.
- Kampanye dibuat berstatus PAUSED. Aktifkan manual di Ads Manager setelah dicek.
