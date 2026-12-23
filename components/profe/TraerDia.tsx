'use client'

import { useState, useTransition } from 'react'
import { CalendarSync } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { traerDia, type ModoTraer } from '@/app/(profe)/vista-cliente/actions'
import { DIAS_LABELS } from '@/lib/utils'
import type { DiaSemana } from '@/lib/types/database'

export interface DiaDisponible {
  id: string
  dia: DiaSemana
  nombre: string | null
  ejercicios: number
}

interface Props {
  alumnoId: string
  destino: DiaSemana
  dias: DiaDisponible[]
  /** La rutina tiene una sola semana: el cambio queda para todas. */
  seRepite: boolean
  yaTieneEjercicios: boolean
}

export function TraerDia({ alumnoId, destino, dias, seRepite, yaTieneEjercicios }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()
  const hoyLabel = DIAS_LABELS[destino].toLowerCase()

  if (dias.length === 0) return null

  function traer(origenId: string, modo: ModoTraer) {
    if (yaTieneEjercicios && !window.confirm(`Se quita lo que hay el ${hoyLabel} y se pone este día. ¿Seguir?`)) return
    setError(null)
    startTransition(async () => {
      const res = await traerDia(alumnoId, origenId, destino, modo)
      if (res.error) setError(res.error)
      else setAbierto(false)
    })
  }

  return (
    <>
      <Button variant="secondary" className="w-full gap-2" onClick={() => { setError(null); setAbierto(true) }}>
        <CalendarSync className="h-4 w-4" />
        Hacer otro día hoy {hoyLabel}
      </Button>

      <Modal open={abierto} onClose={() => setAbierto(false)} title={`Traer al ${hoyLabel}`} className="max-h-[90vh] overflow-y-auto">
        <p className="mb-3 text-xs text-slate-500">
          <b>Mover</b> lo saca de su día. <b>Copiar</b> lo deja también donde estaba.
          {yaTieneEjercicios && ` Lo que hay el ${hoyLabel} se quita de la rutina; lo ya anotado queda en el historial.`}
          {seRepite && ' Tu rutina repite una sola semana, así que el cambio queda para las próximas.'}
        </p>
        <ul className="space-y-2">
          {dias.map((d) => (
            <li key={d.id} className="rounded-xl p-3 ring-1 ring-slate-100">
              <p className="text-sm font-semibold text-slate-900">
                {DIAS_LABELS[d.dia]}{d.nombre ? ` · ${d.nombre}` : ''}
              </p>
              <p className="mb-2 text-xs text-slate-500">{d.ejercicios} {d.ejercicios === 1 ? 'ejercicio' : 'ejercicios'}</p>
              <div className="grid grid-cols-2 gap-2">
                <Button disabled={pendiente} onClick={() => traer(d.id, 'mover')}>Mover</Button>
                <Button variant="secondary" disabled={pendiente} onClick={() => traer(d.id, 'copiar')}>Copiar</Button>
              </div>
            </li>
          ))}
        </ul>
        {pendiente && <p className="mt-2 text-xs text-slate-500">Guardando…</p>}
        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
      </Modal>
    </>
  )
}
