import { getVisibilidad } from '@/lib/visibilidad'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { typed } from '@/lib/supabase/types-helper'
import { getHoyChile, getSemanaActualPorFecha } from '@/lib/utils'
import { ProgresoCliente } from '@/components/alumno/ProgresoCliente'
import { eliminarRegistroProgreso, actualizarRegistroProgreso, eliminarRegistroBienestar } from '@/app/(alumno)/rutina/actions'
import type { Profile, GrupoMuscular } from '@/lib/types/database'

// ── Tipos ─────────────────────────────────────────────────────────────────────

export interface PuntoTemporal {
  label: string
  fecha: string
  rpe: number | null
  descanso: number | null
  sesiones: number
  esHoy: boolean
}

export interface DatosEstadisticas {
  diario: PuntoTemporal[]
  semanal: PuntoTemporal[]
  mensual: PuntoTemporal[]
}

export interface RegistroHistorial {
  id: string
  fecha: string
  ejercicioNombre: string
  grupos: GrupoMuscular[]
  series: number | null
  reps: string | null
  peso: number | null
  rpe: number | null
  notas: string | null
  // Cardio
  esCardio?: boolean
  tiempoRealSegundos?: number | null
  fcPromedio?: number | null
  distanciaMetros?: number | null
}

export interface SesionHistorial {
  fecha: string
  registros: RegistroHistorial[]
}

export interface RegistroBienestar {
  id: string
  fecha: string
  descanso: number
  notas: string | null
}

export interface RegistroPeso {
  fecha: string
  peso_kg: number
  notas: string | null
}

export interface RegistroMedida {
  id: string
  fecha: string
  cintura_cm: number | null
  pecho_cm: number | null
  brazo_cm: number | null
  muslo_cm: number | null
  pantorrilla_cm: number | null
  cadera_cm: number | null
  cuello_cm: number | null
  notas: string | null
}

export interface RpeEjercicio {
  nombre: string
  rpe: number
}

export interface RegistroPorEjercicio {
  id: string
  fecha: string
  peso: number | null
  series: number | null
  reps: string | null
  rpe: number | null
  notas: string | null
  deltaPeso: number | null
  deltaReps: number | null
  esPrimero: boolean
  // Cardio
  esCardio?: boolean
  tiempoRealSegundos?: number | null
  fcPromedio?: number | null
  distanciaMetros?: number | null
  deltaTiempo?: number | null      // segundos vs sesión anterior
  deltaDistancia?: number | null   // metros vs sesión anterior
}

export interface EjercicioConHistorial {
  ejercicioId: string
  nombre: string
  grupos: GrupoMuscular[]
  registros: RegistroPorEjercicio[] // ordenados de más reciente a más viejo
  ultimaFecha: string
}

// ── Helpers de agregación ─────────────────────────────────────────────────────

function avgOrNull(nums: number[]): number | null {
  if (!nums.length) return null
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Lunes de la semana que contiene `hoy` */
function getLunes(hoy: string): string {
  const [y, m, d] = hoy.split('-').map(Number)
  const jsDay = new Date(y, m - 1, d).getDay() // 0=dom
  return addDays(hoy, jsDay === 0 ? -6 : -(jsDay - 1))
}

/** Diario: últimos 7 días, hoy resaltado */
function buildDiario(
  hoy: string,
  bienestar: { fecha: string; descanso: number }[],
  rpe: { fecha: string; rpe: number }[]
): PuntoTemporal[] {
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(hoy, -(6 - i))
    const date = new Date(key + 'T12:00:00')
    const label = date.toLocaleDateString('es-AR', { weekday: 'short' })
      .replace('.', '').substring(0, 2).toUpperCase()
    const b = bienestar.find((x) => x.fecha === key)
    const rpeDay = rpe.filter((x) => x.fecha === key).map((x) => x.rpe)
    return { label, fecha: key, rpe: avgOrNull(rpeDay), descanso: b?.descanso ?? null, sesiones: rpeDay.length, esHoy: key === hoy }
  })
}

