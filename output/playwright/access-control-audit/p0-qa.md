# Ejecución P0 · 14 de diciembre de 2026

## Entorno

PostgreSQL 16.14 en un contenedor dedicado con almacenamiento temporal y puerto ligado a 127.0.0.1. Se confirmó la base `tnt_admission_qa` desde la propia conexión. Se aplicó el esquema Prisma local con `db push`. La ejecución cubre el esquema actual y deja pendiente la trayectoria de migración desde una instalación histórica. Node.js 24.19.0 sirvió el router Express de admisión y su middleware de autenticación desde el código TypeScript local. Se montó solo admisión. Se usaron cuentas sintéticas, sesiones JWT independientes con una clave efímera y eventos inventados. Las pruebas no llaman a servicios de pagos, correo o mensajería.

## Respuestas y estado persistido

| Caso | Entrada y método | Resultado |
|---|---|---|
| T11 · PASS | Cinco pases independientes. Dos operadores aceptados enviaron cada par en paralelo por HTTP local. | 5/5 dieron HTTP 200 a ambos, con un `redeemed` y un `already_redeemed`. Ambas respuestas coincidieron en la fecha. La fila del pase identificó al ganador y el historial persistió un registro por operador, con resultados coherentes. |
| T12 · FAIL funcional | Un proxy recibió y consumió la respuesta completa de Express antes de cerrar el socket de respuesta al operador. | El backend completó HTTP 200 `redeemed`; el cliente se quedó sin HTTP (`UND_ERR_SOCKET`). Antes de reintentar ya había un único canje confirmado. Repetir el POST devolvió HTTP 200 `already_redeemed` con la fecha original y añadió solo el registro de repetición. No se recuperó el resultado original como un intento identificado. |
| T13 · PASS de backend | El organizador revocó una asignación y el operador volvió a usar la misma sesión ya autenticada. | HTTP 403 «No autorizado.»; el pase siguió sin canjear y no se creó una lectura para el intento denegado. |
| T14 · PASS de backend para expiración | Solicitud HTTP con sesión QA expirada hacia un pase activo. | HTTP 401 «Token inválido o expirado» y el pase siguió activo. |
| T10 · PASS de backend | Dos eventos, dueño, administrador y operador; más de 100 lecturas en el primer evento. | Dueño y administrador recibieron los mismos últimos 100 registros en orden descendente. El segundo evento devolvió solo su propia lectura. La consulta del operador recibió 403. |

Los diez tiempos de respuesta de T11 en la ejecución HTTP principal fueron 17–42 ms, medidos de inicio de solicitud a cuerpo JSON, con dos solicitudes por par sobre loopback. Es una medición de la API con Node y datos sintéticos. No estima rendimiento de cámara, red del recinto o capacidad de ingreso. [Registro HTTP y persistencia](p0-http.jsonl).

## Interfaz de Control de acceso

Next.js 16.2.2 en una copia temporal sin archivos `.env` del proyecto. Se sustituyó la descarga de tipografías por una referencia local en la configuración del entorno de prueba. Chromium headless 160.0.8195.19 con Playwright, dos contextos de operador independientes y un contexto de organizador. Se inyectaron las sesiones de QA para probar admisión, sin ejecutar el formulario de login. Se limitaron las solicitudes del navegador a las dos direcciones de loopback. Entrada manual de códigos ficticios en 390 × 844 y 1440 × 900. Las capturas muestran el campo vaciado tras las comprobaciones.

| Caso | Procedimiento y resultado observado | Estado |
|---|---|---|
| T11 | Dos operadores enviaron el mismo código desde contextos distintos. Una pantalla mostró éxito y la otra mostró canje anterior con fecha. PostgreSQL registró un éxito y un repetido. Esta repetición se suma a cinco pares HTTP en la ejecución principal y otros cinco pares HTTP en el arranque de la ejecución con navegador. | PASS |
| T12 | Playwright consumió el HTTP 200 `redeemed` del servidor y abortó la entrega a la página. PostgreSQL confirmó el actor antes del reintento. El operador vio la alerta genérica y luego «Entrada ya canjeada» con fecha. [Primer intento](t12-respuesta-perdida.png) · [Reintento](t12-reintento.png). | FAIL |
| T12 · historial | El POST del organizador confirmó el ingreso; se abortó únicamente el GET posterior de historial. La página mostró al mismo tiempo «Entrada válida y canjeada.» y «No se pudo validar la entrada.». [Captura](t12-exito-y-error-historial.png). | FAIL |
| T10 | Se demoró la entrega del historial de A y se seleccionó B, que inicialmente apareció vacío. Al liberar A se mostraron lecturas de A con B aún seleccionado. Tras recargar, el selector estaba vacío y volver a A recuperó el historial. [Captura](t10-historial-cruzado.png). | FAIL |
| T13 | Con el módulo abierto, el dueño revocó al operador desde el API. En el siguiente intento desde la misma pantalla, el pase quedó activo. La interfaz conservó el evento y mostró el error genérico. | PASS de autorización · FAIL de recuperación |
| T14 · demora | Se retuvo la solicitud 750 ms antes de enviarla. El botón continuó habilitado. El éxito apareció después de la confirmación. | PASS de integridad · FAIL de feedback de espera |
| T14 · interrupción, 500, 401 | Se abortó antes de llegar al backend, se inyectó un HTTP 500 y se envió un token de QA expirado al backend en casos separados. En todos los casos la página evitó indicar éxito, los pases siguieron activos y apareció el mismo error genérico. | PASS de integridad · FAIL de recuperación |
| T14 · recarga | La recarga limpió la selección. Tras volver a seleccionar el evento, reintentar el pase usado devolvió el estado persistido con fecha. | PASS de persistencia |

La demora de 750 ms fue una intervención controlada, sin simular el ancho de banda ni la latencia de un recinto. No hubo cámara real o simulada, ni mediciones de la apertura, decodificación o ritmo de escaneo. [Registro de ejecución de navegador](p0-browser.jsonl). Las fechas ISO de los registros están en UTC; Chromium presentó las fechas en America/Bogota.
