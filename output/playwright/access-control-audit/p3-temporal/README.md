# QA · Vigencia de pases y ventanas de ingreso

## Entorno y alcance

PostgreSQL 16.14 descartable y router de admisión de Express en loopback. Se cargó el esquema anterior, se creó un pase sintético histórico y se aplicó la migración real `20261214180000_admission_temporal_policy`. `prisma migrate diff` comparó la base migrada con el esquema actual y no encontró diferencias. La lógica de pago aprobó intentos sintéticos dentro de la base, sin contactar a un proveedor externo.

Para repetir los límites con precisión, se fijó el reloj de Node exclusivamente en el proceso de QA. Las solicitudes usaron sesiones y eventos ficticios. La aplicación desplegada usa el reloj del servidor. La zona de los casos de ingreso fue America/Bogota. Para el cambio estacional se usó America/New_York. La comprobación de interfaz usó Chromium headless con la zona del navegador Pacific/Auckland y mantuvo las horas del evento en America/Bogota. Sin cámara física ni pruebas de carga.

## Resultado de los criterios

| Criterio | Resultado | Observado |
|---|---|---|
| V1 | PASS | Con la venta cerrada a las 17:00, un pase ya comprado se canjeó a las 21:59:59. Otro pase de la compra se rechazó como `expired` a las 22:00:00 y quedó sin canjear. |
| V2 | PASS | Un QR emitido por primera vez tras el vencimiento salió vencido. Cambiar el valor por defecto y repetir la aprobación conservaron el plazo capturado. La ampliación explícita lo cambió de 22:00 a 23:00 en el mismo pase, registró el cambio y creó un aviso dentro de la aplicación. El pase histórico conservó la vigencia sin límite y pudo usarse dentro de la ventana del evento. Una inscripción gratuita también conservó la vigencia capturada al registrarse. |
| W1 | PASS | Para la ventana de 18:00 a 20:00, las respuestas fueron `too_early` a las 17:59:59, `redeemed` desde las 18:00:00 y `window_closed` a las 20:00:00. Los rechazos no consumieron los pases. La hora del navegador no determinó el resultado ni la hora mostrada del evento. |
| W2 | PASS | La sesión nocturna admitió su pase a las 00:30 del día siguiente. Un pase de otra sesión no se consumió y se admitió después en su turno. La API rechazó con 400 una hora ambigua sin desplazamiento y una hora local inexistente. Con `-04:00` y `-05:00` explícitos, dos horas locales iguales delimitaron una ventana real de 60 minutos. |
| W3 | PASS | Tras el cierre, GET y POST con el identificador original devolvieron el comprobante de las 19:59:59 sin crear otra lectura. Un nuevo intento recibió `window_closed`. |

[Registro de ejecución](resultados.jsonl) · [Configuración del organizador](w1-configuracion.png) · [Mensaje de apertura en puerta](w1-apertura.png) · [Vigencia en el detalle del comprador](v2-vigencia-comprador.png). Los registros incluyen fechas UTC sin códigos, credenciales ni datos personales.

## Decisiones implementadas

- El organizador dueño y el administrador configuran el vencimiento por defecto, la ventana del evento y las sesiones. Cada guarda requiere motivo. La ampliación de derechos existentes es explícita y solo modifica vencimientos finitos anteriores; los derechos sin vencimiento o con fecha posterior conservan sus términos. Las actualizaciones de ingreso se comunican con avisos dentro de la aplicación.
- Los tipos comprados se vinculan a una sesión al confirmar el pago. En puerta, el operador elige entre ingreso general y las sesiones del evento. Cambiar la asignación de un tipo afecta solo a próximas compras. El registro gratuito actual usa la ventana general del evento.
- La apertura es inclusiva; el cierre y el vencimiento son exclusivos. Los límites se guardan como instantes UTC y se muestran en la zona del evento. Los comprobantes nuevos conservan su resultado original, aun cuando una consulta o reintento llegue después del cierre.
- La excepción de supervisor es opcional en la propuesta y queda pendiente. La puesta en producción requiere aplicar la migración antes del backend y publicar después el frontend.
