import Link from 'next/link'
import { Eye, Pencil } from 'lucide-react'

interface Props {
  alumnoId: string
  activo: 'ver' | 'editar'
}

/** Pestañas superiores para alternar entre la vista del cliente y el editor de su rutina. */
export function ModoClienteTabs({ alumnoId, activo }: Props) {
  const tabs = [
    { id: 'ver', href: `/vista-cliente?alumno=${alumnoId}`, label: 'Como cliente', icon: Eye },
    { id: 'editar', href: `/rutinas/${alumnoId}`, label: 'Editar rutina', icon: Pencil },
  ] as const

  return (
    <div className="mb-4 flex rounded-xl bg-slate-100 p-1">
      {tabs.map(({ id, href, label, icon: Icon }) => (
        <Link
          key={id}
          href={href}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
            activo === id ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </Link>
      ))}
    </div>
  )
}
