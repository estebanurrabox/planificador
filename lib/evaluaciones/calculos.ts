import type { CardioEtapa, DatosEvaluacion } from '@/lib/types/database'

export type Semaforo = 'verde' | 'ambar' | 'rojo' | 'neutro'

export interface Clasificacion {
  label: string
  color: Semaforo
  nota?: string
}

// ── IMC ─────────────────────────────────────────────────────────────────────

export function calcularImc(pesoKg: number | null, tallaCm: number | null): number | null {
  if (!pesoKg || !tallaCm) return null
  const tallaM = tallaCm / 100
  if (tallaM <= 0) return null
  return pesoKg / (tallaM * tallaM)
}

export function clasificarImc(imc: number | null): Clasificacion | null {
  if (imc == null) return null
  if (imc < 18.5) return { label: 'Bajo peso', color: 'ambar' }
  if (imc < 25) return { label: 'Normal', color: 'verde' }
  if (imc < 30) return { label: 'Sobrepeso', color: 'ambar' }
  return { label: 'Obesidad', color: 'rojo' }
}

// ── % Grasa corporal ─────────────────────────────────────────────────────────

const LIMITES_GRASA = {
  M: [6, 14, 18, 25],
  F: [14, 21, 25, 32],
} as const

export function clasificarGrasa(
  grasa: number | null,
  sexo: 'M' | 'F' | null,
  edad: number | null
): Clasificacion | null {
  if (grasa == null || !sexo) return null
  const [esencial, atletico, fitness, promedio] = LIMITES_GRASA[sexo]
  const nota = edad != null && edad < 18 ? 'Rangos de referencia para adultos.' : undefined

  if (grasa < esencial) return { label: 'Muy bajo', color: 'ambar', nota }
  if (grasa < atletico) return { label: 'Atlético', color: 'verde', nota }
  if (grasa < fitness) return { label: 'Fitness', color: 'verde', nota }
  if (grasa < promedio) return { label: 'Promedio', color: 'ambar', nota }
  return { label: 'Elevado', color: 'rojo', nota }
}

// ── Frecuencia cardíaca ──────────────────────────────────────────────────────

export function fcMaxEstimada(edad: number | null): number | null {
  if (edad == null) return null
  return Math.round(208 - 0.7 * edad)
}

export interface ZonaFc {
  zona: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5'
  desde: number
  hasta: number
  destacada: boolean
}

export function zonasFc(fcMaxEst: number | null): ZonaFc[] {
  if (fcMaxEst == null) return []
  const rangos: [ZonaFc['zona'], number, number][] = [
    ['Z1', 0.5, 0.6],
    ['Z2', 0.6, 0.7],
    ['Z3', 0.7, 0.8],
    ['Z4', 0.8, 0.9],
    ['Z5', 0.9, 1.0],
  ]
  return rangos.map(([zona, min, max]) => ({
    zona,
    desde: Math.round(fcMaxEst * min),
    hasta: Math.round(fcMaxEst * max),
    destacada: zona === 'Z2',
  }))
}

export function picoTest(cardio: CardioEtapa[], fcMaxFicha: number | null): number | null {
  if (fcMaxFicha != null) return fcMaxFicha
  const valores = cardio.map((e) => e.fcBpm).filter((v): v is number => v != null)
  if (valores.length === 0) return null
  return Math.max(...valores)
}

export function clasificarIntensidadPico(pico: number | null, fcMaxEst: number | null): Clasificacion | null {
  if (pico == null || fcMaxEst == null || fcMaxEst === 0) return null
  const pct = pico / fcMaxEst
  if (pct < 0.7) return { label: 'Moderado', color: 'verde' }
  if (pct < 0.85) return { label: 'Alto', color: 'ambar' }
  return { label: 'Muy alto para test submáximo', color: 'rojo' }
}

export function recuperacion1Min(pico: number | null, rec1: number | null): number | null {
  if (pico == null || rec1 == null) return null
  return pico - rec1
}

export function clasificarRecuperacion(valor: number | null): Clasificacion | null {
  if (valor == null) return null
  if (valor <= 12) return { label: 'Baja', color: 'rojo' }
  if (valor < 25) return { label: 'Adecuada', color: 'ambar' }
  return { label: 'Buena', color: 'verde' }
}

