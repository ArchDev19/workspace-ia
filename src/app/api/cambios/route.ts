import { escuchar, guardar, NoEsta } from '@/lib/servidor/espacio'
import { conEspacio, error } from '@/lib/servidor/http'
import { Op } from '@/lib/tipos'

export const POST = conEspacio(async (espacio, p) => {
  const op = Op.safeParse(await p.json().catch(() => null))
  if (!op.success) return error(422, 'Ese cambio no es válido')
  try {
    guardar(espacio, op.data)
    return Response.json({ ok: true })
  } catch (e) {
    if (e instanceof NoEsta) return error(409, e.message)
    throw e
  }
})

/** Avisa a los demás equipos y pestañas de que algo cambió. */
export const GET = conEspacio((espacio, p) => {
  const codificar = new TextEncoder()
  let soltar = () => {}
  return new Response(new ReadableStream({
    start(c) {
      const mandar = (t: string) => { try { c.enqueue(codificar.encode(t)) } catch { soltar() } }
      const dejar = escuchar(espacio, () => mandar('data: cambio\n\n')), latido = setInterval(() => mandar(': sigo aquí\n\n'), 25_000)
      soltar = () => { dejar(); clearInterval(latido) }
      p.signal.addEventListener('abort', () => { soltar(); try { c.close() } catch { /* ya estaba cerrado */ } })
      mandar(': conectado\n\n')
    },
    cancel: () => soltar(),
  }), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform' } })
})
