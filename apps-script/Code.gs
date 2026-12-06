/**
 * Toko Central — Database Google Sheet + server aplikasi kontrol stok & penjualan
 * ---------------------------------------------------------------------------
 * Pasang di spreadsheet "Database Toko Central":
 *   Ekstensi → Apps Script → hapus isi Code.gs → tempel file ini → Simpan.
 *   Kembali ke spreadsheet → muat ulang → menu "Toko Central" → "1. Pasang / siapkan database".
 *   Lalu di Apps Script: Terapkan → Deployment baru → Aplikasi web
 *   (Jalankan sebagai: Saya, Yang memiliki akses: Siapa saja) → salin URL /exec ke aplikasi.
 *
 * Cara kerja:
 *   - Data utama disimpan di tab tersembunyi "_data" (JSON). JANGAN diubah manual.
 *   - Tab lain (Item, Penjualan, Piutang, Kartu Stok, dll) adalah TAMPILAN yang diperbarui
 *     otomatis tiap ±5 menit setelah ada transaksi, atau lewat menu "Perbarui tampilan sheet".
 *   - Sebelum database dipasang, isi tab Pengaturan, Cabang, Karyawan, Item (harga & stok awal),
 *     Pelanggan, Vendor. Isinya menjadi data awal aplikasi.
 *   - Setelah dipasang, harga/nama item tetap bisa diubah di tab Item lalu
 *     menu "Terapkan perubahan tab Item". Perubahan stok tetap lewat aplikasi (Stok Opname).
 */

const SH_DATA = '_data';
const CHUNK = 45000;
const BACKUP_FOLDER = 'Cadangan Toko Central';

const SS = () => SpreadsheetApp.getActive();
const P = () => PropertiesService.getScriptProperties();
function ui_() { try { return SpreadsheetApp.getUi(); } catch (e) { return { alert: function (m) { Logger.log(m); }, ButtonSet: {}, Button: {} }; } }

/* ===================== MENU ===================== */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Toko Central')
    .addItem('1. Pasang / siapkan database', 'pasang')
    .addSeparator()
    .addItem('Perbarui tampilan sheet sekarang', 'menuPerbarui')
    .addItem('Terapkan perubahan tab Item ke aplikasi', 'terapkanItem')
    .addItem('Tampilkan kunci API', 'tampilkanKunci')
    .addItem('Buat cadangan sekarang', 'backupHarian')
    .addToUi();
}

function onEdit(e) {
  try {
    if (e && e.range && e.range.getSheet().getName() === 'Item' && P().getProperty('INSTALLED')) P().setProperty('ITEM_EDITED', String(Date.now()));
  } catch (err) { }
}

