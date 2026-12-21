import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { relativo } from '@/lib/fechas'
import { claves, entender, mejorTramo } from '@/lib/texto'
import { extracto, type Documento, type Espacio, type Ficha, type Hallazgo, type Mensaje, type Op, type Proyecto, type Resumen, type Tarea } from '@/lib/tipos'
import { ejemplo } from './ejemplo'

type Fila = Record<string, string | number | null>
export class NoEsta extends Error {}

/** Next puede cargar este módulo varias veces, también al compilar: se abre al primer uso y se comparte por globalThis. */
const g = globalThis as unknown as { workspace?: { db: DatabaseSync; avisos: EventEmitter } }
function abrir() {
  const archivo = process.env.BASE ?? join(process.cwd(), 'datos/workspace.db')
  if (archivo !== ':memory:') mkdirSync(dirname(archivo), { recursive: true })
  const db = new DatabaseSync(archivo)
  db.exec(`PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS espacios (id TEXT PRIMARY KEY, creado INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS sesiones (clave TEXT PRIMARY KEY, espacio TEXT NOT NULL REFERENCES espacios) STRICT;
    CREATE TABLE IF NOT EXISTS codigos (clave TEXT PRIMARY KEY, espacio TEXT NOT NULL REFERENCES espacios, vence INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS proyectos (espacio TEXT NOT NULL REFERENCES espacios, id TEXT NOT NULL, nombre TEXT NOT NULL, color TEXT NOT NULL, creado INTEGER NOT NULL, PRIMARY KEY (espacio, id)) STRICT;
    CREATE TABLE IF NOT EXISTS tareas (espacio TEXT NOT NULL REFERENCES espacios, id TEXT NOT NULL, proyecto TEXT, titulo TEXT NOT NULL, fecha TEXT, hora TEXT, hecha INTEGER NOT NULL,
      PRIMARY KEY (espacio, id), FOREIGN KEY (espacio, proyecto) REFERENCES proyectos (espacio, id)) STRICT;
    CREATE TABLE IF NOT EXISTS documentos (espacio TEXT NOT NULL REFERENCES espacios, id TEXT NOT NULL, proyecto TEXT, clase TEXT NOT NULL, titulo TEXT NOT NULL, contenido TEXT NOT NULL,
      resumen TEXT, actualizado INTEGER NOT NULL, PRIMARY KEY (espacio, id), FOREIGN KEY (espacio, proyecto) REFERENCES proyectos (espacio, id)) STRICT;
    CREATE TABLE IF NOT EXISTS mensajes (n INTEGER PRIMARY KEY, espacio TEXT NOT NULL REFERENCES espacios, id TEXT NOT NULL, datos TEXT NOT NULL, creado INTEGER NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS mensajes_de ON mensajes (espacio, n);
    CREATE VIRTUAL TABLE IF NOT EXISTS indice USING fts5 (espacio UNINDEXED, id UNINDEXED, titulo, texto, tokenize = 'unicode61');`)
  return { db, avisos: new EventEmitter().setMaxListeners(0) }
}
const ws = () => (g.workspace ??= abrir())