export function clasificarFcReposo(fcReposo: number | null): Clasificacion | null {
  if (fcReposo == null) return null
  if (fcReposo < 60) return { label: 'Óptima', color: 'verde' }
  if (fcReposo <= 80) return { label: 'Normal', color: 'verde' }
  if (fcReposo <= 100) return { label: 'Elevada', color: 'ambar' }
  return { label: 'Alta', color: 'rojo' }
}

export function parsearPresion(presion: string | null): { sistolica: number; diastolica: number } | null {
  if (!presion) return null
  const match = presion.match(/(\d+)\s*\/\s*(\d+)/)
  if (!match) return null
  return { sistolica: Number(match[1]), diastolica: Number(match[2]) }
}

export function clasificarPresion(presion: string | null): Clasificacion | null {
  const parsed = parsearPresion(presion)
  if (!parsed) return null
  const { sistolica, diastolica } = parsed
  if (sistolica >= 140 || diastolica >= 90) return { label: 'HTA etapa 2', color: 'rojo' }
  if (sistolica >= 130 || diastolica >= 80) return { label: 'HTA etapa 1', color: 'ambar' }
  if (sistolica >= 120) return { label: 'Elevada', color: 'ambar' }
  return { label: 'Normal', color: 'verde' }
}

// ── Inconsistencias ──────────────────────────────────────────────────────────

export function detectarInconsistencias(datos: DatosEvaluacion): string[] {
  const avisos: string[] = []
  const { fcMax } = datos.resumen
  if (fcMax != null) {
    const maxEnEtapas = Math.max(
      0,
      ...datos.cardio.map((e) => e.fcBpm).filter((v): v is number => v != null)
    )
    if (maxEnEtapas > fcMax) {
      avisos.push(
        `La FC máx. de la ficha (${fcMax}) es menor que una FC registrada en las etapas del test (${maxEnEtapas}).`
      )
    }
  }
  return avisos
}

// ── Prioridades sugeridas ───────────────────────────────────────────────────

export function sugerirPrioridades(datos: DatosEvaluacion): string[] {
  const prioridades: string[] = []
  const { resumen, movimiento, fuerza } = datos

  if (resumen.dolor && resumen.dolor.trim()) {
    prioridades.push('Entrenar sin dolor: priorizar variantes libres de molestia antes de progresar cargas.')
  }

  const conLimitacion = movimiento.filter((m) => m.estado === 'Limitación')
  if (conLimitacion.length > 0) {
    prioridades.push(
      `Corregir antes de cargar: patrón(es) en Limitación (${conLimitacion.map((m) => m.patron).join(', ')}).`
    )
  }

  const conAjuste = movimiento.filter((m) => m.estado === 'Ajuste')
  if (prioridades.length < 3 && conAjuste.length > 0) {
    prioridades.push(
      `Pulir técnica en patrón(es) con Ajuste (${conAjuste.map((m) => m.patron).join(', ')}).`
    )
  }

  const grasaClasif = clasificarGrasa(resumen.grasa, resumen.sexo, resumen.edad)
  if (
    prioridades.length < 3 &&
    (resumen.objetivosChecks.includes('Pérdida grasa') || grasaClasif?.label === 'Elevado')
  ) {
    prioridades.push('Reducir grasa corporal manteniendo la masa muscular.')
  }

  if (prioridades.length < 3 && resumen.objetivosChecks.includes('Hipertrofia')) {
    prioridades.push('Volumen progresivo con registro sistemático de cargas.')
  }

  const pico = picoTest(datos.cardio, resumen.fcMax)
  const fcMaxEst = fcMaxEstimada(resumen.edad)
  const intensidad = clasificarIntensidadPico(pico, fcMaxEst)
  if (prioridades.length < 3 && (resumen.objetivosChecks.includes('Cardio') || intensidad?.color === 'rojo')) {
    prioridades.push('Construir base aeróbica trabajando predominantemente en Zona 2.')
  }

  const rpesAltos = fuerza.filter((f) => f.rpe != null && f.rpe >= 8).length
  if (prioridades.length < 3 && rpesAltos >= 2) {
    prioridades.push('Desarrollar base de fuerza general antes de intensificar (varios tests con RPE ≥ 8).')
  }

  return prioridades.slice(0, 3)
}

