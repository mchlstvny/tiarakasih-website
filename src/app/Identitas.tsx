import { HeartHandshake } from 'lucide-react'

export function Identitas() {
  return (
    <div className="flex items-center gap-3 text-primary">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-white">
        <HeartHandshake className="size-6" aria-hidden />
      </span>
      <span className="text-lg font-semibold tracking-tight">Yayasan Tiara Kasih</span>
    </div>
  )
}
