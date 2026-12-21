'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, use, useEffect, useRef, useState } from 'react'
import { useCambio, useDocumento, useEspacio, useResumir } from '@/componentes/datos'
import type { Documento, Tramo } from '@/lib/tipos'

export default function Pagina({ params }: { params: Promise<{ id: string }> }) { return <Suspense><Cargar id={use(params).id} /></Suspense> }

function Cargar({ id }: { id: string }) {
  const { data, error } = useDocumento(id)
  if (data) return <Vista key={id} d={data} />
  return error ? <><h1 className="text-3xl font-extrabold">{error.message}</h1><Link href="/" className="boton mt-5">Volver a Hoy</Link></> : null
}

function Vista({ d }: { d: Documento }) {
  const params = useSearchParams(), router = useRouter(), cambiar = useCambio(), resumir = useResumir(d.id), espacio = useEspacio()!
  const [editando, setEditando] = useState(params.has('editar')), [activa, setActiva] = useState<number>()
  const borrador = useRef({ titulo: d.titulo, contenido: d.contenido, proyectoId: d.proyectoId }), espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  const buscado = params.has('desde') ? { desde: Number(params.get('desde')), hasta: Number(params.get('hasta')) } : undefined
  const guardar = () => { clearTimeout(espera.current); espera.current = undefined; cambiar({ tipo: 'documento:guardar', id: d.id, clase: d.clase, ...borrador.current }) }
  const escribir = (x: Partial<typeof borrador.current>) => { borrador.current = { ...borrador.current, ...x }; clearTimeout(espera.current); espera.current = setTimeout(guardar, 600) }
  const ultimoGuardar = useRef(guardar)
  ultimoGuardar.current = guardar
  useEffect(() => () => { if (espera.current) ultimoGuardar.current() }, []) // no perder lo último al salir

  const frases = d.resumen?.frases ?? [], fuertes = activa !== undefined ? (frases[activa]?.tramos ?? []) : buscado && !Number.isNaN(buscado.desde) ? [buscado] : []
  const ver = (i: number | undefined, ir = false) => { setActiva(i); if (ir) requestAnimationFrame(() => document.querySelector('.marcado-fuerte[data-tramo]')?.scrollIntoView({ block: 'center' })) }
  useEffect(() => { if (params.has('desde')) document.querySelector('.marcado-fuerte[data-tramo]')?.scrollIntoView({ block: 'center' }) }, [params])
  const alternar = () => {
    if (editando && espera.current) guardar()
    borrador.current = { titulo: editando ? borrador.current.titulo : d.titulo, contenido: editando ? borrador.current.contenido : d.contenido, proyectoId: borrador.current.proyectoId }
    setEditando(!editando)
  }
  return (
    <article className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Proyecto" className="campo w-auto" value={d.proyectoId ?? borrador.current.proyectoId ?? ''} onChange={(e) => { borrador.current.proyectoId = e.target.value || null; guardar() }}><option value="">Sin proyecto</option>{espacio.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
        <span className="mr-auto" />
        <button className="boton-claro text-rojo" onClick={() => { if (!confirm(`¿Borrar «${d.titulo || 'Sin título'}»? No se puede deshacer.`)) return; clearTimeout(espera.current); espera.current = undefined; cambiar({ tipo: 'documento:borrar', id: d.id }); router.push('/') }}>Borrar</button>
        <button className="boton-claro" onClick={alternar}>{editando ? 'Terminar' : 'Editar'}</button>
        {!editando && d.contenido.length > 200 && !d.resumen && <button className="boton" disabled={resumir.isPending} onClick={() => resumir.mutate()}>{resumir.isPending ? 'Leyendo…' : 'Resumir'}</button>}
      </div>
      {resumir.error && <p role="alert" className="font-semibold text-rojo">{resumir.error.message}</p>}
      {!editando && d.resumen && (
        <section aria-labelledby="t-resumen" className="rounded-sm border-l-8 border-marcador bg-hoja/60 p-5">
          <h2 id="t-resumen" className="text-lg font-bold">En resumen</h2>
          <ul className="mt-2 grid gap-1">{frases.map((f, i) => <li key={i}><button className={`w-full rounded-lg px-3 py-2 text-left ${activa === i ? 'bg-marcador-suave' : 'hover:bg-mesa/70'}`} onMouseEnter={() => ver(i)} onMouseLeave={() => ver(undefined)} onFocus={() => ver(i)} onClick={() => ver(i, true)}>{f.texto}</button></li>)}</ul>
          <p className="mt-2 text-gris">{d.resumen.conIA ? 'Escrito por Claude.' : 'Frases elegidas del propio texto, sin IA.'} Toca una frase para ver de dónde sale.</p>
        </section>)}
      <div className="hoja px-6 py-8 sm:px-12">
        {editando ? <>
          <input defaultValue={borrador.current.titulo} autoFocus onChange={(e) => escribir({ titulo: e.target.value })} maxLength={200} aria-label="Título" placeholder="Título" className="w-full font-lectura text-3xl font-bold placeholder:text-gris" />
          <textarea defaultValue={borrador.current.contenido} onChange={(e) => escribir({ contenido: e.target.value })} maxLength={200_000} aria-label="Texto" placeholder="Escribe o pega el texto. Empieza una línea con # para un subtítulo." className="mt-5 field-sizing-content min-h-[50vh] w-full resize-none font-lectura text-lg leading-relaxed placeholder:text-gris" />
        </> : <>
          <h1 className="font-lectura text-3xl leading-tight font-bold text-balance">{d.titulo || 'Sin título'}</h1>
          <Texto contenido={d.contenido} titulo={d.titulo} suaves={frases.flatMap((f) => f.tramos)} fuertes={fuertes} />
          {!d.contenido && <p className="mt-5 text-gris">Todavía no tiene texto. Pulsa Editar para escribir.</p>}
        </>}
      </div>
    </article>
  )
}

/** Pinta el texto y pasa el marcador por los tramos citados, sin alterar una sola letra. */
function Texto({ contenido, titulo, suaves, fuertes }: { contenido: string; titulo: string; suaves: Tramo[]; fuertes: Tramo[] }) {
  return <div className="mt-5 max-w-[68ch] font-lectura text-lg leading-relaxed">{[...contenido.matchAll(/[^\n]+/g)].map((m) => {
    const nivel = /^(#+) /.exec(m[0]), desde = m.index + (nivel?.[0].length ?? 0), hasta = m.index + m[0].length
    if (nivel?.[1]!.length === 1 && m.index === 0 && contenido.slice(desde, hasta).trim().startsWith(titulo.slice(0, 15))) return null // el título ya está arriba
    const cortes = [...new Set([desde, hasta, ...[...suaves, ...fuertes].flatMap((t) => [t.desde, t.hasta]).filter((n) => n > desde && n < hasta)])].sort((a, b) => a - b)
    const partes = cortes.slice(0, -1).map((a, i) => {
      const b = cortes[i + 1]!, dentro = (t: Tramo) => t.desde <= a && t.hasta >= b, fuerte = fuertes.some(dentro)
      return fuerte || suaves.some(dentro) ? <mark key={a} data-tramo className={`marcado ${fuerte ? 'marcado-fuerte' : ''}`}>{contenido.slice(a, b)}</mark> : contenido.slice(a, b)
    })
    return nivel ? <h2 key={m.index} className="mt-7 mb-1 text-xl font-bold">{partes}</h2> : <p key={m.index} className="mb-4">{partes}</p>
  })}</div>
}
