export const statusPekerja = [
  { kode: 'SIAP', label: 'Siap Bekerja', warna: '#238269' },
  { kode: 'PELATIHAN', label: 'Dalam Pelatihan', warna: '#c58924' },
  { kode: 'BEKERJA', label: 'Sedang Bekerja', warna: '#487db6' },
  { kode: 'TIDAK_AKTIF', label: 'Tidak Aktif', warna: '#84918e' },
  { kode: 'BELUM_DIKETAHUI', label: 'Belum Diketahui', warna: '#a372ae' },
] as const

export const jenisPekerjaan = [
  { kode: 'NEWBORN', label: 'Bayi baru lahir' },
  { kode: 'BAYI', label: 'Bayi' },
  { kode: 'BALITA', label: 'Balita' },
  { kode: 'LANSIA', label: 'Lansia' },
  { kode: 'ART', label: 'Asisten rumah tangga' },
] as const

export type PekerjaDashboard = {
  id_pekerja: string
  status_ketersediaan: string | null
  kompetensi_pekerja: { jenis_pekerjaan: string }[]
}

export function hitungRingkasan(daftar: PekerjaDashboard[]) {
  const pekerja = new Map<string, string | null>()
  const kompetensi = new Map<string, Set<string>>()
  for (const baris of daftar) {
    pekerja.set(baris.id_pekerja, baris.status_ketersediaan)
    for (const { jenis_pekerjaan } of baris.kompetensi_pekerja) {
      if (!kompetensi.has(jenis_pekerjaan)) kompetensi.set(jenis_pekerjaan, new Set())
      kompetensi.get(jenis_pekerjaan)!.add(baris.id_pekerja)
    }
  }

  const status = statusPekerja.map(item => ({ ...item, jumlah: 0 }))
  for (const kode of pekerja.values()) {
    const kategori = status.find(item => item.kode === kode) ?? status[status.length - 1]
    kategori.jumlah++
  }
  const pekerjaan = jenisPekerjaan.map(item => ({ ...item, jumlah: kompetensi.get(item.kode)?.size ?? 0 }))
  return {
    total: pekerja.size,
    status,
    pekerjaan,
    jumlahKompetensi: pekerjaan.reduce((total, item) => total + item.jumlah, 0),
  }
}

export type Ringkasan = ReturnType<typeof hitungRingkasan>
