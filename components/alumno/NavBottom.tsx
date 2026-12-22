'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { CalendarDays, TrendingUp, BookOpen, ClipboardList, Map } from 'lucide-react'

const TABS = [
  { href: '/rutina',       label: 'Hoy',          icon: CalendarDays  },
  { href: '/mi-rutina',    label: 'Rutina',       icon: BookOpen      },
  { href: '/plan',         label: 'Plan',         icon: Map           },
  { href: '/progreso',     label: 'Progreso',     icon: TrendingUp    },
  { href: '/evaluaciones', label: 'Evaluaciones', icon: ClipboardList },
]

function getHoyLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** `ocultas`: rutas que este alumno no ve. */
export function NavBottom({ ocultas = [] }: { ocultas?: string[] }) {
  const pathname = usePathname()
  const params = useSearchParams()
  const fechaParam = params.get('fecha')
  const hoy = getHoyLocal()

  // Si está en /rutina pero con fecha distinta a hoy, marcar "Rutina" como activo
  const estaPlaneando = pathname === '/rutina' && fechaParam !== null && fechaParam !== hoy

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-20 flex border-t border-slate-200 bg-black/80 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      {TABS.filter((t) => !ocultas.includes(t.href)).map(({ href, label, icon: Icon }) => {
        let active: boolean
        if (href === '/rutina') {
          active = pathname === '/rutina' && !estaPlaneando
        } else if (href === '/mi-rutina') {
          active = pathname.startsWith('/mi-rutina') || estaPlaneando
        } else {
          active = pathname.startsWith(href)
        }
        return (
          <Link
            key={href}
            href={href}
            className={`my-2 flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-xs font-medium transition-colors ${
              active ? 'bg-blue-500/15 text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className={`h-5 w-5 ${active ? 'text-blue-400' : ''}`} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
