# Dokumentasi Proyek — Sistem Informasi Distribusi Pupuk Bersubsidi (TANI MAKMUR)

Dokumen ini menjelaskan arsitektur, alur bisnis, fungsi setiap file, dan panduan cepat perbaikan untuk aplikasi web **PT Tani Makmur** (Cabang Magetan & Cabang Sragen).

---

## 1. Gambaran Umum & Tech Stack

- **Frontend**: React 19 + Vite 8 (`src/`)
- **Backend / API**: Cloudflare Pages Functions (`functions/api/*`) — juga berjalan otomatis saat dev lokal melalui plugin `cloudflareApiDevPlugin` di `vite.config.js` (membaca `.dev.vars`).
- **Database**: Turso Cloud (`@libsql/client/web`) sebagai **Single Source of Truth** (mode full Cloudflare + Turso, tanpa penyimpanan database lokal di `localStorage`).
- **Export & Dokumen**: `jsPDF` + `jspdf-autotable` (PDF laporan kas & pembayaran kios), `xlsx` (import/export Excel).
- **Deployment**: GitHub (`CVRESEP/TM-TERBARU`, branch `main`) → Cloudflare Pages (`npm run build`, output `dist/`).

### Environment Variables Wajib di Cloudflare Pages (Production & Preview)
- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`
- `SESSION_SECRET`

*(Untuk development lokal, ketiga variabel tersebut disimpan di file `.dev.vars` yang di-ignore oleh Git.)*

---

## 2. Alur Arsitektur Sistem (Full Cloudflare + Turso)

```
Browser (Laptop / Tablet / HP)
   │
   ├─► LoginPage.jsx ──► POST /api/login ──► Set Cookie HttpOnly `tmb_session` (HMAC-SHA256)
   │
   ├─► App.jsx (Mount / Polling 8s / Focus / Online)
   │      └─► tursoService.js (fetchDataFromTurso)
   │             └─► GET /api/data?group=...&offset=...&limit=500
   │                    └─► functions/_lib/turso.js (fetchDataGroup) ──► Turso Cloud
   │
   └─► Mutasi Data (Tambah / Edit / Hapus)
          ├─► App.jsx (saveData)
          ├─► Delete ──► POST /api/delete ──► deleteRecords()
          ├─► Tabel kecil ──► POST /api/sync ──► syncData()
          └─► Tabel besar (>300 baris) / Import ──► POST /api/sync-partial (chunk 250 baris)
