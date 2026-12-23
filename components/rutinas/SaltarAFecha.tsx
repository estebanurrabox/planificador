'use client'

import { CalendarDays } from 'lucide-react'
import { DIAS_SEMANA } from '@/lib/utils'
import { diasEntre, sumarDias } from '@/lib/fechas'
import type { DiaSemana } from '@/lib/types/database'

interface Props {
  inicio: string // fecha de inicio de la rutina, YYYY-MM-DD
  semanas: number[]
  semana: number
  dia: DiaSemana
  onElegir: (semana: number, dia: DiaSemana) => void
}

/** Índice 0 = lunes. */
const indiceDe = (fecha: string) => (new Date(fecha + 'T12:00:00Z').getUTCDay() + 6) % 7

export function SaltarAFecha({ inicio, semanas, semana, dia, onElegir }: Props) {
  // La semana N son los 7 días que empiezan (N-1) semanas después del inicio.
  const desdeSemana = sumarDias(inicio, (semana - 1) * 7)
  const fecha = sumarDias(desdeSemana, (DIAS_SEMANA.indexOf(dia) - indiceDe(desdeSemana) + 7) % 7)
  const fin = sumarDias(inicio, Math.max(...semanas) * 7 - 1)
  const texto = new Date(fecha + 'T12:00:00Z').toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  })

  function elegir(nueva: string) {
    if (!nueva) return
    const sem = Math.floor(diasEntre(inicio, nueva) / 7) + 1
    if (!semanas.includes(sem)) {
      window.alert('Esa fecha está fuera de la planificación.')
      return
    }
    onElegir(sem, DIAS_SEMANA[indiceDe(nueva)])
  }

  return (
    <label className="relative flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
      <CalendarDays className="h-4 w-4 text-blue-500" />
      <span>{texto}</span>
      <input
        type="date"
        value={fecha}
        min={inicio}
        max={fin}
        onChange={(e) => elegir(e.target.value)}
        onClick={(e) => e.currentTarget.showPicker?.()}
        aria-label="Elegir día en el calendario"
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  )
}
