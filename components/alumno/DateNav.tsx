'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'

const DIAS_ES: Record<string, string> = {
  lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', jueves: 'Jueves',
  viernes: 'Viernes', sabado: 'Sábado', domingo: 'Domingo',
}

interface DateNavProps {
  fecha: string   // YYYY-MM-DD
  basePath?: string // ruta con sus parámetros fijos, p. ej. /vista-cliente?alumno=ID
  permitirFuturo?: boolean // el profe puede abrir cualquier día
}

export function DateNav({ fecha, basePath = '/rutina', permitirFuturo = false }: DateNavProps) {
  const router = useRouter()
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date())
  const esHoy = fecha === hoy

  function irA(nueva: string) {
    // El alumno no va más allá de hoy
    if (!nueva || (!permitirFuturo && nueva > hoy)) return
    if (nueva === hoy) {
      router.push(basePath)
    } else {
      router.push(`${basePath}${basePath.includes('?') ? '&' : '?'}fecha=${nueva}`)
    }
  }

  function navegar(dias: number) {
    const d = new Date(fecha + 'T12:00:00')
    d.setDate(d.getDate() + dias)
    irA(d.toISOString().split('T')[0])
  }

  // Formato legible de la fecha
  const [anio, mes, dia] = fecha.split('-').map(Number)
  const dateObj = new Date(anio, mes - 1, dia)
  const fechaLabel = dateObj.toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-100">
      {/* Anterior */}
      <button
        onClick={() => navegar(-1)}
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 active:scale-95 transition-all"
        aria-label="Día anterior"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      {/* Fecha actual: al tocarla se abre el calendario */}
      <div className="flex flex-1 flex-col items-center">
        <label className="relative flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-100 focus-within:ring-2 focus-within:ring-blue-500">
          <CalendarDays className="h-3.5 w-3.5" />
          <span className={esHoy ? 'font-semibold text-blue-600' : ''}>{fechaLabel}</span>
          <input
            type="date"
            value={fecha}
            max={permitirFuturo ? undefined : hoy}
            onChange={(e) => irA(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            aria-label="Elegir día en el calendario"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        {!esHoy && (
          <button type="button" onClick={() => irA(hoy)} className="text-xs font-semibold text-blue-500">
            Volver a hoy
          </button>
        )}
      </div>

      {/* Siguiente */}
      <button
        onClick={() => navegar(1)}
        disabled={esHoy && !permitirFuturo}
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        aria-label="Día siguiente"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  )
}
