import test from 'node:test'
import assert from 'node:assert/strict'
import { hitungRingkasan } from '../src/features/dashboard/ringkasan.ts'

function pekerja(id, status, ...jenis) {
  return {
    id_pekerja: id,
    status_ketersediaan: status,
    kompetensi_pekerja: jenis.map(jenis_pekerjaan => ({ jenis_pekerjaan })),
  }
}

test('Dashboard menghitung pekerja unik dan satu kompetensi per jenis pekerjaan', () => {
  const hasil = hitungRingkasan([
    pekerja('A', 'SIAP', 'BAYI', 'ART', 'ART'),
    pekerja('A', 'SIAP', 'BAYI'),
    pekerja('B', 'BEKERJA', 'BAYI'),
    pekerja('C', 'PELATIHAN'),
    pekerja('D', 'TIDAK_AKTIF'),
    pekerja('E', null),
    pekerja('F', 'STATUS_BARU'),
  ])
  assert.equal(hasil.total, 6)
  assert.deepEqual(hasil.status.map(item => item.jumlah), [1, 1, 1, 1, 2])
  assert.equal(hasil.jumlahKompetensi, 3)
  assert.equal(hasil.pekerjaan.find(item => item.kode === 'BAYI').jumlah, 2)
  assert.equal(hasil.pekerjaan.find(item => item.kode === 'ART').jumlah, 1)
})

test('Dashboard tanpa pekerja memiliki total dan distribusi nol', () => {
  const hasil = hitungRingkasan([])
  assert.equal(hasil.total, 0)
  assert.equal(hasil.jumlahKompetensi, 0)
  assert.ok(hasil.status.every(item => item.jumlah === 0))
})
