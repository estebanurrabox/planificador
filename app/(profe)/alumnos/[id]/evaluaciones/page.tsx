import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ClipboardList } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { typed, typedList } from '@/lib/supabase/types-helper'
import type { Evaluacion, Profile } from '@/lib/types/database'
import { EvaluacionesCliente } from '@/components/alumnos/evaluaciones/EvaluacionesCliente'

interface Props {
  params: Promise<{ id: string }>
}

async function getData(id: string) {
  const supabase = await createClient()

  const [profileResult, evaluacionesResult] = await Promise.allSettled([
    supabase.from('profiles').select('id, nombre, apellido').eq('id', id).eq('role', 'alumno').single(),
    supabase
      .from('evaluaciones')
      .select('id, etiqueta, fecha, coach, created_at')
      .eq('alumno_id', id)
      .order('fecha', { ascending: false }),
  ])

  return {
    profile: profileResult.status === 'fulfilled'
      ? typed<Pick<Profile, 'id' | 'nombre' | 'apellido'>>(profileResult.value).data
      : null,
    evaluaciones: evaluacionesResult.status === 'fulfilled'
      ? typedList<Pick<Evaluacion, 'id' | 'etiqueta' | 'fecha' | 'coach' | 'created_at'>>(evaluacionesResult.value).data
      : [],
  }
}

export default async function EvaluacionesPage({ params }: Props) {
  const { id } = await params
  const { profile, evaluaciones } = await getData(id)

  if (!profile) notFound()

  return (
    <div className="mx-auto px-4 py-6 md:p-8 max-w-4xl">
      <Link
        href={`/alumnos/${id}`}
        className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a {profile.nombre}
      </Link>

      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#B9805B]/15 text-[#B9805B]">
          <ClipboardList className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Evaluaciones</h1>
          <p className="text-sm text-slate-500">{profile.nombre} {profile.apellido ?? ''}</p>
        </div>
      </div>

      <EvaluacionesCliente alumnoId={id} evaluaciones={evaluaciones} />
    </div>
  )
}