/** Semanal: lunes a domingo de la semana actual, días de descanso naturalmente vacíos */
function buildSemanal(
  hoy: string,
  bienestar: { fecha: string; descanso: number }[],
  rpe: { fecha: string; rpe: number }[]
): PuntoTemporal[] {
  const LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
  const lunes = getLunes(hoy)
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(lunes, i)
    const b = bienestar.find((x) => x.fecha === key)
    const rpeDay = rpe.filter((x) => x.fecha === key).map((x) => x.rpe)
    return { label: LABELS[i], fecha: key, rpe: avgOrNull(rpeDay), descanso: b?.descanso ?? null, sesiones: rpeDay.length, esHoy: key === hoy }
  })
}

/** Mensual: 4 semanas basadas en la semana de rutina actual (Sem 1, 2, 3, 4...) */
function buildMensual(
  hoy: string,
  bienestar: { fecha: string; descanso: number }[],
  rpe: { fecha: string; rpe: number }[],
  rutinaFechaInicio?: string | null,
  rutinaMaxSemana?: number
): PuntoTemporal[] {
  if (rutinaFechaInicio) {
    const maxSem = rutinaMaxSemana ?? 999
    const currentSem = getSemanaActualPorFecha(rutinaFechaInicio, hoy, maxSem)
    // Mostrar 4 semanas: desde max(1, currentSem-3) hasta currentSem
    // Si currentSem < 4, completar con semanas futuras para tener siempre 4 barras
    const startSem = Math.max(1, currentSem - 3)
    const semanas = Array.from({ length: 4 }, (_, i) => startSem + i)

    return semanas.map((sem) => {
      const [fy, fm, fd] = rutinaFechaInicio.split('-').map(Number)
      const dates: string[] = []
      for (let i = 0; i < 7; i++) {
        const d = new Date(fy, fm - 1, fd + (sem - 1) * 7 + i)
        dates.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
      }
      const rpeW = rpe.filter((x) => dates.includes(x.fecha)).map((x) => x.rpe)
      const bW = bienestar.filter((x) => dates.includes(x.fecha)).map((x) => x.descanso)
      return {
        label: `Sem ${sem}`,
        fecha: dates[0],
        rpe: avgOrNull(rpeW),
        descanso: avgOrNull(bW),
        sesiones: new Set(rpe.filter((x) => dates.includes(x.fecha)).map((x) => x.fecha)).size,
        esHoy: dates.includes(hoy),
      }
    })
  }

  // Fallback: últimas 4 semanas calendario
  const lunes = getLunes(hoy)
  return Array.from({ length: 4 }, (_, i) => {
    const weekStart = addDays(lunes, -7 * (3 - i))
    const dates = Array.from({ length: 7 }, (_, j) => addDays(weekStart, j))
    const rpeW = rpe.filter((x) => dates.includes(x.fecha)).map((x) => x.rpe)
    const bW = bienestar.filter((x) => dates.includes(x.fecha)).map((x) => x.descanso)
    const [, wm, wd] = weekStart.split('-').map(Number)
    return {
      label: `${wd}/${wm}`,
      fecha: weekStart,
      rpe: avgOrNull(rpeW),
      descanso: avgOrNull(bW),
      sesiones: new Set(rpe.filter((x) => dates.includes(x.fecha)).map((x) => x.fecha)).size,
      esHoy: dates.includes(hoy),
    }
  })
}

// ── Fetch ─────────────────────────────────────────────────────────────────────

