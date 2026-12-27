import { kolom } from './validasi.mjs'

export function periksaTujuan(env) {
  const ref = env.SUPABASE_DEV_REF
  if (!/^[a-z0-9]{20}$/.test(ref) || env.VITE_SUPABASE_URL !== 'https://' + ref + '.supabase.co') {
    throw new Error('Referensi proyek pengembangan tidak cocok.')
  }
  const url = new URL(env.SUPABASE_DEV_DB_URL)
  const langsung = url.hostname === 'db.' + ref + '.supabase.co' && url.username === 'postgres'
  const pooler = url.hostname.endsWith('.pooler.supabase.com') && url.username === 'postgres.' + ref
  if (url.protocol !== 'postgresql:' || !(langsung || pooler) || url.port !== '5432' ||
      url.pathname !== '/postgres' || url.search || !url.password) {
    throw new Error('Gunakan koneksi langsung atau session pooler proyek pengembangan.')
  }
  return { ref, url }
}

export async function periksaPenanda(db, ref) {
  const marker = await db.query('select project_ref from privat.proyek_pengembangan')
  if (marker.rows.length !== 1 || marker.rows[0].project_ref !== ref) {
    throw new Error('Penanda proyek pengembangan tidak cocok.')
  }
}

export async function impor(db, ref, data, simulasi = false) {
  await db.query('begin')
  try {
    // Penanda dibuat terpisah di proyek pengembangan, di luar migrasi produksi.
    await periksaPenanda(db, ref)
    const tabel = Object.keys(kolom)
    await db.query('lock table ' + tabel.join(', ') + ' in exclusive mode')
    for (const nama of tabel) {
      const hasil = await db.query('select exists (select 1 from public.' + nama + ') as isi')
      if (hasil.rows[0].isi) throw new Error('Impor hanya untuk database pengembangan kosong.')
    }
    await db.query(`insert into public.kategori_keterampilan (kategori_keterampilan)
      select distinct kategori_keterampilan from jsonb_populate_recordset(null::public.keterampilan, $1)`,
      [JSON.stringify(data.keterampilan)])
    for (const nama of tabel) {
      const fields = kolom[nama].split(' ').join(', ')
      const hasil = await db.query(`insert into public.${nama} (${fields})
        select ${fields} from jsonb_populate_recordset(null::public.${nama}, $1)`, [JSON.stringify(data[nama])])
      if ((hasil.rowCount ?? hasil.affectedRows) !== data[nama].length) throw new Error('Jumlah hasil impor tidak sesuai.')
    }
    for (const [nama, urutan, prefix] of [
      ['pekerja', 'nomor_pekerja', 'P'], ['penawaran_pekerja', 'nomor_penawaran', 'PN'],
      ['keterampilan', 'nomor_keterampilan', 'K'],
    ]) {
      const field = kolom[nama].split(' ')[0]
      const berikut = data[nama].reduce((max, row) => {
        const nomor = BigInt(row[field].slice(prefix.length))
        return nomor > max ? nomor : max
      }, 0n) + 1n
      await db.query('alter sequence privat.' + urutan + ' restart with ' + berikut)
    }
    if (simulasi) {
      await db.query(`update public.pekerja set keterampilan_dikonfirmasi = true
        where exists (select 1 from public.keterampilan_pekerja k where k.id_pekerja = pekerja.id_pekerja)`)
    }
    await db.query('commit')
  } catch (error) {
    await db.query('rollback')
    throw error
  }
}
