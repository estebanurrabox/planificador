import type { CargaSemana, CargasRutina } from '@/lib/cargas'
import type { FasePlan } from '@/lib/plan-tipos'
import { TIPOS_FASE } from '@/lib/plan-tipos'
import { fechaCorta, sumarDias } from '@/lib/fechas'

const numero = (n: number) => n.toLocaleString('es-CL')

function Barra({ label, valor, maximo, texto, color }: { label: string; valor: number; maximo: number; texto: string; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-xs text-slate-500">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${maximo > 0 ? (valor / maximo) * 100 : 0}%` }} />
      </div>
      <span className="w-20 shrink-0 text-right text-xs font-semibold text-slate-900">{texto}</span>
    </div>
  )
}

function faseDe(semana: CargaSemana, fases: FasePlan[]) {
  const { desde } = semana
  if (!desde) return undefined
  return fases.find((f) => desde >= f.fecha_inicio && desde <= sumarDias(f.fecha_inicio, f.semanas * 7 - 1))
}

export function CargasSemanales({ cargas, fases }: { cargas: CargasRutina; fases: FasePlan[] }) {
  const { semanas, semanaActual } = cargas
  if (semanas.length === 0) {
    return <p className="rounded-2xl bg-white px-6 py-8 text-center text-sm text-slate-500 ring-1 ring-slate-100">La rutina todavía no comienza.</p>
  }

  const maxSeries = Math.max(...semanas.map((s) => s.series))

  return (
    <section>
      <h2 className="font-semibold text-slate-900">Cargas por semana</h2>
      <p className="mb-3 text-xs text-slate-500">
        {cargas.nombre} · volumen en series e intensidad en RPE de 10
        {semanas.length === 1 && ' · la misma semana se repite'}
      </p>
      <ol className="space-y-2">
        {semanas.map((s) => {
          const fase = faseDe(s, fases)
          const actual = s.semana === semanaActual
          return (
            <li key={s.semana} className={`rounded-2xl bg-white p-4 ring-1 ${actual ? 'ring-blue-500' : 'ring-slate-100'}`}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">Semana {s.semana}</p>
                {s.desde && <p className="text-xs text-slate-500">{fechaCorta(s.desde)} – {fechaCorta(sumarDias(s.desde, 6))}</p>}
                {fase && <span className={`rounded-full px-2 py-0.5 text-xs font-medium text-white ${TIPOS_FASE[fase.tipo].color}`}>{fase.nombre}</span>}
                {actual && <span className="text-xs font-medium text-blue-400">Actual</span>}
              </div>
              <div className="space-y-1.5">
                <Barra label="Volumen" valor={s.series} maximo={maxSeries} texto={`${numero(s.series)} series`} color="bg-blue-500" />
                <Barra label="Intensidad" valor={s.rpe ?? 0} maximo={10} texto={s.rpe === null ? '—' : `RPE ${numero(s.rpe)}`} color="bg-orange-500" />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {[
                  `${s.dias} ${s.dias === 1 ? 'día' : 'días'}`,
                  `${numero(s.repeticiones)} repeticiones`,
                  s.kilos === null ? null : `${numero(s.kilos)} kg en total`,
                  s.minutosCardio > 0 ? `${s.minutosCardio} min de cardio` : null,
                ].filter(Boolean).join(' · ')}
              </p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
