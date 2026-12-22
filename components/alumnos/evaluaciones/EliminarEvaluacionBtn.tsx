'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { eliminarEvaluacion } from '@/app/(profe)/alumnos/[id]/evaluaciones/actions'

interface Props {
  evaluacionId: string
  alumnoId: string
  etiqueta: string
}

export function EliminarEvaluacionBtn({ evaluacionId, alumnoId, etiqueta }: Props) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function confirmar() {
    setError(null)
    startTransition(async () => {
      const result = await eliminarEvaluacion(evaluacionId, alumnoId)
      if (result.error) setError(result.error)
      else router.push(`/alumnos/${alumnoId}/evaluaciones`)
    })
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors shrink-0"
        title="Eliminar evaluación"
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Eliminar evaluación" className="max-w-sm">
        <p className="text-sm text-slate-600">
          ¿Eliminar &quot;{etiqueta}&quot; y todos sus archivos? Esta acción no se puede deshacer.
        </p>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button type="button" variant="danger" loading={isPending} onClick={confirmar}>
            Eliminar
          </Button>
        </div>
      </Modal>
    </>
  )
}
