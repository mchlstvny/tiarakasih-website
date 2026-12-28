import { useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { jenisPekerjaan, statusPekerja } from '@/features/dashboard/ringkasan'
import type { Pekerja } from './data'

export function namaPekerjaan(kode: string) {
  return jenisPekerjaan.find(item => item.kode === kode)?.label ?? kode
}

export function StatusPekerja({ kode }: { kode: string | null }) {
  const status = statusPekerja.find(item => item.kode === kode) ?? statusPekerja[statusPekerja.length - 1]
  return (
    <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
      style={{ backgroundColor: status.warna + '1a' }}>
      <span className="size-2 rounded-full" style={{ backgroundColor: status.warna }} aria-hidden />
      {status.label}
    </span>
  )
}

export function Avatar({ pekerja, besar = false }: { pekerja: Pekerja; besar?: boolean }) {
  const [gagal, setGagal] = useState<string>()
  const inisial = pekerja.nama_pekerja.trim().split(/\s+/).slice(0, 2).map(kata => kata[0]).join('').toUpperCase()
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent font-semibold text-primary',
      besar ? 'size-20 text-2xl' : 'size-10 text-sm')}>
      {pekerja.foto && pekerja.foto !== gagal ? (
        <img className="size-full object-cover" src={pekerja.foto} alt={besar ? 'Foto pekerja' : ''}
          referrerPolicy="no-referrer" onError={() => setGagal(pekerja.foto)} />
      ) : <span aria-hidden>{inisial}</span>}
    </span>
  )
}

export function PesanData({ tahap, cobaLagi }: { tahap: 'memuat' | 'ditolak' | 'gagal'; cobaLagi: () => void }) {
  if (tahap === 'memuat') {
    return <div role="status" className="flex items-center justify-center gap-3 py-12 text-muted-foreground">
      <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden /> Memuat data pekerja…
    </div>
  }
  return <div role="alert" className="px-5 py-10 text-center">
    <p>{tahap === 'ditolak' ? 'Akses ditolak. Periksa status akun administrator Anda.'
      : 'Data pekerja belum dapat dimuat. Periksa koneksi dan coba lagi.'}</p>
    <Button className="mt-4" onClick={cobaLagi}>Coba lagi</Button>
  </div>
}
