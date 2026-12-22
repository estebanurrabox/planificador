import { createClient } from '@/lib/supabase/server'
import { faltaMigracion } from '@/lib/visibilidad'
import type { FasePlan } from '@/lib/plan-tipos'

export * from '@/lib/plan-tipos'

export async function getFases(alumnoId: string): Promise<{ fases: FasePlan[]; sinMigrar: boolean }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('fases_plan')
    .select('id, nombre, tipo, fecha_inicio, semanas, objetivo, volumen, intensidad')
    .eq('alumno_id', alumnoId)
    .order('fecha_inicio')

  if (error && !faltaMigracion(error)) throw new Error('No se pudo leer el plan.')

  return { fases: (data as FasePlan[] | null) ?? [], sinMigrar: faltaMigracion(error) }
}
