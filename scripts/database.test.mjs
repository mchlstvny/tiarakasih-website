import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { bacaWorkbook, kolom } from './import-mock/validasi.mjs'
import { impor, periksaTujuan } from './import-mock/impor.mjs'
import { verifikasi } from './import-mock/verifikasi.mjs'
import { buatSql } from './import-mock/sql-editor.mjs'

const migrasi = new URL('../supabase/migrations/', import.meta.url)
const pengguna = '00000000-0000-4000-8000-000000000001'

async function database(t) {
  const db = new PGlite()
  t.after(() => db.close())
  // Pengganti minimal objek milik Supabase untuk PostgreSQL lokal.
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select, insert, update, delete on storage.objects to authenticated;
    insert into auth.users values ('${pengguna}');
  `)
  for (const nama of (await readdir(migrasi)).sort()) {
    await db.exec(await readFile(new URL(nama, migrasi), 'utf8'))
  }
  return db
}

test('Migrasi, RLS, pendaftaran dan kesiapan per pekerjaan', async (t) => {
  const db = await database(t)
  const baca = async (sql, params = []) => (await db.query(sql, params)).rows
  const simpan = async (data, kode = null) => (await baca(
    'select public.simpan_pekerja($1, $2) as kode', [JSON.stringify(data), kode]
  ))[0].kode
  const konfirmasi = (daftar) => baca('select public.konfirmasi_keterampilan($1,$2)', ['P001', daftar])
  const status = async () => (await baca('select * from public.status_administrasi'))[0]
  const siap = async () => (await baca(
    'select jenis_pekerjaan, siap_rekomendasi from public.kesiapan_pekerjaan order by jenis_pekerjaan'
  )).map(row => row.siap_rekomendasi)

  assert.equal((await baca('select * from pekerja')).length, 0)
  assert.equal((await baca('select public from storage.buckets'))[0].public, false)
  await db.exec('set role anon')
  await assert.rejects(baca('select * from pekerja'), { code: '42501' })
  await assert.rejects(simpan({ nama_pekerja: 'Uji' }), { code: '42501' })
  await db.exec(`reset role; set request.jwt.claim.sub = '${pengguna}'; set role authenticated`)
  await assert.rejects(simpan({ nama_pekerja: 'Uji' }), { code: '42501' })
  await assert.rejects(baca('insert into administrator values (auth.uid(),true)'), { code: '42501' })
  await assert.rejects(baca("insert into storage.objects values ('foto-pekerja','uji')"), { code: '42501' })
  await db.exec(`reset role; insert into administrator (id_pengguna,aktif) values ('${pengguna}',true); set role authenticated`)
  await assert.rejects(baca("insert into pekerja (nama_pekerja) values ('Uji')"), { code: '42501' })
  await baca("insert into storage.objects values ('foto-pekerja','uji')")
  await assert.rejects(baca("insert into storage.objects values ('lain','uji')"), { code: '42501' })
  assert.equal(await simpan({ nama_pekerja: 'Uji' }), 'P001')
  assert.equal((await status()).administrasi_lengkap, false)
  assert.equal((await status()).status_keterampilan, 'BELUM_DIKONFIRMASI')
  const bayi = { jenis_pekerjaan: 'BAYI', pengalaman_bulan: 0, bersedia: 1 }
  const art = { jenis_pekerjaan: 'ART', bersedia: 1 }
  const offer = { jenis_pekerjaan: 'BAYI', lokasi_penempatan: 'DALAM_MAKASSAR',
    bantu_pekerjaan_rumah: 0, gaji_minimum: 100, gaji_harapan: 200 }
  await simpan({ status_ketersediaan: 'SIAP', kompetensi: [bayi, art],
    penawaran: [offer, { ...offer, jenis_pekerjaan: 'ART' }] }, 'P001')
  assert.deepEqual(await siap(), [false, false])
  assert.equal((await baca("select pengalaman_bulan from kompetensi_pekerja where jenis_pekerjaan='ART'"))[0].pengalaman_bulan, null)
  await konfirmasi([])
  assert.equal((await status()).status_keterampilan, 'TANPA_KETERAMPILAN_DIKONFIRMASI')
  assert.deepEqual(await siap(), [false, true])
  await baca("select simpan_katalog('Uji','Keterampilan uji')")
  await simpan({ keterampilan: ['K001'] }, 'P001')
  assert.deepEqual(await siap(), [false, false])
  await assert.rejects(konfirmasi([]))
  await konfirmasi(['K001'])
  assert.equal((await status()).status_keterampilan, 'DAFTAR_DIKONFIRMASI')
  await simpan({ keterampilan: ['K001'] }, 'P001')
  assert.deepEqual(await siap(), [false, true])
  await simpan({ keterampilan: [] }, 'P001')
  assert.deepEqual(await siap(), [false, false])
  await konfirmasi([])
  await simpan({ tanggal_lahir: '2000-01-01', administrasi: {
    nomor_telepon: '000000', tanggal_bergabung: '2020-01-01'
  } }, 'P001')
  assert.equal((await status()).administrasi_lengkap, true)

  for (const invalid of [{ gaji_minimum: 0 }, { gaji_minimum: 201 }, { gaji_harapan: null },
    { jenis_pekerjaan: 'ART', bantu_pekerjaan_rumah: 1 }]) {
    await assert.rejects(simpan({ nama_pekerja: 'Gagal', penawaran: [
      { ...offer, lokasi_penempatan: 'LUAR_MAKASSAR', ...invalid }
    ] }, 'P001'))
  }
  await assert.rejects(simpan({ penawaran: [offer] }, 'P001'), { code: '23505' })
  await assert.rejects(simpan({ kompetensi: [bayi, bayi] }, 'P001'))
  await assert.rejects(simpan({ penawaran: [{ ...offer, id_penawaran: 'PN0001',
    lokasi_penempatan: 'LUAR_MAKASSAR' }] }, 'P001'))
  assert.equal((await baca('select nama_pekerja from pekerja'))[0].nama_pekerja, 'Uji')
  await simpan({ kompetensi: [{ ...bayi, bersedia: 0 }] }, 'P001')
  assert.deepEqual(await siap(), [false, false])
  assert.equal((await baca("select penawaran_aktif from penawaran_pekerja where id_penawaran='PN0001'"))[0].penawaran_aktif, false)
  const ulang = { id_penawaran: 'PN0001', gaji_harapan: 250, gaji_minimum: 150 }
  const lengkap = { ...ulang, konfirmasi_kesediaan: true, konfirmasi_gaji: true }
  await assert.rejects(simpan({ penawaran: [lengkap] }, 'P001'))
  await simpan({ kompetensi: [bayi] }, 'P001')
  assert.deepEqual(await siap(), [false, false])
  await assert.rejects(simpan({ penawaran: [ulang] }, 'P001'))
  await simpan({ penawaran: [lengkap] }, 'P001')
  assert.deepEqual(await siap(), [false, true])
  await simpan({ penawaran: [{ id_penawaran: 'PN0001', penawaran_aktif: false },
    { ...offer, lokasi_penempatan: 'LUAR_MAKASSAR' }] }, 'P001')
  assert.deepEqual((await baca("select siap_rekomendasi from kesiapan_penawaran where jenis_pekerjaan = 'BAYI' order by id_penawaran"))
    .map(row => row.siap_rekomendasi), [false, true])
  await simpan({ status_ketersediaan: 'BEKERJA' }, 'P001')
  assert.deepEqual(await siap(), [false, false])
  await db.exec('reset role; update administrator set aktif=false; set role authenticated')
  for (const table of ['pekerja','administrasi_pekerja','kompetensi_pekerja','penawaran_pekerja',
    'keterampilan','keterampilan_pekerja','status_administrasi','kesiapan_pekerjaan','storage.objects']) {
    assert.equal((await baca('select * from ' + table)).length, 0)
  }
  await assert.rejects(simpan({ nama_pekerja: 'Uji' }), { code: '42501' })
})

test('Tujuan impor harus cocok dengan proyek pengembangan', () => {
  const ref = 'a'.repeat(20)
  const env = {
    SUPABASE_DEV_REF: ref,
    VITE_SUPABASE_URL: 'https://' + ref + '.supabase.co',
    SUPABASE_DEV_DB_URL: 'postgresql://postgres:uji@db.' + ref + '.supabase.co:5432/postgres',
  }
  assert.equal(periksaTujuan(env).ref, ref)
  assert.throws(() => periksaTujuan({ ...env, SUPABASE_DEV_REF: 'b'.repeat(20) }))
  assert.throws(() => periksaTujuan({ ...env, SUPABASE_DEV_DB_URL: env.SUPABASE_DEV_DB_URL.replace(ref, 'b'.repeat(20)) }))
})

test('SQL Editor: impor atomik, penanda, konflik, relasi dan akses', { skip: !process.env.UJI_WORKBOOK }, async (t) => {
  const db = await database(t)
  const { data, masalah } = await bacaWorkbook()
  assert.deepEqual(masalah, [])
  const ref = 'a'.repeat(20)
  const sql = buatSql(ref, data)
  await db.query('insert into administrator (id_pengguna,aktif) values ($1,true)', [pengguna])
  const gagal = async (skrip, kode) => {
    await assert.rejects(db.exec(skrip), { code: kode })
    await db.exec('rollback')
  }
  await gagal(sql, '42P01')
  await db.exec("create table privat.proyek_pengembangan (project_ref text primary key)")
  await db.query('insert into privat.proyek_pengembangan values ($1)', ['b'.repeat(20)])
  await gagal(sql, 'P0001')
  await db.query('update privat.proyek_pengembangan set project_ref = $1', [ref])
  const salah = { ...data, penawaran_pekerja: data.penawaran_pekerja.map(row => ({ ...row, gaji_minimum: 0 })) }
  await gagal(buatSql(ref, salah), '23514')
  assert.equal((await db.query('select count(*)::int as n from pekerja')).rows[0].n, 0)
  assert.equal((await db.query('select count(*)::int as n from kategori_keterampilan')).rows[0].n, 0)
  await gagal(sql.replace('if not public.admin_aktif()', 'if public.admin_aktif()'), 'P0001')
  assert.equal((await db.query('select last_value::int as n from privat.nomor_pekerja')).rows[0].n, 1)
  const hasil = await db.exec(sql)
  const ringkasan = hasil.at(-1).rows[0]
  assert.equal(Number(ringkasan.pekerja), 50)
  assert.equal(Number(ringkasan.kategori), 7)
  assert.equal(Number(ringkasan.pasangan_siap), 0)
  await gagal(sql, 'P0001')
  const laporan = await verifikasi(db, ref, data)
  assert.deepEqual(laporan.idBerikut, { pekerja: 'P051', penawaran_pekerja: 'PN0201', keterampilan: 'K013' })
  assert.deepEqual(laporan.siap, { pasangan: 0, pekerja: 0, penawaran: 0, dikonfirmasi: 0 })
  assert.equal((await db.query('select count(*)::int as n from administrator where aktif')).rows[0].n, 1)
})

test('Impor workbook lokal, transaksi dan urutan ID', { skip: !process.env.UJI_WORKBOOK }, async (t) => {
  const db = await database(t)
  const { data, masalah } = await bacaWorkbook()
  assert.deepEqual(masalah, [])
  const ref = 'a'.repeat(20)
  await assert.rejects(impor(db, ref, data), { code: '42P01' })
  await db.exec("create table privat.proyek_pengembangan (project_ref text primary key)")
  await db.query('insert into privat.proyek_pengembangan values ($1)', [ref])
  await assert.rejects(impor(db, 'b'.repeat(20), data))
  const penawaran = data.penawaran_pekerja.map(row => ({ ...row, gaji_minimum: 0 }))
  await assert.rejects(impor(db, ref, { ...data, penawaran_pekerja: penawaran }), { code: '23514' })
  assert.equal((await db.query('select count(*)::int as n from pekerja')).rows[0].n, 0)
  await impor(db, ref, data, true)
  await db.query('insert into administrator (id_pengguna,aktif) values ($1,true)', [pengguna])
  const laporan = await verifikasi(db, ref, data)
  assert.deepEqual(laporan.idBerikut, { pekerja: 'P051', penawaran_pekerja: 'PN0201', keterampilan: 'K013' })
  assert.equal(laporan.siap.dikonfirmasi, 48)
  await assert.rejects(impor(db, ref, data))
  for (const nama of Object.keys(kolom)) {
    const rows = await db.query('select count(*)::int as n from public.' + nama)
    assert.equal(rows.rows[0].n, data[nama].length)
  }
  const hasil = await db.query(`select count(*)::int as n, count(distinct id_pekerja)::int as pekerja
    from kesiapan_pekerjaan where siap_rekomendasi`)
  assert.deepEqual(hasil.rows[0], { n: 63, pekerja: 39 })
  const id = await db.query(`select nextval('privat.nomor_pekerja')::int as p,
    nextval('privat.nomor_penawaran')::int as pn, nextval('privat.nomor_keterampilan')::int as k`)
  assert.deepEqual(id.rows[0], { p: 51, pn: 201, k: 13 })
})
