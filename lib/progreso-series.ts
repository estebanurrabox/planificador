import { diasEntre, lunesDe, sumarDias } from '@/lib/fechas'

export type Agrupacion = 'dia' | 'semana' | 'mes'

export interface Barra {
  clave: string
  label: string
  valor: number | null
  actual: boolean
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** Últimos 14 días, 8 semanas o 6 meses, del más antiguo al actual. */
function periodos(agrupacion: Agrupacion, hoy: string): { clave: string; label: string; incluye: (f: string) => boolean }[] {
  if (agrupacion === 'dia') {
    return Array.from({ length: 14 }, (_, i) => {
      const dia = sumarDias(hoy, i - 13)
      return { clave: dia, label: String(Number(dia.slice(8))), incluye: (f: string) => f === dia }
    })
  }
  if (agrupacion === 'semana') {
    return Array.from({ length: 8 }, (_, i) => {
      const lunes = sumarDias(lunesDe(hoy), (i - 7) * 7)
      return {
        clave: lunes,
        label: `${Number(lunes.slice(8))}/${Number(lunes.slice(5, 7))}`,
        incluye: (f: string) => diasEntre(lunes, f) >= 0 && diasEntre(lunes, f) < 7,
      }
    })
  }
  const [anio, mes] = hoy.split('-').map(Number)
  return Array.from({ length: 6 }, (_, i) => {
    const fecha = new Date(Date.UTC(anio, mes - 1 + i - 5, 1))
    const clave = fecha.toISOString().slice(0, 7)
    return { clave, label: MESES[fecha.getUTCMonth()], incluye: (f: string) => f.startsWith(clave) }
  })
}

/** Promedio (con un decimal) de los registros de cada período. */
export function agrupar(registros: { fecha: string; valor: number }[], agrupacion: Agrupacion, hoy: string): Barra[] {
  const todos = periodos(agrupacion, hoy)
  return todos.map((p, i) => {
    const valores = registros.filter((r) => p.incluye(r.fecha)).map((r) => r.valor)
    const promedio = valores.length ? Math.round((valores.reduce((a, b) => a + b, 0) / valores.length) * 10) / 10 : null
    return { clave: p.clave, label: p.label, valor: promedio, actual: i === todos.length - 1 }
  })
}
