import test from 'node:test'
import assert from 'node:assert/strict'
import { alasanBelumSiap, pengalaman, umur } from '../src/features/pekerja/format.ts'

test('Umur berubah pada hari ulang tahun di Makassar', () => {
  assert.equal(umur('2000-03-12', new Date('2026-03-11T15:59:59Z')), '25 tahun')
  assert.equal(umur('2000-03-12', new Date('2026-03-11T16:00:00Z')), '26 tahun')
  assert.equal(umur(null), 'Belum diisi')
})

test('Pengalaman kosong berbeda dari nol bulan', () => {
  assert.equal(pengalaman(null), 'Belum diisi')
  assert.equal(pengalaman(0), '0 bulan')
  assert.equal(pengalaman(12), '1 tahun')
  assert.equal(pengalaman(26), '2 tahun 2 bulan')
})

test('Alasan kesiapan hanya menggunakan kompetensi dan penawaran pekerjaan yang dipilih', () => {
  const profil = { status_ketersediaan: 'SIAP', keterampilan_dikonfirmasi: true }
  const bayi = { bersedia: 1, pengalaman_bulan: 0, penawaran_pekerja: [{ penawaran_aktif: true }] }
  const art = { bersedia: 0, pengalaman_bulan: null, penawaran_pekerja: [{ penawaran_aktif: false }] }
  assert.deepEqual(alasanBelumSiap(profil, bayi), [])
  assert.deepEqual(alasanBelumSiap(profil, art), [
    'Pekerja tidak bersedia untuk pekerjaan ini.',
    'Pengalaman belum diisi.',
    'Belum ada penawaran aktif.',
  ])
  assert.deepEqual(alasanBelumSiap({ ...profil, keterampilan_dikonfirmasi: false }, bayi),
    ['Daftar keterampilan belum dikonfirmasi.'])
})
