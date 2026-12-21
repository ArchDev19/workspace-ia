'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { COLORES, type Espacio } from '@/lib/tipos'
import { Asistente } from './Asistente'
import { Buscador } from './Buscador'
import { api, useCambio, useEspacio, useEstado, useSincronizacion } from './datos'

export function Marco({ inicial, children }: { inicial?: Espacio; children: ReactNode }) {
  const [qc] = useState(() => {
    const c = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })
    if (inicial) c.setQueryData(['espacio'], inicial)
    return c
  })
  return <QueryClientProvider client={qc}><Disposicion>{children}</Disposicion></QueryClientProvider>
}

function Disposicion({ children }: { children: ReactNode }) {
  const espacio = useEspacio()
  const [asistente, setAsistente] = useState(false)
  useSincronizacion(!!espacio)
  return (
    <div className="mx-auto grid min-h-dvh max-w-[100rem] grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[14rem_minmax(0,1fr)_23rem]">
      <Navegacion abrirAsistente={() => setAsistente(true)} />
      <main className="min-w-0 px-4 pt-5 pb-28 sm:px-8 lg:pt-8 lg:pb-12">{espacio ? children : <p role="status" className="pt-20 text-center text-lg">Preparando tu espacio…</p>}</main>
      <aside aria-label="Asistente" className={`${asistente ? 'fixed inset-0 z-20' : 'hidden'} bg-mesa lg:sticky lg:top-0 lg:z-0 lg:block lg:h-dvh`}>
        {espacio && <Asistente conClaude={espacio.conClaude} cerrar={() => setAsistente(false)} />}
      </aside>
    </div>
  )
}

function Navegacion({ abrirAsistente }: { abrirAsistente: () => void }) {
  const espacio = useEspacio(), ruta = usePathname(), cambiar = useCambio(), router = useRouter()
  const [nuevo, setNuevo] = useState(false)
  const enlace = (a: string) => `block rounded-lg px-3 py-2 font-semibold whitespace-nowrap ${ruta === a ? 'bg-hoja' : 'hover:bg-mesa-honda/60'}`
  const crear = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nombre = String(new FormData(e.currentTarget).get('nombre')).trim(), id = crypto.randomUUID()
    if (!nombre || !espacio) return
    cambiar({ tipo: 'proyecto:crear', id, nombre, color: COLORES[espacio.proyectos.length % COLORES.length]! })
    setNuevo(false)
    router.push(`/p/${id}`)
  }
  return (
    <header className="flex min-w-0 flex-col gap-3 px-4 pt-4 lg:sticky lg:top-0 lg:h-dvh lg:gap-5 lg:overflow-y-auto lg:py-8 lg:pr-0">
      <div className="flex items-center justify-between gap-3 px-3"><Link href="/" className="text-xl font-extrabold tracking-tight"><span className="marcado marcado-fuerte">Subrayado</span></Link><button className="boton lg:hidden" onClick={abrirAsistente}>Preguntar</button></div>
      <Buscador />
      <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto lg:grid lg:overflow-visible">
        <Link href="/" className={enlace('/')} aria-current={ruta === '/' ? 'page' : undefined}>Hoy</Link>
        <Link href="/calendario" className={enlace('/calendario')} aria-current={ruta === '/calendario' ? 'page' : undefined}>Calendario</Link>
        {espacio?.proyectos.map((p) => <Link key={p.id} href={`/p/${p.id}`} className={enlace(`/p/${p.id}`)} aria-current={ruta === `/p/${p.id}` ? 'page' : undefined}><span className="mr-2 inline-block size-3 rounded-sm" style={{ background: p.color }} />{p.nombre}</Link>)}
        {nuevo ? <form onSubmit={crear} className="min-w-48"><input name="nombre" autoFocus required maxLength={80} aria-label="Nombre del proyecto" placeholder="Nombre del proyecto" className="campo" onKeyDown={(e) => { if (e.key === 'Escape') setNuevo(false) }} /></form>
          : <button className="boton-claro justify-start whitespace-nowrap" onClick={() => setNuevo(true)}>Nuevo proyecto</button>}
      </nav>
      <div className="mt-auto hidden gap-1 lg:grid"><Estado /><OtroEquipo /></div>
    </header>
  )
}

function Estado() {
  const { pendientes, pausado, error } = useEstado()
  const [enLinea, setEnLinea] = useState(true)
  useEffect(() => {
    const ver = () => setEnLinea(navigator.onLine)
    ver()
    addEventListener('online', ver)
    addEventListener('offline', ver)
    return () => { removeEventListener('online', ver); removeEventListener('offline', ver) }
  }, [])
  const cuantos = pendientes === 1 ? '1 cambio' : `${pendientes} cambios`
  return <p role="status" className={`px-3 ${error ? 'font-semibold text-rojo' : 'text-gris'}`}>{error ? `No se guardó: ${error}` : !enLinea || pausado ? (pendientes ? `Sin conexión, ${cuantos} por enviar` : 'Sin conexión') : pendientes ? 'Guardando…' : 'Todo guardado'}</p>
}

function OtroEquipo() {
  const ref = useRef<HTMLDialogElement>(null)
  const [codigo, setCodigo] = useState<string>(), [error, setError] = useState<string>()
  const abrir = () => { setCodigo(undefined); setError(undefined); ref.current?.showModal(); api<{ codigo: string }>('/sesion', { method: 'POST' }).then((r) => setCodigo(r.codigo), (e: Error) => setError(e.message)) }
  const usar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    api('/sesion', { method: 'PUT', body: JSON.stringify({ codigo: new FormData(e.currentTarget).get('codigo') }) }).then(() => location.assign('/'), (x: Error) => setError(x.message))
  }
  return (
    <>
      <button className="boton-claro justify-start" onClick={abrir}>Usar en otro equipo</button>
      <dialog ref={ref} aria-labelledby="t-equipo" className="m-auto w-[min(28rem,calc(100vw-2rem))] bg-hoja p-6 text-tinta">
        <h2 id="t-equipo" className="text-xl font-bold">Usar en otro equipo</h2>
        <p className="mt-2">En el otro equipo, abre esta misma ventana y escribe este código. Sirve una vez y vence en diez minutos.</p>
        <p className="my-4 bg-marcador-suave py-3 text-center text-3xl font-bold tracking-wide">{codigo ?? '…'}</p>
        <form onSubmit={usar} className="grid gap-2"><label className="grid gap-1 font-semibold">¿Tienes un código de otro equipo?<input name="codigo" required autoComplete="off" className="campo font-normal" /></label>
          <p className="text-gris">Este equipo dejará de mostrar su espacio actual.</p>
          {error && <p role="alert" className="font-semibold text-rojo">{error}</p>}
          <div className="flex justify-between"><button className="boton">Abrir ese espacio</button><button type="button" className="boton-claro" onClick={() => ref.current?.close()}>Cerrar</button></div></form>
      </dialog>
    </>
  )
}
