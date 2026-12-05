"""
Aplikasi Pencatatan Keuangan (Catatan Keuangan Pribadi)
Dibangun dengan Flask + SQLite.

Fitur:
- Dashboard ringkasan saldo, total pemasukan & pengeluaran bulan ini
- Catat transaksi (pemasukan/pengeluaran) dengan kategori & tanggal
- Riwayat transaksi dengan filter (kategori, jenis, bulan, pencarian)
- Edit & hapus transaksi
- Hapus semua data
- Ekspor data ke CSV
"""

import csv
import io
import os
import sqlite3
from datetime import datetime

from flask import (
    Flask,
    abort,
    flash,
    redirect,
    render_template,
    request,
    url_for,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "keuangan.db")

app = Flask(__name__)
app.secret_key = "ganti-dengan-secret-key-yang-acak"

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------

KATEGORI_PEMASUKAN = ["Gaji", "Bonus", "Investasi", "Hadiah", "Lainnya"]
KATEGORI_PENGELUARAN = [
    "Makanan & Minuman",
    "Transportasi",
    "Belanja",
    "Tagihan & Utilitas",
    "Hiburan",
    "Kesehatan",
    "Pendidikan",
    "Cicilan/Utang",
    "Lainnya",
]


def get_db():
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    return db


def init_db():
    db = get_db()
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS transaksi (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            jenis TEXT NOT NULL CHECK (jenis IN ('pemasukan', 'pengeluaran')),
            kategori TEXT NOT NULL,
            deskripsi TEXT DEFAULT '',
            jumlah REAL NOT NULL CHECK (jumlah > 0),
            tanggal TEXT NOT NULL, -- format YYYY-MM-DD
            dibuat_pada TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
        CREATE INDEX IF NOT EXISTS idx_transaksi_tanggal ON transaksi(tanggal);
        CREATE INDEX IF NOT EXISTS idx_transaksi_jenis ON transaksi(jenis);
        """
    )
    db.commit()
    db.close()


init_db()

# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------


def rupiah(nilai):
    """Format angka menjadi Rupiah, mis. 1500000 -> Rp 1.500.000"""
    try:
        return "Rp {:,.0f}".format(round(float(nilai))).replace(",", ".")
    except (TypeError, ValueError):
        return "-"


app.jinja_env.filters["rupiah"] = rupiah


def bulan_ini():
    return datetime.now().strftime("%Y-%m")


def nama_bulan(ym):
    try:
        y, m = map(int, ym.split("-"))
        return datetime(y, m, 1).strftime("%B %Y")
    except Exception:
        return ym


app.jinja_env.filters["nama_bulan"] = nama_bulan


@app.context_processor
def global_ctx():
    return {
        "today": datetime.now().strftime("%Y-%m-%d"),
        "kategori_masuk": KATEGORI_PEMASUKAN,
        "kategori_keluar": KATEGORI_PENGELUARAN,
    }


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.route("/")
def dashboard():
    bulan = request.args.get("bulan") or bulan_ini()
    db = get_db()

    row_masuk = db.execute(
        "SELECT COALESCE(SUM(jumlah),0) s FROM transaksi "
        "WHERE jenis='pemasukan' AND substr(tanggal,1,7)=?",
        (bulan,),
    ).fetchone()
    row_keluar = db.execute(
        "SELECT COALESCE(SUM(jumlah),0) s FROM transaksi "
        "WHERE jenis='pengeluaran' AND substr(tanggal,1,7)=?",
        (bulan,),
    ).fetchone()

    total_semua = db.execute(
        "SELECT COALESCE(SUM(CASE WHEN jenis='pemasukan' THEN jumlah "
        "ELSE -jumlah END),0) s FROM transaksi"
    ).fetchone()["s"]

    # Pengeluaran per kategori (pie/bar sederhana)
    per_kategori = db.execute(
        "SELECT kategori, SUM(jumlah) total, COUNT(*) jml FROM transaksi "
        "WHERE jenis='pengeluaran' AND substr(tanggal,1,7)=? "
        "GROUP BY kategori ORDER BY total DESC",
        (bulan,),
    ).fetchall()

    # Transaksi terbaru
    terbaru = db.execute(
        "SELECT * FROM transaksi ORDER BY tanggal DESC, id DESC LIMIT 8"
    ).fetchall()

    # Daftar bulan yang tersedia untuk filter
    bulan_list = [
        r["b"]
        for r in db.execute(
            "SELECT DISTINCT substr(tanggal,1,7) b FROM transaksi ORDER BY b DESC"
        ).fetchall()
    ]
    if bulan not in bulan_list:
        bulan_list.insert(0, bulan)

    max_kategori = max((r["total"] for r in per_kategori), default=0)

    db.close()
    return render_template(
        "dashboard.html",
        bulan=bulan,
        bulan_list=bulan_list,
        total_masuk=row_masuk["s"],
        total_keluar=row_keluar["s"],
        selisih=row_masuk["s"] - row_keluar["s"],
        saldo_total=total_semua,
        per_kategori=per_kategori,
        max_kategori=max_kategori,
        terbaru=terbaru,
    )


@app.route("/transaksi", methods=["GET"])
def riwayat():
    db = get_db()
    q = []
    params = []

    jenis = request.args.get("jenis", "")
    kategori = request.args.get("kategori", "")
    bulan = request.args.get("bulan", "")
    cari = request.args.get("q", "").strip()

    if jenis in ("pemasukan", "pengeluaran"):
        q.append("jenis=?")
        params.append(jenis)
    if kategori:
        q.append("kategori=?")
        params.append(kategori)
    if bulan:
        q.append("substr(tanggal,1,7)=?")
        params.append(bulan)
    if cari:
        q.append("(deskripsi LIKE ? OR kategori LIKE ?)")
        params += [f"%{cari}%", f"%{cari}%"]

    where = ("WHERE " + " AND ".join(q)) if q else ""
    rows = db.execute(
        f"SELECT * FROM transaksi {where} ORDER BY tanggal DESC, id DESC", params
    ).fetchall()

    total_masuk = sum(r["jumlah"] for r in rows if r["jenis"] == "pemasukan")
    total_keluar = sum(r["jumlah"] for r in rows if r["jenis"] == "pengeluaran")

    bulan_list = [
        r["b"]
        for r in db.execute(
            "SELECT DISTINCT substr(tanggal,1,7) b FROM transaksi ORDER BY b DESC"
        ).fetchall()
    ]
    semua_kategori = [
        r["kategori"] for r in db.execute("SELECT DISTINCT kategori FROM transaksi ORDER BY kategori")
    ]
    db.close()

    return render_template(
        "riwayat.html",
        rows=rows,
        total_masuk=total_masuk,
        total_keluar=total_keluar,
        bulan_list=bulan_list,
        semua_kategori=semua_kategori,
        f_jenis=jenis,
        f_kategori=kategori,
        f_bulan=bulan,
        f_q=cari,
    )


def _validasi_form(form):
    jenis = form.get("jenis")
    kategori = (form.get("kategori") or "").strip()
    deskripsi = (form.get("deskripsi") or "").strip()
    tanggal = form.get("tanggal") or datetime.now().strftime("%Y-%m-%d")
    try:
        jumlah = float(form.get("jumlah", 0))
    except ValueError:
        return None, "Nominal tidak valid."

    if jenis not in ("pemasukan", "pengeluaran"):
        return None, "Jenis transaksi tidak valid."
    if not kategori:
        return None, "Kategori wajib dipilih."
    if jumlah <= 0:
        return None, "Nominal harus lebih dari 0."
    try:
        datetime.strptime(tanggal, "%Y-%m-%d")
    except ValueError:
        return None, "Format tanggal tidak valid."
    return {
        "jenis": jenis,
        "kategori": kategori,
        "deskripsi": deskripsi,
        "jumlah": jumlah,
        "tanggal": tanggal,
    }, None


@app.route("/tambah", methods=["POST"])
def tambah():
    data, err = _validasi_form(request.form)
    if err:
        flash(err, "danger")
        return redirect(url_for("dashboard"))

    db = get_db()
    db.execute(
        "INSERT INTO transaksi (jenis, kategori, deskripsi, jumlah, tanggal) "
        "VALUES (:jenis, :kategori, :deskripsi, :jumlah, :tanggal)",
        data,
    )
    db.commit()
    db.close()
    flash("Transaksi berhasil disimpan.", "success")
    return redirect(request.referrer or url_for("dashboard"))


@app.route("/transaksi/<int:tid>/edit", methods=["GET", "POST"])
def edit(tid):
    db = get_db()
    row = db.execute("SELECT * FROM transaksi WHERE id=?", (tid,)).fetchone()
    if not row:
        db.close()
        abort(404)

    if request.method == "POST":
        data, err = _validasi_form(request.form)
        if err:
            flash(err, "danger")
        else:
            data["id"] = tid
            db.execute(
                "UPDATE transaksi SET jenis=:jenis, kategori=:kategori, "
                "deskripsi=:deskripsi, jumlah=:jumlah, tanggal=:tanggal "
                "WHERE id=:id",
                data,
            )
            db.commit()
            db.close()
            flash("Transaksi berhasil diperbarui.", "success")
            return redirect(url_for("riwayat"))
    db.close()
    return render_template("edit.html", t=row)


@app.route("/transaksi/<int:tid>/hapus", methods=["POST"])
def hapus(tid):
    db = get_db()
    db.execute("DELETE FROM transaksi WHERE id=?", (tid,))
    db.commit()
    db.close()
    flash("Transaksi dihapus.", "success")
    return redirect(request.referrer or url_for("riwayat"))


@app.route("/hapus-semua", methods=["POST"])
def hapus_semua():
    db = get_db()
    db.execute("DELETE FROM transaksi")
    db.commit()
    db.close()
    flash("Semua data transaksi telah dihapus.", "success")
    return redirect(url_for("dashboard"))


@app.route("/ekspor-csv")
def ekspor_csv():
    db = get_db()
    rows = db.execute(
        "SELECT id, jenis, kategori, deskripsi, jumlah, tanggal "
        "FROM transaksi ORDER BY tanggal DESC, id DESC"
    ).fetchall()
    db.close()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["ID", "Jenis", "Kategori", "Deskripsi", "Jumlah", "Tanggal"])
    for r in rows:
        writer.writerow(
            [r["id"], r["jenis"], r["kategori"], r["deskripsi"], r["jumlah"], r["tanggal"]]
        )

    from flask import Response

    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=transaksi-{datetime.now():%Y%m%d}.csv"
        },
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
