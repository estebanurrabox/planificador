'use client'

import { useState, useTransition } from 'react'
import { ArrowLeftRight, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { cambiarEjercicio, listarEjercicios, quitarEjercicio } from '@/app/(profe)/vista-cliente/actions'

interface Props {
  alumnoId: string
  rutinaEjercicioId: string
  nombre: string
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Botones del profe en "Entrenar": cambiar o quitar un ejercicio de la rutina. */
export function EjercicioAcciones({ alumnoId, rutinaEjercicioId, nombre }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [lista, setLista] = useState<{ id: string; nombre: string }[] | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function abrir() {
    setError(null)
    setBusqueda('')
    setAbierto(true)
    if (!lista) startTransition(async () => setLista(await listarEjercicios()))
  }

  function ejecutar(accion: () => Promise<{ error?: string }>) {
    setError(null)
    startTransition(async () => {
      const res = await accion()
      if (res.error) setError(res.error)
      else setAbierto(false)
    })
  }

  function quitar() {
    if (!window.confirm(`¿Quitar “${nombre}” de la rutina? Lo ya anotado queda en el historial.`)) return
    ejecutar(() => quitarEjercicio(alumnoId, rutinaEjercicioId))
  }

  const filtrados = (lista ?? []).filter((e) => sinTildes(e.nombre).includes(sinTildes(busqueda)))

  return (
    <div className="border-t border-slate-100 px-4 py-2">
      <div className="flex justify-end gap-2">
        <button type="button" onClick={abrir} disabled={pendiente} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-blue-500 hover:bg-slate-100 disabled:opacity-50">
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Cambiar
        </button>
        <button type="button" onClick={quitar} disabled={pendiente} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-red-400 disabled:opacity-50">
          <Trash2 className="h-3.5 w-3.5" />
          Quitar
        </button>
      </div>
      {error && !abierto && <p className="text-xs text-red-500">{error}</p>}

      <Modal open={abierto} onClose={() => setAbierto(false)} title={`Cambiar “${nombre}”`} className="max-h-[90vh] overflow-y-auto">
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar ejercicio"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
        />
        <p className="my-2 text-xs text-slate-500">Se mantienen series, repeticiones, peso y notas.</p>
        {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
        {!lista && <p className="py-4 text-center text-sm text-slate-500">Cargando…</p>}
        <ul className="max-h-[50vh] overflow-y-auto">
          {filtrados.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => ejecutar(() => cambiarEjercicio(alumnoId, rutinaEjercicioId, e.id))}
                className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-slate-900 hover:bg-slate-100 disabled:opacity-50"
              >
                {e.nombre}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}
