# Yayasan Tiara Kasih — Fase 1

Sistem internal Yayasan Tiara Kasih di Makassar untuk mengelola data pekerja. Akses dibatasi untuk administrator aktif. Aplikasi menggunakan React, TypeScript, Vite, React Router, Tailwind CSS, shadcn/ui, dan Supabase.

## Status pengembangan

- **Selesai** — Login email dan kata sandi, pemeriksaan admin aktif, sesi persisten, logout, serta navigasi desktop dan seluler.
- **Basis data pengembangan** — Tiga migrasi sudah diterapkan. Sepuluh tabel menggunakan Row Level Security (RLS) dan bucket foto bersifat privat. Impor melalui SQL Editor sudah selesai.
- **Dashboard** — Statistik pekerja dan grafik ketersediaan serta kompetensi menggunakan data Supabase. Data diperbarui saat tab kembali aktif dan setiap 30 detik selama halaman terlihat.
- **Data Pekerja** — Daftar dan detail tersedia untuk admin aktif. Pencarian mencakup nama dan ID. Filter kompetensi dan pengalaman minimal berlaku pada pekerjaan yang sama. Daftar menampilkan 10 pekerja per halaman.
- **Tahap berikutnya** — Tombol Tambah Pekerja dinonaktifkan sampai formulir pendaftaran tersedia. Pengeditan profil dan pengelolaan katalog keterampilan masih dalam rencana.

Proyek Supabase **tiarakasih-website** di Singapura digunakan khusus untuk pengembangan. Untuk menjalankan aplikasi dengan proyek ini, cukup siapkan konfigurasi frontend di bawah. **Jangan jalankan ulang migrasi atau impor.**

## Menjalankan proyek lokal

Gunakan Node.js 24 dan npm. Dari direktori proyek, pasang dependensi dan salin contoh konfigurasi jika file lokal belum ada.

```sh
npm ci
cp -n .env.example .env.development.local
```

Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` dari pengaturan API Supabase. Kedua nilai ini tersedia di browser. Kata sandi PostgreSQL dan kunci rahasia hanya boleh berada di sisi server atau alat lokal.

```sh
npm run dev
```

Buka alamat yang ditampilkan Vite. Gunakan email dan kata sandi akun Supabase Auth yang sudah diberi akses admin. Pendaftaran publik dan login anonim dinonaktifkan.

## Login dan pengujian akses

Aplikasi memverifikasi identitas pengguna dan memanggil `admin_aktif()` saat masuk, memulihkan sesi, dan kembali ke tab aktif. RLS membatasi akses data langsung di Supabase.

1. Buka `/pekerja` tanpa sesi. Aplikasi mengarahkan ke `/masuk`. Setelah login admin berhasil, aplikasi mengembalikan Anda ke halaman tersebut.
2. Muat ulang halaman. Sesi tetap aktif. Buka Dashboard dan bandingkan jumlah pekerja dengan distribusi status. Status kosong muncul sebagai **Belum Diketahui**. Setiap pekerja dihitung sekali per jenis pekerjaan, sehingga jumlah kompetensi dapat melebihi jumlah pekerja.
3. Klik **Keluar** untuk mengakhiri sesi perangkat ini. Buka `/dashboard` secara langsung untuk memastikan akses meminta login kembali.

| Perintah | Cakupan |
|---|---|
| `npm test` | Perhitungan Dashboard, umur, pengalaman, alasan kesiapan, migrasi, akses berdasarkan peran, dan aturan data di PostgreSQL sementara melalui PGlite. Auth dan Storage disimulasikan. |
| `npm run build -- --mode development` | Pemeriksaan TypeScript dan build dengan konfigurasi pengembangan. |
| `npm run test:auth` | Akses anonim, kredensial salah, serta login dan logout akun uji yang tersedia di Supabase pengembangan. |

Pengujian langsung di Supabase sudah memverifikasi login, akses data, dan logout admin aktif, serta penolakan akses anonim dan kredensial salah. Skenario non-admin yang berhasil masuk ke Auth tetapi ditolak aplikasi diuji secara lokal. Yayasan hanya memerlukan akun admin.

Untuk `npm run test:auth`, isi `SUPABASE_DEV_REF` sesuai URL proyek. Jika ingin menguji akun yang sudah ada, buat `private/uji-auth.env` secara lokal. File ini diabaikan Git dan tidak dibaca oleh frontend.

```dotenv
SUPABASE_TEST_EMAIL=
SUPABASE_TEST_PASSWORD=
SUPABASE_NONADMIN_EMAIL=
SUPABASE_NONADMIN_PASSWORD=
```

Kedua variabel non-admin bersifat opsional. Gunakan tanda kutip untuk kata sandi yang mengandung karakter khusus. Skrip memeriksa hak akses dengan menghitung baris tanpa mengambil profil pekerja, kemudian mengakhiri sesi uji.

## Membuat proyek pengembangan Supabase baru

Bagian ini hanya untuk proyek baru yang masih kosong.

1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan buat proyek baru bernama **tiarakasih-dev**. Simpan kata sandi basis data di pengelola kata sandi. Catat referensi proyek dari URL dashboard.
2. Di pengaturan Authentication, nonaktifkan **Allow new users to sign up** dan akses anonim. Aktifkan metode email dan kata sandi untuk admin yang diundang. Gunakan alamat lokal Vite sebagai Site URL untuk pengembangan. [Konfigurasi Auth](https://supabase.com/docs/guides/auth/general-configuration)
3. Salin `.env.example` ke `.env.development.local`. Isi URL proyek dan kunci **publishable** dari pengaturan API. Biarkan variabel koneksi basis data kosong sampai diperlukan untuk impor. Gunakan variabel berawalan `VITE_` hanya untuk nilai yang boleh dilihat browser. [Kunci API](https://supabase.com/docs/guides/api/api-keys)
4. Pastikan dashboard menunjukkan **tiarakasih-dev**. Di SQL Editor, jalankan setiap berkas berikut satu kali dalam urutan ini. Periksa hasil setiap langkah sebelum melanjutkan.
   - [Skema dan aturan data](supabase/migrations/20261227000100_skema.sql)
   - [Akses admin dan penyimpanan foto privat](supabase/migrations/20261227000200_akses.sql)
   - [Penyimpanan profil dan konfirmasi keterampilan](supabase/migrations/20261227000300_pendaftaran.sql)
5. Di Authentication → Users, undang atau buat akun admin pengembangan. Salin UUID akun tersebut. Di SQL Editor proyek pengembangan, ganti nilai contoh berikut dengan UUID akun yang sudah diperiksa.

```sql
insert into public.administrator (id_pengguna, aktif)
values ('UUID_ADMIN_PENGEMBANGAN', true);
```

Untuk mencabut akses, ubah `aktif` menjadi `false` untuk UUID tersebut. Aplikasi tidak memiliki fungsi untuk memberikan hak admin kepada diri sendiri.

6. Sebelum mengimpor, pastikan jumlah pekerja nol, seluruh tabel aplikasi memakai RLS, dan bucket foto privat.

```sql
select count(*) as jumlah_pekerja from public.pekerja;
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
select id, public from storage.buckets where id = 'foto-pekerja';
```

Hasil yang diharapkan pada proyek baru adalah 0 pekerja, 10 tabel aplikasi dengan `rowsecurity = true`, dan `public = false` untuk bucket. SQL Editor memakai hak pengelola. Untuk memeriksa akses pengguna secara terpisah, jalankan skrip berikut di proyek pengembangan setelah mengganti UUID. Transaksi diakhiri dengan rollback.

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'UUID_ADMIN_PENGEMBANGAN', true);
select public.admin_aktif() as admin_aktif;
select count(*) from public.pekerja;
rollback;
```

