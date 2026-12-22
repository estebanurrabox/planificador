import { getVisibilidad } from '@/lib/visibilidad'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ChevronRight, ClipboardList, FileText } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { typedList } from '@/lib/supabase/types-helper'
import { formatearFechaEvaluacion } from '@/lib/evaluaciones/fecha'
import type { Evaluacion } from '@/lib/types/database'

export default async function EvaluacionesAlumnoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  if (!(await getVisibilidad(user.id)).ver_evaluaciones) redirect('/rutina')

  const { data: evaluaciones } = typedList<Pick<Evaluacion, 'id' | 'etiqueta' | 'fecha' | 'coach'>>(
    await supabase
      .from('evaluaciones')
      .select('id, etiqueta, fecha, coach')
      .eq('alumno_id', user.id)
      .order('fecha', { ascending: false })
  )

  return (
    <div className="px-4 py-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#B9805B]/15 text-[#B9805B]">
          <ClipboardList className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Evaluaciones</h1>
          <p className="text-sm text-slate-500">Tus informes y planificaciones</p>
        </div>
      </div>

      {evaluaciones.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white py-16 text-center shadow-sm ring-1 ring-slate-100">
          <FileText className="h-8 w-8 text-slate-300" />
          <p className="text-sm text-slate-500">Todavía no tenés evaluaciones cargadas.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {evaluaciones.map((ev) => (
            <li key={ev.id}>
              <Link
                href={`/evaluaciones/${ev.id}`}
                className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 hover:ring-[#B9805B]/30 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 truncate">{ev.etiqueta}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatearFechaEvaluacion(ev.fecha)}
                    {ev.coach ? ` · ${ev.coach}` : ''}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
