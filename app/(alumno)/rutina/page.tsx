import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Dumbbell, PartyPopper, CalendarDays, Moon, ArrowLeft, Flame } from 'lucide-react'
// PartyPopper kept for empty state
import { createClient } from '@/lib/supabase/server'
import { typed } from '@/lib/supabase/types-helper'
import { getHoyChile, DIAS_LABELS } from '@/lib/utils'
import { EjercicioHoyCard } from '@/components/alumno/EjercicioHoyCard'
import { BienestarCard } from '@/components/alumno/BienestarCard'
import { DateNav } from '@/components/alumno/DateNav'
import { RegistrarTodoBtn } from '@/components/alumno/RegistrarTodoBtn'
import { CalentamientoCard } from '@/components/alumno/CalentamientoCard'
import { EjerciciosDelDia } from '@/components/alumno/EjerciciosDelDia'
import type { Profile, DiaSemana } from '@/lib/types/database'
import { getDatosDia, getRachaYSemana } from '@/lib/rutina/datos-dia'

// ── Page ──────────────────────────────────────────────────────────────────────

interface PageProps {
  searchParams: Promise<{ fecha?: string; semana?: string; dia?: string }>
}

export default async function RutinaHoyPage({ searchParams }: PageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = typed<Profile>(
    await supabase.from('profiles').select('id').eq('id', user.id).single()
  )
  if (!profile) redirect('/login')

  // Fecha en Chile
  const hoyStr = getHoyChile()
  const { fecha: fechaParam, semana: semanaParam, dia: diaParam } = await searchParams

  // Modo semana/dia: desde mi-rutina
  const semanaOverride = semanaParam ? Number(semanaParam) : undefined
  const diaOverride = (diaParam as DiaSemana | undefined)
  const modoSemana = semanaOverride !== undefined && !!diaOverride

  // La fecha puede ser pasada, hoy o futura.
  // - Si viene ?fecha=YYYY-MM-DD usar esa
  // - Si viene ?semana=X&dia=Y (modoSemana) sin ?fecha=, usar hoy (compatibilidad vieja)
  // - Si nada, usar hoy
  const fecha = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam)
    ? fechaParam
    : hoyStr
  const esHoy = fecha === hoyStr
  const esFuturo = fecha > hoyStr

  const [
    { rutina, fechaInicio, diaHoyNombre, semanaNumero, esDescanso, ejerciciosHoy, semana, hechos, bienestarHoy, calentamientoHoy, diaDelFecha, semanaNoDisponible },
    rachaInfo,
  ] = await Promise.all([
    getDatosDia(profile.id, fecha, semanaOverride, diaOverride),
    getRachaYSemana(profile.id, hoyStr),
  ])

  if (!rutina) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <Dumbbell className="mb-4 h-14 w-14 text-slate-300" />
        <h2 className="text-xl font-bold text-slate-800">Todavía no tenés rutina</h2>
        <p className="mt-2 text-sm text-slate-500">
          Tu profe todavía no te asignó una rutina. ¡Ya llegará!
        </p>
      </div>
    )
  }

  // Rutina asignada pero todavía no empezó
  if (fechaInicio && fechaInicio > hoyStr) {
    const [fy, fm, fd] = fechaInicio.split('-').map(Number)
    const fechaFormateada = new Date(fy, fm - 1, fd).toLocaleDateString('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100">
          <CalendarDays className="h-8 w-8 text-blue-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Tu rutina todavía no empezó</h2>
        <p className="mt-2 text-sm text-slate-500">
          Tu profe programó el inicio para el{' '}
          <span className="font-semibold text-slate-700">{fechaFormateada}</span>.
        </p>
        <p className="mt-1 text-xs text-slate-400">¡Preparate, que se viene!</p>
      </div>
    )
  }

  if (semanaNoDisponible) {
    return (
      <div className="flex flex-col items-center px-6 py-20 text-center">
        <CalendarDays className="mb-4 h-12 w-12 text-slate-300" />
        <h2 className="text-xl font-bold text-slate-800">Esta semana todavía no está disponible</h2>
        <p className="mt-2 text-sm text-slate-500">Tu profe la mostrará cuando llegue.</p>
        <Link href="/rutina" className="mt-4 text-sm font-semibold text-blue-600">Volver a hoy</Link>
      </div>
    )
  }

  const diaLabel = modoSemana && diaOverride
    ? DIAS_LABELS[diaOverride]
    : (diaDelFecha ? DIAS_LABELS[diaDelFecha] : '')
  const totalEjercicios = ejerciciosHoy.length
  const completados = hechos ?? 0

  const rpeValues = ejerciciosHoy
    .filter((e) => e.registroHoy?.rpe != null)
    .map((e) => e.registroHoy!.rpe as number)
  const rpePromedio = rpeValues.length >= 2
    ? Math.round((rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length) * 10) / 10
    : null

  return (
    <div className="mx-auto max-w-lg md:max-w-2xl px-4 py-6 space-y-4">

      {/* Botón volver (modo semana o fecha futura) o DateNav normal */}
      {modoSemana || esFuturo ? (
        <div className="space-y-2">
          <Link
            href="/mi-rutina"
            className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a mi rutina
          </Link>
          {esFuturo && (
            <div className="rounded-xl bg-blue-50 ring-1 ring-blue-200 px-3 py-2">
              <p className="text-xs text-blue-800">
                <strong>Vista anticipada</strong> — estás viendo una sesión que todavía no llegó. Podés registrar tus valores si querés adelantarlos.
              </p>
            </div>
          )}
        </div>
      ) : (
        <DateNav fecha={fecha} />
      )}

      {/* Header del día */}
      <div className="rounded-2xl bg-slate-900 px-5 py-5 text-white">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {rutina.nombre}
              {modoSemana && semanaNumero && (
                <span className="ml-2 text-slate-500">· Sem {semanaNumero}</span>
              )}
            </p>
            <h1 className="mt-1 text-2xl font-bold">
              {diaHoyNombre || diaLabel}
            </h1>
          </div>
          {esDescanso
            ? <Moon className="h-6 w-6 text-slate-500" />
            : <CalendarDays className="h-6 w-6 text-slate-500" />
          }
        </div>

        {totalEjercicios > 0 && (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-xs text-slate-400">
              <span>{completados} de {totalEjercicios} completados</span>
              <span>{Math.round((completados / totalEjercicios) * 100)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full rounded-full bg-blue-500 transition-all duration-500"
                style={{ width: `${(completados / totalEjercicios) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Sueño del día que se está viendo */}
      <BienestarCard registroHoy={bienestarHoy} fecha={fecha} hoy={hoyStr} />

      {/* Racha + semana — solo en vista de hoy */}
      {esHoy && !modoSemana && (() => {
        const { racha, semanaActual, lunes } = rachaInfo
        const diasSemana = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
        return (
          <div className="rounded-2xl bg-white px-4 py-4 shadow-sm ring-1 ring-slate-100">
            <div className="flex items-center justify-between">
              {/* Racha */}
              <div className="flex items-center gap-2">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  racha > 0 ? 'bg-orange-100' : 'bg-slate-100'
                }`}>
                  <Flame className={`h-5 w-5 ${racha > 0 ? 'text-orange-500' : 'text-slate-400'}`} />
                </div>
                <div>
                  <p className="text-xs text-slate-500">Racha actual</p>
                  <p className="text-lg font-bold text-slate-900 leading-tight">
                    {racha} {racha === 1 ? 'día' : 'días'}
                  </p>
                </div>
              </div>

              {/* Dots de la semana */}
              <div className="flex flex-col items-end gap-1">
                <p className="text-xs text-slate-400">Esta semana</p>
                <div className="flex gap-1.5">
                  {diasSemana.map((letra, i) => {
                    const cursorDate = new Date(
                      Number(lunes.slice(0, 4)),
                      Number(lunes.slice(5, 7)) - 1,
                      Number(lunes.slice(8, 10)) + i
                    )
                    const fechaDia = cursorDate.toISOString().slice(0, 10)
                    const esFuturo = fechaDia > hoyStr
                    const entreno = semanaActual.includes(fechaDia)
                    const esHoyDot = fechaDia === hoyStr
                    return (
                      <div key={i} className="flex flex-col items-center gap-0.5">
                        <span className="text-[9px] font-medium text-slate-400">{letra}</span>
                        <div className={`h-2.5 w-2.5 rounded-full ${
                          entreno
                            ? 'bg-blue-500'
                            : esFuturo
                            ? 'bg-slate-100'
                            : esHoyDot
                            ? 'bg-slate-200 ring-2 ring-blue-300'
                            : 'bg-slate-200'
                        }`} />
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Día de descanso */}
      {esDescanso ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-6 py-10 text-center shadow-sm ring-1 ring-slate-100">
          <Moon className="h-12 w-12 text-slate-300" />
          <div>
            <p className="text-lg font-bold text-slate-900">Día de descanso</p>
            <p className="mt-1 text-sm text-slate-500">Recuperate bien 😴</p>
          </div>
        </div>
      ) : ejerciciosHoy.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-6 py-10 text-center shadow-sm ring-1 ring-slate-100">
          <PartyPopper className="h-12 w-12 text-yellow-400" />
          <div>
            <p className="text-lg font-bold text-slate-900">Sin ejercicios</p>
            <p className="mt-1 text-sm text-slate-500">
              {esFuturo
                ? 'Tu profe todavía no cargó ejercicios para esta semana. Volvé cuando estén listos.'
                : 'No hay ejercicios programados para este día.'}
            </p>
            {esFuturo && (
              <p className="mt-2 text-xs text-slate-400">
                Día calculado: {fecha} · Sem {semanaNumero ?? '?'}
              </p>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Calentamiento del día (si está asignado) */}
          {calentamientoHoy && <CalentamientoCard calentamiento={calentamientoHoy} />}

          <EjerciciosDelDia ejercicios={ejerciciosHoy} fecha={fecha} />

          <RegistrarTodoBtn
            ejercicios={ejerciciosHoy.map((e) => ({
              rutinaEjercicioId: e.rutinaEjercicioId,
              series: e.series,
              repeticiones: e.repeticiones,
              registrado: e.registroHoy != null,
            }))}
            fecha={fecha}
          />

          {rpePromedio !== null && (
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-100 flex items-center justify-between">
              <span className="text-sm text-slate-500">RPE promedio</span>
              <span className={`rounded-full px-3 py-1 text-sm font-bold text-white ${
                rpePromedio <= 4 ? 'bg-lime-500'
                : rpePromedio <= 6 ? 'bg-yellow-500'
                : rpePromedio <= 8 ? 'bg-orange-500'
                : 'bg-red-600'
              }`}>
                {rpePromedio} / 10
              </span>
            </div>
          )}
        </>
      )}

    </div>
  )
}
