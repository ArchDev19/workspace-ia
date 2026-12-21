/** El asistente sin IA: entiende órdenes sencillas y responde citando tus propios documentos. */
import { randomUUID } from 'node:crypto'
import { hora12, leerFecha, plano, relativo } from '@/lib/fechas'
import { claves, entender, resumirLocal, mejorTramo, oraciones } from '@/lib/texto'
import type { Evento, Op, Tarea } from '@/lib/tipos'
import * as e from './espacio'

const CREAR = /^(?:por favor,? )?(?:crea|crear|agrega|agregar|anota|anotar|anade|pon|recuerdame|hay que)(?:me)?(?: una?)?(?: nueva)?(?: tarea| recordatorio)?(?: (?:para|de|que|:))? /
const HECHA = /^(?:marca|completa|termina|termine|ya hice|ya|complete|tacha)(?: (?:como )?(?:hecha|lista))?(?: la tarea)?(?: de)? /

const comoTarea = (t: Tarea, hoy: string) => `${t.titulo}${t.fecha ? `, ${relativo(t.fecha, hoy)}${t.hora ? ` a las ${hora12(t.hora)}` : ''}` : ''}`

export function* responderLocal(espacio: string, pregunta: string, hoy: string): Generator<Evento> {
  const p = plano(pregunta.trim())
  const crear = CREAR.exec(`${p} `)
  if (crear) {
    const original = pregunta.trim().normalize('NFC'), leida = leerFecha(original.slice(Math.min(crear[0].length, original.length)), hoy)
    if (!leida.texto) return yield { tipo: 'texto', texto: 'Dime qué hay que hacer. Por ejemplo: «crea una tarea para llamar a Álvaro el martes a las 3».' }
    const titulo = leida.texto[0]!.toUpperCase() + leida.texto.slice(1)
    const proyecto = e.proyectos(espacio).find((x) => p.includes(plano(x.nombre)))
    const op: Op = { tipo: 'tarea:guardar', id: randomUUID(), titulo, proyectoId: proyecto?.id ?? null, fecha: leida.fecha, hora: leida.hora, hecha: false }
    e.guardar(espacio, op)
    yield { tipo: 'accion', accion: { texto: `Tarea creada: ${comoTarea(op, hoy)}`, deshacer: { tipo: 'tarea:borrar', id: op.id } } }
    return yield { tipo: 'texto', texto: leida.fecha ? 'Listo, quedó en tu calendario.' : 'Listo. No le puse fecha porque no la mencionaste.' }
  }
  const hecha = HECHA.exec(p)
  if (hecha) {
    const buscadas = claves(p.slice(hecha[0].length).replace(/\bcomo (?:hecha|lista)\b/, ''))
    const mejor = e.tareas(espacio).filter((t) => !t.hecha).map((t) => ({ t, n: buscadas.filter((b) => claves(t.titulo).some((c) => c.startsWith(b))).length })).sort((a, b) => b.n - a.n)[0]
    if (!mejor?.n) return yield { tipo: 'texto', texto: 'No encontré una tarea pendiente que se parezca a esa.' }
    const { id, titulo, proyectoId, fecha, hora } = mejor.t, op: Op = { tipo: 'tarea:guardar', id, titulo, proyectoId, fecha, hora, hecha: true }
    e.guardar(espacio, op)
    return yield { tipo: 'accion', accion: { texto: `Hecha: ${titulo}`, deshacer: { ...op, hecha: false } } }
  }
  if (/\bresum/.test(p)) {
    const buscadas = claves(p.replace(/\bresum\w*/, '').replace(/\b(?:documento|nota)\b/, ''))
    const h = buscadas.length ? e.buscar(espacio, buscadas.join(' '), hoy, 20).find((x) => x.clase !== 'tarea') : undefined
    const d = h && e.leerDocumento(espacio, h.id)
    if (!d) return yield { tipo: 'texto', texto: 'Dime cuál documento. Por ejemplo: «resume el contrato de arriendo».' }
    yield { tipo: 'texto', texto: `Lo principal de «${d.titulo}»:\n` }
    for (const f of resumirLocal(d.contenido)) {
      yield { tipo: 'texto', texto: `\n${f.texto}` }
      yield { tipo: 'cita', cita: { documentoId: d.id, titulo: d.titulo, tramo: f.tramos[0]! } }
    }
    return
  }
  const q = entender(pregunta, hoy, e.proyectos(espacio)), hallazgos = e.buscar(espacio, pregunta, hoy)
  if (q.clase === 'tarea' && (q.desde || q.hasta || q.proyectoId || !q.claves.length)) {
    const suyas = new Set(hallazgos.map((h) => h.id)), lista = e.tareas(espacio).filter((t) => suyas.has(t.id))
    return yield { tipo: 'texto', texto: lista.length ? `Tienes ${lista.length === 1 ? 'una tarea' : `${lista.length} tareas`}:\n${lista.map((t) => `\n${comoTarea(t, hoy)}`).join('')}` : 'No tienes nada pendiente ahí.' }
  }
  // Para una pregunta se contesta con las oraciones del documento que más palabras comparten con ella.
  const respuestas = hallazgos.filter((h) => h.clase !== 'tarea').flatMap((h) => {
    const d = e.leerDocumento(espacio, h.id)!, parrafo = mejorTramo(d.contenido, q.claves)
    return oraciones(d.contenido).map((o) => {
      const suyas = claves(o.texto), dentro = parrafo && o.desde >= parrafo.desde && o.hasta <= parrafo.hasta ? 0.5 : 0
      const enTitulo = claves(h.titulo).filter((c) => q.claves.some((b) => c.startsWith(b))).length * 0.4
      return { d, o, n: q.claves.filter((b) => suyas.some((s) => s.startsWith(b))).length + dentro + enTitulo + (/cuant|cuest|preci|vale/.test(p) && /\$/.test(o.texto) ? 1 : 0) }
    })
  }).filter((x) => x.n >= 1).sort((a, b) => b.n - a.n).slice(0, 2).filter((x, i, l) => x.n >= l[0]!.n - 0.6 || i === 0)
  if (respuestas.length) {
    yield { tipo: 'texto', texto: respuestas.length === 1 ? 'Esto es lo que encontré:\n' : 'Encontré esto:\n' }
    for (const { d, o } of respuestas) {
      yield { tipo: 'texto', texto: `\n${o.texto}` }
      yield { tipo: 'cita', cita: { documentoId: d.id, titulo: d.titulo, tramo: { desde: o.desde, hasta: o.hasta } } }
    }
    return
  }
  const deTareas = hallazgos.filter((h) => h.clase === 'tarea')
  if (deTareas.length) return yield { tipo: 'texto', texto: `Hay tareas sobre eso:\n${deTareas.slice(0, 5).map((h) => `\n${h.titulo}, ${h.fragmento.toLowerCase()}`).join('')}` }
  yield { tipo: 'texto', texto: 'No encontré nada sobre eso en tus documentos ni en tus tareas. Puedo crear tareas, buscar y resumir documentos.' }
}
