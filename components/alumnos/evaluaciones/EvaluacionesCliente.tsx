'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Plus, FileSpreadsheet } from 'lucide-react'
import { NuevaEvaluacionModal } from './NuevaEvaluacionModal'
import { formatearFechaEvaluacion } from '@/lib/evaluaciones/fecha'
import type { Evaluacion } from '@/lib/types/database'

interface Props {
  alumnoId: string
  evaluaciones: Pick<Evaluacion, 'id' | 'etiqueta' | 'fecha' | 'coach' | 'created_at'>[]
}

export function EvaluacionesCliente({ alumnoId, evaluaciones }: Props) {
  const [modalOpen, setModalOpen] = useState(false)
  const router = useRouter()

  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <h2 className="font-semibold text-slate-900">
          Historial{' '}
          <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {evaluaciones.length}
          </span>
        </h2>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1A17] px-3 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
        >
          <Plus className="h-4 w-4" />
          Nueva evaluación
        </button>
      </div>

      {evaluaciones.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
            <FileSpreadsheet className="h-7 w-7 text-slate-400" />
          </div>
          <p className="text-sm text-slate-500">Todavía no hay evaluaciones cargadas.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {evaluaciones.map((ev) => (
            <li key={ev.id}>
              <Link
                href={`/alumnos/${alumnoId}/evaluaciones/${ev.id}`}
                className="flex items-center gap-3 px-4 sm:px-6 py-4 hover:bg-slate-50 transition-colors group"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 truncate">{ev.etiqueta}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatearFechaEvaluacion(ev.fecha)}
                    {ev.coach ? ` · ${ev.coach}` : ''}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-[#B9805B] transition-colors" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <NuevaEvaluacionModal
        alumnoId={alumnoId}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(id) => {
          setModalOpen(false)
          router.push(`/alumnos/${alumnoId}/evaluaciones/${id}`)
        }}
      />
    </div>
  )
}
