import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PlanTimeline } from '@/components/plan/PlanTimeline'
import { getFases } from '@/lib/plan'
import { getCargas } from '@/lib/cargas'
import { CargasSemanales } from '@/components/plan/CargasSemanales'
import { getHoyChile } from '@/lib/utils'
import { getVisibilidad } from '@/lib/visibilidad'

export default async function PlanPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const visibilidad = await getVisibilidad(user.id)
  if (!visibilidad.ver_plan) redirect('/rutina')

  const [{ fases }, cargas] = await Promise.all([getFases(user.id), getCargas(user.id, visibilidad)])

  return (
    <div className="mx-auto max-w-lg px-4 py-6 md:max-w-2xl">
      <h1 className="mb-5 text-xl font-bold text-slate-900">Tu plan</h1>
      {!cargas && fases.length === 0 && (
        <p className="rounded-2xl bg-white px-6 py-10 text-center text-sm text-slate-500 ring-1 ring-slate-100">
          Tu profe todavía no cargó tu plan.
        </p>
      )}
      <div className="space-y-8">
        {cargas && <CargasSemanales cargas={cargas} fases={fases} />}
        <PlanTimeline fases={fases} hoy={getHoyChile()} cargas={cargas} />
      </div>
    </div>
  )
}
