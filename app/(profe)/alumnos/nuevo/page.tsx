import { redirect } from 'next/navigation'

/** Los alumnos se crean desde la lista (botón "Agregar alumno"). */
export default function NuevoAlumnoPage() {
  redirect('/alumnos')
}
