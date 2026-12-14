# QA · Reversión de canjes y estadísticas

## Entorno y método

PostgreSQL 16.14 descartable, Node.js 24.19.0 y una copia local de Next.js 16.2.2. API, frontend y base de datos ligados a loopback. Se aplicó la migración `20261214200000_admission_reversal` sobre el esquema previo con un pase y un canje sintéticos ya persistidos. La comprobación de Prisma compara el esquema migrado con el modelo del repositorio.

Las compras se aprobaron con el servicio de finalización sobre intentos ficticios, sin contactar a un proveedor. El reloj de Node se fijó solo en QA para reproducir el vencimiento, el cierre y las horas originales. Chromium 160.0.8195.19 headless usó contextos independientes, en 390 × 844 y 1440 × 900. Se bloquearon los destinos externos y las capturas ocultan los códigos de entrada.

## Criterios de aceptación

| ID | Estado | Resultado observado |
|---|---|---|
| R1 | PASS | Un gestor revirtió y conservó las dos filas de auditoría, con actor, fecha y motivo. El pase volvió a estar disponible en «Mis entradas»; cuando ya estaba vencido, siguió vencido tras la reversión. Operador y organizador ajeno recibieron 403. Se rechazó un motivo vacío y un canje de otro evento. Se revirtió un pase migrado y su comprobante conservó la hora original, incluso cuando la hora de la fila histórica difería. [Historial](r1-historial.png) · [Pase recuperado](r1-pase-activo.png). |
| R2 | PASS | Dueño y administrador enviaron en paralelo una reversión del mismo canje mientras otro operador intentaba canjear. Las dos solicitudes de reversión recibieron el mismo comprobante y hubo una sola fila de reversión. El estado del pase coincidió con el orden confirmado. Las dos corridas observaron ambos órdenes: canje previo si el lector llegó antes de la reversión, e ingreso nuevo si llegó después. [Ambas carreras](r2-concurrencia.jsonl). Repetir la reversión anterior conservó el nuevo canje. |
| R3 | PASS | Se cortó la respuesta tras el HTTP 200 del servidor. El gestor consultó la reversión y recuperó su comprobante, también después del cierre. Un intento nuevo de revertir después del cierre recibió 409. GET y POST del intento de canje original devolvieron su fecha original y la marca de reversión, con un solo ingreso histórico y ninguno vigente. Chromium mostró estado incierto y luego confirmó la reversión al consultar. [Respuesta perdida](r3-respuesta-perdida.png) · [Comprobante recuperado](r3-comprobante-recuperado.png). |
| S1 | PASS | 10 unidades habilitadas, 8 QR emitidos, 6 canjes históricos, 1 repetido, 2 inválidos y 1 reversión dieron 5 ingresos vigentes y una tasa del 50 %. La mesa canjeada contó como una unidad, con capacidad asociada de seis. |
| S2 | PASS | Después de añadir 110 lecturas sintéticas posteriores para ampliar el historial, el agregado incluyó 112 inválidos y mantuvo seis canjes, mientras el panel de historial devolvió 100 filas. Reenviar un intento idempotente no alteró las cifras. El administrador y el dueño vieron el mismo resultado, el operador y el organizador ajeno recibieron 403, y otro evento conservó sus propios ceros. En un evento mixto se mostraron las dos fuentes sin publicar denominador ni tasa. |
| S3 | PASS | En Chromium, un HTTP 500 al actualizar conservó los valores y la hora de la última consulta correcta. Tras reintentar, se actualizó la hora. El panel mostró «1 mesa con ingreso vigente» y «Capacidad asociada: 6». [Resumen](s3-resumen.png) · [Consulta anterior conservada](s3-consulta-conservada.png). |

[Registro sanitizado de ejecución](resultados.jsonl). Las fechas de los registros están en UTC y las pantallas se configuraron en America/Bogota.

## Decisiones y límites

- La reversión se autoriza al organizador dueño y al administrador. La ventana general es el límite operativo; si no hay cierre de ingreso, se usa la fecha de fin del evento cuando está definida. Consultar una reversión existente sigue disponible después del cierre para esos gestores.
- El intento de reversión se identifica con el canje original. La auditoría conserva actor, fecha, motivo y vínculo entre ambos registros. La recuperación de canje marca por separado que su comprobante histórico fue revertido. El inventario importado que carece de una lectura original conserva su estado y requiere conciliación operativa antes de revertir.
- El resumen cuenta derechos pagados y registros gratuitos elegibles, aunque el QR aún no se haya emitido. El recuento no disminuye al cerrar temporalmente una ventana. Para eventos mixtos, se muestran compras e inscripciones por separado y se deja pendiente la tasa hasta que se apruebe la regla de acumulación.
- Las mesas cuentan como unidades. La capacidad se muestra si todos los tipos de mesa con ingreso vigente tienen una capacidad conocida. No se infiere ocupación ni número de personas presentes.
- El despliegue requiere la migración, luego el backend y después el frontend. No se hizo una prueba de carga de los agregados.
