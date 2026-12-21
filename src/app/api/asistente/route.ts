import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { responderClaude } from '@/lib/servidor/claude'
import { agregarMensaje, borrarMensajes, conClaude, mensajes, mensajesDeHoy } from '@/lib/servidor/espacio'
import { conEspacio, diaDe, error } from '@/lib/servidor/http'
import { responderLocal } from '@/lib/servidor/local'
import type { Evento, Mensaje } from '@/lib/tipos'

const POR_DIA = Number(process.env.MENSAJES_POR_DIA ?? 100)
export const GET = conEspacio((espacio) => Response.json(mensajes(espacio)))
export const DELETE = conEspacio((espacio) => { borrarMensajes(espacio); return Response.json({ ok: true }) })

/** Responde una línea JSON por evento, a medida que se escribe. */
export const POST = conEspacio(async (espacio, p) => {
  const cuerpo = z.object({ id: z.uuid(), texto: z.string().trim().min(1).max(4000) }).safeParse(await p.json().catch(() => null))
  if (!cuerpo.success) return error(422, 'Escribe un mensaje de hasta 4.000 letras')
  const claude = conClaude()
  if (claude && mensajesDeHoy(espacio) >= POR_DIA * 2) return error(429, 'Llegaste al límite de mensajes de hoy')
  const { id, texto } = cuerpo.data, previos = mensajes(espacio, 20), hoy = diaDe(p)
  agregarMensaje(espacio, { id, autor: 'yo', texto, citas: [], acciones: [] })

  const codificar = new TextEncoder(), cortar = new AbortController()
  return new Response(new ReadableStream({
    async start(c) {
      const r: Mensaje = { id: randomUUID(), autor: 'asistente', texto: '', citas: [], acciones: [] }
      const mandar = (ev: Evento) => {
        if (ev.tipo === 'texto') r.texto += ev.texto
        if (ev.tipo === 'cita') r.citas.push(ev.cita)
        if (ev.tipo === 'accion') r.acciones.push(ev.accion)
        if (ev.tipo === 'error') r.texto += `${r.texto ? '\n' : ''}${ev.texto}`
        try { c.enqueue(codificar.encode(`${JSON.stringify(ev)}\n`)) } catch { cortar.abort() }
      }
      try {
        for await (const ev of claude ? responderClaude(espacio, previos, texto, hoy, cortar.signal) : responderLocal(espacio, texto, hoy)) mandar(ev)
      } catch (e) {
        if (!cortar.signal.aborted) {
          console.error('Asistente:', (e as Error).message)
          mandar({ tipo: 'error', texto: 'No pude completar la respuesta. Inténtalo de nuevo en un momento.' })
        }
      }
      if (r.texto || r.acciones.length) agregarMensaje(espacio, r)
      try { c.close() } catch { /* la persona cerró la página */ }
    },
    cancel: () => cortar.abort(),
  }), { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-cache, no-transform' } })
})
