/* Toko Central — Kontrol Stok & Penjualan Eceran
 * Pusat: Jl. Pramuka, Batu Hitam, Ranai, Natuna · Cabang: Sedanau, Tanjung Batang
 * Data disimpan di perangkat (mode lokal) atau di Google Drive lewat Apps Script (mode server).
 */
'use strict';

const LS_DATA = 'tokoCentral_data', LS_CONF = 'tokoCentral_conf', LS_SES = 'tokoCentral_user';

/* ================= utilitas ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => 'Rp ' + Math.round(+n || 0).toLocaleString('id-ID');
const fmt = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('id-ID');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const localDate = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const dOf = iso => localDate(new Date(iso));
const nowIso = () => new Date().toISOString();
const fmtTgl = iso => {
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
};
const fmtDate = ymd => ymd ? new Date(ymd + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '–';
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return localDate(x); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || uid();
const r2 = n => Math.round(n * 100) / 100;
const sum = (arr, f) => arr.reduce((a, x) => a + (+f(x) || 0), 0);
const parseNum = v => {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').trim().replace(/[^\d,.\-]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return parseFloat(s);
};
const waLink = (num, text) => {
  let n = String(num || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
};

let S = null, me = null, view = 'dashboard', conf = {}, busy = false;
try { conf = JSON.parse(localStorage.getItem(LS_CONF) || '{}'); } catch (e) { conf = {}; }

const JENIS = {
  jual: { label: 'Penjualan', cls: 'b-red', sign: -1 },
  returjual: { label: 'Retur Penjualan', cls: 'b-green', sign: 1 },
  beli: { label: 'Pembelian', cls: 'b-green', sign: 1 },
  returbeli: { label: 'Retur Pembelian', cls: 'b-red', sign: -1 },
  masuk: { label: 'Barang Masuk', cls: 'b-green', sign: 1 },
  keluar: { label: 'Barang Keluar', cls: 'b-red', sign: -1 },
  transfer: { label: 'Kirim Antar Cabang', cls: 'b-blue', sign: 0 },
  opname: { label: 'Stok Opname', cls: 'b-gray', sign: 0 }
};
const METODE = { tunai: 'Tunai', transfer: 'Transfer', tempo: 'Tempo' };

/* ================= data awal ================= */
// Item diambil dari Master File Item program lama (harga beli). Harga jual & stok = contoh.
const ITEMS_AWAL = [
  ['Hollow Galvanis 4" x 2" (1.6 mm)', 'BATANG', 'Hollow Galvanis', 270000],
  ['Hollow Galvanis 3/4" (1.2 mm)', 'BATANG', 'Hollow Galvanis', 49000],
  ['Hollow Galvanis 3/4" (1.0 mm)', 'BATANG', 'Hollow Galvanis', 37000],
  ['Hollow Galvanis 3/4" (1.2)', 'KEPING', 'Hollow Galvanis', 0],
  ['Hollow Galvanis 3" x 1 1/2" (1.4 mm)', 'BATANG', 'Hollow Galvanis', 187000],
  ['Hollow Galvanis 3" (1.9 mm)', 'BATANG', 'Hollow Galvanis', 324000],
  ['Hollow Galvanis 2" x 1" (1.6 mm)', 'BATANG', 'Hollow Galvanis', 135000],
  ['Hollow Galvanis 2" x 1" (1.2 mm)', 'BATANG', 'Hollow Galvanis', 100000],
  ['Hollow Galvanis 2" x 1" (1.0 mm)', 'BATANG', 'Hollow Galvanis', 77000],
  ['Hollow Galvanis 2" x 3" (1.9 mm)', 'BATANG', 'Hollow Galvanis', 267000],
  ['Hollow Galvanis 2" x 3" (1.5 mm)', 'BATANG', 'Hollow Galvanis', 208000],
  ['Hollow Galvanis 2" (1.9 mm)', 'BATANG', 'Hollow Galvanis', 215000],
  ['Hollow Galvanis 2" (1.6 mm)', 'BATANG', 'Hollow Galvanis', 182000],
  ['Hollow Galvanis 2" (1.4 mm)', 'BATANG', 'Hollow Galvanis', 156000],
  ['Hollow Galvanis 2" (1.2 mm)', 'BATANG', 'Hollow Galvanis', 133000],
  ['Hollow Galvanis 1 1/4" (1.2 mm)', 'BATANG', 'Hollow Galvanis', 80000],
  ['Hollow Galvanis 1 1/2" (1.9 mm)', 'BATANG', 'Hollow Galvanis', 161000],
  ['Hollow Galvanis 1 1/2" (1.6 mm)', 'BATANG', 'Hollow Galvanis', 135000],
  ['Hollow Galvanis 1 1/2" (1.4 mm)', 'BATANG', 'Hollow Galvanis', 117000],
  ['Hollow Galvanis 1 1/2" (1.2 mm)', 'BATANG', 'Hollow Galvanis', 99000],
  ['Hollow Galvanis 1 1/2" (1.0 mm)', 'BATANG', 'Hollow Galvanis', 80000],
  ['Hollow Galvanis 1 1/2" x 1" (1.0 mm)', 'BATANG', 'Hollow Galvanis', 71000],
  ['Hollow Galvanis 1 1/2" x 3/4"', 'BATANG', 'Hollow Galvanis', 62000],
  ['Hollow Galvanis 1/2" x 1" (1.0 mm)', 'BATANG', 'Hollow Galvanis', 42000],
  ['Hollow Galvanis 1" (1.6) Biru', 'KEPING', 'Hollow Galvanis', 0],
  ['Hollow Galvanis 1" (1.4) Merah', 'KEPING', 'Hollow Galvanis', 0],
  ['Hollow Galvanis 1" (1.2) Hijau', 'KEPING', 'Hollow Galvanis', 0],
  ['Hollow Galvanis 1" (1.6 mm)', 'BATANG', 'Hollow Galvanis', 87000],
  ['Hollow Galvanis 1" (1.4 mm)', 'BATANG', 'Hollow Galvanis', 75500],
  ['Hollow Galvanis 1" (1.2 mm)', 'BATANG', 'Hollow Galvanis', 61000],
  ['Hollow Galvanis 1" (1.0 mm)', 'BATANG', 'Hollow Galvanis', 46500],
  ['Hollow 7/8 x 7/8 Segi', 'BATANG', 'Hollow Galvanis', 52000],
  ['Hollow 7/8 x 7/8 Oval', 'BATANG', 'Hollow Galvanis', 49000],
  ['Hollow 1x3 inci 6 mtr', 'BATANG', 'Hollow Galvanis', 165000],
  ['Pipa Arcelon Putih AW 1/2"', 'BATANG', 'Pipa Arcelon', 14500],
  ['Pipa Arcelon Putih AW 3/4"', 'BATANG', 'Pipa Arcelon', 18600],
  ['Pipa Arcelon Putih AW 1"', 'BATANG', 'Pipa Arcelon', 25000],
  ['Pipa Arcelon Putih AW 1 1/2"', 'BATANG', 'Pipa Arcelon', 52000],
  ['Pipa Arcelon Putih AW 2"', 'BATANG', 'Pipa Arcelon', 72500],
  ['Pipa Arcelon Putih AW 2 1/2"', 'BATANG', 'Pipa Arcelon', 94000],
  ['Pipa Arcelon Putih AW 3"', 'BATANG', 'Pipa Arcelon', 119000],
  ['Pipa Arcelon Putih AW 4"', 'BATANG', 'Pipa Arcelon', 173600],
  ['Pipa Arcelon Putih D 1 1/2"', 'BATANG', 'Pipa Arcelon', 36200],
  ['Pipa Arcelon Putih D 2"', 'BATANG', 'Pipa Arcelon', 47200],
  ['Pipa Arcelon Putih D 2 1/2"', 'BATANG', 'Pipa Arcelon', 56200],
  ['Pipa Arcelon Putih D 3"', 'BATANG', 'Pipa Arcelon', 69000],
  ['Pipa Arcelon Putih D 4"', 'BATANG', 'Pipa Arcelon', 99500],
  ['Pipa Arcelon Abu-abu 2"', 'BATANG', 'Pipa Arcelon', 35200],
  ['Pipa Arcelon Abu-abu AW 3/4"', 'BATANG', 'Pipa Arcelon', 15800],
  ['Pipa Arcelon Abu-abu AW 1"', 'BATANG', 'Pipa Arcelon', 23700],
  ['Pipa Arcelon Abu-abu AW 1 1/2"', 'BATANG', 'Pipa Arcelon', 41100],
  ['Pipa Arcelon Abu-abu AW 2"', 'BATANG', 'Pipa Arcelon', 57500],
  ['Pipa Arcelon Abu-abu AW 2 1/2"', 'BATANG', 'Pipa Arcelon', 73700],
  ['Pipa Arcelon Abu-abu AW 3"', 'BATANG', 'Pipa Arcelon', 92500],
  ['Pipa Arcelon Abu-abu AW 4"', 'BATANG', 'Pipa Arcelon', 133000],
  ['Pipa Arcelon Abu-abu D 1 1/2"', 'BATANG', 'Pipa Arcelon', 29900],
  ['Pipa Arcelon Abu-abu D 2 1/2"', 'BATANG', 'Pipa Arcelon', 43600],
  ['Pipa Arcelon Abu-abu D 3"', 'BATANG', 'Pipa Arcelon', 54500],
  ['Pipa Arcelon Abu-abu D 4"', 'BATANG', 'Pipa Arcelon', 79000],
  ['Paku Kapal Buduh 500 gr (A)', 'BKS', 'Paku', 0],
  ['Paku Kapal Buduh 500 gr (B)', 'BKS', 'Paku', 0],
  ['Paku Kapal Buduh 1 kg (A)', 'BKS', 'Paku', 0],
  ['Paku Kapal Buduh 1 kg (B)', 'BKS', 'Paku', 0],
  ['Paku Seng Putih 2" (250 gr)', 'BKS', 'Paku', 0],
  ['Paku Seng Putih 2" (500 gr)', 'BKS', 'Paku', 0],
  ['Paku Seng Putih 2" (1 kg)', 'BKS', 'Paku', 0],
  ['Paku Seng Putih 2.5" (250 gr)', 'BKS', 'Paku', 0],
  ['Paku Seng Putih 2.5" (500 gr)', 'BKS', 'Paku', 0],
  ['Paku Seng Putih 2.5" (1 kg)', 'BKS', 'Paku', 0],
  ['Q-Luc Nippon Paint 18 kg', 'PCS', 'Cat', 318000],
  ['Q-Luc Nippon Paint 4.5 kg', 'PCS', 'Cat', 85000]
];

function seed() {
  const cabang = [
    { id: 'ranai', kode: 'RNI', nama: 'Ranai', lokasi: 'Jl. Pramuka, Batu Hitam, Ranai, Natuna', pusat: true },
    { id: 'sedanau', kode: 'SDN', nama: 'Sedanau', lokasi: 'Sedanau, Natuna' },
    { id: 'tanjung-batang', kode: 'TJB', nama: 'Tanjung Batang', lokasi: 'Tanjung Batang, Natuna' }
  ];
  const users = [
    { id: 'u-yovinus', nama: 'Yovinus', role: 'owner', cabang: 'ranai', pin: '1234' },
    { id: 'u-ranai', nama: 'Kasir Ranai', role: 'cabang', cabang: 'ranai', pin: '1111' },
    { id: 'u-sedanau', nama: 'Kasir Sedanau', role: 'cabang', cabang: 'sedanau', pin: '2222' },
    { id: 'u-tjb', nama: 'Kasir Tanjung Batang', role: 'cabang', cabang: 'tanjung-batang', pin: '3333' }
  ];
  const PRE = { 'Hollow Galvanis': 'HG', 'Pipa Arcelon': 'PA', 'Paku': 'PK', 'Cat': 'CT' };
  const MIN = { 'Hollow Galvanis': 5, 'Pipa Arcelon': 5, 'Paku': 5, 'Cat': 2 };
  const cnt = {};
  const barang = ITEMS_AWAL.map(([nama, satuan, kategori, hargaBeli]) => {
    cnt[kategori] = (cnt[kategori] || 0) + 1;
    const kode = PRE[kategori] + '-' + String(cnt[kategori]).padStart(3, '0');
    return { id: 'b-' + kode.toLowerCase(), kode, nama, kategori, satuan, hargaBeli, hargaJual: hargaBeli ? Math.ceil(hargaBeli * 1.15 / 500) * 500 : 0, min: MIN[kategori] };
  });
  const stok = {};
  barang.forEach((b, i) => {
    stok[b.id] = {};
    cabang.forEach((c, j) => {
      let q = c.pusat ? 15 + (i * 7) % 25 : 4 + (i * 3 + j * 5) % 12;
      if ((i + j) % 9 === 0) q = 0;
      else if ((i * (j + 1)) % 7 === 3) q = 2;
      stok[b.id][c.id] = q;
    });
  });
  return normalize({
    version: 0, contoh: true,
    settings: {
      namaToko: 'Toko Central', alamat: 'Jl. Pramuka, Batu Hitam, Ranai, Natuna', wa: '082122000642',
      catatanStruk: 'Terima kasih atas kunjungan Anda.\nBarang yang sudah dibeli dapat ditukar sesuai ketentuan toko.',
      stokMinus: false, lebarStruk: '80'
    },
    cabang, users, barang, stok,
    vendor: [{ id: 'v-contoh', nama: 'Supplier Contoh', telp: '', alamat: '' }],
    pelanggan: [{ id: 'p-contoh', nama: 'Pelanggan Contoh', telp: '', alamat: 'Ranai' }]
  });
}

function normalize(s) {
  ['cabang', 'users', 'barang', 'vendor', 'pelanggan', 'trx', 'jual', 'beli', 'returJual', 'returBeli', 'bayar', 'adj'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
  s.stok = s.stok || {};
  s.settings = Object.assign({ namaToko: 'Toko Central', alamat: '', wa: '', catatanStruk: 'Terima kasih atas kunjungan Anda.', stokMinus: false, lebarStruk: '80' }, s.settings || {});
  s.cabang.forEach(c => { if (!c.kode) c.kode = (c.nama.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'CBG'); });
  return s;
}

/* ================= penyimpanan & sinkron ================= */
const serverMode = () => !!conf.apiUrl;
function cacheLocal() { try { localStorage.setItem(LS_DATA, JSON.stringify(S)); } catch (e) { toast('Penyimpanan perangkat penuh. Sambungkan ke server.', true); } }
function readLocal() { try { const d = JSON.parse(localStorage.getItem(LS_DATA) || 'null'); return d ? normalize(d) : null; } catch (e) { return null; } }

async function apiGet() {
  const url = conf.apiUrl + (conf.apiUrl.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(conf.apiKey || '') + '&t=' + Date.now();
  const r = await fetch(url, { cache: 'no-store' });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j;
}
async function apiPost(data, baseVersion) {
  const r = await fetch(conf.apiUrl, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ key: conf.apiKey || '', baseVersion, data })
  });
  const j = await r.json();
  if (j.error && !j.conflict) throw new Error(j.error);
  return j;
}
async function pull() {
  if (!serverMode()) {
    S = readLocal();
    if (!S) { S = seed(); cacheLocal(); }
    return S;
  }
  const j = await apiGet();
  if (!j.data) {
    const init = readLocal() || seed();
    const res = await apiPost(init, 0);
    if (!res.ok) throw new Error('Gagal menyiapkan data awal di server.');
    S = normalize(res.data);
  } else S = normalize(j.data);
  cacheLocal();
  return S;
}
async function mutate(fn) {
  for (let i = 0; i < 4; i++) {
    const src = serverMode() ? await pull() : S;
    const draft = normalize(JSON.parse(JSON.stringify(src)));
    const base = draft.version || 0;
    fn(draft);
    if (!serverMode()) {
      draft.version = base + 1; draft.updatedAt = nowIso();
      S = draft; cacheLocal(); return;
    }
    const res = await apiPost(draft, base);
    if (res.ok) { S = normalize(res.data); cacheLocal(); return; }
    await new Promise(r => setTimeout(r, 400 + Math.random() * 600));
  }
  throw new Error('Data sedang diubah perangkat lain. Silakan coba lagi.');
}
async function run(fn, okMsg) {
  if (busy) return false;
  busy = true; setSync('Menyimpan…');
  $$('button[type=submit],.btn-save').forEach(b => b.disabled = true);
  let ok = false;
  try {
    await mutate(fn);
    refreshMe(); closeModal();
    if (okMsg) toast(okMsg);
    render(); ok = true;
  } catch (e) {
    toast(e.message || String(e), true);
  } finally {
    busy = false; setSync();
    $$('button[type=submit],.btn-save').forEach(b => b.disabled = false);
  }
  return ok;
}
function setSync(msg) {
  const el = $('#sync'); if (!el) return;
  el.className = 'sync ' + (serverMode() ? 'server' : 'local');
  if (msg) { el.textContent = msg; return; }
  el.textContent = (serverMode() ? 'Tersambung server' : 'Mode lokal') + (S && S.updatedAt ? ' · ' + fmtTgl(S.updatedAt) : '');
}

