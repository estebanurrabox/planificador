import type { SesionPrevia } from '@/components/alumno/SesionAnterior'
import { createClient } from '@/lib/supabase/server'
import { DIAS_SEMANA, getHoyChile, getSemanaActualPorFecha } from '@/lib/utils'
import { getVisibilidad } from '@/lib/visibilidad'
import { lunesDe, sumarDias } from '@/lib/fechas'
import type { GrupoMuscular, DiaSemana } from '@/lib/types/database'
import type { EjercicioHoyData } from '@/components/alumno/EjercicioHoyCard'

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface SemanaItem {
  dia: DiaSemana
  nombre: string | null
  cantEjercicios: number
  esDescanso: boolean
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getDiaFromFecha(fecha: string): DiaSemana {
  const [y, m, d] = fecha.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const days: DiaSemana[] = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
  return days[date.getDay()]
}

// ── Racha y semana ────────────────────────────────────────────────────────────

interface RachaInfo {
  racha: number          // días consecutivos entrenados hasta hoy
  semanaActual: string[] // fechas 'YYYY-MM-DD' entrenadas esta semana (lun–dom)
  lunes: string          // fecha del lunes de esta semana
}

export async function getRachaYSemana(alumnoId: string, hoy: string): Promise<RachaInfo> {
  const supabase = await createClient()

  // Calcular lunes de la semana actual
  const [y, m, d] = hoy.split('-').map(Number)
  const hoyDate = new Date(y, m - 1, d)
  const dow = hoyDate.getDay() // 0=dom,1=lun,...,6=sab
  const diffLunes = dow === 0 ? -6 : 1 - dow
  const lunesDate = new Date(hoyDate)
  lunesDate.setDate(hoyDate.getDate() + diffLunes)
  const lunes = lunesDate.toISOString().slice(0, 10)

  // Pedir registros de los últimos 90 días
  const hace90 = new Date(hoyDate)
  hace90.setDate(hoyDate.getDate() - 90)
  const desde = hace90.toISOString().slice(0, 10)

  const { data } = await supabase
    .from('registros_progreso')
    .select('fecha')
    .eq('alumno_id', alumnoId)
    .gte('fecha', desde)
    .lte('fecha', hoy)
    .order('fecha', { ascending: false }) as { data: { fecha: string }[] | null }

  // Unique dates
  const fechasSet = new Set((data ?? []).map((r) => r.fecha))

  // Calcular racha: días consecutivos hacia atrás desde hoy
  let racha = 0
  const cursor = new Date(hoyDate)
  while (true) {
    const f = cursor.toISOString().slice(0, 10)
    if (fechasSet.has(f)) {
      racha++
      cursor.setDate(cursor.getDate() - 1)
    } else {
      break
    }
  }

  // Días de la semana actual (lun–dom) que tienen registros
  const semanaActual: string[] = []
  const cursorSem = new Date(lunesDate)
  for (let i = 0; i < 7; i++) {
    const f = cursorSem.toISOString().slice(0, 10)
    if (fechasSet.has(f)) semanaActual.push(f)
    cursorSem.setDate(cursorSem.getDate() + 1)
  }

  return { racha, semanaActual, lunes }
}

/** Días con ejercicios de la semana que corresponde a `fecha`, sin contar el de esa fecha. */
function otrosDias(rutina: any, fecha: string, diaDelFecha: DiaSemana) {
  const dias = (rutina.dias ?? []) as any[]
  const maxSemana = Math.max(...dias.map((d) => d.semana_numero ?? 1), 1)
  const semana = rutina.fecha_inicio ? getSemanaActualPorFecha(rutina.fecha_inicio, fecha, maxSemana) : 1
  return {
    seRepite: maxSemana === 1,
    otrosDias: dias
      .filter((d) => (d.semana_numero ?? 1) === semana && d.dia_semana !== diaDelFecha && d.ejercicios?.length)
      .sort((a, b) => DIAS_SEMANA.indexOf(a.dia_semana) - DIAS_SEMANA.indexOf(b.dia_semana))
      .map((d) => ({ id: d.id as string, dia: d.dia_semana as DiaSemana, nombre: d.nombre as string | null, ejercicios: d.ejercicios.length as number })),
  }
}

// ── Fetch ─────────────────────────────────────────────────────────────────────

export async function getDatosDia(
  alumnoId: string,
  fecha: string,
  semanaOverride?: number,
  diaOverride?: DiaSemana,
  /** El profe puede mirar semanas que el alumno todavía no ve. */
  permitirFuturo = false
) {
  const supabase = await createClient()
  const diaDelFecha = getDiaFromFecha(fecha)

  const { data: rawRutina } = await supabase
    .from('rutinas')
    .select(`
      id, nombre, fecha_inicio,
      dias:rutina_dias(
        id, dia_semana, semana_numero, nombre, es_descanso, calentamiento_id,
        calentamiento:calentamientos(id, nombre, descripcion, duracion_minutos, video_url),
        ejercicios:rutina_ejercicios(
          id, orden, series, repeticiones, peso_objetivo, descanso_segundos, duracion_segundos, notas, rpe_objetivo, modalidad, agrupacion,
          tipo_cardio, duracion_total_segundos, trabajo_segundos, descanso_intervalo_segundos, rondas, fc_objetivo_min, fc_objetivo_max,
          intensidad, metros_objetivo,
          ejercicio:ejercicios(id, nombre, video_url, grupos:ejercicio_grupos(grupo:grupos_musculares(id, nombre)))
        )
      )
    `)
    .eq('alumno_id', alumnoId)
    .eq('activa', true)
    .maybeSingle() as { data: any | null }

  if (!rawRutina) return { rutina: null, fechaInicio: null, ejerciciosHoy: [], semana: [], bienestarHoy: null, calentamientoHoy: null }

  // Seleccionar el día: por semana/dia override o por día de la fecha
  let diaHoy: any
  if (semanaOverride !== undefined && diaOverride) {
    diaHoy = (rawRutina.dias ?? []).find(
      (d: any) => d.dia_semana === diaOverride && d.semana_numero === semanaOverride
    )
  } else {
    const matchingDias = (rawRutina.dias ?? []).filter((d: any) => d.dia_semana === diaDelFecha)
    if (matchingDias.length <= 1) {
      diaHoy = matchingDias[0] ?? null
    } else {
      // Rutina multi-semana: detectar semana activa por fecha de inicio (cronológico)
      const maxSemana = Math.max(...(rawRutina.dias ?? []).map((d: any) => d.semana_numero ?? 1), 1)
      const semanaActiva = rawRutina.fecha_inicio
        ? getSemanaActualPorFecha(rawRutina.fecha_inicio, fecha, maxSemana)
        : 1
      diaHoy = matchingDias.find((d: any) => d.semana_numero === semanaActiva) ?? matchingDias[0]
    }
  }

  // Lo que el profe ocultó se quita aquí, en el servidor.
  const visibilidad = await getVisibilidad(alumnoId)

  let semanaNoDisponible = false
  if (!visibilidad.ver_semanas_futuras) {
    const hoy = getHoyChile()
    const inicio = rawRutina.fecha_inicio as string | null
    if (inicio) {
      const actual = getSemanaActualPorFecha(inicio, hoy)
      semanaNoDisponible = (semanaOverride ?? getSemanaActualPorFecha(inicio, fecha)) > actual
    } else {
      semanaNoDisponible = fecha > sumarDias(lunesDe(hoy), 6)
    }
  }
  if (semanaNoDisponible && !permitirFuturo) diaHoy = null

  const esDescanso = diaHoy?.es_descanso ?? false
  const rutinaEjerciciosIds: string[] = diaHoy && !esDescanso
    ? (diaHoy.ejercicios ?? []).map((re: any) => re.id)
    : []

  // La última sesión de cada ejercicio, sin importar la semana o el día de la rutina: así las
  // sesiones siguientes se pueden comparar, aunque el día se haya movido.
  const previas: Record<string, SesionPrevia> = {}
  const conPeso: Record<string, SesionPrevia> = {}
  const ejerciciosIds: string[] = rutinaEjerciciosIds.length > 0
    ? (diaHoy.ejercicios ?? []).map((re: any) => re.ejercicio?.id).filter(Boolean)
    : []
  if (ejerciciosIds.length > 0) {
    const { data: historico } = await supabase
      .from('registros_progreso')
      .select('fecha, series_completadas, repeticiones_realizadas, peso_utilizado, pesos_por_serie, rpe, notas, tiempo_real_segundos, fc_promedio, distancia_metros, fila:rutina_ejercicios!inner(ejercicio_id)')
      .eq('alumno_id', alumnoId)
      .in('fila.ejercicio_id', ejerciciosIds)
      .lt('fecha', fecha)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }) as { data: any[] | null }

    for (const r of historico ?? []) {
      const id = r.fila?.ejercicio_id
      if (!id) continue
      const sesion: SesionPrevia = {
        fecha: r.fecha,
        series: r.series_completadas,
        reps: r.repeticiones_realizadas,
        peso: r.peso_utilizado,
        pesos: r.pesos_por_serie ?? null,
        rpe: r.rpe,
        notas: r.notas,
        tiempoSegundos: r.tiempo_real_segundos,
        fc: r.fc_promedio,
        metros: r.distancia_metros,
      }
      previas[id] ??= sesion
      // Para rellenar las casillas sirve la última que sí tenga peso.
      if (sesion.peso != null) conPeso[id] ??= sesion
    }
  }

  // Registros de la fecha seleccionada
  const registrosDia: Record<string, any> = {}
  if (rutinaEjerciciosIds.length > 0) {
    const { data: diaData } = await supabase
      .from('registros_progreso')
      .select('rutina_ejercicio_id, series_completadas, repeticiones_realizadas, peso_utilizado, pesos_por_serie, rpe, notas, tiempo_real_segundos, fc_promedio, distancia_metros')
      .eq('alumno_id', alumnoId)
      .in('rutina_ejercicio_id', rutinaEjerciciosIds)
      .eq('fecha', fecha) as { data: any[] | null }

    for (const r of diaData ?? []) {
      registrosDia[r.rutina_ejercicio_id] = r
    }
  }

  // Bienestar del día seleccionado
  const { data: bienestarRaw } = await supabase
    .from('registros_bienestar')
    .select('descanso, notas')
    .eq('alumno_id', alumnoId)
    .eq('fecha', fecha)
    .maybeSingle() as { data: { descanso: number; notas: string | null } | null }

  const ejerciciosHoy: EjercicioHoyData[] = (diaHoy?.ejercicios ?? [])
    .sort((a: any, b: any) => a.orden - b.orden)
    .map((re: any) => ({
      rutinaEjercicioId: re.id,
      nombre: re.ejercicio?.nombre ?? '',
      grupos: (re.ejercicio?.grupos ?? []).map((g: any) => g.grupo as GrupoMuscular),
      video_url: re.ejercicio?.video_url ?? null,
      series: re.series,
      repeticiones: re.repeticiones,
      peso_objetivo: visibilidad.ver_pesos ? re.peso_objetivo : null,
      descanso_segundos: re.descanso_segundos,
      duracion_segundos: re.duracion_segundos ?? null,
      notas: visibilidad.ver_notas ? re.notas : null,
      rpe_objetivo: visibilidad.ver_rpe ? (re.rpe_objetivo ?? null) : null,
      modalidad: re.modalidad ?? 'normal',
      agrupacion: re.agrupacion ?? null,
      tipo_cardio: re.tipo_cardio ?? null,
      duracion_total_segundos: re.duracion_total_segundos ?? null,
      trabajo_segundos: re.trabajo_segundos ?? null,
      descanso_intervalo_segundos: re.descanso_intervalo_segundos ?? null,
      rondas: re.rondas ?? null,
      fc_objetivo_min: re.fc_objetivo_min ?? null,
      fc_objetivo_max: re.fc_objetivo_max ?? null,
      intensidad: re.intensidad ?? null,
      metros_objetivo: re.metros_objetivo ?? null,
      ultimoPeso: conPeso[re.ejercicio?.id]?.peso ?? null,
      ultimosPesos: conPeso[re.ejercicio?.id]?.pesos ?? null,
      anterior: previas[re.ejercicio?.id] ?? null,
      registroHoy: registrosDia[re.id] ?? null,
    }))

  const semana: SemanaItem[] = DIAS_SEMANA.map((dia) => {
    const d = (rawRutina.dias ?? []).find((x: any) => x.dia_semana === dia)
    return {
      dia,
      nombre: d?.nombre ?? null,
      cantEjercicios: d?.ejercicios?.length ?? 0,
      esDescanso: d?.es_descanso ?? false,
    }
  })

  // Calentamiento del día (puede venir como array u objeto según Supabase join)
  const rawCal = diaHoy?.calentamiento
  const calentamientoHoy = rawCal
    ? Array.isArray(rawCal)
      ? (rawCal[0] ?? null)
      : rawCal
    : null

  const resto = otrosDias(rawRutina, fecha, diaDelFecha)

  return {
    rutina: { id: rawRutina.id, nombre: rawRutina.nombre },
    fechaInicio: (rawRutina.fecha_inicio as string | null) ?? null,
    diaHoyNombre: diaHoy?.nombre ?? null,
    semanaNumero: diaHoy?.semana_numero ?? null,
    esDescanso,
    ejerciciosHoy,
    semana,
    hechos: Object.keys(registrosDia).length,
    bienestarHoy: bienestarRaw ?? null,
    calentamientoHoy,
    diaDelFecha,
    visibilidad,
    semanaNoDisponible,
    seRepite: resto.seRepite,
    otrosDias: resto.otrosDias,
  }
}
