'use server'

import { getVisibilidad } from '@/lib/visibilidad'
import { createClient } from '@/lib/supabase/server'
import { urlFirmadaArchivo } from '@/lib/evaluaciones/storage'
import { typed } from '@/lib/supabase/types-helper'
import type { EvaluacionArchivo } from '@/lib/types/database'

export async function obtenerUrlDescargaAlumno(archivoId: string): Promise<{ url?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado.' }
  if (!(await getVisibilidad(user.id)).ver_evaluaciones) return { error: 'Archivo no disponible.' }

  // RLS garantiza que solo pueda leer archivos de sus propias evaluaciones.
  const { data: archivo } = typed<Pick<EvaluacionArchivo, 'path' | 'tipo'>>(
    await supabase.from('evaluacion_archivos').select('path, tipo').eq('id', archivoId).single()
  )

  if (!archivo || archivo.tipo === 'excel') return { error: 'Archivo no disponible.' }

  const url = await urlFirmadaArchivo(supabase, archivo.path)
  if (!url) return { error: 'No se pudo generar el link de descarga.' }
  return { url }
}
