# Toko Central — Kontrol Stok & Penjualan Eceran

Aplikasi web untuk **Toko Central** milik Yovinus:

| Cabang | Alamat |
|---|---|
| **Ranai (Pusat)** | Jl. Pramuka, Batu Hitam, Ranai, Natuna |
| Sedanau | Sedanau, Natuna |
| Tanjung Batang | Tanjung Batang, Natuna |

WhatsApp toko: 0821-2200-0642

Buka: **https://jauharisaputra.github.io/stok-toko-bangunan/**

## Menu

| Menu | Isi |
|---|---|
| **Penjualan (Kasir)** | Penjualan eceran: cari/scan item, ubah qty & harga, diskon nota, bayar tunai/transfer/tempo, kembalian, cetak struk 58/80 mm, kirim struk via WhatsApp |
| **Daftar Penjualan & Retur** | Semua nota, lihat/cetak ulang struk, **retur penjualan** (stok kembali; memotong piutang dulu bila nota tempo) |
| **Piutang** | **Daftar Tagihan Piutang** (per nota, tanda jatuh tempo), **Daftar Piutang** (per pelanggan, cetak tagihan, kirim WA), **Penerimaan Piutang** (alokasi otomatis ke nota tertua, cetak kwitansi) |
| **Pembelian & Retur** | Input pembelian dari vendor (stok bertambah, harga beli diperbarui), daftar pembelian, **retur pembelian** |
| **Sisa Stok** | Stok semua item di semua cabang, warna peringatan stok minimum, CSV, cetak |
| **Kiriman Antar Cabang** | Kirim barang Ranai ⇄ Sedanau ⇄ Tanjung Batang; stok tujuan bertambah setelah ditekan **Terima** |
| **Stok Opname** | Hitung fisik; juga untuk mengisi stok awal |
| **Master File** | Item (termasuk impor CSV), Pelanggan, Vendor, Karyawan |
| **Lainnya** | **Barang Masuk (Penyesuaian Stok)**, **Barang Keluar (Rusak/Hilang/Free)** — bisa banyak item per dokumen, **Kartu Stok**, **Kartu Piutang** (debit/kredit/saldo per pelanggan), **Validasi Barang Keluar** (pemilik menyetujui/menolak barang keluar yang dicatat kasir; ditolak = stok kembali) |
| **Laporan** | Laporan Penjualan (bersih, laba kotor, per hari, per cabang, item terlaris) dan **Laporan Total Transaksi** (semua jenis transaksi + uang tunai/transfer masuk untuk setoran kasir) |

Hak akses: **Pemilik** melihat & mengelola semua cabang, item, harga, dan karyawan. **Kasir/admin cabang** hanya mencatat transaksi cabangnya sendiri.

## Akun awal

| Pengguna | Peran | PIN |
|---|---|---|
| Yovinus | Pemilik | 1234 |
| Kasir Ranai | Kasir cabang | 1111 |
| Kasir Sedanau | Kasir cabang | 2222 |
| Kasir Tanjung Batang | Kasir cabang | 3333 |

> **Ganti semua PIN** di menu Karyawan / Pengaturan sebelum dipakai.

## Mulai pakai dengan data sungguhan

1. **Item** — daftar awal diambil dari Master File Item program lama (Hollow Galvanis, Pipa Arcelon, Paku, Cat). Harga jual dan stok masih **contoh**.
   Cara tercepat: menu Item → **Unduh template CSV** → isi/ubah di Excel (kolom `kode; nama; kategori; satuan; harga_beli; harga_jual; min`) → simpan sebagai CSV → **Impor CSV**. Item dengan kode sama diperbarui, sisanya ditambahkan.
2. Pengaturan → **Kosongkan stok & transaksi**.
3. Isi stok awal tiap cabang lewat **Penyesuaian / Opname**.

## Database Google Sheet (agar semua cabang memakai data yang sama)

Tanpa server, data hanya tersimpan di browser perangkat itu (mode lokal). Database-nya berupa **satu Google Sheet** berisi tab Item, Penjualan, Detail Penjualan, Piutang, Penerimaan Piutang, Retur, Pembelian, Barang Masuk Keluar, Kartu Stok, Pelanggan, Vendor, Karyawan, Cabang, Pengaturan, ditambah tab tersembunyi `_data` (database utama, jangan diubah).

1. Buka spreadsheet **Database Toko Central** (atau buat dari `Database Toko Central.xlsx` → unggah ke Drive → buka dengan Google Sheets).
2. Isi data awal: tab **Item** (kolom kuning *Harga Jual*, kolom hijau *Stok Ranai/Sedanau/Tanjung Batang* = stok awal), **Karyawan** (nama & PIN), **Pelanggan**, **Vendor**, **Pengaturan**.
3. **Ekstensi → Apps Script** → hapus isi `Code.gs`, tempel isi [`apps-script/Code.gs`](apps-script/Code.gs) → Simpan.
4. Muat ulang spreadsheet → menu **Toko Central → 1. Pasang / siapkan database** → izinkan akses → catat **Kunci API**.
5. Di Apps Script: **Terapkan → Deployment baru → Aplikasi web** · Jalankan sebagai: *Saya* · Akses: *Siapa saja* → salin URL `/exec`.
6. Di aplikasi: layar masuk → *Atur koneksi server* → isi URL + Kunci API. Ulangi di setiap HP/komputer kasir.

Setelah terpasang:
- Tab tampilan diperbarui otomatis ±5 menit setelah ada transaksi (atau menu *Perbarui tampilan sheet sekarang*).
- Harga/nama item bisa diubah di tab Item → menu *Terapkan perubahan tab Item*. Stok item lama diubah lewat aplikasi (Stok Opname).
- Cadangan otomatis tiap malam ke folder Drive *Cadangan Toko Central*.
- Jika kode Apps Script diubah: Kelola deployment → Edit → Versi baru (URL tetap sama).

## Catatan

- Penjualan tidak bisa melebihi stok di sistem, kecuali diaktifkan di Pengaturan (*Izinkan stok minus*).
- Laba kotor dihitung dari harga beli item saat transaksi terjadi.
- Struk dicetak lewat dialog cetak browser; pilih printer struk dan atur ukuran kertas 58/80 mm di Pengaturan.

## Struktur

```
index.html          halaman aplikasi
style.css           tampilan
app.js              logika aplikasi
apps-script/Code.gs server Google Apps Script
```
