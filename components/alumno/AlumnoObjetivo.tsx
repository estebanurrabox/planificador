'use client'

import { createContext, useContext } from 'react'

// Cuando el profe ve la app "como cliente", indica sobre qué alumno se guarda.
// Fuera de ese modo queda undefined y se usa el usuario logueado.
const AlumnoObjetivoContext = createContext<string | undefined>(undefined)

export function AlumnoObjetivoProvider({ alumnoId, children }: { alumnoId: string; children: React.ReactNode }) {
  return <AlumnoObjetivoContext.Provider value={alumnoId}>{children}</AlumnoObjetivoContext.Provider>
}

export function useAlumnoObjetivo() {
  return useContext(AlumnoObjetivoContext)
}