function pasang() {
  const ui = ui_();
  let key = getSetting_('Kunci API');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    setSetting_('Kunci API', key);
  }
  P().setProperty('API_KEY', key);

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let baru = false;
  try {
    if (!readData_()) { writeData_(initFromSheets_()); baru = true; }
  } finally { lock.releaseLock(); }

  ScriptApp.getProjectTriggers().forEach(t => {
    if (['syncOtomatis', 'backupHarian'].includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncOtomatis').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('backupHarian').timeBased().everyDays(1).atHour(23).create();

  P().setProperty('INSTALLED', '1');
  P().deleteProperty('ITEM_EDITED');
  perbaruiSheet_(true);

  ui.alert('Database Toko Central siap ' + (baru ? '(data awal dibuat dari tab Item, Cabang, Karyawan, Pengaturan).' : '(data lama tetap dipakai).') +
    '\n\nKunci API: ' + key +
    '\n\nLangkah berikut:\n1. Buka Ekstensi → Apps Script → Terapkan → Deployment baru → jenis "Aplikasi web".' +
    '\n2. Jalankan sebagai: Saya · Yang memiliki akses: Siapa saja → Terapkan → salin URL yang berakhiran /exec.' +
    '\n3. Di aplikasi: layar masuk → "Atur koneksi server" → isi URL dan Kunci API.');
}

function menuPerbarui() {
  const ui = ui_();
  if (!readData_()) return ui.alert('Database belum dipasang. Jalankan menu "1. Pasang / siapkan database" dulu.');
  if (P().getProperty('ITEM_EDITED')) {
    const r = ui.alert('Ada perubahan di tab Item yang belum diterapkan.\n\nYES = terapkan dulu perubahan Item\nNO = buang perubahan dan timpa tab Item', ui.ButtonSet.YES_NO_CANCEL);
    if (r === ui.Button.YES) return terapkanItem();
    if (r !== ui.Button.NO) return;
    P().deleteProperty('ITEM_EDITED');
  }
  perbaruiSheet_(true);
  SS().toast('Tampilan sheet diperbarui.', 'Toko Central');
}

function tampilkanKunci() {
  ui_().alert('Kunci API: ' + (P().getProperty('API_KEY') || '(belum dipasang)'));
}

/* ===================== WEB APP (dipanggil aplikasi) ===================== */
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function keyOk_(k) { const key = P().getProperty('API_KEY'); return !key || k === key; }

function doGet(e) {
  try {
    if (!keyOk_(e.parameter.key)) return out_({ error: 'Kunci API salah' });
    let data = readData_();
    if (!data) {
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try { data = readData_(); if (!data) { data = initFromSheets_(); writeData_(data); P().setProperty('DIRTY', '1'); } }
      finally { lock.releaseLock(); }
    }
    return out_({ data: data });
  } catch (err) { return out_({ error: String(err.message || err) }); }
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (er) { return out_({ error: 'Permintaan tidak valid' }); }
  if (!keyOk_(body.key)) return out_({ error: 'Kunci API salah' });
  if (!body.data || typeof body.data !== 'object') return out_({ error: 'Data kosong' });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return out_({ conflict: true, error: 'Server sibuk' });
  try {
    const cur = readData_();
    const curV = cur ? (cur.version || 0) : 0;
    if (body.baseVersion !== curV) return out_({ conflict: true, error: 'Versi data berubah' });
    body.data.version = curV + 1;
    body.data.updatedAt = new Date().toISOString();
    writeData_(body.data);
    P().setProperty('DIRTY', '1');
    return out_({ ok: true, data: body.data });
  } catch (err) {
    return out_({ error: String(err.message || err) });
  } finally { lock.releaseLock(); }
}

/* ===================== PENYIMPANAN (_data) ===================== */
function dataSheet_() {
  let sh = SS().getSheetByName(SH_DATA);
  if (!sh) { sh = SS().insertSheet(SH_DATA); sh.hideSheet(); }
  return sh;
}
function readData_() {
  const sh = dataSheet_(), n = sh.getLastRow();
  if (!n) return null;
  const txt = sh.getRange(1, 1, n, 1).getValues().map(r => String(r[0]).slice(1)).join('');
  return txt ? JSON.parse(txt) : null;
}
function writeData_(d) {
  const sh = dataSheet_(), txt = JSON.stringify(d), parts = [];
  for (let i = 0; i < txt.length; i += CHUNK) parts.push(['~' + txt.slice(i, i + CHUNK)]);
  if (parts.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), parts.length - sh.getMaxRows());
  sh.getRange(1, 1, parts.length, 1).setNumberFormat('@').setValues(parts);
  const last = sh.getLastRow();
  if (last > parts.length) sh.getRange(parts.length + 1, 1, last - parts.length, 1).clearContent();
  SpreadsheetApp.flush();
}

/* ===================== DATA AWAL DARI TAB ===================== */
function slug_(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'; }
function num_(v) {
  if (typeof v === 'number') return v;
  let s = String(v == null ? '' : v).trim().replace(/[^\d,.\-]/g, '');
  if (!s) return 0;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return parseFloat(s) || 0;
}
function rows_(name) {
  const sh = SS().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const rg = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn());
  const v = rg.getValues(), d = rg.getDisplayValues();
  const h = d[0].map(x => String(x).trim());
  const out = [];
  for (let i = 1; i < v.length; i++) {
    if (!d[i].some(x => String(x).trim())) continue;
    const o = {}, t = {};
    h.forEach((k, j) => { o[k] = v[i][j]; t[k] = String(d[i][j]).trim(); });
    o._t = t; out.push(o);
  }
  return out;
}
function getSetting_(label) {
  const sh = SS().getSheetByName('Pengaturan'); if (!sh || sh.getLastRow() < 1) return '';
  const d = sh.getRange(1, 1, sh.getLastRow(), 2).getDisplayValues();
  const r = d.find(x => String(x[0]).trim().toLowerCase() === label.toLowerCase());
  return r ? String(r[1]).trim() : '';
}
function setSetting_(label, val) {
  const sh = SS().getSheetByName('Pengaturan') || SS().insertSheet('Pengaturan');
  const n = Math.max(sh.getLastRow(), 1), d = sh.getRange(1, 1, n, 1).getDisplayValues();
  let i = d.findIndex(x => String(x[0]).trim().toLowerCase() === label.toLowerCase());
  if (i < 0) i = sh.getLastRow();
  sh.getRange(i + 1, 1, 1, 2).setNumberFormat('@').setValues([[label, val]]);
}

function initFromSheets_() {
  const cabang = rows_('Cabang').filter(r => r._t['Nama']).map(r => ({
    id: slug_(r._t['Nama']), kode: (r._t['Kode'] || r._t['Nama'].replace(/[^A-Za-z]/g, '').slice(0, 3)).toUpperCase(),
    nama: r._t['Nama'], lokasi: r._t['Alamat'] || '', pusat: /^y/i.test(r._t['Pusat'] || '')
  }));
  if (!cabang.length) throw new Error('Tab Cabang masih kosong.');
  if (!cabang.some(c => c.pusat)) cabang[0].pusat = true;
  const cabId = n => (cabang.find(c => c.nama.toLowerCase() === String(n || '').trim().toLowerCase()) || cabang[0]).id;

  const users = rows_('Karyawan').filter(r => r._t['Nama']).map((r, i) => ({
    id: 'u-' + slug_(r._t['Nama']) + '-' + i, nama: r._t['Nama'],
    role: /pemilik|owner/i.test(r._t['Peran']) ? 'owner' : 'cabang', cabang: cabId(r._t['Cabang']),
    pin: (r._t['PIN'] || '').replace(/\D/g, '') || '0000'
  }));
  if (!users.some(u => u.role === 'owner')) throw new Error('Tab Karyawan harus punya minimal 1 orang dengan Peran "Pemilik".');

  const now = new Date().toISOString();
  const barang = [], stok = {}, trx = [], kodeSet = {};
  rows_('Item').forEach((r, i) => {
    const nama = r._t['Nama Item']; if (!nama) return;
    let kode = (r._t['Kode'] || ('IT-' + String(i + 1).padStart(4, '0'))).toUpperCase();
    while (kodeSet[kode]) kode += 'X';
    kodeSet[kode] = 1;
    const b = { id: 'b-' + slug_(kode), kode: kode, nama: nama, kategori: r._t['Kategori'] || 'Lainnya', satuan: (r._t['Satuan'] || 'PCS').toUpperCase(),
      hargaBeli: num_(r['Harga Beli']), hargaJual: num_(r['Harga Jual']), min: num_(r['Stok Min']) };
    barang.push(b); stok[b.id] = {};
    cabang.forEach(c => {
      const q = num_(r['Stok ' + c.nama]);
      if (q) {
        stok[b.id][c.id] = q;
        trx.push({ id: 't' + trx.length + Date.now().toString(36), tgl: now, oleh: 'Sistem', jenis: 'opname', barangId: b.id, barangNama: b.nama, satuan: b.satuan,
          cabang: c.id, qty: q, fisik: q, sebelum: 0, ket: 'Stok awal dari Google Sheet', sisa: q });
      }
    });
  });

  const kontak = (tab, pre) => rows_(tab).filter(r => r._t['Nama']).map((r, i) => ({ id: pre + slug_(r._t['Nama']) + '-' + i, nama: r._t['Nama'], telp: r._t['Telp/WA'] || '', alamat: r._t['Alamat'] || '' }));

  return {
    version: 1, updatedAt: now,
    settings: {
      namaToko: getSetting_('Nama Toko') || 'Toko Central', alamat: getSetting_('Alamat'), wa: getSetting_('WhatsApp'),
      catatanStruk: getSetting_('Catatan Struk') || 'Terima kasih atas kunjungan Anda.',
      lebarStruk: getSetting_('Lebar Struk (mm)') === '58' ? '58' : '80', stokMinus: /^y/i.test(getSetting_('Izinkan Stok Minus'))
    },
    cabang: cabang, users: users, barang: barang, stok: stok,
    vendor: kontak('Vendor', 'v-'), pelanggan: kontak('Pelanggan', 'p-'),
    trx: trx, jual: [], beli: [], returJual: [], returBeli: [], bayar: [], adj: []
  };
}

/* ===================== TERAPKAN PERUBAHAN TAB ITEM ===================== */
function terapkanItem() {
  const ui = ui_();
  const data0 = readData_();
  if (!data0) return ui.alert('Database belum dipasang. Jalankan menu "1. Pasang / siapkan database".');
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  let ubah = 0, baru = 0;
  try {
    const data = readData_();
    const now = new Date().toISOString();
    rows_('Item').forEach((r, i) => {
      const nama = r._t['Nama Item']; if (!nama) return;
      const kode = (r._t['Kode'] || '').toUpperCase();
      let b = kode ? data.barang.find(x => x.kode.toUpperCase() === kode) : data.barang.find(x => x.nama.toLowerCase() === nama.toLowerCase());
      const isi = { nama: nama, kategori: r._t['Kategori'] || 'Lainnya', satuan: (r._t['Satuan'] || 'PCS').toUpperCase(),
        hargaBeli: num_(r['Harga Beli']), hargaJual: num_(r['Harga Jual']), min: num_(r['Stok Min']) };
      if (b) {
        if (['nama', 'kategori', 'satuan', 'hargaBeli', 'hargaJual', 'min'].some(k => b[k] !== isi[k])) { Object.assign(b, isi); ubah++; }
      } else {
        let k = kode || ('IT-' + String(data.barang.length + 1).padStart(4, '0'));
        while (data.barang.some(x => x.kode === k)) k += 'X';
        b = Object.assign({ id: 'b-' + slug_(k) + '-' + Date.now().toString(36), kode: k }, isi);
        data.barang.push(b); data.stok[b.id] = {}; baru++;
        data.cabang.forEach(c => {
          const q = num_(r['Stok ' + c.nama]);
          if (q) {
            data.stok[b.id][c.id] = q;
            data.trx.push({ id: 't' + Date.now().toString(36) + i + c.id, tgl: now, oleh: 'Sistem', jenis: 'opname', barangId: b.id, barangNama: b.nama, satuan: b.satuan,
              cabang: c.id, qty: q, fisik: q, sebelum: 0, ket: 'Stok awal item baru dari Google Sheet', sisa: q });
          }
        });
      }
    });
    data.version = (data.version || 0) + 1;
    data.updatedAt = now;
    writeData_(data);
  } finally { lock.releaseLock(); }
  P().deleteProperty('ITEM_EDITED');
  perbaruiSheet_(true);
  ui.alert('Perubahan tab Item diterapkan.\n' + ubah + ' item diperbarui, ' + baru + ' item baru.\n\nCatatan: kolom stok hanya dipakai untuk item BARU. Stok item lama diubah lewat aplikasi (Stok Opname).');
}

/* ===================== TAMPILAN SHEET ===================== */
function syncOtomatis() {
  if (!P().getProperty('DIRTY')) return;
  P().deleteProperty('DIRTY');
  perbaruiSheet_(false);
}

function perbaruiSheet_(force) {
  const d = readData_(); if (!d) return;
  d.adj = d.adj || [];
  const cab = id => (d.cabang.find(c => c.id === id) || {}).nama || id;
  const kodeOf = id => (d.barang.find(b => b.id === id) || {}).kode || '';
  const tgl = iso => { const x = new Date(iso); return isNaN(x) ? '' : x; };
  const sisaP = j => Math.round((j.total - (j.terbayar || 0) - (j.potongRetur || 0)) * 100) / 100;
  const met = m => ({ tunai: 'Tunai', transfer: 'Transfer', tempo: 'Tempo' }[m] || m);
  const itemsTxt = arr => arr.map(i => i.qty + ' ' + i.satuan + ' ' + i.nama).join('; ');
  const S = v => v == null ? '' : v;
  const hariIni = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  const JEN = { jual: ['Penjualan', -1], returjual: ['Retur Penjualan', 1], beli: ['Pembelian', 1], returbeli: ['Retur Pembelian', -1], masuk: ['Barang Masuk', 1], keluar: ['Barang Keluar', -1], transfer: ['Kirim Antar Cabang', 0], opname: ['Stok Opname', 0] };

  if (force || !P().getProperty('ITEM_EDITED')) {
    table_('Item', ['Kode', 'Nama Item', 'Kategori', 'Satuan', 'Harga Beli', 'Harga Jual', 'Stok Min'].concat(d.cabang.map(c => 'Stok ' + c.nama), ['Total Stok']),
      d.barang.slice().sort((a, b) => (a.kategori + a.nama).localeCompare(b.kategori + b.nama)).map(b => {
        const qs = d.cabang.map(c => (d.stok[b.id] || {})[c.id] || 0);
        return [b.kode, b.nama, b.kategori, b.satuan, b.hargaBeli || 0, b.hargaJual || 0, b.min || 0].concat(qs, [qs.reduce((a, x) => a + x, 0)]);
      }), [4, 5], { stokFrom: 7, stokTo: 7 + d.cabang.length });
  }
  table_('Penjualan', ['No. Nota', 'Tanggal', 'Cabang', 'Pelanggan', 'Jml Item', 'Subtotal', 'Diskon', 'Total', 'Cara Bayar', 'Dibayar', 'Kembalian', 'Retur', 'Sisa Piutang', 'Jatuh Tempo', 'Kasir', 'Catatan'],
    d.jual.slice().reverse().map(j => [j.no, tgl(j.tgl), cab(j.cabang), j.pelangganNama || 'Umum', j.items.length, j.subtotal, j.diskon || 0, j.total, met(j.metode), j.bayar, j.kembali || 0, j.returNilai || 0, j.metode === 'tempo' ? sisaP(j) : 0, S(j.jatuhTempo), j.oleh, S(j.ket)]),
    [5, 6, 7, 9, 10, 11, 12]);
  const det = [];
  d.jual.slice().reverse().forEach(j => j.items.forEach(i => det.push([j.no, tgl(j.tgl), cab(j.cabang), j.pelangganNama || 'Umum', kodeOf(i.barangId), i.nama, i.satuan, i.qty, i.harga, i.qty * i.harga, i.hpp || 0, (i.harga - (i.hpp || 0)) * i.qty, i.retur || 0])));
  table_('Detail Penjualan', ['No. Nota', 'Tanggal', 'Cabang', 'Pelanggan', 'Kode', 'Item', 'Satuan', 'Qty', 'Harga', 'Jumlah', 'Harga Beli', 'Laba Kotor', 'Qty Retur'], det, [8, 9, 10, 11]);
  table_('Piutang', ['No. Nota', 'Tanggal', 'Pelanggan', 'Cabang', 'Total', 'Uang Muka + Dibayar', 'Potong Retur', 'Sisa', 'Jatuh Tempo', 'Status'],
    d.jual.filter(j => j.metode === 'tempo').reverse().map(j => [j.no, tgl(j.tgl), j.pelangganNama, cab(j.cabang), j.total, j.terbayar || 0, j.potongRetur || 0, sisaP(j), S(j.jatuhTempo),
      sisaP(j) > 0.009 ? (j.jatuhTempo && j.jatuhTempo < hariIni ? 'LEWAT JATUH TEMPO' : 'Belum lunas') : 'Lunas']),
    [4, 5, 6, 7]);
  table_('Penerimaan Piutang', ['No.', 'Tanggal', 'Pelanggan', 'Cabang', 'Jumlah', 'Cara Bayar', 'Untuk Nota', 'Keterangan', 'Oleh'],
    d.bayar.slice().reverse().map(b => [b.no, tgl(b.tgl), b.pelangganNama, cab(b.cabang), b.jumlah, met(b.metode), b.alokasi.map(a => a.no + ' (' + a.jumlah + ')').join('; '), S(b.ket), b.oleh]), [4]);
  table_('Retur Penjualan', ['No. Retur', 'Tanggal', 'Dari Nota', 'Cabang', 'Pelanggan', 'Item', 'Nilai', 'Potong Piutang', 'Uang Kembali', 'Alasan', 'Oleh'],
    d.returJual.slice().reverse().map(r => [r.no, tgl(r.tgl), r.jualNo, cab(r.cabang), r.pelangganNama || 'Umum', itemsTxt(r.items), r.total, r.potongPiutang || 0, r.refund || 0, S(r.alasan), r.oleh]), [6, 7, 8]);
  table_('Pembelian', ['No.', 'Tanggal', 'Cabang', 'Vendor', 'No. Faktur', 'Item', 'Total', 'Catatan', 'Oleh'],
    d.beli.slice().reverse().map(b => [b.no, tgl(b.tgl), cab(b.cabang), b.vendorNama, S(b.noFaktur), itemsTxt(b.items), b.total, S(b.ket), b.oleh]), [6]);
  table_('Retur Pembelian', ['No. Retur', 'Tanggal', 'Dari Pembelian', 'Cabang', 'Vendor', 'Item', 'Nilai', 'Alasan', 'Oleh'],
    d.returBeli.slice().reverse().map(r => [r.no, tgl(r.tgl), r.beliNo, cab(r.cabang), r.vendorNama, itemsTxt(r.items), r.total, S(r.alasan), r.oleh]), [6]);
  table_('Barang Masuk Keluar', ['No.', 'Tanggal', 'Jenis', 'Cabang', 'Alasan', 'Item', 'Nilai (harga beli)', 'Status', 'Divalidasi Oleh', 'Keterangan', 'Dicatat Oleh'],
    d.adj.slice().reverse().map(a => [a.no, tgl(a.tgl), a.jenis === 'masuk' ? 'Barang Masuk' : 'Barang Keluar', cab(a.cabang), a.alasan, itemsTxt(a.items), a.nilai || 0,
      a.jenis === 'keluar' ? ({ menunggu: 'Menunggu validasi', disetujui: 'Disetujui', ditolak: 'Ditolak' }[a.status] || a.status) : '-', S(a.validasiOleh), S(a.ket), a.oleh]), [6]);
  table_('Kartu Stok', ['Tanggal', 'Jenis', 'Kode', 'Item', 'Satuan', 'Cabang', 'Tujuan', 'Jumlah (+/-)', 'Sisa', 'No. Referensi', 'Keterangan', 'Status Kiriman', 'Oleh'],
    d.trx.slice(-20000).reverse().map(t => {
      const j = JEN[t.jenis] || [t.jenis, 0];
      return [tgl(t.tgl), j[0], kodeOf(t.barangId), t.barangNama, t.satuan, cab(t.cabang), t.ke ? cab(t.ke) : '', t.jenis === 'transfer' ? -t.qty : (j[1] ? j[1] * t.qty : t.qty), S(t.sisa), S(t.ref), S(t.ket || t.catatanTerima), S(t.status), t.oleh];
    }), []);
  table_('Pelanggan', ['Nama', 'Telp/WA', 'Alamat', 'Sisa Piutang'],
    d.pelanggan.map(p => [p.nama, S(p.telp), S(p.alamat), d.jual.filter(j => j.metode === 'tempo' && j.pelangganId === p.id).reduce((a, j) => a + Math.max(0, sisaP(j)), 0)]), [3], { text: [1] });
  table_('Vendor', ['Nama', 'Telp/WA', 'Alamat', 'Jumlah Pembelian'], d.vendor.map(v => [v.nama, S(v.telp), S(v.alamat), d.beli.filter(b => b.vendorId === v.id).length]), [], { text: [1] });
  table_('Karyawan', ['Nama', 'Peran', 'Cabang', 'PIN'], d.users.map(u => [u.nama, u.role === 'owner' ? 'Pemilik' : 'Kasir', cab(u.cabang), u.pin]), [], { text: [3] });
  table_('Cabang', ['Kode', 'Nama', 'Alamat', 'Pusat'], d.cabang.map(c => [c.kode, c.nama, S(c.lokasi), c.pusat ? 'Ya' : 'Tidak']), []);
  const st = d.settings || {};
  table_('Pengaturan', ['Pengaturan', 'Nilai'], [
    ['Nama Toko', st.namaToko || ''], ['Alamat', st.alamat || ''], ['WhatsApp', st.wa || ''], ['Catatan Struk', st.catatanStruk || ''],
    ['Lebar Struk (mm)', st.lebarStruk || '80'], ['Izinkan Stok Minus', st.stokMinus ? 'Ya' : 'Tidak'], ['Kunci API', P().getProperty('API_KEY') || ''],
    ['Versi data', String(d.version || 0)], ['Terakhir diubah', d.updatedAt ? Utilities.formatDate(new Date(d.updatedAt), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm') : ''],
    ['Tampilan diperbarui', Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm')],
    ['Catatan', 'Setelah database dipasang, pengaturan, cabang, karyawan, pelanggan & vendor diubah lewat aplikasi. Tab ini hanya tampilan.']
  ], [], { text: [1] });
}

function table_(name, headers, rows, money, opt) {
  opt = opt || {};
  const sh = SS().getSheetByName(name) || SS().insertSheet(name);
  const w = headers.length;
  const all = [headers].concat(rows.map(r => { const x = r.slice(0, w); while (x.length < w) x.push(''); return x.map(v => v == null ? '' : v); }));
  sh.clearContents();
  if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
  if (sh.getMaxRows() < all.length + 1) sh.insertRowsAfter(sh.getMaxRows(), all.length + 1 - sh.getMaxRows());
  (opt.text || []).forEach(ci => sh.getRange(1, ci + 1, all.length, 1).setNumberFormat('@'));
  sh.getRange(1, 1, all.length, w).setValues(all);
  sh.getRange(1, 1, 1, w).setFontWeight('bold').setBackground('#1c2430').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  if (rows.length) {
    (money || []).forEach(ci => sh.getRange(2, ci + 1, rows.length, 1).setNumberFormat('#,##0'));
    headers.forEach((h, ci) => { if (h === 'Tanggal') sh.getRange(2, ci + 1, rows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm'); });
    if (opt.stokFrom != null) sh.getRange(2, opt.stokFrom + 1, rows.length, opt.stokTo - opt.stokFrom + 1).setBackground('#eef0f3');
  }
}

/* ===================== CADANGAN ===================== */
function backupHarian() {
  const d = readData_(); if (!d) return;
  const it = DriveApp.getFoldersByName(BACKUP_FOLDER);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(BACKUP_FOLDER);
  const nama = 'cadangan-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd_HHmm') + '.json';
  folder.createFile(nama, JSON.stringify(d), 'application/json');
  const files = []; const fi = folder.getFiles();
  while (fi.hasNext()) files.push(fi.next());
  files.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  files.slice(60).forEach(x => x.setTrashed(true));
}
