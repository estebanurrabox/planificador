import { TIPOS_FASE, type FasePlan } from '@/lib/plan-tipos'
import { diasEntre, fechaCorta, sumarDias } from '@/lib/fechas'
import type { CargasRutina } from '@/lib/cargas'
import { GraficaFase } from './GraficaFase'

const finDeFase = (f: FasePlan) => sumarDias(f.fecha_inicio, f.semanas * 7 - 1)

interface Props {
  /** Con la rutina activa, cada fase muestra sus gráficas. */
  cargas?: CargasRutina | null
  fases: FasePlan[]
  hoy: string
  /** Botones de cada fase (solo para el profe). */
  acciones?: (fase: FasePlan) => React.ReactNode
}

export function PlanTimeline({ fases, hoy, acciones, cargas }: Props) {
  if (fases.length === 0) return null

  // Una celda por semana, desde la primera fase hasta el final de la última.
  const inicio = fases[0].fecha_inicio
  const fin = fases.map(finDeFase).sort().at(-1) as string
  const total = Math.min(Math.ceil((diasEntre(inicio, fin) + 1) / 7), 260)
  const celdas = Array.from({ length: total }, (_, i) => {
    const desde = sumarDias(inicio, i * 7)
    return {
      desde,
      fase: fases.find((f) => desde >= f.fecha_inicio && desde <= finDeFase(f)),
      actual: hoy >= desde && hoy <= sumarDias(desde, 6),
    }
  })

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-100">
        <p className="mb-3 text-xs text-slate-500">{total} semanas · cada bloque es una semana, la marcada es la actual</p>
        <div className="flex flex-wrap gap-1">
          {celdas.map((c, i) => (
            <span
              key={c.desde}
              title={`Semana ${i + 1} (${fechaCorta(c.desde)})${c.fase ? ` · ${c.fase.nombre}` : ''}`}
              className={`flex h-8 w-8 items-center justify-center rounded-md text-[10px] font-bold ${
                c.fase ? `${TIPOS_FASE[c.fase.tipo].color} text-white` : 'bg-slate-100 text-slate-400'
              } ${c.actual ? 'ring-2 ring-slate-900' : ''}`}
            >
              {i + 1}
            </span>
          ))}
        </div>
      </div>

      <ol className="space-y-2">
        {fases.map((f) => {
          const enCurso = hoy >= f.fecha_inicio && hoy <= finDeFase(f)
          return (
            <li key={f.id} className={`rounded-2xl bg-white p-4 ring-1 ${enCurso ? 'ring-blue-500' : 'ring-slate-100'}`}>
              <div className="flex items-start gap-3">
                <span className={`mt-1 h-10 w-1.5 shrink-0 rounded-full ${TIPOS_FASE[f.tipo].color}`} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {f.nombre}
                    {enCurso && <span className="ml-2 rounded-full bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-400">En curso</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {TIPOS_FASE[f.tipo].label} · {fechaCorta(f.fecha_inicio)} – {fechaCorta(finDeFase(f))} · {f.semanas} {f.semanas === 1 ? 'semana' : 'semanas'}
                  </p>
                  {f.objetivo && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{f.objetivo}</p>}
                  {cargas && <GraficaFase fase={f} cargas={cargas} hoy={hoy} />}
                </div>
                {acciones?.(f)}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
