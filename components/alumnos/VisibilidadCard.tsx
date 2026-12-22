'use client'

import { useState, useTransition } from 'react'
import { Eye } from 'lucide-react'
import { guardarVisibilidad } from '@/app/(profe)/alumnos/[id]/plan/actions'
import { OPCIONES_VISIBILIDAD, type ClaveVisibilidad, type Visibilidad } from '@/lib/visibilidad-opciones'

export function VisibilidadCard({ alumnoId, inicial }: { alumnoId: string; inicial: Visibilidad }) {
  const [valores, setValores] = useState(inicial)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function cambiar(clave: ClaveVisibilidad) {
    const nuevo = !valores[clave]
    setError(null)
    setValores((v) => ({ ...v, [clave]: nuevo }))
    startTransition(async () => {
      const res = await guardarVisibilidad(alumnoId, clave, nuevo)
      if (res.error) {
        setError(res.error)
        setValores((v) => ({ ...v, [clave]: !nuevo }))
      }
    })
  }

  return (
    <div className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <div className="flex items-center gap-2">
        <Eye className="h-4 w-4 text-blue-500" />
        <h2 className="font-semibold text-slate-900">Qué ve el alumno</h2>
      </div>
      <p className="mb-3 mt-1 text-xs text-slate-500">Apaga lo que no quieras mostrarle. Tú lo sigues viendo todo al editar.</p>
      <ul className="divide-y divide-slate-100">
        {OPCIONES_VISIBILIDAD.map((o) => (
          <li key={o.clave} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">{o.titulo}</p>
              <p className="text-xs text-slate-500">{o.detalle}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={valores[o.clave]}
              aria-label={o.titulo}
              disabled={pendiente}
              onClick={() => cambiar(o.clave)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${valores[o.clave] ? 'bg-blue-600' : 'bg-slate-200'}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#f4f0ea] transition-all ${valores[o.clave] ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
    </div>
  )
}
