/**
 * Server data Kontrol Stok — Toko Bangunan Yovie
 * Menyimpan seluruh data aplikasi sebagai satu file JSON di Google Drive pemilik.
 *
 * Cara pasang (ringkas, detail di README):
 * 1. script.google.com → Proyek baru → tempel file ini.
 * 2. Jalankan fungsi setApiKey() sekali (ganti dulu kuncinya) dan izinkan akses Drive.
 * 3. Terapkan → Deployment baru → Aplikasi web → Jalankan sebagai: Saya,
 *    Yang memiliki akses: Siapa saja → salin URL /exec ke aplikasi.
 */

const FILE_NAME = 'stok-toko-bangunan-yovie.json';
const BACKUP_FOLDER = 'Cadangan Stok Toko Bangunan';

function setApiKey() {
  // GANTI dengan kunci rahasia Anda sendiri sebelum dijalankan
  PropertiesService.getScriptProperties().setProperty('API_KEY', 'ganti-dengan-kunci-rahasia');
}

function getFile_() {
  const id = PropertiesService.getScriptProperties().getProperty('FILE_ID');
  if (id) { try { return DriveApp.getFileById(id); } catch (e) { } }
  const it = DriveApp.getFilesByName(FILE_NAME);
  if (it.hasNext()) {
    const f = it.next();
    PropertiesService.getScriptProperties().setProperty('FILE_ID', f.getId());
    return f;
  }
  return null;
}

function keyOk_(k) {
  const key = PropertiesService.getScriptProperties().getProperty('API_KEY');
  return !key || k === key;
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function readData_() {
  const f = getFile_();
  return f ? JSON.parse(f.getBlob().getDataAsString('UTF-8')) : null;
}

function doGet(e) {
  if (!keyOk_(e.parameter.key)) return out_({ error: 'Kunci API salah' });
  return out_({ data: readData_() });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (er) { return out_({ error: 'Permintaan tidak valid' }); }
  if (!keyOk_(body.key)) return out_({ error: 'Kunci API salah' });
  if (!body.data || typeof body.data !== 'object') return out_({ error: 'Data kosong' });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return out_({ conflict: true, error: 'Server sibuk' });
  try {
    const f = getFile_();
    const cur = f ? JSON.parse(f.getBlob().getDataAsString('UTF-8')) : null;
    const curV = cur ? (cur.version || 0) : 0;
    if (body.baseVersion !== curV) return out_({ conflict: true, error: 'Versi data berubah' });
    body.data.version = curV + 1;
    body.data.updatedAt = new Date().toISOString();
    const txt = JSON.stringify(body.data);
    if (f) f.setContent(txt);
    else {
      const nf = DriveApp.createFile(FILE_NAME, txt, 'application/json');
      PropertiesService.getScriptProperties().setProperty('FILE_ID', nf.getId());
    }
    return out_({ ok: true, data: body.data });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Cadangan harian otomatis (opsional): buat pemicu berbasis waktu
 * untuk fungsi ini (Pemicu → Tambah pemicu → backupHarian → Harian).
 */
function backupHarian() {
  const f = getFile_();
  if (!f) return;
  const it = DriveApp.getFoldersByName(BACKUP_FOLDER);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(BACKUP_FOLDER);
  const tgl = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  folder.createFile('cadangan-' + tgl + '.json', f.getBlob().getDataAsString('UTF-8'), 'application/json');
  // simpan 60 cadangan terakhir saja
  const files = [];
  const fi = folder.getFiles();
  while (fi.hasNext()) files.push(fi.next());
  files.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  files.slice(60).forEach(x => x.setTrashed(true));
}
