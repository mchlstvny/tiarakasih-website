import { readFile, writeFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { pathToFileURL } from 'node:url'
import { bacaWorkbook, kolom } from './validasi.mjs'

const tabel = Object.keys(kolom)
const urutan = [
  ['pekerja', 'nomor_pekerja', 'P'],
  ['penawaran_pekerja', 'nomor_penawaran', 'PN'],
  ['keterampilan', 'nomor_keterampilan', 'K'],
]
const jumlah = { pekerja: 50, kompetensi_pekerja: 86, keterampilan: 12, penawaran_pekerja: 200, keterampilan_pekerja: 162 }

function insertTabel(nama, rows) {
  const fields = kolom[nama].split(' ').join(', ')
  const sumber = `jsonb_populate_recordset(null::public.${nama}, sumber->'${nama}')`
  return `  insert into public.${nama} (${fields})
  select ${fields} from ${sumber};
  get diagnostics banyak = row_count;
  if banyak <> ${rows.length} or exists (
    select ${fields} from public.${nama}
    except all
    select ${fields} from ${sumber}
  ) then raise exception 'Isi ${nama} berbeda dari workbook.'; end if;`
}

function aturUrutan(data, [nama, seq, prefix]) {
  const field = kolom[nama].split(' ')[0]
  const berikut = Math.max(...data[nama].map(row => Number(row[field].slice(prefix.length)))) + 1
  return `  if (select last_value + is_called::int from privat.${seq}) > ${berikut} then
    raise exception 'Urutan ${seq} sudah lebih maju. Impor dibatalkan.';
  end if;
  alter sequence privat.${seq} restart with ${berikut};
  if (select last_value + is_called::int from privat.${seq}) <> ${berikut} then
    raise exception 'Urutan ${seq} tidak cocok.';
  end if;`
}

export function buatSql(ref, data) {
  if (!/^[a-z0-9]{20}$/.test(ref) || tabel.some(nama => data[nama]?.length !== jumlah[nama])) {
    throw new Error('Referensi proyek atau jumlah baris tidak sesuai.')
  }
  const json = JSON.stringify(Object.fromEntries(tabel.map(nama => [nama, data[nama]])), null, 2)
  if (/\$(impor|workbook)\$/.test(json)) throw new Error('Pemisah SQL ditemukan di data sumber.')
  const target = [...tabel, 'kategori_keterampilan', 'administrasi_pekerja', 'kontak_darurat', 'riwayat_kerja']
  return `-- KHUSUS PENGEMBANGAN | ${ref} | 510 baris dari 5 lembar
-- Jalankan seluruh file sekaligus sebagai postgres. Tidak ada simulasi konfirmasi.
begin;
set local lock_timeout = '5s';
lock table privat.proyek_pengembangan in share mode;

do $impor$
declare
  sumber jsonb := $workbook$${json}$workbook$::jsonb;
  banyak integer;
  admin_id uuid;
begin
  if (select count(*) from privat.proyek_pengembangan) <> 1 or not exists (
    select 1 from privat.proyek_pengembangan where project_ref = '${ref}'
  ) then raise exception 'Penanda proyek pengembangan tidak cocok.'; end if;

  lock table ${target.map(nama => 'public.' + nama).join(', ')} in exclusive mode;
  if ${target.map(nama => `exists (select 1 from public.${nama})`).join('\n     or ')} then
    raise exception 'Tabel tujuan berisi data. Impor dibatalkan.';
  end if;

  -- Tujuh kategori diturunkan dari katalog, di luar 510 baris workbook.
  insert into public.kategori_keterampilan (kategori_keterampilan)
  select distinct item->>'kategori_keterampilan' from jsonb_array_elements(sumber->'keterampilan') item;

${tabel.map(nama => insertTabel(nama, data[nama])).join('\n\n')}

  -- Periksa hubungan dan kesiapan sebelum menyimpan transaksi.
  if exists (
    select 1 from public.kompetensi_pekerja k left join public.pekerja p using (id_pekerja)
    where p.id_pekerja is null
  ) or exists (
    select 1 from public.penawaran_pekerja o left join public.kompetensi_pekerja k
      using (id_pekerja, jenis_pekerjaan)
    where k.bersedia is distinct from 1 or not o.penawaran_aktif
  ) or exists (
    select 1 from public.keterampilan_pekerja kp
    left join public.pekerja p using (id_pekerja) left join public.keterampilan k using (id_keterampilan)
    where p.id_pekerja is null or k.id_keterampilan is null
  ) then raise exception 'Relasi tidak valid.'; end if;

  if exists (select 1 from public.pekerja where keterampilan_dikonfirmasi)
     or exists (select 1 from public.kesiapan_pekerjaan where siap_rekomendasi)
     or exists (select 1 from public.kesiapan_penawaran where siap_rekomendasi)
  then raise exception 'Konfirmasi keterampilan atau kesiapan tidak sesuai.'; end if;

${urutan.map(item => aturUrutan(data, item)).join('\n\n')}

  -- Uji RLS dalam transaksi. Identitas sementara tidak membuat akun.
  select id_pengguna into admin_id from public.administrator where aktif limit 1;
  if admin_id is null then raise exception 'Admin aktif tidak ditemukan.'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  if not public.admin_aktif() or (select count(*) from public.pekerja) <> 50
     or (select count(*) from public.penawaran_pekerja) <> 200
  then raise exception 'Akses admin tidak sesuai.'; end if;
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  if public.admin_aktif() or exists (select 1 from public.pekerja)
     or exists (select 1 from public.penawaran_pekerja) or exists (select 1 from public.kesiapan_pekerjaan)
  then raise exception 'Non-admin dapat membaca data pekerja.'; end if;
  reset role;
  if exists (
    select 1 from unnest(array[${tabel.map(nama => `'public.${nama}'`).join(', ')}]) nama
    where has_table_privilege('anon', nama, 'SELECT')
  ) then raise exception 'Akses anonim masih tersedia.'; end if;
end;
$impor$;
commit;

-- Ringkasan baca saja. Bagian ini dapat dijalankan ulang secara terpisah.
select
  (select count(*) from public.pekerja) as pekerja,
  (select count(*) from public.kompetensi_pekerja) as kompetensi,
  (select count(*) from public.penawaran_pekerja) as penawaran,
  (select count(*) from public.keterampilan) as keterampilan,
  (select count(*) from public.keterampilan_pekerja) as hubungan_keterampilan,
  (select count(*) from public.kategori_keterampilan) as kategori,
  (select count(*) from public.pekerja where keterampilan_dikonfirmasi) as keterampilan_dikonfirmasi,
  (select count(*) from public.kesiapan_pekerjaan where siap_rekomendasi) as pasangan_siap,
  (select count(*) from public.kesiapan_penawaran where siap_rekomendasi) as penawaran_siap,
  (select privat.buat_id('P', last_value + is_called::int, 3) from privat.nomor_pekerja) as id_pekerja_berikut,
  (select privat.buat_id('PN', last_value + is_called::int, 4) from privat.nomor_penawaran) as id_penawaran_berikut,
  (select privat.buat_id('K', last_value + is_called::int, 3) from privat.nomor_keterampilan) as id_keterampilan_berikut;
`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = parseEnv(await readFile('.env.development.local', 'utf8'))
  const ref = env.SUPABASE_DEV_REF
  if (env.VITE_SUPABASE_URL !== 'https://' + ref + '.supabase.co') throw new Error('URL proyek tidak sesuai.')
  const { data, masalah } = await bacaWorkbook()
  if (masalah.length) throw new Error('Validasi workbook gagal.')
  await writeFile('private/impor-dev.sql', buatSql(ref, data), { flag: 'wx', mode: 0o600 })
  console.log('Skrip tersedia di private/impor-dev.sql')
}
