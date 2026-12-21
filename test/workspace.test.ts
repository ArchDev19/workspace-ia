import Anthropic from '@anthropic-ai/sdk'
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { leerFecha } from '@/lib/fechas'
import * as e from '@/lib/servidor/espacio'
import { frasesDe, responderClaude, resumirClaude, usarCliente } from '@/lib/servidor/claude'
import { responderLocal } from '@/lib/servidor/local'
import { entender, oraciones, raiz, resumirLocal } from '@/lib/texto'
import { aplicar, type Evento, type Op } from '@/lib/tipos'

const HOY = '2026-12-18' // viernes
let espacio: string
beforeEach(() => { espacio = e.crearEspacio(HOY).espacio })
afterEach(() => usarCliente(undefined))
const titulos = (q: string) => e.buscar(espacio, q, HOY).map((h) => h.titulo)
const decir = (q: string) => {
  const ev = [...responderLocal(espacio, q, HOY)]
  return { texto: ev.map((x) => (x.tipo === 'texto' ? x.texto : '')).join(''), citas: ev.flatMap((x) => (x.tipo === 'cita' ? [x.cita] : [])), acciones: ev.flatMap((x) => (x.tipo === 'accion' ? [x.accion] : [])) }
}

test.each([
  ['Llamar a Rosa el viernes a las 3 pm', 'Llamar a Rosa', '2026-12-25', '15:00'], ['pagar mañana', 'pagar', '2026-12-19', null], ['pasado mañana medir', 'medir', '2026-12-20', null],
  ['Entregar el 5 de enero', 'Entregar', '2027-01-05', null], ['Entregar antes del 24/12', 'Entregar', '2026-12-24', null], ['revisar en 3 días', 'revisar', '2026-12-21', null],
  ['Reunión a las 4', 'Reunión', HOY, '16:00'], ['Reunión el lunes a las 9:30', 'Reunión', '2026-12-21', '09:30'], ['Comprar 3 sillas', 'Comprar 3 sillas', null, null], ['cita el 31/02', 'cita el 31/02', null, null],
])('lee la fecha de «%s»', (frase, texto, fecha, hora) => {
  expect(leerFecha(frase, HOY)).toEqual({ texto, fecha, hora })
})

test('junta variantes de una palabra', () => {
  expect(new Set(['pagar', 'pago', 'pagos'].map(raiz)).size).toBe(1)
  expect(new Set(['estantería', 'estanterias'].map(raiz)).size).toBe(1)
  expect(raiz('horno')).not.toBe(raiz('hora'))
})

test('entiende búsquedas escritas como se habla', () => {
  expect(entender('tareas de la próxima semana', HOY, [])).toMatchObject({ clase: 'tarea', hecha: false, desde: '2026-12-21', hasta: '2026-12-27', claves: [] })
  expect(titulos('lo atrasado')).toEqual(['Transferir el depósito'])
  expect(titulos('¿qué tengo hoy?')).toEqual(['Firmar el contrato con don Hernán', 'Pedir cotización del circuito de 220 voltios'])
  expect(titulos('notas sobre arcilla')).toEqual(['Proveedores de arcilla'])
  expect(titulos('tareas hechas')).toEqual(['Reservar el local'])
  expect(titulos('subarrendar')).toEqual(['Contrato de arriendo del local'])
  expect(titulos('MULTAS')[0]).toBe('Contrato de arriendo del local')
  expect(titulos('"; DROP TABLE')).toEqual([])
  expect(titulos('')).toEqual([])
})

test('cada hallazgo señala el párrafo exacto', () => {
  const h = e.buscar(espacio, 'multa por pago atrasado', HOY)[0]!, d = e.leerDocumento(espacio, h.id)!
  expect(d.contenido.slice(h.tramo!.desde, h.tramo!.hasta)).toContain('multa del 3 %')
})

test('el resumen local cita frases textuales y no parte los números', () => {
  const d = e.leerDocumento(espacio, e.buscar(espacio, 'contrato de arriendo', HOY)[0]!.id)!, frases = resumirLocal(d.contenido)
  expect(frases.length).toBeGreaterThanOrEqual(3)
  for (const f of frases) expect(d.contenido.slice(f.tramos[0]!.desde, f.tramos[0]!.hasta)).toBe(f.texto)
  expect(oraciones('Vale $2.850.000 al mes. Se paga ya.').map((o) => o.texto)).toEqual(['Vale $2.850.000 al mes.', 'Se paga ya.'])
})