Untuk admin aktif, hasil pertama harus `true`. Ulangi dengan UUID akun pengujian tanpa hak admin. Hasilnya harus `false` dan jumlah pekerja harus 0. Setelah impor mock, perbedaan jumlah menjadi terlihat. Gunakan akun uji terpisah untuk menguji autentikasi dan unggahan foto melalui aplikasi saat modul tersebut tersedia. [Kebijakan RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Akses Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Data mock khusus pengembangan

Impor awal melalui SQL Editor sudah diverifikasi. Kelima lembar berisi 510 baris, dengan tujuh kategori keterampilan sebagai referensi tambahan.

| Data | Jumlah |
|---|---:|
| Pekerja | 50 |
| Kompetensi | 86 |
| Penawaran | 200 |
| Keterampilan | 12 |
| Hubungan pekerja–keterampilan | 162 |

Pada saat impor, semua daftar keterampilan menunggu konfirmasi. Jumlah pasangan pekerjaan dan penawaran siap rekomendasi masing-masing nol. ID berikutnya saat itu adalah `P051`, `PN0201`, dan `K013`.

Validasi lokal dan pengujian impor sementara memakai workbook di `data/TiaraKasih_Mock_Data.xlsx`. Keduanya dapat dijalankan tanpa kredensial.

```sh
npm run mock:validasi
npm run test:workbook
```

Validasi memeriksa nama kolom, nilai kosong, kategori, duplikat, referensi, kesediaan, pengalaman, aturan ART, dan gaji. Laporan menampilkan nama lembar serta nomor baris tanpa isi pribadi. Dua lembar skenario tetap di workbook. Nilai `-1` pada usia yang dirawat berarti *tidak berlaku* untuk ART.

### Impor untuk proyek pengembangan baru

Gunakan salah satu metode impor hanya pada proyek pengembangan kosong. Pembuatan proyek, migrasi, build, dan pengujian tidak menjalankan impor.

1. Buat penanda khusus pengembangan di SQL Editor **tiarakasih-dev**. Ganti nilai contoh dengan referensi proyek yang tepat. Penanda ini berada di luar migrasi.

```sql
create table privat.proyek_pengembangan (project_ref text primary key);
revoke all on privat.proyek_pengembangan from public, anon, authenticated;
insert into privat.proyek_pengembangan values ('REFERENSI_PROYEK_DEV');
```

2. Isi `SUPABASE_DEV_REF` dengan referensi yang sama di `.env.development.local`.

#### Metode SQL Editor

Buat direktori `private/` dan hasilkan skrip lokal dari workbook yang sudah divalidasi.

```sh
mkdir -p private
node scripts/import-mock/sql-editor.mjs
```

File `private/impor-dev.sql` memuat data mock. Pastikan nama dan referensi proyek di dashboard sesuai dengan skrip. Jalankan seluruh file satu kali di SQL Editor sebagai `postgres`. Skrip memeriksa penanda proyek, tabel kosong, isi data, relasi, urutan ID, dan akses sebelum menyimpan transaksi. Ringkasan setelah `COMMIT` dapat dijalankan kembali secara terpisah.

#### Metode koneksi PostgreSQL

1. Pada menu **Connect**, pilih **Direct connection** atau **Session pooler** pada port 5432. Masukkan URI PostgreSQL ke `SUPABASE_DEV_DB_URL`, dengan kata sandi yang sudah di-encode untuk URI. Jangan menyertakan parameter kueri. [Koneksi PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres)
2. Unduh sertifikat CA dari pengaturan SSL basis data ke `private/supabase-dev-ca.crt`. Importir memverifikasi sertifikat dan nama host. [Konfigurasi SSL](https://supabase.com/docs/guides/platform/ssl-enforcement)
3. Jalankan **satu** dari dua perintah berikut. Perintah pertama mempertahankan semua daftar sebagai belum dikonfirmasi. Perintah kedua menyimulasikan konfirmasi hanya untuk pekerja yang memiliki catatan keterampilan.

```sh
npm run mock:impor
npm run mock:impor -- --simulasi-konfirmasi
```

Importir memeriksa kecocokan URL aplikasi, referensi koneksi PostgreSQL, dan penanda di database. Tabel sumber harus kosong. Seluruh penulisan dan pengaturan ulang urutan ID dilakukan dalam satu transaksi. Jika gagal, periksa konfigurasi dan ulangi setelah penyebabnya diperbaiki.

**Asumsi pengujian.** Pada workbook saat ini, simulasi mengonfirmasi 48 daftar. Dua pekerja tanpa keterampilan tercatat tetap belum dikonfirmasi. Hasilnya 39 pekerja dengan 63 pasangan pekerja–pekerjaan siap. Tanpa simulasi, seluruh daftar menunggu konfirmasi admin.

## Aturan data dan antarmuka database

- `simpan_pekerja(data, kode)` menyimpan profil dan relasi dalam satu transaksi. Tanpa kode, sistem membuat ID dan hanya membutuhkan `nama_pekerja`. Bagian yang tidak dikirim dipertahankan. Data kompetensi yang dikirim menggantikan nilai kategori tersebut. Gunakan `null` untuk pengalaman atau kesediaan yang belum diketahui.
- Penawaran baru membutuhkan lokasi, tanggung jawab rumah tangga, dan kedua nilai gaji positif. Perubahan preferensi dilakukan dengan menonaktifkan penawaran lama dan memilih kombinasi baru. Kesediaan 0 atau kosong menonaktifkan semua penawaran terkait. Aktivasi ulang memerlukan ID penawaran, kedua nilai gaji terbaru, `konfirmasi_kesediaan: true` dan `konfirmasi_gaji: true`.
- `keterampilan` pada data profil berisi daftar lengkap ID. Perubahan daftar membatalkan konfirmasi. Panggil `konfirmasi_keterampilan(kode, daftar)` setelah admin memeriksa daftar yang tersimpan. Daftar kosong membutuhkan konfirmasi eksplisit.
- `status_administrasi` menampilkan status ketersediaan, kelengkapan, dan status keterampilan. `kesiapan_penawaran` dan `kesiapan_pekerjaan` menghitung kesiapan dari data terkini. Data pribadi, riwayat kerja, dan tanggal bergabung tidak digunakan dalam perhitungan.
- NIK belum dikumpulkan. Tabel riwayat kerja dan kontak darurat tersedia untuk tahap berikutnya. Foto menggunakan bucket privat dengan batas 5 MiB per file.
- Struktur frontend mengikuti `src/app` untuk rute, `src/components/ui` untuk komponen shadcn, dan `src/lib` untuk integrasi. Modul berikutnya akan berada di `src/features`.

## Produksi dan privasi

Buat proyek Supabase produksi terpisah saat penerapan disetujui. Gunakan `.env.production.local` hanya untuk URL dan kunci publishable produksi. Terapkan migrasi skema dan aktifkan akun admin yang berwenang. Pastikan jumlah pekerja awal nol. Penanda pengembangan dan importir mock harus tetap di lingkungan pengembangan.

Sebelum melakukan commit, periksa `git status --short --untracked-files=all` dan `git diff --cached --stat`. Simpan data lokal hanya di direktori yang dikecualikan Git. Berkas `.env.example` boleh berisi nama variabel dan nilai kosong.
