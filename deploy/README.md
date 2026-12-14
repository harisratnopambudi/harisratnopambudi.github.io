# Deploy Kit — Haris DevLab

Satu perintah untuk menerbitkan template login page:
**zip → upload Google Drive → screenshot otomatis → tayang di katalog web.**

```
deploy starlink
```

Skrip ini jalan di **komputermu** (Windows). Dari sisi Claude, Supabase & Drive
diblokir jaringan, jadi penerbitan sesungguhnya dilakukan di sini.

---

## Struktur

```
repo/
├─ deploy.bat            ← perintah "deploy"
├─ deploy/
│   ├─ deploy.js         ← skrip utama
│   ├─ package.json
│   ├─ .env.example      ← salin jadi .env, isi rahasia (TIDAK di-commit)
│   └─ .gitignore
├─ starlink/             ← folder template (contoh)
│   ├─ login.html, config.js, ...
│   └─ product.json      ← data produk (lihat contoh-product.json)
└─ dist/                 ← hasil zip (otomatis)
```

Setiap folder template **wajib** punya `product.json`. Lihat `contoh-product.json`.

---

## Setup sekali (one-time)

### 1. Node.js
Sudah ada (situs ini pakai Vite). Cek: `node -v`.

### 2. Pasang dependency skrip
```
cd deploy
npm install
```
(Ini mengunduh Chromium untuk puppeteer, ~beberapa ratus MB. Sekali saja.)

### 3. Pasang & hubungkan rclone ke Google Drive
- Unduh rclone: https://rclone.org/downloads/ (taruh `rclone.exe` di PATH).
- Jalankan:
  ```
  rclone config
  ```
  - `n` (new remote) → nama: **harisdrive**
  - storage: **drive** (Google Drive)
  - client_id/secret: kosongkan (Enter)
  - scope: **1** (full access)
  - lanjut Enter sampai diminta login browser → pilih akun **harisdevlab@gmail.com**
  - `y` konfirmasi → `q` keluar.
- Tes: `rclone lsd harisdrive:` (harus muncul folder Drive-mu).

> Kalau nama remote bukan `harisdrive`, ubah `RCLONE_REMOTE` di `.env`.

### 4. Isi kredensial
```
copy deploy\.env.example deploy\.env
```
Buka `deploy/.env`, isi:
- `SUPABASE_KEY` → publishable key (sama dengan `.env` situs)
- `ADMIN_PASSWORD` → password login panel Admin-mu
(sisa field sudah terisi default yang benar)

### 5. (PENTING) Amankan repo
File `.env` situs ternyata **ikut ter-commit** — berisi kredensial yang jadi publik.
Hapus dari git & ganti key:
```
git rm --cached .env supabase_functions.sql
git commit -m "chore: stop tracking secrets"
```
Lalu di Supabase, pertimbangkan rotate anon/publishable key. `.env` deploy ini sudah
otomatis diabaikan git (ada di deploy/.gitignore).

---

## Pakai sehari-hari

1. Buat/siapkan folder template (mis. `starlink/`), lengkapi `product.json`.
2. Jalankan:
   ```
   deploy starlink
   ```
3. Tunggu — skrip akan:
   - mengemas ZIP (buang file meta/debug),
   - memotret tiap halaman (screenshot otomatis, tema asli),
   - menyiapkan **demo standalone** (login disimulasikan, tanpa MikroTik),
   - membuat **folder khusus produk** di Google Drive `HARISDEVLAB/JUAL/<slug>/` berisi:
     - `<slug>-HarisDevLab.zip`  (file jualan, link publik untuk pembeli)
     - `screenshot/`  (semua gambar web)
     - `demo/`  (file demo standalone)
     - `shopee/`  (kalau kamu taruh aset shopee di folder `<template>/shopee`)
   - meng-upload screenshot ke Supabase Storage (dipakai katalog web),
   - meng-host **demo** di Supabase Storage (tanpa GitHub) dan mengisi `demo_url` otomatis,
   - menyimpan/memperbarui produk di katalog (cocokkan berdasarkan `title`).
4. Selesai — Google Drive jadi arsip lengkap tiap produk, demo tayang, dan produk langsung muncul di https://harisdevlab.online.

> Demo di-host di Supabase Storage (bucket `product-images`, path `demo/<slug>/login.html`). Pastikan bucket itu Public. Kalau kamu sudah punya demo di domain sendiri, isi `demoUrl` di `product.json` — skrip akan pakai itu dan tidak menimpa.

> Jadi tiap kali bikin login page baru: semua file + gambar otomatis tersimpan rapi di Drive (per folder), dan webnya langsung terisi. Tinggal `deploy <slug>`.

Jika produk dengan `title` sama sudah ada, datanya **diperbarui** (bukan dobel).
Jadi aman dijalankan ulang untuk memperbaiki gambar/harga.

---

## Setelah ada yang beli
Tinggal buka panel Admin → **Email Sender** → pilih produk → Generate key → Send.
`zip_url` sudah terisi otomatis dari langkah deploy.

## Masalah umum
- **rclone: remote not found** → nama remote di `.env` beda dengan hasil `rclone config`.
- **Login admin gagal** → cek `ADMIN_EMAIL`/`ADMIN_PASSWORD` di `.env`.
- **Screenshot keblokir** → `config.js` template rusak (blok kredit terganggu).
- **Gambar tidak publik** → bucket `product-images` di Supabase harus public.