const huella = (t: string) => createHash('sha256').update(t).digest('hex')
/** SQLite entrega objetos sin prototipo y React no los puede enviar al navegador: por eso se copian. */
const todas = <T = Fila>(sql: string, ...p: (string | number | null)[]) => ws().db.prepare(sql).all(...p).map((x) => ({ ...x })) as T[]
const una = <T = Fila>(sql: string, ...p: (string | number | null)[]) => ws().db.prepare(sql).get(...p) as T | undefined
const hacer = (sql: string, ...p: (string | number | null)[]) => ws().db.prepare(sql).run(...p)
function enBloque<T>(f: () => T): T {
  const { db } = ws()
  db.exec('BEGIN IMMEDIATE')
  try { const r = f(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e }
}

// ---------- acceso ----------
export function crearEspacio(hoy: string): { espacio: string; clave: string } {
  const espacio = randomUUID(), clave = randomBytes(24).toString('base64url')
  enBloque(() => {
    hacer('INSERT INTO espacios VALUES (?, ?)', espacio, Date.now())
    hacer('INSERT INTO sesiones VALUES (?, ?)', huella(clave), espacio)
    for (const op of ejemplo(hoy)) ejecutar(espacio, op)
  })
  return { espacio, clave }
}
export const espacioDe = (clave: string | undefined) => (clave ? una<{ espacio: string }>('SELECT espacio FROM sesiones WHERE clave = ?', huella(clave))?.espacio : undefined)
/** Código de un solo uso para abrir el mismo espacio en otro equipo. Dura diez minutos. */
export function crearCodigo(espacio: string): string {
  const codigo = Array.from({ length: 10 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('')
  hacer('DELETE FROM codigos WHERE vence < ?', Date.now())
  hacer('INSERT INTO codigos VALUES (?, ?, ?)', huella(codigo), espacio, Date.now() + 600_000)
  return `${codigo.slice(0, 5)}-${codigo.slice(5)}`
}
export function usarCodigo(codigo: string): string | undefined {
  const r = una<{ espacio: string }>('DELETE FROM codigos WHERE clave = ? AND vence > ? RETURNING espacio', huella(codigo.toUpperCase().replace(/[^A-Z0-9]/g, '')), Date.now())
  if (!r) return
  const clave = randomBytes(24).toString('base64url')
  hacer('INSERT INTO sesiones VALUES (?, ?)', huella(clave), r.espacio)
  return clave
}

// ---------- leer ----------
const aTarea = (f: Fila) => ({ id: f.id, titulo: f.titulo, proyectoId: f.proyecto, fecha: f.fecha, hora: f.hora, hecha: !!f.hecha }) as Tarea
const aFicha = (f: Fila) => ({ id: f.id, clase: f.clase, proyectoId: f.proyecto, titulo: f.titulo, extracto: extracto(String(f.contenido)), actualizado: f.actualizado }) as Ficha
export const proyectos = (e: string) => todas<Proyecto>('SELECT id, nombre, color FROM proyectos WHERE espacio = ? ORDER BY creado, rowid', e)
export const tareas = (e: string) => todas("SELECT * FROM tareas WHERE espacio = ? ORDER BY fecha IS NULL, fecha, hora IS NULL, hora, titulo", e).map(aTarea)
export const conClaude = () => process.env.IA === 'claude' || !!process.env.ANTHROPIC_API_KEY || !!process.env.ANTHROPIC_AUTH_TOKEN
export const leerEspacio = (e: string): Espacio => ({
  proyectos: proyectos(e), tareas: tareas(e), conClaude: conClaude(),
  documentos: todas('SELECT id, clase, proyecto, titulo, substr(contenido, 1, 400) AS contenido, actualizado FROM documentos WHERE espacio = ? ORDER BY actualizado DESC, rowid', e).map(aFicha),
})
export function leerDocumento(e: string, id: string): Documento | undefined {
  const f = una('SELECT * FROM documentos WHERE espacio = ? AND id = ?', e, id)
  return f && { ...aFicha(f), contenido: String(f.contenido), resumen: f.resumen ? (JSON.parse(String(f.resumen)) as Resumen) : null }
}
/** Solo lo guarda si el documento no cambió mientras se resumía. */
export const guardarResumen = (e: string, d: Documento, r: Resumen) => void hacer('UPDATE documentos SET resumen = ? WHERE espacio = ? AND id = ? AND contenido = ?', JSON.stringify(r), e, d.id, d.contenido)

// ---------- escribir ----------
function indexar(e: string, id: string, titulo: string, texto: string) {
  hacer('DELETE FROM indice WHERE espacio = ? AND id = ?', e, id)
  hacer('INSERT INTO indice (espacio, id, titulo, texto) VALUES (?, ?, ?, ?)', e, id, claves(titulo).join(' '), claves(texto).join(' '))
}
function ejecutar(e: string, op: Op) {
  switch (op.tipo) {
    case 'proyecto:crear':
      hacer('INSERT INTO proyectos VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING', e, op.id, op.nombre, op.color, Date.now())
      break
    case 'tarea:guardar':
      hacer(`INSERT INTO tareas VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET proyecto = excluded.proyecto, titulo = excluded.titulo, fecha = excluded.fecha,
        hora = excluded.hora, hecha = excluded.hecha`, e, op.id, op.proyectoId, op.titulo, op.fecha, op.fecha ? op.hora : null, Number(op.hecha))
      indexar(e, op.id, op.titulo, '')
      break
    case 'documento:guardar':
      hacer(`INSERT INTO documentos VALUES (?, ?, ?, ?, ?, ?, NULL, ?) ON CONFLICT DO UPDATE SET proyecto = excluded.proyecto, titulo = excluded.titulo, actualizado = excluded.actualizado,
        resumen = CASE WHEN contenido = excluded.contenido THEN resumen END, contenido = excluded.contenido`, e, op.id, op.proyectoId, op.clase, op.titulo, op.contenido, Date.now())
      indexar(e, op.id, op.titulo, op.contenido)
      break
    case 'tarea:borrar': case 'documento:borrar':
      hacer(`DELETE FROM ${op.tipo === 'tarea:borrar' ? 'tareas' : 'documentos'} WHERE espacio = ? AND id = ?`, e, op.id)
      hacer('DELETE FROM indice WHERE espacio = ? AND id = ?', e, op.id)
  }
}
export function guardar(e: string, op: Op) {
  try {
    enBloque(() => ejecutar(e, op))
  } catch (x) {
    if (String(x).includes('FOREIGN KEY')) throw new NoEsta('Ese proyecto ya no existe')
    throw x
  }
  ws().avisos.emit(e)
}
export const escuchar = (e: string, f: () => void) => { ws().avisos.on(e, f); return () => void ws().avisos.off(e, f) }

// ---------- buscar ----------
export function buscar(e: string, texto: string, hoy: string, limite = 12): Hallazgo[] {
  const todosP = proyectos(e), q = entender(texto, hoy, todosP)
  const nombre = (id: string | null) => todosP.find((p) => p.id === id)?.nombre ?? null
  if (!q.claves.length && !q.clase && !q.proyectoId) return []
  let orden: Map<string, number> | null = null
  if (q.claves.length) {
    const pedir = (union: string) => todas<{ id: string }>('SELECT id FROM indice WHERE indice MATCH ? AND espacio = ? ORDER BY bm25(indice, 0, 0, 4, 1) LIMIT 60',
      q.claves.map((c) => `"${c}"*`).join(union), e)
    const con = pedir(' AND ')
    orden = new Map((con.length ? con : pedir(' OR ')).map((x, i) => [x.id, i]))
  }
  const cabe = (x: { id: string; proyectoId: string | null }) => (!orden || orden.has(x.id)) && (!q.proyectoId || x.proyectoId === q.proyectoId)
  const deTareas = q.clase && q.clase !== 'tarea' ? [] : tareas(e).filter((t) => cabe(t) && (q.hecha === null || t.hecha === q.hecha)
    && (!q.desde || (t.fecha !== null && t.fecha >= q.desde)) && (!q.hasta || (t.fecha !== null && t.fecha <= q.hasta)))
    .map((t): Hallazgo => ({ clase: 'tarea', id: t.id, titulo: t.titulo, proyecto: nombre(t.proyectoId), tramo: null, fragmento: t.hecha ? 'Hecha' : t.fecha ? relativo(t.fecha, hoy) : 'Sin fecha' }))
  const deDocumentos = q.clase === 'tarea' ? [] : todas("SELECT * FROM documentos WHERE espacio = ? ORDER BY actualizado DESC", e)
    .filter((f) => cabe({ id: String(f.id), proyectoId: f.proyecto as string | null }) && (!q.clase || f.clase === q.clase))
    .map((f): Hallazgo => {
      const p = mejorTramo(String(f.contenido), q.claves)
      return { clase: f.clase as 'documento' | 'nota', id: String(f.id), titulo: String(f.titulo) || 'Sin título', proyecto: nombre(f.proyecto as string | null),
        fragmento: p ? p.texto.replace(/^#+ /, '').slice(0, 220) : extracto(String(f.contenido)), tramo: p && { desde: p.desde, hasta: p.hasta } }
    })
  const lista = [...deDocumentos, ...deTareas]
  return (orden ? lista.sort((a, b) => orden.get(a.id)! - orden.get(b.id)!) : lista).slice(0, limite)
}

// ---------- conversación ----------
export const mensajes = (e: string, n = 60) => todas<{ datos: string }>('SELECT datos FROM (SELECT n, datos FROM mensajes WHERE espacio = ? ORDER BY n DESC LIMIT ?) ORDER BY n', e, n).map((m) => JSON.parse(m.datos) as Mensaje)
export const agregarMensaje = (e: string, m: Mensaje) => void hacer('INSERT INTO mensajes (espacio, id, datos, creado) VALUES (?, ?, ?, ?)', e, m.id, JSON.stringify(m), Date.now())
export const mensajesDeHoy = (e: string) => Number(una<{ n: number }>('SELECT count(*) AS n FROM mensajes WHERE espacio = ? AND creado > ?', e, Date.now() - 864e5)!.n)
export const borrarMensajes = (e: string) => void hacer('DELETE FROM mensajes WHERE espacio = ?', e)
