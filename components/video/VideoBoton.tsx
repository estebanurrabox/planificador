'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, ExternalLink } from 'lucide-react'
import { urlInsertable } from '@/lib/video'

interface Props {
  url: string
  titulo: string
  className?: string
  children: React.ReactNode
}

/**
 * Abre el video dentro de la app (reproductor oficial de YouTube/Vimeo).
 * Otros enlaces se abren en una pestaña nueva.
 * Es un <span role="button"> porque suele ir dentro de tarjetas que ya son botones.
 */
export function VideoBoton({ url, titulo, className, children }: Props) {
  const [abierto, setAbierto] = useState(false)
  const embed = urlInsertable(url)

  function abrir(e: React.SyntheticEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (embed) setAbierto(true)
    else window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <>
      <span
        role="button"
        tabIndex={0}
        aria-label={`Ver video: ${titulo}`}
        className={`cursor-pointer ${className ?? ''}`}
        onClick={abrir}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') abrir(e) }}
      >
        {children}
      </span>

      {abierto && embed && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={(e) => { e.stopPropagation(); setAbierto(false) }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white p-3 ring-1 ring-slate-200" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-sm font-semibold text-slate-900">{titulo}</p>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Cerrar video"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <iframe
              src={embed}
              title={titulo}
              className="aspect-video w-full rounded-xl bg-black"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir en el sitio original
            </a>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
