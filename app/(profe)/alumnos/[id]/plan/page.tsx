import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireProfe } from '@/lib/auth/require-profe'
import { getFases } from '@/lib/plan'
import { getCargas } from '@/lib/cargas'
import { CargasSemanales } from '@/components/plan/CargasSemanales'
import { getHoyChile } from '@/lib/utils'
import { PlanEditor } from './PlanEditor'

export default async function PlanAlumnoPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, error } = await requireProfe()
  if (error) redirect('/login')

  const { id } = await params
  const { data } = await supabase.from('profiles').select('nombre, apellido').eq('id', id).eq('role', 'alumno').single()
  const alumno = data as { nombre: string; apellido: string | null } | null
  if (!alumno) notFound()

  const [{ fases, sinMigrar }, cargas] = await Promise.all([getFases(id), getCargas(id)])

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:p-8">
      <Link href={`/alumnos/${id}`} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" />
        Volver a la ficha
      </Link>
      <h1 className="text-2xl font-bold text-slate-900">Plan macro</h1>
      <p className="mb-5 text-sm text-slate-500">{alumno.nombre} {alumno.apellido ?? ''}</p>

      {sinMigrar ? (
        <p className="rounded-2xl bg-white px-6 py-8 text-sm text-slate-500 ring-1 ring-slate-100">
          Para usar el plan macro falta correr la migración 013 en Supabase.
        </p>
      ) : (
        <PlanEditor alumnoId={id} fases={fases} hoy={getHoyChile()} cargas={cargas} />
      )}

      <div className="mt-8">
        {cargas ? (
          <CargasSemanales cargas={cargas} fases={fases} />
        ) : (
          <p className="text-sm text-slate-500">Las cargas por semana aparecen cuando el alumno tiene una rutina activa.</p>
        )}
      </div>
    </div>
  )
}
