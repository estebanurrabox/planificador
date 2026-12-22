import { createClient } from '@/lib/supabase/server'
import { getHoyChile, getSemanaActualPorFecha } from '@/lib/utils'
import { sumarDias } from '@/lib/fechas'
import { VISIBILIDAD_COMPLETA, type Visibilidad } from '@/lib/visibilidad-opciones'

export interface CargaSemana {
  semana: number
  /** Primer día de la semana; null si la rutina no tiene fecha de inicio. */
  desde: string | null
  dias: number
  series: number
  repeticiones: number
  /** Suma de series × repeticiones × peso, solo de los ejercicios con peso. */
  kilos: number | null
  /** RPE objetivo promedio, ponderado por series. */
  rpe: number | null
  minutosCardio: number
}

export interface CargasRutina {
  nombre: string
  semanas: CargaSemana[]
  semanaActual: number | null
  /** Fecha de inicio de la rutina. */
  inicio: string | null
  /** Falso si quien mira no puede ver semanas que aún no llegan. */
  verFuturo: boolean
}

interface EjercicioFila {
  series: number | null
  repeticiones: string | null
  peso_objetivo: number | null
  rpe_objetivo: number | null
  modalidad: string | null
  duracion_segundos: number | null
  duracion_total_segundos: number | null
}

interface RutinaFila {
  nombre: string
  fecha_inicio: string | null
  dias: { semana_numero: number | null; es_descanso: boolean; ejercicios: EjercicioFila[] | null }[] | null
}

/** "10" → 10, "8-10" y "10 a 12" → el promedio, "AMRAP" → null. */
function leerRepeticiones(texto: string | null): number | null {
  const rango = texto?.match(/^\s*(\d+)\s*(?:-|–|a)\s*(\d+)/i)
  if (rango) return (Number(rango[1]) + Number(rango[2])) / 2
  const numero = texto?.match(/^\s*(\d+)/)
  return numero ? Number(numero[1]) : null
}

function sumarSemana(semana: number, desde: string | null, dias: NonNullable<RutinaFila['dias']>, v: Visibilidad): CargaSemana {
  let series = 0, repeticiones = 0, kilos = 0, conPeso = 0, rpeTotal = 0, rpeSeries = 0, segundosCardio = 0, diasEntreno = 0

  for (const dia of dias) {
    if (dia.es_descanso || !dia.ejercicios?.length) continue
    diasEntreno++
    for (const e of dia.ejercicios) {
      if (e.modalidad === 'cardio') {
        segundosCardio += e.duracion_total_segundos ?? e.duracion_segundos ?? 0
        continue
      }
      const s = e.series ?? 0
      series += s
      if (e.rpe_objetivo) {
        rpeTotal += e.rpe_objetivo * s
        rpeSeries += s
      }
      // Los ejercicios por tiempo no suman repeticiones ni kilos.
      const reps = e.duracion_segundos ? null : leerRepeticiones(e.repeticiones)
      if (reps === null) continue
      repeticiones += s * reps
      if (e.peso_objetivo) {
        kilos += s * reps * Number(e.peso_objetivo)
        conPeso++
      }
    }
  }

  return {
    semana,
    desde,
    dias: diasEntreno,
    series,
    repeticiones: Math.round(repeticiones),
    kilos: v.ver_pesos && conPeso > 0 ? Math.round(kilos) : null,
    rpe: v.ver_rpe && rpeSeries > 0 ? Math.round((rpeTotal / rpeSeries) * 10) / 10 : null,
    minutosCardio: Math.round(segundosCardio / 60),
  }
}

/** Cargas por semana de la rutina activa. Con `visibilidad` se recorta lo que el alumno no ve. */
export async function getCargas(alumnoId: string, visibilidad: Visibilidad = VISIBILIDAD_COMPLETA): Promise<CargasRutina | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('rutinas')
    .select(`
      nombre, fecha_inicio,
      dias:rutina_dias(
        semana_numero, es_descanso,
        ejercicios:rutina_ejercicios(series, repeticiones, peso_objetivo, rpe_objetivo, modalidad, duracion_segundos, duracion_total_segundos)
      )
    `)
    .eq('alumno_id', alumnoId)
    .eq('activa', true)
    .maybeSingle()

  if (error) throw new Error('No se pudo leer la rutina.')
  const rutina = data as unknown as RutinaFila | null
  if (!rutina?.dias?.length) return null

  const inicio = rutina.fecha_inicio
  const hoy = getHoyChile()
  const numeros = [...new Set(rutina.dias.map((d) => d.semana_numero ?? 1))].sort((a, b) => a - b)
  const actual = inicio && inicio <= hoy ? getSemanaActualPorFecha(inicio, hoy, numeros.at(-1)) : null
  // Pasada la última semana, esa se sigue repitiendo: se muestra con las fechas de ahora.
  const ultima = numeros.at(-1) as number
  const corrida = inicio && inicio <= hoy ? getSemanaActualPorFecha(inicio, hoy) : 0
  const tope = visibilidad.ver_semanas_futuras || !inicio ? Infinity : (actual ?? 0)

  return {
    nombre: rutina.nombre,
    semanaActual: actual,
    inicio,
    verFuturo: visibilidad.ver_semanas_futuras,
    semanas: numeros
      .filter((n) => n <= tope)
      .map((n) =>
        sumarSemana(
          n,
          inicio ? sumarDias(inicio, ((n === ultima && corrida > n ? corrida : n) - 1) * 7) : null,
          rutina.dias!.filter((d) => (d.semana_numero ?? 1) === n),
          visibilidad,
        ),
      ),
  }
}
