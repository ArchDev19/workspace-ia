'use client'
import { Documentos } from '@/componentes/Documentos'
import { useEspacio } from '@/componentes/datos'
import { ListaTareas, NuevaTarea } from '@/componentes/Tareas'
import { hoyLocal, largo, mas } from '@/lib/fechas'

export default function Hoy() {
  const { tareas, documentos } = useEspacio()!, hoy = hoyLocal(), abiertas = tareas.filter((t) => !t.hecha)
  const atrasadas = abiertas.filter((t) => t.fecha && t.fecha < hoy), deHoy = tareas.filter((t) => t.fecha === hoy), pronto = abiertas.filter((t) => t.fecha && t.fecha > hoy && t.fecha <= mas(hoy, 7)), sinFecha = abiertas.filter((t) => !t.fecha)
  return (
    <div className="grid gap-7">
      <h1 className="text-4xl leading-tight font-extrabold tracking-tight first-letter:uppercase">{largo(hoy)}</h1>
      <section className="hoja" aria-label="Tareas">
        <NuevaTarea fecha={hoy} />
        {atrasadas.length > 0 && <><h2 className="mt-2 mb-1 text-lg font-bold">Atrasado</h2><ListaTareas tareas={atrasadas} /></>}
        <h2 className="mt-4 mb-1 text-lg font-bold">Para hoy</h2><ListaTareas tareas={deHoy} vacio="Nada para hoy." />
        {pronto.length > 0 && <><h2 className="mt-5 mb-1 text-lg font-bold">Esta semana</h2><ListaTareas tareas={pronto} /></>}
        {sinFecha.length > 0 && <><h2 className="mt-5 mb-1 text-lg font-bold">Sin fecha</h2><ListaTareas tareas={sinFecha} /></>}
      </section>
      <section aria-label="Documentos y notas recientes"><Documentos lista={documentos.slice(0, 6)} /></section>
    </div>
  )
}
