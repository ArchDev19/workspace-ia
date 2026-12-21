'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { hoyLocal } from '@/lib/fechas'
import type { Cita, Evento, Mensaje } from '@/lib/tipos'
import { api, useCambio } from './datos'

const IDEAS = ['¿Qué tengo esta semana?', '¿Cuánto es la multa si me atraso en el arriendo?', 'Resume la reunión con las profesoras', 'Crea una tarea para llamar a Álvaro el martes a las 3']
const nuevo = (autor: Mensaje['autor'], texto: string): Mensaje => ({ id: crypto.randomUUID(), autor, texto, citas: [], acciones: [] })

export function Asistente({ conClaude, cerrar }: { conClaude: boolean; cerrar: () => void }) {
  const qc = useQueryClient(), cambiar = useCambio()
  const { data: lista = [] } = useQuery({ queryKey: ['mensajes'], queryFn: () => api<Mensaje[]>('/asistente'), staleTime: Infinity })
  const [respondiendo, setRespondiendo] = useState(false), [texto, setTexto] = useState(''), [deshechas, setDeshechas] = useState<string[]>([])
  const fin = useRef<HTMLDivElement>(null), corte = useRef<AbortController>(undefined)
  const poner = (f: (l: Mensaje[]) => Mensaje[]) => qc.setQueryData<Mensaje[]>(['mensajes'], (l) => f(l ?? []))
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }) }, [lista])

  const preguntar = async (pregunta: string) => {
    if (!pregunta.trim() || respondiendo) return
    const mio = nuevo('yo', pregunta.trim()), suyo = nuevo('asistente', '')
    const cambiarSuyo = (f: (m: Mensaje) => Mensaje) => poner((l) => l.map((m) => (m.id === suyo.id ? f(m) : m)))
    setTexto('')
    setRespondiendo(true)
    poner((l) => [...l, mio, suyo])
    corte.current = new AbortController()
    try {
      const r = await fetch('/api/asistente', { method: 'POST', signal: corte.current.signal, headers: { 'content-type': 'application/json', 'x-dia': hoyLocal() }, body: JSON.stringify({ id: mio.id, texto: mio.texto }) })
      if (!r.ok || !r.body) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error)
      let resto = ''
      for await (const trozo of r.body.pipeThrough(new TextDecoderStream()) as unknown as AsyncIterable<string>) {
        const lineas = (resto + trozo).split('\n')
        resto = lineas.pop()!
        for (const l of lineas) {
          const ev = JSON.parse(l) as Evento
          cambiarSuyo((m) => (ev.tipo === 'cita' ? { ...m, citas: [...m.citas, ev.cita] } : ev.tipo === 'accion' ? { ...m, acciones: [...m.acciones, ev.accion] } : { ...m, texto: m.texto + (ev.tipo === 'error' && m.texto ? '\n' : '') + ev.texto }))
        }
      }
    } catch (e) {
      if (!corte.current.signal.aborted) cambiarSuyo((m) => ({ ...m, texto: `${m.texto}\n${(e as Error).message && !(e instanceof TypeError) ? (e as Error).message : 'No hay conexión con el servidor. Inténtalo de nuevo.'}`.trim() }))
    }
    setRespondiendo(false)
    void qc.invalidateQueries({ queryKey: ['espacio'] })
  }
  const enviar = (e: FormEvent) => { e.preventDefault(); void preguntar(texto) }

  return (
    <div className="flex h-full flex-col gap-3 p-4 lg:py-8 lg:pl-0">
      <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Pregunta por tu trabajo</h2>
        {lista.length > 0 && <button className="boton-claro" onClick={() => { poner(() => []); void api('/asistente', { method: 'DELETE' }) }}>Limpiar</button>}
        <button className="boton-claro lg:hidden" onClick={cerrar}>Cerrar</button></div>
      <div className="flex-1 overflow-y-auto" role="log" aria-label="Conversación">
        {lista.length === 0 && <ul className="grid gap-2">{IDEAS.map((i) => <li key={i}><button className="w-full rounded-lg bg-hoja/70 px-3 py-2.5 text-left hover:bg-hoja" onClick={() => void preguntar(i)}>{i}</button></li>)}</ul>}
        <div className="grid gap-3">
          {lista.map((m) => m.autor === 'yo' ? <p key={m.id} className="ml-8 justify-self-end rounded-lg bg-petroleo px-3 py-2 text-white">{m.texto}</p> : (
            <div key={m.id} className="hoja grid gap-2 p-4">
              {m.texto ? <p className="whitespace-pre-line">{m.texto}</p> : respondiendo && !m.acciones.length && <p role="status" className="text-gris">Buscando…</p>}
              {m.acciones.map((a, i) => { const clave = `${m.id}-${i}`, ya = deshechas.includes(clave); return (
                <p key={clave} className="flex items-baseline justify-between gap-2 border-l-4 border-petroleo pl-3"><span className={ya ? 'line-through' : 'font-semibold'}>{a.texto}</span>{!ya && <button className="text-petroleo underline underline-offset-2" onClick={() => { cambiar(a.deshacer); setDeshechas([...deshechas, clave]) }}>Deshacer</button>}</p>) })}
              <Fuentes citas={m.citas} alIr={cerrar} />
            </div>))}
        </div>
        <div ref={fin} />
      </div>
      <form onSubmit={enviar} className="grid gap-2">
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} maxLength={4000} aria-label="Mensaje" placeholder="Pregunta, o pide que cree una tarea" className="campo field-sizing-content max-h-40 resize-none" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void preguntar(texto) } }} />
        <div className="flex items-center justify-between gap-3"><p className="text-sm text-gris">{conClaude ? 'Responde Claude. Revisa lo importante en la fuente.' : 'Modo local: busca y resume sin usar IA.'}</p>
          {respondiendo ? <button type="button" className="boton" onClick={() => corte.current?.abort()}>Detener</button> : <button className="boton" disabled={!texto.trim()}>Enviar</button>}</div>
      </form>
    </div>
  )
}

function Fuentes({ citas, alIr }: { citas: Cita[]; alIr: () => void }) {
  const unicas = citas.filter((c, i) => citas.findIndex((o) => o.documentoId === c.documentoId && o.tramo.desde === c.tramo.desde) === i)
  if (!unicas.length) return null
  return <ul className="grid gap-1 border-t border-linea pt-2">{unicas.map((c, i) => <li key={`${c.documentoId}-${c.tramo.desde}`}><Link href={`/d/${c.documentoId}?desde=${c.tramo.desde}&hasta=${c.tramo.hasta}`} onClick={alIr} className="hover:underline"><span className="marcado">{unicas.length > 1 ? `Ver frase ${i + 1} en` : 'Ver en'} {c.titulo}</span></Link></li>)}</ul>
}
