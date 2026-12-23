'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { darAcceso } from '@/app/(profe)/alumnos/actions'

export function DarAccesoForm({ alumnoId }: { alumnoId: string }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [clave, setClave] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await darAcceso(alumnoId, email)
      if (res.error) setError(res.error)
      else setClave(res.password ?? null)
    })
  }

  if (clave) {
    const mensaje = `Hola! Ya puedes entrar a Planificador Pro:\n\nApp: ${window.location.origin}\nEmail: ${email.trim().toLowerCase()}\nContraseña temporal: ${clave}`
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-500">Clave temporal (solo se muestra ahora):</p>
        <p className="text-lg font-bold tracking-wider text-blue-600">{clave}</p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-[#25D366] px-4 py-2 text-sm font-bold text-white"
          >
            Enviar por WhatsApp
          </a>
          <Button variant="secondary" onClick={() => router.refresh()}>Listo</Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="correo@ejemplo.com"
          aria-label="Correo del alumno"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
        />
        <Button type="submit" loading={pendiente}>Crear acceso</Button>
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </form>
  )
}
