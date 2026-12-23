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

// ── Cambiar o quitar un ejercicio desde "Entrenar" ───────────────────────────

async function filaDeRutinaActiva(alumnoId: string, rutinaEjercicioId: string) {
  const { supabase, error } = await requireProfe()
  if (error) return { error }
  const { data } = await supabase
    .from('rutinas')
    .select('dias:rutina_dias(id, ejercicios:rutina_ejercicios(*))')
    .eq('alumno_id', alumnoId)
    .eq('activa', true)
    .maybeSingle()
  const rutina = data as unknown as { dias: { id: string; ejercicios: Record<string, unknown>[] }[] } | null
  for (const dia of rutina?.dias ?? []) {
    const fila = dia.ejercicios.find((e) => e.id === rutinaEjercicioId)
    if (fila) return { supabase, dia, fila }
  }
  return { error: 'Ese ejercicio ya no está en la rutina. Recarga la página.' }
}

function revalidarRutina(alumnoId: string) {
  revalidatePath('/vista-cliente')
  revalidatePath(`/rutinas/${alumnoId}`)
}

export async function listarEjercicios(): Promise<{ id: string; nombre: string }[]> {
  const { supabase, error } = await requireProfe()
  if (error) return []
  const { data } = await supabase.from('ejercicios').select('id, nombre').order('nombre')
  return (data ?? []) as { id: string; nombre: string }[]
}

export async function quitarEjercicio(alumnoId: string, rutinaEjercicioId: string): Promise<{ error?: string }> {
  const r = await filaDeRutinaActiva(alumnoId, rutinaEjercicioId)
  if (!r.supabase) return { error: r.error }

  if (!(await quitarSinPerderHistorial(r.supabase, alumnoId, [rutinaEjercicioId]))) {
    return { error: 'No se pudo quitar el ejercicio.' }
  }

  // Una superserie con un solo ejercicio deja de serlo.
  const grupo = r.fila.agrupacion
  const resto = r.dia.ejercicios.filter((e) => e.id !== rutinaEjercicioId && grupo && e.agrupacion === grupo)
  if (resto.length === 1) {
    await (r.supabase.from('rutina_ejercicios') as any).update({ modalidad: 'normal', agrupacion: null }).eq('id', resto[0].id)
  }

  revalidarRutina(alumnoId)
  return {}
}

/** Cambia el ejercicio dejando series, pesos y notas iguales. Lo ya anotado sigue con el ejercicio anterior. */
export async function cambiarEjercicio(
  alumnoId: string,
  rutinaEjercicioId: string,
  ejercicioId: string,
): Promise<{ error?: string }> {
  const r = await filaDeRutinaActiva(alumnoId, rutinaEjercicioId)
  if (!r.supabase) return { error: r.error }

  const { count, error: conteo } = await r.supabase
    .from('registros_progreso')
    .select('id', { count: 'exact', head: true })
    .eq('rutina_ejercicio_id', rutinaEjercicioId)
  if (conteo) return { error: 'No se pudo cambiar el ejercicio.' }

  if (!count) {
    const { error } = await (r.supabase.from('rutina_ejercicios') as any)
      .update({ ejercicio_id: ejercicioId })
      .eq('id', rutinaEjercicioId)
    if (error) return { error: 'No se pudo cambiar el ejercicio.' }
  } else {
    // Con registros, cambiar la fila reescribiría el historial: se crea otra y la anterior se archiva.
    const nueva: Record<string, unknown> = { ...r.fila, ejercicio_id: ejercicioId }
    delete nueva.id
    delete nueva.created_at
    const { error } = await (r.supabase.from('rutina_ejercicios') as any).insert(nueva)
    if (error) return { error: 'No se pudo cambiar el ejercicio.' }
    if (!(await quitarSinPerderHistorial(r.supabase, alumnoId, [rutinaEjercicioId]))) {
      return { error: 'Se agregó el nuevo, pero no se pudo quitar el anterior.' }
    }
  }

  revalidarRutina(alumnoId)
  return {}
}
