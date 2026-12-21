/** Fechas escritas como las dice una persona. Los días viajan como texto AAAA-MM-DD, sin zona horaria. */
export const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const hoyLocal = () => new Date().toLocaleDateString('en-CA')
export const mas = (dia: string, n: number) => new Date(Date.parse(dia) + n * 864e5).toISOString().slice(0, 10)
/** 0 es lunes */
export const diaSemana = (dia: string) => (new Date(dia).getUTCDay() + 6) % 7
export const lunesDe = (dia: string) => mas(dia, -diaSemana(dia))

const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', ...o }); return (d: string) => x.format(new Date(d)) }
export const largo = f({ weekday: 'long', day: 'numeric', month: 'long' })
export const corto = f({ day: 'numeric', month: 'short' })
export const mesYAno = f({ month: 'long', year: 'numeric' })
export function relativo(dia: string, hoy: string): string {
  const n = Math.round((Date.parse(dia) - Date.parse(hoy)) / 864e5)
  return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 1 && n < 7 ? f({ weekday: 'long' })(dia) : corto(dia)
}
export const hora12 = (h: string) => { const [a = 0, m = 0] = h.split(':').map(Number); return `${a % 12 || 12}:${String(m).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}` }

const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export interface Leida { texto: string; fecha: string | null; hora: string | null }

/** «Llamar a Rosa el viernes a las 3 pm» → Llamar a Rosa, la fecha del próximo viernes y 15:00. */
export function leerFecha(original: string, hoy: string): Leida {
  let texto = original.normalize('NFC').replace(/\s+/g, ' ').trim()
  let fecha: string | null = null, hora: string | null = null
  // Quitar tildes conserva el largo, así que las posiciones sirven en los dos textos.
  const probar = (re: RegExp, leer: (m: RegExpExecArray) => boolean | void) => {
    const m = re.exec(plano(texto))
    if (!m || leer(m) === false) return
    texto = `${texto.slice(0, m.index)} ${texto.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim()
  }
  probar(/\b(?:a las?|a eso de las?) (\d{1,2})(?::(\d\d))?\s*(a\.? ?m\.?|p\.? ?m\.?|de la manana|de la tarde|de la noche)?(?=\s|$|[,.;])/, (m) => {
    let h = Number(m[1])
    const min = Number(m[2] ?? 0), parte = m[3] ?? ''
    if (h > 23 || min > 59) return false
    if (/^p|tarde|noche/.test(parte) && h < 12) h += 12
    else if (/^a|manana/.test(parte) && h === 12) h = 0
    else if (!parte && h >= 1 && h <= 6) h += 12 // «a las 3» en una agenda es por la tarde
    hora = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
  })
  const poner = (d: string | null) => { if (!d) return false; fecha = d }
  const exacta = (dia: number, mes: number, ano?: number) => {
    const en = (a: number) => { const d = new Date(Date.UTC(a, mes - 1, dia)); return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia ? d.toISOString().slice(0, 10) : null }
    if (ano) return en(ano)
    const este = en(Number(hoy.slice(0, 4)))
    return este && este < hoy ? en(Number(hoy.slice(0, 4)) + 1) : este
  }
  const antes = String.raw`\b(?:para |antes d)?`
  const intentos: [RegExp, (m: RegExpExecArray) => string | null][] = [
    [new RegExp(`${antes}(?:el )?(\\d{1,2}) de (${MESES.join('|')})(?: (?:de|del) (\\d{4}))?\\b`), (m) => exacta(Number(m[1]), MESES.indexOf(m[2]!) + 1, m[3] ? Number(m[3]) : undefined)],
    [new RegExp(`${antes}(?:el )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?\\b`), (m) => exacta(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined)],
    [new RegExp(`${antes}pasado manana\\b`), () => mas(hoy, 2)],
    [new RegExp(`${antes}manana\\b`), () => mas(hoy, 1)],
    [new RegExp(`${antes}hoy\\b`), () => hoy],
    [/\b(?:dentro de|en) (\d{1,3}) dias?\b/, (m) => mas(hoy, Number(m[1]))],
    [/\b(?:dentro de|en) (\d{1,2}) semanas?\b/, (m) => mas(hoy, Number(m[1]) * 7)],
    [new RegExp(`${antes}(?:el |este |el proximo )(${DIAS.join('|')})(?: que viene)?\\b`), (m) => mas(hoy, (DIAS.indexOf(m[1]!) - diaSemana(hoy) + 7) % 7 || 7)],
  ]
  for (const [re, leer] of intentos) if (!fecha) probar(re, (m) => poner(leer(m)))
  if (hora && !fecha) fecha = hoy
  return { texto: texto.replace(/[\s,;]+$/, ''), fecha, hora }
}
