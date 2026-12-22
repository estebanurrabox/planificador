export const TIPOS_FASE = {
  base: { label: 'Base', color: 'bg-sky-700' },
  desarrollo: { label: 'Desarrollo', color: 'bg-[#B9805B]' },
  intensificacion: { label: 'Intensificación', color: 'bg-orange-600' },
  pico: { label: 'Pico / competencia', color: 'bg-red-600' },
  descarga: { label: 'Descarga', color: 'bg-emerald-600' },
  otro: { label: 'Otro', color: 'bg-stone-500' },
} as const

export type TipoFase = keyof typeof TIPOS_FASE

export interface FasePlan {
  id: string
  nombre: string
  tipo: TipoFase
  fecha_inicio: string
  semanas: number
  objetivo: string | null
  volumen: number
  intensidad: number
}
