import { z } from 'zod'

const id = z.uuid(), dia = z.iso.date()
export const COLORES = ['#0b5567', '#9c3d10', '#4a4fa3', '#2f6b3a', '#8b2f62', '#6b5410'] as const

/** Todo cambio es una de estas operaciones. El navegador la aplica ya y el servidor la guarda. */
export const Op = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('proyecto:crear'), id, nombre: z.string().trim().min(1).max(80), color: z.enum(COLORES) }),
  z.object({
    tipo: z.literal('tarea:guardar'), id, titulo: z.string().trim().min(1).max(300), proyectoId: id.nullable(), fecha: dia.nullable(),
    hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(), hecha: z.boolean(),
  }),
  z.object({ tipo: z.literal('tarea:borrar'), id }),
  z.object({ tipo: z.literal('documento:guardar'), id, clase: z.enum(['documento', 'nota']), proyectoId: id.nullable(), titulo: z.string().trim().max(200), contenido: z.string().max(200_000) }),
  z.object({ tipo: z.literal('documento:borrar'), id }),
])
export type Op = z.infer<typeof Op>

export interface Proyecto { id: string; nombre: string; color: string }
export interface Tarea { id: string; titulo: string; proyectoId: string | null; fecha: string | null; hora: string | null; hecha: boolean }
/** En las listas viaja un extracto; el texto completo se pide al abrirlo. */
export interface Ficha { id: string; clase: 'documento' | 'nota'; proyectoId: string | null; titulo: string; extracto: string; actualizado: number }
export interface Documento extends Ficha { contenido: string; resumen: Resumen | null }
export interface Espacio { proyectos: Proyecto[]; tareas: Tarea[]; documentos: Ficha[]; conClaude: boolean }

/** Cada frase apunta al trozo del documento que la sostiene. */
export interface Tramo { desde: number; hasta: number }
export interface Frase { texto: string; tramos: Tramo[] }
export interface Resumen { frases: Frase[]; conIA: boolean }

export interface Hallazgo { clase: 'tarea' | 'documento' | 'nota'; id: string; titulo: string; fragmento: string; proyecto: string | null; tramo: Tramo | null }
export interface Cita { documentoId: string; titulo: string; tramo: Tramo }
export interface Mensaje { id: string; autor: 'yo' | 'asistente'; texto: string; citas: Cita[]; acciones: Accion[] }
export interface Accion { texto: string; deshacer: Op }
export type Evento = { tipo: 'texto'; texto: string } | { tipo: 'cita'; cita: Cita } | { tipo: 'accion'; accion: Accion } | { tipo: 'error'; texto: string }

export const extracto = (contenido: string) => contenido.replace(/^#+ .*$/m, '').replace(/\s+/g, ' ').trim().slice(0, 180)
const porFecha = (a: Tarea, b: Tarea) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9') || (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.titulo.localeCompare(b.titulo, 'es')
const poner = <T extends { id: string }>(lista: T[], x: T) => [...lista.filter((y) => y.id !== x.id), x]

export function aplicar(e: Espacio, op: Op): Espacio {
  switch (op.tipo) {
    case 'proyecto:crear': return { ...e, proyectos: poner(e.proyectos, { id: op.id, nombre: op.nombre, color: op.color }) }
    case 'tarea:guardar': { const { tipo: _, ...t } = op; return { ...e, tareas: poner(e.tareas, t).sort(porFecha) } }
    case 'tarea:borrar': return { ...e, tareas: e.tareas.filter((t) => t.id !== op.id) }
    case 'documento:guardar': return { ...e, documentos: [{ id: op.id, clase: op.clase, proyectoId: op.proyectoId, titulo: op.titulo, extracto: extracto(op.contenido), actualizado: Date.now() }, ...e.documentos.filter((d) => d.id !== op.id)] }
    case 'documento:borrar': return { ...e, documentos: e.documentos.filter((d) => d.id !== op.id) }
  }
}
