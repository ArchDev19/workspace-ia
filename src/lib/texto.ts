import { mas, lunesDe, leerFecha, plano } from './fechas'
import type { Frase, Proyecto, Tramo } from './tipos'

const VACIAS = new Set(('a al algo ante antes aun con contra cual cuales cuando cuanto cuantos de del desde donde e el ella ellos en entre era es esa ese eso esta estan estas este esto estos fue ha hace hacer han hasta hay la las le les lo los mas me mi mis muy ni no nos o os otra para pero por porque que quien se sea ser si sin sobre son su sus tambien tan te tengo tiene tienen toda todas todo todos tu tus un una uno unos y ya yo '
  + 'dime dame muestrame muestra busca buscar encuentra quiero necesito dice dicen dijo hablan habla relacionado relacionadas algun alguna').split(' '))
const LARGOS = /(?:amientos?|imientos?|aciones|acion|iciones|icion|uciones|ucion|adores|adora?s?|mente|ando|iendo|aron|ieron|ados?|adas?|idos?|idas?)$/
const CORTOS = /(?:ares|eres|ar|er|ir|os|as|es|s|o|a|e)$/

/** Deja juntas las variantes de una palabra: pagar, pagos y pago buscan lo mismo. */
export function raiz(palabra: string): string {
  const p = plano(palabra), largo = p.replace(LARGOS, '')
  if (largo !== p && largo.length >= 4) return largo
  const corto = p.replace(CORTOS, '')
  return corto.length >= 3 ? corto : p
}
export const palabras = (t: string) => plano(t).match(/[a-z0-9ñ]+/g) ?? []
export const claves = (t: string) => palabras(t).filter((p) => p.length > 1 && !VACIAS.has(p)).map(raiz)

export interface Consulta {
  clase: 'tarea' | 'documento' | 'nota' | null; hecha: boolean | null; desde: string | null; hasta: string | null
  proyectoId: string | null; claves: string[]
}

/** Entiende «tareas de la próxima semana», «lo atrasado» o «notas del horno» sin necesidad de IA. */
export function entender(texto: string, hoy: string, proyectos: Proyecto[]): Consulta {
  const q: Consulta = { clase: null, hecha: null, desde: null, hasta: null, proyectoId: null, claves: [] }
  let t = plano(texto)
  const quitar = (re: RegExp, hacer: () => void) => { if (re.test(t)) { hacer(); t = t.replace(re, ' ') } }
  quitar(/\b(?:tareas?|pendientes?|que tengo|tengo que|agenda)\b/, () => { q.clase = 'tarea' })
  quitar(/\bnotas?\b/, () => { q.clase = 'nota' })
  quitar(/\b(?:documentos?|archivos?)\b/, () => { q.clase = 'documento' })
  quitar(/\b(?:hechas?|terminadas?|completadas?)\b/, () => { q.clase = 'tarea'; q.hecha = true })
  // «multa por pago atrasado» habla de un texto; «lo atrasado» y «tareas atrasadas» piden tareas.
  const ATRASO = /\b(?:vencid[oa]s?|atrasad[oa]s?)\b/
  if (q.clase === 'tarea' || !claves(t.replace(ATRASO, '')).length) quitar(ATRASO, () => { q.clase = 'tarea'; q.hecha = false; q.hasta = mas(hoy, -1) })
  const lunes = lunesDe(hoy)
  quitar(/\b(?:(?:la )?(?:proxima|siguiente) semana|(?:la )?semana que viene)\b/, () => { q.desde = mas(lunes, 7); q.hasta = mas(lunes, 13) })
  quitar(/\b(?:esta|la) semana\b/, () => { q.desde = hoy; q.hasta = mas(lunes, 6) })
  quitar(/\b(?:este|el) mes\b/, () => { q.desde = hoy; q.hasta = mas(`${mas(`${hoy.slice(0, 7)}-28`, 4).slice(0, 7)}-01`, -1) })
  if (!q.desde && !q.hasta) {
    const leida = leerFecha(t, hoy)
    if (leida.fecha) { q.desde = q.hasta = leida.fecha; t = plano(leida.texto) }
  }
  if ((q.desde || q.hasta) && !q.clase) q.clase = 'tarea'
  if (q.clase === 'tarea' && q.hecha === null) q.hecha = false
  for (const p of proyectos) {
    const nombre = plano(p.nombre)
    if (t.includes(nombre)) { q.proyectoId = p.id; t = t.replace(nombre, ' ') }
  }
  q.claves = [...new Set(claves(t))]
  return q
}