test('el asistente local crea tareas con fecha y se pueden deshacer', () => {
  const r = decir('Crea una tarea para llamar a Álvaro el martes a las 3')
  expect(r.acciones[0]!.texto).toBe('Tarea creada: Llamar a Álvaro, martes a las 3:00 p. m.')
  expect(e.tareas(espacio).find((t) => t.titulo === 'Llamar a Álvaro')).toMatchObject({ fecha: '2026-12-22', hora: '15:00' })
  e.guardar(espacio, r.acciones[0]!.deshacer)
  expect(e.tareas(espacio).some((t) => t.titulo === 'Llamar a Álvaro')).toBe(false)
  expect(decir('ya transferí el depósito').acciones[0]!.texto).toBe('Hecha: Transferir el depósito')
})

test('el asistente local responde citando el documento', () => {
  const r = decir('¿cuánto es la multa si me atraso en el pago?')
  expect(r.texto).toContain('multa del 3 %')
  expect(r.citas[0]!.titulo).toBe('Contrato de arriendo del local')
  expect(decir('¿cuánto pesa el horno?').texto).toContain('190 kilos')
  expect(decir('resume la reunión con las profesoras').citas.length).toBeGreaterThanOrEqual(2)
  expect(decir('¿quién ganó el mundial?').texto).toMatch('No encontré nada')
})

test('el navegador y el servidor quedan con lo mismo', () => {
  const antes = e.leerEspacio(espacio), p = antes.proyectos[0]!.id
  const ops: Op[] = [
    { tipo: 'tarea:guardar', id: randomUUID(), titulo: 'Nueva', proyectoId: p, fecha: HOY, hora: '08:00', hecha: false }, { tipo: 'tarea:borrar', id: antes.tareas[0]!.id },
    { tipo: 'documento:guardar', id: randomUUID(), clase: 'nota', proyectoId: null, titulo: 'N', contenido: '# T\nhola  mundo' }, { tipo: 'documento:borrar', id: antes.documentos[0]!.id }]
  for (const op of ops) e.guardar(espacio, op)
  const limpio = (x: typeof antes) => ({ ...x, documentos: x.documentos.map((d) => ({ ...d, actualizado: 0 })).sort((a, b) => a.id.localeCompare(b.id)) })
  expect(limpio(ops.reduce(aplicar, antes))).toEqual(limpio(e.leerEspacio(espacio)))
})

test('lo que lee el servidor se puede enviar al navegador', () => {
  const { proyectos, tareas, documentos } = e.leerEspacio(espacio)
  for (const x of [...proyectos, ...tareas, ...documentos]) expect(Object.getPrototypeOf(x)).toBe(Object.prototype)
})

test('cada espacio es privado y el código sirve una sola vez', () => {
  const otro = e.crearEspacio(HOY).espacio, doc = e.leerEspacio(espacio).documentos[0]!, ajeno = e.leerEspacio(espacio).proyectos[0]!.id
  expect(e.leerDocumento(otro, doc.id)).toBeUndefined()
  expect(() => e.guardar(otro, { tipo: 'tarea:guardar', id: randomUUID(), titulo: 'x', proyectoId: ajeno, fecha: null, hora: null, hecha: false })).toThrow('ya no existe')
  const codigo = e.crearCodigo(espacio)
  expect(e.espacioDe(e.usarCodigo(codigo.toLowerCase()))).toBe(espacio)
  expect(e.usarCodigo(codigo)).toBeUndefined()
})

test('el resumen guardado se borra al cambiar el texto, no al cambiar el título', () => {
  const d = e.leerDocumento(espacio, e.leerEspacio(espacio).documentos[0]!.id)!
  const op = { tipo: 'documento:guardar', id: d.id, clase: d.clase, proyectoId: d.proyectoId, titulo: 'Otro', contenido: d.contenido } as const
  e.guardarResumen(espacio, d, { frases: [{ texto: 'x', tramos: [] }], conIA: false })
  e.guardar(espacio, op)
  expect(e.leerDocumento(espacio, d.id)!.resumen).not.toBeNull()
  e.guardar(espacio, { ...op, contenido: 'nuevo' })
  expect(e.leerDocumento(espacio, d.id)!.resumen).toBeNull()
})

