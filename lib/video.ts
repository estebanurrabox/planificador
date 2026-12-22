/** Convierte un enlace de YouTube o Vimeo en la URL de su reproductor insertable. */
export function urlInsertable(url: string): string | null {
  let u: URL
  try {
    u = new URL(url.trim())
  } catch {
    return null
  }
  const host = u.hostname.replace(/^(www|m)\./, '')
  const partes = u.pathname.split('/').filter(Boolean)

  let id: string | null = null
  if (host === 'youtu.be') id = partes[0] ?? null
  else if (host === 'youtube.com') {
    id = ['shorts', 'embed', 'live'].includes(partes[0]) ? partes[1] ?? null : u.searchParams.get('v')
  }
  if (id && /^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`

  if (host === 'vimeo.com' && /^\d+$/.test(partes[0] ?? '')) {
    return `https://player.vimeo.com/video/${partes[0]}`
  }
  return null
}
