import { useCallback, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ArrowLeft, BriefcaseBusiness, ContactRound, GraduationCap, HandCoins, Sparkles, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ambilProfil, type Profil } from './data'
import { alasanBelumSiap, gaji, kesediaan, kosong, pengalaman, tanggal, umur } from './format'
import { Avatar, namaPekerjaan, PesanData, StatusPekerja } from './Komponen'
import { useData } from './useData'

function Bagian({ judul, ikon, children }: { judul: string; ikon: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-white p-5 sm:p-6">
      <h2 className="mb-5 flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <span className="text-primary [&_svg]:size-5" aria-hidden>{ikon}</span>{judul}
      </h2>
      {children}
    </section>
  )
}

function Isian({ label, nilai }: { label: string; nilai: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium whitespace-pre-line wrap-anywhere">{nilai?.trim() || kosong}</dd>
    </div>
  )
}

function Pribadi({ profil }: { profil: Profil }) {
  const admin = profil.administrasi_pekerja
  return (
    <Bagian judul="Informasi Pribadi" ikon={<UserRound />}>
      <div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
        <Avatar pekerja={profil} besar />
        <div className="min-w-0">
          <h3 className="text-xl font-semibold wrap-anywhere">{profil.nama_pekerja}</h3>
          <p className="mt-1 text-sm text-muted-foreground">ID Pekerja {profil.id_pekerja}</p>
        </div>
        <div className="sm:ml-auto"><StatusPekerja kode={profil.status_ketersediaan} /></div>
      </div>
      <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Isian label="Tempat lahir" nilai={admin?.tempat_lahir} />
        <Isian label="Tanggal lahir" nilai={tanggal(profil.tanggal_lahir)} />
        <Isian label="Umur" nilai={umur(profil.tanggal_lahir)} />
        <Isian label="Pendidikan terakhir" nilai={profil.pendidikan_terakhir} />
        <Isian label="Agama" nilai={profil.agama} />
        <Isian label="Daerah asal" nilai={profil.daerah_asal} />
        <Isian label="Nomor telepon" nilai={admin?.nomor_telepon} />
        <Isian label="Tanggal bergabung" nilai={tanggal(admin?.tanggal_bergabung)} />
        <div className="sm:col-span-2 xl:col-span-4"><Isian label="Alamat" nilai={admin?.alamat} /></div>
      </dl>
    </Bagian>
  )
}

function Kompetensi({ profil }: { profil: Profil }) {
  return (
    <Bagian judul="Kompetensi dan Pengalaman" ikon={<GraduationCap />}>
      {!profil.kompetensi_pekerja.length && <p className="text-sm text-muted-foreground">{kosong}</p>}
      <div className="divide-y divide-border">
        {profil.kompetensi_pekerja.map(k => {
          const siap = profil.kesiapan.find(item => item.jenis_pekerjaan === k.jenis_pekerjaan)?.siap_rekomendasi
          return (
            <article key={k.jenis_pekerjaan} className="grid gap-4 py-5 first:pt-0 last:pb-0 xl:grid-cols-[1fr_1fr]">
              <div>
                <h3 className="font-semibold">{namaPekerjaan(k.jenis_pekerjaan)}</h3>
                <dl className="mt-3 grid grid-cols-2 gap-3">
                  <Isian label="Pengalaman" nilai={pengalaman(k.pengalaman_bulan)} />
                  <Isian label="Kesediaan bekerja" nilai={kesediaan(k)} />
                </dl>
              </div>
              <div className="text-sm">
                <p className={siap ? 'font-semibold text-primary' : 'font-semibold text-amber-800'}>
                  {siap ? 'Siap direkomendasikan' : 'Belum siap direkomendasikan'}
                </p>
                {!siap && <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                  {alasanBelumSiap(profil, k).map(alasan => <li key={alasan}>{alasan}</li>)}
                  {siap === undefined && <li>Data kesiapan belum tersedia.</li>}
                </ul>}
              </div>
            </article>
          )
        })}
      </div>
    </Bagian>
  )
}

