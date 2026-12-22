'use client'

import { useState, useTransition } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { PlanTimeline } from '@/components/plan/PlanTimeline'
import { TIPOS_FASE, type FasePlan } from '@/lib/plan-tipos'
import { sumarDias, lunesDe } from '@/lib/fechas'
import { eliminarFase, guardarFase } from './actions'

const INPUT = 'w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500'

export function PlanEditor({ alumnoId, fases, hoy }: { alumnoId: string; fases: FasePlan[]; hoy: string }) {
  // null = cerrado, 'nueva' = alta, fase = edición
  const [edicion, setEdicion] = useState<FasePlan | 'nueva' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  const fase = edicion === 'nueva' ? null : edicion
  const ultima = fases.at(-1)
  const inicioSugerido = ultima ? sumarDias(ultima.fecha_inicio, ultima.semanas * 7) : lunesDe(hoy)

  function abrir(valor: FasePlan | 'nueva') {
    setError(null)
    setEdicion(valor)
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    // Con `action`, React vacía el formulario aunque el guardado falle.
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await guardarFase(alumnoId, fase?.id ?? null, formData)
      if (res.error) setError(res.error)
      else setEdicion(null)
    })
  }

  function borrar(f: FasePlan) {
    if (!window.confirm(`¿Eliminar la fase “${f.nombre}”?`)) return
    startTransition(async () => {
      const res = await eliminarFase(alumnoId, f.id)
      if (res.error) window.alert(res.error)
    })
  }

  return (
    <div className="space-y-4">
      <Button onClick={() => abrir('nueva')}>
        <Plus className="mr-1.5 h-4 w-4" />
        Agregar fase
      </Button>

      {fases.length === 0 && (
        <p className="rounded-2xl bg-white px-6 py-10 text-center text-sm text-slate-500 ring-1 ring-slate-100">
          Todavía no hay fases. Empieza, por ejemplo, con una fase de Base de 4 semanas.
        </p>
      )}

      <PlanTimeline
        fases={fases}
        hoy={hoy}
        acciones={(f) => (
          <div className="flex shrink-0 gap-1">
            <button type="button" title="Editar fase" onClick={() => abrir(f)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-900">
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" title="Eliminar fase" disabled={pendiente} onClick={() => borrar(f)} className="rounded-lg p-1.5 text-slate-400 hover:text-red-400">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      />

      <Modal open={edicion !== null} onClose={() => setEdicion(null)} title={fase ? 'Editar fase' : 'Nueva fase'} className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={enviar} className="space-y-3">
          <label className="block text-xs text-slate-500">
            Nombre
            <input name="nombre" required maxLength={80} defaultValue={fase?.nombre ?? ''} placeholder="Base general" className={INPUT} />
          </label>
          <label className="block text-xs text-slate-500">
            Tipo
            <select name="tipo" defaultValue={fase?.tipo ?? 'base'} className={`${INPUT} bg-white`}>
              {Object.entries(TIPOS_FASE).map(([valor, t]) => (
                <option key={valor} value={valor}>{t.label}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-slate-500">
              Inicio
              <input type="date" name="fecha_inicio" required defaultValue={fase?.fecha_inicio ?? inicioSugerido} className={INPUT} />
            </label>
            <label className="block text-xs text-slate-500">
              Semanas
              <input type="number" name="semanas" required min={1} max={52} defaultValue={fase?.semanas ?? 4} className={INPUT} />
            </label>
            <label className="block text-xs text-slate-500">
              Volumen (1 a 5)
              <input type="number" name="volumen" required min={1} max={5} defaultValue={fase?.volumen ?? 3} className={INPUT} />
            </label>
            <label className="block text-xs text-slate-500">
              Intensidad (1 a 5)
              <input type="number" name="intensidad" required min={1} max={5} defaultValue={fase?.intensidad ?? 3} className={INPUT} />
            </label>
          </div>
          <label className="block text-xs text-slate-500">
            Objetivo
            <textarea name="objetivo" rows={3} maxLength={500} defaultValue={fase?.objetivo ?? ''} placeholder="Qué buscamos en esta fase" className={INPUT} />
          </label>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" loading={pendiente} className="w-full">Guardar</Button>
        </form>
      </Modal>
    </div>
  )
}
