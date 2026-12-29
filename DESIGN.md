# GajianFlow — Aturan Baku Layout & UI (`DESIGN.md`)

Dokumen ini menjadi acuan wajib untuk setiap perubahan tampilan di `index.html`, `styles.css`, dan `app.js` agar seluruh layout konsisten, rapi, dan bebas overflow di layar HP (mulai `360px`) maupun desktop.

## 1. Skala Spasi & Grid (Kelipatan 4px / 8px)
- Gunakan spasi konsisten: `4px`, `6px`, `8px`, `12px`, `14px`, `16px`, `20px`, `24px`.
- Jarak antar kartu utama: `14px` (mobile) dan `20px` (desktop `>= 768px`).
- Padding kartu utama: `14px 16px` (mobile) dan `18px 20px` (desktop).

## 2. Aturan Kontrol 1 Baris (Single-Line Controls)
- **Semua tombol (`.btn`), badge (`.badge`), dan pill akun WAJIB `white-space: nowrap`** — dilarang memecah label tombol menjadi 2 baris.
- **Semua ikon, SVG, dan status dot WAJIB `flex-shrink: 0`** dengan `width` dan `height` eksplisit agar tidak pernah gepeng/lonjong.
- Jika teks dinamis (nama akun, kategori, deskripsi) bisa panjang, bungkus dengan `min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap`.

## 3. Header & Toolbar Atas
- Semua kontrol di `.header-actions-inline` wajib memiliki tinggi seragam (`32px`) dan `align-items: center`.
- `.brand-title-row` wajib `flex-wrap: nowrap` agar judul aplikasi dan badge status tetap sejajar.
- Tombol akun di header hanya menampilkan status dot + nama depan (pill `border-radius: 999px`). Informasi detail (email lengkap, badge `Admin`, tombol keluar) diletakkan di modal **Pengaturan**, bukan dipaksa masuk ke tombol header.
- Pada layar sempit (`<= 460px`), tombol sekunder seperti **Sync** otomatis tampil sebagai ikon `32×32` agar baris header tetap lega dan tidak menabrak judul.

## 4. Nol Overflow Horizontal & Safe Area
- Kontainer flex/grid yang memuat teks wajib memiliki `min-width: 0`.
- Seluruh halaman harus bebas scroll horizontal pada viewport `360px`–`430px`.
- Padding bawah `.app-shell` wajib menyisakan ruang untuk bottom bar + `env(safe-area-inset-bottom, 0px)`.

## 5. Tipografi, Angka & Hierarki
- Semua angka mata uang, persentase, dan tanggal wajib memakai class `.tabular` (`font-variant-numeric: tabular-nums`).
- Hindari kata berulang pada label dinamis (contoh: gunakan `"pada Siklus Des–Jan"`, bukan `"siklus Siklus Des–Jan"`).
- Maksimal 3 tingkat hierarki visual dalam 1 kartu: **Angka utama (Hero)** → **Judul bagian** → **Metadata muted**.

## 6. Radius & Komponen Seragam
- Kartu & modal: `16px`–`20px`
- Tombol standar & input: `10px`
- Pill akun & badge status: `999px`
- Target sentuh minimum: `32px` untuk toolbar kompak, `40px`+ untuk tombol aksi utama dan navigasi bawah.
