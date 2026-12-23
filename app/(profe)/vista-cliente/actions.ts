'use server'

import { revalidatePath } from 'next/cache'
import { requireProfe } from '@/lib/auth/require-profe'
import { DIAS_SEMANA } from '@/lib/utils'
import { quitarSinPerderHistorial } from '@/lib/rutina/archivo'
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
 * El día de destino se reemplaza: lo que tenía sale de la rutina, conservando lo ya anotado.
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
  // Se anotan antes de agregar nada, para quitar solo lo que ya estaba.
  const reemplazados = (existente?.ejercicios ?? []).map((e) => String(e.id))

  // El nombre y el calentamiento viajan con el día.
  const datosDia = { es_descanso: false, nombre: origen.nombre, calentamiento_id: origen.calentamiento_id }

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

  const ordenados = [...origen.ejercicios].sort((a, b) => Number(a.orden) - Number(b.orden))

  if (modo === 'copiar') {
    const copias = ordenados.map((e, i) => {
      // Todas las columnas (series, pesos, cardio…) menos las propias de la fila.
      const copia: Record<string, unknown> = { ...e, dia_id: destinoId, orden: i }
      delete copia.id
      delete copia.created_at
      return copia
    })
    const { error } = await (supabase.from('rutina_ejercicios') as any).insert(copias)
    if (error) return { error: 'No se pudieron copiar los ejercicios.' }
  } else {
    for (const [i, e] of ordenados.entries()) {
      const { error } = await (supabase.from('rutina_ejercicios') as any)
        .update({ dia_id: destinoId, orden: i })
        .eq('id', e.id)
      if (error) return { error: 'No se pudieron mover todos los ejercicios. Revisa la rutina.' }
    }
    // El día de origen queda como descanso, sin nombre ni calentamiento.
    const { error } = await (supabase.from('rutina_dias') as any)
      .update({ es_descanso: true, nombre: null, calentamiento_id: null })
      .eq('id', origen.id)
    if (error) return { error: 'Se movieron los ejercicios, pero no se pudo vaciar el día de origen.' }
  }

  // Al final: si algo de arriba falla, el día conserva lo que tenía.
  if (!(await quitarSinPerderHistorial(supabase, alumnoId, reemplazados))) {
    return { error: 'Se trajo el día, pero no se pudo quitar lo anterior. Revisa la rutina.' }
  }

  revalidatePath('/vista-cliente')
  revalidatePath(`/rutinas/${alumnoId}`)
  return {}
}
