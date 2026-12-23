import Link from 'next/link'
import { OPCIONES_VISIBILIDAD } from '@/lib/visibilidad-opciones'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getHoyChile, DIAS_LABELS } from '@/lib/utils'
import { getDatosDia } from '@/lib/rutina/datos-dia'
import { requireProfe } from '@/lib/auth/require-profe'
import { AlumnoObjetivoProvider } from '@/components/alumno/AlumnoObjetivo'
import { BienestarCard } from '@/components/alumno/BienestarCard'
import { CalentamientoCard } from '@/components/alumno/CalentamientoCard'
import { DateNav } from '@/components/alumno/DateNav'
import { EjerciciosDelDia } from '@/components/alumno/EjerciciosDelDia'
import { RegistrarTodoBtn } from '@/components/alumno/RegistrarTodoBtn'
import { ModoClienteTabs } from '@/components/profe/ModoClienteTabs'
import { SelectorCliente } from './SelectorCliente'
import { TraerDia } from '@/components/profe/TraerDia'

interface PageProps {
  searchParams: Promise<{ alumno?: string; fecha?: string }>
}

export default async function VistaClientePage({ searchParams }: PageProps) {
  const { error } = await requireProfe()
  if (error) redirect('/login')

  const supabase = await createClient()
  const { data } = await supabase
    .from('profiles')
    .select('id, nombre, apellido')
    .eq('role', 'alumno')
    .order('nombre') as { data: { id: string; nombre: string; apellido: string | null }[] | null }
  const clientes = (data ?? []).map((c) => ({ id: c.id, nombre: `${c.nombre} ${c.apellido ?? ''}`.trim() }))

  const { alumno, fecha: fechaParam } = await searchParams
  const cliente = clientes.find((c) => c.id === alumno)

  const hoy = getHoyChile()
  const fecha = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) ? fechaParam : hoy
  const dia = cliente ? await getDatosDia(cliente.id, fecha, undefined, undefined, true) : null
  const total = dia?.ejerciciosHoy.length ?? 0
  const hechos = dia?.hechos ?? 0

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6 md:max-w-2xl">
      {cliente && <ModoClienteTabs alumnoId={cliente.id} activo="ver" />}
      <SelectorCliente clientes={clientes} actual={cliente?.id} />

      {cliente && dia && (
        <AlumnoObjetivoProvider key={`${cliente.id}-${fecha}`} alumnoId={cliente.id}>
          <DateNav fecha={fecha} basePath={`/vista-cliente?alumno=${cliente.id}`} permitirFuturo />

          {(() => {
            const ocultas = OPCIONES_VISIBILIDAD.filter((o) => dia.visibilidad && !dia.visibilidad[o.clave])
            if (ocultas.length === 0) return null
            return (
              <p className="rounded-xl bg-white px-4 py-3 text-xs text-slate-500 ring-1 ring-slate-100">
                Oculto para {cliente.nombre}: {ocultas.map((o) => o.titulo.toLowerCase()).join(', ')}.{' '}
                <Link href={`/alumnos/${cliente.id}`} className="font-semibold text-blue-500">Cambiar</Link>
                {dia.semanaNoDisponible && ' · Esta semana todavía no la puede ver.'}
              </p>
            )
          })()}

          {!dia.rutina ? (
            <p className="rounded-2xl bg-white px-6 py-10 text-center text-sm text-slate-500 ring-1 ring-slate-100">
              {cliente.nombre} todavía no tiene una rutina activa. Creala en “Editar rutina”.
            </p>
          ) : (
            <>
              <div className="rounded-2xl bg-white px-5 py-5 ring-1 ring-slate-100">
                <p className="text-xs font-medium uppercase tracking-wider text-blue-400">{dia.rutina.nombre}</p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900">
                  {dia.diaHoyNombre || (dia.diaDelFecha ? DIAS_LABELS[dia.diaDelFecha] : '')}
                </h1>
                {total > 0 && (
                  <>
                    <p className="mt-3 text-xs text-slate-500">{hechos} de {total} completados</p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-blue-500" style={{ width: `${(hechos / total) * 100}%` }} />
                    </div>
                  </>
                )}
              </div>

              {dia.otrosDias && (
                <TraerDia
                  alumnoId={cliente.id}
                  destino={dia.diaDelFecha}
                  dias={dia.otrosDias}
                  seRepite={dia.seRepite}
                  yaTieneEjercicios={total > 0}
                />
              )}

              <BienestarCard registroHoy={dia.bienestarHoy} fecha={fecha} hoy={hoy} />

              {dia.esDescanso || total === 0 ? (
                <p className="rounded-2xl bg-white px-6 py-10 text-center text-sm text-slate-500 ring-1 ring-slate-100">
                  {dia.esDescanso ? 'Día de descanso.' : 'No hay ejercicios programados para este día.'}
                </p>
              ) : (
                <>
                  {dia.calentamientoHoy && <CalentamientoCard calentamiento={dia.calentamientoHoy} />}
                  <EjerciciosDelDia ejercicios={dia.ejerciciosHoy} fecha={fecha} />
                  <RegistrarTodoBtn
                    ejercicios={dia.ejerciciosHoy.map((e) => ({
                      rutinaEjercicioId: e.rutinaEjercicioId,
                      series: e.series,
                      repeticiones: e.repeticiones,
                      registrado: e.registroHoy != null,
                    }))}
                    fecha={fecha}
                  />
                </>
              )}
            </>
          )}
        </AlumnoObjetivoProvider>
      )}
    </div>
  )
}
