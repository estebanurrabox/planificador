import type { CargasRutina } from '@/lib/cargas'
import type { FasePlan } from '@/lib/plan-tipos'
import { diasEntre, fechaCorta, sumarDias } from '@/lib/fechas'

interface Punto {
  semana: number
  desde: string
  series: number | null
  rpe: number | null
}

/** Carga prevista para cada semana de una fase, según la rutina activa. */
function puntosDeFase(fase: FasePlan, cargas: CargasRutina, hoy: string): Punto[] {
  const { inicio, semanas, verFuturo } = cargas
  const ultima = semanas.at(-1)
  return Array.from({ length: fase.semanas }, (_, i) => {
    const desde = sumarDias(fase.fecha_inicio, i * 7)
    // Se compara por la mitad de la semana: la fase y la rutina pueden no empezar el mismo día.
    const dias = inicio ? diasEntre(inicio, sumarDias(desde, 3)) : -1
    const oculta = !verFuturo && desde > hoy
    const numero = Math.floor(dias / 7) + 1
    // Pasada la última semana de la rutina, esa se repite.
    const carga = dias < 0 || oculta ? undefined : (semanas.find((s) => s.semana === numero) ?? (ultima && numero > ultima.semana ? ultima : undefined))
    return { semana: i + 1, desde, series: carga?.series ?? null, rpe: carga?.rpe ?? null }
  })
}

function Barras({ titulo, color, maximo, puntos, valor }: {
  titulo: string
  color: string
  maximo: number
  puntos: Punto[]
  valor: (p: Punto) => number | null
}) {
  return (
    <figure>
      <figcaption className="mb-1 text-xs text-slate-500">{titulo}</figcaption>
      <div className="flex items-end gap-1 overflow-x-auto">
        {puntos.map((p) => {
          const v = valor(p)
          return (
            <div key={p.semana} className="flex min-w-5 max-w-12 flex-1 flex-col items-center gap-0.5" title={`Semana ${p.semana} (${fechaCorta(p.desde)})`}>
              <span className="text-[9px] font-semibold text-slate-900">{v === null ? '' : v.toLocaleString('es-CL')}</span>
              <div className="flex h-16 w-full items-end">
                <div
                  className={`w-full rounded-t-sm ${v === null ? 'bg-slate-100' : color}`}
                  style={{ height: v === null || maximo === 0 ? '3px' : `${(v / maximo) * 100}%` }}
                />
              </div>
              <span className="text-[9px] text-slate-400">S{p.semana}</span>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

export function GraficaFase({ fase, cargas, hoy }: { fase: FasePlan; cargas: CargasRutina; hoy: string }) {
  const puntos = puntosDeFase(fase, cargas, hoy)
  if (puntos.every((p) => p.series === null)) return null
  // Misma escala en todas las fases, para poder compararlas.
  const maxSeries = Math.max(...cargas.semanas.map((s) => s.series))

  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <Barras titulo="Volumen (series)" color="bg-blue-500" maximo={maxSeries} puntos={puntos} valor={(p) => p.series} />
      {puntos.some((p) => p.rpe !== null) && (
        <Barras titulo="Intensidad (RPE)" color="bg-orange-500" maximo={10} puntos={puntos} valor={(p) => p.rpe} />
      )}
    </div>
  )
}
