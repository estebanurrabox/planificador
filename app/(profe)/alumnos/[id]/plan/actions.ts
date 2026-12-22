'use server'

import { revalidatePath } from 'next/cache'
import { requireProfe } from '@/lib/auth/require-profe'
import { TIPOS_FASE } from '@/lib/plan'
import { sumarDias } from '@/lib/fechas'
import { faltaMigracion, OPCIONES_VISIBILIDAD, type ClaveVisibilidad } from '@/lib/visibilidad'

const SIN_MIGRAR = 'Falta correr la migración 013 en Supabase.'

function revalidar(alumnoId: string) {
  revalidatePath(`/alumnos/${alumnoId}`)
  revalidatePath(`/alumnos/${alumnoId}/plan`)
}

export async function guardarFase(alumnoId: string, faseId: string | null, formData: FormData): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireProfe()
  if (authError) return { error: authError }

  const texto = (k: string) => String(formData.get(k) ?? '').trim()
  const entero = (k: string, min: number, max: number) => {
    const n = Number(texto(k))
    return Number.isInteger(n) && n >= min && n <= max ? n : null
  }

  const nombre = texto('nombre')
  const tipo = texto('tipo')
  const fechaInicio = texto('fecha_inicio')
  const semanas = entero('semanas', 1, 52)
  const volumen = entero('volumen', 1, 5)
  const intensidad = entero('intensidad', 1, 5)

  if (!nombre || nombre.length > 80) return { error: 'Escribe un nombre de hasta 80 caracteres.' }
  if (!Object.hasOwn(TIPOS_FASE, tipo)) return { error: 'Tipo de fase no válido.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaInicio)) return { error: 'Elige la fecha de inicio.' }
  if (semanas === null) return { error: 'La duración va de 1 a 52 semanas.' }
  if (volumen === null || intensidad === null) return { error: 'Volumen e intensidad van de 1 a 5.' }

  // Dos fases no pueden compartir días.
  const fin = sumarDias(fechaInicio, semanas * 7 - 1)
  const { data: otras, error: lectura } = await supabase
    .from('fases_plan')
    .select('id, nombre, fecha_inicio, semanas')
    .eq('alumno_id', alumnoId)
  if (lectura) return { error: faltaMigracion(lectura) ? SIN_MIGRAR : 'No se pudo leer el plan.' }

  const choque = ((otras ?? []) as { id: string; nombre: string; fecha_inicio: string; semanas: number }[]).find(
    (f) => f.id !== faseId && fechaInicio <= sumarDias(f.fecha_inicio, f.semanas * 7 - 1) && fin >= f.fecha_inicio,
  )
  if (choque) return { error: `Las fechas se cruzan con la fase “${choque.nombre}”.` }

  const fila = {
    alumno_id: alumnoId,
    nombre,
    tipo,
    fecha_inicio: fechaInicio,
    semanas,
    volumen,
    intensidad,
    objetivo: texto('objetivo').slice(0, 500) || null,
  }

  const { error } = faseId
    ? await supabase.from('fases_plan').update(fila).eq('id', faseId).eq('alumno_id', alumnoId)
    : await supabase.from('fases_plan').insert(fila)
  if (error) return { error: 'No se pudo guardar la fase.' }

  revalidar(alumnoId)
  return {}
}

export async function eliminarFase(alumnoId: string, faseId: string): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireProfe()
  if (authError) return { error: authError }

  const { error } = await supabase.from('fases_plan').delete().eq('id', faseId).eq('alumno_id', alumnoId)
  if (error) return { error: 'No se pudo eliminar la fase.' }

  revalidar(alumnoId)
  return {}
}

export async function guardarVisibilidad(alumnoId: string, clave: ClaveVisibilidad, valor: boolean): Promise<{ error?: string }> {
  const { supabase, error: authError } = await requireProfe()
  if (authError) return { error: authError }
  if (!OPCIONES_VISIBILIDAD.some((o) => o.clave === clave) || typeof valor !== 'boolean') {
    return { error: 'Opción no válida.' }
  }

  const { error } = await supabase
    .from('visibilidad_alumno')
    .upsert({ alumno_id: alumnoId, [clave]: valor, updated_at: new Date().toISOString() }, { onConflict: 'alumno_id' })
  if (error) return { error: faltaMigracion(error) ? SIN_MIGRAR : 'No se pudo guardar.' }

  revalidar(alumnoId)
  return {}
}
