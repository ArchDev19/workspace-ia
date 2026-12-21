# Subrayado: espacio de trabajo con asistente

Tareas, notas y documentos en un solo lugar, con un asistente que muestra de dónde saca lo que dice. Cada frase de una
respuesta o de un resumen queda resaltada, como con marcador, en el documento original.

**Next.js 16, React 19, TypeScript, Tailwind CSS 4, TanStack Query, SDK de Anthropic, SQLite**

**Demostración en línea:** https://archdev19.github.io/portafolio-web/demos/workspace-ia/ — la misma aplicación, publicada como página estática: el servidor corre dentro del navegador y los datos se guardan solo ahí. Se construye con `npm run build:demo` (el arnés está en `demo/` y las piezas del servidor para el navegador en `src/demo/`).

## Probarlo

```bash
npm install
npm run build && npm start     # http://127.0.0.1:4101
```

Cada visitante recibe su propio espacio con un ejemplo: la mudanza de un taller de cerámica. Prueba a preguntar cuánto es
la multa del arriendo, o abre el contrato y pulsa «Resumir».

### Con o sin IA

Sin credenciales funciona en **modo local**: busca, responde con frases textuales, resume y crea tareas. La pantalla lo dice.

Para usar Claude, cualquiera de las dos:

```bash
ant auth login && IA=claude npm start      # inicia sesión en el navegador, sin crear una clave
ANTHROPIC_API_KEY=... npm start            # o con una clave, por ejemplo en un servidor
```

## Pruebas

```bash
npm test
```

23 pruebas. Las de Claude usan el SDK real contra respuestas simuladas, así que no consumen nada.

## Cómo está resuelto

**Citas comprobables.** Claude responde con las citas de la API. Cada una se ubica en el texto guardado y solo entonces se
muestra. Un enlace en la respuesta abre el documento en ese párrafo.

**Búsqueda en lenguaje natural sin IA.** Entiende «tareas de la próxima semana», «lo atrasado» o «notas sobre arcilla»,
ignora tildes y junta variantes: *pagar*, *pagos* y *pago* encuentran lo mismo.

**Tareas como se hablan.** «Llamar al electricista el martes a las 3» reconoce el día y la hora mientras se escribe.

**Sincronización.** Los cambios se ven de inmediato, se guardan en orden y, sin conexión, esperan. Otro equipo abierto se
actualiza solo. Un código de un solo uso comparte el espacio.

**El asistente no manda.** Solo puede buscar y guardar tareas, y cada cambio suyo se puede deshacer. El contenido de los
documentos se trata como información, nunca como instrucciones.

Las peticiones a Claude llevan activado el respaldo del servidor (`fallbacks: "default"`): si el modelo rechaza algo por
sus filtros de seguridad, la API lo intenta con otro modelo, que se cobra a su propia tarifa.

## Límites

- Si se recarga la página sin conexión, se pierden los cambios que aún no se habían enviado.
- Si dos equipos editan el mismo documento a la vez, queda la última versión guardada.
- Solo se suben archivos de texto (`.txt`, `.md`), no PDF ni Word.
- Las sesiones son anónimas: quien borra sus cookies y no tiene otro equipo conectado pierde el acceso.
