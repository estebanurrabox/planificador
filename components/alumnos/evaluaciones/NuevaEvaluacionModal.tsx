'use client'

import { useTransition, useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { crearEvaluacion } from '@/app/(profe)/alumnos/[id]/evaluaciones/actions'

interface Props {
  alumnoId: string
  open: boolean
  onClose: () => void
  onCreated: (id: string) => void
}

export function NuevaEvaluacionModal({ alumnoId, open, onClose, onCreated }: Props) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)
    const etiqueta = String(formData.get('etiqueta') ?? '')
    const fecha = String(formData.get('fecha') ?? '')
    const coach = String(formData.get('coach') ?? '')

    startTransition(async () => {
      const result = await crearEvaluacion(alumnoId, etiqueta, fecha, coach)
      if (result.error) setError(result.error)
      else if (result.id) onCreated(result.id)
    })
  }

  return (
    <Modal open={open} onClose={onClose} title="Nueva evaluación" className="max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Etiqueta</label>
          <input
            name="etiqueta"
            required
            placeholder="Ej: Evaluación inicial"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Fecha</label>
          <input
            name="fecha"
            type="date"
            required
            defaultValue={new Date().toISOString().slice(0, 10)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Coach</label>
          <input
            name="coach"
            placeholder="Nombre del coach"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B9805B] focus:outline-none focus:ring-1 focus:ring-[#B9805B]"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isPending}>
            Crear
          </Button>
        </div>
      </form>
    </Modal>
  )
}
