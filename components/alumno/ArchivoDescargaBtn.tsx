'use client'

import { useTransition } from 'react'
import { Download } from 'lucide-react'
import { obtenerUrlDescargaAlumno } from '@/app/(alumno)/evaluaciones/actions'

export function ArchivoDescargaBtn({ archivoId, nombre }: { archivoId: string; nombre: string }) {
  const [isPending, startTransition] = useTransition()

  function descargar() {
    startTransition(async () => {
      const result = await obtenerUrlDescargaAlumno(archivoId)
      if (result.url) window.open(result.url, '_blank')
    })
  }

  return (
    <button
      onClick={descargar}
      disabled={isPending}
      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 hover:bg-slate-50 disabled:opacity-50"
    >
      <span className="min-w-0 truncate text-sm text-slate-700">{nombre}</span>
      <Download className="h-4 w-4 shrink-0 text-[#B9805B]" />
    </button>
  )
}
