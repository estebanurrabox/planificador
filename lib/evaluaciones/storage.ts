import type { SupabaseClient } from '@supabase/supabase-js'
import type { TipoArchivoEvaluacion } from '@/lib/types/database'

export const BUCKET_EVALUACIONES = 'evaluaciones'

export function pathArchivoEvaluacion(
  alumnoId: string,
  evaluacionId: string,
  tipo: TipoArchivoEvaluacion,
  nombreArchivo: string
): string {
  const nombreSeguro = nombreArchivo.replace(/[^a-zA-Z0-9._-]/g, '_')
  return `${alumnoId}/${evaluacionId}/${tipo}-${Date.now()}-${nombreSeguro}`
}

export async function subirArchivoEvaluacion(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  path: string,
  file: File | Buffer,
  contentType?: string
) {
  return supabase.storage.from(BUCKET_EVALUACIONES).upload(path, file, {
    contentType,
    upsert: false,
  })
}

export async function urlFirmadaArchivo(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  path: string,
  expiresInSeconds = 60 * 10
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(BUCKET_EVALUACIONES)
    .createSignedUrl(path, expiresInSeconds)

  if (error || !data) return null
  return data.signedUrl
}

export async function eliminarArchivoEvaluacion(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  path: string
) {
  return supabase.storage.from(BUCKET_EVALUACIONES).remove([path])
}
