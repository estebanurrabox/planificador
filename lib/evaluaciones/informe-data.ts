import type { DatosEvaluacion, Profile } from '@/lib/types/database'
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
  sugerirHojaDeRuta,
  sugerirMensajeCoach,
  sugerirPrioridades,
  type Clasificacion,
  type FilaComparacion,
  type ZonaFc,
} from '@/lib/evaluaciones/calculos'

export interface FilaMedicion {
  label: string
  valor: string
  clasif: Clasificacion | null
}

export interface InformeData {
  nombreAlumno: string
  fechaEvaluacion: string
  fechaEvaluacionFormateada: string
  coach: string
  edadSexo: string
  objetivos: string
  screening: string
  mediciones: FilaMedicion[]
  noRegistrado: string[]
  movimiento: { patron: string; estado: string; observaciones: string }[]
  fuerza: { patron: string; ejercicio: string; pesoKg: string; repsOTiempo: string; rpe: string; observaciones: string }[]
  cardioEtapas: { etapa: string; tiempo: string; velocidad: string; inclinacion: string; fc: string; rpe: string }[]
  cardioResumen: string
  zonas: ZonaFc[]
  comparacion: FilaComparacion[]
  comparacionEtiquetaAnterior: string | null
  inconsistencias: string[]
  prioridades: string[]
  hojaDeRuta: { base: string; desarrollo: string; consolidacion: string; cardio: string }
  mensajeCoach: string
  proximaReevaluacion: string
}

function fmtFecha(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number)
  if (!y) return fecha
  return new Date(y, (m ?? 1) - 1, d ?? 1).toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' })
}

export function construirInforme(
  actual: { etiqueta: string; fecha: string; coach: string | null; datos: DatosEvaluacion },
  alumno: Pick<Profile, 'nombre' | 'apellido'>,
  anterior: { etiqueta: string; datos: DatosEvaluacion } | null
): InformeData {
  const { resumen, movimiento, fuerza, cardio } = actual.datos
  const imc = resumen.imc ?? calcularImc(resumen.peso, resumen.talla)
  const fcMaxEst = fcMaxEstimada(resumen.edad)
  const pico = picoTest(cardio, resumen.fcMax)
  const rec1Valor = recuperacion1Min(pico, resumen.rec1)
  const zonas = zonasFc(fcMaxEst)

  const mediciones: FilaMedicion[] = []
  const noRegistrado: string[] = []

  const push = (label: string, valor: number | null, sufijo: string, clasif: Clasificacion | null) => {
    if (valor == null) {
      noRegistrado.push(label)
      return
    }
    mediciones.push({ label, valor: `${valor}${sufijo}`, clasif })
  }

  push('Peso', resumen.peso, ' kg', null)
  push('Talla', resumen.talla, ' cm', null)
  push('IMC', imc != null ? Number(imc.toFixed(1)) : null, '', clasificarImc(imc))
  push('% Grasa', resumen.grasa, '%', clasificarGrasa(resumen.grasa, resumen.sexo, resumen.edad))
  push('% Músculo', resumen.musculo, '%', null)
  push('FC reposo', resumen.fcReposo, ' lpm', clasificarFcReposo(resumen.fcReposo))
  if (resumen.presion) {
    mediciones.push({ label: 'Presión arterial', valor: resumen.presion, clasif: clasificarPresion(resumen.presion) })
  } else {
    noRegistrado.push('Presión arterial')
  }

  const anteriorComparable = anterior
    ? { etiqueta: anterior.etiqueta, filas: compararEvaluaciones(anterior.datos, actual.datos) }
    : null

  const config = actual.datos.informeConfig

  return {
    nombreAlumno: [alumno.nombre, alumno.apellido].filter(Boolean).join(' '),
    fechaEvaluacion: actual.fecha,
    fechaEvaluacionFormateada: fmtFecha(actual.fecha),
    coach: actual.coach ?? resumen.coach ?? '—',
    edadSexo: `${resumen.edad ?? '—'} años${resumen.sexo ? ` · ${resumen.sexo === 'M' ? 'Masculino' : 'Femenino'}` : ''}`,
    objetivos: resumen.objetivosChecks.join(', ') || resumen.objetivoTexto || 'No especificado',
    screening: resumen.screening ?? 'Sin observaciones',
    mediciones,
    noRegistrado,
    movimiento: movimiento.map((m) => ({
      patron: m.patron,
      estado: m.estado ?? 'Sin evaluar',
      observaciones: m.observaciones ?? '',
    })),
    fuerza: fuerza.map((f) => ({
      patron: f.patron,
      ejercicio: f.ejercicio ?? '—',
      pesoKg: f.pesoKg != null ? `${f.pesoKg} kg` : '—',
      repsOTiempo: f.repsOTiempo ?? '—',
      rpe: f.rpe != null ? `${f.rpe}/10` : '—',
      observaciones: f.observaciones ?? '',
    })),
    cardioEtapas: cardio.map((c) => ({
      etapa: c.etapa,
      tiempo: c.tiempo ?? '—',
      velocidad: c.velocidadKmH != null ? `${c.velocidadKmH} km/h` : '—',
      inclinacion: c.inclinacionPct != null ? `${c.inclinacionPct}%` : '—',
      fc: c.fcBpm != null ? `${c.fcBpm} bpm` : '—',
      rpe: c.rpe != null ? `${c.rpe}/10` : '—',
    })),
    cardioResumen: [
      resumen.tiempoTotal ? `Tiempo total: ${resumen.tiempoTotal}` : null,
      resumen.rpeFinal != null ? `RPE final: ${resumen.rpeFinal}/10` : null,
      pico != null ? `Pico: ${pico} bpm (${clasificarIntensidadPico(pico, fcMaxEst)?.label ?? '—'})` : null,
      rec1Valor != null ? `Recuperación 1 min: ${rec1Valor} lpm (${clasificarRecuperacion(rec1Valor)?.label ?? '—'})` : null,
    ].filter(Boolean).join(' · ') || 'Sin datos de resumen.',
    zonas,
    comparacion: anteriorComparable?.filas ?? [],
    comparacionEtiquetaAnterior: anteriorComparable?.etiqueta ?? null,
    inconsistencias: detectarInconsistencias(actual.datos),
    prioridades: config?.prioridades?.length ? config.prioridades : sugerirPrioridades(actual.datos),
    hojaDeRuta: config?.hojaDeRuta ?? sugerirHojaDeRuta(actual.datos),
    mensajeCoach: config?.mensajeCoach ?? sugerirMensajeCoach(actual.datos),
    proximaReevaluacion: fmtFecha(sumarDias(actual.fecha, 84)),
  }
}

function sumarDias(fecha: string, dias: number): string {
  const [y, m, d] = fecha.split('-').map(Number)
  const date = new Date(y, (m ?? 1) - 1, d ?? 1)
  date.setDate(date.getDate() + dias)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
