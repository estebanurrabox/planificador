export function formatearFechaEvaluacion(
  fecha: string,
  opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }
): string {
  const [y, m, d] = fecha.split('-').map(Number)
  if (!y) return fecha
  return new Date(y, (m ?? 1) - 1, d ?? 1).toLocaleDateString('es-AR', opts)
}