/* ================= helper data ================= */
const cab = id => S.cabang.find(c => c.id === id);
const cabNama = id => { const c = cab(id); return c ? c.nama : id; };
const brg = id => S.barang.find(b => b.id === id);
const qtyOf = (s, bId, cId) => (s.stok[bId] && s.stok[bId][cId]) || 0;
const isOwner = () => !!me && me.role === 'owner';
const myCabs = () => isOwner() ? S.cabang : S.cabang.filter(c => c.id === me.cabang);
const canAct = cId => isOwner() || (!!me && me.cabang === cId);
const inScope = cId => isOwner() || (!!me && me.cabang === cId);
const defCab = () => (myCabs().find(c => c.id === me.cabang) || myCabs()[0]).id;
const sisaP = j => r2(j.total - (j.terbayar || 0) - (j.potongRetur || 0));
const piutangList = () => S.jual.filter(j => j.metode === 'tempo' && sisaP(j) > 0.009 && inScope(j.cabang));
const pendingIn = () => S.trx.filter(t => t.jenis === 'transfer' && t.status === 'dikirim' && (isOwner() || t.ke === me.cabang));
function setQty(s, bId, cId, q) { s.stok[bId] = s.stok[bId] || {}; s.stok[bId][cId] = r2(q); }
function addTrx(s, t) { s.trx.push(Object.assign({ id: uid(), tgl: nowIso(), oleh: me.nama }, t)); }
function moveStock(s, o) {
  const b = s.barang.find(x => x.id === o.barangId);
  if (!b) throw new Error('Item tidak ditemukan (mungkin sudah dihapus).');
  const cur = qtyOf(s, b.id, o.cabang);
  const nq = r2(cur + JENIS[o.jenis].sign * o.qty);
  if (nq < 0 && !s.settings.stokMinus) throw new Error(`Stok ${b.nama} di ${cabNama(o.cabang)} tidak cukup (sisa ${fmt(cur)} ${b.satuan}).`);
  setQty(s, b.id, o.cabang, nq);
  addTrx(s, { jenis: o.jenis, barangId: b.id, barangNama: b.nama, satuan: b.satuan, cabang: o.cabang, qty: o.qty, ref: o.ref || '', ket: o.ket || '', sisa: nq });
}
function nextNo(s, arr, prefix, cabId) {
  const c = s.cabang.find(x => x.id === cabId) || {};
  const p = `${prefix}-${c.kode || 'X'}-${localDate().replace(/-/g, '')}-`;
  return p + String(s[arr].filter(x => (x.no || '').startsWith(p)).length + 1).padStart(3, '0');
}
function refreshMe() {
  if (!me) return;
  me = S.users.find(u => u.id === me.id) || null;
  if (!me) logout();
}
const cabOptions = (list, sel) => list.map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.nama)}${c.pusat ? ' (Pusat)' : ''}</option>`).join('');
const stockCls = (q, min) => q <= 0 ? 'empty' : (q <= min ? 'low' : '');
const sortNama = arr => arr.slice().sort((a, b) => a.nama.localeCompare(b.nama));
const itemMatch = (b, q) => !q || (b.nama + ' ' + b.kode + ' ' + b.kategori).toLowerCase().includes(q);

/* ================= UI umum ================= */
let toastT;
function toast(msg, err) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastT); toastT = setTimeout(() => t.className = '', err ? 4500 : 2600);
}
function openModal(html, onReady, wide) {
  $('#modalBox').innerHTML = html;
  $('#modalBox').classList.toggle('wide', !!wide);
  $('#modal').classList.remove('hidden');
  $$('#modalBox [data-close]').forEach(b => b.onclick = closeModal);
  if (onReady) onReady($('#modalBox'));
  const f = $('#modalBox input:not([type=hidden]):not([readonly]),#modalBox select'); if (f) f.focus();
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modalBox').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
function downloadFile(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function toCsv(rows) {
  return '﻿' + rows.map(r => r.map(v => {
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(';')).join('\r\n');
}
function printDoc(html, css) {
  const old = $('#printFrame'); if (old) old.remove();
  const f = document.createElement('iframe');
  f.id = 'printFrame'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentWindow.document;
  d.open(); d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Cetak</title><style>${css}</style></head><body>${html}</body></html>`); d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 300);
}
const A4CSS = `body{font-family:Arial,sans-serif;font-size:12.5px;color:#000;margin:18px}h2{margin:0}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #999;padding:5px 7px;text-align:left}td.r,th.r{text-align:right}.head{display:flex;justify-content:space-between;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:10px}.muted{color:#555}`;
function kopSurat(cabId, judul, kanan) {
  const st = S.settings, c = cab(cabId) || {};
  return `<div class="head"><div><h2>${esc(st.namaToko)}</h2><div class="muted">${esc(c.lokasi || st.alamat)}${st.wa ? ' · WA ' + esc(st.wa) : ''}</div></div><div style="text-align:right"><b style="font-size:16px">${esc(judul)}</b><br>${kanan || ''}</div></div>`;
}
const tabsHtml = (tabs, cur) => `<div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function bindTabs(setter) { $$('.tabs button').forEach(b => b.onclick = () => { setter(b.dataset.tab); render(); }); }

/* ================= login ================= */
function showLogin() {
  $('#app').classList.add('hidden');
  $('#login').classList.remove('hidden');
  $('#loginToko').textContent = S.settings.namaToko;
  $('#loginSub').textContent = 'Kontrol Stok & Penjualan · ' + (S.settings.alamat || '');
  const owners = S.users.filter(u => u.role === 'owner');
  $('#loginUser').innerHTML =
    `<optgroup label="Pemilik">${owners.map(u => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`).join('')}</optgroup>` +
    S.cabang.map(c => {
      const us = S.users.filter(u => u.role !== 'owner' && u.cabang === c.id);
      return us.length ? `<optgroup label="Cabang ${esc(c.nama)}">${us.map(u => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`).join('')}</optgroup>` : '';
    }).join('');
  $('#loginMode').textContent = serverMode() ? 'Tersambung server' : 'Mode lokal (data hanya di perangkat ini)';
}
$('#fLogin').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, u = S.users.find(x => x.id === f.user.value);
  if (!u || String(u.pin) !== f.pin.value.trim()) { toast('PIN salah.', true); f.pin.select(); return; }
  me = u; localStorage.setItem(LS_SES, u.id); f.pin.value = '';
  view = 'dashboard'; cart = null; beliDraft = null;
  showApp();
});
$('#loginServer').addEventListener('click', e => { e.preventDefault(); openServerModal(); });
function logout() { me = null; localStorage.removeItem(LS_SES); showLogin(); }
function showApp() { $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); render(); }

/* ================= navigasi ================= */
const NAV = [
  ['dashboard', 'Dashboard', '▦', 0, ''],
  ['kasir', 'Penjualan (Kasir)', '¤', 0, 'Penjualan'],
  ['penjualan', 'Daftar Penjualan & Retur', '≡', 0, 'Penjualan'],
  ['piutang', 'Piutang', '⊙', 0, 'Penjualan'],
  ['pembelian', 'Pembelian & Retur', '⇩', 0, 'Pembelian'],
  ['stok', 'Sisa Stok', '▤', 0, 'Stok'],
  ['kiriman', 'Kiriman Antar Cabang', '⇄', 0, 'Stok'],
  ['opname', 'Stok Opname', '±', 0, 'Stok'],
  ['barang', 'Item', '◫', 1, 'Master File'],
  ['pelanggan', 'Pelanggan', '☺', 0, 'Master File'],
  ['vendor', 'Vendor', '⚐', 0, 'Master File'],
  ['karyawan', 'Karyawan', '◉', 1, 'Master File'],
  ['barangmasuk', 'Barang Masuk (Penyesuaian)', '⊕', 0, 'Lainnya'],
  ['barangkeluar', 'Barang Keluar (Rusak/Hilang/Free)', '⊖', 0, 'Lainnya'],
  ['kartu', 'Kartu Stok', '☰', 0, 'Lainnya'],
  ['kartupiutang', 'Kartu Piutang', '▥', 0, 'Lainnya'],
  ['validasi', 'Validasi Barang Keluar', '✓', 1, 'Lainnya'],
  ['laporan', 'Laporan', '↗', 0, 'Laporan'],
  ['pengaturan', 'Pengaturan', '⚙', 0, '']
];
const VIEWS = {};
function go(v) { view = v; closeSidebar(); render(); window.scrollTo(0, 0); }

function render() {
  if (!me) return showLogin();
  $('#brandName').textContent = S.settings.namaToko;
  $('#brandSub').textContent = isOwner() ? 'Pusat Ranai · Natuna' : 'Cabang ' + cabNama(me.cabang);
  const nav = NAV.find(n => n[0] === view);
  if (!nav || (nav[3] && !isOwner())) view = 'dashboard';
  const badges = { validasi: isOwner() ? S.adj.filter(a => a.jenis === 'keluar' && a.status === 'menunggu').length : 0, kiriman: pendingIn().length, piutang: piutangList().filter(j => j.jatuhTempo && j.jatuhTempo < localDate()).length };
  let sec = null, html = '';
  NAV.filter(n => !n[3] || isOwner()).forEach(([id, label, ic, , s]) => {
    if (s !== sec) { sec = s; if (s) html += `<div class="sec">${s}</div>`; }
    html += `<button data-v="${id}" class="${view === id ? 'on' : ''}"><span class="ic">${ic}</span>${label}${badges[id] ? `<span class="pill">${badges[id]}</span>` : ''}</button>`;
  });
  $('#nav').innerHTML = html;
  $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.v));
  $('#userBox').innerHTML = `<b>${esc(me.nama)}</b>${isOwner() ? 'Pemilik · semua cabang' : 'Kasir/admin ' + esc(cabNama(me.cabang))}<button class="btn sm" id="logoutBtn">Keluar</button>`;
  $('#logoutBtn').onclick = logout;
  $('#pageTitle').textContent = NAV.find(n => n[0] === view)[1];
  setSync();
  VIEWS[view]();
}
function openSidebar() { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); }
function closeSidebar() { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); }
$('#menuBtn').onclick = openSidebar;
$('#scrim').onclick = closeSidebar;
$('#refreshBtn').onclick = async () => {
  setSync('Memuat…');
  try { await pull(); refreshMe(); render(); toast('Data diperbarui'); } catch (e) { toast('Gagal memuat: ' + e.message, true); }
  setSync();
};

/* ================= DASHBOARD ================= */
VIEWS.dashboard = function () {
  const cabs = myCabs(), td = localDate(), bln = td.slice(0, 7);
  const J = S.jual.filter(j => inScope(j.cabang));
  const R = S.returJual.filter(r => inScope(r.cabang));
  const omzet = (fj, fr) => sum(J.filter(fj), j => j.total) - sum(R.filter(fr), r => r.total);
  const hari = omzet(j => dOf(j.tgl) === td, r => dOf(r.tgl) === td);
  const bulan = omzet(j => dOf(j.tgl).startsWith(bln), r => dOf(r.tgl).startsWith(bln));
  const notaHari = J.filter(j => dOf(j.tgl) === td).length;
  const piut = piutangList(), totPiut = sum(piut, sisaP);
  const overdue = piut.filter(j => j.jatuhTempo && j.jatuhTempo < td);
  const due = piut.filter(j => j.jatuhTempo && daysBetween(td, j.jatuhTempo) <= 7).sort((a, b) => a.jatuhTempo.localeCompare(b.jatuhTempo));
  const low = [];
  S.barang.forEach(b => cabs.forEach(c => { const q = qtyOf(S, b.id, c.id); if (q <= b.min) low.push({ b, c, q }); }));
  low.sort((x, y) => x.q / (x.b.min || 1) - y.q / (y.b.min || 1));
  const nilai = c => sum(S.barang, b => qtyOf(S, b.id, c.id) * (+b.hargaBeli || 0));
  const hariCab = c => omzet(j => j.cabang === c.id && dOf(j.tgl) === td, r => r.cabang === c.id && dOf(r.tgl) === td);
  const tanpaHarga = S.barang.filter(b => !(b.hargaJual > 0)).length;

  $('#view').innerHTML = `
  ${S.contoh && isOwner() ? `<div class="card mb note"><b>Masih memakai data contoh.</b> Daftar item diambil dari program lama, tetapi <b>harga jual dan jumlah stok masih contoh</b>. Lengkapi harga di menu Item (bisa impor dari Excel/CSV), lalu di Pengaturan tekan <b>Kosongkan stok & transaksi</b> dan isi stok awal lewat Stok Opname.</div>` : ''}
  ${isOwner() && tanpaHarga ? `<div class="card mb note warnnote">${tanpaHarga} item belum punya harga jual. <a href="#" id="goHarga">Lengkapi di menu Item →</a></div>` : ''}
  <div class="grid kpis">
    <div class="card kpi acc"><small>Penjualan hari ini</small><b>${rp(hari)}</b><small>${notaHari} nota</small></div>
    <div class="card kpi"><small>Penjualan bulan ini</small><b>${rp(bulan)}</b><small>setelah retur</small></div>
    <div class="card kpi ${overdue.length ? 'warn' : ''}"><small>Piutang belum lunas</small><b>${rp(totPiut)}</b><small>${piut.length} nota · ${overdue.length} lewat jatuh tempo</small></div>
    <div class="card kpi ${low.length ? 'warn' : ''}"><small>Item perlu restock</small><b>${low.length}</b><small>${low.filter(x => x.q <= 0).length} habis · ${pendingIn().length} kiriman menunggu</small></div>
  </div>
  <div class="btns mb"><button class="btn primary" id="goKasir">¤ Buka Kasir</button><button class="btn" id="goBeli">⇩ Input Pembelian</button><button class="btn" id="goKirim">⇄ Kiriman</button></div>
  <div class="grid cabs">
    ${cabs.map(c => `<div class="card cab-card"><h3>${esc(c.nama)} ${c.pusat ? '<span class="tag-pusat">PUSAT</span>' : ''}</h3>
      <div class="loc">${esc(c.lokasi || '')}</div>
      <dl><dt>Penjualan hari ini</dt><dd>${rp(hariCab(c))}</dd><dt>Nilai stok (harga beli)</dt><dd>${rp(nilai(c))}</dd>
      <dt>Perlu restock</dt><dd style="color:${low.some(x => x.c.id === c.id) ? 'var(--red)' : 'inherit'}">${low.filter(x => x.c.id === c.id).length} item</dd></dl></div>`).join('')}
  </div>
  <div class="grid two">
    <div class="card"><h3>Stok menipis / habis <button class="btn sm" id="goStok">Sisa stok</button></h3>
      ${low.length ? `<div class="tbl-wrap"><table><thead><tr><th>Item</th><th>Cabang</th><th class="n">Sisa</th><th class="n">Min</th></tr></thead><tbody>
      ${low.slice(0, 12).map(x => `<tr><td>${esc(x.b.nama)}</td><td>${esc(x.c.nama)}</td><td class="n ${stockCls(x.q, x.b.min)}">${fmt(x.q)} ${esc(x.b.satuan)}</td><td class="n">${fmt(x.b.min)}</td></tr>`).join('')}
      </tbody></table></div>${low.length > 12 ? `<p class="small">+${low.length - 12} lainnya</p>` : ''}` : '<div class="empty-state">Semua stok aman 👍</div>'}
    </div>
    <div class="card"><h3>Tagihan jatuh tempo (7 hari) <button class="btn sm" id="goPiut">Piutang</button></h3>
      ${due.length ? `<div class="tbl-wrap"><table><thead><tr><th>Pelanggan</th><th>Nota</th><th class="n">Sisa</th><th>Jatuh tempo</th></tr></thead><tbody>
      ${due.slice(0, 10).map(j => `<tr><td>${esc(j.pelangganNama)}</td><td><small>${esc(j.no)}</small></td><td class="n">${rp(sisaP(j))}</td><td>${jtBadge(j.jatuhTempo)}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty-state">Tidak ada tagihan yang jatuh tempo.</div>'}
    </div>
  </div>`;
  const on = (id, v) => { const el = $('#' + id); if (el) el.onclick = e => { e.preventDefault(); go(v); }; };
  on('goKasir', 'kasir'); on('goBeli', 'pembelian'); on('goKirim', 'kiriman'); on('goStok', 'stok'); on('goPiut', 'piutang'); on('goHarga', 'barang');
  if ($('#goHarga')) $('#goHarga').onclick = e => { e.preventDefault(); itemFilter.tanpaHarga = true; go('barang'); };
};
function jtBadge(ymd) {
  if (!ymd) return '–';
  const d = daysBetween(localDate(), ymd);
  if (d < 0) return `<span class="badge b-red">${fmtDate(ymd)} · lewat ${-d} hari</span>`;
  if (d <= 7) return `<span class="badge b-amber">${fmtDate(ymd)} · ${d === 0 ? 'hari ini' : d + ' hari lagi'}</span>`;
  return fmtDate(ymd);
}

/* ================= KASIR (penjualan eceran) ================= */
let cart = null;
function newCart(cabId) { return { cabang: cabId || defCab(), items: [], pelangganId: '', diskon: '', metode: 'tunai', bayar: '', jatuhTempo: addDays(new Date(), 30), ket: '' }; }
function cartCalc() {
  const sub = r2(sum(cart.items, it => (+it.qty || 0) * (+it.harga || 0)));
  const disk = Math.min(Math.max(+parseNum(cart.diskon) || 0, 0), sub);
  return { sub, disk, total: r2(sub - disk) };
}
VIEWS.kasir = function () {
  if (!cart || !canAct(cart.cabang)) cart = newCart();
  const pel = sortNama(S.pelanggan);
  $('#view').innerHTML = `
  <div class="grid pos">
    <div class="card">
      <div class="row2">
        <label>Cabang <select id="kCab">${cabOptions(myCabs(), cart.cabang)}</select></label>
        <label>Cari item / scan kode <input type="search" id="kq" placeholder="ketik nama atau kode, Enter = tambah" autocomplete="off"></label>
      </div>
      <div class="results" id="kres"></div>
    </div>
    <div class="card">
      <h3>Nota penjualan <span class="small" id="kCount"></span><button class="btn sm" id="kReset">Kosongkan</button></h3>
      <div class="tbl-wrap cart" id="kcart"></div>
      <div class="row2" style="margin-top:12px">
        <label>Pelanggan <select id="kPel"><option value="">Umum (tanpa nama)</option>${pel.map(p => `<option value="${esc(p.id)}" ${p.id === cart.pelangganId ? 'selected' : ''}>${esc(p.nama)}${p.telp ? ' · ' + esc(p.telp) : ''}</option>`).join('')}</select></label>
        <label>&nbsp;<button type="button" class="btn block" id="kPelBaru">+ Pelanggan baru</button></label>
      </div>
      <div class="row2">
        <label>Diskon nota (Rp) <input type="number" id="kDisk" min="0" step="any" value="${esc(cart.diskon)}" placeholder="0"></label>
        <label>Cara bayar <select id="kMet">${Object.entries(METODE).map(([k, v]) => `<option value="${k}" ${k === cart.metode ? 'selected' : ''}>${k === 'tempo' ? 'Tempo / Piutang' : v}</option>`).join('')}</select></label>
      </div>
      <div class="row2">
        <label id="kBayarWrap"><span id="kBayarLbl">Uang diterima</span> <input type="number" id="kBayar" min="0" step="any" value="${esc(cart.bayar)}"></label>
        <label id="kJTWrap">Jatuh tempo <input type="date" id="kJT" value="${esc(cart.jatuhTempo)}"></label>
      </div>
      <label>Catatan <input id="kKet" maxlength="120" value="${esc(cart.ket)}" placeholder="opsional"></label>
      <div class="totals" id="ktot"></div>
      <button class="btn primary block big btn-save" id="kSimpan">Simpan penjualan</button>
    </div>
  </div>`;

  const drawRes = () => {
    const q = $('#kq').value.trim().toLowerCase();
    const list = sortNama(S.barang.filter(b => !b.nonaktif && itemMatch(b, q))).slice(0, 80);
    $('#kres').innerHTML = list.length ? list.map(b => {
      const st = qtyOf(S, b.id, cart.cabang);
      return `<div class="res-item ${st <= 0 ? 'off' : ''}" data-b="${esc(b.id)}"><div><b>${esc(b.nama)}</b><br><small>${esc(b.kode)} · ${esc(b.kategori)}</small></div>
        <div class="r"><b>${b.hargaJual > 0 ? rp(b.hargaJual) : '<span class="minus">harga?</span>'}</b><br><small class="${stockCls(st, b.min)}">stok ${fmt(st)} ${esc(b.satuan)}</small></div></div>`;
    }).join('') : '<div class="empty-state">Item tidak ditemukan.</div>';
    $$('#kres [data-b]').forEach(el => el.onclick = () => { addItem(el.dataset.b); $('#kq').select(); });
  };
  const addItem = id => {
    const b = brg(id); if (!b) return;
    const ex = cart.items.find(i => i.barangId === id);
    if (ex) ex.qty = r2((+ex.qty || 0) + 1);
    else cart.items.push({ barangId: id, nama: b.nama, satuan: b.satuan, qty: 1, harga: b.hargaJual || '' });
    if (!(b.hargaJual > 0)) toast('Item ini belum punya harga jual — isi harganya di nota.', true);
    drawCart();
  };
  const drawTot = () => {
    const { sub, disk, total } = cartCalc();
    const met = cart.metode;
    $('#kBayarLbl').textContent = met === 'tempo' ? 'Uang muka / DP (boleh 0)' : 'Uang diterima';
    $('#kBayarWrap').style.display = met === 'transfer' ? 'none' : '';
    $('#kJTWrap').style.display = met === 'tempo' ? '' : 'none';
    const bayar = parseNum(cart.bayar);
    let extra = '';
    if (met === 'tunai') {
      if (!isNaN(bayar) && cart.bayar !== '') extra = bayar >= total ? `<span>Kembalian</span><span class="kembali big2">${rp(bayar - total)}</span>` : `<span>Kurang</span><span class="minus">${rp(total - bayar)}</span>`;
    } else if (met === 'tempo') {
      const dp = isNaN(bayar) ? 0 : bayar;
      extra = `<span>Masuk piutang</span><span class="minus">${rp(Math.max(0, total - dp))}</span>`;
    }
    $('#ktot').innerHTML = `<span>Subtotal</span><span>${rp(sub)}</span>${disk ? `<span>Diskon</span><span>−${rp(disk)}</span>` : ''}<span class="big">TOTAL</span><span class="big">${rp(total)}</span>${extra}`;
    $('#kCount').textContent = cart.items.length ? `· ${cart.items.length} item` : '';
  };
  const drawCart = () => {
    if (!cart.items.length) { $('#kcart').innerHTML = '<div class="empty-state">Klik item di kiri untuk menambah ke nota.</div>'; drawTot(); return; }
    $('#kcart').innerHTML = `<table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Harga</th><th class="n">Jumlah</th><th></th></tr></thead><tbody>
      ${cart.items.map((it, i) => {
        const st = qtyOf(S, it.barangId, cart.cabang);
        return `<tr><td class="wrap">${esc(it.nama)}<br><small class="${(+it.qty || 0) > st ? 'minus' : ''}">stok ${fmt(st)} ${esc(it.satuan)}</small></td>
        <td class="n"><input class="cell qty" type="number" step="any" min="0" data-i="${i}" data-f="qty" value="${esc(it.qty)}"></td>
        <td class="n"><input class="cell" type="number" step="any" min="0" data-i="${i}" data-f="harga" value="${esc(it.harga)}"></td>
        <td class="n" id="ksub${i}">${fmt((+it.qty || 0) * (+it.harga || 0))}</td>
        <td><button class="btn sm danger" data-del="${i}" title="Hapus">✕</button></td></tr>`;
      }).join('')}</tbody></table>`;
    $$('#kcart input.cell').forEach(inp => inp.oninput = () => {
      const it = cart.items[+inp.dataset.i]; it[inp.dataset.f] = inp.value;
      $('#ksub' + inp.dataset.i).textContent = fmt((+it.qty || 0) * (+it.harga || 0)); drawTot();
    });
    $$('#kcart [data-del]').forEach(b => b.onclick = () => { cart.items.splice(+b.dataset.del, 1); drawCart(); });
    drawTot();
  };

  $('#kq').oninput = drawRes;
  $('#kq').onkeydown = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = e.target.value.trim().toLowerCase(); if (!q) return;
    const exact = S.barang.find(b => !b.nonaktif && b.kode.toLowerCase() === q);
    const list = S.barang.filter(b => !b.nonaktif && itemMatch(b, q));
    const pick = exact || (list.length === 1 ? list[0] : null);
    if (pick) { addItem(pick.id); e.target.value = ''; drawRes(); } else toast(list.length ? 'Ada beberapa item cocok — klik salah satu.' : 'Item tidak ditemukan.', !list.length);
  };
  $('#kCab').onchange = e => { cart.cabang = e.target.value; drawRes(); drawCart(); };
  $('#kPel').onchange = e => cart.pelangganId = e.target.value;
  $('#kDisk').oninput = e => { cart.diskon = e.target.value; drawTot(); };
  $('#kMet').onchange = e => { cart.metode = e.target.value; drawTot(); };
  $('#kBayar').oninput = e => { cart.bayar = e.target.value; drawTot(); };
  $('#kJT').onchange = e => cart.jatuhTempo = e.target.value;
  $('#kKet').oninput = e => cart.ket = e.target.value;
  $('#kReset').onclick = () => { if (!cart.items.length || confirm('Kosongkan nota ini?')) { cart = newCart(cart.cabang); render(); } };
  $('#kPelBaru').onclick = () => pelangganModal(null, id => { cart.pelangganId = id; });
  $('#kSimpan').onclick = simpanJual;
  drawRes(); drawCart();
  setTimeout(() => $('#kq').focus(), 50);
};

async function simpanJual() {
  if (!cart.items.length) return toast('Nota masih kosong.', true);
  for (const it of cart.items) {
    if (!(parseNum(it.qty) > 0)) return toast(`Qty ${it.nama} belum benar.`, true);
    if (!(parseNum(it.harga) > 0)) return toast(`Harga ${it.nama} belum diisi.`, true);
  }
  if (!canAct(cart.cabang)) return toast('Anda tidak berhak mencatat penjualan cabang ini.', true);
  const { sub, disk, total } = cartCalc();
  let bayar = parseNum(cart.bayar);
  if (cart.metode === 'tunai') {
    if (isNaN(bayar) || cart.bayar === '') bayar = total;
    if (bayar < total) return toast('Uang diterima kurang dari total.', true);
  } else if (cart.metode === 'transfer') bayar = total;
  else {
    if (!cart.pelangganId) return toast('Penjualan tempo wajib memilih pelanggan.', true);
    if (isNaN(bayar) || cart.bayar === '') bayar = 0;
    if (bayar >= total) return toast('Uang muka sudah menutup total — pilih cara bayar Tunai.', true);
    if (!cart.jatuhTempo) return toast('Isi tanggal jatuh tempo.', true);
  }
  const id = uid(), snap = JSON.parse(JSON.stringify(cart));
  const ok = await run(s => {
    const no = nextNo(s, 'jual', 'PJ', snap.cabang);
    const items = snap.items.map(it => {
      const b = s.barang.find(x => x.id === it.barangId);
      if (!b) throw new Error(`Item ${it.nama} sudah tidak ada.`);
      const qty = r2(parseNum(it.qty)), harga = r2(parseNum(it.harga));
      moveStock(s, { jenis: 'jual', barangId: b.id, cabang: snap.cabang, qty, ref: no });
      return { barangId: b.id, nama: b.nama, satuan: b.satuan, qty, harga, hpp: +b.hargaBeli || 0 };
    });
    const p = s.pelanggan.find(x => x.id === snap.pelangganId);
    s.jual.push({
      id, no, tgl: nowIso(), cabang: snap.cabang, pelangganId: p ? p.id : '', pelangganNama: p ? p.nama : '',
      items, subtotal: sub, diskon: disk, total, metode: snap.metode, bayar: r2(bayar),
      kembali: snap.metode === 'tunai' ? r2(bayar - total) : 0,
      terbayar: snap.metode === 'tempo' ? r2(bayar) : total,
      jatuhTempo: snap.metode === 'tempo' ? snap.jatuhTempo : '', ket: snap.ket, oleh: me.nama
    });
  }, 'Penjualan tersimpan');
  if (ok) {
    cart = newCart(snap.cabang); render();
    const j = S.jual.find(x => x.id === id);
    if (j) notaModal(j, true);
  }
}

/* ---------- struk & detail nota ---------- */
function strukParts(j) {
  const st = S.settings, c = cab(j.cabang) || {}, w58 = st.lebarStruk === '58';
  const css = `@page{size:${w58 ? '58mm' : '80mm'} auto;margin:2mm}body{font-family:'Courier New',monospace;font-size:${w58 ? '10.5px' : '12px'};width:${w58 ? '52mm' : '74mm'};margin:0;color:#000}.c{text-align:center}.r{text-align:right}hr{border:0;border-top:1px dashed #000;margin:5px 0}table{width:100%;border-collapse:collapse}td{vertical-align:top;padding:1px 0}.b{font-weight:bold}.big{font-size:1.2em}.pre{white-space:pre-line}`;
  const html = `<div class="c b big">${esc(st.namaToko)}</div><div class="c">${esc(c.lokasi || st.alamat)}</div>${st.wa ? `<div class="c">WA ${esc(st.wa)}</div>` : ''}<hr>
  <table><tr><td>No</td><td class="r">${esc(j.no)}</td></tr><tr><td>Tgl</td><td class="r">${fmtTgl(j.tgl)}</td></tr><tr><td>Kasir</td><td class="r">${esc(j.oleh)}</td></tr>${j.pelangganNama ? `<tr><td>Plg</td><td class="r">${esc(j.pelangganNama)}</td></tr>` : ''}</table><hr>
  <table>${j.items.map(it => `<tr><td colspan="2">${esc(it.nama)}</td></tr><tr><td>&nbsp;${fmt(it.qty)} ${esc(it.satuan)} x ${fmt(it.harga)}</td><td class="r">${fmt(it.qty * it.harga)}</td></tr>`).join('')}</table><hr>
  <table><tr><td>Subtotal</td><td class="r">${fmt(j.subtotal)}</td></tr>${j.diskon ? `<tr><td>Diskon</td><td class="r">-${fmt(j.diskon)}</td></tr>` : ''}
  <tr class="b big"><td>TOTAL</td><td class="r">${fmt(j.total)}</td></tr>
  ${j.metode === 'tempo' ? `<tr><td>Uang muka</td><td class="r">${fmt(j.bayar)}</td></tr><tr class="b"><td>Sisa (tempo)</td><td class="r">${fmt(j.total - j.bayar)}</td></tr><tr><td>Jatuh tempo</td><td class="r">${fmtDate(j.jatuhTempo)}</td></tr>`
    : `<tr><td>${METODE[j.metode]}</td><td class="r">${fmt(j.bayar)}</td></tr>${j.kembali ? `<tr><td>Kembali</td><td class="r">${fmt(j.kembali)}</td></tr>` : ''}`}</table><hr>
  <div class="c pre">${esc(st.catatanStruk || '')}</div>`;
  return { css, html };
}
function strukText(j) {
  const st = S.settings;
  return [`*${st.namaToko}*`, `Nota ${j.no}`, fmtTgl(j.tgl), '',
    ...j.items.map(it => `${it.nama}\n  ${fmt(it.qty)} ${it.satuan} x ${fmt(it.harga)} = ${fmt(it.qty * it.harga)}`), '',
    j.diskon ? `Diskon: -${fmt(j.diskon)}` : '', `*TOTAL: ${rp(j.total)}*`,
    j.metode === 'tempo' ? `Uang muka: ${rp(j.bayar)}\nSisa: ${rp(j.total - j.bayar)}\nJatuh tempo: ${fmtDate(j.jatuhTempo)}` : `Bayar (${METODE[j.metode]}): ${rp(j.bayar)}`,
    '', 'Terima kasih.'].filter(x => x !== '').join('\n');
}
function notaModal(j, baru) {
  const p = S.pelanggan.find(x => x.id === j.pelangganId);
  const retur = S.returJual.filter(r => r.jualId === j.id);
  openModal(`<h3>${baru ? '✓ Penjualan tersimpan' : 'Nota ' + esc(j.no)}</h3>
    <div class="struk-preview">${strukParts(j).html}</div>
    ${retur.length ? `<p class="small">Retur: ${retur.map(r => `${esc(r.no)} (${rp(r.total)})`).join(', ')}</p>` : ''}
    ${j.metode === 'tempo' ? `<p class="small">Sisa piutang sekarang: <b>${rp(sisaP(j))}</b></p>` : ''}
    <div class="btns"><button class="btn primary" id="nPrint">Cetak struk</button>
    <a class="btn" target="_blank" rel="noopener" href="${waLink(p && p.telp, strukText(j))}">Kirim via WhatsApp</a>
    ${!baru && canAct(j.cabang) ? '<button class="btn" id="nRetur">Retur</button>' : ''}
    <button class="btn" data-close>Tutup</button></div>`, box => {
    box.querySelector('#nPrint').onclick = () => { const s = strukParts(j); printDoc(s.html, s.css); };
    const r = box.querySelector('#nRetur'); if (r) r.onclick = () => returJualModal(j);
  });
}

/* ================= DAFTAR PENJUALAN & RETUR ================= */
let pjTab = 'jual', pjf = { dari: '', sampai: '', cab: '', met: '', q: '' };
VIEWS.penjualan = function () {
  if (!pjf.dari) { pjf.dari = addDays(new Date(), -6); pjf.sampai = localDate(); }
  $('#view').innerHTML = tabsHtml([['jual', 'Penjualan'], ['retur', 'Retur Penjualan']], pjTab) + `
  <div class="toolbar">
    ${isOwner() ? `<select id="fCab"><option value="">Semua cabang</option>${cabOptions(S.cabang, pjf.cab)}</select>` : ''}
    ${pjTab === 'jual' ? `<select id="fMet"><option value="">Semua cara bayar</option>${Object.entries(METODE).map(([k, v]) => `<option value="${k}" ${pjf.met === k ? 'selected' : ''}>${v}</option>`).join('')}</select>` : ''}
    <input type="date" id="fDari" value="${pjf.dari}"> <input type="date" id="fSampai" value="${pjf.sampai}">
    <input type="search" id="fQ" placeholder="Cari no. nota / pelanggan…" value="${esc(pjf.q)}">
    <span class="grow"></span><button class="btn sm" id="fCsv">Unduh CSV</button>
  </div><p class="small" id="fInfo"></p><div class="tbl-wrap" id="fTbl"></div>`;
  bindTabs(t => pjTab = t);
  const inRange = x => { const d = dOf(x.tgl); return (!pjf.dari || d >= pjf.dari) && (!pjf.sampai || d <= pjf.sampai) && inScope(x.cabang) && (!pjf.cab || x.cabang === pjf.cab); };
  const listJ = () => S.jual.filter(j => inRange(j) && (!pjf.met || j.metode === pjf.met) && (!pjf.q || (j.no + ' ' + j.pelangganNama).toLowerCase().includes(pjf.q.toLowerCase()))).reverse();
  const listR = () => S.returJual.filter(r => inRange(r) && (!pjf.q || (r.no + ' ' + r.jualNo + ' ' + r.pelangganNama).toLowerCase().includes(pjf.q.toLowerCase()))).reverse();
  const draw = () => {
    if (pjTab === 'jual') {
      const L = listJ();
      $('#fInfo').textContent = `${L.length} nota · total ${rp(sum(L, j => j.total))}`;
      $('#fTbl').innerHTML = L.length ? `<table><thead><tr><th>No. nota</th><th>Waktu</th><th>Cabang</th><th>Pelanggan</th><th class="n">Item</th><th class="n">Total</th><th>Bayar</th><th>Kasir</th><th></th></tr></thead><tbody>
      ${L.slice(0, 400).map(j => `<tr><td><b>${esc(j.no)}</b></td><td>${fmtTgl(j.tgl)}</td><td>${esc(cabNama(j.cabang))}</td><td>${esc(j.pelangganNama || 'Umum')}</td><td class="n">${j.items.length}</td><td class="n">${rp(j.total)}${j.returNilai ? `<br><small class="minus">retur ${rp(j.returNilai)}</small>` : ''}</td>
        <td>${j.metode === 'tempo' ? (sisaP(j) > 0.009 ? `<span class="badge b-amber">Tempo · sisa ${rp(sisaP(j))}</span>` : '<span class="badge b-green">Tempo · lunas</span>') : `<span class="badge b-gray">${METODE[j.metode]}</span>`}</td>
        <td>${esc(j.oleh)}</td><td><div class="btns"><button class="btn sm" data-lihat="${j.id}">Lihat</button>${canAct(j.cabang) ? `<button class="btn sm" data-retur="${j.id}">Retur</button>` : ''}</div></td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">Tidak ada penjualan pada periode ini.</div>';
      $$('[data-lihat]').forEach(b => b.onclick = () => notaModal(S.jual.find(x => x.id === b.dataset.lihat)));
      $$('[data-retur]').forEach(b => b.onclick = () => returJualModal(S.jual.find(x => x.id === b.dataset.retur)));
    } else {
      const L = listR();
      $('#fInfo').textContent = `${L.length} retur · total ${rp(sum(L, r => r.total))}`;
      $('#fTbl').innerHTML = L.length ? `<table><thead><tr><th>No. retur</th><th>Waktu</th><th>Dari nota</th><th>Cabang</th><th>Pelanggan</th><th>Item</th><th class="n">Nilai</th><th class="n">Potong piutang</th><th class="n">Uang kembali</th><th>Alasan</th><th>Oleh</th></tr></thead><tbody>
      ${L.map(r => `<tr><td><b>${esc(r.no)}</b></td><td>${fmtTgl(r.tgl)}</td><td>${esc(r.jualNo)}</td><td>${esc(cabNama(r.cabang))}</td><td>${esc(r.pelangganNama || 'Umum')}</td>
        <td class="wrap">${r.items.map(i => `${fmt(i.qty)} ${esc(i.satuan)} ${esc(i.nama)}`).join('<br>')}</td><td class="n">${rp(r.total)}</td><td class="n">${rp(r.potongPiutang)}</td><td class="n">${rp(r.refund)}</td><td class="wrap">${esc(r.alasan)}</td><td>${esc(r.oleh)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">Belum ada retur penjualan pada periode ini.</div>';
    }
  };
  draw();
  const bind = (id, k, ev = 'onchange') => { const el = $('#' + id); if (el) el[ev] = e => { pjf[k] = e.target.value; draw(); }; };
  bind('fCab', 'cab'); bind('fMet', 'met'); bind('fDari', 'dari'); bind('fSampai', 'sampai'); bind('fQ', 'q', 'oninput');
  $('#fCsv').onclick = () => {
    if (pjTab === 'jual') {
      const rows = [['No', 'Tanggal', 'Jam', 'Cabang', 'Pelanggan', 'Item', 'Satuan', 'Qty', 'Harga', 'Jumlah', 'Diskon nota', 'Total nota', 'Cara bayar', 'Kasir']];
      listJ().forEach(j => j.items.forEach((it, i) => rows.push([j.no, dOf(j.tgl), new Date(j.tgl).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), cabNama(j.cabang), j.pelangganNama || 'Umum', it.nama, it.satuan, it.qty, it.harga, r2(it.qty * it.harga), i ? '' : j.diskon, i ? '' : j.total, METODE[j.metode], j.oleh])));
      downloadFile(`penjualan-${pjf.dari}_${pjf.sampai}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
    } else {
      const rows = [['No retur', 'Tanggal', 'Dari nota', 'Cabang', 'Pelanggan', 'Item', 'Qty', 'Satuan', 'Harga', 'Alasan', 'Oleh']];
      listR().forEach(r => r.items.forEach(it => rows.push([r.no, dOf(r.tgl), r.jualNo, cabNama(r.cabang), r.pelangganNama, it.nama, it.qty, it.satuan, it.harga, r.alasan, r.oleh])));
      downloadFile(`retur-penjualan-${pjf.dari}_${pjf.sampai}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
    }
  };
};

function returJualModal(j) {
  const sisaItem = it => r2(it.qty - (it.retur || 0));
  if (!j.items.some(it => sisaItem(it) > 0)) return toast('Semua item di nota ini sudah diretur.', true);
  openModal(`<h3>Retur penjualan · ${esc(j.no)}</h3>
    <p class="small">${fmtTgl(j.tgl)} · ${esc(j.pelangganNama || 'Umum')} · ${esc(cabNama(j.cabang))}. Barang yang diretur kembali menambah stok cabang ${esc(cabNama(j.cabang))}.</p>
    <form id="fRJ"><div class="tbl-wrap"><table><thead><tr><th>Item</th><th class="n">Dibeli</th><th class="n">Harga</th><th class="n">Qty retur</th></tr></thead><tbody>
    ${j.items.map((it, i) => `<tr><td class="wrap">${esc(it.nama)}</td><td class="n">${fmt(it.qty)}${it.retur ? `<br><small>sdh retur ${fmt(it.retur)}</small>` : ''}</td><td class="n">${fmt(it.harga)}</td>
      <td class="n"><input class="cell" type="number" step="any" min="0" max="${sisaItem(it)}" data-i="${i}" value="0" ${sisaItem(it) <= 0 ? 'disabled' : ''}></td></tr>`).join('')}</tbody></table></div>
    <p id="rjInfo" class="info" style="margin-top:12px"></p>
    <label>Alasan retur <input name="alasan" required maxlength="140" placeholder="mis. ukuran salah, barang cacat"></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan retur</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
    const calc = () => {
      let tot = 0;
      box.querySelectorAll('input.cell').forEach(inp => { const q = parseNum(inp.value) || 0; tot += q * j.items[+inp.dataset.i].harga; });
      tot = r2(Math.min(tot, j.total - (j.returNilai || 0)));
      const sp = j.metode === 'tempo' ? Math.max(0, sisaP(j)) : 0, pot = Math.min(tot, sp);
      box.querySelector('#rjInfo').innerHTML = `Nilai retur <b>${rp(tot)}</b>${pot ? ` · potong piutang ${rp(pot)}` : ''} · uang dikembalikan ke pelanggan <b>${rp(tot - pot)}</b>`;
    };
    box.querySelectorAll('input.cell').forEach(inp => inp.oninput = calc); calc();
    box.querySelector('#fRJ').onsubmit = e => {
      e.preventDefault();
      const lines = [...box.querySelectorAll('input.cell')].map(inp => ({ i: +inp.dataset.i, q: r2(parseNum(inp.value) || 0) })).filter(l => l.q > 0);
      if (!lines.length) return toast('Isi jumlah barang yang diretur.', true);
      const alasan = e.target.alasan.value.trim();
      run(s => {
        const x = s.jual.find(y => y.id === j.id); if (!x) throw new Error('Nota tidak ditemukan.');
        if (!canAct(x.cabang)) throw new Error('Tidak berhak.');
        const no = nextNo(s, 'returJual', 'RJ', x.cabang);
        let tot = 0; const items = [];
        lines.forEach(l => {
          const it = x.items[l.i];
          if (l.q > r2(it.qty - (it.retur || 0)) + 1e-9) throw new Error(`Qty retur ${it.nama} melebihi yang dibeli.`);
          it.retur = r2((it.retur || 0) + l.q);
          moveStock(s, { jenis: 'returjual', barangId: it.barangId, cabang: x.cabang, qty: l.q, ref: no, ket: 'Retur ' + x.no });
          tot += l.q * it.harga;
          items.push({ barangId: it.barangId, nama: it.nama, satuan: it.satuan, qty: l.q, harga: it.harga, hpp: it.hpp || 0 });
        });
        tot = r2(Math.min(tot, x.total - (x.returNilai || 0)));
        const pot = x.metode === 'tempo' ? Math.min(tot, Math.max(0, sisaP(x))) : 0;
        x.potongRetur = r2((x.potongRetur || 0) + pot);
        x.returNilai = r2((x.returNilai || 0) + tot);
        s.returJual.push({ id: uid(), no, tgl: nowIso(), cabang: x.cabang, jualId: x.id, jualNo: x.no, pelangganNama: x.pelangganNama, items, total: tot, potongPiutang: r2(pot), refund: r2(tot - pot), alasan, oleh: me.nama });
      }, 'Retur tersimpan, stok bertambah kembali');
    };
  }, true);
}

/* ================= PIUTANG ================= */
let ptTab = 'tagihan', ptPel = '';
VIEWS.piutang = function () {
  const list = piutangList().sort((a, b) => (a.jatuhTempo || '').localeCompare(b.jatuhTempo || '') || a.tgl.localeCompare(b.tgl));
  $('#view').innerHTML = tabsHtml([['tagihan', 'Daftar Tagihan Piutang'], ['pelanggan', 'Daftar Piutang'], ['terima', 'Penerimaan Piutang']], ptTab) + '<div id="ptBody"></div>';
  bindTabs(t => ptTab = t);
  const body = $('#ptBody');
  if (ptTab === 'tagihan') {
    body.innerHTML = `<p class="small">${list.length} nota belum lunas · total sisa <b>${rp(sum(list, sisaP))}</b></p>` + (list.length ? `<div class="tbl-wrap"><table><thead><tr><th>No. nota</th><th>Tanggal</th><th>Pelanggan</th><th>Cabang</th><th class="n">Total</th><th class="n">Sudah dibayar</th><th class="n">Sisa</th><th>Jatuh tempo</th><th></th></tr></thead><tbody>
    ${list.map(j => `<tr><td><b>${esc(j.no)}</b></td><td>${fmtDate(dOf(j.tgl))}</td><td>${esc(j.pelangganNama)}</td><td>${esc(cabNama(j.cabang))}</td><td class="n">${rp(j.total)}</td><td class="n">${rp((j.terbayar || 0) + (j.potongRetur || 0))}</td><td class="n"><b>${rp(sisaP(j))}</b></td><td>${jtBadge(j.jatuhTempo)}</td>
      <td><div class="btns"><button class="btn sm primary" data-bayar="${j.id}">Terima bayar</button><button class="btn sm" data-nota="${j.id}">Nota</button></div></td></tr>`).join('')}</tbody></table></div>` : '<div class="card empty-state">Tidak ada piutang. 👍</div>');
    $$('[data-bayar]').forEach(b => b.onclick = () => { const j = S.jual.find(x => x.id === b.dataset.bayar); bayarModal(j.pelangganId, j.id); });
    $$('[data-nota]').forEach(b => b.onclick = () => notaModal(S.jual.find(x => x.id === b.dataset.nota)));
  } else if (ptTab === 'pelanggan') {
    const g = {};
    list.forEach(j => { (g[j.pelangganId] = g[j.pelangganId] || { id: j.pelangganId, nama: j.pelangganNama, nota: [] }).nota.push(j); });
    const rows = Object.values(g).sort((a, b) => sum(b.nota, sisaP) - sum(a.nota, sisaP));
    body.innerHTML = rows.length ? `<div class="tbl-wrap"><table><thead><tr><th>Pelanggan</th><th>Telp/WA</th><th class="n">Nota</th><th class="n">Total sisa</th><th>Jatuh tempo terdekat</th><th></th></tr></thead><tbody>
    ${rows.map(r => { const p = S.pelanggan.find(x => x.id === r.id) || {}; return `<tr><td><b>${esc(r.nama)}</b></td><td>${esc(p.telp || '–')}</td><td class="n">${r.nota.length}</td><td class="n"><b>${rp(sum(r.nota, sisaP))}</b></td><td>${jtBadge(r.nota[0].jatuhTempo)}</td>
      <td><div class="btns"><button class="btn sm primary" data-bp="${esc(r.id)}">Terima bayar</button><button class="btn sm" data-cetak="${esc(r.id)}">Cetak tagihan</button><a class="btn sm" target="_blank" rel="noopener" href="${waLink(p.telp, tagihanText(r.id))}">WhatsApp</a></div></td></tr>`; }).join('')}</tbody></table></div>` : '<div class="card empty-state">Tidak ada piutang. 👍</div>';
    $$('[data-bp]').forEach(b => b.onclick = () => bayarModal(b.dataset.bp));
    $$('[data-cetak]').forEach(b => b.onclick = () => cetakTagihan(b.dataset.cetak));
  } else {
    const pels = [...new Set(list.map(j => j.pelangganId))].map(id => S.pelanggan.find(p => p.id === id) || { id, nama: (list.find(j => j.pelangganId === id) || {}).pelangganNama });
    const hist = S.bayar.filter(b => inScope(b.cabang)).slice(-100).reverse();
    body.innerHTML = `<div class="card mb"><h3>Terima pembayaran piutang</h3>
      ${pels.length ? `<div class="row2"><label>Pelanggan <select id="tpPel"><option value="">— pilih —</option>${sortNama(pels).map(p => `<option value="${esc(p.id)}" ${p.id === ptPel ? 'selected' : ''}>${esc(p.nama)}</option>`).join('')}</select></label>
      <label>&nbsp;<button class="btn primary block" id="tpGo">Lanjut</button></label></div>` : '<div class="empty-state">Tidak ada pelanggan yang punya piutang.</div>'}</div>
      <div class="card"><h3>Riwayat penerimaan piutang</h3>
      ${hist.length ? `<div class="tbl-wrap"><table><thead><tr><th>No.</th><th>Waktu</th><th>Pelanggan</th><th class="n">Jumlah</th><th>Cara</th><th>Untuk nota</th><th>Oleh</th><th></th></tr></thead><tbody>
      ${hist.map(b => `<tr><td>${esc(b.no)}</td><td>${fmtTgl(b.tgl)}</td><td>${esc(b.pelangganNama)}</td><td class="n">${rp(b.jumlah)}</td><td>${METODE[b.metode] || b.metode}</td><td class="wrap"><small>${b.alokasi.map(a => `${esc(a.no)} (${rp(a.jumlah)})`).join(', ')}</small></td><td>${esc(b.oleh)}</td><td><button class="btn sm" data-kw="${b.id}">Kwitansi</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state">Belum ada.</div>'}</div>`;
    const go2 = $('#tpGo'); if (go2) go2.onclick = () => { ptPel = $('#tpPel').value; if (!ptPel) return toast('Pilih pelanggan.', true); bayarModal(ptPel); };
    $$('[data-kw]').forEach(b => b.onclick = () => cetakKwitansi(S.bayar.find(x => x.id === b.dataset.kw)));
  }
};
function tagihanText(pid) {
  const L = piutangList().filter(j => j.pelangganId === pid);
  const nama = L[0] ? L[0].pelangganNama : '';
  return [`Yth. ${nama},`, `Berikut tagihan di *${S.settings.namaToko}*:`, '',
    ...L.map(j => `• Nota ${j.no} (${fmtDate(dOf(j.tgl))}) sisa ${rp(sisaP(j))}, jatuh tempo ${fmtDate(j.jatuhTempo)}`), '',
    `*Total: ${rp(sum(L, sisaP))}*`, '', 'Terima kasih.'].join('\n');
}
function cetakTagihan(pid) {
  const L = piutangList().filter(j => j.pelangganId === pid);
  if (!L.length) return;
  const p = S.pelanggan.find(x => x.id === pid) || { nama: L[0].pelangganNama };
  printDoc(kopSurat(L[0].cabang, 'TAGIHAN', fmtDate(localDate())) +
    `<p>Kepada Yth.<br><b>${esc(p.nama)}</b><br>${esc(p.alamat || '')} ${p.telp ? '· ' + esc(p.telp) : ''}</p>
    <table><thead><tr><th>No. nota</th><th>Tanggal</th><th>Jatuh tempo</th><th class="r">Total</th><th class="r">Dibayar</th><th class="r">Sisa</th></tr></thead><tbody>
    ${L.map(j => `<tr><td>${esc(j.no)}</td><td>${fmtDate(dOf(j.tgl))}</td><td>${fmtDate(j.jatuhTempo)}</td><td class="r">${rp(j.total)}</td><td class="r">${rp((j.terbayar || 0) + (j.potongRetur || 0))}</td><td class="r">${rp(sisaP(j))}</td></tr>`).join('')}
    <tr><td colspan="5" class="r"><b>TOTAL TAGIHAN</b></td><td class="r"><b>${rp(sum(L, sisaP))}</b></td></tr></tbody></table>
    <p style="margin-top:40px">Hormat kami,<br><br><br>${esc(S.settings.namaToko)}</p>`, A4CSS);
}
function cetakKwitansi(b) {
  printDoc(kopSurat(b.cabang, 'KWITANSI', esc(b.no)) +
    `<table><tr><td style="width:180px">Telah terima dari</td><td><b>${esc(b.pelangganNama)}</b></td></tr>
    <tr><td>Uang sejumlah</td><td><b style="font-size:16px">${rp(b.jumlah)}</b></td></tr>
    <tr><td>Untuk pembayaran</td><td>Piutang nota ${b.alokasi.map(a => `${esc(a.no)} (${rp(a.jumlah)})`).join(', ')}</td></tr>
    <tr><td>Cara bayar</td><td>${METODE[b.metode] || b.metode}${b.ket ? ' · ' + esc(b.ket) : ''}</td></tr>
    <tr><td>Tanggal</td><td>${fmtTgl(b.tgl)}</td></tr></table>
    <p style="margin-top:40px;text-align:right">Penerima,<br><br><br>${esc(b.oleh)}</p>`, A4CSS);
}
function bayarModal(pid, onlyId) {
  const L = piutangList().filter(j => j.pelangganId === pid && (!onlyId || j.id === onlyId)).sort((a, b) => (a.jatuhTempo || '').localeCompare(b.jatuhTempo || '') || a.tgl.localeCompare(b.tgl));
  if (!L.length) return toast('Tidak ada piutang.', true);
  const tot = r2(sum(L, sisaP));
  openModal(`<h3>Terima pembayaran · ${esc(L[0].pelangganNama)}</h3>
    <div class="tbl-wrap mb"><table><thead><tr><th>Nota</th><th>Jatuh tempo</th><th class="n">Sisa</th></tr></thead><tbody>${L.map(j => `<tr><td>${esc(j.no)}</td><td>${jtBadge(j.jatuhTempo)}</td><td class="n">${rp(sisaP(j))}</td></tr>`).join('')}</tbody></table></div>
    <form id="fBP"><div class="row2"><label>Jumlah dibayar (Rp) <input type="number" name="jml" step="any" min="1" max="${tot}" value="${tot}" required></label>
    <label>Cara bayar <select name="met"><option value="tunai">Tunai</option><option value="transfer">Transfer</option></select></label></div>
    <label>Keterangan <input name="ket" maxlength="120" placeholder="opsional"></label>
    <p class="small">Pembayaran dialokasikan ke nota dengan jatuh tempo paling awal lebih dulu.</p>
    <div class="btns"><button class="btn primary" type="submit">Simpan pembayaran</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
    box.querySelector('#fBP').onsubmit = async e => {
      e.preventDefault();
      const jml = r2(parseNum(e.target.jml.value)), met = e.target.met.value, ket = e.target.ket.value.trim();
      if (!(jml > 0)) return toast('Jumlah belum benar.', true);
      const id = uid();
      const ok = await run(s => {
        const list = s.jual.filter(j => j.metode === 'tempo' && j.pelangganId === pid && sisaP(j) > 0.009 && (!onlyId || j.id === onlyId) && (isOwner() || j.cabang === me.cabang))
          .sort((a, b) => (a.jatuhTempo || '').localeCompare(b.jatuhTempo || '') || a.tgl.localeCompare(b.tgl));
        const ts = r2(sum(list, sisaP));
        if (!list.length) throw new Error('Piutang sudah lunas.');
        if (jml > ts + 0.009) throw new Error(`Jumlah melebihi sisa piutang (${rp(ts)}).`);
        let rest = jml; const alokasi = [];
        for (const j of list) {
          if (rest <= 0.009) break;
          const a = r2(Math.min(rest, sisaP(j)));
          j.terbayar = r2((j.terbayar || 0) + a); rest = r2(rest - a);
          alokasi.push({ jualId: j.id, no: j.no, jumlah: a });
        }
        const cabId = isOwner() ? list[0].cabang : me.cabang;
        s.bayar.push({ id, no: nextNo(s, 'bayar', 'BP', cabId), tgl: nowIso(), cabang: cabId, pelangganId: pid, pelangganNama: list[0].pelangganNama, jumlah: jml, metode: met, alokasi, ket, oleh: me.nama });
      }, 'Pembayaran piutang tersimpan');
      if (ok) { const b = S.bayar.find(x => x.id === id); if (b && confirm('Cetak kwitansi?')) cetakKwitansi(b); }
    };
  });
}

/* ================= PEMBELIAN & RETUR ================= */
let pbTab = 'input', beliDraft = null, pbf = { dari: '', sampai: '', q: '' };
VIEWS.pembelian = function () {
  if (!pbf.dari) { pbf.dari = addDays(new Date(), -30); pbf.sampai = localDate(); }
  $('#view').innerHTML = tabsHtml([['input', 'Input Pembelian'], ['daftar', 'Daftar Pembelian'], ['retur', 'Retur Pembelian']], pbTab) + '<div id="pbBody"></div>';
  bindTabs(t => pbTab = t);
  const body = $('#pbBody');
  if (pbTab === 'input') {
    if (!beliDraft || !canAct(beliDraft.cabang)) beliDraft = { cabang: defCab(), vendorId: '', noFaktur: '', items: [], updateHarga: true, ket: '' };
    const D = beliDraft;
    body.innerHTML = `<div class="card">
      <div class="row3">
        <label>Masuk ke cabang <select id="bCab">${cabOptions(myCabs(), D.cabang)}</select></label>
        <label>Vendor / supplier <select id="bVen"><option value="">— pilih —</option>${sortNama(S.vendor).map(v => `<option value="${esc(v.id)}" ${v.id === D.vendorId ? 'selected' : ''}>${esc(v.nama)}</option>`).join('')}</select></label>
        <label>No. faktur supplier <input id="bFak" value="${esc(D.noFaktur)}" maxlength="40" placeholder="opsional"></label>
      </div>
      <div class="btns mb"><button class="btn sm" id="bVenBaru">+ Vendor baru</button></div>
      <div class="row2"><label>Cari item <input type="search" id="bq" placeholder="ketik nama/kode…" autocomplete="off"></label>
      <label>Pilih item <select id="bSel">${sortNama(S.barang.filter(b => !b.nonaktif)).map(b => `<option value="${esc(b.id)}">${esc(b.nama)} — ${esc(b.kode)}</option>`).join('')}</select></label></div>
      <button class="btn mb" id="bAdd">+ Tambahkan ke daftar</button>
      <div class="tbl-wrap" id="bTbl"></div>
      <label class="chk" style="margin:12px 0"><input type="checkbox" id="bUpd" ${D.updateHarga ? 'checked' : ''}> Perbarui harga beli di master Item sesuai pembelian ini</label>
      <label>Catatan <input id="bKet" value="${esc(D.ket)}" maxlength="120"></label>
      <button class="btn primary btn-save" id="bSimpan">Simpan pembelian</button></div>`;
    const draw = () => {
      if (!D.items.length) { $('#bTbl').innerHTML = '<div class="empty-state">Belum ada item.</div>'; return; }
      $('#bTbl').innerHTML = `<table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Harga beli</th><th class="n">Jumlah</th><th></th></tr></thead><tbody>
        ${D.items.map((it, i) => `<tr><td>${esc(it.nama)} <small>(${esc(it.satuan)})</small></td>
        <td class="n"><input class="cell" type="number" step="any" min="0" data-i="${i}" data-f="qty" value="${esc(it.qty)}"></td>
        <td class="n"><input class="cell" type="number" step="any" min="0" data-i="${i}" data-f="harga" value="${esc(it.harga)}"></td>
        <td class="n" id="bs${i}">${fmt((+it.qty || 0) * (+it.harga || 0))}</td><td><button class="btn sm danger" data-del="${i}">✕</button></td></tr>`).join('')}
        <tr><td colspan="3" class="n"><b>Total</b></td><td class="n"><b id="bTot">${rp(sum(D.items, it => (+it.qty || 0) * (+it.harga || 0)))}</b></td><td></td></tr></tbody></table>`;
      $$('#bTbl input.cell').forEach(inp => inp.oninput = () => {
        const it = D.items[+inp.dataset.i]; it[inp.dataset.f] = inp.value;
        $('#bs' + inp.dataset.i).textContent = fmt((+it.qty || 0) * (+it.harga || 0));
        $('#bTot').textContent = rp(sum(D.items, x => (+x.qty || 0) * (+x.harga || 0)));
      });
      $$('#bTbl [data-del]').forEach(b => b.onclick = () => { D.items.splice(+b.dataset.del, 1); draw(); });
    };
    draw();
    $('#bq').oninput = e => {
      const q = e.target.value.toLowerCase(); const sel = $('#bSel'); let first = null;
      [...sel.options].forEach(o => { const sh = !q || o.text.toLowerCase().includes(q); o.hidden = !sh; if (sh && !first) first = o; });
      if (first && (!sel.selectedOptions[0] || sel.selectedOptions[0].hidden)) sel.value = first.value;
    };
    $('#bAdd').onclick = () => {
      const b = brg($('#bSel').value); if (!b) return;
      if (D.items.some(i => i.barangId === b.id)) return toast('Item sudah ada di daftar.', true);
      D.items.push({ barangId: b.id, nama: b.nama, satuan: b.satuan, qty: '', harga: b.hargaBeli || '' }); draw();
      const inp = $(`#bTbl input[data-i="${D.items.length - 1}"][data-f="qty"]`); if (inp) inp.focus();
    };
    $('#bCab').onchange = e => D.cabang = e.target.value;
    $('#bVen').onchange = e => D.vendorId = e.target.value;
    $('#bFak').oninput = e => D.noFaktur = e.target.value;
    $('#bUpd').onchange = e => D.updateHarga = e.target.checked;
    $('#bKet').oninput = e => D.ket = e.target.value;
    $('#bVenBaru').onclick = () => vendorModal(null, id => { D.vendorId = id; });
    $('#bSimpan').onclick = async () => {
      if (!D.vendorId) return toast('Pilih vendor.', true);
      if (!D.items.length) return toast('Tambahkan item.', true);
      for (const it of D.items) if (!(parseNum(it.qty) > 0)) return toast(`Qty ${it.nama} belum diisi.`, true);
      const snap = JSON.parse(JSON.stringify(D));
      const ok = await run(s => {
        const no = nextNo(s, 'beli', 'PB', snap.cabang);
        const items = snap.items.map(it => {
          const qty = r2(parseNum(it.qty)), harga = r2(parseNum(it.harga) || 0);
          moveStock(s, { jenis: 'beli', barangId: it.barangId, cabang: snap.cabang, qty, ref: no, ket: snap.noFaktur });
          const b = s.barang.find(x => x.id === it.barangId);
          if (snap.updateHarga && harga > 0) b.hargaBeli = harga;
          return { barangId: b.id, nama: b.nama, satuan: b.satuan, qty, harga };
        });
        const v = s.vendor.find(x => x.id === snap.vendorId);
        s.beli.push({ id: uid(), no, tgl: nowIso(), cabang: snap.cabang, vendorId: snap.vendorId, vendorNama: v ? v.nama : '', noFaktur: snap.noFaktur, items, total: r2(sum(items, i => i.qty * i.harga)), ket: snap.ket, oleh: me.nama });
      }, 'Pembelian tersimpan, stok bertambah');
      if (ok) { beliDraft = null; render(); }
    };
  } else {
    const inR = x => { const d = dOf(x.tgl); return inScope(x.cabang) && (!pbf.dari || d >= pbf.dari) && (!pbf.sampai || d <= pbf.sampai) && (!pbf.q || (x.no + ' ' + x.vendorNama + ' ' + (x.noFaktur || '')).toLowerCase().includes(pbf.q.toLowerCase())); };
    body.innerHTML = `<div class="toolbar"><input type="date" id="pDari" value="${pbf.dari}"><input type="date" id="pSampai" value="${pbf.sampai}"><input type="search" id="pQ" placeholder="Cari no./vendor/faktur…" value="${esc(pbf.q)}"></div><div class="tbl-wrap" id="pTbl"></div>`;
    const draw = () => {
      if (pbTab === 'daftar') {
        const L = S.beli.filter(inR).reverse();
        $('#pTbl').innerHTML = L.length ? `<table><thead><tr><th>No.</th><th>Waktu</th><th>Cabang</th><th>Vendor</th><th>Faktur</th><th>Item</th><th class="n">Total</th><th>Oleh</th><th></th></tr></thead><tbody>
        ${L.map(b => `<tr><td><b>${esc(b.no)}</b></td><td>${fmtTgl(b.tgl)}</td><td>${esc(cabNama(b.cabang))}</td><td>${esc(b.vendorNama)}</td><td>${esc(b.noFaktur || '–')}</td><td class="wrap"><small>${b.items.map(i => `${fmt(i.qty)} ${esc(i.satuan)} ${esc(i.nama)}${i.retur ? ` (retur ${fmt(i.retur)})` : ''}`).join('<br>')}</small></td><td class="n">${rp(b.total)}</td><td>${esc(b.oleh)}</td>
          <td>${canAct(b.cabang) ? `<button class="btn sm" data-rb="${b.id}">Retur</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">Tidak ada pembelian pada periode ini.</div>';
        $$('[data-rb]').forEach(x => x.onclick = () => returBeliModal(S.beli.find(b => b.id === x.dataset.rb)));
      } else {
        const L = S.returBeli.filter(inR).reverse();
        $('#pTbl').innerHTML = `<p class="small" style="padding:10px 12px 0">Untuk membuat retur pembelian, buka tab <b>Daftar Pembelian</b> lalu klik <b>Retur</b> pada faktur yang bersangkutan.</p>` + (L.length ? `<table><thead><tr><th>No. retur</th><th>Waktu</th><th>Cabang</th><th>Vendor</th><th>Dari pembelian</th><th>Item</th><th class="n">Nilai</th><th>Alasan</th><th>Oleh</th></tr></thead><tbody>
        ${L.map(r => `<tr><td><b>${esc(r.no)}</b></td><td>${fmtTgl(r.tgl)}</td><td>${esc(cabNama(r.cabang))}</td><td>${esc(r.vendorNama)}</td><td>${esc(r.beliNo)}</td><td class="wrap"><small>${r.items.map(i => `${fmt(i.qty)} ${esc(i.satuan)} ${esc(i.nama)}`).join('<br>')}</small></td><td class="n">${rp(r.total)}</td><td class="wrap">${esc(r.alasan)}</td><td>${esc(r.oleh)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">Belum ada retur pembelian.</div>');
      }
    };
    draw();
    $('#pDari').onchange = e => { pbf.dari = e.target.value; draw(); };
    $('#pSampai').onchange = e => { pbf.sampai = e.target.value; draw(); };
    $('#pQ').oninput = e => { pbf.q = e.target.value; draw(); };
  }
};
function returBeliModal(b) {
  const sisaI = it => r2(it.qty - (it.retur || 0));
  if (!b.items.some(it => sisaI(it) > 0)) return toast('Semua item pembelian ini sudah diretur.', true);
  openModal(`<h3>Retur pembelian · ${esc(b.no)}</h3><p class="small">Vendor ${esc(b.vendorNama)} · stok cabang ${esc(cabNama(b.cabang))} akan berkurang.</p>
    <form id="fRB"><div class="tbl-wrap"><table><thead><tr><th>Item</th><th class="n">Dibeli</th><th class="n">Stok skrg</th><th class="n">Qty retur</th></tr></thead><tbody>
    ${b.items.map((it, i) => `<tr><td class="wrap">${esc(it.nama)}</td><td class="n">${fmt(it.qty)}</td><td class="n">${fmt(qtyOf(S, it.barangId, b.cabang))}</td><td class="n"><input class="cell" type="number" step="any" min="0" max="${sisaI(it)}" data-i="${i}" value="0" ${sisaI(it) <= 0 ? 'disabled' : ''}></td></tr>`).join('')}</tbody></table></div>
    <label style="margin-top:12px">Alasan <input name="alasan" required maxlength="140" placeholder="mis. barang cacat dari pabrik"></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan retur</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
    box.querySelector('#fRB').onsubmit = e => {
      e.preventDefault();
      const lines = [...box.querySelectorAll('input.cell')].map(inp => ({ i: +inp.dataset.i, q: r2(parseNum(inp.value) || 0) })).filter(l => l.q > 0);
      if (!lines.length) return toast('Isi jumlah retur.', true);
      const alasan = e.target.alasan.value.trim();
      run(s => {
        const x = s.beli.find(y => y.id === b.id);
        const no = nextNo(s, 'returBeli', 'RB', x.cabang);
        const items = lines.map(l => {
          const it = x.items[l.i];
          if (l.q > r2(it.qty - (it.retur || 0)) + 1e-9) throw new Error(`Qty retur ${it.nama} melebihi pembelian.`);
          it.retur = r2((it.retur || 0) + l.q);
          moveStock(s, { jenis: 'returbeli', barangId: it.barangId, cabang: x.cabang, qty: l.q, ref: no, ket: 'Retur ' + x.no });
          return { barangId: it.barangId, nama: it.nama, satuan: it.satuan, qty: l.q, harga: it.harga };
        });
        s.returBeli.push({ id: uid(), no, tgl: nowIso(), cabang: x.cabang, beliId: x.id, beliNo: x.no, vendorNama: x.vendorNama, items, total: r2(sum(items, i => i.qty * i.harga)), alasan, oleh: me.nama });
      }, 'Retur pembelian tersimpan');
    };
  }, true);
}

/* ================= SISA STOK ================= */
let stokFilter = { q: '', kat: '', low: false };
VIEWS.stok = function () {
  const kats = [...new Set(S.barang.map(b => b.kategori))].sort();
  $('#view').innerHTML = `<div class="toolbar">
    <input type="search" id="sq" placeholder="Cari nama / kode item…" value="${esc(stokFilter.q)}">
    <select id="sk"><option value="">Semua kategori</option>${kats.map(k => `<option ${k === stokFilter.kat ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>
    <label class="chk"><input type="checkbox" id="sl" ${stokFilter.low ? 'checked' : ''}> Hanya yang perlu restock</label>
    <span class="grow"></span><button class="btn sm" id="csvStok">Unduh CSV</button><button class="btn sm" onclick="window.print()">Cetak</button></div>
    <div class="tbl-wrap" id="stokTbl"></div>
    <div class="legend"><span><i style="background:#fff4e5;border:1px solid #f5c58a"></i>≤ stok minimum</span><span><i style="background:#fde8e8;border:1px solid #f1a5a5"></i>Habis</span><span>Klik baris untuk melihat kartu stok item.</span></div>`;
  const filtered = () => {
    const q = stokFilter.q.toLowerCase();
    return S.barang.filter(b => itemMatch(b, q) && (!stokFilter.kat || b.kategori === stokFilter.kat) &&
      (!stokFilter.low || S.cabang.some(c => inScope(c.id) && qtyOf(S, b.id, c.id) <= b.min)))
      .sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama.localeCompare(b.nama));
  };
  const draw = () => {
    const L = filtered();
    if (!L.length) { $('#stokTbl').innerHTML = '<div class="empty-state">Tidak ada item yang cocok.</div>'; return; }
    $('#stokTbl').innerHTML = `<table><thead><tr><th>Kode</th><th>Nama item</th><th>Satuan</th>${S.cabang.map(c => `<th class="n">${esc(c.nama)}</th>`).join('')}<th class="n">Total</th><th class="n">Min</th><th class="n">Harga jual</th></tr></thead><tbody>
      ${L.map(b => `<tr class="click" data-b="${esc(b.id)}"><td><small>${esc(b.kode)}</small></td><td>${esc(b.nama)}<br><small>${esc(b.kategori)}</small></td><td>${esc(b.satuan)}</td>
        ${S.cabang.map(c => { const q = qtyOf(S, b.id, c.id); return `<td class="n ${stockCls(q, b.min)}">${fmt(q)}</td>`; }).join('')}
        <td class="n"><b>${fmt(sum(S.cabang, c => qtyOf(S, b.id, c.id)))}</b></td><td class="n">${fmt(b.min)}</td><td class="n">${b.hargaJual > 0 ? rp(b.hargaJual) : '<span class="minus">–</span>'}</td></tr>`).join('')}</tbody></table>`;
    $$('#stokTbl tr[data-b]').forEach(tr => tr.onclick = () => { kf = { cab: '', jenis: '', dari: '', sampai: '', q: '', barang: tr.dataset.b }; go('kartu'); });
  };
  draw();
  $('#sq').oninput = e => { stokFilter.q = e.target.value; draw(); };
  $('#sk').onchange = e => { stokFilter.kat = e.target.value; draw(); };
  $('#sl').onchange = e => { stokFilter.low = e.target.checked; draw(); };
  $('#csvStok').onclick = () => {
    const rows = [['Kode', 'Nama', 'Kategori', 'Satuan', ...S.cabang.map(c => c.nama), 'Total', 'Minimum', 'Harga beli', 'Harga jual']];
    filtered().forEach(b => { const qs = S.cabang.map(c => qtyOf(S, b.id, c.id)); rows.push([b.kode, b.nama, b.kategori, b.satuan, ...qs, sum(qs, x => x), b.min, b.hargaBeli, b.hargaJual]); });
    downloadFile(`sisa-stok-${localDate()}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
  };
};

/* ---------- pemilih item (dipakai beberapa form) ---------- */
function itemPickerHtml(selId) {
  return `<label>Cari item <input type="search" class="ipq" placeholder="ketik nama/kode…" autocomplete="off"></label>
  <label>Item <select name="barang" class="ips" required>${sortNama(S.barang.filter(b => !b.nonaktif)).map(b => `<option value="${esc(b.id)}" ${b.id === selId ? 'selected' : ''}>${esc(b.nama)} — ${esc(b.kode)} (${esc(b.satuan)})</option>`).join('')}</select></label>`;
}
function bindItemPicker(root, onChange) {
  const q = root.querySelector('.ipq'), sel = root.querySelector('.ips');
  q.oninput = () => {
    const v = q.value.toLowerCase(); let first = null;
    [...sel.options].forEach(o => { const sh = !v || o.text.toLowerCase().includes(v); o.hidden = !sh; if (sh && !first) first = o; });
    if (first && (!sel.selectedOptions[0] || sel.selectedOptions[0].hidden)) sel.value = first.value;
    onChange();
  };
  sel.onchange = onChange;
}

/* ================= KIRIMAN ANTAR CABANG ================= */
VIEWS.kiriman = function () {
  const all = S.trx.filter(t => t.jenis === 'transfer' && (isOwner() || t.cabang === me.cabang || t.ke === me.cabang)).slice().reverse();
  const jalan = all.filter(t => t.status === 'dikirim');
  const selesai = all.filter(t => t.status !== 'dikirim').slice(0, 50);
  $('#view').innerHTML = `<div class="grid two">
    <div class="card"><h3>Kirim barang ke cabang lain</h3>
      ${S.barang.length ? `<form id="fKirim">${itemPickerHtml()}
      <div class="row2"><label>Dari cabang <select name="dari" id="kmDari">${cabOptions(myCabs(), defCab())}</select></label><label>Ke cabang <select name="ke" id="kmKe"></select></label></div>
      <div class="info" id="kmInfo"></div>
      <div class="row2"><label>Jumlah <input type="number" name="qty" step="any" min="0" required></label><label>Kapal / ekspedisi <input name="ket" maxlength="100" placeholder="opsional"></label></div>
      <button class="btn primary block" type="submit">Kirim barang</button></form>` : '<div class="empty-state">Belum ada item.</div>'}
    </div>
    <div class="card"><h3>Dalam perjalanan</h3>
      ${jalan.length ? jalan.map(t => `<div class="list-item"><div class="grow"><b>${fmt(t.qty)} ${esc(t.satuan)} ${esc(t.barangNama)}</b><br>
        <span class="small">${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))} · ${fmtTgl(t.tgl)} · ${esc(t.oleh)}${t.ket ? ' · ' + esc(t.ket) : ''}</span></div>
        <div class="btns">${isOwner() || t.ke === me.cabang ? `<button class="btn primary sm" data-terima="${t.id}">Terima</button>` : ''}${isOwner() || t.cabang === me.cabang ? `<button class="btn danger sm" data-batal="${t.id}">Batalkan</button>` : ''}</div></div>`).join('')
      : '<div class="empty-state">Tidak ada kiriman yang menunggu.</div>'}
      <p class="small">Stok cabang asal berkurang saat dikirim. Stok cabang tujuan bertambah setelah ditekan <b>Terima</b>.</p>
    </div></div>
  <div class="card" style="margin-top:14px"><h3>Kiriman selesai</h3>
    ${selesai.length ? `<div class="tbl-wrap"><table><thead><tr><th>Dikirim</th><th>Item</th><th>Rute</th><th class="n">Dikirim</th><th class="n">Diterima</th><th>Status</th><th>Catatan</th></tr></thead><tbody>
    ${selesai.map(t => `<tr><td>${fmtTgl(t.tgl)}</td><td>${esc(t.barangNama)}</td><td>${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))}</td><td class="n">${fmt(t.qty)} ${esc(t.satuan)}</td>
      <td class="n">${t.status === 'diterima' ? fmt(t.qtyTerima) + ' ' + esc(t.satuan) : '–'}</td><td>${t.status === 'diterima' ? '<span class="badge b-green">Diterima</span>' : '<span class="badge b-gray">Dibatalkan</span>'}${t.tglTerima ? `<br><small>${fmtTgl(t.tglTerima)} · ${esc(t.diterimaOleh || '')}</small>` : ''}</td>
      <td class="wrap">${esc(t.catatanTerima || '')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state">Belum ada.</div>'}
  </div>`;
  const f = $('#fKirim');
  if (f) {
    const upd = () => {
      const dari = $('#kmDari').value, prev = $('#kmKe').value;
      $('#kmKe').innerHTML = cabOptions(S.cabang.filter(c => c.id !== dari), prev);
      const b = brg(f.barang.value);
      if (b) $('#kmInfo').innerHTML = `Stok di ${esc(cabNama(dari))}: <b>${fmt(qtyOf(S, b.id, dari))}</b> ${esc(b.satuan)} · di ${esc(cabNama($('#kmKe').value))}: <b>${fmt(qtyOf(S, b.id, $('#kmKe').value))}</b>`;
    };
    bindItemPicker(f, upd); $('#kmDari').onchange = upd; $('#kmKe').onchange = upd; upd();
    f.onsubmit = e => {
      e.preventDefault();
      const d = { barang: f.barang.value, dari: f.dari.value, ke: f.ke.value, qty: r2(parseNum(f.qty.value)), ket: f.ket.value.trim() };
      if (!(d.qty > 0)) return toast('Jumlah harus lebih dari 0.', true);
      if (!d.ke || d.ke === d.dari) return toast('Pilih cabang tujuan.', true);
      run(s => {
        const b = s.barang.find(x => x.id === d.barang); const cur = qtyOf(s, b.id, d.dari);
        if (d.qty > cur && !s.settings.stokMinus) throw new Error(`Stok tidak cukup. Sisa di ${cabNama(d.dari)}: ${fmt(cur)} ${b.satuan}.`);
        setQty(s, b.id, d.dari, cur - d.qty);
        addTrx(s, { jenis: 'transfer', barangId: b.id, barangNama: b.nama, satuan: b.satuan, cabang: d.dari, ke: d.ke, qty: d.qty, status: 'dikirim', ket: d.ket, sisa: r2(cur - d.qty) });
      }, 'Barang dikirim — menunggu diterima cabang tujuan');
    };
  }
  $$('[data-terima]').forEach(b => b.onclick = () => {
    const t = S.trx.find(x => x.id === b.dataset.terima);
    openModal(`<h3>Terima kiriman</h3><p><b>${esc(t.barangNama)}</b><br><span class="small">${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))}, dikirim ${fmt(t.qty)} ${esc(t.satuan)}</span></p>
      <form id="fTerima"><label>Jumlah diterima (${esc(t.satuan)}) <input type="number" name="qty" step="any" min="0" max="${t.qty}" value="${t.qty}" required></label>
      <label>Catatan (wajib jika kurang) <input name="cat" maxlength="160" placeholder="mis. 2 batang bengkok"></label>
      <div class="btns"><button class="btn primary" type="submit">Terima & tambah stok</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
      box.querySelector('#fTerima').onsubmit = e => {
        e.preventDefault();
        const qt = r2(parseNum(e.target.qty.value)), cat = e.target.cat.value.trim();
        if (isNaN(qt) || qt < 0 || qt > t.qty) return toast(`Jumlah diterima harus 0 sampai ${fmt(t.qty)}.`, true);
        if (qt < t.qty && !cat) return toast('Isi catatan alasan jumlah kurang.', true);
        run(s => {
          const x = s.trx.find(y => y.id === t.id);
          if (!x || x.status !== 'dikirim') throw new Error('Kiriman ini sudah diproses.');
          setQty(s, x.barangId, x.ke, qtyOf(s, x.barangId, x.ke) + qt);
          Object.assign(x, { status: 'diterima', qtyTerima: qt, tglTerima: nowIso(), diterimaOleh: me.nama, catatanTerima: cat });
        }, 'Kiriman diterima, stok bertambah');
      };
    });
  });
  $$('[data-batal]').forEach(b => b.onclick = () => {
    const t = S.trx.find(x => x.id === b.dataset.batal);
    if (!confirm(`Batalkan kiriman ${fmt(t.qty)} ${t.satuan} ${t.barangNama}? Stok kembali ke ${cabNama(t.cabang)}.`)) return;
    run(s => {
      const x = s.trx.find(y => y.id === t.id);
      if (!x || x.status !== 'dikirim') throw new Error('Kiriman ini sudah diproses.');
      setQty(s, x.barangId, x.cabang, qtyOf(s, x.barangId, x.cabang) + x.qty);
      Object.assign(x, { status: 'batal', tglTerima: nowIso(), diterimaOleh: me.nama, catatanTerima: 'Dibatalkan' });
    }, 'Kiriman dibatalkan');
  });
};

/* ================= STOK OPNAME ================= */
VIEWS.opname = function () {
  $('#view').innerHTML = `<div class="grid two"><div class="card"><h3>Stok opname (hitung fisik)</h3>
    ${S.barang.length ? `<form id="fPy">${itemPickerHtml()}
      <label>Cabang <select name="cabang">${cabOptions(myCabs(), defCab())}</select></label>
      <div class="info" id="pyInfo"></div>
      <div class="row2"><label>Jumlah fisik hasil hitung <input type="number" name="qty" step="any" min="0" required></label>
      <label>Keterangan <input name="ket" maxlength="120" placeholder="opsional"></label></div>
      <button class="btn primary block" type="submit">Simpan hasil opname</button></form>` : '<div class="empty-state">Belum ada item.</div>'}
  </div><div class="card help"><h3>Kapan dipakai?</h3>
    <p>Isi jumlah hasil hitung fisik di gudang. Sistem menyesuaikan stok dan mencatat selisihnya di Kartu Stok.</p>
    <p>Dipakai juga untuk mengisi <b>stok awal</b> saat mulai memakai aplikasi.</p>
    <p class="small">Barang tambahan tanpa pembelian → <b>Barang Masuk</b>. Barang rusak/hilang/free → <b>Barang Keluar</b>.</p></div></div>`;
  const f = $('#fPy'); if (!f) return;
  const upd = () => { const b = brg(f.barang.value); if (b) $('#pyInfo').innerHTML = `Stok sistem di ${esc(cabNama(f.cabang.value))}: <b>${fmt(qtyOf(S, b.id, f.cabang.value))}</b> ${esc(b.satuan)}`; };
  bindItemPicker(f, upd); f.cabang.onchange = upd; upd();
  f.onsubmit = e => {
    e.preventDefault();
    const d = { barang: f.barang.value, cabang: f.cabang.value, qty: r2(parseNum(f.qty.value)), ket: f.ket.value.trim() };
    if (isNaN(d.qty) || d.qty < 0) return toast('Jumlah belum benar.', true);
    if (!canAct(d.cabang)) return toast('Tidak berhak.', true);
    run(s => {
      const b = s.barang.find(x => x.id === d.barang), cur = qtyOf(s, b.id, d.cabang);
      setQty(s, b.id, d.cabang, d.qty);
      addTrx(s, { jenis: 'opname', barangId: b.id, barangNama: b.nama, satuan: b.satuan, cabang: d.cabang, qty: r2(d.qty - cur), fisik: d.qty, sebelum: cur, ket: d.ket, sisa: d.qty });
    }, 'Hasil opname tersimpan');
  };
};

/* ================= LAINNYA: BARANG MASUK / BARANG KELUAR ================= */
const ALASAN = {
  masuk: ['Penyesuaian stok', 'Bonus dari supplier', 'Koreksi salah input', 'Lainnya'],
  keluar: ['Rusak', 'Hilang', 'Free / bonus ke pelanggan', 'Pemakaian sendiri', 'Lainnya']
};
const ADJ_STATUS = { menunggu: ['Menunggu validasi', 'b-amber'], disetujui: ['Disetujui', 'b-green'], ditolak: ['Ditolak', 'b-gray'] };
let adjDraft = { masuk: null, keluar: null };
function adjItemHtml(a, btns) {
  const st = a.jenis === 'keluar' ? ADJ_STATUS[a.status] : null;
  return `<div class="list-item"><div class="grow"><b>${esc(a.no)}</b> · ${esc(a.alasan)} ${st ? `<span class="badge ${st[1]}">${st[0]}</span>` : ''}<br>
    <span class="small">${fmtTgl(a.tgl)} · ${esc(cabNama(a.cabang))} · ${esc(a.oleh)}${a.ket ? ' · ' + esc(a.ket) : ''}</span><br>
    <small>${a.items.map(i => `${fmt(i.qty)} ${esc(i.satuan)} ${esc(i.nama)}`).join(' · ')}</small>
    ${a.nilai ? `<br><small>Nilai (harga beli): <b>${rp(a.nilai)}</b></small>` : ''}
    ${a.status === 'ditolak' ? `<br><small class="minus">Ditolak ${esc(a.validasiOleh)}: ${esc(a.catatanValidasi || '')}</small>` : ''}</div>${btns || ''}</div>`;
}
function adjView(jenis) {
  const isK = jenis === 'keluar';
  if (!adjDraft[jenis] || !canAct(adjDraft[jenis].cabang)) adjDraft[jenis] = { cabang: defCab(), alasan: ALASAN[jenis][0], ket: '', items: [] };
  const D = adjDraft[jenis];
  const hist = S.adj.filter(a => a.jenis === jenis && inScope(a.cabang)).slice(-60).reverse();
  $('#view').innerHTML = `<div class="grid two"><div class="card">
    <h3>${isK ? 'Barang keluar (rusak / hilang / free)' : 'Barang masuk (penyesuaian stok)'}</h3>
    <div class="row2"><label>Cabang <select id="aCab">${cabOptions(myCabs(), D.cabang)}</select></label>
    <label>Alasan <select id="aAl">${ALASAN[jenis].map(a => `<option ${a === D.alasan ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label></div>
    <div id="aPick">${itemPickerHtml()}</div>
    <button class="btn mb" id="aAdd">+ Tambahkan ke daftar</button>
    <div class="tbl-wrap" id="aTbl"></div>
    <label style="margin-top:12px">Keterangan <input id="aKet" maxlength="140" value="${esc(D.ket)}" placeholder="${isK ? 'mis. 3 batang bengkok saat bongkar muat' : 'opsional'}"></label>
    ${isK && !isOwner() ? '<p class="small">Barang keluar dari kasir cabang perlu <b>divalidasi pemilik</b>. Stok langsung berkurang; jika ditolak, stok dikembalikan.</p>' : ''}
    <button class="btn primary btn-save" id="aSave">Simpan ${isK ? 'barang keluar' : 'barang masuk'}</button></div>
    <div class="card"><h3>Riwayat ${isK ? 'barang keluar' : 'barang masuk'}</h3>
    ${hist.length ? hist.map(a => adjItemHtml(a)).join('') : '<div class="empty-state">Belum ada.</div>'}</div></div>`;
  const draw = () => {
    if (!D.items.length) { $('#aTbl').innerHTML = '<div class="empty-state">Belum ada item.</div>'; return; }
    $('#aTbl').innerHTML = `<table><thead><tr><th>Item</th><th class="n">Stok skrg</th><th class="n">Qty</th><th></th></tr></thead><tbody>
      ${D.items.map((it, i) => `<tr><td class="wrap">${esc(it.nama)} <small>(${esc(it.satuan)})</small></td><td class="n">${fmt(qtyOf(S, it.barangId, D.cabang))}</td>
      <td class="n"><input class="cell qty" type="number" step="any" min="0" data-i="${i}" value="${esc(it.qty)}"></td><td><button class="btn sm danger" data-del="${i}">✕</button></td></tr>`).join('')}</tbody></table>`;
    $$('#aTbl input.cell').forEach(inp => inp.oninput = () => D.items[+inp.dataset.i].qty = inp.value);
    $$('#aTbl [data-del]').forEach(b => b.onclick = () => { D.items.splice(+b.dataset.del, 1); draw(); });
  };
  draw();
  bindItemPicker($('#aPick'), () => { });
  $('#aCab').onchange = e => { D.cabang = e.target.value; draw(); };
  $('#aAl').onchange = e => D.alasan = e.target.value;
  $('#aKet').oninput = e => D.ket = e.target.value;
  $('#aAdd').onclick = () => {
    const b = brg($('#aPick .ips').value); if (!b) return;
    if (D.items.some(i => i.barangId === b.id)) return toast('Item sudah ada di daftar.', true);
    D.items.push({ barangId: b.id, nama: b.nama, satuan: b.satuan, qty: '' }); draw();
    const inp = $(`#aTbl input[data-i="${D.items.length - 1}"]`); if (inp) inp.focus();
  };
  $('#aSave').onclick = async () => {
    if (!D.items.length) return toast('Tambahkan item.', true);
    for (const it of D.items) if (!(parseNum(it.qty) > 0)) return toast(`Qty ${it.nama} belum diisi.`, true);
    if (isK && D.alasan === 'Lainnya' && !D.ket.trim()) return toast('Isi keterangan untuk alasan "Lainnya".', true);
    const snap = JSON.parse(JSON.stringify(D));
    const ok = await run(s => {
      const no = nextNo(s, 'adj', isK ? 'BK' : 'BM', snap.cabang);
      const items = snap.items.map(it => {
        const q = r2(parseNum(it.qty));
        moveStock(s, { jenis, barangId: it.barangId, cabang: snap.cabang, qty: q, ref: no, ket: snap.alasan + (snap.ket ? ' · ' + snap.ket : '') });
        const b = s.barang.find(x => x.id === it.barangId);
        return { barangId: b.id, nama: b.nama, satuan: b.satuan, qty: q, hpp: +b.hargaBeli || 0 };
      });
      const auto = !isK || isOwner();
      s.adj.push({
        id: uid(), no, tgl: nowIso(), cabang: snap.cabang, jenis, alasan: snap.alasan, ket: snap.ket.trim(), items,
        nilai: r2(sum(items, i => i.qty * i.hpp)), oleh: me.nama,
        status: isK ? (auto ? 'disetujui' : 'menunggu') : 'ok', validasiOleh: isK && auto ? me.nama : '', tglValidasi: isK && auto ? nowIso() : ''
      });
    }, isK ? (isOwner() ? 'Barang keluar tersimpan' : 'Barang keluar tersimpan — menunggu validasi pemilik') : 'Barang masuk tersimpan');
    if (ok) { adjDraft[jenis] = null; render(); }
  };
}
VIEWS.barangmasuk = () => adjView('masuk');
VIEWS.barangkeluar = () => adjView('keluar');

/* ================= VALIDASI BARANG KELUAR (pemilik) ================= */
VIEWS.validasi = function () {
  const pend = S.adj.filter(a => a.jenis === 'keluar' && a.status === 'menunggu').reverse();
  const done = S.adj.filter(a => a.jenis === 'keluar' && a.status !== 'menunggu').slice(-50).reverse();
  $('#view').innerHTML = `<div class="card mb"><h3>Menunggu validasi (${pend.length})</h3>
    ${pend.length ? pend.map(a => adjItemHtml(a, `<div class="btns"><button class="btn sm primary" data-ok="${a.id}">Setujui</button><button class="btn sm danger" data-no="${a.id}">Tolak</button></div>`)).join('')
      : '<div class="empty-state">Tidak ada barang keluar yang perlu divalidasi.</div>'}
    <p class="small">Stok sudah berkurang saat kasir mencatat. <b>Tolak</b> mengembalikan stok ke cabang.</p></div>
    <div class="card"><h3>Sudah divalidasi</h3>${done.length ? done.map(a => adjItemHtml(a)).join('') : '<div class="empty-state">Belum ada.</div>'}</div>`;
  $$('[data-ok]').forEach(b => b.onclick = () => run(s => {
    const a = s.adj.find(x => x.id === b.dataset.ok);
    if (!a || a.status !== 'menunggu') throw new Error('Sudah diproses.');
    Object.assign(a, { status: 'disetujui', validasiOleh: me.nama, tglValidasi: nowIso() });
  }, 'Barang keluar disetujui'));
  $$('[data-no]').forEach(b => b.onclick = () => {
    const cat = prompt('Alasan ditolak (stok akan dikembalikan):');
    if (cat === null) return;
    run(s => {
      const a = s.adj.find(x => x.id === b.dataset.no);
      if (!a || a.status !== 'menunggu') throw new Error('Sudah diproses.');
      a.items.forEach(i => moveStock(s, { jenis: 'masuk', barangId: i.barangId, cabang: a.cabang, qty: i.qty, ref: a.no, ket: 'Pembatalan (ditolak validasi)' }));
      Object.assign(a, { status: 'ditolak', validasiOleh: me.nama, tglValidasi: nowIso(), catatanValidasi: cat.trim() });
    }, 'Ditolak — stok dikembalikan');
  });
};

/* ================= KARTU PIUTANG ================= */
let kpPel = '';
function kartuPiutangRows(pid) {
  const ev = [];
  S.jual.filter(j => j.metode === 'tempo' && j.pelangganId === pid && inScope(j.cabang)).forEach(j => {
    ev.push({ tgl: j.tgl, ket: `Penjualan tempo ${j.no} (${cabNama(j.cabang)})`, debit: j.total, kredit: 0, jt: j.jatuhTempo });
    if (j.bayar > 0) ev.push({ tgl: j.tgl, ket: `Uang muka nota ${j.no}`, debit: 0, kredit: j.bayar });
  });
  S.bayar.filter(b => b.pelangganId === pid && inScope(b.cabang)).forEach(b => ev.push({ tgl: b.tgl, ket: `Pembayaran ${b.no} · ${METODE[b.metode] || b.metode}`, debit: 0, kredit: b.jumlah }));
  S.returJual.filter(r => r.potongPiutang > 0 && inScope(r.cabang) && (S.jual.find(j => j.id === r.jualId) || {}).pelangganId === pid)
    .forEach(r => ev.push({ tgl: r.tgl, ket: `Retur ${r.no} (nota ${r.jualNo})`, debit: 0, kredit: r.potongPiutang }));
  ev.sort((a, b) => a.tgl.localeCompare(b.tgl) || b.debit - a.debit);
  let saldo = 0;
  ev.forEach(e => { saldo = r2(saldo + e.debit - e.kredit); e.saldo = saldo; });
  return ev;
}
VIEWS.kartupiutang = function () {
  const ids = [...new Set(S.jual.filter(j => j.metode === 'tempo' && inScope(j.cabang)).map(j => j.pelangganId))];
  const pels = sortNama(ids.map(id => S.pelanggan.find(p => p.id === id) || { id, nama: (S.jual.find(j => j.pelangganId === id) || {}).pelangganNama || '?' }));
  if (!pels.some(p => p.id === kpPel)) kpPel = pels[0] ? pels[0].id : '';
  if (!pels.length) { $('#view').innerHTML = '<div class="card empty-state">Belum ada pelanggan dengan penjualan tempo.</div>'; return; }
  const rows = kartuPiutangRows(kpPel), p = pels.find(x => x.id === kpPel);
  const saldo = rows.length ? rows[rows.length - 1].saldo : 0;
  $('#view').innerHTML = `<div class="toolbar"><select id="kpSel">${pels.map(x => `<option value="${esc(x.id)}" ${x.id === kpPel ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select>
    <span class="grow"></span><button class="btn sm" id="kpPrint">Cetak</button><button class="btn sm" id="kpCsv">Unduh CSV</button></div>
    <div class="grid kpis"><div class="card kpi acc"><small>Saldo piutang ${esc(p.nama)}</small><b>${rp(saldo)}</b><small>${esc(p.telp || '')}</small></div>
    <div class="card kpi"><small>Total penjualan tempo</small><b>${rp(sum(rows, r => r.debit))}</b></div>
    <div class="card kpi"><small>Total dibayar / dipotong retur</small><b>${rp(sum(rows, r => r.kredit))}</b></div></div>
    <div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th>Keterangan</th><th class="n">Debit (utang pelanggan)</th><th class="n">Kredit (bayar)</th><th class="n">Saldo</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${fmtTgl(r.tgl)}</td><td class="wrap">${esc(r.ket)}${r.jt ? ` <small>· jatuh tempo ${fmtDate(r.jt)}</small>` : ''}</td><td class="n">${r.debit ? rp(r.debit) : ''}</td><td class="n">${r.kredit ? rp(r.kredit) : ''}</td><td class="n"><b>${rp(r.saldo)}</b></td></tr>`).join('')}
    </tbody></table></div>`;
  $('#kpSel').onchange = e => { kpPel = e.target.value; render(); };
  $('#kpCsv').onclick = () => {
    const out = [['Tanggal', 'Keterangan', 'Debit', 'Kredit', 'Saldo']];
    rows.forEach(r => out.push([fmtTgl(r.tgl), r.ket, r.debit, r.kredit, r.saldo]));
    downloadFile(`kartu-piutang-${slug(p.nama)}.csv`, toCsv(out), 'text/csv;charset=utf-8');
  };
  $('#kpPrint').onclick = () => printDoc(kopSurat(isOwner() ? 'ranai' : me.cabang, 'KARTU PIUTANG', fmtDate(localDate())) +
    `<p>Pelanggan: <b>${esc(p.nama)}</b> ${p.telp ? '· ' + esc(p.telp) : ''}</p><table><thead><tr><th>Tanggal</th><th>Keterangan</th><th class="r">Debit</th><th class="r">Kredit</th><th class="r">Saldo</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${fmtTgl(r.tgl)}</td><td>${esc(r.ket)}</td><td class="r">${r.debit ? rp(r.debit) : ''}</td><td class="r">${r.kredit ? rp(r.kredit) : ''}</td><td class="r">${rp(r.saldo)}</td></tr>`).join('')}
    <tr><td colspan="4" class="r"><b>SALDO AKHIR</b></td><td class="r"><b>${rp(saldo)}</b></td></tr></tbody></table>`, A4CSS);
};

/* ================= KARTU STOK ================= */
let kf = { cab: '', jenis: '', dari: '', sampai: '', q: '', barang: '' };
VIEWS.kartu = function () {
  const b0 = kf.barang ? brg(kf.barang) : null;
  $('#view').innerHTML = `<div class="toolbar">
    ${isOwner() ? `<select id="kCabF"><option value="">Semua cabang</option>${cabOptions(S.cabang, kf.cab)}</select>` : ''}
    <select id="kJen"><option value="">Semua jenis</option>${Object.entries(JENIS).map(([k, v]) => `<option value="${k}" ${kf.jenis === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
    <input type="date" id="kDari" value="${kf.dari}"><input type="date" id="kSampai" value="${kf.sampai}">
    <input type="search" id="kQ" placeholder="Cari item / no. / keterangan…" value="${esc(kf.q)}">
    <span class="grow"></span><button class="btn sm" id="kCsv">Unduh CSV</button></div>
    ${b0 ? `<p class="info">Kartu stok: <b>${esc(b0.nama)}</b> <button class="btn sm" id="kClr">Tampilkan semua item</button></p>` : ''}
    <p class="small" id="kInfo"></p><div class="tbl-wrap" id="kTbl"></div>`;
  const filtered = () => {
    const q = kf.q.toLowerCase();
    return S.trx.filter(t => {
      const d = dOf(t.tgl);
      return (isOwner() || t.cabang === me.cabang || t.ke === me.cabang) && (!kf.cab || t.cabang === kf.cab || t.ke === kf.cab) && (!kf.jenis || t.jenis === kf.jenis) &&
        (!kf.dari || d >= kf.dari) && (!kf.sampai || d <= kf.sampai) && (!kf.barang || t.barangId === kf.barang) &&
        (!q || (t.barangNama + ' ' + (t.ref || '') + ' ' + (t.ket || '') + ' ' + t.oleh).toLowerCase().includes(q));
    }).reverse();
  };
  const qtyCell = t => {
    const s = esc(t.satuan || '');
    if (t.jenis === 'transfer') return `${fmt(t.qty)} ${s}`;
    if (t.jenis === 'opname') return (t.qty > 0 ? `<span class="plus">+${fmt(t.qty)}</span>` : t.qty < 0 ? `<span class="minus">−${fmt(-t.qty)}</span>` : '±0') + ` ${s}`;
    return JENIS[t.jenis].sign > 0 ? `<span class="plus">+${fmt(t.qty)}</span> ${s}` : `<span class="minus">−${fmt(t.qty)}</span> ${s}`;
  };
  const draw = () => {
    const L = filtered();
    $('#kInfo').textContent = `${L.length} catatan${L.length > 400 ? ' (menampilkan 400 terbaru — unduh CSV untuk semua)' : ''}`;
    $('#kTbl').innerHTML = L.length ? `<table><thead><tr><th>Waktu</th><th>Jenis</th><th>Item</th><th>Cabang</th><th class="n">Jumlah</th><th class="n">Sisa</th><th>No. / keterangan</th><th>Oleh</th></tr></thead><tbody>
    ${L.slice(0, 400).map(t => `<tr><td>${fmtTgl(t.tgl)}</td><td><span class="badge ${JENIS[t.jenis].cls}">${JENIS[t.jenis].label}</span>${t.jenis === 'transfer' ? ` <span class="badge ${t.status === 'dikirim' ? 'b-amber' : t.status === 'diterima' ? 'b-green' : 'b-gray'}">${t.status}</span>` : ''}</td>
      <td>${esc(t.barangNama)}</td><td>${t.jenis === 'transfer' ? `${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))}` : esc(cabNama(t.cabang))}</td><td class="n">${qtyCell(t)}</td><td class="n">${t.sisa != null ? fmt(t.sisa) : ''}</td>
      <td class="wrap"><small>${[t.ref, t.ket, t.jenis === 'opname' ? `fisik ${fmt(t.fisik)}, sistem ${fmt(t.sebelum)}` : '', t.catatanTerima].filter(Boolean).map(esc).join(' · ') || '–'}</small></td><td>${esc(t.oleh)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">Tidak ada catatan.</div>';
  };
  draw();
  const bind = (id, k, ev = 'onchange') => { const el = $('#' + id); if (el) el[ev] = e => { kf[k] = e.target.value; draw(); }; };
  bind('kCabF', 'cab'); bind('kJen', 'jenis'); bind('kDari', 'dari'); bind('kSampai', 'sampai'); bind('kQ', 'q', 'oninput');
  if ($('#kClr')) $('#kClr').onclick = () => { kf.barang = ''; render(); };
  $('#kCsv').onclick = () => {
    const rows = [['Tanggal', 'Jam', 'Jenis', 'Item', 'Satuan', 'Cabang', 'Tujuan', 'Jumlah (+/-)', 'Sisa', 'No. referensi', 'Keterangan', 'Oleh']];
    filtered().forEach(t => {
      const d = new Date(t.tgl), sg = JENIS[t.jenis].sign;
      rows.push([dOf(t.tgl), d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), JENIS[t.jenis].label, t.barangNama, t.satuan, cabNama(t.cabang), t.ke ? cabNama(t.ke) : '', t.jenis === 'transfer' ? -t.qty : (sg ? sg * t.qty : t.qty), t.sisa ?? '', t.ref || '', t.ket || '', t.oleh]);
    });
    downloadFile(`kartu-stok-${localDate()}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
  };
};

/* ================= MASTER: ITEM ================= */
let itemFilter = { q: '', tanpaHarga: false, tampilkanNonaktif: false };
VIEWS.barang = function () {
  $('#view').innerHTML = `<div class="toolbar">
    <input type="search" id="iq" placeholder="Cari item…" value="${esc(itemFilter.q)}">
    <label class="chk"><input type="checkbox" id="iTH" ${itemFilter.tanpaHarga ? 'checked' : ''}> Belum ada harga jual</label>
    <label class="chk"><input type="checkbox" id="iNonaktif" ${itemFilter.tampilkanNonaktif ? 'checked' : ''}> Tampilkan item nonaktif</label>
    <span class="grow"></span>
    <button class="btn sm" id="iTpl">Unduh template CSV</button>
    <label class="btn sm" style="margin:0">Impor CSV<input type="file" id="iImp" accept=".csv,text/csv" hidden></label>
    <button class="btn primary" id="iAdd">+ Tambah item</button></div>
    <p class="small" id="iInfo"></p><div class="tbl-wrap" id="iTbl"></div>`;
  const draw = () => {
    const q = itemFilter.q.toLowerCase();
    const L = S.barang.filter(b => (itemFilter.tampilkanNonaktif || !b.nonaktif) && itemMatch(b, q) && (!itemFilter.tanpaHarga || !(b.hargaJual > 0))).sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama.localeCompare(b.nama));
    $('#iInfo').textContent = `${L.length} dari ${S.barang.length} item`;
    $('#iTbl').innerHTML = L.length ? `<table><thead><tr><th>Kode</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th class="n">Harga beli</th><th class="n">Harga jual</th><th class="n">Margin</th><th class="n">Min</th><th class="n">Total stok</th><th></th></tr></thead><tbody>
    ${L.map(b => { const m = b.hargaBeli && b.hargaJual ? Math.round((b.hargaJual - b.hargaBeli) / b.hargaBeli * 100) + '%' : '–';
      return `<tr><td><small>${esc(b.kode)}</small></td><td>${esc(b.nama)} ${b.nonaktif ? '<span class="badge b-gray">Nonaktif</span>' : ''} </td><td>${esc(b.kategori)}</td><td>${esc(b.satuan)}</td><td class="n">${b.hargaBeli ? rp(b.hargaBeli) : '–'}</td>
      <td class="n ${b.hargaJual > 0 ? '' : 'low'}">${b.hargaJual > 0 ? rp(b.hargaJual) : 'belum ada'}</td><td class="n">${m}</td><td class="n">${fmt(b.min)}</td><td class="n">${fmt(sum(S.cabang, c => qtyOf(S, b.id, c.id)))}</td>
      <td><div class="btns"><button class="btn sm" data-ed="${esc(b.id)}">Ubah</button>${b.nonaktif ? '<button class="btn sm" data-aktif="' + esc(b.id) + '">Aktifkan</button>' : '<button class="btn sm danger" data-del="' + esc(b.id) + '">Hapus</button>'}</div></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty-state">Tidak ada item.</div>';
    $$('[data-ed]').forEach(x => x.onclick = () => barangModal(brg(x.dataset.ed)));
    $$('[data-aktif]').forEach(x => x.onclick = () => {
      const b = brg(x.dataset.aktif);
      if (!b || !confirm('Aktifkan kembali item ' + b.nama + '?')) return;
      run(s => { const item = s.barang.find(y => y.id === b.id); if (item) item.nonaktif = false; }, 'Item diaktifkan kembali');
    });
    $$('[data-del]').forEach(x => x.onclick = async () => {
      const b = brg(x.dataset.del); if (!b) return;
      const remaining = S.cabang.map(c => ({nama:c.nama,qty:qtyOf(S,b.id,c.id)})).filter(v => Math.abs(v.qty)>0.0001);
      if (remaining.length) return toast('Stok belum 0 di semua cabang: '+remaining.map(v=>v.nama+' ('+fmt(v.qty)+' '+b.satuan+')').join(', ')+'. Lakukan opname dahulu.',true);
      if (S.trx.some(t=>t.barangId===b.id&&t.jenis==='transfer'&&t.status==='dikirim')) return toast('Masih ada kiriman item ini yang belum diterima.',true);
      if (!confirm('Jika item pernah digunakan transaksi, item akan dinonaktifkan agar histori tetap utuh. Jika belum pernah digunakan, item dihapus permanen. Lanjutkan?')) return;
      let message='';
      const ok=await run(s=>{
        const item=s.barang.find(y=>y.id===b.id); if(!item) throw new Error('Item tidak ditemukan.');
        const left=s.cabang.map(c=>({nama:c.nama,qty:qtyOf(s,item.id,c.id)})).filter(v=>Math.abs(v.qty)>0.0001);
        if(left.length) throw new Error('Stok berubah sebelum disimpan. Periksa kembali semua cabang.');
        if(s.trx.some(t=>t.barangId===item.id&&t.jenis==='transfer'&&t.status==='dikirim')) throw new Error('Masih ada kiriman item yang belum diterima.');
        const hasHistory=s.trx.some(t=>t.barangId===item.id)||['jual','beli','returJual','returBeli','adj'].some(k=>s[k].some(doc=>(doc.items||[]).some(i=>i.barangId===item.id)));
        if(hasHistory){item.nonaktif=true;message='Item dinonaktifkan. Histori transaksi tetap tersimpan.';}else{s.barang=s.barang.filter(y=>y.id!==item.id);delete s.stok[item.id];message='Item berhasil dihapus.';}
      },null);
      if(ok&&message)toast(message);
    });;
  };
  draw();
  $('#iq').oninput = e => { itemFilter.q = e.target.value; draw(); };
  $('#iTH').onchange = e => { itemFilter.tanpaHarga = e.target.checked; draw(); };
  $('#iNonaktif').onchange = e => { itemFilter.tampilkanNonaktif = e.target.checked; draw(); };
  $('#iAdd').onclick = () => barangModal(null);
  $('#iTpl').onclick = () => {
    const rows = [['kode', 'nama', 'kategori', 'satuan', 'harga_beli', 'harga_jual', 'min']];
    S.barang.forEach(b => rows.push([b.kode, b.nama, b.kategori, b.satuan, b.hargaBeli, b.hargaJual, b.min]));
    downloadFile('daftar-item-toko-central.csv', toCsv(rows), 'text/csv;charset=utf-8');
  };
  $('#iImp').onchange = e => { const f = e.target.files[0]; if (f) imporItem(f); e.target.value = ''; };
};
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : (first.includes('\t') ? '\t' : ',');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
function imporItem(file) {
  const rd = new FileReader();
  rd.onload = () => {
    const rows = parseCsv(rd.result);
    if (rows.length < 2) return toast('File kosong.', true);
    const h = rows[0].map(x => x.trim().toLowerCase().replace(/\s+/g, '_'));
    const col = names => h.findIndex(x => names.includes(x));
    const ci = { kode: col(['kode', 'kode_item', 'code']), nama: col(['nama', 'nama_item', 'name']), kategori: col(['kategori', 'jenis_barang', 'group']), satuan: col(['satuan', 'tipe_satuan', 'sat']), beli: col(['harga_beli', 'beli']), jual: col(['harga_jual', 'jual', 'harga']), min: col(['min', 'stok_min', 'minimum']) };
    if (ci.nama < 0) return toast('Kolom "nama" tidak ditemukan. Pakai template CSV.', true);
    const data = rows.slice(1).map(r => ({
      kode: ci.kode >= 0 ? (r[ci.kode] || '').trim().toUpperCase() : '', nama: (r[ci.nama] || '').trim(),
      kategori: ci.kategori >= 0 ? (r[ci.kategori] || '').trim() : '', satuan: ci.satuan >= 0 ? (r[ci.satuan] || '').trim().toUpperCase() : '',
      beli: ci.beli >= 0 ? parseNum(r[ci.beli]) : NaN, jual: ci.jual >= 0 ? parseNum(r[ci.jual]) : NaN, min: ci.min >= 0 ? parseNum(r[ci.min]) : NaN
    })).filter(d => d.nama);
    const key = d => d.kode ? S.barang.find(b => b.kode.toUpperCase() === d.kode) : S.barang.find(b => b.nama.toLowerCase() === d.nama.toLowerCase());
    const upd = data.filter(key).length, baru = data.length - upd;
    if (!confirm(`${data.length} baris terbaca: ${upd} item diperbarui, ${baru} item baru. Lanjutkan?`)) return;
    run(s => {
      data.forEach(d => {
        let b = d.kode ? s.barang.find(x => x.kode.toUpperCase() === d.kode) : s.barang.find(x => x.nama.toLowerCase() === d.nama.toLowerCase());
        if (!b) {
          let kode = d.kode || ('IT-' + String(s.barang.length + 1).padStart(4, '0'));
          while (s.barang.some(x => x.kode === kode)) kode += 'X';
          b = { id: 'b-' + uid(), kode, nama: d.nama, kategori: d.kategori || 'Lainnya', satuan: d.satuan || 'PCS', hargaBeli: 0, hargaJual: 0, min: 0 };
          s.barang.push(b); s.stok[b.id] = {};
        }
        b.nama = d.nama;
        if (d.kategori) b.kategori = d.kategori;
        if (d.satuan) b.satuan = d.satuan;
        if (!isNaN(d.beli)) b.hargaBeli = d.beli;
        if (!isNaN(d.jual)) b.hargaJual = d.jual;
        if (!isNaN(d.min)) b.min = d.min;
      });
    }, `Impor selesai: ${upd} diperbarui, ${baru} baru`);
  };
  rd.readAsText(file);
}
function barangModal(b) {
  const kats = [...new Set(S.barang.map(x => x.kategori))].sort();
  const sats = [...new Set(S.barang.map(x => x.satuan).concat(['BATANG', 'KEPING', 'BKS', 'PCS', 'SAK', 'LEMBAR', 'KG', 'METER', 'ROL', 'DUS']))].sort();
  openModal(`<h3>${b ? 'Ubah item' : 'Tambah item'}</h3><form id="fB">
    <div class="row2"><label>Kode <input name="kode" required maxlength="20" value="${esc(b ? b.kode : '')}"></label><label>Satuan <input name="satuan" required list="dlSat" value="${esc(b ? b.satuan : '')}"></label></div>
    <label>Nama item <input name="nama" required maxlength="90" value="${esc(b ? b.nama : '')}"></label>
    <label>Kategori <input name="kategori" required list="dlKat" value="${esc(b ? b.kategori : '')}"></label>
    <div class="row3"><label>Harga beli <input type="number" name="hb" min="0" step="any" value="${b ? b.hargaBeli : ''}"></label><label>Harga jual eceran <input type="number" name="hj" min="0" step="any" value="${b ? b.hargaJual || '' : ''}"></label><label>Stok minimum <input type="number" name="min" min="0" step="any" value="${b ? b.min : 0}"></label></div>
    <datalist id="dlKat">${kats.map(k => `<option value="${esc(k)}">`).join('')}</datalist><datalist id="dlSat">${sats.map(k => `<option value="${esc(k)}">`).join('')}</datalist>
    <div class="btns"><button class="btn primary" type="submit">Simpan</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
    box.querySelector('#fB').onsubmit = e => {
      e.preventDefault(); const f = e.target;
      const d = { kode: f.kode.value.trim().toUpperCase(), nama: f.nama.value.trim(), kategori: f.kategori.value.trim(), satuan: f.satuan.value.trim().toUpperCase(), hargaBeli: +f.hb.value || 0, hargaJual: +f.hj.value || 0, min: +f.min.value || 0 };
      run(s => {
        if (s.barang.some(x => x.kode.toUpperCase() === d.kode && (!b || x.id !== b.id))) throw new Error(`Kode ${d.kode} sudah dipakai.`);
        if (b) Object.assign(s.barang.find(y => y.id === b.id), d);
        else { const id = 'b-' + uid(); s.barang.push({ id, ...d }); s.stok[id] = {}; }
      }, b ? 'Item diperbarui' : 'Item ditambahkan');
    };
  });
}

/* ================= MASTER: PELANGGAN & VENDOR ================= */
function kontakView(kind) {
  const isP = kind === 'pelanggan', arr = isP ? S.pelanggan : S.vendor;
  $('#view').innerHTML = `<div class="toolbar"><input type="search" id="cq" placeholder="Cari ${isP ? 'pelanggan' : 'vendor'}…"><span class="grow"></span><button class="btn primary" id="cAdd">+ Tambah ${isP ? 'pelanggan' : 'vendor'}</button></div><div class="tbl-wrap" id="cTbl"></div>`;
  const draw = () => {
    const q = $('#cq').value.toLowerCase();
    const L = sortNama(arr.filter(x => !q || (x.nama + ' ' + (x.telp || '') + ' ' + (x.alamat || '')).toLowerCase().includes(q)));
    $('#cTbl').innerHTML = L.length ? `<table><thead><tr><th>Nama</th><th>Telp / WA</th><th>Alamat</th>${isP ? '<th class="n">Sisa piutang</th>' : '<th class="n">Jumlah pembelian</th>'}<th></th></tr></thead><tbody>
    ${L.map(x => `<tr><td><b>${esc(x.nama)}</b></td><td>${x.telp ? `<a target="_blank" rel="noopener" href="${waLink(x.telp, '')}">${esc(x.telp)}</a>` : '–'}</td><td class="wrap">${esc(x.alamat || '–')}</td>
      <td class="n">${isP ? rp(sum(S.jual.filter(j => j.pelangganId === x.id && j.metode === 'tempo'), j => Math.max(0, sisaP(j)))) : S.beli.filter(b => b.vendorId === x.id).length}</td>
      <td><div class="btns"><button class="btn sm" data-ed="${esc(x.id)}">Ubah</button>${isOwner() ? `<button class="btn sm danger" data-del="${esc(x.id)}">Hapus</button>` : ''}</div></td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">Belum ada data.</div>';
    $$('#cTbl [data-ed]').forEach(b => b.onclick = () => (isP ? pelangganModal : vendorModal)(arr.find(x => x.id === b.dataset.ed)));
    $$('#cTbl [data-del]').forEach(b => b.onclick = () => {
      const x = arr.find(y => y.id === b.dataset.del);
      if (isP && S.jual.some(j => j.pelangganId === x.id && j.metode === 'tempo' && sisaP(j) > 0.009)) return toast('Pelanggan masih punya piutang.', true);
      if (!confirm(`Hapus ${x.nama}?`)) return;
      run(s => { s[kind] = s[kind].filter(y => y.id !== x.id); }, 'Dihapus');
    });
  };
  draw();
  $('#cq').oninput = draw;
  $('#cAdd').onclick = () => (isP ? pelangganModal : vendorModal)(null);
}
VIEWS.pelanggan = () => kontakView('pelanggan');
VIEWS.vendor = () => kontakView('vendor');
function kontakModal(kind, x, onSaved) {
  const label = kind === 'pelanggan' ? 'pelanggan' : 'vendor';
  openModal(`<h3>${x ? 'Ubah' : 'Tambah'} ${label}</h3><form id="fK">
    <label>Nama <input name="nama" required maxlength="60" value="${esc(x ? x.nama : '')}"></label>
    <label>No. HP / WhatsApp <input name="telp" maxlength="20" inputmode="tel" value="${esc(x ? x.telp || '' : '')}" placeholder="08…"></label>
    <label>Alamat <input name="alamat" maxlength="120" value="${esc(x ? x.alamat || '' : '')}"></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
    box.querySelector('#fK').onsubmit = async e => {
      e.preventDefault();
      const d = { nama: e.target.nama.value.trim(), telp: e.target.telp.value.trim(), alamat: e.target.alamat.value.trim() };
      const id = x ? x.id : (kind === 'pelanggan' ? 'p-' : 'v-') + uid();
      if (onSaved) onSaved(id);
      await run(s => {
        if (x) Object.assign(s[kind].find(y => y.id === x.id), d);
        else s[kind].push({ id, ...d });
        if (kind === 'pelanggan') s.jual.forEach(j => { if (j.pelangganId === id) j.pelangganNama = d.nama; });
        else s.beli.forEach(b => { if (b.vendorId === id) b.vendorNama = d.nama; });
      }, `Data ${label} disimpan`);
    };
  });
}
const pelangganModal = (x, cb) => kontakModal('pelanggan', x, cb);
const vendorModal = (x, cb) => kontakModal('vendor', x, cb);

/* ================= MASTER: KARYAWAN ================= */
VIEWS.karyawan = function () {
  $('#view').innerHTML = `<div class="card"><h3>Karyawan / pengguna aplikasi <button class="btn sm primary" id="addU">+ Tambah</button></h3>
    ${S.users.map(u => `<div class="list-item"><div class="grow"><b>${esc(u.nama)}</b><br><span class="small">${u.role === 'owner' ? 'Pemilik (semua cabang)' : 'Kasir/admin cabang ' + esc(cabNama(u.cabang))}</span></div>
    <div class="btns"><button class="btn sm" data-u="${esc(u.id)}">Ubah</button>${u.id !== me.id ? `<button class="btn sm danger" data-du="${esc(u.id)}">Hapus</button>` : ''}</div></div>`).join('')}
    <p class="small">Kasir/admin cabang hanya bisa mencatat transaksi di cabangnya sendiri. Pemilik melihat semua cabang dan mengatur item, harga, serta karyawan.</p></div>`;
  $('#addU').onclick = () => userModal(null);
  $$('[data-u]').forEach(b => b.onclick = () => userModal(S.users.find(u => u.id === b.dataset.u)));
  $$('[data-du]').forEach(b => b.onclick = () => {
    const u = S.users.find(x => x.id === b.dataset.du);
    if (confirm(`Hapus ${u.nama}?`)) run(s => { s.users = s.users.filter(x => x.id !== u.id); }, 'Karyawan dihapus');
  });
};
function userModal(u) {
  openModal(`<h3>${u ? 'Ubah karyawan' : 'Tambah karyawan'}</h3><form id="fU">
    <label>Nama <input name="nama" required maxlength="40" value="${esc(u ? u.nama : '')}"></label>
    <div class="row2"><label>Peran <select name="role" ${u && u.id === me.id ? 'disabled' : ''}><option value="cabang">Kasir/admin cabang</option><option value="owner" ${u && u.role === 'owner' ? 'selected' : ''}>Pemilik</option></select></label>
    <label>Cabang <select name="cabang">${cabOptions(S.cabang, u ? u.cabang : '')}</select></label></div>
    <label>PIN (4–8 angka) <input name="pin" inputmode="numeric" pattern="[0-9]{4,8}" ${u ? 'placeholder="kosongkan jika tidak diganti"' : 'required'}></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
    box.querySelector('#fU').onsubmit = e => {
      e.preventDefault(); const f = e.target;
      const d = { nama: f.nama.value.trim(), role: u && u.id === me.id ? 'owner' : f.role.value, cabang: f.cabang.value }, pin = f.pin.value.trim();
      if (pin && !/^\d{4,8}$/.test(pin)) return toast('PIN harus 4–8 angka.', true);
      run(s => {
        if (u) { const x = s.users.find(y => y.id === u.id); Object.assign(x, d); if (pin) x.pin = pin; }
        else s.users.push({ id: 'u-' + uid(), ...d, pin });
      }, 'Karyawan disimpan');
    };
  });
}

/* ================= LAPORAN ================= */
let lf = { dari: '', sampai: '', cab: '' }, lpTab = 'jual';
function laporanTotal(el) {
  const ok = x => { const d = dOf(x.tgl); return inScope(x.cabang) && (!lf.cab || x.cabang === lf.cab) && d >= lf.dari && d <= lf.sampai; };
  const J = S.jual.filter(ok), R = S.returJual.filter(ok), PB = S.beli.filter(ok), RB = S.returBeli.filter(ok), BY = S.bayar.filter(ok);
  const AM = S.adj.filter(a => a.jenis === 'masuk' && ok(a)), AK = S.adj.filter(a => a.jenis === 'keluar' && a.status !== 'ditolak' && ok(a));
  const TF = S.trx.filter(t => t.jenis === 'transfer' && ok(t)), OP = S.trx.filter(t => t.jenis === 'opname' && ok(t));
  const byM = m => J.filter(j => j.metode === m);
  const tunaiIn = sum(byM('tunai'), j => j.total) + sum(byM('tempo'), j => j.bayar) + sum(BY.filter(b => b.metode === 'tunai'), b => b.jumlah);
  const trfIn = sum(byM('transfer'), j => j.total) + sum(BY.filter(b => b.metode === 'transfer'), b => b.jumlah);
  const refund = sum(R, r => r.refund);
  const row = (label, n, nilai, note) => `<tr><td>${label}</td><td class="n">${n}</td><td class="n">${nilai == null ? '–' : rp(nilai)}</td><td class="small">${note || ''}</td></tr>`;
  el.innerHTML = `<div class="grid kpis">
    <div class="card kpi acc"><small>Uang tunai masuk</small><b>${rp(tunaiIn)}</b><small>penjualan tunai + uang muka + bayar piutang tunai</small></div>
    <div class="card kpi"><small>Transfer masuk</small><b>${rp(trfIn)}</b><small>penjualan transfer + bayar piutang transfer</small></div>
    <div class="card kpi warn"><small>Uang retur dikembalikan</small><b>${rp(refund)}</b><small>dari kas</small></div>
    <div class="card kpi"><small>Setoran tunai bersih</small><b>${rp(tunaiIn - refund)}</b><small>tunai masuk − uang retur</small></div></div>
    <div class="card"><h3>Total transaksi ${fmtDate(lf.dari)} – ${fmtDate(lf.sampai)}${lf.cab ? ' · ' + esc(cabNama(lf.cab)) : ''}</h3>
    <div class="tbl-wrap"><table><thead><tr><th>Jenis transaksi</th><th class="n">Jumlah</th><th class="n">Nilai</th><th>Keterangan</th></tr></thead><tbody>
    ${row('Penjualan tunai', byM('tunai').length, sum(byM('tunai'), j => j.total))}
    ${row('Penjualan transfer', byM('transfer').length, sum(byM('transfer'), j => j.total))}
    ${row('Penjualan tempo', byM('tempo').length, sum(byM('tempo'), j => j.total), 'uang muka ' + rp(sum(byM('tempo'), j => j.bayar)))}
    ${row('<b>Total penjualan</b>', J.length, sum(J, j => j.total), 'diskon ' + rp(sum(J, j => j.diskon || 0)))}
    ${row('Retur penjualan', R.length, sum(R, r => r.total), 'potong piutang ' + rp(sum(R, r => r.potongPiutang)) + ' · uang kembali ' + rp(refund))}
    ${row('Penerimaan piutang', BY.length, sum(BY, b => b.jumlah))}
    ${row('Pembelian', PB.length, sum(PB, b => b.total))}
    ${row('Retur pembelian', RB.length, sum(RB, r => r.total))}
    ${row('Barang masuk (penyesuaian)', AM.length, sum(AM, a => a.nilai), 'nilai harga beli')}
    ${row('Barang keluar (rusak/hilang/free)', AK.length, sum(AK, a => a.nilai), AK.filter(a => a.status === 'menunggu').length + ' menunggu validasi')}
    ${row('Kiriman antar cabang', TF.length, null, TF.filter(t => t.status === 'dikirim').length + ' masih dalam perjalanan')}
    ${row('Stok opname', OP.length, null, 'selisih nilai ' + rp(sum(OP, t => t.qty * ((brg(t.barangId) || {}).hargaBeli || 0))))}
    </tbody></table></div></div>`;
}

VIEWS.laporan = function () {
  if (!lf.dari) { lf.dari = localDate().slice(0, 8) + '01'; lf.sampai = localDate(); }
  $('#view').innerHTML = tabsHtml([['jual', 'Laporan Penjualan'], ['total', 'Laporan Total Transaksi']], lpTab) + `<div class="toolbar">
    ${isOwner() ? `<select id="lCab"><option value="">Semua cabang</option>${cabOptions(S.cabang, lf.cab)}</select>` : ''}
    <input type="date" id="lDari" value="${lf.dari}"><input type="date" id="lSampai" value="${lf.sampai}">
    <span class="grow"></span><button class="btn sm" onclick="window.print()">Cetak</button></div><div id="lBody"></div>`;
  bindTabs(t => lpTab = t);
  const draw = () => {
    if (lpTab === 'total') return laporanTotal($('#lBody'));
    const ok = x => { const d = dOf(x.tgl); return inScope(x.cabang) && (!lf.cab || x.cabang === lf.cab) && d >= lf.dari && d <= lf.sampai; };
    const J = S.jual.filter(ok), R = S.returJual.filter(ok), B = S.bayar.filter(ok);
    const omzet = sum(J, j => j.total) - sum(R, r => r.total);
    const hpp = sum(J, j => sum(j.items, i => i.qty * (i.hpp || 0))) - sum(R, r => sum(r.items, i => i.qty * (i.hpp || 0)));
    const tempo = sum(J.filter(j => j.metode === 'tempo'), j => j.total - j.bayar);
    const days = {};
    J.forEach(j => { const d = dOf(j.tgl); (days[d] = days[d] || { n: 0, om: 0, ret: 0, hpp: 0 }); days[d].n++; days[d].om += j.total; days[d].hpp += sum(j.items, i => i.qty * (i.hpp || 0)); });
    R.forEach(r => { const d = dOf(r.tgl); (days[d] = days[d] || { n: 0, om: 0, ret: 0, hpp: 0 }); days[d].ret += r.total; days[d].hpp -= sum(r.items, i => i.qty * (i.hpp || 0)); });
    const top = {};
    J.forEach(j => j.items.forEach(i => { const t = top[i.barangId] = top[i.barangId] || { nama: i.nama, satuan: i.satuan, qty: 0, om: 0 }; t.qty += i.qty - (i.retur || 0); t.om += (i.qty - (i.retur || 0)) * i.harga; }));
    const topL = Object.values(top).sort((a, b) => b.om - a.om).slice(0, 15);
    const perCab = S.cabang.filter(c => inScope(c.id) && (!lf.cab || c.id === lf.cab)).map(c => ({ c, om: sum(J.filter(j => j.cabang === c.id), j => j.total) - sum(R.filter(r => r.cabang === c.id), r => r.total), n: J.filter(j => j.cabang === c.id).length }));
    const noHpp = J.some(j => j.items.some(i => !i.hpp));
    $('#lBody').innerHTML = `<div class="grid kpis">
      <div class="card kpi acc"><small>Penjualan bersih</small><b>${rp(omzet)}</b><small>${J.length} nota · retur ${rp(sum(R, r => r.total))}</small></div>
      <div class="card kpi"><small>Laba kotor</small><b>${rp(omzet - hpp)}</b><small>HPP ${rp(hpp)}${noHpp ? ' · ada item tanpa harga beli' : ''}</small></div>
      <div class="card kpi"><small>Penjualan tempo (piutang baru)</small><b>${rp(tempo)}</b><small>&nbsp;</small></div>
      <div class="card kpi"><small>Piutang diterima</small><b>${rp(sum(B, b => b.jumlah))}</b><small>${B.length} pembayaran</small></div></div>
      <div class="grid two"><div class="card"><h3>Per hari</h3>${Object.keys(days).length ? `<div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th class="n">Nota</th><th class="n">Penjualan</th><th class="n">Retur</th><th class="n">Bersih</th><th class="n">Laba kotor</th></tr></thead><tbody>
        ${Object.keys(days).sort().reverse().map(d => { const x = days[d]; return `<tr><td>${fmtDate(d)}</td><td class="n">${x.n}</td><td class="n">${rp(x.om)}</td><td class="n">${x.ret ? rp(x.ret) : '–'}</td><td class="n"><b>${rp(x.om - x.ret)}</b></td><td class="n">${rp(x.om - x.ret - x.hpp)}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty-state">Tidak ada penjualan.</div>'}</div>
      <div><div class="card mb"><h3>Per cabang</h3><div class="tbl-wrap"><table><thead><tr><th>Cabang</th><th class="n">Nota</th><th class="n">Penjualan bersih</th></tr></thead><tbody>${perCab.map(x => `<tr><td>${esc(x.c.nama)}</td><td class="n">${x.n}</td><td class="n">${rp(x.om)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h3>Item terlaris</h3>${topL.length ? `<div class="tbl-wrap"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Nilai</th></tr></thead><tbody>${topL.map(t => `<tr><td>${esc(t.nama)}</td><td class="n">${fmt(t.qty)} ${esc(t.satuan)}</td><td class="n">${rp(t.om)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state">–</div>'}</div></div></div>`;
  };
  draw();
  const bind = (id, k) => { const el = $('#' + id); if (el) el.onchange = e => { lf[k] = e.target.value; draw(); }; };
  bind('lCab', 'cab'); bind('lDari', 'dari'); bind('lSampai', 'sampai');
};

/* ================= PENGATURAN ================= */
VIEWS.pengaturan = function () {
  const own = isOwner(), st = S.settings;
  $('#view').innerHTML = `<div class="grid two"><div>
    <div class="card mb"><h3>Ganti PIN saya</h3><form id="fPin"><div class="row2">
      <label>PIN lama <input type="password" name="lama" inputmode="numeric" required></label>
      <label>PIN baru (4–8 angka) <input type="password" name="baru" inputmode="numeric" pattern="[0-9]{4,8}" required></label></div>
      <button class="btn primary" type="submit">Simpan PIN</button></form></div>
    ${own ? `<div class="card mb"><h3>Identitas toko & struk</h3><form id="fToko">
      <label>Nama toko <input name="nama" required maxlength="60" value="${esc(st.namaToko)}"></label>
      <label>Alamat pusat <input name="alamat" maxlength="120" value="${esc(st.alamat)}"></label>
      <div class="row2"><label>WhatsApp toko <input name="wa" maxlength="20" value="${esc(st.wa)}"></label>
      <label>Lebar kertas struk <select name="lebar"><option value="80" ${st.lebarStruk !== '58' ? 'selected' : ''}>80 mm</option><option value="58" ${st.lebarStruk === '58' ? 'selected' : ''}>58 mm</option></select></label></div>
      <label>Catatan bawah struk <textarea name="cat" rows="2" maxlength="200">${esc(st.catatanStruk)}</textarea></label>
      <label class="chk mb"><input type="checkbox" name="minus" ${st.stokMinus ? 'checked' : ''}> Izinkan penjualan walau stok di sistem kurang (stok jadi minus)</label>
      <button class="btn primary" type="submit">Simpan</button></form></div>
    <div class="card mb"><h3>Cabang <button class="btn sm" id="addC">+ Tambah cabang</button></h3>
      ${S.cabang.map(c => `<div class="list-item"><div class="grow"><b>${esc(c.nama)}</b> <small>(${esc(c.kode)})</small> ${c.pusat ? '<span class="tag-pusat">PUSAT</span>' : ''}<br><span class="small">${esc(c.lokasi || '')}</span></div><button class="btn sm" data-c="${esc(c.id)}">Ubah</button></div>`).join('')}</div>` : ''}
  </div><div>
    <div class="card mb"><h3>Koneksi server (perangkat ini)</h3>
      <p class="small">${serverMode() ? 'Perangkat ini <b>tersambung</b> ke server — data sama di semua cabang.' : 'Perangkat ini memakai <b>mode lokal</b>: data hanya tersimpan di browser ini. Sambungkan ke server Google Apps Script agar semua cabang memakai data yang sama.'}</p>
      <button class="btn" id="srvBtn">Atur koneksi server</button></div>
    ${own ? `<div class="card"><h3>Cadangan & data</h3>
      <div class="btns mb"><button class="btn" id="bkDown">Unduh cadangan (JSON)</button><label class="btn" style="margin:0">Pulihkan dari file<input type="file" id="bkUp" accept=".json,application/json" hidden></label></div>
      <p class="small">Simpan cadangan secara rutin, misalnya tiap akhir minggu.</p>
      <hr class="sep"><div class="btns"><button class="btn danger" id="kosong">Kosongkan stok & transaksi</button><button class="btn danger" id="hapusItem">Hapus semua item</button></div>
      <p class="small">Dipakai saat mulai memakai aplikasi dengan data sungguhan. Karyawan, cabang, pelanggan, dan vendor tidak ikut terhapus.</p></div>` : ''}
  </div></div>`;
  $('#fPin').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    if (String(me.pin) !== f.lama.value) return toast('PIN lama salah.', true);
    if (!/^\d{4,8}$/.test(f.baru.value)) return toast('PIN baru harus 4–8 angka.', true);
    run(s => { s.users.find(u => u.id === me.id).pin = f.baru.value; }, 'PIN diganti');
  };
  $('#srvBtn').onclick = openServerModal;
  if (!own) return;
  $('#fToko').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    const d = { namaToko: f.nama.value.trim(), alamat: f.alamat.value.trim(), wa: f.wa.value.trim(), lebarStruk: f.lebar.value, catatanStruk: f.cat.value.trim(), stokMinus: f.minus.checked };
    run(s => { Object.assign(s.settings, d); }, 'Pengaturan toko disimpan');
  };
  $('#addC').onclick = () => cabangModal(null);
  $$('[data-c]').forEach(b => b.onclick = () => cabangModal(cab(b.dataset.c)));
  $('#bkDown').onclick = () => downloadFile(`cadangan-${slug(S.settings.namaToko)}-${localDate()}.json`, JSON.stringify(S), 'application/json');
  $('#bkUp').onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      let data; try { data = JSON.parse(rd.result); } catch (er) { return toast('File tidak valid.', true); }
      if (!data || !Array.isArray(data.barang) || !Array.isArray(data.cabang) || !Array.isArray(data.users) || !data.stok) return toast('Ini bukan file cadangan aplikasi ini.', true);
      if (!data.users.some(u => u.role === 'owner')) return toast('File cadangan tidak memiliki akun pemilik.', true);
      if (!confirm('Semua data sekarang akan diganti dengan isi file cadangan. Lanjutkan?')) return;
      run(s => { const v = s.version; Object.keys(s).forEach(k => delete s[k]); Object.assign(s, normalize(data)); s.version = v; }, 'Data dipulihkan');
    };
    rd.readAsText(file);
  };
  $('#kosong').onclick = () => {
    if (!confirm('Semua stok menjadi 0 dan SEMUA transaksi (penjualan, pembelian, retur, piutang, kiriman) dihapus. Lanjutkan?')) return;
    if (prompt('Ketik KOSONGKAN untuk konfirmasi') !== 'KOSONGKAN') return toast('Dibatalkan.');
    run(s => { ['trx', 'jual', 'beli', 'returJual', 'returBeli', 'bayar', 'adj'].forEach(k => s[k] = []); Object.keys(s.stok).forEach(k => s.stok[k] = {}); delete s.contoh; }, 'Stok & transaksi dikosongkan');
  };
  $('#hapusItem').onclick = () => {
    if (!confirm('Semua item, stok, dan transaksi akan dihapus. Lanjutkan?')) return;
    if (prompt('Ketik HAPUS untuk konfirmasi') !== 'HAPUS') return toast('Dibatalkan.');
    run(s => { s.barang = []; s.stok = {}; ['trx', 'jual', 'beli', 'returJual', 'returBeli', 'bayar', 'adj'].forEach(k => s[k] = []); delete s.contoh; }, 'Semua item dihapus');
  };
};
function cabangModal(c) {
  openModal(`<h3>${c ? 'Ubah cabang' : 'Tambah cabang'}</h3><form id="fC">
    <div class="row2"><label>Nama cabang <input name="nama" required maxlength="40" value="${esc(c ? c.nama : '')}"></label><label>Kode (3 huruf, untuk no. nota) <input name="kode" required maxlength="4" value="${esc(c ? c.kode : '')}"></label></div>
    <label>Alamat / lokasi (tampil di struk) <input name="lokasi" maxlength="120" value="${esc(c ? c.lokasi || '' : '')}"></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan</button><button class="btn" type="button" data-close>Batal</button></div></form>`, box => {
    box.querySelector('#fC').onsubmit = e => {
      e.preventDefault();
      const d = { nama: e.target.nama.value.trim(), kode: e.target.kode.value.trim().toUpperCase(), lokasi: e.target.lokasi.value.trim() };
      run(s => {
        if (s.cabang.some(x => x.kode === d.kode && (!c || x.id !== c.id))) throw new Error('Kode cabang sudah dipakai.');
        if (c) Object.assign(s.cabang.find(x => x.id === c.id), d);
        else { let id = slug(d.nama); while (s.cabang.some(x => x.id === id)) id += '-' + uid().slice(-3); s.cabang.push({ id, ...d }); }
      }, 'Cabang disimpan');
    };
  });
}
function openServerModal() {
  openModal(`<h3>Koneksi server</h3>
    <p class="small">Isi URL Web App Google Apps Script (lihat README di repo). Berlaku untuk perangkat/browser ini saja — lakukan di setiap HP/komputer cabang.</p>
    <form id="fSrv"><label>URL Web App <input name="url" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(conf.apiUrl || '')}"></label>
    <label>Kunci API <input name="key" value="${esc(conf.apiKey || '')}"></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan & uji</button>${serverMode() ? '<button class="btn danger" type="button" id="srvOff">Putuskan (mode lokal)</button>' : ''}<button class="btn" type="button" data-close>Tutup</button></div></form>`, box => {
    box.querySelector('#fSrv').onsubmit = async e => {
      e.preventDefault();
      const old = conf;
      conf = { apiUrl: e.target.url.value.trim(), apiKey: e.target.key.value.trim() };
      if (!conf.apiUrl) { conf = {}; localStorage.setItem(LS_CONF, '{}'); closeModal(); await reload(); return; }
      setSync('Menguji…');
      try { await pull(); localStorage.setItem(LS_CONF, JSON.stringify(conf)); closeModal(); toast('Tersambung ke server'); afterLoad(); }
      catch (er) { conf = old; toast('Gagal tersambung: ' + er.message, true); setSync(); }
    };
    const off = box.querySelector('#srvOff');
    if (off) off.onclick = async () => {
      if (!confirm('Putuskan perangkat ini dari server?')) return;
      conf = {}; localStorage.setItem(LS_CONF, '{}'); closeModal(); await reload();
    };
  });
}

/* ================= mulai ================= */
function afterLoad() {
  me = S.users.find(u => u.id === localStorage.getItem(LS_SES)) || null;
  if (me) showApp(); else showLogin();
  setSync();
}
async function reload() {
  setSync('Memuat…');
  try { await pull(); }
  catch (e) { toast('Gagal memuat dari server: ' + e.message + '. Menampilkan salinan terakhir.', true); S = readLocal() || seed(); }
  afterLoad();
}
setInterval(async () => {
  if (!serverMode() || !me || busy || document.hidden) return;
  if (!$('#modal').classList.contains('hidden') || !['dashboard', 'stok', 'kiriman', 'kartu', 'piutang', 'penjualan', 'laporan', 'validasi', 'kartupiutang'].includes(view)) return;
  try { await pull(); refreshMe(); if (me) render(); } catch (e) { }
}, 60000);

reload();
