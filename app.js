/* Kontrol Stok — Toko Bangunan Yovie
 * Pusat: Ranai (Natuna) · Cabang: Sekura, Temajuk, Bengkayang
 * Data disimpan di perangkat (mode lokal) atau di Google Drive lewat Apps Script (mode server).
 */
'use strict';

const LS_DATA = 'tbYovie_data', LS_CONF = 'tbYovie_conf', LS_SES = 'tbYovie_user';

/* ---------- utilitas ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => 'Rp ' + Math.round(+n || 0).toLocaleString('id-ID');
const fmt = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('id-ID');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const localDate = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const nowIso = () => new Date().toISOString();
const fmtTgl = iso => {
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
};
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || uid();
const r2 = n => Math.round(n * 100) / 100;

let S = null;            // seluruh data
let me = null;           // pengguna yang login
let view = 'dashboard';
let pre = {};            // isian awal form transaksi
let conf = {};
try { conf = JSON.parse(localStorage.getItem(LS_CONF) || '{}'); } catch (e) { conf = {}; }

const JENIS = {
  masuk: { label: 'Barang Masuk', cls: 'b-green' },
  keluar: { label: 'Barang Keluar', cls: 'b-red' },
  transfer: { label: 'Kirim Antar Cabang', cls: 'b-blue' },
  opname: { label: 'Stok Opname', cls: 'b-gray' }
};

/* ---------- data contoh ---------- */
function seed() {
  const cabang = [
    { id: 'ranai', nama: 'Ranai', lokasi: 'Ranai, Kab. Natuna', pusat: true },
    { id: 'sekura', nama: 'Sekura', lokasi: 'Sekura, Kab. Sambas' },
    { id: 'temajuk', nama: 'Temajuk', lokasi: 'Temajuk, Kab. Sambas' },
    { id: 'bengkayang', nama: 'Bengkayang', lokasi: 'Kab. Bengkayang' }
  ];
  const users = [
    { id: 'u-yovie', nama: 'Yovie', role: 'owner', cabang: 'ranai', pin: '1234' },
    { id: 'u-ranai', nama: 'Admin Ranai', role: 'cabang', cabang: 'ranai', pin: '1111' },
    { id: 'u-sekura', nama: 'Admin Sekura', role: 'cabang', cabang: 'sekura', pin: '2222' },
    { id: 'u-temajuk', nama: 'Admin Temajuk', role: 'cabang', cabang: 'temajuk', pin: '3333' },
    { id: 'u-bengkayang', nama: 'Admin Bengkayang', role: 'cabang', cabang: 'bengkayang', pin: '4444' }
  ];
  const B = [
    ['SMN-50', 'Semen 50 kg', 'Semen & Perekat', 'sak', 68000, 78000, 50],
    ['SMN-40', 'Semen 40 kg', 'Semen & Perekat', 'sak', 56000, 64000, 40],
    ['PSR-01', 'Pasir pasang', 'Material Alam', 'm³', 250000, 300000, 5],
    ['BTU-01', 'Batu split 1/2', 'Material Alam', 'm³', 380000, 450000, 3],
    ['BTM-01', 'Bata merah', 'Bata & Batako', 'buah', 900, 1200, 1000],
    ['BTK-01', 'Batako press', 'Bata & Batako', 'buah', 3500, 4500, 300],
    ['BSI-08', 'Besi beton 8 mm', 'Besi & Baja', 'batang', 52000, 60000, 50],
    ['BSI-10', 'Besi beton 10 mm', 'Besi & Baja', 'batang', 78000, 88000, 40],
    ['BSI-12', 'Besi beton 12 mm', 'Besi & Baja', 'batang', 112000, 125000, 30],
    ['KWT-01', 'Kawat bendrat', 'Besi & Baja', 'kg', 22000, 27000, 20],
    ['PKU-02', 'Paku 2 inci', 'Paku & Baut', 'kg', 20000, 25000, 15],
    ['PKU-03', 'Paku 3 inci', 'Paku & Baut', 'kg', 20000, 25000, 15],
    ['KYU-57', 'Kayu kaso 5x7 (4 m)', 'Kayu & Triplek', 'batang', 38000, 45000, 40],
    ['TRP-09', 'Triplek 9 mm', 'Kayu & Triplek', 'lembar', 115000, 135000, 20],
    ['SNG-01', 'Seng gelombang 0,20', 'Atap', 'lembar', 48000, 56000, 50],
    ['GTM-01', 'Genteng metal', 'Atap', 'lembar', 42000, 50000, 60],
    ['KRM-40', 'Keramik lantai 40x40', 'Keramik', 'dus', 62000, 72000, 30],
    ['CAT-05', 'Cat tembok 5 kg', 'Cat', 'pail', 95000, 115000, 15],
    ['PVC-34', 'Pipa PVC 3/4 inci', 'Pipa & Sanitasi', 'batang', 32000, 38000, 30],
    ['PVC-03', 'Pipa PVC 3 inci', 'Pipa & Sanitasi', 'batang', 98000, 115000, 15],
    ['KLS-01', 'Kloset jongkok', 'Pipa & Sanitasi', 'buah', 120000, 145000, 5],
    ['KBL-15', 'Kabel NYM 2x1,5 (50 m)', 'Listrik', 'rol', 340000, 390000, 5]
  ];
  const barang = B.map(([kode, nama, kategori, satuan, hargaBeli, hargaJual, min]) =>
    ({ id: 'b-' + kode.toLowerCase(), kode, nama, kategori, satuan, hargaBeli, hargaJual, min }));
  const stok = {};
  barang.forEach((b, i) => {
    stok[b.id] = {};
    cabang.forEach((c, j) => {
      let q = Math.round(b.min * (c.pusat ? 4 : 1.6) + ((i * 7 + j * 13) % 10) * Math.max(1, b.min / 10));
      if (i % 6 === j) q = Math.round(b.min * 0.6);
      if (i % 11 === j + 1) q = 0;
      stok[b.id][c.id] = q;
    });
  });
  return {
    version: 0,
    contoh: true,
    settings: { namaToko: 'Toko Bangunan Yovie' },
    cabang, users, barang, stok, trx: []
  };
}

/* ---------- penyimpanan & sinkron ---------- */
const serverMode = () => !!conf.apiUrl;

function cacheLocal() { try { localStorage.setItem(LS_DATA, JSON.stringify(S)); } catch (e) { } }
function readLocal() { try { return JSON.parse(localStorage.getItem(LS_DATA) || 'null'); } catch (e) { return null; } }