```

> **Catatan Penting Batas CPU Cloudflare Free Plan (10ms/request):**
> - Tarik data (`/api/data`) **wajib terpecah** per grup (`master`, `logs`, `penebusan`, `do`, `penyaluran`, `payments`, `kas_angkutan`, `kas_umum`) dan dipaginasi maksimal **500 baris/request** agar tidak terkena `HTTP 503`.
> - Jangan jalankan `ensureTables()` pada setiap request `GET /api/data` — cukup sekali jika query `batch` gagal.

---

## 3. Alur Bisnis Aplikasi (3 Tahap Distribusi + Keuangan)

1. **Tahap 1 — Penebusan (`PenebusanView.jsx`)**
   - Mencatat kuota penebusan DO dari Supplier (default per **8 Ton** / 1 rit).
   - **Nomor DO** menjadi kunci penghubung ke tahap berikutnya.
2. **Tahap 2 — Pengeluaran DO (`PengeluaranDoView.jsx`)**
   - Mencatat pengambilan fisik pupuk dari gudang supplier menggunakan Nomor DO dari Tahap 1.
   - Menghitung sisa kuota DO yang belum dikeluarkan dan sisa kuota siap salur.
3. **Tahap 3 — Penyaluran Kios (`PenyaluranKiosView.jsx`)**
   - Mencatat pengiriman pupuk dari DO ke Kios tujuan dengan sopir & armada.
   - Otomatis membentuk Nomor Penyaluran (`[NO_DO]-[urut]`), mengisi qty default `min(8, sisaKuotaDO)`, menghitung **Total Tagihan**, status **Lunas / Tempo**, serta **Kurang Bayar**.
4. **Pembayaran Kios (`PembayaranKiosView.jsx`)**
   - Mengelola pelunasan tagihan DO kios (hanya menampilkan DO yang masih memiliki kekurangan bayar), pencatatan **Deposit Kios**, serta fitur potong deposit otomatis (`isKiosDeductEnabled`).
   - Menyediakan **Export PDF** laporan pembayaran kios dengan preview modal.
5. **Kas Angkutan (`KasAngkutanView.jsx`) & Kas Umum (`KasUmumView.jsx`)**
   - **Kas Angkutan**: mencatat biaya & pemasukan angkutan per pengiriman/DO (uang makan, solar, palang, upah sopir, lembur, kernet, admin, dll.).
   - **Kas Umum**: mencatat pemasukan & pengeluaran operasional umum kantor/cabang; klik baris membuka detail transaksi.
   - Keduanya memiliki **Export PDF Laporan Keuangan** dengan modal preview, tanda tangan **Dibuat Oleh** (akun pengekspor), **Diperiksa Oleh** (kosong), dan **Direktur** (diambil dari pengaturan per cabang).

---

## 4. Peta File & Panduan Perbaikan

### A. Core & Routing Utama
| File | Fungsi | Kapan Mengedit File Ini |
| :--- | :--- | :--- |
| `src/App.jsx` | State global, autentikasi session, polling Turso 8 detik, `saveData`, modal global, navigasi tab | Masalah sinkronisasi global, alur login/logout, penyimpanan profil user, atau menambah tab/halaman baru |
| `src/index.css` | Styling global, tema hijau, animasi masuk setelah login (`.app-enter-anim`, `.login-welcome-overlay`), hover/interaktif tombol & tabel | Mengubah warna tema, animasi transisi, gaya modal/tabel, atau tampilan input login |
| `index.html` | HTML root & favicon tab browser (`/TM-LOGO.jpg`) | Mengubah judul default atau ikon tab browser |
| `vite.config.js` | Konfigurasi Vite & plugin dev lokal `/api/*` (`cloudflareApiDevPlugin`) | Masalah API lokal saat `npm run dev` |

### B. Halaman & Navigasi (`src/components/`)
| File | Fungsi | Kapan Mengedit File Ini |
| :--- | :--- | :--- |
| `LoginPage.jsx` | Halaman login background sawah (`/pexels-tomfisk-4726224.jpg`), header `TANI MAKMUR`, logo Pupuk Indonesia (`/pupuk-indonesia-logo.png`), menu `Home/About/Services/Contact Us`, form transparan tanpa blur | Mengubah tampilan halaman login, validasi login client, atau info `About/Services/Contact Us` |
| `TopNavbar.jsx` | Navbar atas: nama perusahaan per cabang, indikator status **Turso Realtime / Turso Offline**, filter cabang (`Semua`, `Magetan`, `Sragen`), jam realtime, badge profil akun (klik untuk edit), tombol Keluar | Mengubah menu atas, indikator Turso, jam, atau aksi klik profil |
| `DashboardView.jsx` | Ringkasan 3 tahap distribusi, filter grafik, 3 grafik interaktif (Bar Performa Kios, Garis Performa Tiap Cabang dengan label angka di tiap titik, Bar Pembayaran Kios) + tooltip hover | Mengubah kartu ringkasan dashboard atau grafik SVG & tooltip-nya |
| `PenebusanView.jsx` | Halaman 1. Penebusan (header statistik interaktif + tabel + aksi) | Perbaikan tampilan/filter/perhitungan di tabel Penebusan |
| `PengeluaranDoView.jsx` | Halaman 2. Pengeluaran DO (header statistik interaktif + tabel + aksi) | Perbaikan tampilan/filter/sisa stok di Pengeluaran DO |
| `PenyaluranKiosView.jsx` | Halaman 3. Penyaluran Kios (header statistik interaktif, sinkron data/pembayaran sejajar filter tanggal, lebar kolom bisa diubah, tabel) | Perbaikan tampilan/filter/kolom di Penyaluran Kios |
| `PembayaranKiosView.jsx` | Halaman Pembayaran Kios (filter kios, kurang bayar sesuai filter aktif, deposit, pelunasan, export PDF) | Perbaikan hitung piutang/deposit/pelunasan atau filter pembayaran kios |
| `KasAngkutanView.jsx` | Halaman Kas Angkutan + tombol Export PDF | Perbaikan tabel, filter, atau perhitungan Kas Angkutan |
| `KasUmumView.jsx` | Halaman Kas Umum (klik baris → detail transaksi) + tombol Export PDF | Perbaikan tabel, klik detail baris, atau perhitungan Kas Umum |
| `StokMutasiView.jsx` | Halaman Stok & Mutasi Pupuk | Perbaikan perhitungan stok & mutasi |
| `DaftarProdukView.jsx` | Halaman Daftar Produk Pupuk & harga | Perbaikan data/tampilan daftar produk |
| `MasterDataView.jsx` | Halaman Data Kios, Supplier & Sopir/Armada | Perbaikan tambah/edit/hapus kios, supplier, atau sopir |
| `LaporanView.jsx` | Halaman Laporan & Cetak | Perbaikan rekap cetak & laporan umum |
| `SettingsView.jsx` | Pengaturan nama perusahaan per cabang, direktur per cabang, user management, backup/restore, info koneksi Turso | Mengubah pengaturan cabang/direktur, manajemen akun, atau backup/import JSON/Excel |

### C. Modal & Komponen Pendukung (`src/components/`)
| File | Fungsi |
| :--- | :--- |
| `ModalTransaction.jsx` | Modal tambah/edit untuk Penebusan, Pengeluaran DO (per 8 Ton), Penyaluran Kios (otomatis `min(8, sisaKuota)`), Kas Angkutan, dan Kas Umum |
| `ModalDetailTransaksi.jsx` | Modal lihat detail transaksi (dipakai saat klik baris Kas Umum / transaksi lainnya) |
| `ModalKiosHistory.jsx` | Modal riwayat transaksi & multi-sort per kios |
| `ModalPembayaranPdfPreview.jsx` | Modal preview sebelum export PDF Pembayaran Kios |
| `ModalKasPdfPreview.jsx` | Modal preview sebelum export PDF Kas Umum & Kas Angkutan |
| `PrintPreviewModal.jsx` | Modal preview cetak dokumen umum |
| `ModalUser.jsx` | Modal tambah/edit akun pengguna (Owner/Developer) |
| `ModalUserProfile.jsx` | Modal edit profil akun yang sedang login (nama, jabatan, telepon, email, alamat, catatan, ubah password) |
| `ModalPriceHistory.jsx` | Modal riwayat perubahan harga produk |
| `ModalNotification.jsx` | Modal konfirmasi & notifikasi umum |
| `SyncProgressModal.jsx` | Modal progres sinkronisasi Turso (menampilkan sukses atau error asli jika sinkronisasi gagal) |
| `ImportProgressModal.jsx` | Modal progres import Excel/Backup |
| `ImportModuleButton.jsx` | Tombol import data per modul |
| `DateFilterBar.jsx` | Filter tanggal (Semua, Hari Ini, Bulan & Tahun, Rentang Tanggal) + `matchesDateFilter` |
| `DateInputDdmmyyyy.jsx` | Input tanggal format `DD/MM/YYYY` dengan pemilih kalender native & label `Hari ini tanggal : DD/MM/YYYY` |
| `ResizableTh.jsx` | Header tabel yang lebar kolomnya dapat digeser (*resizable*) & mendukung multi-sort |
| `SearchableSelect.jsx` | Dropdown dengan pencarian (kios, DO, dll.) |
| `TablePagination.jsx` | Navigasi halaman tabel |

### D. Services & Utilities (`src/services/`, `src/utils/`)
| File | Fungsi | Kapan Mengedit File Ini |
| :--- | :--- | :--- |
| `src/services/tursoService.js` | Client API ke `/api/*` (`loginViaApi`, `checkSessionViaApi`, `fetchDataFromTurso`, `syncDataToTurso`, `syncPartialDataToTurso`, `deleteRecordsFromTurso`) | Masalah request/response API ke Cloudflare atau format payload sync |
| `src/utils/dataNormalizer.js` | Normalisasi data mentah dari Turso/import agar field konsisten (`normalizePenebusanList`, `normalizeDoList`, `normalizePenyaluranList`, `normalizeKasUmumList`) | Field dari database tidak terbaca / salah format di UI |
| `src/utils/paymentStats.js` | Perhitungan tagihan, terbayar, sisa kurang bayar per penyaluran (`getPenyaluranPaymentStats`, `matchKiosObject`) | Salah hitung lunas/tempo/sisa bayar atau pencocokan kios |
| `src/utils/companySettings.js` | Helper nama perusahaan & nama direktur per cabang (`resolveBranchCompanyName`, `resolveBranchDirectorName`) | Nama perusahaan atau direktur per cabang tidak muncul di navbar/PDF |
| `src/utils/exportKasPdf.js` | Generator PDF laporan keuangan Kas Umum & Kas Angkutan (`jsPDF` + `autoTable`) | Mengubah format/kolom/tanda tangan/nama file PDF Kas |
| `src/utils/exportPembayaranPdf.js` | Generator PDF laporan Pembayaran Kios | Mengubah format/kolom/nama file PDF Pembayaran Kios |
| `src/utils/currency.js` | Format mata uang Rupiah | Mengubah format angka/Rupiah |
| `src/utils/useSortableTable.jsx` | Hook multi-column sorting untuk semua tabel | Masalah urutan/sortir lebih dari satu kolom |
| `src/utils/useResizableColumns.js` | Hook pengaturan lebar kolom tabel | Masalah geser/simpan lebar kolom |
| `src/utils/usePagination.jsx` | Hook paginasi tabel | Masalah jumlah baris per halaman |

### E. Backend Cloudflare Pages Functions (`functions/`)
| File | Endpoint / Peran | Kapan Mengedit File Ini |
| :--- | :--- | :--- |
| `functions/_lib/auth.js` | Pembuatan & verifikasi token sesi HMAC-SHA256 (`tmb_session` cookie) | Masalah sesi login / cookie expired |
| `functions/_lib/turso.js` | Koneksi `@libsql/client/web` ke Turso, `ensureTables`, `fetchDataGroup` (paginasi), `syncData`, `syncPartial`, `deleteRecords` | Masalah query SQL, kolom tabel baru di Turso, atau batas eksekusi Cloudflare |
| `functions/api/login.js` | `POST /api/login` — verifikasi username/password di tabel `users` Turso + set cookie | Masalah login gagal / fallback user |
| `functions/api/logout.js` | `POST /api/logout` — hapus cookie sesi | Masalah logout |
| `functions/api/session.js` | `GET /api/session` — cek sesi aktif saat reload | Masalah ter-logout saat refresh |
| `functions/api/data.js` | `GET /api/data` — ambil data Turso (mendukung `?group=...&offset=...&limit=...`) | Masalah fetch data awal atau polling |
| `functions/api/sync.js` | `POST /api/sync` — simpan perubahan tabel kecil/settings ke Turso | Masalah simpan data normal |
| `functions/api/sync-partial.js` | `POST /api/sync-partial` — simpan batch tabel besar / import massal | Masalah import atau simpan data >300 baris |
| `functions/api/delete.js` | `POST /api/delete` — hapus permanen baris di Turso berdasarkan ID | Masalah data muncul lagi setelah dihapus |

---

## 5. Checklist Cepat Saat Terjadi Masalah (Troubleshooting)

1. **Muncul "Turso Offline" / `HTTP 503` di Cloudflare Pages**:
   - Cek **Cloudflare Pages → Settings → Environment variables** (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `SESSION_SECRET`) sudah terpasang di **Production & Preview**, lalu **Retry deployment**.
   - Jika data makin besar dan kena batas CPU Cloudflare, perkecil `pageSize` di `src/services/tursoService.js` (`fetchDataFromTurso`) atau `CHUNK_SIZE` di `syncPartialDataToTurso`.
2. **Data terhapus tapi muncul lagi**:
   - Cek apakah fungsi hapus memanggil `saveData(..., { deletions: [{ tableName, ids }] })` di `App.jsx` agar `POST /api/delete` ikut menghapus ID di Turso.
3. **Perubahan di Pengaturan / Profil Akun hilang saat reload**:
   - Pastikan tersimpan ke `settings` via `saveData` (`App.jsx`) dan kolom/key-nya ikut ter-merge saat `checkSessionViaApi` atau `pullDataFromTurso`.
4. **Menambah kolom baru pada tabel transaksi**:
   - Tambahkan nama kolom di **3 tempat** agar tersimpan penuh ke Turso:
     1. `functions/_lib/turso.js` (`ensureTables` & `TABLE_COLUMNS`)
     2. `src/services/tursoService.js` (`tableColumnsMap` untuk mode direct jika dipakai)
     3. Komponen UI / modal form (`ModalTransaction.jsx` / `*View.jsx`).
5. **Verifikasi sebelum push ke GitHub**:
   - Jalankan `npm run lint` (pastikan **0 error**) dan `npm run build` (pastikan bundle `dist/` sukses terbangun).

