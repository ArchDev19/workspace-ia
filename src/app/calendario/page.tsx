'use client'
import { useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { useEspacio } from '@/componentes/datos'
import { ListaTareas, NuevaTarea } from '@/componentes/Tareas'
import { hora12, hoyLocal, largo, lunesDe, mas, mesYAno } from '@/lib/fechas'

export default function Pagina() { return <Suspense><Calendario /></Suspense> }

function Calendario() {
  const { tareas, proyectos } = useEspacio()!, hoy = hoyLocal(), pedido = useSearchParams().get('dia')
  const inicial = pedido && /^\d{4}-\d\d-\d\d$/.test(pedido) ? pedido : hoy
  const [dia, setDia] = useState(inicial), [visto, setVisto] = useState(inicial)
  if (visto !== inicial) { setVisto(inicial); setDia(inicial) } // llegó desde otra búsqueda
  const mes = dia.slice(0, 7), inicio = lunesDe(`${mes}-01`), dias = Array.from({ length: 42 }, (_, i) => mas(inicio, i)).filter((_, i, l) => i < 35 || l[35]!.startsWith(mes))
  const porDia = Map.groupBy(tareas.filter((t) => t.fecha), (t) => t.fecha!), color = (id: string | null) => proyectos.find((p) => p.id === id)?.color ?? '#4a5d65'
  const irA = (n: number) => { const [a, m] = mes.split('-').map(Number) as [number, number]; setDia(new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10)) }
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2"><h1 className="mr-auto text-4xl leading-tight font-extrabold tracking-tight first-letter:uppercase">{mesYAno(dia)}</h1>
        <button className="boton-claro" onClick={() => irA(-1)}>Mes anterior</button><button className="boton-claro" onClick={() => setDia(hoy)}>Hoy</button><button className="boton-claro" onClick={() => irA(1)}>Mes siguiente</button></div>
      <div className="hoja p-0">
        <div className="grid grid-cols-7 border-b border-linea text-center font-semibold text-gris" aria-hidden="true">{['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((d) => <span key={d} className="py-2">{d}</span>)}</div>
        <div className="grid grid-cols-7">
          {dias.map((d, i) => {
            const suyas = porDia.get(d) ?? [], fuera = !d.startsWith(mes)
            return (
              <button key={d} onClick={() => setDia(d)} aria-pressed={d === dia} aria-label={`${largo(d)}, ${suyas.length} ${suyas.length === 1 ? 'tarea' : 'tareas'}`}
                className={`flex min-h-16 min-w-0 flex-col gap-1 border-linea p-1.5 text-left sm:min-h-26 ${i % 7 ? 'border-l' : ''} ${i > 6 ? 'border-t' : ''} ${d === dia ? 'bg-marcador-suave' : 'hover:bg-mesa/40'} ${fuera ? 'text-gris' : ''}`}>
                <span className={`w-fit font-semibold tabular-nums ${d === hoy ? 'rounded-md bg-petroleo px-1.5 text-white' : 'px-1'}`}>{Number(d.slice(8))}</span>
                {suyas.slice(0, 2).map((t) => <span key={t.id} className={`hidden border-l-4 pl-1.5 text-sm leading-tight break-words sm:line-clamp-2 ${t.hecha ? 'text-gris line-through' : ''}`} style={{ borderColor: color(t.proyectoId) }}>{t.hora && `${hora12(t.hora).replace(':00', '').replace(/ (.)\. m\./, '$1')} `}{t.titulo}</span>)}
                {suyas.length > 2 && <span className="hidden pl-1 text-sm text-gris sm:block">{suyas.length - 2} más</span>}
                <span className="flex gap-1 px-1 sm:hidden">{suyas.slice(0, 4).map((t) => <i key={t.id} className="size-2 rounded-full" style={{ background: color(t.proyectoId) }} />)}</span>
              </button>)
          })}
        </div>
      </div>
      <section className="hoja" aria-live="polite"><h2 className="mb-2 text-lg font-bold first-letter:uppercase">{largo(dia)}</h2><NuevaTarea key={dia} fecha={dia} /><ListaTareas tareas={porDia.get(dia) ?? []} vacio="Nada para este día." /></section>
    </div>
  )
}
