import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ChevronLeft, ChevronRight, Plus, RotateCcw, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { jenisPekerjaan, statusPekerja } from '@/features/dashboard/ringkasan'
import { ambilDaftar, ambilKatalog, ukuranHalaman, type Filter, type Pekerja } from './data'
import { Avatar, namaPekerjaan, PesanData, StatusPekerja } from './Komponen'
import { useData } from './useData'

function Tabel({ data }: { data: Pekerja[] }) {
  const { search } = useLocation()
  return (
    <table className="block w-full text-left text-sm xl:table">
      <thead className="sr-only bg-muted/70 text-xs font-semibold text-muted-foreground xl:not-sr-only">
        <tr>
          <th className="px-5 py-3">Foto</th>
          <th className="px-3 py-3">ID Pekerja</th>
          <th className="px-3 py-3">Nama Pekerja</th>
          <th className="px-3 py-3">Jenis Kompetensi</th>
          <th className="px-3 py-3">Status Ketersediaan</th>
          <th className="px-5 py-3 text-right">Aksi</th>
        </tr>
      </thead>
      <tbody className="block divide-y divide-border xl:table-row-group">
        {data.map(p => (
          <tr key={p.id_pekerja} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-4 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] xl:table-row xl:p-0">
            <td className="row-span-2 self-start xl:px-5 xl:py-4"><Avatar pekerja={p} /></td>
            <td className="col-start-2 row-start-2 text-xs text-muted-foreground xl:px-3 xl:text-sm">{p.id_pekerja}</td>
            <td className="col-start-2 row-start-1 font-semibold wrap-anywhere xl:px-3">{p.nama_pekerja}</td>
            <td className="col-span-3 sm:col-span-1 sm:col-start-3 sm:row-start-1 xl:px-3 xl:py-3">
              <div className="flex flex-wrap gap-1.5">
                {p.kompetensi_pekerja.map(k => (
                  <span key={k.jenis_pekerjaan} className="rounded-md bg-muted px-2 py-1 text-xs">
                    {namaPekerjaan(k.jenis_pekerjaan)}
                    {k.bersedia === 0 && <span className="text-muted-foreground"> · Tidak bersedia</span>}
                    {k.bersedia === null && <span className="text-muted-foreground"> · Belum dikonfirmasi</span>}
                  </span>
                ))}
                {!p.kompetensi_pekerja.length && <span className="text-muted-foreground">Belum diisi</span>}
              </div>
            </td>
            <td className="col-span-2 sm:col-span-1 sm:col-start-3 sm:row-start-2 xl:px-3"><StatusPekerja kode={p.status_ketersediaan} /></td>
            <td className="col-start-3 row-start-1 row-span-2 text-right sm:col-start-4 xl:px-5">
              <Button asChild variant="outline" className="h-9 bg-white text-primary">
                <Link to={'/pekerja/' + encodeURIComponent(p.id_pekerja)} state={{ daftar: search }}
                  aria-label={'Detail ' + p.id_pekerja}>Detail</Link>
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function DaftarPekerja({ klien }: { klien: SupabaseClient }) {
  const [params, setParams] = useSearchParams()
  const filter: Filter = {
    cari: params.get('cari') ?? '',
    status: params.get('status') ?? '',
    pekerjaan: params.get('pekerjaan') ?? '',
    bulan: params.get('bulan') ?? '',
    keterampilan: params.get('keterampilan') ?? '',
    halaman: Math.max(1, Math.floor(Number(params.get('halaman')) || 1)),
  }
  const [cari, setCari] = useState(filter.cari)
  useEffect(() => setCari(filter.cari), [filter.cari])
  useEffect(() => {
    if (cari === filter.cari) return
    const timer = window.setTimeout(() => {
      setParams(lama => {
        const baru = new URLSearchParams(lama)
        if (cari) baru.set('cari', cari)
        else baru.delete('cari')
        baru.delete('halaman')
        return baru
      }, { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [cari, filter.cari, setParams])

  const ambil = useCallback((signal: AbortSignal) => ambilDaftar(klien, filter, signal), [klien, params])
  const katalog = useData(useCallback((signal: AbortSignal) => ambilKatalog(klien, signal), [klien]))
  const { hasil, cobaLagi } = useData(ambil)
  const total = hasil.tahap === 'selesai' ? hasil.data.total : 0
  const halamanTerakhir = Math.max(1, Math.ceil(total / ukuranHalaman))
  const adaFilter = !!(cari || filter.status || filter.pekerjaan || filter.bulan || filter.keterampilan)

  function ubah(kunci: keyof Filter, nilai: string) {
    const baru = new URLSearchParams(params)
    if (nilai) baru.set(kunci, nilai)
    else baru.delete(kunci)
    if (kunci !== 'halaman') baru.delete('halaman')
    setParams(baru)
  }
  function reset() {
    setCari('')
    setParams({})
  }
  useEffect(() => {
    if (hasil.tahap === 'selesai' && filter.halaman > halamanTerakhir) {
      const baru = new URLSearchParams(params)
      baru.set('halaman', String(halamanTerakhir))
      setParams(baru, { replace: true })
    }
  }, [hasil, filter.halaman, halamanTerakhir, params, setParams])

  const pilihan = 'h-11 w-full rounded-lg border border-input bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring'
  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {hasil.tahap === 'selesai' ? total + ' pekerja' : 'Daftar pekerja yayasan'}
        </p>
        <div className="flex items-center gap-3">
          <span id="info-tambah" className="text-xs text-muted-foreground">Segera hadir</span>
          <Button disabled aria-describedby="info-tambah" className="h-10 gap-2 px-4">
            <Plus aria-hidden /> Tambah Pekerja
          </Button>
        </div>
      </div>
      <section className="space-y-4 rounded-2xl border border-border bg-white p-4 sm:p-5" aria-label="Pencarian dan filter">
        <div className="flex items-center gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground" aria-hidden />
            <Input type="search" className="h-11 pl-10 text-sm" placeholder="Cari nama atau ID"
              aria-label="Cari nama atau ID pekerja" maxLength={100} value={cari} onChange={e => setCari(e.target.value)} />
          </div>
          <Button variant="ghost" className="h-10 text-primary" aria-label="Reset filter" onClick={reset} disabled={!adaFilter}>
            <RotateCcw aria-hidden /> Reset<span className="hidden sm:inline">filter</span>
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1.5 text-sm font-medium">Status ketersediaan
            <select className={pilihan} value={filter.status} onChange={e => ubah('status', e.target.value)}>
              <option value="">Semua status</option>
              {statusPekerja.map(s => <option key={s.kode} value={s.kode}>{s.label}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">Jenis kompetensi
            <select className={pilihan} value={filter.pekerjaan} onChange={e => ubah('pekerjaan', e.target.value)}>
              <option value="">Semua pekerjaan</option>
              {jenisPekerjaan.map(j => <option key={j.kode} value={j.kode}>{j.label}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">Pengalaman minimal (bulan)
            <Input type="number" min="0" max="2147483647" step="1" placeholder="Semua pengalaman"
              className="h-11 text-sm" value={filter.bulan} onChange={e => {
                const nilai = e.target.value
                if (nilai === '' || (/^\d+$/.test(nilai) && Number(nilai) <= 2147483647)) ubah('bulan', nilai)
              }} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">Keterampilan
            <select className={pilihan} value={filter.keterampilan} onChange={e => ubah('keterampilan', e.target.value)}
              disabled={katalog.hasil.tahap !== 'selesai'}>
              <option value="">Semua keterampilan</option>
              {katalog.hasil.tahap === 'selesai' && katalog.hasil.data.map(k => (
                <option key={k.id_keterampilan} value={k.id_keterampilan}>{k.nama_keterampilan}</option>
              ))}
            </select>
          </label>
        </div>
        {katalog.hasil.tahap !== 'selesai' && katalog.hasil.tahap !== 'memuat' &&
          <p role="alert" className="text-sm text-destructive">Katalog keterampilan tidak tersedia.
            <Button variant="link" onClick={katalog.cobaLagi}>Coba lagi</Button>
          </p>}
      </section>
      <section className="overflow-hidden rounded-2xl border border-border bg-white" aria-label="Daftar pekerja">
        {hasil.tahap !== 'selesai' ? <PesanData tahap={hasil.tahap} cobaLagi={cobaLagi} />
          : !total ? <div className="p-10 text-center" role="status">
              <Users className="mx-auto size-8 text-primary" aria-hidden />
              <p className="mt-3 font-semibold">{adaFilter ? 'Tidak ada pekerja yang cocok' : 'Belum ada pekerja'}</p>
              {adaFilter && <Button variant="link" onClick={reset}>Reset filter</Button>}
            </div>
          : <>
              <Tabel data={hasil.data.pekerja} />
              <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-sm" aria-label="Halaman pekerja">
                <span className="text-muted-foreground">
                  {(filter.halaman - 1) * ukuranHalaman + 1}–{Math.min(total, filter.halaman * ukuranHalaman)} dari {total} pekerja
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" aria-label="Halaman sebelumnya" disabled={filter.halaman === 1}
                    onClick={() => ubah('halaman', String(filter.halaman - 1))}><ChevronLeft aria-hidden /></Button>
                  <span className="px-2 tabular-nums">Halaman {filter.halaman} dari {halamanTerakhir}</span>
                  <Button variant="outline" size="icon" aria-label="Halaman berikutnya" disabled={filter.halaman >= halamanTerakhir}
                    onClick={() => ubah('halaman', String(filter.halaman + 1))}><ChevronRight aria-hidden /></Button>
                </div>
              </nav>
            </>}
      </section>
    </div>
  )
}
