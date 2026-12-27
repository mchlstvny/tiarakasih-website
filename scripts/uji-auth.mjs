import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'

const env = parseEnv(await readFile('.env.development.local', 'utf8'))
const url = env.VITE_SUPABASE_URL
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
if (url !== 'https://' + env.SUPABASE_DEV_REF + '.supabase.co' || !key?.startsWith('sb_publishable_')) {
  throw new Error('Periksa konfigurasi pengembangan.')
}

const klien = () => createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})

async function ujiAkun(email, password, admin) {
  const client = klien()
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error('Login gagal (' + (error.code ?? error.status) + ')')
  try {
    const pengguna = await client.auth.getUser()
    assert.ok(pengguna.data.user)
    const akses = await client.rpc('admin_aktif')
    assert.equal(akses.error, null)
    assert.equal(akses.data, admin)
    const hasil = await client.from('pekerja').select('id_pekerja', { count: 'exact', head: true })
    assert.equal(hasil.error, null)
    assert.ok(admin ? hasil.count > 0 : hasil.count === 0)
  } finally {
    const keluar = await client.auth.signOut({ scope: 'local' })
    assert.equal(keluar.error, null)
    assert.equal((await client.auth.getSession()).data.session, null)
  }
  console.log(admin ? 'Admin aktif: login, akses dan logout berhasil.' : 'Non-admin: akses ditolak dan sesi berakhir.')
}

async function uji() {
  const anonim = klien()
  const hasil = await anonim.from('pekerja').select('id_pekerja').limit(0)
  assert.equal(hasil.error?.code, '42501')
  const rpc = await anonim.rpc('admin_aktif')
  assert.equal(rpc.error?.code, '42501')
  console.log('Anonim: akses pekerja dan pemeriksaan admin ditolak.')
  const salah = await anonim.auth.signInWithPassword({
    email: 'uji-tidak-terdaftar@example.com', password: crypto.randomUUID(),
  })
  assert.equal(salah.error?.code, 'invalid_credentials')
  console.log('Kredensial tidak valid: ditolak.')
  let akun
  try {
    akun = parseEnv(await readFile('private/uji-auth.env', 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    console.log('Akun uji belum tersedia. Pengujian akun dilewati.')
    return
  }
  if (!akun.SUPABASE_TEST_EMAIL && !akun.SUPABASE_TEST_PASSWORD) {
    console.log('Akun uji belum tersedia. Pengujian akun dilewati.')
    return
  }
  if (!akun.SUPABASE_TEST_EMAIL || !akun.SUPABASE_TEST_PASSWORD) throw new Error('Akun uji admin belum lengkap.')
  await ujiAkun(akun.SUPABASE_TEST_EMAIL, akun.SUPABASE_TEST_PASSWORD, true)
  if (akun.SUPABASE_NONADMIN_EMAIL && akun.SUPABASE_NONADMIN_PASSWORD) {
    await ujiAkun(akun.SUPABASE_NONADMIN_EMAIL, akun.SUPABASE_NONADMIN_PASSWORD, false)
  } else {
    console.log('Akun non-admin belum tersedia. Pengujian non-admin dilewati.')
  }
}

uji().catch(error => {
  console.error('Pengujian gagal.', error.code ?? (error.message.startsWith('Login gagal (') ? error.message : 'Periksa konfigurasi atau hak akses.'))
  process.exitCode = 1
})
