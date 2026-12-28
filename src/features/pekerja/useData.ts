import { useEffect, useState } from 'react'
import { AksesDitolak } from '@/lib/akses'

type Hasil<T> =
  | { tahap: 'memuat' | 'ditolak' | 'gagal' }
  | { tahap: 'selesai'; data: T }

export function useData<T>(ambil: (signal: AbortSignal) => Promise<T>) {
  const [terakhir, setTerakhir] = useState<{ ambil: typeof ambil; hasil: Hasil<T> }>()
  const [ulang, setUlang] = useState(0)
  useEffect(() => {
    const kontrol = new AbortController()
    setTerakhir(undefined)
    ambil(kontrol.signal).then(data => {
      if (!kontrol.signal.aborted) setTerakhir({ ambil, hasil: { tahap: 'selesai', data } })
    }).catch(error => {
      if (!kontrol.signal.aborted) {
        setTerakhir({ ambil, hasil: { tahap: error instanceof AksesDitolak ? 'ditolak' : 'gagal' } })
      }
    })
    return () => kontrol.abort()
  }, [ambil, ulang])
  const hasil: Hasil<T> = terakhir?.ambil === ambil ? terakhir.hasil : { tahap: 'memuat' }
  return { hasil, cobaLagi: () => setUlang(n => n + 1) }
}
