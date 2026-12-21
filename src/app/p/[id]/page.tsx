'use client'
import Link from 'next/link'
import { use } from 'react'
import { Documentos } from '@/componentes/Documentos'
import { useEspacio } from '@/componentes/datos'
import { ListaTareas, NuevaTarea } from '@/componentes/Tareas'

export default function PaginaProyecto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { proyectos, tareas, documentos } = useEspacio()!, p = proyectos.find((x) => x.id === id)
  if (!p) return <><h1 className="text-3xl font-extrabold">Ese proyecto no existe</h1><Link href="/" className="boton mt-5">Volver a Hoy</Link></>
  const suyas = tareas.filter((t) => t.proyectoId === id), hechas = suyas.filter((t) => t.hecha)
  return (
    <div className="grid gap-7">
      <div><h1 className="border-l-8 pl-4 text-4xl leading-tight font-extrabold tracking-tight" style={{ borderColor: p.color }}>{p.nombre}</h1>
        {suyas.length > 0 && <p className="mt-2 pl-6 text-gris">{hechas.length} de {suyas.length} tareas hechas</p>}</div>
      <section className="hoja" aria-label="Tareas"><NuevaTarea proyectoId={id} /><ListaTareas tareas={suyas.filter((t) => !t.hecha)} conProyecto={false} vacio="No queda nada pendiente." />
        {hechas.length > 0 && <details className="mt-4"><summary className="font-semibold">Hechas ({hechas.length})</summary><ListaTareas tareas={hechas} conProyecto={false} /></details>}</section>
      <section aria-label="Documentos y notas"><Documentos lista={documentos.filter((d) => d.proyectoId === id)} proyectoId={id} /></section>
    </div>
  )
}
