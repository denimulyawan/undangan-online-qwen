# 💰 CatatanKu — Aplikasi Pencatatan Keuangan

Aplikasi pencatatan keuangan pribadi dengan dashboard, riwayat transaksi, filter,
edit/hapus, dan ekspor CSV. Tersedia dalam **2 versi**:

---

## 1) Versi Statis — untuk Vercel (pratinjau UI) ✅

File utama: `index.html`, `app.js`, `data.json`, `static/style.css`

- Tidak butuh server/backend — murni HTML + CSS + JavaScript.
- Data disimpan di **localStorage browser** (transaksi yang kamu tambah tetap tersimpan setelah refresh).
- Saat pertama dibuka, otomatis dimuat 12 transaksi contoh dari `data.json` supaya UI langsung terisi.
- Routing halaman memakai hash (`#/dashboard`, `#/riwayat`).

### Deploy ke Vercel

**Opsi A — lewat website (paling mudah):**
1. Push folder ini ke repo GitHub.
2. Buka https://vercel.com/new → import repo tersebut.
3. Framework preset: **Other** (tidak perlu build command), lalu **Deploy**. Selesai — Vercel otomatis melayani `index.html` di `/`.

**Opsi B — lewat CLI:**
```bash
npm i -g vercel
vercel --prod        # login dulu jika diminta
```

> Catatan: deploy dari sandbox ini tidak bisa dilakukan otomatis karena
> memerlukan kredensial akun Vercel milikmu (`vercel login`).

### Uji lokal
```bash
python3 -m http.server 5000
# buka http://localhost:5000
```
atau cukup double-klik `index.html`.

---

## 2) Versi Flask + SQLite (versi asli, data di server)

```bash
pip install flask
python app.py
# buka http://localhost:5000
```

## Fitur
- Dashboard: saldo total, pemasukan/pengeluaran per periode, selisih bulan
- Grafik batang pengeluaran per kategori
- Tambah / edit / hapus transaksi (kategori dinamis sesuai jenis)
- Riwayat dengan filter: pencarian, jenis, kategori, bulan
- Ekspor CSV
- Hapus semua data

## Struktur File
```
index.html          ← halaman utama versi statis (untuk Vercel)
app.js              ← logika frontend versi statis
data.json           ← transaksi contoh awal
vercel.json         ← konfigurasi routing Vercel
static/style.css    ← styling (dipakai kedua versi)
app.py              ← aplikasi Flask + SQLite (versi server)
templates/          ← template Jinja (dashboard, riwayat, edit)
```
