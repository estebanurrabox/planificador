'use server'

import { revalidatePath } from 'next/cache'
import { requireProfe } from '@/lib/auth/require-profe'
import { typed, typedList } from '@/lib/supabase/types-helper'
import { parseExcelEvaluacion } from '@/lib/evaluaciones/parse-excel'
import {
  pathArchivoEvaluacion,
  subirArchivoEvaluacion,
  eliminarArchivoEvaluacion,
  urlFirmadaArchivo,
} from '@/lib/evaluaciones/storage'
import type { DatosEvaluacion, Evaluacion, EvaluacionArchivo, InformeConfig, TipoArchivoEvaluacion } from '@/lib/types/database'

const DATOS_VACIOS: DatosEvaluacion = {
  resumen: {
    etiqueta: null, nombre: null, fecha: null, coach: null, edad: null, sexo: null,
    objetivoTexto: null, objetivosChecks: [], actividad: null, screening: null, salud: null,
    medicamentos: null, lesiones: null, dolor: null, fcReposo: null, presion: null, peso: null,
    talla: null, imc: null, grasa: null, musculo: null, otrosBio: null, fcMax: null, rpeFinal: null,
    tiempoTotal: null, recInmed: null, rec1: null, rec2: null, rpeRec1: null, motivoFin: null,
  },
  movimiento: [],
  fuerza: [],
  cardio: [],
}

export async function crearEvaluacion(
  alumnoId: string,
  etiqueta: string,
  fecha: string,
  coach: string
): Promise<{ error?: string; id?: string }> {
  const { supabase, user, error } = await requireProfe()
  if (error) return { error }

  if (!etiqueta.trim() || !fecha) return { error: 'Faltan datos obligatorios.' }

  const { data, error: insertError } = await (supabase.from('evaluaciones') as any)
    .insert({
      alumno_id: alumnoId,
      etiqueta: etiqueta.trim(),
      fecha,
      coach: coach.trim() || null,
      datos: DATOS_VACIOS,
      created_by: user!.id,
    })
    .select('id')
    .single()

  if (insertError) return { error: 'Error al crear la evaluación.' }

  revalidatePath(`/alumnos/${alumnoId}/evaluaciones`)
  return { id: (data as { id: string }).id }
}

export async function eliminarEvaluacion(evaluacionId: string, alumnoId: string): Promise<{ error?: string }> {
  const { supabase, error } = await requireProfe()
  if (error) return { error }

  const { data: archivos } = typedList<Pick<EvaluacionArchivo, 'path'>>(
    await supabase.from('evaluacion_archivos').select('path').eq('evaluacion_id', evaluacionId)
  )

  for (const archivo of archivos) {
    await eliminarArchivoEvaluacion(supabase, archivo.path)
  }

  const { error: deleteError } = await (supabase.from('evaluaciones') as any)
    .delete()
    .eq('id', evaluacionId)

  if (deleteError) return { error: 'Error al eliminar la evaluación.' }

  revalidatePath(`/alumnos/${alumnoId}/evaluaciones`)
  return {}
}

export async function subirArchivo(
  evaluacionId: string,
  alumnoId: string,
  tipo: TipoArchivoEvaluacion,
  formData: FormData
): Promise<{ error?: string }> {
  const { supabase, error } = await requireProfe()
  if (error) return { error }

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return { error: 'Seleccioná un archivo.' }

  const path = pathArchivoEvaluacion(alumnoId, evaluacionId, tipo, file.name)
  const { error: uploadError } = await subirArchivoEvaluacion(supabase, path, file, file.type)
  if (uploadError) return { error: 'Error al subir el archivo.' }

  const { error: insertError } = await (supabase.from('evaluacion_archivos') as any).insert({
    evaluacion_id: evaluacionId,
    tipo,
    path,
    nombre: file.name,
  })

  if (insertError) {
    await eliminarArchivoEvaluacion(supabase, path)
    return { error: 'Error al registrar el archivo.' }
  }

  revalidatePath(`/alumnos/${alumnoId}/evaluaciones/${evaluacionId}`)
  return {}
}

export async function eliminarArchivo(
  archivoId: string,
  path: string,
  alumnoId: string,
  evaluacionId: string
): Promise<{ error?: string }> {
  const { supabase, error } = await requireProfe()
  if (error) return { error }

  await eliminarArchivoEvaluacion(supabase, path)

  const { error: deleteError } = await (supabase.from('evaluacion_archivos') as any)
    .delete()
    .eq('id', archivoId)

  if (deleteError) return { error: 'Error al eliminar el archivo.' }

  revalidatePath(`/alumnos/${alumnoId}/evaluaciones/${evaluacionId}`)
  return {}
}

export async function obtenerUrlDescarga(path: string): Promise<{ url?: string; error?: string }> {
  const { supabase, error } = await requireProfe()
  if (error) return { error }

  const url = await urlFirmadaArchivo(supabase, path)
  if (!url) return { error: 'No se pudo generar el link de descarga.' }
  return { url }
}

export async function importarExcel(
  evaluacionId: string,
  alumnoId: string,
  formData: FormData
): Promise<{ error?: string; errores?: string[] }> {
  const { supabase, error } = await requireProfe()
  if (error) return { error }

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return { error: 'Seleccioná un archivo .xlsx.' }

  const buffer = await file.arrayBuffer()
  const { datos, errores } = await parseExcelEvaluacion(buffer)

  if (!datos) return { errores }

  const path = pathArchivoEvaluacion(alumnoId, evaluacionId, 'excel', file.name)
  const { error: uploadError } = await subirArchivoEvaluacion(supabase, path, file, file.type)
  if (uploadError) return { error: 'Error al guardar el Excel en el storage.' }

  await (supabase.from('evaluacion_archivos') as any).insert({
    evaluacion_id: evaluacionId,
    tipo: 'excel',
    path,
    nombre: file.name,
  })

  const { error: updateError } = await (supabase.from('evaluaciones') as any)
    .update({
      datos,
      etiqueta: datos.resumen.etiqueta ?? undefined,
      fecha: datos.resumen.fecha ?? undefined,
      coach: datos.resumen.coach ?? undefined,
    })
    .eq('id', evaluacionId)

  if (updateError) return { error: 'Error al guardar los datos de la evaluación.' }

  revalidatePath(`/alumnos/${alumnoId}/evaluaciones/${evaluacionId}`)
  return {}
}

export async function guardarInformeConfig(
  evaluacionId: string,
  alumnoId: string,
  config: InformeConfig
): Promise<{ error?: string }> {
  const { supabase, error } = await requireProfe()
  if (error) return { error }

  const { data: evalActual } = typed<Pick<Evaluacion, 'datos'>>(
    await supabase.from('evaluaciones').select('datos').eq('id', evaluacionId).single()
  )
  if (!evalActual) return { error: 'Evaluación no encontrada.' }

  const nuevosDatos: DatosEvaluacion = { ...evalActual.datos, informeConfig: config }

  const { error: updateError } = await (supabase.from('evaluaciones') as any)
    .update({ datos: nuevosDatos })
    .eq('id', evaluacionId)

  if (updateError) return { error: 'Error al guardar el informe.' }

  revalidatePath(`/alumnos/${alumnoId}/evaluaciones/${evaluacionId}`)
  return {}
}
