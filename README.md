# Kontrol Stok — Toko Bangunan Yovie

Aplikasi web untuk mengontrol stok barang Toko Bangunan milik **Yovie**:

| Cabang | Lokasi |
|---|---|
| **Ranai (Pusat)** | Ranai, Kab. Natuna |
| Sekura | Kab. Sambas |
| Temajuk | Kab. Sambas |
| Bengkayang | Kab. Bengkayang |

## Fitur

- **Dashboard** — nilai stok per cabang, barang yang perlu restock/habis, kiriman yang menunggu, transaksi terakhir.
- **Stok per cabang** — tabel semua barang × semua cabang, warna peringatan stok minimum, filter, unduh CSV, cetak.
- **Input transaksi** — Barang Masuk, Barang Keluar (tidak bisa melebihi sisa stok), Kirim Antar Cabang, dan Stok Opname.
- **Kiriman antar cabang** — stok cabang asal berkurang saat dikirim; stok cabang tujuan baru bertambah setelah admin tujuan menekan **Terima** (bisa mencatat barang rusak/kurang di perjalanan). Kiriman bisa dibatalkan.
- **Riwayat transaksi** — filter cabang, jenis, tanggal; unduh CSV (bisa dibuka di Excel).
- **Data barang** (pemilik) — kode, nama, kategori, satuan, harga beli/jual, stok minimum.
- **Hak akses** — Pemilik melihat & mengelola semua cabang; admin cabang hanya mencatat transaksi cabangnya sendiri.
- **Cadangan** — unduh/pulihkan data JSON, plus cadangan harian otomatis di Google Drive (opsional).

## Akun awal

| Pengguna | Peran | PIN |
|---|---|---|
| Yovie | Pemilik | 1234 |
| Admin Ranai | Admin cabang | 1111 |
| Admin Sekura | Admin cabang | 2222 |
| Admin Temajuk | Admin cabang | 3333 |
| Admin Bengkayang | Admin cabang | 4444 |

> **Ganti semua PIN** di menu Pengaturan sebelum aplikasi dipakai sungguhan.

Data barang awal hanyalah **contoh**. Sebelum mulai: ubah/tambah barang di menu Data Barang, lalu di Pengaturan tekan **Kosongkan stok & riwayat**, kemudian isi stok awal tiap cabang dengan **Stok Opname**.

## Menjalankan

Aplikasi ini statis (HTML/CSS/JS) dan berjalan di GitHub Pages:
Settings → Pages → Source: *Deploy from a branch* → Branch `main` / root → Save.

### Mode lokal vs mode server

- **Mode lokal** (bawaan): data hanya tersimpan di browser perangkat itu. Cocok untuk mencoba.
- **Mode server**: semua cabang memakai data yang sama, disimpan sebagai file JSON di Google Drive pemilik melalui Google Apps Script.

### Memasang server (Google Apps Script)

1. Buka <https://script.google.com> dengan akun Google pemilik → **Proyek baru**.
2. Hapus isi `Code.gs`, tempel isi file [`apps-script/Code.gs`](apps-script/Code.gs).
3. Di fungsi `setApiKey()`, ganti `ganti-dengan-kunci-rahasia` dengan kunci buatan sendiri, lalu pilih fungsi `setApiKey` → **Jalankan** → izinkan akses.
4. **Terapkan → Deployment baru → Aplikasi web**. *Jalankan sebagai*: Saya. *Yang memiliki akses*: Siapa saja. Salin URL yang berakhiran `/exec`.
5. Buka aplikasi di perangkat **pemilik dulu** → layar masuk → *Atur koneksi server* → isi URL dan kunci API → Simpan & uji. Data dari perangkat ini akan menjadi data awal di server.
6. Ulangi langkah 5 di HP/komputer tiap cabang (URL & kunci yang sama).
7. (Opsional) Di Apps Script: **Pemicu → Tambah pemicu → `backupHarian` → berbasis waktu → harian**, untuk cadangan otomatis di folder *Cadangan Stok Toko Bangunan*.

Jika kode Apps Script diubah, buat deployment versi baru (Kelola deployment → Edit → Versi baru) agar URL tetap sama.

### Catatan keamanan

PIN hanya pengaman sederhana di sisi aplikasi; kunci API mencegah orang lain yang tidak tahu kuncinya membaca/mengubah data server. Jangan sebarkan URL + kunci API ke luar karyawan toko.

## Struktur

```
index.html          halaman aplikasi
style.css           tampilan
app.js              logika aplikasi (stok, transaksi, sinkron server)
apps-script/Code.gs server Google Apps Script
```
