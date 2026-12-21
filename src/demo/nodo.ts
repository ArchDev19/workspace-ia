/** Solo para la demostración en el navegador: lo que el servidor importa de node:fs y node:path (sin disco). */
export const mkdirSync = () => {}
export const existsSync = () => false
export const statSync = () => ({ isDirectory: () => false })
export const createReadStream = () => { throw new Error('Sin archivos en la demostración') }
export const dirname = (p: string) => p.replace(/\/[^/]*$/, '')
export const join = (...p: string[]) => p.join('/')
export const normalize = (p: string) => p
export const extname = (p: string) => /\.[^./]*$/.exec(p)?.[0] ?? ''
export default { mkdirSync, existsSync, statSync, createReadStream, dirname, join, normalize, extname }
