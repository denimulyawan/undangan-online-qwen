# 💰 CatatanKu — Aplikasi Pencatatan Keuangan

Aplikasi web sederhana untuk mencatat pemasukan & pengeluaran harian, dibangun dengan **Flask + SQLite** (tanpa dependensi berat, tampilan responsif).

## Fitur

- 📊 **Dashboard** — saldo total, ringkasan pemasukan/pengeluaran per bulan, grafik batang pengeluaran per kategori, dan daftar transaksi terbaru.
- ➕ **Tambah transaksi** lewat modal — pilih jenis (pemasukan/pengeluaran), kategori, nominal, tanggal, dan deskripsi.
- 📋 **Riwayat transaksi** dengan filter: pencarian teks, jenis, kategori, dan bulan; lengkap dengan subtotal hasil filter.
- ✏️ **Edit & hapus** transaksi individual, serta tombol **hapus semua data**.
- 📤 **Ekspor CSV** seluruh transaksi.
- ✅ Validasi input di sisi server (nominal > 0, tanggal valid, kategori wajib).
- 💾 Data disimpan otomatis di file `keuangan.db` (SQLite) di folder proyek.

## Cara Menjalankan

```bash
pip install flask
python app.py
```

Lalu buka browser ke **http://localhost:5000**.

## Struktur Proyek

```
app.py               # Aplikasi Flask (routes, database, validasi)
templates/
  base.html          # Layout utama + modal tambah transaksi
  dashboard.html     # Halaman dashboard/ringkasan
  riwayat.html       # Halaman riwayat + filter
  edit.html          # Halaman edit transaksi
static/
  style.css          # Gaya aplikasi (responsif)
keuangan.db          # Database SQLite (dibuat otomatis)
```

## Skema Database

Tabel `transaksi`:

| Kolom       | Tipe    | Keterangan                    |
|-------------|---------|-------------------------------|
| id          | INTEGER | Primary key auto-increment    |
| jenis       | TEXT    | `pemasukan` / `pengeluaran`   |
| kategori    | TEXT    | Gaji, Makanan & Minuman, dll. |
| deskripsi   | TEXT    | Catatan opsional              |
| jumlah      | REAL    | Nominal (> 0)                 |
| tanggal     | TEXT    | Format `YYYY-MM-DD`           |
| dibuat_pada | TEXT    | Timestamp pembuatan otomatis  |

## Catatan Pengembangan

- Ganti `app.secret_key` di `app.py` dengan nilai acak sebelum dipakai di produksi.
- Jalankan dengan `debug=False` dan gunakan WSGI server (mis. gunicorn) untuk produksi. 
