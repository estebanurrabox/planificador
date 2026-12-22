'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Download, FileText, Trash2, Upload, FileSpreadsheet, FileType2 } from 'lucide-react'
import { subirArchivo, eliminarArchivo, obtenerUrlDescarga } from '@/app/(profe)/alumnos/[id]/evaluaciones/actions'
import type { EvaluacionArchivo, TipoArchivoEvaluacion } from '@/lib/types/database'

interface Props {
  alumnoId: string
  evaluacionId: string
  archivos: EvaluacionArchivo[]
}

const SECCIONES: { tipo: TipoArchivoEvaluacion; label: string; accept: string; icon: typeof FileSpreadsheet }[] = [
  { tipo: 'excel', label: 'Excel A4', accept: '.xlsx', icon: FileSpreadsheet },
  { tipo: 'informe', label: 'Informe (PDF)', accept: '.pdf,.docx', icon: FileText },
  { tipo: 'planificacion', label: 'Planificación (.docx)', accept: '.docx,.pdf', icon: FileType2 },
]

function ArchivoRow({ archivo, alumnoId, evaluacionId }: { archivo: EvaluacionArchivo; alumnoId: string; evaluacionId: string }) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function descargar() {
    startTransition(async () => {
      const result = await obtenerUrlDescarga(archivo.path)
      if (result.url) window.open(result.url, '_blank')
    })
  }

  function eliminar() {
    if (!confirm(`¿Eliminar "${archivo.nombre}"?`)) return
    startTransition(async () => {
      await eliminarArchivo(archivo.id, archivo.path, alumnoId, evaluacionId)
      router.refresh()
    })
  }

  return (
    <li className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 hover:bg-slate-50">
      <span className="min-w-0 truncate text-sm text-slate-700">{archivo.nombre}</span>
      <div className="flex shrink-0 items-center gap-1">
        <button onClick={descargar} disabled={isPending} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#B9805B]" title="Descargar">
          <Download className="h-4 w-4" />
        </button>
        <button onClick={eliminar} disabled={isPending} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Eliminar">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  )
}

function SeccionTipo({
  tipo, label, accept, icon: Icon, archivos, alumnoId, evaluacionId,
}: {
  tipo: TipoArchivoEvaluacion
  label: string
  accept: string
  icon: typeof FileSpreadsheet
  archivos: EvaluacionArchivo[]
  alumnoId: string
  evaluacionId: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    const formData = new FormData()
    formData.set('file', file)

    startTransition(async () => {
      const result = await subirArchivo(evaluacionId, alumnoId, tipo, formData)
      if (result.error) setError(result.error)
      else router.refresh()
      if (inputRef.current) inputRef.current.value = ''
    })
  }

  return (
    <div className="rounded-xl ring-1 ring-slate-100 p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-slate-400" />
          <p className="text-sm font-semibold text-slate-900">{label}</p>
        </div>
        <button
          type="button"
          disabled={isPending}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#B9805B] hover:underline disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          Subir
        </button>
        <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={handleChange} />
      </div>
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      {archivos.length === 0 ? (
        <p className="text-xs text-slate-400">Sin archivos.</p>
      ) : (
        <ul className="divide-y divide-slate-50">
          {archivos.map((a) => (
            <ArchivoRow key={a.id} archivo={a} alumnoId={alumnoId} evaluacionId={evaluacionId} />
          ))}
        </ul>
      )}
    </div>
  )
}

export function ArchivosSeccion({ alumnoId, evaluacionId, archivos }: Props) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <h2 className="mb-3 font-semibold text-slate-900">Archivos</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SECCIONES.map((s) => (
          <SeccionTipo
            key={s.tipo}
            {...s}
            archivos={archivos.filter((a) => a.tipo === s.tipo)}
            alumnoId={alumnoId}
            evaluacionId={evaluacionId}
          />
        ))}
      </div>
    </div>
  )
}
