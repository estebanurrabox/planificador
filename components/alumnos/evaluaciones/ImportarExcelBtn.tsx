'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Upload } from 'lucide-react'
import { importarExcel } from '@/app/(profe)/alumnos/[id]/evaluaciones/actions'

interface Props {
  evaluacionId: string
  alumnoId: string
}

export function ImportarExcelBtn({ evaluacionId, alumnoId }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isPending, startTransition] = useTransition()
  const [errores, setErrores] = useState<string[]>([])
  const router = useRouter()

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setErrores([])

    const formData = new FormData()
    formData.set('file', file)

    startTransition(async () => {
      const result = await importarExcel(evaluacionId, alumnoId, formData)
      if (result.error) setErrores([result.error])
      else if (result.errores?.length) setErrores(result.errores)
      else router.refresh()
      if (inputRef.current) inputRef.current.value = ''
    })
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1A17] px-3 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-50"
      >
        <Upload className="h-4 w-4" />
        {isPending ? 'Importando…' : 'Importar evaluación (.xlsx)'}
      </button>
      <input ref={inputRef} type="file" accept=".xlsx" className="hidden" onChange={handleChange} />
      {errores.length > 0 && (
        <div className="w-full rounded-xl bg-red-50 p-3 text-xs text-red-700">
          <p className="font-semibold mb-1">No se pudo importar el archivo:</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {errores.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
