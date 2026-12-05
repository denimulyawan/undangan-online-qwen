/* ===========================================================
   CatatanKu — logika frontend (murni JS, tanpa framework)
   Data disimpan di localStorage; contoh awal diambil dari data.json
   =========================================================== */

const KAT_MASUK  = ["Gaji", "Bonus", "Investasi", "Hadiah", "Lainnya"];
const KAT_KELUAR = [
  "Makanan & Minuman", "Transportasi", "Belanja", "Tagihan & Utilitas",
  "Hiburan", "Kesehatan", "Pendidikan", "Cicilan/Utang", "Lainnya"
];
const LS_KEY = "catatan-keuangan";

let DATA = [];      // array transaksi aktif
let CONTOH = [];    // transaksi bawaan dari data.json

/* ---------- util ---------- */
function rupiah(n) {
  return "Rp " + Math.round(Number(n)).toLocaleString("id-ID");
}
function bulanIni() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
function tanggalHariIni() {
  return new Date().toISOString().slice(0, 10);
}
function namaBulan(ym) {
  try {
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  } catch { return ym; }
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
function simpanData() {
  localStorage.setItem(LS_KEY, JSON.stringify(DATA));
}
function muatData() {
  const raw = localStorage.getItem(LS_KEY);
  if (raw !== null) { try { DATA = JSON.parse(raw); return; } catch {} }
  DATA = CONTOH.map(t => ({ ...t }));
  simpanData();
}
function toast(msg, type = "success") {
  const w = document.getElementById("toast-wrap");
  const el = document.createElement("div");
  el.className = "alert alert-" + type;
  el.textContent = msg;
  w.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

/* ---------- routing sederhana (hash) ---------- */
function setView(v) {
  location.hash = v;
}
function terapkanView() {
  const v = (location.hash || "#dashboard").slice(1);
  const showRiwayat = v === "riwayat";
  document.getElementById("view-dashboard").style.display = showRiwayat ? "none" : "";
  document.getElementById("view-riwayat").style.display = showRiwayat ? "" : "none";
  document.querySelectorAll(".nav-link").forEach(a =>
    a.classList.toggle("active", a.dataset.view === (showRiwayat ? "riwayat" : "dashboard")));
  render();
}
window.addEventListener("hashchange", terapkanView);

/* ---------- render dashboard ---------- */
function render() {
  const bulan = document.getElementById("bulan").value || bulanIni();
  const ini = DATA.filter(t => t.tanggal.slice(0, 7) === bulan);

  const masuk  = ini.filter(t => t.jenis === "pemasukan").reduce((a, t) => a + t.jumlah, 0);
  const keluar = ini.filter(t => t.jenis === "pengeluaran").reduce((a, t) => a + t.jumlah, 0);
  const saldo  = DATA.reduce((a, t) => a + (t.jenis === "pemasukan" ? t.jumlah : -t.jumlah), 0);

  document.getElementById("c-saldo").textContent  = rupiah(saldo);
  document.getElementById("c-masuk").textContent  = rupiah(masuk);
  document.getElementById("c-keluar").textContent = rupiah(keluar);
  document.getElementById("c-selisih").textContent = rupiah(masuk - keluar);
  document.getElementById("c-bulan-ini").textContent = namaBulan(bulan);
  document.getElementById("c-bulan-keluar").textContent = namaBulan(bulan);
  const cardS = document.getElementById("c-selisih-card");
  cardS.classList.toggle("card-in", masuk - keluar >= 0);
  cardS.classList.toggle("card-out", masuk - keluar < 0);

  // bar kategori pengeluaran
  const perKat = {};
  ini.filter(t => t.jenis === "pengeluaran").forEach(t => {
    perKat[t.kategori] = perKat[t.kategori] || { total: 0, jml: 0 };
    perKat[t.kategori].total += t.jumlah;
    perKat[t.kategori].jml += 1;
  });
  const arr = Object.entries(perKat).sort((a, b) => b[1].total - a[1].total);
  const max = arr.length ? arr[0][1].total : 1;
  document.getElementById("bars").innerHTML = arr.map(([k, v]) => `
    <li>
      <div class="bar-top">
        <span>${esc(k)} <span class="muted">(${v.jml} transaksi)</span></span>
        <strong>${rupiah(v.total)}</strong>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width:${(v.total / max * 100).toFixed(1)}%"></div></div>
    </li>`).join("");
  document.getElementById("bars-empty").style.display = arr.length ? "none" : "";

  // transaksi terbaru
  const terbaru = [...DATA].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id).slice(0, 8);
  document.getElementById("terbaru").innerHTML = terbaru.map(t => `
    <li class="tx-item">
      <span class="tx-icon ${t.jenis}">${t.jenis === "pemasukan" ? "↑" : "↓"}</span>
      <div class="tx-info">
        <strong>${esc(t.kategori)}</strong>
        <small>${esc(t.deskripsi || "—")} · ${t.tanggal}</small>
      </div>
      <span class="tx-jumlah ${t.jenis}">${t.jenis === "pemasukan" ? "+" : "-"}${rupiah(t.jumlah)}</span>
    </li>`).join("");
  document.getElementById("terbaru-empty").style.display = terbaru.length ? "none" : "";

  isiFilterDinamis();
  renderRiwayat();
}

/* ---------- riwayat & filter ---------- */
function isiFilterDinamis() {
  const katSel = document.getElementById("f-kategori");
  const bulSel = document.getElementById("f-bulan");
  const valK = katSel.value, valB = bulSel.value;

  const kats = [...new Set(DATA.map(t => t.kategori))].sort();
  katSel.innerHTML = '<option value="">Semua kategori</option>' +
    kats.map(k => `<option>${esc(k)}</option>`).join("");
  katSel.value = kats.includes(valK) ? valK : "";

  const buls = [...new Set(DATA.map(t => t.tanggal.slice(0, 7)))].sort().reverse();
  bulSel.innerHTML = '<option value="">Semua bulan</option>' +
    buls.map(b => `<option value="${b}">${namaBulan(b)}</option>`).join("");
  bulSel.value = buls.includes(valB) ? valB : "";
}

function hasilFilter() {
  const q  = document.getElementById("f-q").value.trim().toLowerCase();
  const j  = document.getElementById("f-jenis").value;
  const k  = document.getElementById("f-kategori").value;
  const b  = document.getElementById("f-bulan").value;
  return DATA.filter(t =>
    (!j || t.jenis === j) &&
    (!k || t.kategori === k) &&
    (!b || t.tanggal.slice(0, 7) === b) &&
    (!q || (t.deskripsi || "").toLowerCase().includes(q) || t.kategori.toLowerCase().includes(q))
  ).sort((a, bb) => bb.tanggal.localeCompare(a.tanggal) || bb.id - a.id);
}

function renderRiwayat() {
  const rows = hasilFilter();
  const masuk  = rows.filter(t => t.jenis === "pemasukan").reduce((a, t) => a + t.jumlah, 0);
  const keluar = rows.filter(t => t.jenis === "pengeluaran").reduce((a, t) => a + t.jumlah, 0);
  document.getElementById("r-masuk").textContent  = rupiah(masuk);
  document.getElementById("r-keluar").textContent = rupiah(keluar);
  document.getElementById("r-selisih").textContent = rupiah(masuk - keluar);
  document.getElementById("r-count").textContent = rows.length + " transaksi";

  document.getElementById("r-tbody").innerHTML = rows.map(t => `
    <tr>
      <td>${t.tanggal}</td>
      <td><span class="badge ${t.jenis}">${t.jenis}</span></td>
      <td>${esc(t.kategori)}</td>
      <td class="muted">${esc(t.deskripsi || "—")}</td>
      <td class="num ${t.jenis}">${t.jenis === "pemasukan" ? "+" : "-"}${rupiah(t.jumlah)}</td>
      <td class="row-actions">
        <button class="icon-btn" title="Edit" onclick="editTransaksi(${t.id})">✏️</button>
        <button class="icon-btn" title="Hapus" onclick="hapusTransaksi(${t.id})">🗑️</button>
      </td>
    </tr>`).join("");
  document.getElementById("r-empty").style.display = rows.length ? "none" : "";
  document.querySelector(".table-wrap").style.display = rows.length ? "" : "none";
}

function resetFilter() {
  document.getElementById("f-q").value = "";
  document.getElementById("f-jenis").value = "";
  isiFilterDinamis();
  renderRiwayat();
}

/* ---------- modal tambah/edit ---------- */
function isiKategori(radio, pilih) {
  const sel = document.getElementById("m-kategori");
  const list = radio.value === "pemasukan" ? KAT_MASUK : KAT_KELUAR;
  sel.innerHTML = list.map(k => `<option>${esc(k)}</option>`).join("");
  if (pilih) {
    if (!list.includes(pilih)) {
      const o = document.createElement("option");
      o.value = pilih; o.textContent = pilih;
      sel.appendChild(o);
    }
    sel.value = pilih;
  }
}
function jenisTerpilih() {
  return document.querySelector('input[name=jenis]:checked').value;
}
function bukaModal(t) {
  document.getElementById("modal-title").textContent = t ? "Edit Transaksi #" + t.id : "Tambah Transaksi";
  document.getElementById("m-id").value = t ? t.id : "";
  const jenis = t ? t.jenis : "pengeluaran";
  document.querySelectorAll('input[name=jenis]').forEach(r => r.checked = r.value === jenis);
  isiKategori(document.querySelector('input[name=jenis]:checked'), t ? t.kategori : null);
  document.getElementById("m-jumlah").value = t ? Math.round(t.jumlah) : "";
  document.getElementById("m-tanggal").value = t ? t.tanggal : tanggalHariIni();
  document.getElementById("m-deskripsi").value = t ? (t.deskripsi || "") : "";
  document.getElementById("modal-tambah").classList.add("open");
}
function tutupModal() {
  document.getElementById("modal-tambah").classList.remove("open");
}
function editTransaksi(id) {
  const t = DATA.find(x => x.id === id);
  if (t) bukaModal(t);
}
function simpan(e) {
  e.preventDefault();
  const id = document.getElementById("m-id").value;
  const jumlah = parseFloat(document.getElementById("m-jumlah").value);
  const tanggal = document.getElementById("m-tanggal").value;
  if (!(jumlah > 0)) { toast("Nominal harus lebih dari 0.", "danger"); return; }
  if (!tanggal)     { toast("Tanggal tidak valid.", "danger"); return; }

  const rec = {
    jenis: jenisTerpilih(),
    kategori: document.getElementById("m-kategori").value,
    deskripsi: document.getElementById("m-deskripsi").value.trim(),
    jumlah,
    tanggal,
  };
  if (id) {
    const i = DATA.findIndex(x => x.id === Number(id));
    if (i >= 0) DATA[i] = { ...DATA[i], ...rec };
    toast("Transaksi berhasil diperbarui.");
  } else {
    rec.id = DATA.length ? Math.max(...DATA.map(x => x.id)) + 1 : 1;
    DATA.push(rec);
    toast("Transaksi berhasil disimpan.");
  }
  simpanData();
  tutupModal();
  render();
}
function hapusTransaksi(id) {
  if (!confirm("Hapus transaksi ini?")) return;
  DATA = DATA.filter(t => t.id !== id);
  simpanData();
  toast("Transaksi dihapus.");
  render();
}
function hapusSemua() {
  if (!confirm("Yakin ingin menghapus SEMUA data transaksi? Tindakan ini tidak bisa dibatalkan.")) return;
  DATA = [];
  simpanData();
  toast("Semua data transaksi telah dihapus.");
  render();
}

/* ---------- ekspor CSV ---------- */
function eksporCSV() {
  const head = ["ID", "Jenis", "Kategori", "Deskripsi", "Jumlah", "Tanggal"];
  const rows = [...DATA].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id)
    .map(t => [t.id, t.jenis, t.kategori, t.deskripsi || "", t.jumlah, t.tanggal]);
  const csv = [head, ...rows]
    .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "transaksi-" + tanggalHariIni().replaceAll("-", "") + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- init ---------- */
async function init() {
  try {
    const res = await fetch("data.json");
    if (res.ok) CONTOH = (await res.json()).transaksi || [];
  } catch { CONTOH = []; }
  muatData();
  document.getElementById("bulan").value = bulanIni();
  terapkanView();
}
init();
