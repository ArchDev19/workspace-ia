import { randomUUID } from 'node:crypto'
import { mas } from '@/lib/fechas'
import type { Op } from '@/lib/tipos'

const CONTRATO = `# Contrato de arriendo del local de la calle 48

Entre Hernán Duarte, dueño del local, y Taller Barro Vivo, quien lo toma en arriendo, se acuerda lo siguiente.

## Uso del local
El local se usará como taller de cerámica y sala de clases para grupos de hasta 14 personas. El horno eléctrico solo puede funcionar entre las 7 de la mañana y las 8 de la noche, por el ruido del extractor.

## Valor y pagos
El arriendo es de $2.850.000 al mes y se paga dentro de los primeros cinco días. Si el pago se atrasa más de diez días, se cobra una multa del 3 % sobre el valor del mes. El valor sube una vez al año, en enero, según la inflación del año anterior.

## Depósito
El taller entrega un depósito de $5.700.000 al recibir las llaves. El dueño lo devuelve en los 30 días siguientes a la salida, después de descontar los daños que no sean por uso normal.

## Arreglos
El taller debe instalar por su cuenta un circuito de 220 voltios para el horno, con un electricista certificado. Las goteras y los problemas de tubería los arregla el dueño en un plazo de ocho días después del aviso escrito.

## Duración
El contrato dura dos años desde la entrega de las llaves. Para terminarlo antes hay que avisar por escrito con tres meses de anticipación; si no se avisa, se pagan dos meses de arriendo como compensación. El taller no puede subarrendar el local ni cederlo a otra persona.`

const ACTA = `# Reunión con las profesoras

Estuvimos Inés, Paula y Mateo. Hablamos de cómo quedarían las clases en el local nuevo.

Las clases de torno pasan a los martes y jueves por la noche, porque los sábados el local se llena con los grupos de niños. Paula propone bajar el grupo de torno de 10 a 8 personas para que nadie espere turno.

Se decidió subir la mensualidad de $180.000 a $210.000 desde febrero. Quienes ya están inscritos mantienen el precio anterior hasta abril.

Mateo queda a cargo de avisar a los estudiantes antes del 10 de enero. Inés pide dos estanterías más para secar piezas, porque las actuales no alcanzan para los dos grupos.`

export function ejemplo(hoy: string): Op[] {
  const [mudanza, clases, feria] = [randomUUID(), randomUUID(), randomUUID()]
  const tarea = (titulo: string, proyectoId: string, dias: number | null, hora: string | null = null, hecha = false): Op =>
    ({ tipo: 'tarea:guardar', id: randomUUID(), titulo, proyectoId, fecha: dias === null ? null : mas(hoy, dias), hora, hecha })
  const doc = (clase: 'documento' | 'nota', proyectoId: string, titulo: string, contenido: string): Op => ({ tipo: 'documento:guardar', id: randomUUID(), clase, proyectoId, titulo, contenido })
  return [
    { tipo: 'proyecto:crear', id: mudanza, nombre: 'Mudanza del taller', color: '#0b5567' },
    { tipo: 'proyecto:crear', id: clases, nombre: 'Clases', color: '#9c3d10' },
    { tipo: 'proyecto:crear', id: feria, nombre: 'Feria de marzo', color: '#4a4fa3' },
    tarea('Firmar el contrato con don Hernán', mudanza, 0, '10:30'), tarea('Pedir cotización del circuito de 220 voltios', mudanza, 0),
    tarea('Transferir el depósito', mudanza, -1), tarea('Medir la puerta para pasar el horno', mudanza, 2, '16:00'), tarea('Contratar el camión', mudanza, 5),
    tarea('Reservar el local', mudanza, -6, null, true), tarea('Avisar a los estudiantes del nuevo horario', clases, 9), tarea('Comprar dos estanterías de secado', clases, 4),
    tarea('Clase de torno', clases, 4, '18:30'), tarea('Clase de torno', clases, 6, '18:30'), tarea('Mandar las fotos de las piezas a la feria', feria, 12), tarea('Definir precios de la colección azul', feria, null),
    doc('documento', mudanza, 'Contrato de arriendo del local', CONTRATO), doc('documento', clases, 'Reunión con las profesoras', ACTA),
    doc('nota', mudanza, 'Cómo mover el horno', 'Pesa 190 kilos. Sacar las placas antes y envolverlas aparte. La puerta del local mide 92 cm; el horno, 88 sin manijas.\nEl técnico es Álvaro, cobra $320.000 por desconectar y volver a instalar.'),
    doc('nota', clases, 'Proveedores de arcilla', 'Arcillas del Valle: bulto de 20 kg a $46.000, entrega en dos días.\nLa Cantera: a $41.000, pero solo despacha pedidos de 10 bultos o más.'),
    doc('nota', feria, 'Lo que funcionó el año pasado', 'Se vendieron primero las tazas de menos de $50.000. Llevar cambio y bolsas. El puesto de la esquina recibe sol hasta las 11.'),
  ]
}