// ---------- Claude: el SDK real contra respuestas simuladas ----------
type Trozo = Record<string, unknown>
function simular(...respuestas: (Trozo[] | object)[]) {
  const pedidos: { cuerpo: Record<string, any>; cabeceras: Headers }[] = []
  usarCliente(new Anthropic({ apiKey: 'prueba', maxRetries: 0, fetch: async (_, init) => {
    pedidos.push({ cuerpo: JSON.parse(String(init!.body)), cabeceras: new Headers(init!.headers) })
    const r = respuestas.shift()!
    return Array.isArray(r) ? new Response(r.map((x) => `event: ${x.type}\ndata: ${JSON.stringify(x)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } }) : Response.json(r)
  } }))
  return pedidos
}
const base = { id: 'msg', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }
const flujo = (razon: string, ...bloques: [Trozo, ...Trozo[]][]): Trozo[] => [{ type: 'message_start', message: base },
  ...bloques.flatMap(([inicio, ...deltas], index) => [{ type: 'content_block_start', index, content_block: inicio }, ...deltas.map((delta) => ({ type: 'content_block_delta', index, delta })), { type: 'content_block_stop', index }]),
  { type: 'message_delta', delta: { stop_reason: razon, stop_sequence: null }, usage: { output_tokens: 5 } }, { type: 'message_stop' }]
const usar = (name: string, input: object): [Trozo, Trozo] => [{ type: 'tool_use', id: `t_${name}`, name, input: {} }, { type: 'input_json_delta', partial_json: JSON.stringify(input) }]
const juntar = async (g: AsyncGenerator<Evento>) => { const r: Evento[] = []; for await (const x of g) r.push(x); return r }

test('con Claude: busca, cita el párrafo y crea la tarea', async () => {
  const doc = e.buscar(espacio, 'contrato de arriendo', HOY)[0]!, texto = e.leerDocumento(espacio, doc.id)!.contenido, citado = texto.split('\n').find((l) => l.includes('multa'))!
  const pedidos = simular(
    flujo('tool_use', usar('buscar', { consulta: 'multa contrato' })),
    flujo('tool_use', usar('guardar_tarea', { id: null, titulo: 'Pagar arriendo', fecha: '2027-01-05', hora: null, proyectoId: null, hecha: false })),
    flujo('end_turn', [{ type: 'text', text: '' }, { type: 'text_delta', text: 'Te cobran el 3 %.' },
      { type: 'citations_delta', citation: { type: 'search_result_location', source: doc.id, title: doc.titulo, cited_text: citado, search_result_index: 0, start_block_index: 5, end_block_index: 6 } }]))
  const ev = await juntar(responderClaude(espacio, [{ id: '1', autor: 'yo', texto: 'hola', citas: [], acciones: [] }, { id: '2', autor: 'asistente', texto: 'Hola', citas: [], acciones: [] }], '¿multa?', HOY))
  const { cuerpo, cabeceras } = pedidos[0]!
  expect(cuerpo).toMatchObject({ model: 'claude-opus-5-5', fallbacks: 'default', stream: true })
  expect(cabeceras.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01')
  expect(cuerpo.messages.map((m: Trozo) => m.role)).toEqual(['user', 'assistant', 'user'])
  const resultado = pedidos[1]!.cuerpo.messages.at(-1).content[0].content[0]
  expect(resultado).toMatchObject({ type: 'search_result', source: doc.id, citations: { enabled: true } })
  expect(ev.map((x) => x.tipo)).toEqual(['accion', 'texto', 'cita'])
  const cita = ev.find((x) => x.tipo === 'cita')!.cita
  expect(texto.slice(cita.tramo.desde, cita.tramo.hasta)).toBe(citado)
  expect(e.tareas(espacio).some((t) => t.titulo === 'Pagar arriendo')).toBe(true)
})

test('con Claude: explica un rechazo en vez de callar', async () => {
  simular(flujo('refusal'))
  expect(await juntar(responderClaude(espacio, [], 'x', HOY))).toEqual([{ tipo: 'error', texto: 'No puedo ayudar con esa petición.' }])
})

test('con Claude: el resumen une los trozos en frases con sus citas', async () => {
  const d = e.leerDocumento(espacio, e.buscar(espacio, 'contrato de arriendo', HOY)[0]!.id)!
  const cita = (t: string) => ({ type: 'char_location', cited_text: t, document_index: 0, document_title: null, start_char_index: d.contenido.indexOf(t), end_char_index: 0, file_id: null })
  const content = [{ type: 'text', text: 'Cuesta ', citations: null }, { type: 'text', text: '$2.850.000 al mes', citations: [cita('El arriendo es de $2.850.000 al mes')] }, { type: 'text', text: '.\nDura dos años.', citations: [cita('El contrato dura dos años')] }]
  const pedidos = simular({ ...base, content, stop_reason: 'end_turn' }, { ...base, content: [], stop_reason: 'max_tokens' })
  const frases = await resumirClaude(d)
  expect(frases.map((f) => f.texto)).toEqual(['Cuesta $2.850.000 al mes.', 'Dura dos años.'])
  expect(d.contenido.slice(frases[0]!.tramos[0]!.desde, frases[0]!.tramos[0]!.hasta)).toBe('El arriendo es de $2.850.000 al mes')
  expect(pedidos[0]!.cuerpo.messages[0].content[0].citations).toEqual({ enabled: true })
  await expect(resumirClaude(d)).rejects.toThrow('max_tokens')
  expect(frasesDe([], '')).toEqual([])
})
