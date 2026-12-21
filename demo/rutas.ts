/** Rutas de la demostración: van después de # para que GitHub Pages siempre sirva el mismo index.html. */
import { useSyncExternalStore } from 'react'

type Oyente = () => void
const oyentes = new Set<Oyente>()
let version = 0
let foto = { ruta: '/', busqueda: '', version: 0 }

function leer() {
  const h = location.hash.startsWith('#/') ? location.hash.slice(1) : null
  if (h === null && foto.version) return foto // #contenido y otros saltos de la página no cambian de ruta
  const [ruta = '/', busqueda = ''] = (h ?? '/').split('?')
  if (ruta !== foto.ruta || busqueda !== foto.busqueda || version !== foto.version) foto = { ruta, busqueda, version }
  return foto
}
const avisar = () => oyentes.forEach((f) => f())
addEventListener('hashchange', avisar)

export const suscribir = (f: Oyente) => { oyentes.add(f); return () => void oyentes.delete(f) }
export const usarRuta = () => useSyncExternalStore(suscribir, leer)
export const rutaActual = leer
export const aHash = (href: string) => (href.startsWith('/') ? `#${href}` : href)
export function ir(href: string, { reemplazar = false, scroll = true } = {}) {
  if (!href.startsWith('/')) return void location.assign(href)
  const destino = `${location.pathname}${location.search}#${href}`
  if (reemplazar) history.replaceState(null, '', destino)
  else history.pushState(null, '', destino)
  avisar()
  if (scroll) scrollTo(0, 0)
}
/** Lo que en el servidor sería volver a pedir la página: se vuelve a calcular con los datos nuevos. */
export function refrescar() {
  version++
  avisar()
}
