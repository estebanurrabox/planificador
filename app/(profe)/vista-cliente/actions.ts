'use server'

import { revalidatePath } from 'next/cache'
import { requireProfe } from '@/lib/auth/require-profe'
import { DIAS_SEMANA } from '@/lib/utils'
import type { DiaSemana } from '@/lib/types/database'

export type ModoTraer = 'mover' | 'copiar'

interface DiaFila {
  id: string
  dia_semana: DiaSemana
  semana_numero: number
  nombre: string | null
  calentamiento_id: string | null
  ejercicios: Record<string, unknown>[]
}

/**
 * Lleva los ejercicios de un día de la rutina a otro de la misma semana.
 * "Mover" solo cambia de día las filas (mismo id), para no perder el historial registrado.
 * Si el destino ya tiene ejercicios, los nuevos se agregan al final: nunca se borra ninguno.
 */
export async function traerDia(
  alumnoId: string,
  origenId: string,
  destino: DiaSemana,
  modo: ModoTraer,
): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireProfe()
  if (authError) return { error: authError }
  if (!DIAS_SEMANA.includes(destino) || (modo !== 'mover' && modo !== 'copiar')) return { error: 'Opción no válida.' }

  const { data } = await supabase
    .from('rutinas')
    .select('id, dias:rutina_dias(id, dia_semana, semana_numero, nombre, calentamiento_id, ejercicios:rutina_ejercicios(*))')
    .eq('alumno_id', alumnoId)
    .eq('activa', true)
    .maybeSingle()
  const rutina = data as unknown as { id: string; dias: DiaFila[] } | null
  const origen = rutina?.dias.find((d) => d.id === origenId)
  if (!rutina || !origen?.ejercicios.length) return { error: 'Ese día ya no tiene ejercicios. Recarga la página.' }
  if (origen.dia_semana === destino) return { error: 'Es el mismo día.' }

  const existente = rutina.dias.find((d) => d.dia_semana === destino && d.semana_numero === origen.semana_numero)
  const destinoVacio = !existente?.ejercicios.length

  // El nombre y el calentamiento viajan con el día, salvo que el destino ya tenga ejercicios.
  const datosDia = destinoVacio
    ? { es_descanso: false, nombre: origen.nombre, calentamiento_id: origen.calentamiento_id }
    : { es_descanso: false }

  let destinoId = existente?.id
  if (destinoId) {
    const { error } = await (supabase.from('rutina_dias') as any).update(datosDia).eq('id', destinoId)
    if (error) return { error: 'No se pudo preparar el día.' }
  } else {
    const { data: nuevo, error } = await (supabase.from('rutina_dias') as any)
      .insert({ rutina_id: rutina.id, dia_semana: destino, semana_numero: origen.semana_numero, orden: 0, ...datosDia })
      .select('id')
      .single()
    if (error || !nuevo) return { error: 'No se pudo crear el día.' }
    destinoId = (nuevo as { id: string }).id
  }

  const base = Math.max(-1, ...(existente?.ejercicios ?? []).map((e) => Number(e.orden))) + 1
  const ordenados = [...origen.ejercicios].sort((a, b) => Number(a.orden) - Number(b.orden))

  if (modo === 'copiar') {
    const copias = ordenados.map((e, i) => {
      // Todas las columnas (series, pesos, cardio…) menos las propias de la fila.
      const copia: Record<string, unknown> = { ...e, dia_id: destinoId, orden: base + i }
      delete copia.id
      delete copia.created_at
      return copia
    })
    const { error } = await (supabase.from('rutina_ejercicios') as any).insert(copias)
    if (error) return { error: 'No se pudieron copiar los ejercicios.' }
  } else {
    for (const [i, e] of ordenados.entries()) {
      const { error } = await (supabase.from('rutina_ejercicios') as any)
        .update({ dia_id: destinoId, orden: base + i })
        .eq('id', e.id)
      if (error) return { error: 'No se pudieron mover todos los ejercicios. Revisa la rutina.' }
    }
    // El día de origen queda como descanso, sin nombre ni calentamiento.
    const { error } = await (supabase.from('rutina_dias') as any)
      .update({ es_descanso: true, nombre: null, calentamiento_id: null })
      .eq('id', origen.id)
    if (error) return { error: 'Se movieron los ejercicios, pero no se pudo vaciar el día de origen.' }
  }

  revalidatePath('/vista-cliente')
  revalidatePath(`/rutinas/${alumnoId}`)
  return {}
}
