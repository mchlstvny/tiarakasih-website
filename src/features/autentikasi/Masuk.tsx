import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Identitas } from '@/app/Identitas'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { pesanLogin } from './useAutentikasi'
import foto from '@/assets/pendamping.webp'

export function Masuk({ klien, pesan }: { klien: SupabaseClient; pesan?: string }) {
  const [terlihat, setTerlihat] = useState(false)
  const [memproses, setMemproses] = useState(false)
  const [galat, setGalat] = useState(pesan)

  async function masuk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setGalat(undefined)
    setMemproses(true)
    try {
      const { error } = await klien.auth.signInWithPassword({
        email: String(data.get('email')).trim(),
        password: String(data.get('password')),
      })
      if (error) setGalat(pesanLogin(error))
    } catch {
      setGalat('Tidak dapat terhubung. Periksa koneksi internet dan coba lagi.')
    } finally {
      setMemproses(false)
    }
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[49%_1fr]">
      <div className="relative hidden overflow-hidden bg-muted lg:block">
        <img src={foto} alt="" className="absolute inset-0 size-full object-cover object-center" />
      </div>
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-[410px]">
          <Identitas />
          <h1 className="mt-12 font-serif text-[clamp(2rem,3vw,2.75rem)] leading-tight font-medium tracking-tight">
            Selamat datang
          </h1>
          <p className="mt-3 text-muted-foreground">Masuk dengan akun administrator Anda.</p>
          <form className="mt-9 space-y-5" onSubmit={masuk} aria-busy={memproses}>
            <div className="space-y-2">
              <label className="block text-sm font-semibold" htmlFor="email">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-3.5 left-4 size-5 text-muted-foreground" aria-hidden />
                <Input id="email" name="email" type="email" autoComplete="username" placeholder="nama@contoh.id"
                  className="pl-12" required disabled={memproses} />
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold" htmlFor="password">Kata sandi</label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute top-3.5 left-4 size-5 text-muted-foreground" aria-hidden />
                <Input id="password" name="password" type={terlihat ? 'text' : 'password'} autoComplete="current-password"
                  placeholder="Masukkan kata sandi" className="pr-12 pl-12" required disabled={memproses} />
                <Button type="button" variant="ghost" size="icon" className="absolute top-1 right-1 size-10 text-muted-foreground"
                  aria-label={terlihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  onClick={() => setTerlihat(!terlihat)}>
                  {terlihat ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </Button>
              </div>
            </div>
            {galat && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-destructive">{galat}</p>}
            <Button className="mt-2 h-12 w-full gap-2 text-base" type="submit" disabled={memproses}>
              {memproses ? <><LoaderCircle className="animate-spin" aria-hidden /> Memeriksa akun…</>
                : <>Masuk <ArrowRight aria-hidden /></>}
            </Button>
          </form>
        </div>
      </section>
    </main>
  )
}
