import type { SupabaseClient } from '@supabase/supabase-js'
import { hitungRingkasan, type PekerjaDashboard } from './ringkasan'
import { AksesDitolak, periksaAkses } from '@/lib/akses'

export async function ambilRingkasan(klien: SupabaseClient, signal: AbortSignal) {
  const daftar: PekerjaDashboard[] = []
  const ukuranHalaman = 500

  // Relasi tersemat tetap menyertakan pekerja yang belum memiliki kompetensi.
  while (true) {
    const { data, error, count, status } = await klien.from('pekerja')
      .select('id_pekerja,status_ketersediaan,kompetensi_pekerja(jenis_pekerjaan)', { count: 'exact' })
      .order('id_pekerja')
      .range(daftar.length, daftar.length + ukuranHalaman - 1)
      .abortSignal(signal)
    if (status === 401 || status === 403 || error?.code === '42501') throw new AksesDitolak()
    if (error || count === null || !data) throw new Error('Gagal mengambil ringkasan pekerja.')
    daftar.push(...data)
    if (daftar.length >= count) break
    if (!data.length) throw new Error('Data pekerja belum lengkap.')
  }

  // RLS dapat mengembalikan nol baris setelah akses admin dicabut.
  if (!daftar.length) await periksaAkses(klien, signal)
  return hitungRingkasan(daftar)
}
