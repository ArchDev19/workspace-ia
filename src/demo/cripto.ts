/** Solo para la demostración en el navegador: lo que el servidor usa de node:crypto, sobre la Web Crypto API. */
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
export const randomUUID = () => crypto.randomUUID()
export const randomBytes = (n: number) => {
  const b = crypto.getRandomValues(new Uint8Array(n))
  return { toString: (formato = 'hex') => (formato === 'base64url' ? b64url(b) : [...b].map((x) => x.toString(16).padStart(2, '0')).join('')) }
}
export function randomInt(a: number, b?: number) {
  const [min, max] = b === undefined ? [0, a] : [a, b]
  return min + Math.floor((crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32) * (max - min))
}
/** La huella no sale de este navegador: basta con que sea estable (dos mezclas de 53 bits, no SHA-256). */
function mezcla(t: string, semilla: number) {
  let h1 = 0xdeadbeef ^ semilla, h2 = 0x41c6ce57 ^ semilla
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677) }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0')
}
export function createHash(_algoritmo: string) {
  let texto = ''
  const h = { update: (t: string) => { texto += t; return h }, digest: (_f?: string) => mezcla(texto, 1) + mezcla(texto, 2) }
  return h
}
export const timingSafeEqual = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i])
export default { randomUUID, randomBytes, randomInt, createHash, timingSafeEqual }
