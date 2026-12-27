import { useEffect, useRef, useState } from 'react'
import type { AuthError, Session, SupabaseClient } from '@supabase/supabase-js'
import { kunciSesi } from '@/lib/supabase'

type Status =
  | { tahap: 'memeriksa' }
  | { tahap: 'masuk'; pesan?: string }
  | { tahap: 'admin'; email: string }
  | { tahap: 'gagal' }

const kedaluwarsa = 'Sesi Anda telah berakhir. Silakan masuk kembali.'
const ditolak = 'Akun ini tidak memiliki akses administrator aktif. Hubungi pengelola yayasan.'

export function pesanLogin(error: AuthError) {
  if (error.code === 'invalid_credentials') return 'Email atau kata sandi salah. Periksa kembali dan coba lagi.'
  if (error.code === 'email_not_confirmed') return 'Email belum dikonfirmasi. Hubungi pengelola yayasan.'
  if (error.status === 429) return 'Terlalu banyak percobaan. Tunggu sebentar sebelum mencoba lagi.'
  return 'Tidak dapat masuk. Periksa koneksi internet dan coba lagi.'
}

export function useAutentikasi(klien: SupabaseClient) {
  const [status, setStatus] = useState<Status>({ tahap: 'memeriksa' })
  const [percobaan, setPercobaan] = useState(0)
  const [keluar, setKeluar] = useState(false)
  const [errorKeluar, setErrorKeluar] = useState(false)
  const keluarManual = useRef(false)

  useEffect(() => {
    let sesi: Session | null = null
    let versi = 0
    let pernahMasuk = false
    try {
      pernahMasuk = localStorage.getItem(kunciSesi) !== null
    } catch {
      // Penyimpanan browser mungkin dibatasi. Supabase tetap dapat memakai sesi dalam memori.
    }
    let pesanKeluar: string | undefined
    let jadwal: number | undefined

    async function periksa(saatIni: Session) {
      const nomor = ++versi
      try {
        const { data, error } = await klien.auth.getUser(saatIni.access_token)
        if (nomor !== versi) return
        if (error || !data.user) {
          if (error?.status === 401 || error?.status === 403 || error?.code === 'session_not_found') {
            pesanKeluar = kedaluwarsa
          } else {
            setStatus({ tahap: 'gagal' })
            return
          }
        } else {
          const hasil = await klien.rpc('admin_aktif')
          if (nomor !== versi) return
          if (hasil.error) {
            if (hasil.status !== 401) {
              setStatus({ tahap: 'gagal' })
              return
            }
            pesanKeluar = kedaluwarsa
          } else if (hasil.data === true && data.user.email) {
            setStatus({ tahap: 'admin', email: data.user.email })
            return
          } else {
            pesanKeluar = ditolak
          }
        }
        setStatus({ tahap: 'memeriksa' })
        const { error: gagalKeluar } = await klien.auth.signOut({ scope: 'local' })
        if (gagalKeluar && nomor === versi) setStatus({ tahap: 'gagal' })
      } catch {
        if (nomor === versi) setStatus({ tahap: 'gagal' })
      }
    }

    const { data: { subscription } } = klien.auth.onAuthStateChange((event, berikutnya) => {
      window.clearTimeout(jadwal)
      versi++
      const penggunaSama = sesi?.user.id === berikutnya?.user.id
      sesi = berikutnya
      if (!sesi) {
        setStatus({ tahap: 'masuk', pesan: pesanKeluar ?? (pernahMasuk && !keluarManual.current ? kedaluwarsa : undefined) })
        keluarManual.current = false
        pernahMasuk = false
        pesanKeluar = undefined
        return
      }
      pernahMasuk = true
      pesanKeluar = undefined
      if (event === 'INITIAL_SESSION' || !penggunaSama || event === 'TOKEN_REFRESHED') {
        setStatus({ tahap: 'memeriksa' })
      }
      // Jangan menunggu permintaan Supabase di dalam callback perubahan sesi.
      const saatIni = sesi
      jadwal = window.setTimeout(() => void periksa(saatIni), 0)
    })

    function periksaUlang() {
      if (sesi && document.visibilityState === 'visible') void periksa(sesi)
    }
    document.addEventListener('visibilitychange', periksaUlang)
    const interval = window.setInterval(periksaUlang, 60_000)
    return () => {
      versi++
      subscription.unsubscribe()
      window.clearTimeout(jadwal)
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', periksaUlang)
    }
  }, [klien, percobaan])

  async function logout() {
    keluarManual.current = true
    setKeluar(true)
    setErrorKeluar(false)
    try {
      const { error } = await klien.auth.signOut({ scope: 'local' })
      if (error) {
        keluarManual.current = false
        setErrorKeluar(true)
      }
    } catch {
      keluarManual.current = false
      setErrorKeluar(true)
    } finally {
      setKeluar(false)
    }
  }

  return {
    status, logout, keluar, errorKeluar,
    cobaLagi: () => {
      setStatus({ tahap: 'memeriksa' })
      setPercobaan(n => n + 1)
    },
  }
}