async function apiGet() {
  const url = conf.apiUrl + (conf.apiUrl.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(conf.apiKey || '') + '&t=' + Date.now();
  const r = await fetch(url, { cache: 'no-store' });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j;
}
async function apiPost(data, baseVersion) {
  const r = await fetch(conf.apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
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
    // server masih kosong: kirim data yang ada di perangkat ini (atau data contoh)
    const init = readLocal() || seed();
    const res = await apiPost(init, 0);
    if (!res.ok) throw new Error('Gagal menyiapkan data awal di server.');
    S = res.data;
  } else S = j.data;
  cacheLocal();
  return S;
}

async function mutate(fn) {
  for (let i = 0; i < 4; i++) {
    const src = serverMode() ? await pull() : S;
    const draft = JSON.parse(JSON.stringify(src));
    const base = draft.version || 0;
    fn(draft); // boleh throw Error untuk membatalkan
    if (!serverMode()) {
      draft.version = base + 1;
      draft.updatedAt = nowIso();
      S = draft; cacheLocal();
      return;
    }
    const res = await apiPost(draft, base);
    if (res.ok) { S = res.data; cacheLocal(); return; }
    await new Promise(r => setTimeout(r, 400 + Math.random() * 600));
  }
  throw new Error('Data sedang diubah cabang lain. Silakan coba lagi.');
}

let busy = false;
async function run(fn, okMsg) {
  if (busy) return;
  busy = true; setSync('Menyimpan…');
  $$('button[type=submit]').forEach(b => b.disabled = true);
  try {
    await mutate(fn);
    refreshMe();
    closeModal();
    if (okMsg) toast(okMsg);
    render();
  } catch (e) {
    toast(e.message || String(e), true);
  } finally {
    busy = false; setSync();
    $$('button[type=submit]').forEach(b => b.disabled = false);
  }
}

function setSync(msg) {
  const el = $('#sync'); if (!el) return;
  el.className = 'sync ' + (serverMode() ? 'server' : 'local');
  if (msg) { el.textContent = msg; return; }
  const t = S && S.updatedAt ? ' · ' + fmtTgl(S.updatedAt) : '';
  el.textContent = (serverMode() ? 'Tersambung server' : 'Mode lokal') + t;
}

/* ---------- helper data ---------- */
const cab = id => S.cabang.find(c => c.id === id);
const cabNama = id => { const c = cab(id); return c ? c.nama : id; };
const brg = id => S.barang.find(b => b.id === id);
const qtyOf = (s, bId, cId) => (s.stok[bId] && s.stok[bId][cId]) || 0;
const isOwner = () => !!me && me.role === 'owner';
const myCabs = () => isOwner() ? S.cabang : S.cabang.filter(c => c.id === me.cabang);
const canAct = cId => isOwner() || (me && me.cabang === cId);
const visibleTrx = () => S.trx.filter(t => isOwner() || t.cabang === me.cabang || t.ke === me.cabang);
const pendingIn = () => S.trx.filter(t => t.jenis === 'transfer' && t.status === 'dikirim' && (isOwner() || t.ke === me.cabang));
function setQty(s, bId, cId, q) { s.stok[bId] = s.stok[bId] || {}; s.stok[bId][cId] = r2(q); }
function addTrx(s, t) { s.trx.push(Object.assign({ id: uid(), tgl: nowIso(), oleh: me.nama }, t)); }
function refreshMe() {
  if (!me) return;
  me = S.users.find(u => u.id === me.id) || null;
  if (!me) logout();
}
function cabOptions(list, sel) { return list.map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.nama)}${c.pusat ? ' (Pusat)' : ''}</option>`).join(''); }
function stockCls(q, min) { return q <= 0 ? 'empty' : (q <= min ? 'low' : ''); }

/* ---------- UI umum ---------- */
let toastT;
function toast(msg, err) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastT); toastT = setTimeout(() => t.className = '', err ? 4500 : 2600);
}
function openModal(html, onReady) {
  $('#modalBox').innerHTML = html;
  $('#modal').classList.remove('hidden');
  $$('#modalBox [data-close]').forEach(b => b.onclick = closeModal);
  if (onReady) onReady($('#modalBox'));
  const f = $('#modalBox input:not([type=hidden]),#modalBox select'); if (f) f.focus();
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modalBox').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function downloadFile(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- login ---------- */
function showLogin() {
  $('#app').classList.add('hidden');
  $('#login').classList.remove('hidden');
  $('#loginToko').textContent = S.settings.namaToko;
  const owners = S.users.filter(u => u.role === 'owner');
  const others = S.users.filter(u => u.role !== 'owner');
  $('#loginUser').innerHTML =
    `<optgroup label="Pemilik">${owners.map(u => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`).join('')}</optgroup>` +
    S.cabang.map(c => {
      const us = others.filter(u => u.cabang === c.id);
      return us.length ? `<optgroup label="Cabang ${esc(c.nama)}">${us.map(u => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`).join('')}</optgroup>` : '';
    }).join('');
  $('#loginMode').textContent = serverMode() ? 'Tersambung server' : 'Mode lokal (data hanya di perangkat ini)';
}
$('#fLogin').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  const u = S.users.find(x => x.id === f.user.value);
  if (!u || String(u.pin) !== f.pin.value.trim()) { toast('PIN salah.', true); f.pin.select(); return; }
  me = u; localStorage.setItem(LS_SES, u.id);
  f.pin.value = '';
  view = 'dashboard';
  showApp();
});
$('#loginServer').addEventListener('click', e => { e.preventDefault(); openServerModal(); });

function logout() {
  me = null; localStorage.removeItem(LS_SES);
  showLogin();
}

function showApp() {
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  render();
}

/* ---------- navigasi ---------- */
const NAV = [
  ['dashboard', 'Dashboard', '▦'],
  ['stok', 'Stok per Cabang', '▤'],
  ['transaksi', 'Input Transaksi', '✚'],
  ['kiriman', 'Kiriman Antar Cabang', '⇄'],
  ['riwayat', 'Riwayat Transaksi', '☰'],
  ['barang', 'Data Barang', '◫', true],
  ['pengaturan', 'Pengaturan', '⚙']
];
const VIEWS = {};

function go(v) { view = v; closeSidebar(); render(); window.scrollTo(0, 0); }

function render() {
  if (!me) return showLogin();
  $('#brandName').textContent = S.settings.namaToko;
  const pend = pendingIn().length;
  $('#nav').innerHTML = NAV.filter(n => !n[3] || isOwner()).map(([id, label, ic]) =>
    `<button data-v="${id}" class="${view === id ? 'on' : ''}"><span class="ic">${ic}</span>${label}${id === 'kiriman' && pend ? `<span class="pill">${pend}</span>` : ''}</button>`).join('');
  $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.v));
  $('#userBox').innerHTML = `<b>${esc(me.nama)}</b>${isOwner() ? 'Pemilik · semua cabang' : 'Admin cabang ' + esc(cabNama(me.cabang))}
    <button class="btn sm" id="logoutBtn">Keluar</button>`;
  $('#logoutBtn').onclick = logout;
  const nav = NAV.find(n => n[0] === view);
  if (!nav || (nav[3] && !isOwner())) view = 'dashboard';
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
  try { await pull(); refreshMe(); render(); toast('Data diperbarui'); }
  catch (e) { toast('Gagal memuat: ' + e.message, true); }
  setSync();
};

/* ---------- baris transaksi ---------- */
function trxQtyCell(t) {
  const s = esc(t.satuan || '');
  if (t.jenis === 'masuk') return `<span class="plus">+${fmt(t.qty)}</span> ${s}`;
  if (t.jenis === 'keluar') return `<span class="minus">−${fmt(t.qty)}</span> ${s}`;
  if (t.jenis === 'transfer') return `${fmt(t.qty)} ${s}`;
  if (t.jenis === 'opname') return (t.qty > 0 ? `<span class="plus">+${fmt(t.qty)}</span>` : t.qty < 0 ? `<span class="minus">−${fmt(-t.qty)}</span>` : '±0') + ` ${s}`;
  return fmt(t.qty);
}
function trxStatus(t) {
  if (t.jenis !== 'transfer') return '';
  if (t.status === 'dikirim') return '<span class="badge b-amber">Dalam perjalanan</span>';
  if (t.status === 'diterima') return `<span class="badge b-green">Diterima${t.qtyTerima != null && t.qtyTerima !== t.qty ? ' ' + fmt(t.qtyTerima) : ''}</span>`;
  if (t.status === 'batal') return '<span class="badge b-gray">Dibatalkan</span>';
  return '';
}
function trxRow(t, compact) {
  const tempat = t.jenis === 'transfer' ? `${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))}` : esc(cabNama(t.cabang));
  const ket = [t.ket, t.jenis === 'opname' ? `fisik ${fmt(t.fisik)}, sistem ${fmt(t.sebelum)}` : '', t.catatanTerima ? 'Terima: ' + t.catatanTerima : ''].filter(Boolean).map(esc).join(' · ');
  return `<tr>
    <td>${fmtTgl(t.tgl)}</td>
    <td><span class="badge ${JENIS[t.jenis].cls}">${JENIS[t.jenis].label}</span> ${trxStatus(t)}</td>
    <td>${esc(t.barangNama)}</td>
    <td>${tempat}</td>
    <td class="n">${trxQtyCell(t)}</td>
    ${compact ? '' : `<td class="wrap">${ket || '<span class="small">–</span>'}</td><td>${esc(t.oleh)}</td>`}
  </tr>`;
}

/* ---------- DASHBOARD ---------- */
VIEWS.dashboard = function () {
  const cabs = myCabs();
  const nilai = c => S.barang.reduce((a, b) => a + qtyOf(S, b.id, c.id) * (+b.hargaBeli || 0), 0);
  const low = [];
  S.barang.forEach(b => cabs.forEach(c => { const q = qtyOf(S, b.id, c.id); if (q <= b.min) low.push({ b, c, q }); }));
  low.sort((x, y) => (x.q / (x.b.min || 1)) - (y.q / (y.b.min || 1)));
  const habis = low.filter(x => x.q <= 0).length;
  const pend = pendingIn();
  const td = localDate();
  const trxToday = c => S.trx.filter(t => t.cabang === c.id && localDate(new Date(t.tgl)) === td).length;
  const lowOf = c => low.filter(x => x.c.id === c.id).length;
  const total = cabs.reduce((a, c) => a + nilai(c), 0);
  const recent = visibleTrx().slice(-8).reverse();

  $('#view').innerHTML = `
  ${S.contoh && isOwner() ? `<div class="card mb" style="border-left:4px solid var(--acc)"><b>Masih memakai data contoh.</b> <span class="muted">Barang dan jumlah stok di bawah hanya contoh. Ganti data barang di menu Data Barang, lalu kosongkan stok di Pengaturan sebelum mulai dipakai.</span></div>` : ''}
  <div class="grid kpis">
    <div class="card kpi acc"><small>Nilai stok ${isOwner() ? 'semua cabang' : 'cabang ' + esc(cabNama(me.cabang))}</small><b>${rp(total)}</b><small>dihitung dari harga beli</small></div>
    <div class="card kpi"><small>Jenis barang</small><b>${S.barang.length}</b><small>${new Set(S.barang.map(b => b.kategori)).size} kategori</small></div>
    <div class="card kpi ${low.length ? 'warn' : ''}"><small>Perlu restock</small><b>${low.length}</b><small>${habis} di antaranya habis</small></div>
    <div class="card kpi ${pend.length ? 'warn' : ''}"><small>Kiriman menunggu diterima</small><b>${pend.length}</b><small>${pend.length ? '<a href="#" id="goKirim">lihat kiriman →</a>' : 'tidak ada'}</small></div>
  </div>
  <div class="grid cabs">
    ${cabs.map(c => `<div class="card cab-card">
      <h3>${esc(c.nama)} ${c.pusat ? '<span class="tag-pusat">PUSAT</span>' : ''}</h3>
      <div class="loc">${esc(c.lokasi || '')}</div>
      <dl><dt>Nilai stok</dt><dd>${rp(nilai(c))}</dd>
      <dt>Perlu restock</dt><dd style="color:${lowOf(c) ? 'var(--red)' : 'inherit'}">${lowOf(c)} barang</dd>
      <dt>Transaksi hari ini</dt><dd>${trxToday(c)}</dd></dl>
    </div>`).join('')}
  </div>
  <div class="grid two">
    <div class="card">
      <h3>Stok menipis / habis <button class="btn sm" id="goStok">Lihat semua stok</button></h3>
      ${low.length ? `<div class="tbl-wrap"><table><thead><tr><th>Barang</th><th>Cabang</th><th class="n">Sisa</th><th class="n">Minimum</th></tr></thead><tbody>
      ${low.slice(0, 12).map(x => `<tr><td>${esc(x.b.nama)}</td><td>${esc(x.c.nama)}</td><td class="n ${stockCls(x.q, x.b.min)}">${fmt(x.q)} ${esc(x.b.satuan)}</td><td class="n">${fmt(x.b.min)}</td></tr>`).join('')}
      </tbody></table></div>${low.length > 12 ? `<p class="small">+${low.length - 12} lainnya</p>` : ''}` : '<div class="empty-state">Semua stok aman 👍</div>'}
    </div>
    <div class="card">
      <h3>Transaksi terakhir <button class="btn sm" id="goRiw">Riwayat</button></h3>
      ${recent.length ? `<div class="tbl-wrap"><table><thead><tr><th>Waktu</th><th>Jenis</th><th>Barang</th><th>Cabang</th><th class="n">Jumlah</th></tr></thead><tbody>${recent.map(t => trxRow(t, true)).join('')}</tbody></table></div>`
      : '<div class="empty-state">Belum ada transaksi.<br><button class="btn primary sm" id="goTrx" style="margin-top:10px">Input transaksi pertama</button></div>'}
    </div>
  </div>`;
  const on = (id, v) => { const el = $('#' + id); if (el) el.onclick = e => { e.preventDefault(); go(v); }; };
  on('goKirim', 'kiriman'); on('goStok', 'stok'); on('goRiw', 'riwayat'); on('goTrx', 'transaksi');
};

/* ---------- STOK ---------- */
let stokFilter = { q: '', kat: '', low: false };
VIEWS.stok = function () {
  const kats = [...new Set(S.barang.map(b => b.kategori))].sort();
  $('#view').innerHTML = `
  <div class="toolbar">
    <input type="search" id="sq" placeholder="Cari nama / kode barang…" value="${esc(stokFilter.q)}">
    <select id="sk"><option value="">Semua kategori</option>${kats.map(k => `<option ${k === stokFilter.kat ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>
    <label class="chk"><input type="checkbox" id="sl" ${stokFilter.low ? 'checked' : ''}> Hanya yang perlu restock</label>
    <span class="grow"></span>
    <button class="btn sm" id="csvStok">Unduh CSV</button>
    <button class="btn sm" onclick="window.print()">Cetak</button>
  </div>
  <div class="tbl-wrap" id="stokTbl"></div>
  <div class="legend"><span><i style="background:#fff4e5;border:1px solid #f5c58a"></i>Di bawah / sama dengan stok minimum</span><span><i style="background:#fde8e8;border:1px solid #f1a5a5"></i>Habis</span><span>Klik baris untuk input transaksi barang tersebut.</span></div>`;

  const filtered = () => {
    const q = stokFilter.q.toLowerCase();
    return S.barang.filter(b =>
      (!q || b.nama.toLowerCase().includes(q) || b.kode.toLowerCase().includes(q)) &&
      (!stokFilter.kat || b.kategori === stokFilter.kat) &&
      (!stokFilter.low || S.cabang.some(c => (isOwner() || c.id === me.cabang) && qtyOf(S, b.id, c.id) <= b.min))
    ).sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama.localeCompare(b.nama));
  };
  const draw = () => {
    const list = filtered();
    if (!list.length) { $('#stokTbl').innerHTML = '<div class="empty-state">Tidak ada barang yang cocok.</div>'; return; }
    $('#stokTbl').innerHTML = `<table><thead><tr><th>Kode</th><th>Nama barang</th><th>Satuan</th>
      ${S.cabang.map(c => `<th class="n">${esc(c.nama)}${c.pusat ? '*' : ''}</th>`).join('')}
      <th class="n">Total</th><th class="n">Min/cabang</th></tr></thead><tbody>
      ${list.map(b => {
        const tot = S.cabang.reduce((a, c) => a + qtyOf(S, b.id, c.id), 0);
        return `<tr class="click" data-b="${esc(b.id)}"><td><small>${esc(b.kode)}</small></td><td>${esc(b.nama)}<br><small>${esc(b.kategori)}</small></td><td>${esc(b.satuan)}</td>
        ${S.cabang.map(c => { const q = qtyOf(S, b.id, c.id); return `<td class="n ${stockCls(q, b.min)}">${fmt(q)}</td>`; }).join('')}
        <td class="n"><b>${fmt(tot)}</b></td><td class="n">${fmt(b.min)}</td></tr>`;
      }).join('')}</tbody></table>`;
    $$('#stokTbl tr[data-b]').forEach(tr => tr.onclick = () => { pre = { barang: tr.dataset.b }; go('transaksi'); });
  };
  draw();
  $('#sq').oninput = e => { stokFilter.q = e.target.value; draw(); };
  $('#sk').onchange = e => { stokFilter.kat = e.target.value; draw(); };
  $('#sl').onchange = e => { stokFilter.low = e.target.checked; draw(); };
  $('#csvStok').onclick = () => {
    const rows = [['Kode', 'Nama', 'Kategori', 'Satuan', ...S.cabang.map(c => c.nama), 'Total', 'Minimum', 'Harga beli', 'Harga jual']];
    filtered().forEach(b => {
      const qs = S.cabang.map(c => qtyOf(S, b.id, c.id));
      rows.push([b.kode, b.nama, b.kategori, b.satuan, ...qs, qs.reduce((a, x) => a + x, 0), b.min, b.hargaBeli, b.hargaJual]);
    });
    downloadFile(`stok-${localDate()}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
  };
};

function toCsv(rows) {
  return '﻿' + rows.map(r => r.map(v => {
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(';')).join('\r\n');
}

/* ---------- INPUT TRANSAKSI ---------- */
let curJenis = 'masuk';
VIEWS.transaksi = function () {
  const cabs = myCabs();
  if (pre.jenis) curJenis = pre.jenis;
  const barangSorted = S.barang.slice().sort((a, b) => a.nama.localeCompare(b.nama));
  const defCab = pre.cabang || (cabs.find(c => c.id === me.cabang) || cabs[0]).id;
  $('#view').innerHTML = `
  <div class="grid two">
    <div class="card">
      <div class="seg" id="seg">${Object.entries(JENIS).map(([k, v]) => `<button type="button" data-j="${k}" class="${k === curJenis ? 'on' : ''}">${v.label}</button>`).join('')}</div>
      ${S.barang.length ? `<form id="fTrx" autocomplete="off">
        <label>Cari barang <input type="search" id="bcari" placeholder="Ketik nama atau kode untuk menyaring…"></label>
        <label>Barang <select name="barang" id="bsel" required>${barangSorted.map(b => `<option value="${esc(b.id)}" ${b.id === pre.barang ? 'selected' : ''}>${esc(b.nama)} — ${esc(b.kode)} (${esc(b.satuan)})</option>`).join('')}</select></label>
        <div class="row2">
          <label><span id="lblCab">Cabang</span> <select name="cabang" id="csel">${cabOptions(cabs, defCab)}</select></label>
          <label id="lblKe">Kirim ke cabang <select name="ke" id="kesel"></select></label>
        </div>
        <div class="info" id="info"></div>
        <div class="row2">
          <label><span id="lblQty">Jumlah</span> <input type="number" name="qty" id="qty" step="any" min="0" required inputmode="decimal"></label>
          <label><span id="lblKet">Keterangan</span> <input name="ket" id="ket" maxlength="160"></label>
        </div>
        <button class="btn primary block" type="submit" id="btnSimpan">Simpan</button>
      </form>` : '<div class="empty-state">Belum ada data barang. Pemilik perlu menambah barang dulu di menu Data Barang.</div>'}
    </div>
    <div class="card help">
      <h3>Panduan</h3>
      <p><b>Barang Masuk</b> — barang datang dari supplier/kapal ke cabang. Stok cabang bertambah.</p>
      <p><b>Barang Keluar</b> — barang terjual atau dipakai. Stok cabang berkurang, tidak bisa melebihi sisa stok.</p>
      <p><b>Kirim Antar Cabang</b> — stok cabang asal langsung berkurang dan berstatus <i>dalam perjalanan</i>. Stok cabang tujuan baru bertambah setelah admin tujuan menekan <b>Terima</b> di menu Kiriman.</p>
      <p><b>Stok Opname</b> — isi jumlah hasil hitung fisik di gudang. Sistem menyesuaikan stok dan mencatat selisihnya.</p>
      ${!isOwner() ? `<p class="small">Anda hanya bisa mencatat transaksi untuk cabang ${esc(cabNama(me.cabang))}.</p>` : ''}
    </div>
  </div>`;
  pre = {};
  if (!S.barang.length) return;

  const updateForm = () => {
    $$('#seg button').forEach(b => b.classList.toggle('on', b.dataset.j === curJenis));
    const c = $('#csel').value, b = brg($('#bsel').value);
    $('#lblKe').style.display = curJenis === 'transfer' ? '' : 'none';
    $('#kesel').required = curJenis === 'transfer';
    const prevKe = $('#kesel').value;
    $('#kesel').innerHTML = cabOptions(S.cabang.filter(x => x.id !== c), prevKe);
    $('#lblCab').textContent = curJenis === 'transfer' ? 'Dari cabang' : 'Cabang';
    $('#lblQty').textContent = curJenis === 'opname' ? 'Jumlah fisik hasil hitung' : 'Jumlah';
    $('#lblKet').textContent = { masuk: 'Supplier / No. nota (opsional)', keluar: 'Pembeli / No. nota (opsional)', transfer: 'Nama kapal / ekspedisi (opsional)', opname: 'Catatan (opsional)' }[curJenis];
    $('#btnSimpan').textContent = { masuk: 'Simpan barang masuk', keluar: 'Simpan barang keluar', transfer: 'Kirim barang', opname: 'Simpan hasil opname' }[curJenis];
    if (b) {
      const q = qtyOf(S, b.id, c);
      let extra = '';
      if (curJenis === 'transfer' && $('#kesel').value) extra = ` · di ${esc(cabNama($('#kesel').value))}: <b>${fmt(qtyOf(S, b.id, $('#kesel').value))}</b> ${esc(b.satuan)}`;
      $('#info').innerHTML = `Stok <b>${esc(b.nama)}</b> di ${esc(cabNama(c))}: <b>${fmt(q)}</b> ${esc(b.satuan)} <span class="small">(minimum ${fmt(b.min)})</span>${extra}`;
    }
    $('#qty').placeholder = b ? 'dalam ' + b.satuan : '';
  };
  $$('#seg button').forEach(btn => btn.onclick = () => { curJenis = btn.dataset.j; updateForm(); });
  ['#bsel', '#csel', '#kesel'].forEach(s => $(s).onchange = updateForm);
  $('#bcari').oninput = e => {
    const q = e.target.value.toLowerCase();
    const sel = $('#bsel'); let first = null;
    [...sel.options].forEach(o => { const show = !q || o.text.toLowerCase().includes(q); o.hidden = !show; if (show && !first) first = o; });
    if (first && sel.selectedOptions[0] && sel.selectedOptions[0].hidden) sel.value = first.value;
    updateForm();
  };
  updateForm();

  $('#fTrx').onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    const d = { barang: f.barang.value, cabang: f.cabang.value, ke: f.ke.value, ket: f.ket.value.trim() };
    const q = r2(parseFloat(String(f.qty.value).replace(',', '.')));
    const jenis = curJenis;
    if (isNaN(q) || q < 0 || (jenis !== 'opname' && q === 0)) return toast('Jumlah harus lebih dari 0.', true);
    if (!canAct(d.cabang)) return toast('Anda tidak berhak mencatat transaksi cabang ini.', true);
    if (jenis === 'transfer' && (!d.ke || d.ke === d.cabang)) return toast('Pilih cabang tujuan yang berbeda.', true);
    const msg = { masuk: 'Barang masuk tersimpan', keluar: 'Barang keluar tersimpan', transfer: 'Barang dikirim — menunggu diterima cabang tujuan', opname: 'Hasil opname tersimpan' }[jenis];
    pre = { barang: d.barang, cabang: d.cabang, jenis };
    run(s => {
      const b = s.barang.find(x => x.id === d.barang);
      if (!b) throw new Error('Barang tidak ditemukan (mungkin sudah dihapus).');
      const cur = qtyOf(s, b.id, d.cabang);
      const base = { jenis, barangId: b.id, barangNama: b.nama, satuan: b.satuan, cabang: d.cabang, ket: d.ket };
      if (jenis === 'masuk') {
        setQty(s, b.id, d.cabang, cur + q); addTrx(s, { ...base, qty: q, sisa: r2(cur + q) });
      } else if (jenis === 'keluar') {
        if (q > cur) throw new Error(`Stok tidak cukup. Sisa di ${cabNama(d.cabang)}: ${fmt(cur)} ${b.satuan}.`);
        setQty(s, b.id, d.cabang, cur - q); addTrx(s, { ...base, qty: q, sisa: r2(cur - q) });
      } else if (jenis === 'transfer') {
        if (q > cur) throw new Error(`Stok tidak cukup untuk dikirim. Sisa di ${cabNama(d.cabang)}: ${fmt(cur)} ${b.satuan}.`);
        setQty(s, b.id, d.cabang, cur - q); addTrx(s, { ...base, ke: d.ke, qty: q, status: 'dikirim', sisa: r2(cur - q) });
      } else {
        setQty(s, b.id, d.cabang, q); addTrx(s, { ...base, qty: r2(q - cur), fisik: q, sebelum: cur, sisa: q });
      }
    }, msg);
  };
};

/* ---------- KIRIMAN ---------- */
VIEWS.kiriman = function () {
  const all = S.trx.filter(t => t.jenis === 'transfer' && (isOwner() || t.cabang === me.cabang || t.ke === me.cabang)).slice().reverse();
  const masuk = all.filter(t => t.status === 'dikirim' && (isOwner() || t.ke === me.cabang));
  const keluar = all.filter(t => t.status === 'dikirim' && !isOwner() && t.cabang === me.cabang);
  const selesai = all.filter(t => t.status !== 'dikirim').slice(0, 40);
  const item = (t, btns) => `<div class="list-item">
    <div class="grow"><b>${fmt(t.qty)} ${esc(t.satuan)} ${esc(t.barangNama)}</b><br>
    <span class="small">${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))} · dikirim ${fmtTgl(t.tgl)} oleh ${esc(t.oleh)}${t.ket ? ' · ' + esc(t.ket) : ''}</span></div>
    ${btns}</div>`;
  $('#view').innerHTML = `
  <div class="grid two">
    <div class="card"><h3>${isOwner() ? 'Semua kiriman dalam perjalanan' : 'Kiriman masuk ke ' + esc(cabNama(me.cabang))}</h3>
      ${masuk.length ? masuk.map(t => item(t, `<div class="btns">
        ${isOwner() || t.ke === me.cabang ? `<button class="btn primary sm" data-terima="${t.id}">Terima</button>` : ''}
        ${isOwner() || t.cabang === me.cabang ? `<button class="btn danger sm" data-batal="${t.id}">Batalkan</button>` : ''}</div>`)).join('')
      : '<div class="empty-state">Tidak ada kiriman yang menunggu.</div>'}
    </div>
    ${!isOwner() ? `<div class="card"><h3>Kiriman keluar dari ${esc(cabNama(me.cabang))}</h3>
      ${keluar.length ? keluar.map(t => item(t, `<button class="btn danger sm" data-batal="${t.id}">Batalkan</button>`)).join('') : '<div class="empty-state">Tidak ada kiriman keluar yang belum diterima.</div>'}
    </div>` : `<div class="card help"><h3>Alur kiriman</h3>
      <p>1. Cabang asal mencatat <b>Kirim Antar Cabang</b> di menu Input Transaksi. Stok asal langsung berkurang.</p>
      <p>2. Saat barang tiba, admin cabang tujuan menekan <b>Terima</b> dan mengisi jumlah yang benar-benar diterima (misalnya ada yang rusak di jalan).</p>
      <p>3. Kiriman yang batal dikirim bisa <b>Dibatalkan</b>; stok kembali ke cabang asal.</p></div>`}
  </div>
  <div class="card" style="margin-top:14px"><h3>Kiriman selesai (terbaru)</h3>
    ${selesai.length ? `<div class="tbl-wrap"><table><thead><tr><th>Dikirim</th><th>Barang</th><th>Rute</th><th class="n">Dikirim</th><th class="n">Diterima</th><th>Status</th><th>Catatan</th></tr></thead><tbody>
    ${selesai.map(t => `<tr><td>${fmtTgl(t.tgl)}</td><td>${esc(t.barangNama)}</td><td>${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))}</td>
      <td class="n">${fmt(t.qty)} ${esc(t.satuan)}</td><td class="n">${t.status === 'diterima' ? fmt(t.qtyTerima) + ' ' + esc(t.satuan) : '–'}</td>
      <td>${trxStatus(t)}${t.tglTerima ? `<br><small>${fmtTgl(t.tglTerima)} · ${esc(t.diterimaOleh || '')}</small>` : ''}</td><td class="wrap">${esc(t.catatanTerima || t.catatanBatal || '')}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="empty-state">Belum ada.</div>'}
  </div>`;

  $$('[data-terima]').forEach(b => b.onclick = () => {
    const t = S.trx.find(x => x.id === b.dataset.terima);
    openModal(`<h3>Terima kiriman</h3>
      <p><b>${esc(t.barangNama)}</b><br><span class="small">${esc(cabNama(t.cabang))} → ${esc(cabNama(t.ke))}, dikirim ${fmt(t.qty)} ${esc(t.satuan)}</span></p>
      <form id="fTerima">
        <label>Jumlah diterima (${esc(t.satuan)}) <input type="number" name="qty" step="any" min="0" max="${t.qty}" value="${t.qty}" required></label>
        <label>Catatan (wajib jika jumlah kurang) <input name="cat" maxlength="160" placeholder="mis. 2 sak pecah di kapal"></label>
        <div class="btns"><button class="btn primary" type="submit">Terima & tambah stok</button><button class="btn" type="button" data-close>Batal</button></div>
      </form>`, box => {
      box.querySelector('#fTerima').onsubmit = e => {
        e.preventDefault();
        const qt = r2(parseFloat(e.target.qty.value)); const cat = e.target.cat.value.trim();
        if (isNaN(qt) || qt < 0 || qt > t.qty) return toast(`Jumlah diterima harus antara 0 dan ${fmt(t.qty)}.`, true);
        if (qt < t.qty && !cat) return toast('Isi catatan alasan jumlah kurang.', true);
        run(s => {
          const x = s.trx.find(y => y.id === t.id);
          if (!x || x.status !== 'dikirim') throw new Error('Kiriman ini sudah diproses.');
          if (!(isOwner() || x.ke === me.cabang)) throw new Error('Hanya cabang tujuan yang bisa menerima.');
          setQty(s, x.barangId, x.ke, qtyOf(s, x.barangId, x.ke) + qt);
          Object.assign(x, { status: 'diterima', qtyTerima: qt, tglTerima: nowIso(), diterimaOleh: me.nama, catatanTerima: cat });
        }, 'Kiriman diterima, stok cabang bertambah');
      };
    });
  });
  $$('[data-batal]').forEach(b => b.onclick = () => {
    const t = S.trx.find(x => x.id === b.dataset.batal);
    if (!confirm(`Batalkan kiriman ${fmt(t.qty)} ${t.satuan} ${t.barangNama}? Stok akan dikembalikan ke ${cabNama(t.cabang)}.`)) return;
    run(s => {
      const x = s.trx.find(y => y.id === t.id);
      if (!x || x.status !== 'dikirim') throw new Error('Kiriman ini sudah diproses.');
      setQty(s, x.barangId, x.cabang, qtyOf(s, x.barangId, x.cabang) + x.qty);
      Object.assign(x, { status: 'batal', tglTerima: nowIso(), diterimaOleh: me.nama, catatanBatal: 'Dibatalkan oleh ' + me.nama });
    }, 'Kiriman dibatalkan, stok dikembalikan');
  });
};

/* ---------- RIWAYAT ---------- */
let rf = { cab: '', jenis: '', dari: '', sampai: '', q: '' };
VIEWS.riwayat = function () {
  $('#view').innerHTML = `
  <div class="toolbar">
    ${isOwner() ? `<select id="rcab"><option value="">Semua cabang</option>${cabOptions(S.cabang, rf.cab)}</select>` : ''}
    <select id="rjenis"><option value="">Semua jenis</option>${Object.entries(JENIS).map(([k, v]) => `<option value="${k}" ${rf.jenis === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
    <input type="date" id="rdari" value="${rf.dari}" title="Dari tanggal">
    <input type="date" id="rsampai" value="${rf.sampai}" title="Sampai tanggal">
    <input type="search" id="rq" placeholder="Cari barang / keterangan…" value="${esc(rf.q)}">
    <span class="grow"></span>
    <button class="btn sm" id="rcsv">Unduh CSV</button>
  </div>
  <p class="small" id="rinfo"></p>
  <div class="tbl-wrap" id="rtbl"></div>`;
  const filtered = () => {
    const q = rf.q.toLowerCase();
    return visibleTrx().filter(t => {
      const d = localDate(new Date(t.tgl));
      return (!rf.cab || t.cabang === rf.cab || t.ke === rf.cab) && (!rf.jenis || t.jenis === rf.jenis) &&
        (!rf.dari || d >= rf.dari) && (!rf.sampai || d <= rf.sampai) &&
        (!q || (t.barangNama + ' ' + (t.ket || '') + ' ' + t.oleh).toLowerCase().includes(q));
    }).reverse();
  };
  const draw = () => {
    const list = filtered();
    $('#rinfo').textContent = `${list.length} transaksi${list.length > 300 ? ' (menampilkan 300 terbaru — unduh CSV untuk semua)' : ''}`;
    $('#rtbl').innerHTML = list.length ? `<table><thead><tr><th>Waktu</th><th>Jenis</th><th>Barang</th><th>Cabang</th><th class="n">Jumlah</th><th>Keterangan</th><th>Oleh</th></tr></thead>
      <tbody>${list.slice(0, 300).map(t => trxRow(t)).join('')}</tbody></table>` : '<div class="empty-state">Tidak ada transaksi.</div>';
  };
  draw();
  const bind = (id, key, ev = 'onchange') => { const el = $('#' + id); if (el) el[ev] = e => { rf[key] = e.target.value; draw(); }; };
  bind('rcab', 'cab'); bind('rjenis', 'jenis'); bind('rdari', 'dari'); bind('rsampai', 'sampai'); bind('rq', 'q', 'oninput');
  $('#rcsv').onclick = () => {
    const rows = [['Tanggal', 'Jam', 'Jenis', 'Barang', 'Satuan', 'Cabang', 'Tujuan', 'Jumlah', 'Status', 'Diterima', 'Sisa stok', 'Keterangan', 'Oleh']];
    filtered().forEach(t => {
      const d = new Date(t.tgl);
      rows.push([localDate(d), d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), JENIS[t.jenis].label, t.barangNama, t.satuan,
        cabNama(t.cabang), t.ke ? cabNama(t.ke) : '', t.jenis === 'keluar' ? -t.qty : t.qty, t.status || '', t.qtyTerima ?? '', t.sisa ?? '',
        [t.ket, t.catatanTerima].filter(Boolean).join(' · '), t.oleh]);
    });
    downloadFile(`riwayat-transaksi-${localDate()}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
  };
};

/* ---------- DATA BARANG (pemilik) ---------- */
let bq = '';
VIEWS.barang = function () {
  $('#view').innerHTML = `
  <div class="toolbar">
    <input type="search" id="bq" placeholder="Cari barang…" value="${esc(bq)}">
    <span class="grow"></span>
    <button class="btn primary" id="addB">+ Tambah barang</button>
  </div>
  <div class="tbl-wrap" id="btbl"></div>`;
  const draw = () => {
    const q = bq.toLowerCase();
    const list = S.barang.filter(b => !q || (b.nama + ' ' + b.kode + ' ' + b.kategori).toLowerCase().includes(q))
      .sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama.localeCompare(b.nama));
    $('#btbl').innerHTML = list.length ? `<table><thead><tr><th>Kode</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th class="n">Harga beli</th><th class="n">Harga jual</th><th class="n">Margin</th><th class="n">Min/cabang</th><th class="n">Total stok</th><th></th></tr></thead><tbody>
    ${list.map(b => {
      const tot = S.cabang.reduce((a, c) => a + qtyOf(S, b.id, c.id), 0);
      const m = b.hargaBeli ? Math.round((b.hargaJual - b.hargaBeli) / b.hargaBeli * 100) : 0;
      return `<tr><td><small>${esc(b.kode)}</small></td><td>${esc(b.nama)}</td><td>${esc(b.kategori)}</td><td>${esc(b.satuan)}</td>
      <td class="n">${rp(b.hargaBeli)}</td><td class="n">${rp(b.hargaJual)}</td><td class="n">${m}%</td><td class="n">${fmt(b.min)}</td><td class="n">${fmt(tot)}</td>
      <td><div class="btns"><button class="btn sm" data-ed="${esc(b.id)}">Ubah</button><button class="btn sm danger" data-del="${esc(b.id)}">Hapus</button></div></td></tr>`;
    }).join('')}</tbody></table>` : '<div class="empty-state">Belum ada barang.</div>';
    $$('[data-ed]').forEach(x => x.onclick = () => barangModal(brg(x.dataset.ed)));
    $$('[data-del]').forEach(x => x.onclick = () => {
      const b = brg(x.dataset.del);
      const tot = S.cabang.reduce((a, c) => a + qtyOf(S, b.id, c.id), 0);
      if (tot > 0) return toast(`Tidak bisa dihapus: masih ada stok ${fmt(tot)} ${b.satuan}. Lakukan opname ke 0 dulu.`, true);
      if (S.trx.some(t => t.barangId === b.id && t.status === 'dikirim')) return toast('Tidak bisa dihapus: ada kiriman barang ini yang belum diterima.', true);
      if (!confirm(`Hapus barang "${b.nama}"? Riwayat transaksinya tetap tersimpan.`)) return;
      run(s => { s.barang = s.barang.filter(y => y.id !== b.id); delete s.stok[b.id]; }, 'Barang dihapus');
    });
  };
  draw();
  $('#bq').oninput = e => { bq = e.target.value; draw(); };
  $('#addB').onclick = () => barangModal(null);
};

function barangModal(b) {
  const kats = [...new Set(S.barang.map(x => x.kategori))].sort();
  const sats = [...new Set(S.barang.map(x => x.satuan).concat(['sak', 'batang', 'lembar', 'buah', 'kg', 'm³', 'dus', 'rol', 'pail', 'meter']))].sort();
  openModal(`<h3>${b ? 'Ubah barang' : 'Tambah barang'}</h3>
  <form id="fB">
    <div class="row2">
      <label>Kode <input name="kode" required maxlength="20" value="${esc(b ? b.kode : '')}" placeholder="mis. SMN-50"></label>
      <label>Satuan <input name="satuan" required list="dlSat" value="${esc(b ? b.satuan : '')}" placeholder="sak, batang…"></label>
    </div>
    <label>Nama barang <input name="nama" required maxlength="80" value="${esc(b ? b.nama : '')}"></label>
    <label>Kategori <input name="kategori" required list="dlKat" value="${esc(b ? b.kategori : '')}"></label>
    <div class="row2">
      <label>Harga beli (Rp) <input type="number" name="hargaBeli" min="0" step="any" value="${b ? b.hargaBeli : ''}" required></label>
      <label>Harga jual (Rp) <input type="number" name="hargaJual" min="0" step="any" value="${b ? b.hargaJual : ''}" required></label>
    </div>
    <label>Stok minimum per cabang <input type="number" name="min" min="0" step="any" value="${b ? b.min : ''}" required></label>
    <datalist id="dlKat">${kats.map(k => `<option value="${esc(k)}">`).join('')}</datalist>
    <datalist id="dlSat">${sats.map(k => `<option value="${esc(k)}">`).join('')}</datalist>
    <div class="btns"><button class="btn primary" type="submit">Simpan</button><button class="btn" type="button" data-close>Batal</button></div>
  </form>`, box => {
    box.querySelector('#fB').onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      const d = {
        kode: f.kode.value.trim().toUpperCase(), nama: f.nama.value.trim(), kategori: f.kategori.value.trim(), satuan: f.satuan.value.trim(),
        hargaBeli: +f.hargaBeli.value || 0, hargaJual: +f.hargaJual.value || 0, min: +f.min.value || 0
      };
      run(s => {
        if (s.barang.some(x => x.kode.toUpperCase() === d.kode && (!b || x.id !== b.id))) throw new Error(`Kode ${d.kode} sudah dipakai barang lain.`);
        if (b) {
          const x = s.barang.find(y => y.id === b.id); if (!x) throw new Error('Barang tidak ditemukan.');
          Object.assign(x, d);
        } else {
          const id = 'b-' + uid();
          s.barang.push({ id, ...d }); s.stok[id] = {};
        }
      }, b ? 'Barang diperbarui' : 'Barang ditambahkan');
    };
  });
}

/* ---------- PENGATURAN ---------- */
VIEWS.pengaturan = function () {
  const own = isOwner();
  $('#view').innerHTML = `
  <div class="grid two">
    <div>
      <div class="card mb"><h3>Ganti PIN saya</h3>
        <form id="fPin"><div class="row2">
          <label>PIN lama <input type="password" name="lama" inputmode="numeric" required></label>
          <label>PIN baru (min. 4 angka) <input type="password" name="baru" inputmode="numeric" pattern="[0-9]{4,8}" required></label>
        </div><button class="btn primary" type="submit">Simpan PIN</button></form>
      </div>
      ${own ? `
      <div class="card mb"><h3>Pengguna <button class="btn sm" id="addU">+ Tambah</button></h3>
        ${S.users.map(u => `<div class="list-item"><div class="grow"><b>${esc(u.nama)}</b><br><span class="small">${u.role === 'owner' ? 'Pemilik (semua cabang)' : 'Admin cabang ' + esc(cabNama(u.cabang))}</span></div>
          <div class="btns"><button class="btn sm" data-u="${esc(u.id)}">Ubah</button>${u.id !== me.id ? `<button class="btn sm danger" data-du="${esc(u.id)}">Hapus</button>` : ''}</div></div>`).join('')}
      </div>
      <div class="card mb"><h3>Cabang <button class="btn sm" id="addC">+ Tambah cabang</button></h3>
        ${S.cabang.map(c => `<div class="list-item"><div class="grow"><b>${esc(c.nama)}</b> ${c.pusat ? '<span class="tag-pusat">PUSAT</span>' : ''}<br><span class="small">${esc(c.lokasi || '')}</span></div>
          <button class="btn sm" data-c="${esc(c.id)}">Ubah</button></div>`).join('')}
      </div>` : ''}
    </div>
    <div>
      ${own ? `<div class="card mb"><h3>Identitas toko</h3>
        <form id="fToko"><label>Nama toko <input name="nama" required maxlength="60" value="${esc(S.settings.namaToko)}"></label>
        <button class="btn primary" type="submit">Simpan</button></form></div>` : ''}
      <div class="card mb"><h3>Koneksi server (perangkat ini)</h3>
        <p class="small">${serverMode() ? 'Perangkat ini <b>tersambung</b> ke server — data sama di semua cabang.' : 'Perangkat ini memakai <b>mode lokal</b>: data hanya tersimpan di browser ini dan tidak terlihat cabang lain. Sambungkan ke server Google Apps Script agar semua cabang memakai data yang sama.'}</p>
        <button class="btn" id="srvBtn">Atur koneksi server</button>
      </div>
      ${own ? `<div class="card"><h3>Cadangan & data</h3>
        <div class="btns mb"><button class="btn" id="bkDown">Unduh cadangan (JSON)</button>
        <label class="btn" style="margin:0">Pulihkan dari file<input type="file" id="bkUp" accept=".json,application/json" hidden></label></div>
        <p class="small">Simpan cadangan secara rutin, misalnya tiap akhir minggu.</p>
        <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
        <div class="btns"><button class="btn danger" id="kosong">Kosongkan stok & riwayat</button><button class="btn danger" id="hapusContoh">Hapus semua barang</button></div>
        <p class="small">Dipakai saat mulai memakai aplikasi dengan data sungguhan. Pengguna dan cabang tidak ikut terhapus.</p>
      </div>` : ''}
    </div>
  </div>`;

  $('#fPin').onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    if (String(me.pin) !== f.lama.value) return toast('PIN lama salah.', true);
    if (!/^\d{4,8}$/.test(f.baru.value)) return toast('PIN baru harus 4–8 angka.', true);
    run(s => { s.users.find(u => u.id === me.id).pin = f.baru.value; }, 'PIN diganti');
  };
  $('#srvBtn').onclick = openServerModal;
  if (!own) return;

  $('#fToko').onsubmit = e => { e.preventDefault(); const n = e.target.nama.value.trim(); run(s => { s.settings.namaToko = n; }, 'Nama toko disimpan'); };
  $('#addU').onclick = () => userModal(null);
  $$('[data-u]').forEach(b => b.onclick = () => userModal(S.users.find(u => u.id === b.dataset.u)));
  $$('[data-du]').forEach(b => b.onclick = () => {
    const u = S.users.find(x => x.id === b.dataset.du);
    if (!confirm(`Hapus pengguna ${u.nama}?`)) return;
    run(s => { s.users = s.users.filter(x => x.id !== u.id); }, 'Pengguna dihapus');
  });
  $('#addC').onclick = () => cabangModal(null);
  $$('[data-c]').forEach(b => b.onclick = () => cabangModal(cab(b.dataset.c)));

  $('#bkDown').onclick = () => downloadFile(`cadangan-stok-${slug(S.settings.namaToko)}-${localDate()}.json`, JSON.stringify(S, null, 1), 'application/json');
  $('#bkUp').onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      let data;
      try { data = JSON.parse(rd.result); } catch (er) { return toast('File tidak valid.', true); }
      if (!data || !Array.isArray(data.barang) || !Array.isArray(data.cabang) || !Array.isArray(data.users) || !data.stok || !Array.isArray(data.trx)) return toast('Ini bukan file cadangan aplikasi stok.', true);
      if (!data.users.some(u => u.role === 'owner')) return toast('File cadangan tidak memiliki akun pemilik.', true);
      if (!confirm('Semua data sekarang akan diganti dengan isi file cadangan. Lanjutkan?')) return;
      run(s => { const v = s.version; Object.keys(s).forEach(k => delete s[k]); Object.assign(s, data); s.version = v; }, 'Data dipulihkan dari cadangan');
    };
    rd.readAsText(file);
  };
  $('#kosong').onclick = () => {
    if (!confirm('Semua stok di semua cabang menjadi 0 dan seluruh riwayat transaksi dihapus. Data barang, cabang, dan pengguna tetap. Lanjutkan?')) return;
    if (prompt('Ketik KOSONGKAN untuk konfirmasi') !== 'KOSONGKAN') return toast('Dibatalkan.');
    run(s => { s.trx = []; Object.keys(s.stok).forEach(k => s.stok[k] = {}); delete s.contoh; }, 'Stok & riwayat dikosongkan');
  };
  $('#hapusContoh').onclick = () => {
    if (!confirm('Semua data barang, stok, dan riwayat akan dihapus. Pengguna dan cabang tetap. Lanjutkan?')) return;
    if (prompt('Ketik HAPUS untuk konfirmasi') !== 'HAPUS') return toast('Dibatalkan.');
    run(s => { s.barang = []; s.stok = {}; s.trx = []; delete s.contoh; }, 'Semua barang dihapus');
  };
};

function userModal(u) {
  openModal(`<h3>${u ? 'Ubah pengguna' : 'Tambah pengguna'}</h3>
  <form id="fU">
    <label>Nama <input name="nama" required maxlength="40" value="${esc(u ? u.nama : '')}"></label>
    <div class="row2">
      <label>Peran <select name="role" ${u && u.id === me.id ? 'disabled' : ''}><option value="cabang">Admin cabang</option><option value="owner" ${u && u.role === 'owner' ? 'selected' : ''}>Pemilik</option></select></label>
      <label>Cabang <select name="cabang">${cabOptions(S.cabang, u ? u.cabang : '')}</select></label>
    </div>
    <label>PIN (4–8 angka) <input name="pin" inputmode="numeric" pattern="[0-9]{4,8}" ${u ? 'placeholder="kosongkan jika tidak diganti"' : 'required'}></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan</button><button class="btn" type="button" data-close>Batal</button></div>
  </form>`, box => {
    box.querySelector('#fU').onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      const d = { nama: f.nama.value.trim(), role: u && u.id === me.id ? 'owner' : f.role.value, cabang: f.cabang.value };
      const pin = f.pin.value.trim();
      if (pin && !/^\d{4,8}$/.test(pin)) return toast('PIN harus 4–8 angka.', true);
      run(s => {
        if (u) { const x = s.users.find(y => y.id === u.id); Object.assign(x, d); if (pin) x.pin = pin; }
        else s.users.push({ id: 'u-' + uid(), ...d, pin });
      }, 'Pengguna disimpan');
    };
  });
}

function cabangModal(c) {
  openModal(`<h3>${c ? 'Ubah cabang' : 'Tambah cabang'}</h3>
  <form id="fC">
    <label>Nama cabang <input name="nama" required maxlength="40" value="${esc(c ? c.nama : '')}"></label>
    <label>Lokasi <input name="lokasi" maxlength="80" value="${esc(c ? c.lokasi || '' : '')}" placeholder="mis. Kec. Paloh, Kab. Sambas"></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan</button><button class="btn" type="button" data-close>Batal</button></div>
  </form>`, box => {
    box.querySelector('#fC').onsubmit = e => {
      e.preventDefault();
      const nama = e.target.nama.value.trim(), lokasi = e.target.lokasi.value.trim();
      run(s => {
        if (c) Object.assign(s.cabang.find(x => x.id === c.id), { nama, lokasi });
        else {
          let id = slug(nama); while (s.cabang.some(x => x.id === id)) id += '-' + uid().slice(-3);
          s.cabang.push({ id, nama, lokasi });
        }
      }, 'Cabang disimpan');
    };
  });
}

function openServerModal() {
  openModal(`<h3>Koneksi server</h3>
  <p class="small">Isi URL Web App Google Apps Script (lihat README di repo). Pengaturan ini berlaku untuk perangkat/browser ini saja — lakukan di setiap HP/komputer cabang.</p>
  <form id="fSrv">
    <label>URL Web App <input name="url" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(conf.apiUrl || '')}"></label>
    <label>Kunci API <input name="key" value="${esc(conf.apiKey || '')}" placeholder="sama dengan API_KEY di Apps Script"></label>
    <div class="btns"><button class="btn primary" type="submit">Simpan & uji</button>
    ${serverMode() ? '<button class="btn danger" type="button" id="srvOff">Putuskan (mode lokal)</button>' : ''}
    <button class="btn" type="button" data-close>Tutup</button></div>
  </form>`, box => {
    box.querySelector('#fSrv').onsubmit = async e => {
      e.preventDefault();
      const old = conf;
      conf = { apiUrl: e.target.url.value.trim(), apiKey: e.target.key.value.trim() };
      if (!conf.apiUrl) { conf = {}; localStorage.setItem(LS_CONF, '{}'); closeModal(); await reload(); return; }
      setSync('Menguji…');
      try {
        await pull();
        localStorage.setItem(LS_CONF, JSON.stringify(conf));
        closeModal(); toast('Tersambung ke server');
        afterLoad();
      } catch (er) {
        conf = old;
        toast('Gagal tersambung: ' + er.message, true);
        setSync();
      }
    };
    const off = box.querySelector('#srvOff');
    if (off) off.onclick = async () => {
      if (!confirm('Putuskan perangkat ini dari server? Perangkat akan memakai salinan data terakhir secara lokal.')) return;
      conf = {}; localStorage.setItem(LS_CONF, '{}'); closeModal(); await reload();
    };
  });
}

/* ---------- mulai ---------- */
function afterLoad() {
  const sid = localStorage.getItem(LS_SES);
  me = S.users.find(u => u.id === sid) || null;
  if (me) showApp(); else showLogin();
  setSync();
}
async function reload() {
  setSync('Memuat…');
  try { await pull(); }
  catch (e) {
    toast('Gagal memuat dari server: ' + e.message + '. Menampilkan salinan terakhir di perangkat.', true);
    S = readLocal() || seed();
  }
  afterLoad();
}

// muat ulang otomatis tiap 60 detik saat tersambung server (tidak saat sedang mengisi form)
setInterval(async () => {
  if (!serverMode() || !me || busy || document.hidden) return;
  if (!$('#modal').classList.contains('hidden') || view === 'transaksi' || view === 'pengaturan' || view === 'barang') return;
  try { await pull(); refreshMe(); if (me) render(); } catch (e) { }
}, 60000);

reload();
