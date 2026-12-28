import type { Kompetensi, Profil } from './data'

export const kosong = 'Belum diisi'

const tanggalLokal = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Makassar',
})
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })

export function tanggal(nilai: string | null | undefined) {
  return nilai ? tanggalLokal.format(new Date(nilai)) : kosong
}

export function umur(lahir: string | null, hariIni = new Date()) {
  if (!lahir) return kosong
  const sekarang = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Makassar' }).format(hariIni)
  const tahun = Number(sekarang.slice(0, 4)) - Number(lahir.slice(0, 4))
  const usia = tahun - Number(sekarang.slice(5) < lahir.slice(5))
  return usia >= 0 ? usia + ' tahun' : kosong
}

export function pengalaman(bulan: number | null) {
  if (bulan === null) return kosong
  if (bulan < 12) return bulan + ' bulan'
  const tahun = Math.floor(bulan / 12) + ' tahun'
  return bulan % 12 ? tahun + ' ' + bulan % 12 + ' bulan' : tahun
}

export function gaji(nilai: number) {
  return rupiah.format(nilai)
}

export function alasanBelumSiap(profil: Profil, kompetensi: Profil['kompetensi_pekerja'][number]) {
  const alasan: string[] = []
  if (!profil.status_ketersediaan) alasan.push('Status ketersediaan belum diisi.')
  else if (profil.status_ketersediaan !== 'SIAP') alasan.push('Status pekerja belum Siap Bekerja.')
  if (kompetensi.bersedia === 0) alasan.push('Pekerja tidak bersedia untuk pekerjaan ini.')
  if (kompetensi.bersedia === null) alasan.push('Kesediaan belum diisi.')
  if (kompetensi.pengalaman_bulan === null) alasan.push('Pengalaman belum diisi.')
  if (!kompetensi.penawaran_pekerja.some(item => item.penawaran_aktif)) alasan.push('Belum ada penawaran aktif.')
  if (!profil.keterampilan_dikonfirmasi) alasan.push('Daftar keterampilan belum dikonfirmasi.')
  return alasan
}

export function kesediaan(kompetensi: Kompetensi) {
  if (kompetensi.bersedia === null) return kosong
  return kompetensi.bersedia === 1 ? 'Bersedia' : 'Tidak bersedia'
}
