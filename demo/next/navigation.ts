import { ir, refrescar, usarRuta } from '../rutas.ts'

export class Redireccion extends Error {
  readonly a: string
  constructor(a: string) { super("redirect"); this.a = a }
}
export class NoEncontrada extends Error {}
export function redirect(a: string): never { throw new Redireccion(a) }
export function notFound(): never { throw new NoEncontrada('notFound') }
export const usePathname = () => usarRuta().ruta
export const useSearchParams = () => new URLSearchParams(usarRuta().busqueda)
export const useRouter = () => ({
  push: (a: string, o?: { scroll?: boolean }) => ir(a, { scroll: o?.scroll ?? true }),
  replace: (a: string, o?: { scroll?: boolean }) => ir(a, { reemplazar: true, scroll: o?.scroll ?? true }),
  refresh: refrescar, back: () => history.back(), forward: () => history.forward(), prefetch: () => {},
})
