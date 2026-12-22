'use client'

import { useRouter } from 'next/navigation'

interface Props {
  clientes: { id: string; nombre: string }[]
  actual?: string
}

export function SelectorCliente({ clientes, actual }: Props) {
  const router = useRouter()
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-500">Cliente</span>
      <select
        value={actual ?? ''}
        onChange={(e) => router.push(`/vista-cliente?alumno=${e.target.value}`)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-base font-semibold text-slate-900 outline-none focus:border-blue-500"
      >
        <option value="" disabled>Elegí un cliente…</option>
        {clientes.map((c) => (
          <option key={c.id} value={c.id}>{c.nombre}</option>
        ))}
      </select>
    </label>
  )
}
