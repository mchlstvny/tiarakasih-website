import { useRef } from 'react'
import { LayoutDashboard, LogOut, Menu, Sparkles, Users, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Identitas } from './Identitas'

export const menu = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/pekerja', label: 'Data Pekerja', icon: Users },
  { path: '/keterampilan', label: 'Keterampilan', icon: Sparkles },
]

function Navigasi({ tutup }: { tutup?: () => void }) {
  return (
    <div className="flex h-full flex-col px-5 py-6">
      <div className="flex items-center justify-between gap-2">
        <Link to="/dashboard" onClick={tutup}><Identitas /></Link>
        {tutup && (
          <Button variant="ghost" size="icon" aria-label="Tutup navigasi" onClick={tutup}>
            <X aria-hidden />
          </Button>
        )}
      </div>
      <nav className="mt-10 space-y-2" aria-label="Menu utama">
        {menu.map(({ path, label, icon: Ikon }) => (
          <NavLink key={path} to={path} onClick={tutup}
            className={({ isActive }) => cn(
              'flex items-center gap-3 rounded-lg px-4 py-3 text-[15px] font-medium',
              'focus-visible:outline-2 focus-visible:outline-ring',
              isActive ? 'bg-accent font-semibold text-accent-foreground' : 'text-muted-foreground hover:bg-muted',
            )}>
            <Ikon className="size-5" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

type Properti = {
  email: string
  logout: () => Promise<void>
  keluar: boolean
  errorKeluar: boolean
}

export function TataLetak({ email, logout, keluar, errorKeluar }: Properti) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const halaman = menu.find(item => item.path === pathname)
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[270px_1fr]">
      <aside className="sticky top-0 hidden h-dvh border-r border-border bg-white lg:block">
        <Navigasi />
      </aside>
      <dialog ref={dialog} aria-label="Navigasi" className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[310px] max-w-[90vw] bg-white text-foreground backdrop:bg-black/40 lg:hidden"
        onClick={e => { if (e.target === dialog.current) dialog.current.close() }}>
        <Navigasi tutup={() => dialog.current?.close()} />
      </dialog>
      <div className="min-w-0">
        <header className="flex min-h-20 items-center gap-3 border-b border-border bg-white px-4 sm:px-8">
          <Button className="size-10 shrink-0 lg:hidden" variant="ghost" size="icon"
            aria-label="Buka navigasi" onClick={() => dialog.current?.showModal()}>
            <Menu aria-hidden />
          </Button>
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <span className="hidden size-10 shrink-0 place-items-center rounded-full bg-muted font-semibold text-primary sm:grid">
              {email[0].toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Administrator</p>
              <p className="truncate text-xs text-muted-foreground sm:text-sm" title={email}>{email}</p>
            </div>
          </div>
          <Button variant="outline" className="h-10 shrink-0 gap-2 px-3" disabled={keluar} onClick={logout}>
            <LogOut aria-hidden /> {keluar ? 'Keluar…' : 'Keluar'}
          </Button>
        </header>
        <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-10">
          {errorKeluar && <p role="alert" className="mb-5 text-destructive">Gagal keluar. Periksa koneksi dan coba lagi.</p>}
          {halaman && <h1 className="text-3xl font-semibold tracking-tight">{halaman.label}</h1>}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
