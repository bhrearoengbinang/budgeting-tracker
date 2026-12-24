# GajianFlow PWA — Budgeting Siklus Gajian 25 & Mutasi myBCA

Aplikasi web progresif (**PWA**) yang berjalan **100% offline** di Android maupun desktop tanpa ketergantungan server atau CDN eksternal.

## Struktur File
- `index.html` — Halaman utama aplikasi (dengan bottom navigation bar khusus layar HP).
- `styles.css` — Tema Terang & Gelap (otomatis mengikuti tema HP, bisa diubah manual).
- `app.js` — Mesin siklus gajian tgl 25 (bisa diatur manual per bulan), fitur Dompet & Rekening + transfer antar dompet, manajemen anggaran & realisasi, chatbot pencatatan cepat, sinkronisasi Google Sheets, serta parser mutasi rekening myBCA.
- `manifest.webmanifest` — Konfigurasi instalasi aplikasi Android (`display: standalone`).
- `sw.js` — Service Worker untuk menyimpan seluruh aset agar bisa dibuka tanpa internet.
- `icons/` — Ikon aplikasi PNG (`192x192`, `512x512`, maskable, dan favicon).

## Cara Memasang di HP Android (Gratis dalam 2 Menit)

Agar Chrome Android memunculkan opsi **Install App / Tambahkan ke Layar Utama**, file PWA perlu diakses lewat **HTTPS** (gratis):

### Opsi A — Netlify Drop (Paling Cepat, Tanpa Akun Git)
1. Buka [https://app.netlify.com/drop](https://app.netlify.com/drop) dari browser laptop.
2. Tarik (drag & drop) folder `gajianflow-pwa` (atau file `.zip`-nya) ke halaman tersebut.
3. Anda langsung mendapat link HTTPS (misal `https://gajianflow-xxxx.netlify.app`).
4. Buka link tersebut di **Google Chrome HP Android** → ketuk tombol **Pasang Aplikasi** (atau menu **⋮ → Install app / Tambahkan ke layar utama**).

### Opsi B — GitHub Pages / Cloudflare Pages
1. Upload isi folder `gajianflow-pwa` ke repository GitHub Anda.
2. Aktifkan **Settings → Pages → Deploy from branch (`main`)**.
3. Buka URL `https://<username>.github.io/<nama-repo>/` di Chrome Android lalu pilih **Install App**.

## Privasi & Penyimpanan Data
- Semua data anggaran dan hasil impor mutasi myBCA disimpan **100% di penyimpanan lokal HP (`localStorage`)** dan tidak dikirim ke server mana pun.
- Gunakan tombol **Unduh Backup (.JSON)** di tab **Jadwal** secara berkala agar data tetap aman saat ganti HP.
