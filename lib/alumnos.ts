/**
 * Alumnos sin cuenta: entrenan en el gym y no entran a la app.
 * Supabase exige un correo por usuario, así que llevan uno ficticio que no se muestra.
 */
const DOMINIO_SIN_CUENTA = '@sin-cuenta.invalid'

export const correoSinCuenta = (id: string) => `alumno-${id}${DOMINIO_SIN_CUENTA}`
export const esSinCuenta = (email: string | null | undefined) => !!email?.endsWith(DOMINIO_SIN_CUENTA)
export const correoVisible = (email: string | null | undefined) => (esSinCuenta(email) ? 'Sin cuenta' : (email ?? ''))
