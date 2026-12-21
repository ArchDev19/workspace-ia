/**
 * Demostración estática de una aplicación Next.js (npm run build:demo). Las mismas páginas, componentes y rutas
 * de la API corren en el navegador: las páginas del servidor se calculan aquí, las rutas /api responden dentro
 * de la página y la base SQLite (en WebAssembly) se guarda en IndexedDB.
 */
import { Component, startTransition, Suspense, use, useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { avisoDemo } from '../src/demo/aviso.ts'
import { guardarEn } from '../src/demo/sqlite.ts'
import { AVISO, NOMBRE } from './textos.ts'
import { NoEncontrada, Redireccion } from './next/navigation.ts'
import { ir, rutaActual, suscribir } from './rutas.ts'

type Modulo = { default: ComponentType<Record<string, unknown>> }
type Patron = { partes: string[]; cargar: () => Promise<unknown> }
const patrones = (archivos: Record<string, () => Promise<unknown>>, fin: RegExp): Patron[] =>
  Object.entries(archivos).map(([f, cargar]) => ({ partes: f.replace(/^.*\/src\/app/, '').replace(fin, '').split('/').filter(Boolean), cargar }))
    .sort((a, b) => a.partes.filter((p) => p.startsWith('[')).length - b.partes.filter((p) => p.startsWith('[')).length)

const paginas = patrones(import.meta.glob('../src/app/**/page.tsx'), /\/?page\.tsx$/)
const apis = patrones(import.meta.glob('../src/app/api/**/route.ts'), /\/?route\.ts$/)
const raiz = import.meta.glob<Modulo & { metadata?: { title?: string | { default?: string } } }>('../src/app/layout.tsx', { eager: true })['../src/app/layout.tsx']!
const layout = raiz.default
const titulo = raiz.metadata?.title
document.title = (typeof titulo === 'string' ? titulo : titulo?.default) ?? document.title
const noEsta = Object.values(import.meta.glob<Modulo>('../src/app/not-found.tsx', { eager: true }))[0]?.default

function buscar(lista: Patron[], ruta: string) {
  const trozos = ruta.split('/').filter(Boolean)
  for (const p of lista) {
    if (p.partes.length !== trozos.length) continue
    const params: Record<string, string> = {}
    if (p.partes.every((s, i) => (s.startsWith('[') ? (params[s.slice(1, -1)] = decodeURIComponent(trozos[i]!)) : s === trozos[i]))) return { p, params }
  }
}

// ---------- /api dentro de la página ----------
const fetchReal = globalThis.fetch.bind(globalThis)
globalThis.fetch = async (entrada, init) => {
  const url = new URL(entrada instanceof Request ? entrada.url : String(entrada), location.origin)
  const hallada = url.origin === location.origin && url.pathname.startsWith('/api/') ? buscar(apis, url.pathname) : undefined
  if (!hallada) return fetchReal(entrada, init)
  const m = (await hallada.p.cargar()) as Record<string, (p: Request, c: unknown) => Promise<Response> | Response>
  const metodo = (init?.method ?? (entrada instanceof Request ? entrada.method : 'GET')).toUpperCase()
  const atender = m[metodo]
  if (!atender) return Response.json({ error: 'Método no permitido' }, { status: 405 })
  await new Promise((r) => setTimeout(r, 120)) // como una red rápida
  return atender(new Request(url, init), { params: Promise.resolve(hallada.params) })
}
// Los avisos en vivo de otros equipos no aplican: todo pasa en este navegador.
globalThis.EventSource = class { onopen: (() => void) | null = null; onmessage = null; onerror = null; readyState = 1
  constructor() { setTimeout(() => this.onopen?.(), 0) } close() {} addEventListener() {} removeEventListener() {} } as unknown as typeof EventSource

// ---------- páginas ----------
const esAsincrona = (f: unknown) => typeof f === 'function' && f.constructor.name === 'AsyncFunction'
async function pintar(C: ComponentType<Record<string, unknown>>, props: Record<string, unknown>): Promise<ReactNode> {
  return esAsincrona(C) ? ((C as unknown as (p: unknown) => Promise<ReactNode>)(props)) : <C {...props} />
}
async function calcular(ruta: string, busqueda: string): Promise<ReactNode> {
  const h = buscar(paginas, ruta)
  let contenido: ReactNode
  try {
    if (!h) throw new NoEncontrada()
    const { default: Pagina } = (await h.p.cargar()) as Modulo
    const sp: Record<string, string | string[]> = {}
    for (const [k, v] of new URLSearchParams(busqueda)) sp[k] = k in sp ? [sp[k]!].flat().concat(v) : v
    contenido = await pintar(Pagina, { params: Promise.resolve(h.params), searchParams: Promise.resolve(sp) })
  } catch (e) {
    if (e instanceof Redireccion) { queueMicrotask(() => ir(e.a, { reemplazar: true })); return null }
    if (!(e instanceof NoEncontrada)) throw e
    contenido = noEsta ? <NoEncontradaPagina C={noEsta} /> : <h1>No existe esta página</h1>
  }
  const arbol = await pintar(layout, { children: contenido })
  // Next pone <html> y <body>; aquí la página ya los tiene: se usa solo lo de dentro de <body>.
  return quitarHtml(arbol)
}
const NoEncontradaPagina = ({ C }: { C: ComponentType }) => <C />
function quitarHtml(n: ReactNode): ReactNode {
  const e = n as { type?: unknown; props?: { children?: ReactNode; lang?: string } }
  if (e?.type === 'html') { if (e.props?.lang) document.documentElement.lang = e.props.lang; return quitarHtml(e.props?.children) }
  if (e?.type === 'body') return e.props?.children
  return n
}

// Una promesa por ruta y versión: al suspender, React vuelve a pintar y debe encontrar la misma.
let ultima: { clave: string; promesa: Promise<ReactNode> } | undefined
function promesaDe({ ruta, busqueda, version }: ReturnType<typeof rutaActual>) {
  const clave = `${version} ${ruta}?${busqueda}`
  if (ultima?.clave !== clave) ultima = { clave, promesa: calcular(ruta, busqueda) }
  return ultima.promesa
}
function Aplicacion() {
  const [r, setR] = useState(rutaActual)
  // En transición: mientras se calcula la página nueva, se sigue viendo la anterior.
  useEffect(() => suscribir(() => startTransition(() => setR(rutaActual()))), [])
  return use(promesaDe(r))
}

class Fallo extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() { return this.state.error ? <p style={{ padding: 24 }}>Algo falló en la demostración: {this.state.error.message}</p> : this.props.children }
}

await guardarEn(NOMBRE)
if (!location.hash.startsWith('#/')) history.replaceState(null, '', `${location.pathname}${location.search}#/`)
rutaActual()
createRoot(document.getElementById('app')!).render(<Fallo><Suspense><Aplicacion /></Suspense></Fallo>)
avisoDemo(AVISO)
