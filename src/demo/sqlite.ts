/**
 * Solo para la demostración en el navegador: imita lo que el servidor usa de `node:sqlite` (DatabaseSync)
 * sobre la versión oficial de SQLite para WebAssembly. Mismas tablas, mismo SQL.
 * Si se llena `persistencia`, la base arranca con esos bytes y avisa tras cada escritura para guardarla.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm'

type Valor = string | number | bigint | null | Uint8Array
const sqlite3 = await sqlite3InitModule()

export const persistencia: { inicial?: Uint8Array; guardar?: (bytes: Uint8Array) => Promise<void>; pendiente?: Promise<void> } = {}

export class DatabaseSync {
  private readonly db = new sqlite3.oo1.DB(':memory:')
  constructor(_archivo?: string) {
    const b = persistencia.inicial
    if (!b?.length) return
    const p = sqlite3.wasm.allocFromTypedArray(b)
    const { capi } = sqlite3
    this.db.checkRc(capi.sqlite3_deserialize(this.db.pointer!, 'main', p, b.length, b.length, capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE))
  }
  private escrito() {
    if (!persistencia.guardar || this.db.changes(true) === 0) return
    const bytes = sqlite3.capi.sqlite3_js_db_export(this.db)
    persistencia.pendiente = Promise.resolve(persistencia.pendiente).then(() => persistencia.guardar!(bytes))
  }
  exec(sql: string) {
    this.db.exec(sql)
    if (/^\s*(COMMIT|INSERT|UPDATE|DELETE|CREATE)/i.test(sql)) this.escrito()
  }
  close() { this.db.close() }
  get isTransaction() { return !sqlite3.capi.sqlite3_get_autocommit(this.db.pointer!) }
  prepare(sql: string) {
    const db = this.db
    const bind = (p: unknown[]) => (p.length === 1 && p[0] && typeof p[0] === 'object' && !(p[0] instanceof Uint8Array) ? p[0] : p.length ? p : undefined) as never
    const filas = (p: unknown[]) => db.exec({ sql, bind: bind(p), rowMode: 'object', returnValue: 'resultRows' }) as Record<string, Valor>[]
    return {
      all: (...p: unknown[]) => filas(p),
      get: (...p: unknown[]) => filas(p)[0],
      run: (...p: unknown[]) => {
        db.exec({ sql, bind: bind(p) })
        const r = { changes: db.changes(), lastInsertRowid: Number(db.selectValue('SELECT last_insert_rowid()')) }
        if (sqlite3.capi.sqlite3_get_autocommit(db.pointer!)) this.escrito() // dentro de una transacción se guarda al COMMIT
        return r
      },
      iterate: (...p: unknown[]) => filas(p)[Symbol.iterator](),
    }
  }
}
export default { DatabaseSync }

/** Guarda la base en IndexedDB con esta clave; devuelve cuando ya cargó lo guardado antes. */
export async function guardarEn(clave: string) {
  const abrir = () => new Promise<IDBDatabase>((ok, mal) => {
    const r = indexedDB.open('demo-servidor', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('bases')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => mal(r.error)
  })
  const idb = await abrir()
  persistencia.inicial = await new Promise<Uint8Array | undefined>((ok) => {
    const r = idb.transaction('bases').objectStore('bases').get(clave)
    r.onsuccess = () => ok(r.result as Uint8Array | undefined)
    r.onerror = () => ok(undefined)
  })
  persistencia.guardar = (bytes) => new Promise((ok) => {
    const t = idb.transaction('bases', 'readwrite')
    t.objectStore('bases').put(bytes, clave)
    t.oncomplete = t.onerror = () => ok()
  })
}