async function getDatos(alumnoId: string, hoy: string) {
  const supabase = await createClient()
  const desdeStr = addDays(hoy, -180)

  // Step 1: fetch all data in parallel (sin FK joins en progreso para evitar alias issue)
  const [bienestarResult, progresoResult, pesoResult, rutinaResult, medidasResult] = await Promise.allSettled([
    supabase
      .from('registros_bienestar')
      .select('id, fecha, descanso, notas')
      .eq('alumno_id', alumnoId)
      .gte('fecha', desdeStr)
      .order('fecha', { ascending: false }) as unknown as Promise<{ data: any[] | null }>,
    supabase
      .from('registros_progreso')
      .select('id, fecha, rpe, series_completadas, repeticiones_realizadas, peso_utilizado, notas, rutina_ejercicio_id, tiempo_real_segundos, fc_promedio, distancia_metros')
      .eq('alumno_id', alumnoId)
      .gte('fecha', desdeStr)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }) as unknown as Promise<{ data: any[] | null }>,
    supabase
      .from('registros_peso')
      .select('fecha, peso_kg, notas')
      .eq('alumno_id', alumnoId)
      .gte('fecha', desdeStr)
      .order('fecha', { ascending: false }) as unknown as Promise<{ data: any[] | null }>,
    supabase
      .from('rutinas')
      .select('fecha_inicio, dias:rutina_dias(semana_numero)')
      .eq('alumno_id', alumnoId)
      .eq('activa', true)
      .maybeSingle() as unknown as Promise<{ data: any | null }>,
    supabase
      .from('medidas_corporales')
      .select('id, fecha, cintura_cm, pecho_cm, brazo_cm, muslo_cm, pantorrilla_cm, cadera_cm, cuello_cm, notas')
      .eq('alumno_id', alumnoId)
      .gte('fecha', desdeStr)
      .order('fecha', { ascending: false }) as unknown as Promise<{ data: any[] | null }>,
  ])

  // Deduplicar bienestar: un registro por día (el más reciente)
  const bienestarRaw = (bienestarResult.status === 'fulfilled' ? (bienestarResult.value.data ?? []) : []) as RegistroBienestar[]
  const bienestarSeen = new Set<string>()
  const bienestar = bienestarRaw.filter((b) => {
    if (bienestarSeen.has(b.fecha)) return false
    bienestarSeen.add(b.fecha)
    return true
  })

  // Deduplicar progreso: un registro por (fecha + ejercicio), el más reciente
  const progresoAll = (progresoResult.status === 'fulfilled' ? (progresoResult.value.data ?? []) : []) as any[]
  const progresoSeen = new Set<string>()
  const progresoRaw = progresoAll.filter((r) => {
    const key = `${r.fecha}__${r.rutina_ejercicio_id ?? r.id}`
    if (progresoSeen.has(key)) return false
    progresoSeen.add(key)
    return true
  })
  const pesos = (pesoResult.status === 'fulfilled' ? (pesoResult.value.data ?? []) : []) as RegistroPeso[]
  const medidas = (medidasResult.status === 'fulfilled' ? (medidasResult.value.data ?? []) : []) as RegistroMedida[]
  const rawRutina = (rutinaResult.status === 'fulfilled' ? rutinaResult.value.data : null) as any
  const rutinaFechaInicio: string | null = rawRutina?.fecha_inicio ?? null
  const rutinaMaxSemana = rawRutina
    ? Math.max(...(rawRutina.dias ?? []).map((d: any) => d.semana_numero ?? 1).filter(Boolean), 1)
    : 1

  // Step 2: resolver nombres de ejercicios con queries directas (2 pasos)
  const reIds = [...new Set(progresoRaw.map((r) => r.rutina_ejercicio_id).filter(Boolean))] as string[]
  const ejIdByReId = new Map<string, string>()
  const modalidadByReId = new Map<string, string>()
  const ejDataMap = new Map<string, { nombre: string; grupos: GrupoMuscular[] }>()

  if (reIds.length > 0) {
    const { data: rutinaEjs } = await supabase
      .from('rutina_ejercicios')
      .select('id, ejercicio_id, modalidad')
      .in('id', reIds)
    for (const re of (rutinaEjs ?? []) as any[]) {
      ejIdByReId.set(re.id, re.ejercicio_id)
      modalidadByReId.set(re.id, re.modalidad ?? 'normal')
    }

    const ejIds = [...new Set([...ejIdByReId.values()])] as string[]
    if (ejIds.length > 0) {
      const { data: ejs } = await supabase
        .from('ejercicios')
        .select('id, nombre, grupos:ejercicio_grupos(grupo:grupos_musculares(id, nombre))')
        .in('id', ejIds)
      for (const ej of ejs ?? []) {
        ejDataMap.set(ej.id, {
          nombre: (ej as any).nombre ?? 'Ejercicio',
          grupos: (((ej as any).grupos ?? []) as any[]).map((g: any) => g.grupo as GrupoMuscular).filter(Boolean),
        })
      }
    }
  }

  function getEjData(reId: string): { nombre: string; grupos: GrupoMuscular[] } {
    const ejId = ejIdByReId.get(reId)
    if (!ejId) return { nombre: 'Ejercicio', grupos: [] }
    return ejDataMap.get(ejId) ?? { nombre: 'Ejercicio', grupos: [] }
  }

  // Un registro es cardio si el ejercicio de rutina tiene modalidad cardio
  // o si tiene métricas cardio guardadas (compat con registros viejos)
  function esRegistroCardio(r: any): boolean {
    return modalidadByReId.get(r.rutina_ejercicio_id) === 'cardio' || r.tiempo_real_segundos != null
  }

  // RPE records para los gráficos de barras (semanal/mensual)
  const rpeRecords = progresoRaw.filter((r) => r.rpe !== null).map((r) => ({
    fecha: r.fecha,
    rpe: r.rpe as number,
  }))

  // rpeHoy: RPE por ejercicio del día actual
  const rpeHoy: RpeEjercicio[] = progresoRaw
    .filter((r) => r.fecha === hoy && r.rpe !== null)
    .map((r) => ({ nombre: getEjData(r.rutina_ejercicio_id).nombre, rpe: r.rpe as number }))

  // Estadísticas
  const estadisticas: DatosEstadisticas = {
    diario: buildDiario(hoy, bienestar, rpeRecords),
    semanal: buildSemanal(hoy, bienestar, rpeRecords),
    mensual: buildMensual(hoy, bienestar, rpeRecords, rutinaFechaInicio, rutinaMaxSemana),
  }

  // Historial (agrupado por fecha)
  const sesionesMap = new Map<string, RegistroHistorial[]>()
  for (const r of progresoRaw) {
    if (!sesionesMap.has(r.fecha)) sesionesMap.set(r.fecha, [])
    const ejData = getEjData(r.rutina_ejercicio_id)
    sesionesMap.get(r.fecha)!.push({
      id: r.id,
      fecha: r.fecha,
      ejercicioNombre: ejData.nombre,
      grupos: ejData.grupos,
      series: r.series_completadas,
      reps: r.repeticiones_realizadas,
      peso: r.peso_utilizado,
      rpe: r.rpe,
      notas: r.notas,
      esCardio: esRegistroCardio(r),
      tiempoRealSegundos: r.tiempo_real_segundos ?? null,
      fcPromedio: r.fc_promedio ?? null,
      distanciaMetros: r.distancia_metros ?? null,
    })
  }
  const historial: SesionHistorial[] = Array.from(sesionesMap.entries()).map(([fecha, registros]) => ({
    fecha,
    registros,
  }))

  // Historial por ejercicio (con deltas vs sesión anterior)
  // Agrupar por ejercicioId (NO por rutina_ejercicio_id: si el profe recrea el ejercicio, queremos seguir comparando)
  const porEjercicioMap = new Map<string, { nombre: string; grupos: GrupoMuscular[]; rows: any[] }>()
  for (const r of progresoRaw) {
    const ejId = ejIdByReId.get(r.rutina_ejercicio_id)
    if (!ejId) continue
    const ejData = getEjData(r.rutina_ejercicio_id)
    if (!porEjercicioMap.has(ejId)) {
      porEjercicioMap.set(ejId, { nombre: ejData.nombre, grupos: ejData.grupos, rows: [] })
    }
    porEjercicioMap.get(ejId)!.rows.push(r)
  }

  const ejercicios: EjercicioConHistorial[] = []
  for (const [ejId, data] of porEjercicioMap.entries()) {
    // Ordenar cronológicamente (ascendente) para calcular deltas, después invertir
    const sorted = [...data.rows].sort((a, b) => a.fecha.localeCompare(b.fecha))
    const registros: RegistroPorEjercicio[] = sorted.map((r, i) => {
      const prev = i > 0 ? sorted[i - 1] : null
      const repsActual = parseReps(r.repeticiones_realizadas)
      const repsPrev = prev ? parseReps(prev.repeticiones_realizadas) : null
      return {
        id: r.id,
        fecha: r.fecha,
        peso: r.peso_utilizado,
        series: r.series_completadas,
        reps: r.repeticiones_realizadas,
        rpe: r.rpe,
        notas: r.notas,
        deltaPeso: prev && r.peso_utilizado != null && prev.peso_utilizado != null
          ? Math.round((r.peso_utilizado - prev.peso_utilizado) * 10) / 10
          : null,
        deltaReps: repsActual != null && repsPrev != null ? repsActual - repsPrev : null,
        esPrimero: i === 0,
        esCardio: esRegistroCardio(r),
        tiempoRealSegundos: r.tiempo_real_segundos ?? null,
        fcPromedio: r.fc_promedio ?? null,
        distanciaMetros: r.distancia_metros ?? null,
        deltaTiempo: prev && r.tiempo_real_segundos != null && prev.tiempo_real_segundos != null
          ? r.tiempo_real_segundos - prev.tiempo_real_segundos
          : null,
        deltaDistancia: prev && r.distancia_metros != null && prev.distancia_metros != null
          ? r.distancia_metros - prev.distancia_metros
          : null,
      }
    })
    // Invertir: más reciente primero
    registros.reverse()
    ejercicios.push({
      ejercicioId: ejId,
      nombre: data.nombre,
      grupos: data.grupos,
      registros,
      ultimaFecha: registros[0]?.fecha ?? '',
    })
  }
  // Ordenar ejercicios por fecha de último registro (más reciente primero)
  ejercicios.sort((a, b) => b.ultimaFecha.localeCompare(a.ultimaFecha))

  return { estadisticas, historial, bienestar, pesos, medidas, rpeHoy, ejercicios, totalRegistros: progresoRaw.length }
}

