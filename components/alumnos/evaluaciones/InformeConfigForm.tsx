'use client'

import { useState, useTransition } from 'react'
import { Download, FileText, Save } from 'lucide-react'
import { guardarInformeConfig } from '@/app/(profe)/alumnos/[id]/evaluaciones/actions'
import type { InformeConfig } from '@/lib/types/database'

interface Props {
  evaluacionId: string
  alumnoId: string
  config: InformeConfig
}

export function InformeConfigForm({ evaluacionId, alumnoId, config }: Props) {
  const [prioridades, setPrioridades] = useState<string[]>([
    config.prioridades[0] ?? '',
    config.prioridades[1] ?? '',
    config.prioridades[2] ?? '',
  ])
  const [hojaDeRuta, setHojaDeRuta] = useState(config.hojaDeRuta)
  const [mensajeCoach, setMensajeCoach] = useState(config.mensajeCoach)
  const [isPending, startTransition] = useTransition()
  const [guardado, setGuardado] = useState(false)

  function guardar() {
    setGuardado(false)
    startTransition(async () => {
      await guardarInformeConfig(evaluacionId, alumnoId, {
        prioridades: prioridades.filter((p) => p.trim()),
        hojaDeRuta,
        mensajeCoach,
      })
      setGuardado(true)
      setTimeout(() => setGuardado(false), 2500)
    })
  }

  return (
    <div className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <h3 className="mb-1 font-semibold text-slate-900">Informe del alumno</h3>
      <p className="mb-4 text-xs text-slate-400">Editá las prioridades, la hoja de ruta y el mensaje antes de generar el informe.</p>

      <div className="mb-4">
        <label className="mb-1.5 block text-sm font-medium text-slate-700">Tus 3 prioridades</label>
        <div className="flex flex-col gap-2">
          {prioridades.map((p, i) => (
            <input
              key={i}
              value={p}
              onChange={(e) => setPrioridades((prev) => prev.map((x, idx) => (idx === i ? e.target.value : x)))}
              placeholder={`Prioridad ${i + 1}`}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
            />
          ))}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Base (semanas 1-4)</label>
          <textarea
            value={hojaDeRuta.base}
            onChange={(e) => setHojaDeRuta({ ...hojaDeRuta, base: e.target.value })}
            rows={3}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Desarrollo (semanas 5-8)</label>
          <textarea
            value={hojaDeRuta.desarrollo}
            onChange={(e) => setHojaDeRuta({ ...hojaDeRuta, desarrollo: e.target.value })}
            rows={3}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Consolidación (semanas 9-12)</label>
          <textarea
            value={hojaDeRuta.consolidacion}
            onChange={(e) => setHojaDeRuta({ ...hojaDeRuta, consolidacion: e.target.value })}
            rows={3}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Línea de cardio</label>
          <textarea
            value={hojaDeRuta.cardio}
            onChange={(e) => setHojaDeRuta({ ...hojaDeRuta, cardio: e.target.value })}
            rows={3}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
          />
        </div>
      </div>

      <div className="mb-4">
        <label className="mb-1 block text-sm font-medium text-slate-700">Mensaje del coach</label>
        <textarea
          value={mensajeCoach}
          onChange={(e) => setMensajeCoach(e.target.value)}
          rows={3}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={guardar}
          disabled={isPending}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {guardado ? 'Guardado' : 'Guardar cambios'}
        </button>
        <a
          href={`/alumnos/${alumnoId}/evaluaciones/${evaluacionId}/informe?formato=pdf`}
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1A17] px-3 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
        >
          <FileText className="h-4 w-4" />
          Generar informe (PDF)
        </a>
        <a
          href={`/alumnos/${alumnoId}/evaluaciones/${evaluacionId}/informe?formato=docx`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Descargar (.docx)
        </a>
      </div>
    </div>
  )
}
