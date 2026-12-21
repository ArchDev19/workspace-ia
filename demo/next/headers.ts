/** Las cookies del servidor, guardadas en este navegador. */
const k = (n: string) => `demo-cookie:${n}`
const galletas = {
  get: (n: string) => { const value = localStorage.getItem(k(n)); return value === null ? undefined : { name: n, value } },
  set: (n: string, v: string) => localStorage.setItem(k(n), v),
  delete: (n: string) => localStorage.removeItem(k(n)),
  has: (n: string) => localStorage.getItem(k(n)) !== null,
}
export const cookies = async () => galletas
export const headers = async () => new Headers()
