import { fechaCorta } from '@/lib/fechas'

export interface SesionPrevia {
  fecha: string
  series: number | null
  reps: string | null
  peso: number | null
  pesos: (number | null)[] | null
  rpe: number | null
  notas: string | null
  tiempoSegundos: number | null
  fc: number | null
  metros: number | null
}

/** Todo lo que se anotó la última vez en este ejercicio, para compararlo con hoy. */
export function SesionAnterior({ sesion, esCardio }: { sesion: SesionPrevia; esCardio: boolean }) {
  const reps = (sesion.reps ?? '').split(',').map((r) => r.trim())
  const series = esCardio ? 0 : Math.max(1, Math.min(10, sesion.series ?? reps.length))

  const cardio = [
    sesion.tiempoSegundos != null ? `${Math.round(sesion.tiempoSegundos / 60)} min` : null,
    sesion.metros != null ? `${sesion.metros} m` : null,
    sesion.fc != null ? `${sesion.fc} lpm` : null,
  ].filter(Boolean)

  return (
    <div className="w-full rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-700">
      <p className="font-semibold">
        Última vez ({fechaCorta(sesion.fecha)})
        {!esCardio && ` · ${series} ${series === 1 ? 'serie' : 'series'}`}
        {sesion.rpe != null && ` · RPE ${sesion.rpe}`}
      </p>
      {esCardio ? (
        cardio.length > 0 && <p className="mt-1">{cardio.join(' · ')}</p>
      ) : (
        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
          {Array.from({ length: series }, (_, i) => {
            const peso = sesion.pesos?.length ? sesion.pesos[i] : sesion.peso
            return (
              <li key={i}>
                S{i + 1}: {reps[i] ?? reps[reps.length - 1] ?? '—'}
                {peso != null && ` × ${peso} kg`}
              </li>
            )
          })}
        </ul>
      )}
      {sesion.notas && <p className="mt-1 italic">“{sesion.notas}”</p>}
    </div>
  )
}
