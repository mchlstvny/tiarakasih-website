import readExcel from 'read-excel-file/node'

export const kolom = {
  pekerja: 'id_pekerja nama_pekerja tanggal_lahir pendidikan_terakhir agama daerah_asal status_ketersediaan',
  kompetensi_pekerja: 'id_pekerja jenis_pekerjaan pengalaman_bulan bersedia',
  keterampilan: 'id_keterampilan nama_keterampilan kategori_keterampilan',
  penawaran_pekerja: 'id_penawaran id_pekerja jenis_pekerjaan lokasi_penempatan bantu_pekerjaan_rumah gaji_harapan gaji_minimum',
  keterampilan_pekerja: 'id_pekerja id_keterampilan',
}

const jenis = ['NEWBORN', 'BAYI', 'BALITA', 'LANSIA', 'ART']
const kategori = ['Rumah Tangga', 'Transportasi', 'Bahasa', 'Musik', 'Olahraga', 'Perawatan', 'Teknologi']
const bilangan = nilai => Number.isSafeInteger(nilai) && nilai >= 0
const teks = nilai => typeof nilai === 'string' && nilai.trim() === nilai && nilai.length > 0
const kunci = (...nilai) => JSON.stringify(nilai)

export async function bacaWorkbook() {
  const sheets = await readExcel('data/TiaraKasih_Mock_Data.xlsx', { trim: false })
  return validasi(sheets)
}

export function validasi(sheets) {
  const data = {}
  const masalah = []
  const pekerja = new Set()
  const kompetensi = new Map()
  const keterampilan = new Set()
  const kombinasi = new Set()
  const nama = new Set()

  for (const [tabel, header] of Object.entries(kolom)) {
    const baris = sheets.find(s => s.sheet === tabel)?.data
    const fields = header.split(' ')
    if (!baris || kunci(...baris[0]) !== kunci(...fields) || baris.length < 2) {
      masalah.push(tabel + ' — lembar kosong, tidak ditemukan, atau kolom tidak sesuai.')
      continue
    }
    const unik = new Set()
    data[tabel] = baris.slice(1).map((nilai, index) => {
      const catat = pesan => masalah.push(tabel + ' baris ' + (index + 2) + ' — ' + pesan)
      const row = Object.fromEntries(fields.map((field, i) => [field, nilai[i]]))
      const { id_pekerja: p, jenis_pekerjaan: j, id_keterampilan: k } = row
      if (nilai.length !== fields.length) catat('Jumlah kolom salah.')
      for (const field of fields) {
        const value = row[field]
        if (value == null || value === '') catat(field + ' kosong.')
        else if (typeof value === 'string' && !teks(value)) catat(field + ' memiliki spasi tambahan.')
      }
      const id = tabel === 'kompetensi_pekerja' ? kunci(p, j)
        : tabel === 'keterampilan_pekerja' ? kunci(p, k) : nilai[0]
      if (unik.has(id)) catat('Kunci duplikat.')
      unik.add(id)
      if (tabel === 'pekerja') {
        pekerja.add(p)
        if (!/^P\d{3,}$/.test(p) || !teks(row.nama_pekerja) ||
            !teks(row.pendidikan_terakhir) || !teks(row.agama) || !teks(row.daerah_asal)) catat('Identitas tidak valid.')
        if (!['SIAP', 'PELATIHAN', 'BEKERJA', 'TIDAK_AKTIF'].includes(row.status_ketersediaan)) catat('Status tidak valid.')
        const lahir = row.tanggal_lahir
        if (!(lahir instanceof Date) || !Number.isFinite(lahir.getTime()) || lahir > new Date()) catat('Tanggal lahir tidak valid.')
        else row.tanggal_lahir = lahir.toISOString().slice(0, 10)
      } else if (tabel === 'keterampilan') {
        keterampilan.add(k)
        if (!/^K\d{3,}$/.test(k) || !teks(row.nama_keterampilan) ||
            !kategori.includes(row.kategori_keterampilan)) catat('Keterampilan atau kategori tidak valid.')
        const key = String(row.nama_keterampilan).toLowerCase()
        if (nama.has(key)) catat('Nama keterampilan duplikat.')
        nama.add(key)
      } else {
        if (!pekerja.has(p)) catat('Referensi pekerja tidak ditemukan.')
        if (tabel === 'keterampilan_pekerja') {
          if (!keterampilan.has(k)) catat('Referensi keterampilan tidak ditemukan.')
        } else if (!jenis.includes(j)) catat('Jenis pekerjaan tidak valid.')
      }
      if (tabel === 'kompetensi_pekerja') {
        kompetensi.set(id, row.bersedia)
        if (!bilangan(row.pengalaman_bulan)) catat('Pengalaman harus berupa bulan bulat nonnegatif.')
        if (![0, 1].includes(row.bersedia)) catat('Kesediaan tidak valid.')
      }
      if (tabel === 'penawaran_pekerja') {
        const { lokasi_penempatan: lokasi, bantu_pekerjaan_rumah: bantu, gaji_minimum: min, gaji_harapan: harapan } = row
        if (!/^PN\d{4,}$/.test(row.id_penawaran)) catat('ID penawaran tidak valid.')
        if (kompetensi.get(kunci(p, j)) !== 1) catat('Kompetensi tidak ditemukan atau pekerja tidak bersedia.')
        if (!['DALAM_MAKASSAR', 'LUAR_MAKASSAR'].includes(lokasi)) catat('Lokasi tidak valid.')
        if (![0, 1].includes(bantu) || (j === 'ART' && bantu !== 0)) catat('Bantuan rumah tangga tidak valid.')
        if (!bilangan(min) || !bilangan(harapan) || min === 0 || min > harapan) catat('Gaji tidak valid.')
        const key = kunci(p, j, lokasi, bantu)
        if (kombinasi.has(key)) catat('Kombinasi penawaran duplikat.')
        kombinasi.add(key)
      }
      return row
    })
  }
  return { data, masalah }
}
