import { getVisibilidad } from '@/lib/visibilidad'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, FileText, FileType2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { typed, typedList } from '@/lib/supabase/types-helper'
import { formatearFechaEvaluacion } from '@/lib/evaluaciones/fecha'
import type { Evaluacion, EvaluacionArchivo } from '@/lib/types/database'
import { ArchivoDescargaBtn } from '@/components/alumno/ArchivoDescargaBtn'

interface Props {
  params: Promise<{ evaluacionId: string }>
}

export default async function EvaluacionAlumnoDetallePage({ params }: Props) {
  const { evaluacionId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  if (!(await getVisibilidad(user.id)).ver_evaluaciones) redirect('/rutina')

  const { data: evaluacion } = typed<Pick<Evaluacion, 'id' | 'etiqueta' | 'fecha' | 'coach'>>(
    await supabase.from('evaluaciones').select('id, etiqueta, fecha, coach').eq('id', evaluacionId).eq('alumno_id', user.id).single()
  )
  if (!evaluacion) notFound()

  const { data: archivos } = typedList<EvaluacionArchivo>(
    await supabase
      .from('evaluacion_archivos')
      .select('*')
      .eq('evaluacion_id', evaluacionId)
      .in('tipo', ['informe', 'planificacion'])
      .order('created_at', { ascending: false })
  )

  const informes = archivos.filter((a) => a.tipo === 'informe')
  const planificaciones = archivos.filter((a) => a.tipo === 'planificacion')

  return (
    <div className="px-4 py-6">
      <Link href="/evaluaciones" className="mb-5 inline-flex items-center gap-2 text-sm text-slate-500">
        <ArrowLeft className="h-4 w-4" />
        Volver
      </Link>

      <div className="mb-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-lg font-bold text-slate-900">{evaluacion.etiqueta}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {formatearFechaEvaluacion(evaluacion.fecha, { day: '2-digit', month: 'long', year: 'numeric' })}
          {evaluacion.coach ? ` · Coach: ${evaluacion.coach}` : ''}
        </p>
      </div>

      <div className="mb-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <div className="mb-2 flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-400" />
          <p className="text-sm font-semibold text-slate-900">Informe</p>
        </div>
        {informes.length === 0 ? (
          <p className="text-xs text-slate-400">Todavía no está disponible.</p>
        ) : (
          <ul className="divide-y divide-slate-50">
            {informes.map((a) => <li key={a.id}><ArchivoDescargaBtn archivoId={a.id} nombre={a.nombre} /></li>)}
          </ul>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <div className="mb-2 flex items-center gap-2">
          <FileType2 className="h-4 w-4 text-slate-400" />
          <p className="text-sm font-semibold text-slate-900">Planificación</p>
        </div>
        {planificaciones.length === 0 ? (
          <p className="text-xs text-slate-400">Todavía no está disponible.</p>
        ) : (
          <ul className="divide-y divide-slate-50">
            {planificaciones.map((a) => <li key={a.id}><ArchivoDescargaBtn archivoId={a.id} nombre={a.nombre} /></li>)}
          </ul>
        )}
      </div>
    </div>
  )
}
