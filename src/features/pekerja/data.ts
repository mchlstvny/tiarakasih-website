import type { SupabaseClient } from '@supabase/supabase-js'
import { periksaAkses, periksaHasil } from '@/lib/akses'

export const ukuranHalaman = 10
export type Filter = {
  cari: string
  status: string
  pekerjaan: string
  bulan: string
  keterampilan: string
  halaman: number
}

export type Kompetensi = {
  jenis_pekerjaan: string
  bersedia: number | null
  pengalaman_bulan: number | null
}

type Penawaran = {
  id_penawaran: string
  jenis_pekerjaan: string
  lokasi_penempatan: string
  bantu_pekerjaan_rumah: number
  gaji_harapan: number
  gaji_minimum: number
  penawaran_aktif: boolean
}

export type Pekerja = {
  id_pekerja: string
  nama_pekerja: string
  status_ketersediaan: string | null
  foto?: string
  kompetensi_pekerja: Pick<Kompetensi, 'jenis_pekerjaan' | 'bersedia'>[]
}

export type Profil = Omit<Pekerja, 'kompetensi_pekerja'> & {
  tanggal_lahir: string | null
  pendidikan_terakhir: string | null
  agama: string | null
  daerah_asal: string | null
  keterampilan_dikonfirmasi: boolean
  administrasi_pekerja: {
    tempat_lahir: string | null
    nomor_telepon: string | null
    alamat: string | null
    tanggal_bergabung: string | null
  } | null
  kompetensi_pekerja: (Kompetensi & { penawaran_pekerja: Penawaran[] })[]
  keterampilan_pekerja: { keterampilan: { nama_keterampilan: string; kategori_keterampilan: string } }[]
  riwayat_kerja: { id_riwayat: string; jenis_pekerjaan: string; tanggal_mulai: string | null; tanggal_selesai: string | null; catatan: string | null }[]
  kontak_darurat: { id_kontak: string; nama_kontak: string; nomor_telepon: string; hubungan: string | null }[]
  kesiapan: { jenis_pekerjaan: string; siap_rekomendasi: boolean }[]
}

type Foto = { administrasi_pekerja: { foto_path: string | null } | null }

async function tautanFoto(klien: SupabaseClient, data: Foto[]) {
  const paths = [...new Set(data.map(row => row.administrasi_pekerja?.foto_path).filter((path): path is string => !!path))]
  const foto = new Map<string, string>()
  if (paths.length) {
    const hasil = await klien.storage.from('foto-pekerja').createSignedUrls(paths, 300)
    for (const item of hasil.data ?? []) {
      if (item.path && item.signedUrl) foto.set(item.path, item.signedUrl)
    }
  }
  return (row: Foto) => foto.get(row.administrasi_pekerja?.foto_path ?? '')
}

export async function ambilKatalog(klien: SupabaseClient, signal: AbortSignal) {
  const hasil = await klien.from('keterampilan').select('id_keterampilan,nama_keterampilan')
    .order('nama_keterampilan').abortSignal(signal)
  periksaHasil(hasil)
  return hasil.data ?? []
}

export async function ambilDaftar(klien: SupabaseClient, filter: Filter, signal: AbortSignal) {
  const kolom = [
    'id_pekerja,nama_pekerja,status_ketersediaan,administrasi_pekerja(foto_path)',
    'kompetensi_pekerja(jenis_pekerjaan,bersedia)',
  ]
  // Alias ini membatasi pekerja sambil mempertahankan semua kompetensi untuk tampilan.
  if (filter.pekerjaan || filter.bulan) kolom.push('cocok:kompetensi_pekerja!inner()')
  if (filter.keterampilan) kolom.push('pilihan:keterampilan_pekerja!inner()')
  const query = klien.from('pekerja').select(kolom.join(','), { count: 'exact' })
  if (filter.cari.trim()) {
    const teks = filter.cari.trim().replace(/[\\%_]/g, '\\$&').replace(/[\\"]/g, '\\$&')
    query.or(`id_pekerja.ilike."%${teks}%",nama_pekerja.ilike."%${teks}%"`)
  }
  if (filter.status === 'BELUM_DIKETAHUI') query.is('status_ketersediaan', null)
  else if (filter.status) query.eq('status_ketersediaan', filter.status)
  if (filter.pekerjaan) query.eq('cocok.jenis_pekerjaan', filter.pekerjaan)
  if (filter.bulan) query.gte('cocok.pengalaman_bulan', Number(filter.bulan))
  if (filter.keterampilan) query.eq('pilihan.id_keterampilan', filter.keterampilan)

  const offset = (filter.halaman - 1) * ukuranHalaman
  const hasil = await query.order('id_pekerja').range(offset, offset + ukuranHalaman - 1)
    .abortSignal(signal).overrideTypes<(Pekerja & Foto)[], { merge: false }>()
  periksaHasil(hasil)
  if (!hasil.data || hasil.count === null) throw new Error('Data belum lengkap.')
  if (!hasil.count) await periksaAkses(klien, signal)
  const foto = await tautanFoto(klien, hasil.data)
  return { total: hasil.count, pekerja: hasil.data.map(row => ({ ...row, foto: foto(row) })) }
}

export async function ambilProfil(klien: SupabaseClient, id: string, signal: AbortSignal): Promise<Profil | null> {
  const [profil, kesiapan] = await Promise.all([
    klien.from('pekerja').select(`
      id_pekerja,nama_pekerja,status_ketersediaan,tanggal_lahir,pendidikan_terakhir,agama,daerah_asal,
      keterampilan_dikonfirmasi,administrasi_pekerja(foto_path,tempat_lahir,nomor_telepon,alamat,tanggal_bergabung),
      kompetensi_pekerja(jenis_pekerjaan,pengalaman_bulan,bersedia,
        penawaran_pekerja(id_penawaran,jenis_pekerjaan,lokasi_penempatan,bantu_pekerjaan_rumah,gaji_harapan,gaji_minimum,penawaran_aktif)),
      keterampilan_pekerja(keterampilan(nama_keterampilan,kategori_keterampilan)),
      riwayat_kerja(id_riwayat,jenis_pekerjaan,tanggal_mulai,tanggal_selesai,catatan),
      kontak_darurat(id_kontak,nama_kontak,nomor_telepon,hubungan)
    `).eq('id_pekerja', id).abortSignal(signal).maybeSingle()
      .overrideTypes<Omit<Profil, 'kesiapan'> & Foto, { merge: false }>(),
    klien.from('kesiapan_pekerjaan').select('jenis_pekerjaan,siap_rekomendasi')
      .eq('id_pekerja', id).abortSignal(signal),
  ])
  periksaHasil(profil)
  periksaHasil(kesiapan)
  if (!profil.data) {
    await periksaAkses(klien, signal)
    return null
  }
  const foto = await tautanFoto(klien, [profil.data])
  return { ...profil.data, foto: foto(profil.data), kesiapan: kesiapan.data ?? [] }
}
