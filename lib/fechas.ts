/** Utilidades sobre fechas 'YYYY-MM-DD' (sin zona horaria). */
const MS_DIA = 86_400_000

function aUtc(fecha: string): number {
  const [y, m, d] = fecha.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function sumarDias(fecha: string, dias: number): string {
  return new Date(aUtc(fecha) + dias * MS_DIA).toISOString().slice(0, 10)
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / MS_DIA)
}

export function lunesDe(fecha: string): string {
  const dia = new Date(aUtc(fecha)).getUTCDay()
  return sumarDias(fecha, dia === 0 ? -6 : 1 - dia)
}

export function fechaCorta(fecha: string): string {
  return new Date(aUtc(fecha)).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}