function parseReps(reps: string | null): number | null {
  if (!reps) return null
  const m = reps.match(/\d+/)
  return m ? Number(m[0]) : null
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function ProgresoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = typed<Profile>(
    await supabase.from('profiles').select('id').eq('id', user.id).single()
  )
  if (!profile) redirect('/login')

  const hoy = getHoyChile()
  if (!(await getVisibilidad(profile.id)).ver_progreso) redirect('/rutina')
  const { estadisticas, historial, bienestar, pesos, medidas, rpeHoy, ejercicios, totalRegistros } = await getDatos(profile.id, hoy)

  // Peso de hoy (null = no registrado aún, undefined = no se muestra el card)
  const pesoHoyRaw = pesos.find((p) => p.fecha === hoy)
  const pesoHoy = pesoHoyRaw
    ? { peso_kg: pesoHoyRaw.peso_kg, notas: pesoHoyRaw.notas }
    : null

  // Medida de hoy (null = no registrada; undefined = vista del profe, no se muestra el card)
  const medidaHoyRaw = medidas.find((m) => m.fecha === hoy)
  const medidaHoy: MedidaSinId | null = medidaHoyRaw
    ? {
        cintura_cm: medidaHoyRaw.cintura_cm,
        pecho_cm: medidaHoyRaw.pecho_cm,
        brazo_cm: medidaHoyRaw.brazo_cm,
        muslo_cm: medidaHoyRaw.muslo_cm,
        pantorrilla_cm: medidaHoyRaw.pantorrilla_cm,
        cadera_cm: medidaHoyRaw.cadera_cm,
        cuello_cm: medidaHoyRaw.cuello_cm,
        notas: medidaHoyRaw.notas,
      }
    : null

  return (
    <ProgresoCliente
      estadisticas={estadisticas}
      historial={historial}
      bienestar={bienestar}
      pesos={pesos}
      medidas={medidas}
      pesoHoy={pesoHoy}
      medidaHoy={medidaHoy}
      rpeHoy={rpeHoy}
      ejercicios={ejercicios}
      totalRegistros={totalRegistros}
      onDeleteRegistro={eliminarRegistroProgreso}
      onUpdateRegistro={actualizarRegistroProgreso}
      onDeleteBienestar={eliminarRegistroBienestar}
    />
  )
}

export type MedidaSinId = Omit<RegistroMedida, 'id' | 'fecha'>
