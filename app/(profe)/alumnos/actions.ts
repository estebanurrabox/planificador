'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { crearNotificacion } from '@/lib/notificaciones'
import { requireProfe } from '@/lib/auth/require-profe'
import { correoSinCuenta, esSinCuenta } from '@/lib/alumnos'

export async function suspenderAlumno(
  alumnoId: string,
  suspendido: boolean
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado.' }

  const { data: profile } = await supabase
    .from('profiles').select('role').eq('id', user.id).single() as { data: { role: string } | null }
  if (profile?.role !== 'profe') return { error: 'Sin permisos.' }

  const { error } = await (supabase.from('profiles') as any)
    .update({ suspendido })
    .eq('id', alumnoId)
    .eq('role', 'alumno')

  if (error) return { error: 'Error al actualizar.' }

  // Notificar al alumno cuando se reactiva el plan
  if (!suspendido) {
    await crearNotificacion(
      alumnoId,
      'plan_reactivado',
      '¡Tu plan fue reactivado!',
      'Ya podés volver a ver y registrar tu rutina.'
    )
  }

  revalidatePath(`/alumnos/${alumnoId}`)
  revalidatePath(`/rutinas/${alumnoId}`)
  return {}
}

interface CrearAlumnoData {
  nombre: string
  apellido: string
  email: string
}

function generarPasswordTemporal(): string {
  const num = Math.floor(1000 + Math.random() * 9000)
  return `Rutina${num}`
}

export async function crearAlumno(
  formData: FormData
): Promise<{ error?: string; success?: boolean; tempPassword?: string; email?: string }> {
  const nombre = (formData.get('nombre') as string)?.trim()
  const apellido = (formData.get('apellido') as string)?.trim()
  const email = (formData.get('email') as string)?.trim().toLowerCase()

  // Estas acciones usan la clave de administrador: solo el profe puede llamarlas.
  const { error: authError } = await requireProfe()
  if (authError) return { error: authError }

  if (!nombre) {
    return { error: 'El nombre es obligatorio.' }
  }
  const sinCuenta = !email

  try {
    const supabase = createAdminClient()
    // Sin correo: clave al azar que nadie conoce, hasta que se le dé acceso.
    const tempPassword = sinCuenta ? crypto.randomUUID() : generarPasswordTemporal()
    const correo = email || correoSinCuenta(crypto.randomUUID())

    // Crear usuario directamente con contraseña temporal (sin email)
    const { data, error } = await supabase.auth.admin.createUser({
      email: correo,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        nombre,
        apellido: apellido || null,
        role: 'alumno',
      },
    })

    if (error) {
      if (error.message.includes('already been registered') || error.message.includes('already exists')) {
        return { error: 'Ya existe un usuario con ese email.' }
      }
      return { error: `Error al crear el alumno: ${error.message}` }
    }

    // El trigger handle_new_user crea el perfil automáticamente.
    // Si por algún motivo no se creó, lo creamos manualmente.
    if (data.user) {
      const { error: profileError } = await supabase
        .from('profiles')
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .upsert({
          id: data.user.id,
          email: correo,
          ...(sinCuenta ? { password_changed: true } : {}),
          nombre,
          apellido: apellido || null,
          role: 'alumno',
        } as any)

      if (profileError) {
        console.error('Error creando perfil:', profileError)
      }
    }

    // Notificación de bienvenida
    if (data.user && !sinCuenta) {
      await crearNotificacion(
        data.user.id,
        'bienvenida',
        `¡Bienvenido/a, ${nombre}!`,
        'Tu profe te creó una cuenta. La primera vez que entres te pedirá que cambies tu contraseña.'
      )
    }

    revalidatePath('/alumnos')
    revalidatePath('/dashboard')

    if (sinCuenta) return { success: true }
    return { success: true, tempPassword, email }
  } catch (err) {
    console.error('crearAlumno error:', err)
    return { error: 'Error inesperado. Revisá que SUPABASE_SERVICE_ROLE_KEY esté configurada.' }
  }
}

export async function resetearContrasenaAlumno(
  alumnoId: string
): Promise<{ error?: string; password?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado.' }

  const { data: profe } = await supabase
    .from('profiles').select('role').eq('id', user.id).single() as { data: { role: string } | null }
  if (profe?.role !== 'profe') return { error: 'Sin permisos.' }

  // Generar contraseña temporal
  const adj = ['Fuerte', 'Rapido', 'Activo', 'Fitnes', 'Power']
  const num = Math.floor(1000 + Math.random() * 9000)
  const tempPassword = `${adj[Math.floor(Math.random() * adj.length)]}${num}`

  // Setear nueva contraseña via admin
  const admin = createAdminClient()
  const { error } = await admin.auth.admin.updateUserById(alumnoId, { password: tempPassword })
  if (error) {
    console.error('resetearContrasena error:', error.message)
    return { error: 'No se pudo resetear la contraseña.' }
  }

  // Marcar password_changed = false → el alumno verá el aviso de cambiar contraseña
  await (supabase.from('profiles') as any)
    .update({ password_changed: false })
    .eq('id', alumnoId)

  return { password: tempPassword }
}

export async function eliminarAlumno(alumnoId: string): Promise<{ error?: string }> {
  const { supabase: sesion, error: authError } = await requireProfe()
  if (authError) return { error: authError }
  const { data: destino } = await sesion.from('profiles').select('role').eq('id', alumnoId).single() as { data: { role: string } | null }
  if (destino?.role !== 'alumno') return { error: 'Solo se pueden eliminar alumnos.' }

  try {
    const supabase = createAdminClient()
    const { error } = await supabase.auth.admin.deleteUser(alumnoId)
    if (error) return { error: 'Error al eliminar el alumno.' }
    revalidatePath('/alumnos')
    revalidatePath('/dashboard')
  } catch (err) {
    console.error('eliminarAlumno error:', err)
    return { error: 'Error inesperado al eliminar.' }
  }
  redirect('/alumnos')
}

/** Le pone correo y clave temporal a un alumno que se creó sin cuenta. Conserva sus registros. */
export async function darAcceso(alumnoId: string, correo: string): Promise<{ error?: string; password?: string }> {
  const { supabase, error: authError } = await requireProfe()
  if (authError) return { error: authError }

  const email = correo.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || esSinCuenta(email)) return { error: 'Escribe un correo válido.' }

  const { data: alumno } = await supabase
    .from('profiles').select('role, email').eq('id', alumnoId).single() as { data: { role: string; email: string } | null }
  if (alumno?.role !== 'alumno' || !esSinCuenta(alumno.email)) return { error: 'Este alumno ya tiene cuenta.' }

  const password = generarPasswordTemporal()
  const admin = createAdminClient()
  const { error } = await admin.auth.admin.updateUserById(alumnoId, { email, password, email_confirm: true })
  if (error) {
    return { error: /already|registered|exists/i.test(error.message) ? 'Ya existe un usuario con ese correo.' : 'No se pudo crear el acceso.' }
  }

  const { error: perfilError } = await (admin.from('profiles') as any)
    .update({ email, password_changed: false })
    .eq('id', alumnoId)
  if (perfilError) return { error: 'Se creó el acceso, pero no se pudo actualizar la ficha.' }

  // Sin revalidatePath: recargaría la ficha y la clave desaparecería antes de verla.
  // El botón "Listo" del formulario refresca la página.
  return { password }
}
