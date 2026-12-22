/** Lo que el profe deja ver a cada alumno. Sin fila guardada, se ve todo. */
export const OPCIONES_VISIBILIDAD = [
  { clave: 'ver_plan', titulo: 'Plan macro', detalle: 'Las cargas por semana, las fases y los objetivos.' },
  { clave: 'ver_semanas_futuras', titulo: 'Semanas futuras', detalle: 'Mirar semanas de la rutina que todavía no llegan.' },
  { clave: 'ver_pesos', titulo: 'Peso objetivo', detalle: 'Los kilos que indicas en cada ejercicio.' },
  { clave: 'ver_rpe', titulo: 'RPE objetivo', detalle: 'El esfuerzo que indicas en cada ejercicio.' },
  { clave: 'ver_notas', titulo: 'Tus notas', detalle: 'Las notas que escribes en los ejercicios.' },
  { clave: 'ver_progreso', titulo: 'Sección Progreso', detalle: 'Gráficos e historial.' },
  { clave: 'ver_evaluaciones', titulo: 'Sección Evaluaciones', detalle: 'Informes y planificaciones.' },
] as const

export type ClaveVisibilidad = (typeof OPCIONES_VISIBILIDAD)[number]['clave']
export type Visibilidad = Record<ClaveVisibilidad, boolean>

export const VISIBILIDAD_COMPLETA: Visibilidad = {
  ver_plan: true,
  ver_semanas_futuras: true,
  ver_pesos: true,
  ver_rpe: true,
  ver_notas: true,
  ver_progreso: true,
  ver_evaluaciones: true,
}
