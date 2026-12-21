'use client'
import { useState, type FormEvent } from 'react'
import { hora12, hoyLocal, leerFecha, relativo } from '@/lib/fechas'
import type { Tarea } from '@/lib/tipos'
import { useCambio, useEspacio } from './datos'

/** Se escribe como se habla y la fecha se reconoce sola. */
export function NuevaTarea({ proyectoId = null, fecha = null }: { proyectoId?: string | null; fecha?: string | null }) {
  const cambiar = useCambio()
  const [texto, setTexto] = useState('')
  const hoy = hoyLocal(), leida = leerFecha(texto, hoy), dia = leida.fecha ?? fecha
  const crear = (e: FormEvent) => {
    e.preventDefault()
    if (!leida.texto) return
    cambiar({ tipo: 'tarea:guardar', id: crypto.randomUUID(), titulo: leida.texto, proyectoId, fecha: dia, hora: leida.hora, hecha: false })
    setTexto('')
  }
  return (
    <form onSubmit={crear}>
      <div className="flex gap-2"><input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300} aria-label="Nueva tarea" placeholder="Llamar al electricista el martes a las 3" className="campo" autoComplete="off" /><button className="boton" disabled={!leida.texto}>Agregar</button></div>
      <p className="min-h-7 pt-1 text-gris" aria-live="polite">{leida.texto && (leida.fecha || leida.hora) && dia && <>Quedará para <span className="marcado marcado-fuerte text-tinta">{relativo(dia, hoy)}{leida.hora && ` a las ${hora12(leida.hora)}`}</span></>}</p>
    </form>
  )
}

export function ListaTareas({ tareas, conProyecto = true, vacio }: { tareas: Tarea[]; conProyecto?: boolean; vacio?: string }) {
  const cambiar = useCambio(), espacio = useEspacio()
  const [abierta, setAbierta] = useState<string>()
  const hoy = hoyLocal()
  if (!tareas.length) return vacio ? <p className="text-gris">{vacio}</p> : null
  return (
    <ul className="divide-y divide-linea">
      {tareas.map((t) => {
        const p = espacio?.proyectos.find((x) => x.id === t.proyectoId), tarde = !t.hecha && t.fecha !== null && t.fecha < hoy
        return (
          <li key={t.id} className="py-1.5">
            <div className="flex items-start gap-3">
              <input type="checkbox" checked={t.hecha} onChange={() => cambiar({ tipo: 'tarea:guardar', ...t, hecha: !t.hecha })} aria-label={`${t.hecha ? 'Volver a abrir' : 'Completar'}: ${t.titulo}`} className="mt-1 size-5 accent-petroleo" />
              <button onClick={() => setAbierta(abierta === t.id ? undefined : t.id)} aria-expanded={abierta === t.id} className="flex flex-1 flex-wrap items-baseline justify-between gap-x-4 text-left">
                <span className={t.hecha ? 'text-gris line-through' : 'font-medium'}>{t.titulo}</span>
                <span className="text-gris">{t.fecha && <span className={tarde ? 'font-semibold text-rojo' : ''}>{relativo(t.fecha, hoy)}{t.hora && `, ${hora12(t.hora)}`}</span>}{conProyecto && p && <span className="ml-3"><span className="mr-1.5 inline-block size-2.5 rounded-sm" style={{ background: p.color }} />{p.nombre}</span>}</span>
              </button>
            </div>
            {abierta === t.id && <Editar tarea={t} cerrar={() => setAbierta(undefined)} />}
          </li>)
      })}
    </ul>
  )
}

function Editar({ tarea: t, cerrar }: { tarea: Tarea; cerrar: () => void }) {
  const cambiar = useCambio(), espacio = useEspacio()
  const guardar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget), titulo = String(f.get('titulo')).trim()
    if (titulo) cambiar({ tipo: 'tarea:guardar', id: t.id, titulo, hecha: t.hecha, fecha: String(f.get('fecha')) || null, hora: String(f.get('hora')) || null, proyectoId: String(f.get('proyecto')) || null })
    cerrar()
  }
  return (
    <form onSubmit={guardar} className="my-2 ml-8 grid gap-3 rounded-lg bg-mesa/50 p-3 sm:grid-cols-3">
      <label className="grid gap-1 font-semibold sm:col-span-3">Tarea<input name="titulo" required maxLength={300} defaultValue={t.titulo} className="campo font-normal" /></label>
      <label className="grid gap-1 font-semibold">Día<input type="date" name="fecha" defaultValue={t.fecha ?? ''} className="campo font-normal" /></label>
      <label className="grid gap-1 font-semibold">Hora<input type="time" name="hora" defaultValue={t.hora ?? ''} className="campo font-normal" /></label>
      <label className="grid gap-1 font-semibold">Proyecto<select name="proyecto" defaultValue={t.proyectoId ?? ''} className="campo font-normal"><option value="">Ninguno</option>{espacio?.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
      <div className="flex gap-2 sm:col-span-3"><button className="boton">Guardar tarea</button><button type="button" className="boton-claro text-rojo" onClick={() => { cambiar({ tipo: 'tarea:borrar', id: t.id }); cerrar() }}>Borrar</button></div>
    </form>
  )
}