function Penawaran({ profil }: { profil: Profil }) {
  const penawaran = profil.kompetensi_pekerja.flatMap(k => k.penawaran_pekerja)
    .sort((a, b) => a.id_penawaran.localeCompare(b.id_penawaran))
  return (
    <Bagian judul="Penawaran Pekerjaan" ikon={<HandCoins />}>
      {!penawaran.length && <p className="text-sm text-muted-foreground">{kosong}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {penawaran.map(item => (
          <article className="rounded-xl border border-border p-4" key={item.id_penawaran}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{namaPekerjaan(item.jenis_pekerjaan)}</h3>
              <span className={item.penawaran_aktif ? 'rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary'
                : 'rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700'}>
                {item.penawaran_aktif ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{item.id_penawaran}</p>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              <Isian label="Lokasi penempatan" nilai={item.lokasi_penempatan === 'DALAM_MAKASSAR' ? 'Dalam Makassar' : 'Luar Makassar'} />
              <Isian label="Bantuan pekerjaan rumah" nilai={item.jenis_pekerjaan === 'ART' ? 'Tugas utama' : item.bantu_pekerjaan_rumah ? 'Ya' : 'Tidak'} />
              <Isian label="Gaji harapan" nilai={gaji(item.gaji_harapan)} />
              <Isian label="Gaji minimum" nilai={gaji(item.gaji_minimum)} />
            </dl>
          </article>
        ))}
      </div>
    </Bagian>
  )
}

function Keterampilan({ profil }: { profil: Profil }) {
  const daftar = profil.keterampilan_pekerja.map(item => item.keterampilan)
  const kategori = [...new Set(daftar.map(item => item.kategori_keterampilan))].sort()
  return (
    <Bagian judul="Keterampilan" ikon={<Sparkles />}>
      <p className={profil.keterampilan_dikonfirmasi ? 'text-sm font-medium text-primary' : 'text-sm font-medium text-amber-800'}>
        {profil.keterampilan_dikonfirmasi ? 'Daftar sudah dikonfirmasi' : 'Daftar belum dikonfirmasi'}
      </p>
      {!kategori.length && <p className="mt-3 text-sm text-muted-foreground">
        {profil.keterampilan_dikonfirmasi ? 'Pekerja mengonfirmasi tidak ada keterampilan yang dilaporkan.' : 'Belum ada keterampilan yang dicatat.'}
      </p>}
      {kategori.map(nama => (
        <div key={nama} className="mt-4">
          <h3 className="text-sm font-medium">{nama}</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {daftar.filter(item => item.kategori_keterampilan === nama).map(item => (
              <li key={item.nama_keterampilan} className="rounded-md bg-muted px-3 py-1.5 text-sm">{item.nama_keterampilan}</li>
            ))}
          </ul>
        </div>
      ))}
    </Bagian>
  )
}

function RiwayatDanKontak({ profil }: { profil: Profil }) {
  return (
    <>
      <Bagian judul="Riwayat Kerja" ikon={<BriefcaseBusiness />}>
        {!profil.riwayat_kerja.length && <p className="text-sm text-muted-foreground">{kosong}</p>}
        {profil.riwayat_kerja.map(item => (
          <article key={item.id_riwayat} className="mb-4 last:mb-0">
            <h3 className="font-semibold">{namaPekerjaan(item.jenis_pekerjaan)}</h3>
            <dl className="mt-2 grid grid-cols-2 gap-4">
              <Isian label="Tanggal mulai" nilai={tanggal(item.tanggal_mulai)} />
              <Isian label="Tanggal selesai" nilai={tanggal(item.tanggal_selesai)} />
              <Isian label="Catatan" nilai={item.catatan} />
            </dl>
          </article>
        ))}
      </Bagian>
      <Bagian judul="Kontak Darurat" ikon={<ContactRound />}>
        {!profil.kontak_darurat.length && <p className="text-sm text-muted-foreground">{kosong}</p>}
        {profil.kontak_darurat.map(item => (
          <article key={item.id_kontak} className="mb-4 last:mb-0">
            <h3 className="font-semibold wrap-anywhere">{item.nama_kontak}</h3>
            <dl className="mt-2 grid grid-cols-2 gap-4">
              <Isian label="Hubungan" nilai={item.hubungan} />
              <Isian label="Nomor telepon" nilai={item.nomor_telepon} />
            </dl>
          </article>
        ))}
      </Bagian>
    </>
  )
}

export function DetailPekerja({ klien }: { klien: SupabaseClient }) {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const { hasil, cobaLagi } = useData(useCallback(signal => ambilProfil(klien, id, signal), [klien, id]))
  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" className="h-9 px-2 text-primary">
        <Link to={{ pathname: '/pekerja', search: state?.daftar ?? '' }}>
          <ArrowLeft aria-hidden /> Kembali ke Data Pekerja
        </Link>
      </Button>
      <h1 className="text-3xl font-semibold tracking-tight">Detail Pekerja</h1>
      {hasil.tahap !== 'selesai' ? <PesanData tahap={hasil.tahap} cobaLagi={cobaLagi} />
        : !hasil.data ? <p role="status">Pekerja tidak ditemukan.</p>
        : <>
            <Pribadi profil={hasil.data} />
            <Kompetensi profil={hasil.data} />
            <Penawaran profil={hasil.data} />
            <Keterampilan profil={hasil.data} />
            <div className="grid gap-5 md:grid-cols-2"><RiwayatDanKontak profil={hasil.data} /></div>
          </>}
    </div>
  )
}
