import type { DatosEvaluacion } from '@/lib/types/database'
import {
  calcularImc,
  clasificarImc,
  clasificarGrasa,
  clasificarFcReposo,
  clasificarPresion,
  clasificarRecuperacion,
  clasificarIntensidadPico,
  compararEvaluaciones,
  detectarInconsistencias,
  fcMaxEstimada,
  picoTest,
  recuperacion1Min,
  zonasFc,
  type Clasificacion,
  type Semaforo,
} from '@/lib/evaluaciones/calculos'

interface Props {
  datos: DatosEvaluacion
  anterior: DatosEvaluacion | null
}

const COLOR_DOT: Record<Semaforo, string> = {
  verde: 'bg-emerald-500',
  ambar: 'bg-amber-500',
  rojo: 'bg-red-500',
  neutro: 'bg-slate-300',
}

const COLOR_TEXT: Record<Semaforo, string> = {
  verde: 'text-emerald-700',
  ambar: 'text-amber-700',
  rojo: 'text-red-700',
  neutro: 'text-slate-500',
}

function Badge({ clasif }: { clasif: Clasificacion | null }) {
  if (!clasif) return <span className="text-xs text-slate-400">—</span>
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${COLOR_TEXT[clasif.color]}`}>
      <span className={`h-2 w-2 rounded-full ${COLOR_DOT[clasif.color]}`} />
      {clasif.label}
    </span>
  )
}

export function ResumenPreview({ datos, anterior }: Props) {
  const { resumen, movimiento, fuerza, cardio } = datos
  const imc = resumen.imc ?? calcularImc(resumen.peso, resumen.talla)
  const fcMaxEst = fcMaxEstimada(resumen.edad)
  const pico = picoTest(cardio, resumen.fcMax)
  const rec1Valor = recuperacion1Min(pico, resumen.rec1)
  const zonas = zonasFc(fcMaxEst)
  const inconsistencias = detectarInconsistencias(datos)
  const comparacion = anterior ? compararEvaluaciones(anterior, datos) : []

  return (
    <div className="mb-6 flex flex-col gap-4">
      {inconsistencias.length > 0 && (
        <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
          {inconsistencias.map((a, i) => <p key={i}>⚠️ {a}</p>)}
        </div>
      )}

      {/* Datos del alumno */}
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="mb-3 font-semibold text-slate-900">Datos de la evaluación</h3>
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><p className="text-xs text-slate-400">Alumno</p><p className="text-slate-800">{resumen.nombre ?? '—'}</p></div>
          <div><p className="text-xs text-slate-400">Edad / Sexo</p><p className="text-slate-800">{resumen.edad ?? '—'} / {resumen.sexo ?? '—'}</p></div>
          <div><p className="text-xs text-slate-400">Objetivos</p><p className="text-slate-800">{resumen.objetivosChecks.join(', ') || '—'}</p></div>
          <div><p className="text-xs text-slate-400">Screening</p><p className="text-slate-800">{resumen.screening ?? '—'}</p></div>
          <div><p className="text-xs text-slate-400">Dolor actual</p><p className="text-slate-800">{resumen.dolor ?? 'No registra'}</p></div>
          <div><p className="text-xs text-slate-400">Motivo de fin</p><p className="text-slate-800">{resumen.motivoFin ?? '—'}</p></div>
        </div>
      </div>

      {/* Composición corporal y signos vitales */}
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="mb-3 font-semibold text-slate-900">Composición corporal y signos vitales</h3>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-50">
            <tr><td className="py-1.5 text-slate-500">Peso / Talla</td><td className="py-1.5 text-right">{resumen.peso ?? '—'} kg / {resumen.talla ?? '—'} cm</td><td /></tr>
            <tr><td className="py-1.5 text-slate-500">IMC</td><td className="py-1.5 text-right">{imc != null ? imc.toFixed(1) : '—'}</td><td className="py-1.5 text-right"><Badge clasif={clasificarImc(imc)} /></td></tr>
            <tr><td className="py-1.5 text-slate-500">% Grasa</td><td className="py-1.5 text-right">{resumen.grasa ?? '—'}</td><td className="py-1.5 text-right"><Badge clasif={clasificarGrasa(resumen.grasa, resumen.sexo, resumen.edad)} /></td></tr>
            <tr><td className="py-1.5 text-slate-500">% Músculo</td><td className="py-1.5 text-right">{resumen.musculo ?? 'No registrado'}</td><td /></tr>
            <tr><td className="py-1.5 text-slate-500">FC reposo</td><td className="py-1.5 text-right">{resumen.fcReposo ?? '—'}</td><td className="py-1.5 text-right"><Badge clasif={clasificarFcReposo(resumen.fcReposo)} /></td></tr>
            <tr><td className="py-1.5 text-slate-500">Presión</td><td className="py-1.5 text-right">{resumen.presion ?? '—'}</td><td className="py-1.5 text-right"><Badge clasif={clasificarPresion(resumen.presion)} /></td></tr>
          </tbody>
        </table>
      </div>

      {/* Movimiento */}
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="mb-3 font-semibold text-slate-900">Calidad de movimiento</h3>
        {movimiento.length === 0 ? <p className="text-sm text-slate-400">Sin datos.</p> : (
          <ul className="divide-y divide-slate-50 text-sm">
            {movimiento.map((m, i) => (
              <li key={i} className="flex items-center justify-between py-1.5">
                <span className="text-slate-700">{m.patron}{m.observaciones ? ` — ${m.observaciones}` : ''}</span>
                <Badge clasif={m.estado ? { label: m.estado, color: m.estado === 'Adecuado' ? 'verde' : m.estado === 'Ajuste' ? 'ambar' : 'rojo' } : null} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Fuerza */}
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="mb-3 font-semibold text-slate-900">Fuerza</h3>
        {fuerza.length === 0 ? <p className="text-sm text-slate-400">Sin datos.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-sm">
              <thead><tr className="text-left text-xs text-slate-400"><th className="pb-1">Patrón</th><th>Ejercicio</th><th>Peso</th><th>Reps/Tiempo</th><th>RPE</th></tr></thead>
              <tbody className="divide-y divide-slate-50">
                {fuerza.map((f, i) => (
                  <tr key={i}>
                    <td className="py-1.5 text-slate-700">{f.patron}</td>
                    <td className="py-1.5 text-slate-600">{f.ejercicio ?? '—'}</td>
                    <td className="py-1.5 text-slate-600">{f.pesoKg != null ? `${f.pesoKg} kg` : '—'}</td>
                    <td className="py-1.5 text-slate-600">{f.repsOTiempo ?? '—'}</td>
                    <td className="py-1.5 text-slate-600">{f.rpe ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cardio */}
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h3 className="mb-3 font-semibold text-slate-900">Capacidad cardiovascular</h3>
        {cardio.length === 0 ? <p className="text-sm text-slate-400">Sin datos.</p> : (
          <div className="overflow-x-auto mb-4">
            <table className="w-full min-w-[500px] text-sm">
              <thead><tr className="text-left text-xs text-slate-400"><th className="pb-1">Etapa</th><th>Tiempo</th><th>Vel.</th><th>Incl.</th><th>FC</th><th>RPE</th></tr></thead>
              <tbody className="divide-y divide-slate-50">
                {cardio.map((c, i) => (
                  <tr key={i}>
                    <td className="py-1.5 text-slate-700">{c.etapa}</td>
                    <td className="py-1.5 text-slate-600">{c.tiempo ?? '—'}</td>
                    <td className="py-1.5 text-slate-600">{c.velocidadKmH != null ? `${c.velocidadKmH} km/h` : '—'}</td>
                    <td className="py-1.5 text-slate-600">{c.inclinacionPct != null ? `${c.inclinacionPct}%` : '—'}</td>
                    <td className="py-1.5 text-slate-600">{c.fcBpm ?? '—'}</td>
                    <td className="py-1.5 text-slate-600">{c.rpe ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><p className="text-xs text-slate-400">FC máx. estimada</p><p className="text-slate-800">{fcMaxEst ?? '—'}</p></div>
          <div><p className="text-xs text-slate-400">Pico del test</p><p className="text-slate-800">{pico ?? '—'} <Badge clasif={clasificarIntensidadPico(pico, fcMaxEst)} /></p></div>
          <div><p className="text-xs text-slate-400">Recup. 1 min</p><p className="text-slate-800">{rec1Valor ?? '—'} <Badge clasif={clasificarRecuperacion(rec1Valor)} /></p></div>
          <div><p className="text-xs text-slate-400">RPE final</p><p className="text-slate-800">{resumen.rpeFinal ?? '—'}</p></div>
        </div>
        {zonas.length > 0 && (
          <div className="mt-4 grid grid-cols-5 gap-2">
            {zonas.map((z) => (
              <div key={z.zona} className={`rounded-lg p-2 text-center text-xs ${z.destacada ? 'bg-[#B9805B]/15 ring-1 ring-[#B9805B]/40' : 'bg-slate-50'}`}>
                <p className={`font-semibold ${z.destacada ? 'text-[#B9805B]' : 'text-slate-600'}`}>{z.zona}</p>
                <p className="text-slate-500">{z.desde}-{z.hasta}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Comparación con evaluación anterior */}
      {anterior && comparacion.length > 0 && (
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <h3 className="mb-3 font-semibold text-slate-900">Tu progreso vs evaluación anterior</h3>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-400"><th className="pb-1">Métrica</th><th>Antes</th><th>Ahora</th><th>Cambio</th></tr></thead>
            <tbody className="divide-y divide-slate-50">
              {comparacion.map((f, i) => (
                <tr key={i}>
                  <td className="py-1.5 text-slate-700">{f.metrica}{f.nota ? <span className="block text-xs text-slate-400">{f.nota}</span> : null}</td>
                  <td className="py-1.5 text-slate-600">{f.antes}</td>
                  <td className="py-1.5 text-slate-600">{f.ahora}</td>
                  <td className={`py-1.5 font-medium ${COLOR_TEXT[f.color]}`}>{f.cambio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