// ── Comparación entre evaluaciones ──────────────────────────────────────────

export interface FilaComparacion {
  metrica: string
  antes: string
  ahora: string
  cambio: string
  color: Semaforo
  nota?: string
}

function fmt(n: number | null, sufijo = ''): string {
  return n == null ? '—' : `${n}${sufijo}`
}

export function compararEvaluaciones(
  anterior: DatosEvaluacion,
  actual: DatosEvaluacion
): FilaComparacion[] {
  const filas: FilaComparacion[] = []
  const a = anterior.resumen
  const b = actual.resumen

  const numerica = (
    metrica: string,
    valorAntes: number | null,
    valorAhora: number | null,
    sufijo: string,
    menorEsMejor: boolean
  ) => {
    if (valorAntes == null && valorAhora == null) return
    let cambio = '—'
    let color: Semaforo = 'neutro'
    if (valorAntes != null && valorAhora != null) {
      const delta = valorAhora - valorAntes
      const signo = delta > 0 ? '+' : ''
      cambio = `${signo}${delta.toFixed(1)}${sufijo}`
      if (Math.abs(delta) < 0.01) color = 'neutro'
      else color = (delta < 0) === menorEsMejor ? 'verde' : 'rojo'
    }
    filas.push({
      metrica,
      antes: fmt(valorAntes, sufijo),
      ahora: fmt(valorAhora, sufijo),
      cambio,
      color,
    })
  }

  numerica('Peso', a.peso, b.peso, ' kg', false)
  numerica('% Grasa', a.grasa, b.grasa, '%', true)
  numerica('% Músculo', a.musculo, b.musculo, '%', false)
  numerica('FC reposo', a.fcReposo, b.fcReposo, ' lpm', true)

  const picoAntes = picoTest(anterior.cardio, a.fcMax)
  const picoAhora = picoTest(actual.cardio, b.fcMax)
  const recAntes = recuperacion1Min(picoAntes, a.rec1)
  const recAhora = recuperacion1Min(picoAhora, b.rec1)
  numerica('Recuperación 1 min (lpm)', recAntes, recAhora, '', false)

  if (anterior.cardio.length !== actual.cardio.length) {
    filas.push({
      metrica: 'Capacidad cardiovascular',
      antes: `${anterior.cardio.length} etapas`,
      ahora: `${actual.cardio.length} etapas`,
      cambio: '—',
      color: 'neutro',
      nota: 'Los protocolos de cardio no son directamente comparables (distinta cantidad de etapas).',
    })
  }

  return filas
}

// ── Hoja de ruta sugerida ────────────────────────────────────────────────────

export function sugerirHojaDeRuta(datos: DatosEvaluacion) {
  return {
    base: 'Semanas 1-4: técnica, tolerancia al volumen y progresiones controladas en los patrones principales.',
    desarrollo: 'Semanas 5-8: incremento progresivo de carga/intensidad sobre la base construida.',
    consolidacion: 'Semanas 9-12: consolidar los nuevos niveles de fuerza/capacidad y preparar la reevaluación.',
    cardio: datos.resumen.objetivosChecks.includes('Cardio')
      ? 'En paralelo: 2-3 sesiones semanales de base aeróbica en Zona 2, sumando 1 sesión de mayor intensidad desde la semana 5.'
      : 'En paralelo: 1-2 sesiones semanales de base aeróbica en Zona 2 como complemento.',
  }
}

export function sugerirMensajeCoach(datos: DatosEvaluacion): string {
  const nombre = datos.resumen.nombre?.split(' ')[0] ?? 'Hola'
  return `${nombre}, esta evaluación es el punto de partida de tu próximo ciclo. Vamos a trabajar con constancia sobre las prioridades definidas, registrando cada sesión para medir tu progreso real en la próxima evaluación.`
}

export function resumenTextoEtapa(etapa: CardioEtapa): string {
  const partes: string[] = []
  if (etapa.velocidadKmH != null) partes.push(`${etapa.velocidadKmH} km/h`)
  if (etapa.inclinacionPct != null) partes.push(`${etapa.inclinacionPct}% incl.`)
  return partes.join(' · ')
}
