import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { typed, typedList } from '@/lib/supabase/types-helper'
import type { DatosEvaluacion, Evaluacion, EvaluacionArchivo, Profile } from '@/lib/types/database'
import { sugerirHojaDeRuta, sugerirMensajeCoach, sugerirPrioridades } from '@/lib/evaluaciones/calculos'
import { formatearFechaEvaluacion } from '@/lib/evaluaciones/fecha'
import { EliminarEvaluacionBtn } from '@/components/alumnos/evaluaciones/EliminarEvaluacionBtn'
import { ArchivosSeccion } from '@/components/alumnos/evaluaciones/ArchivosSeccion'
import { ImportarExcelBtn } from '@/components/alumnos/evaluaciones/ImportarExcelBtn'
import { ResumenPreview } from '@/components/alumnos/evaluaciones/ResumenPreview'
import { InformeConfigForm } from '@/components/alumnos/evaluaciones/InformeConfigForm'

interface Props {
  params: Promise<{ id: string; evaluacionId: string }>
}

async function getData(alumnoId: string, evaluacionId: string) {
  const supabase = await createClient()

  const [profileResult, evalResult, archivosResult] = await Promise.allSettled([
    supabase.from('profiles').select('id, nombre, apellido').eq('id', alumnoId).eq('role', 'alumno').single(),
    supabase.from('evaluaciones').select('*').eq('id', evaluacionId).single(),
    supabase.from('evaluacion_archivos').select('*').eq('evaluacion_id', evaluacionId).order('created_at', { ascending: false }),
  ])

  const profile = profileResult.status === 'fulfilled'
    ? typed<Pick<Profile, 'id' | 'nombre' | 'apellido'>>(profileResult.value).data
    : null

  const evaluacion = evalResult.status === 'fulfilled'
    ? typed<Evaluacion>(evalResult.value).data
    : null

  const archivos = archivosResult.status === 'fulfilled'
    ? typedList<EvaluacionArchivo>(archivosResult.value).data
    : []

  let anterior: Evaluacion | null = null
  if (evaluacion) {
    const { data } = typed<Evaluacion>(
      await supabase
        .from('evaluaciones')
        .select('*')
        .eq('alumno_id', alumnoId)
        .lt('fecha', evaluacion.fecha)
        .order('fecha', { ascending: false })
        .limit(1)
        .single()
    )
    anterior = data
  }

  return { profile, evaluacion, archivos, anterior }
}

const DATOS_VACIOS = (datos: DatosEvaluacion | undefined): boolean => {
  if (!datos) return true
  return !datos.resumen?.nombre && datos.movimiento.length === 0 && datos.fuerza.length === 0 && datos.cardio.length === 0
}

export default async function EvaluacionDetallePage({ params }: Props) {
  const { id, evaluacionId } = await params
  const { profile, evaluacion, archivos, anterior } = await getData(id, evaluacionId)

  if (!profile || !evaluacion) notFound()

  const tieneDatos = !DATOS_VACIOS(evaluacion.datos)
  const informeConfig = evaluacion.datos.informeConfig ?? {
    prioridades: tieneDatos ? sugerirPrioridades(evaluacion.datos) : [],
    hojaDeRuta: tieneDatos ? sugerirHojaDeRuta(evaluacion.datos) : { base: '', desarrollo: '', consolidacion: '', cardio: '' },
    mensajeCoach: tieneDatos ? sugerirMensajeCoach(evaluacion.datos) : '',
  }

  return (
    <div className="mx-auto px-4 py-6 md:p-8 max-w-4xl">
      <Link
        href={`/alumnos/${id}/evaluaciones`}
        className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a evaluaciones
      </Link>

      <div className="mb-6 flex items-start justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{evaluacion.etiqueta}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {formatearFechaEvaluacion(evaluacion.fecha, { day: '2-digit', month: 'long', year: 'numeric' })}
            {evaluacion.coach ? ` · Coach: ${evaluacion.coach}` : ''}
          </p>
        </div>
        <EliminarEvaluacionBtn evaluacionId={evaluacionId} alumnoId={id} etiqueta={evaluacion.etiqueta} />
      </div>

      <div className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Excel A4 Performance Assessment</h2>
          <ImportarExcelBtn evaluacionId={evaluacionId} alumnoId={id} />
        </div>
        {!tieneDatos && (
          <p className="text-sm text-slate-400">
            Todavía no se importó ningún Excel. Subí el archivo exportado por A4 Performance Assessment para generar el informe.
          </p>
        )}
      </div>

      {tieneDatos && (
        <>
          <ResumenPreview datos={evaluacion.datos} anterior={anterior?.datos ?? null} />
          <InformeConfigForm
            evaluacionId={evaluacionId}
            alumnoId={id}
            config={informeConfig}
          />
        </>
      )}

      <ArchivosSeccion alumnoId={id} evaluacionId={evaluacionId} archivos={archivos} />
    </div>
  )
}
