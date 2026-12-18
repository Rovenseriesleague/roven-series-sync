# Roven Series - Vercel Sync Console

Deployment preflight untuk Roven Hub yang sudah ada. Bukan pengganti dashboard, database atau live sync. Data contoh sintetis, registry 13 club berdasarkan konfigurasi Roven sebelumnya.

## Deploy (GitHub pribadi, Vercel Hobby)
1. Buka https://github.com/new dan buat repository PRIVATE bernama roven-series-sync. Buat repository dengan README (atau gunakan upload existing files jika repo kosong).
2. Extract ZIP. Upload **isi folder**, yaitu api, lib, public, test, package.json, vercel.json, .gitignore, README.md, lewat Add file → Upload files. Pastikan file package.json dan vercel.json di root repo. Commit.
3. Login Vercel dengan GitHub pribadi (Hobby, untuk personal/noncommercial). Add New → Project → Import repository. Jika repo tidak terlihat, atur akses GitHub integration hanya untuk repo ini. Framework Preset: Other; biarkan konfigurasi vercel.json; Deploy.
4. Buka URL deployment. Klik Cek backend. Harus HTTP 200 dengan writes:0.
5. Generate kunci di console dan copy. Di Vercel Project → Settings → Environment Variables buat ROVEN_PROBE_KEY dengan nilai tadi. Gunakan production, simpan sebagai secret jika tersedia, redeploy. Simpan kunci di password manager, jangan commit atau kirim lewat chat.
6. Masukkan kunci yang sama dan klik Tes data contoh. Hasil yang diharapkan: 1 match unik, 2 player records, 1 duplicate, writes: 0. Jangan mengimpor sample.
7. Kirim URL deployment dan ringkasan hasil test (jangan kirim kunci).

## Batas dan next step
- EA API sebelumnya mengembalikan HTTP 403. Paket ini sengaja tidak melakukan request ke EA, tidak melakukan scraping/retry untuk mengatasi penolakan, tidak memiliki scheduler aktif dan tidak menyimpan/mengirim data. Setelah sumber data yang diizinkan tersedia, sambungkan endpoint dan jadwal.
- Jika ada export pertandingan JSON yang diperoleh dengan izin, gunakan fitur validasi file. Format: array match atau object {matches:[...]}; matchId, timestamp unix detik, clubs dengan 2 club ID terdaftar dan goals, players per club/player ID. Hasil JSON terstandar dapat diunduh untuk ditinjau sebelum impor ke Hub. Tidak ada approval otomatis, termasuk friendly di luar jadwal resmi.
- Seluruh data kompetisi yang sudah ada tidak berubah; tidak ada token Hub atau data player asli di repo. Frontend console bersifat umum, validasi file membutuhkan kunci. Gunakan hanya data yang boleh diproses. Jangan upload data sensitif atau secrets ke GitHub.
- Test lokal: npm test. Tidak memerlukan package lain.
- Catatan biaya: Vercel Hobby gratis untuk pemakaian personal/noncommercial dalam batas kuota. Scheduler belum dipasang. Periksa batas fitur dan kapasitas berdasarkan dokumentasi saat akan mengaktifkannya.
- Docs: https://vercel.com/docs/deployments ; https://vercel.com/docs/functions/runtimes/node-js ; https://vercel.com/docs/plans/hobby
