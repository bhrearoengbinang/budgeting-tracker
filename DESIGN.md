# GajianFlow — Aturan Baku Layout & Sistem Desain Fintech (`DESIGN.md`)

Dokumen ini menjadi acuan wajib untuk setiap perubahan tampilan di `index.html`, `styles.css`, dan `app.js` agar seluruh layout konsisten, rapi, dan setara produk fintech komersial (referensi: **Mercury**, **Copilot Money**, **Monarch Money**, **Wise**, **Linear**).

## 1. Hirarki Data & Prinsip Warna ("Color Means State")
- **Satu angka utama (Verdict Metric)**: Kartu utama (`Verdict Hero Card`) wajib menonjolkan satu angka penentu keputusan harian (`Sisa anggaran belanja`, `30px–36px` tabular) dengan simbol `Rp` lebih ringan, diikuti bar laju waktu (`Today Pace Marker`) dan 3 metrik aksi di dalam tray (`Jatah Aman / Hari`, `Menuju Gajian`, `Pemasukan`).
- ** Permukaan tenang, warna bermakna**: Permukaan kartu menggunakan ramp netral graphite-slate (`--surface`, `--surface-subtle`) dengan garis batas tipis (`--border`) dan specular highlight halus (`--card-highlight`). Jangan menumpuk kartu dengan warna latar hijau/merah penuh; warna semantik hanya dipakai pada angka status, indikator laju, ikon kategori, dan badge status.
- **Floating Command Bar selaras tema**: Bar pencatatan cepat di bawah menggunakan permukaan gelap terangkat (`#17212b`) pada mode gelap dan putih terangkat pada mode terang — tidak boleh memakai kapsul putih menyilaukan di atas tema gelap.

## 2. Skala Spasi & Grid (Kelipatan 4px)
- Gunakan spasi konsisten: `4px`, `6px`, `8px`, `10px`, `12px`, `14px`, `16px`, `18px`, `20px`, `24px`, `28px`.
- Jarak antar kartu utama: `14px` (mobile) dan `18px` (desktop `>= 768px`).
- Padding kartu: `16px–20px` (mobile) dan `20px–24px` (desktop).

## 3. Aturan Kontrol 1 Baris (Single-Line Controls)
- **Semua tombol (`.btn`), badge (`.badge`), dan pill akun WAJIB `white-space: nowrap`** — dilarang memecah label tombol menjadi 2 baris.
- **Semua ikon, SVG, dan status dot WAJIB `flex-shrink: 0`** dengan `width` dan `height` eksplisit agar tidak pernah gepeng.
- Teks dinamis (nama akun, dompet, kategori, deskripsi) wajib dibungkus kontainer `min-width: 0` dengan truncation yang rapi.

## 4. Header, Unified Period Bar & Navigasi
- Baris atas (`.brand-row`) hanya memuat identitas aplikasi + status sinkronisasi di kiri dan kontrol utilitas seragam tinggi `32px` di kanan.
- Navigasi siklus dan hitung mundur gajian digabung dalam satu **Unified Period Bar** (`.period-bar`) agar tidak ada tumpukan kotak tanggal ganda di atas angka utama.
- Navigasi desktop (`.desktop-tabs`) menggunakan segmented pill rail; navigasi bawah mobile (`.mobile-nav`) menggunakan bar kaca buram 5 kolom dengan indikator aktif yang bersih.

## 5. Halaman Login & Showcase Produk (`#auth-gate`)
- Menampilkan topbar dengan pengalih tema Terang/Gelap langsung di halaman depan.
- Menggunakan layout split asimetris: headline jelas tanpa label *uppercase eyebrow*, jendela **Live Product Preview** dengan angka Rupiah tabular nyata dan format tanggal `dd/mm/yyyy`, serta kartu autentikasi Google yang bersih dan terpercaya.

## 6. Format Tanggal, Angka & Radius Bersarang
- Semua tanggal wajib berformat **`dd/mm/yyyy`** (dan timestamp `dd/mm/yyyy HH:mm`).
- Semua angka mata uang, persentase, dan tanggal wajib memakai class `.tabular` (`font-variant-numeric: tabular-nums`).
- Radius bersarang konsisten: Kartu utama `18px–20px` → Tray dalam `12px–13px` → Tombol & input `8px–10px` → Pill status `999px`.
