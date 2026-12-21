/** Solo para la demostración en el navegador: el EventEmitter de node:events, lo justo. */
type F = (...a: unknown[]) => void
export class EventEmitter {
  private readonly m = new Map<string, Set<F>>()
  setMaxListeners() { return this }
  on(e: string, f: F) { this.m.set(e, (this.m.get(e) ?? new Set()).add(f)); return this }
  off(e: string, f: F) { this.m.get(e)?.delete(f); return this }
  emit(e: string, ...a: unknown[]) { this.m.get(e)?.forEach((f) => f(...a)); return true }
}
export default { EventEmitter }
