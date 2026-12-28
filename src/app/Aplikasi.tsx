import type { SupabaseClient } from '@supabase/supabase-js'
import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { Masuk } from '@/features/autentikasi/Masuk'
import { useAutentikasi } from '@/features/autentikasi/useAutentikasi'
import { Dashboard } from '@/features/dashboard/Dashboard'
import { DaftarPekerja } from '@/features/pekerja/DaftarPekerja'
import { DetailPekerja } from '@/features/pekerja/DetailPekerja'
import { menu, TataLetak } from './TataLetak'

function Rute({ klien }: { klien: SupabaseClient }) {
  const { status, cobaLagi, ...aksi } = useAutentikasi(klien)
  const lokasi = useLocation()
  const judul = status.tahap === 'admin'
    ? menu.find(item => lokasi.pathname === item.path || lokasi.pathname.startsWith(item.path + '/'))?.label
    : 'Masuk'
  useEffect(() => {
    document.title = (judul ?? 'Dashboard') + ' | Yayasan Tiara Kasih'
  }, [judul])
  if (status.tahap === 'memeriksa') {
    return <main role="status" className="flex min-h-dvh items-center justify-center gap-3">
      <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden /> Memeriksa akses…
    </main>
  }
  if (status.tahap === 'gagal') {
    return <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
      <p role="alert">Akses belum dapat diperiksa. Periksa koneksi internet Anda.</p>
      <Button onClick={cobaLagi}>Coba lagi</Button>
      <Button variant="outline" onClick={aksi.logout} disabled={aksi.keluar}>Keluar</Button>
    </main>
  }
  if (status.tahap === 'masuk') {
    if (lokasi.pathname !== '/masuk') {
      return <Navigate to="/masuk" replace state={{ tujuan: lokasi.pathname }} />
    }
    return <Masuk klien={klien} pesan={status.pesan} />
  }
  const tujuan = menu.find(item => item.path === lokasi.state?.tujuan)?.path
    ?? (lokasi.state?.tujuan?.match?.(/^\/pekerja\/[a-zA-Z0-9_-]+$/) ? lokasi.state.tujuan : '/dashboard')
  return (
    <Routes>
      <Route element={<TataLetak email={status.email} {...aksi} />}>
        <Route path="/dashboard" element={<Dashboard klien={klien} />} />
        <Route path="/pekerja" element={<DaftarPekerja klien={klien} />} />
        <Route path="/pekerja/:id" element={<DetailPekerja klien={klien} />} />
        <Route path="/keterampilan" element={<p className="mt-3 text-muted-foreground">Pengelolaan keterampilan belum tersedia.</p>} />
      </Route>
      <Route path="*" element={<Navigate to={tujuan} replace />} />
    </Routes>
  )
}

export function Aplikasi() {
  if (!supabase) {
    return <main className="grid min-h-dvh place-content-center p-6 text-center">
      <p role="alert">Konfigurasi Supabase belum lengkap. Hubungi pengelola aplikasi.</p>
    </main>
  }
  return <Rute klien={supabase} />
}
