import type { SupabaseClient } from '@supabase/supabase-js'

export class AksesDitolak extends Error {}

export function periksaHasil(hasil: { status: number; error: { code: string } | null }) {
  if (hasil.status === 401 || hasil.status === 403 || hasil.error?.code === '42501') throw new AksesDitolak()
  if (hasil.error) throw new Error('Permintaan data gagal.')
}

export async function periksaAkses(klien: SupabaseClient, signal: AbortSignal) {
  const hasil = await klien.rpc('admin_aktif').abortSignal(signal)
  periksaHasil(hasil)
  if (hasil.data !== true) throw new AksesDitolak()
}