// ---------- tramos de un documento ----------
/** Párrafos con su posición exacta, para poder resaltarlos después. */
export function parrafos(texto: string): (Tramo & { texto: string })[] {
  return [...texto.matchAll(/[^\n]+/g)].map((m) => ({ desde: m.index, hasta: m.index + m[0].length, texto: m[0] })).filter((p) => p.texto.trim())
}
export function oraciones(texto: string): (Tramo & { texto: string })[] {
  return parrafos(texto).filter((p) => !p.texto.startsWith('#')).flatMap((p) =>
    [...p.texto.matchAll(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+|$)(?:(?<=\d\.)\d[^.!?]*[.!?]*)*/g)].map((m) => {
      const limpio = m[0].replace(/^[\s\-*•]+/, ''), desde = p.desde + m.index + (m[0].length - limpio.length)
      return { desde, hasta: desde + limpio.trimEnd().length, texto: limpio.trimEnd() }
    })).filter((o) => o.texto.length > 1)
}
/** Ubica un texto citado. Busca primero cerca de donde debería estar. */
export function ubicar(documento: string, citado: string, cerca = 0): Tramo | null {
  const t = citado.trim()
  if (!t) return null
  let en = documento.indexOf(t, Math.max(0, cerca - 20))
  if (en < 0) en = documento.indexOf(t)
  return en < 0 ? null : { desde: en, hasta: en + t.length }
}
/** El párrafo que mejor responde a las palabras buscadas. */
export function mejorTramo(texto: string, buscadas: string[]): (Tramo & { texto: string }) | null {
  let mejor: (Tramo & { texto: string }) | null = null, puntos = 0
  for (const p of parrafos(texto)) {
    const suyas = claves(p.texto), n = buscadas.filter((b) => suyas.some((s) => s.startsWith(b))).length * 10 - (p.texto.startsWith('#') ? 5 : 0)
    if (n > puntos) { puntos = n; mejor = p }
  }
  return mejor
}

/** Resumen sin IA: elige las frases que concentran las palabras más repetidas, los compromisos, las fechas y los valores. */
export function resumirLocal(texto: string, cuantas = 4): Frase[] {
  const todas = oraciones(texto).filter((o) => o.texto.split(/\s+/).length >= 6)
  const veces = new Map<string, number>()
  for (const o of todas) for (const c of new Set(claves(o.texto))) veces.set(c, (veces.get(c) ?? 0) + 1)
  const puntuar = (o: { texto: string }, i: number) => {
    const suyas = [...new Set(claves(o.texto))]
    const densidad = suyas.reduce((n, c) => n + Math.log(1 + (veces.get(c) ?? 0)), 0) / Math.sqrt(suyas.length || 1)
    const dato = /\$|\d{2,}|%/.test(o.texto) ? 0.8 : 0, deber = /\b(?:debe|deben|no puede|prohib|plazo|multa|acord|decid|entreg|vence|obliga)/.test(plano(o.texto)) ? 0.8 : 0
    return densidad + dato + deber + (i === 0 ? 0.2 : 0)
  }
  const elegidas: { o: (typeof todas)[number]; i: number }[] = []
  for (const x of todas.map((o, i) => ({ o, i, n: puntuar(o, i) })).sort((a, b) => b.n - a.n)) {
    if (elegidas.length >= cuantas) break
    const suyas = new Set(claves(x.o.texto))
    const repetida = elegidas.some((e) => { const otras = claves(e.o.texto); return otras.filter((c) => suyas.has(c)).length > 0.5 * Math.min(otras.length, suyas.size) })
    if (!repetida) elegidas.push(x)
  }
  return elegidas.sort((a, b) => a.i - b.i).map(({ o }) => ({ texto: o.texto, tramos: [{ desde: o.desde, hasta: o.hasta }] }))
}
