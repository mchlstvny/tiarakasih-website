import { randomUUID } from 'node:crypto'
import { periksaPenanda } from './impor.mjs'
import { kolom } from './validasi.mjs'

const tabel = Object.keys(kolom)
const daftarBaca = [...tabel, 'kategori_keterampilan', 'administrasi_pekerja', 'kontak_darurat',
  'riwayat_kerja', 'status_administrasi', 'kesiapan_penawaran', 'kesiapan_pekerjaan']

async function periksaAkses(db, jumlah) {
  // Gunakan identitas admin yang sudah ada dan UUID sementara tanpa akun.
  const { rows } = await db.query('select id_pengguna from public.administrator where aktif limit 1')
  if (!rows.length) throw new Error('Admin aktif tidak ditemukan.')
  for (const [id, admin] of [[rows[0].id_pengguna, true], [randomUUID(), false]]) {
    await db.query('set local role authenticated')
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [id])
    const cek = await db.query('select public.admin_aktif() as aktif')
    if (cek.rows[0].aktif !== admin) throw new Error('Status admin tidak sesuai.')
    for (const nama of daftarBaca) {
      const hasil = await db.query('select count(*)::int as n from public.' + nama)
      const target = admin ? jumlah[nama] : 0
      if (hasil.rows[0].n !== target) throw new Error('Akses baca tidak sesuai pada ' + nama)
    }
    await db.query('reset role')
  }
  await db.query('set local role anon')
  const anonim = await db.query(`select bool_or(has_table_privilege('public.' || nama, 'SELECT')) as boleh
    from unnest($1::text[]) as nama`, [daftarBaca])
  if (anonim.rows[0].boleh) throw new Error('Akses anonim masih tersedia.')
  await db.query('reset role')
  return 'Admin aktif dapat membaca. Non-admin melihat 0 baris. Anonim tidak memiliki izin baca.'
}

export async function verifikasi(db, ref, data) {
  await db.query('begin isolation level repeatable read read only')
  try {
    await periksaPenanda(db, ref)
    const jumlah = {}
    for (const nama of daftarBaca) {
      const hasil = await db.query('select count(*)::int as n from public.' + nama)
      jumlah[nama] = hasil.rows[0].n
    }
    for (const nama of tabel) {
      const fields = kolom[nama].split(' ').join(', ')
      const hasil = await db.query(`with sumber as (
        select ${fields} from jsonb_populate_recordset(null::public.${nama}, $1)
      )
      select count(*)::int as beda from (
        select ${fields} from public.${nama} except all select * from sumber
      ) selisih`, [JSON.stringify(data[nama])])
      if (jumlah[nama] !== data[nama].length || hasil.rows[0].beda !== 0) {
        throw new Error('Isi tabel berbeda dari workbook pada ' + nama)
      }
    }
    const relasi = await db.query(`select
      (select count(*) from public.kompetensi_pekerja k left join public.pekerja p using (id_pekerja)
       where p.id_pekerja is null) +
      (select count(*) from public.penawaran_pekerja o left join public.kompetensi_pekerja k
       using (id_pekerja, jenis_pekerjaan) where k.bersedia is distinct from 1 or not o.penawaran_aktif) +
      (select count(*) from public.keterampilan_pekerja kp left join public.pekerja p using (id_pekerja)
       left join public.keterampilan k using (id_keterampilan)
       where p.id_pekerja is null or k.id_keterampilan is null) +
      (select count(*) from public.keterampilan k left join public.kategori_keterampilan c
       using (kategori_keterampilan) where c.kategori_keterampilan is null) as masalah`)
    if (Number(relasi.rows[0].masalah) !== 0) throw new Error('Relasi data tidak valid.')

    const idBerikut = {}
    for (const [nama, seq, prefix, lebar] of [
      ['pekerja', 'nomor_pekerja', 'P', 3], ['penawaran_pekerja', 'nomor_penawaran', 'PN', 4],
      ['keterampilan', 'nomor_keterampilan', 'K', 3],
    ]) {
      // Baca status urutan tanpa memanggil nextval.
      const { rows } = await db.query('select last_value, is_called from privat.' + seq)
      const berikut = Number(rows[0].last_value) + Number(rows[0].is_called)
      const field = kolom[nama].split(' ')[0]
      const terbesar = Math.max(...data[nama].map(row => Number(row[field].slice(prefix.length))))
      if (berikut !== terbesar + 1) throw new Error('Urutan ID berbeda pada ' + nama)
      idBerikut[nama] = prefix + String(berikut).padStart(lebar, '0')
    }
    const { rows: [siap] } = await db.query(`select count(*)::int as pasangan,
      count(distinct id_pekerja)::int as pekerja,
      (select count(*)::int from public.kesiapan_penawaran where siap_rekomendasi) as penawaran,
      (select count(*)::int from public.pekerja where keterampilan_dikonfirmasi) as dikonfirmasi
      from public.kesiapan_pekerjaan where siap_rekomendasi`)
    const terkonfirmasi = new Set(data.keterampilan_pekerja.map(row => row.id_pekerja))
    const siapKerja = new Set(data.pekerja.filter(row => row.status_ketersediaan === 'SIAP'
      && terkonfirmasi.has(row.id_pekerja)).map(row => row.id_pekerja))
    const pasangan = data.kompetensi_pekerja.filter(row => row.bersedia === 1 && siapKerja.has(row.id_pekerja))
    const penawaran = data.penawaran_pekerja.filter(row => siapKerja.has(row.id_pekerja))
    const simulasi = siap.dikonfirmasi === terkonfirmasi.size && siap.pasangan === pasangan.length
      && siap.pekerja === new Set(pasangan.map(row => row.id_pekerja)).size
      && siap.penawaran === penawaran.length
    const tanpaKonfirmasi = Object.values(siap).every(n => n === 0)
    if (!simulasi && !tanpaKonfirmasi) throw new Error('Kesiapan berbeda dari hasil yang diharapkan.')
    const akses = await periksaAkses(db, jumlah)
    return { jumlah, masalahRelasi: 0, idBerikut, siap, akses }
  } finally {
    await db.query('rollback')
  }
}
