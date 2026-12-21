'use client'
import Link from 'next/link'
import { useDeferredValue, useEffect, useRef, useState } from 'react'
import type { Hallazgo } from '@/lib/tipos'
import { useBusqueda, useEspacio } from './datos'

export function Buscador() {
  const dialogo = useRef<HTMLDialogElement>(null), lista = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const { data, isFetching } = useBusqueda(useDeferredValue(q)), espacio = useEspacio()
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dialogo.current?.showModal() } }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [])
  const mover = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const enlaces = [...(lista.current?.querySelectorAll('a') ?? [])], i = enlaces.indexOf(document.activeElement as HTMLAnchorElement)
    enlaces[Math.max(0, Math.min(enlaces.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
  }
  const destino = (h: Hallazgo) => {
    if (h.clase !== 'tarea') return `/d/${h.id}${h.tramo ? `?desde=${h.tramo.desde}&hasta=${h.tramo.hasta}` : ''}`
    const t = espacio?.tareas.find((x) => x.id === h.id)
    return t?.fecha ? `/calendario?dia=${t.fecha}` : t?.proyectoId ? `/p/${t.proyectoId}` : '/'
  }
  return (
    <>
      <button onClick={() => dialogo.current?.showModal()} className="flex min-h-10 items-center justify-between rounded-lg border border-[#7b8e96] bg-hoja px-3 text-gris"><span>Buscar</span><kbd className="hidden font-sans lg:inline">Ctrl K</kbd></button>
      <dialog ref={dialogo} aria-label="Buscar" onKeyDown={mover} onClick={(e) => { if (e.target === dialogo.current) dialogo.current?.close() }} className="mx-auto mt-[10vh] w-[min(42rem,calc(100vw-2rem))] bg-hoja text-tinta">
        <div className="p-4">
          <input enterKeyHint="search" autoComplete="off" autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en tareas, notas y documentos" placeholder="Busca como hablas: «tareas de la próxima semana»" className="campo text-lg" />
          <div ref={lista} className="mt-2 max-h-[60vh] overflow-y-auto" aria-busy={isFetching}>
            {q.trim().length < 2 ? <p className="p-3 text-gris">Prueba con «lo atrasado», «notas sobre arcilla» o «multa por pago tarde».</p>
              : data?.length === 0 ? <p className="p-3">Nada coincide con «{q}». Prueba con menos palabras.</p>
                : <ul>{data?.map((h) => (
                  <li key={h.id}><Link href={destino(h)} onClick={() => dialogo.current?.close()} className="block rounded-lg px-3 py-2.5 hover:bg-mesa/60">
                    <span className="font-semibold">{h.titulo}</span> <span className="text-gris">{h.clase === 'tarea' ? 'tarea' : h.clase}{h.proyecto && ` en ${h.proyecto}`}</span>
                    <span className="block text-gris">{h.tramo ? <span className="marcado text-tinta">{h.fragmento}</span> : h.fragmento}</span></Link></li>))}</ul>}
          </div>
        </div>
      </dialog>
    </>
  )
}
