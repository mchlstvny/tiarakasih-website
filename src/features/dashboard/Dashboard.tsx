import type { SupabaseClient } from '@supabase/supabase-js'
import { BriefcaseBusiness, CircleHelp, GraduationCap, LoaderCircle, UserRoundCheck, UserRoundMinus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRingkasan } from './useRingkasan'
import type { Ringkasan } from './ringkasan'

const ikonStatus = {
  SIAP: UserRoundCheck,
  PELATIHAN: GraduationCap,
  BEKERJA: BriefcaseBusiness,
  TIDAK_AKTIF: UserRoundMinus,
  BELUM_DIKETAHUI: CircleHelp,
}

const format = new Intl.NumberFormat('id-ID')
const persen = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 })

function Statistik({ total, status }: Ringkasan) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5 xl:gap-4">
      <div className="col-span-2 rounded-2xl bg-primary p-5 text-primary-foreground sm:col-span-4 sm:max-xl:flex sm:max-xl:items-center sm:max-xl:justify-between xl:col-span-1">
        <dt className="flex items-center gap-2 text-sm font-medium">
          <Users className="size-5" aria-hidden /> Total Pekerja
        </dt>
        <dd className="mt-4 text-4xl font-semibold tracking-tight tabular-nums sm:max-xl:mt-0">{format.format(total)}</dd>
      </div>
      {status.slice(0, 4).map(({ kode, label, jumlah, warna }) => {
        const Ikon = ikonStatus[kode]
        return (
          <div key={kode} className="flex flex-col justify-between rounded-2xl border border-border bg-white p-4 sm:p-5">
            <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Ikon className="size-5 shrink-0" style={{ color: warna }} aria-hidden />
              {label}
            </dt>
            <dd className="mt-4 text-4xl font-semibold tracking-tight tabular-nums">{format.format(jumlah)}</dd>
          </div>
        )
      })}
    </dl>
  )
}

function DistribusiStatus({ total, status }: Ringkasan) {
  const kategori = status.filter(item => item.kode !== 'BELUM_DIKETAHUI' || item.jumlah > 0)
  let batas = 0
  const segmen = kategori.map(({ jumlah, warna }) => {
    const awal = batas
    batas += jumlah
    return `${warna} ${awal / total * 100}% ${batas / total * 100}%`
  })

  return (
    <section className="rounded-2xl border border-border bg-white p-5 sm:p-6" aria-labelledby="judul-status">
      <h2 id="judul-status" className="text-lg font-semibold tracking-tight">Distribusi Ketersediaan</h2>
      <div className="mt-7 grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(225px,1.25fr)] lg:grid-cols-1">
        <div className="mx-auto grid aspect-square w-full max-w-48 place-items-center rounded-full"
          style={{ background: `conic-gradient(${segmen.join(', ')})` }} aria-hidden>
          <div className="grid size-[74%] place-content-center rounded-full bg-white text-center">
            <span className="text-3xl font-semibold tracking-tight tabular-nums">{format.format(total)}</span>
            <span className="text-sm text-muted-foreground">Pekerja</span>
          </div>
        </div>
        <ul className="space-y-4">
          {kategori.map(({ kode, label, jumlah, warna }) => (
            <li key={kode} className="flex items-center gap-2.5 text-sm">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: warna }} aria-hidden />
              <span className="mr-auto">{label}</span>
              <span className="font-semibold tabular-nums">{format.format(jumlah)}</span>
              <span className="w-14 text-right text-muted-foreground tabular-nums">{persen.format(jumlah / total)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function DistribusiKompetensi({ total, pekerjaan, jumlahKompetensi }: Ringkasan) {
  return (
    <section className="rounded-2xl border border-border bg-white p-5 sm:p-6" aria-labelledby="judul-kompetensi">
      <h2 id="judul-kompetensi" className="text-lg font-semibold tracking-tight">Kompetensi per Jenis Pekerjaan</h2>
      {jumlahKompetensi === 0 ? <p className="mt-5 text-muted-foreground">Belum ada kompetensi yang tercatat.</p> : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            {format.format(jumlahKompetensi)} kompetensi tercatat. Satu pekerja dapat memiliki beberapa kompetensi.
          </p>
          <ul className="mt-6 space-y-5">
            {pekerjaan.map(({ kode, label, jumlah }) => (
              <li key={kode}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="shrink-0 tabular-nums"><strong>{format.format(jumlah)}</strong> pekerja</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${jumlah / total * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export function Dashboard({ klien }: { klien: SupabaseClient }) {
  const { status, cobaLagi } = useRingkasan(klien)
  if (status.tahap === 'memuat') {
    return <div role="status" className="mt-8 flex items-center gap-3 text-muted-foreground">
      <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden /> Memuat data pekerja…
    </div>
  }
  if (status.tahap !== 'tersedia') {
    return <div role="alert" className="mt-6 rounded-2xl border border-border bg-white p-6">
      <p>{status.tahap === 'ditolak' ? 'Akses dashboard ditolak. Periksa status akun administrator Anda.'
        : 'Data dashboard belum dapat dimuat. Periksa koneksi internet Anda.'}</p>
      <Button className="mt-4" onClick={cobaLagi}>Coba lagi</Button>
    </div>
  }
  const { data } = status
  if (data.total === 0) {
    return <div className="mt-6 rounded-2xl border border-border bg-white p-10 text-center" role="status">
      <Users className="mx-auto size-9 text-primary" aria-hidden />
      <h2 className="mt-3 text-lg font-semibold">Belum ada pekerja</h2>
      <p className="mt-1 text-muted-foreground">Ringkasan akan muncul setelah pekerja terdaftar.</p>
    </div>
  }
  return (
    <div className="mt-6 space-y-6">
      <Statistik {...data} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <DistribusiStatus {...data} />
        <DistribusiKompetensi {...data} />
      </div>
    </div>
  )
}
