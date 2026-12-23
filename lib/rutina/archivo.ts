/**
 * Quitar ejercicios de un día sin perder lo que el alumno anotó en ellos.
 *
 * Borrar una fila de `rutina_ejercicios` borra en cascada sus registros. Por eso los que
 * tienen registros se guardan en una rutina oculta del alumno; el historial los sigue
 * encontrando por su id. Los que no tienen registros sí se borran.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export const RUTINA_ARCHIVO = '__archivo__'

async function diaDeArchivo(supabase: SupabaseClient, alumnoId: string): Promise<string | null> {
  const { data: previa } = await supabase
    .from('rutinas')
    .select('id, dias:rutina_dias(id)')
    .eq('alumno_id', alumnoId)
    .eq('nombre', RUTINA_ARCHIVO)
    .limit(1)
    .maybeSingle()
  const archivo = previa as { id: string; dias: { id: string }[] } | null
  if (archivo?.dias.length) return archivo.dias[0].id

  let rutinaId = archivo?.id
  if (!rutinaId) {
    const { data } = await supabase
      .from('rutinas')
      .insert({ alumno_id: alumnoId, nombre: RUTINA_ARCHIVO, activa: false })
      .select('id')
      .single()
    rutinaId = (data as { id: string } | null)?.id
  }
  if (!rutinaId) return null

  const { data: dia } = await supabase
    .from('rutina_dias')
    .insert({ rutina_id: rutinaId, dia_semana: 'lunes', orden: 0, semana_numero: 1 })
    .select('id')
    .single()
  return (dia as { id: string } | null)?.id ?? null
}

/** Devuelve false si algo falla; en ese caso no se borra nada que tenga registros. */
export async function quitarSinPerderHistorial(
  supabase: SupabaseClient,
  alumnoId: string,
  ids: string[],
): Promise<boolean> {
  if (ids.length === 0) return true

  const { data, error } = await supabase
    .from('registros_progreso')
    .select('rutina_ejercicio_id')
    .in('rutina_ejercicio_id', ids)
  if (error) return false
  const conRegistros = new Set((data as { rutina_ejercicio_id: string }[]).map((r) => r.rutina_ejercicio_id))

  if (conRegistros.size > 0) {
    const archivoId = await diaDeArchivo(supabase, alumnoId)
    if (!archivoId) return false
    const { error: mover } = await supabase
      .from('rutina_ejercicios')
      .update({ dia_id: archivoId, agrupacion: null })
      .in('id', [...conRegistros])
    if (mover) return false
  }

  const sinRegistros = ids.filter((id) => !conRegistros.has(id))
  if (sinRegistros.length === 0) return true
  const { error: borrar } = await supabase.from('rutina_ejercicios').delete().in('id', sinRegistros)
  return !borrar
}
