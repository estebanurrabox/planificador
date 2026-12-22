import { createClient } from '@/lib/supabase/server'
import { VISIBILIDAD_COMPLETA, type Visibilidad } from '@/lib/visibilidad-opciones'

export * from '@/lib/visibilidad-opciones'

/** La tabla aún no existe: falta correr la migración 013. */
export function faltaMigracion(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return code === '42P01' || code === 'PGRST205'
}

export async function getVisibilidad(alumnoId: string): Promise<Visibilidad> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('visibilidad_alumno')
    .select('ver_plan, ver_semanas_futuras, ver_pesos, ver_rpe, ver_notas, ver_progreso, ver_evaluaciones')
    .eq('alumno_id', alumnoId)
    .maybeSingle()

  // Ante un error real no mostramos nada de más.
  if (error && !faltaMigracion(error)) throw new Error('No se pudo leer la visibilidad del alumno.')

  return { ...VISIBILIDAD_COMPLETA, ...(data as Partial<Visibilidad> | null) }
}
