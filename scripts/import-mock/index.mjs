import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import pg from 'pg'
import { bacaWorkbook } from './validasi.mjs'
import { impor, periksaTujuan } from './impor.mjs'
import { verifikasi } from './verifikasi.mjs'

async function jalankan() {
  const argumen = process.argv.slice(2).join(' ')
  if (!['', '--impor', '--impor --simulasi-konfirmasi', '--verifikasi'].includes(argumen)) {
    throw new Error('Opsi tidak dikenal.')
  }
  const { data, masalah } = await bacaWorkbook()
  for (const [nama, rows] of Object.entries(data)) console.log(nama, rows.length)
  if (masalah.length) {
    for (const pesan of masalah) console.error(pesan)
    process.exitCode = 1
    return
  }
  console.log('Validasi berhasil. Dua lembar skenario tidak diimpor.')
  if (!argumen) return

  const jumlah = Object.values(data).reduce((total, rows) => total + rows.length, 0)
  if (jumlah !== 510) throw new Error('Jumlah baris berbeda dari workbook yang disetujui.')
  const env = parseEnv(await readFile('.env.development.local', 'utf8'))
  const { ref, url } = periksaTujuan(env)
  const db = new pg.Client({
    host: url.hostname, port: 5432, database: 'postgres',
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true, ca: await readFile('private/supabase-dev-ca.crt', 'utf8') },
    connectionTimeoutMillis: 10000,
  })
  try {
    await db.connect()
    if (argumen !== '--verifikasi') {
      await impor(db, ref, data, argumen.includes('--simulasi-konfirmasi'))
      console.log('Impor pengembangan berhasil. Transaksi sudah disimpan.')
    }
    console.log('Verifikasi proyek', ref, await verifikasi(db, ref, data))
  } finally {
    await db.end()
  }
}

jalankan().catch(error => {
  // Hindari mencetak URI, kredensial, atau isi baris saat koneksi/SQL gagal.
  console.error('Proses gagal. Periksa workbook, konfigurasi pengembangan, penanda proyek dan database kosong.',
    error.code ?? '')
  process.exitCode = 1
})
