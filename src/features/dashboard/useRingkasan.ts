import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ambilRingkasan } from './ambilRingkasan'
import { AksesDitolak } from '@/lib/akses'
import type { Ringkasan } from './ringkasan'

type Status =
  | { tahap: 'memuat' | 'gagal' | 'ditolak' }
  | { tahap: 'tersedia'; data: Ringkasan }

export function useRingkasan(klien: SupabaseClient) {
  const [status, setStatus] = useState<Status>({ tahap: 'memuat' })
  const [percobaan, setPercobaan] = useState(0)

  useEffect(() => {
    let permintaan: AbortController | undefined
    async function muat() {
      if (document.visibilityState !== 'visible' || permintaan) return
      const kontrol = new AbortController()
      permintaan = kontrol
      try {
        const data = await ambilRingkasan(klien, kontrol.signal)
        if (!kontrol.signal.aborted) setStatus({ tahap: 'tersedia', data })
      } catch (error) {
        if (!kontrol.signal.aborted) {
          setStatus({ tahap: error instanceof AksesDitolak ? 'ditolak' : 'gagal' })
        }
      } finally {
        permintaan = undefined
      }
    }
    void muat()
    const jadwal = window.setInterval(muat, 30_000)
    document.addEventListener('visibilitychange', muat)
    return () => {
      permintaan?.abort()
      window.clearInterval(jadwal)
      document.removeEventListener('visibilitychange', muat)
    }
  }, [klien, percobaan])

  return {
    status,
    cobaLagi: () => {
      setStatus({ tahap: 'memuat' })
      setPercobaan(n => n + 1)
    },
  }
}
