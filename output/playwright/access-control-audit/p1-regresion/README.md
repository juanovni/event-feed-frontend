# Regresión P1 · 14 de diciembre de 2026

## Entorno y método

PostgreSQL 16.14 descartable, Next.js 16.2.2, Node.js 24.19.0 y Chromium headless 160.0.8195.19 con Playwright. El frontend, la API y la base se sirvieron en loopback. Se montaron los routers reales de tickets y admisión; catálogo general y compras pendientes devolvieron una lista vacía de QA. La compra pagada y sus dos unidades se sembraron en PostgreSQL. Sesiones sintéticas en contextos independientes, sin pagos ni notificaciones reales. Se bloquearon las solicitudes externas. Los nombres de eventos y cuentas son ficticios.

La «cámara» usó un flujo de video de 640 × 480 a 30 fps generado en un canvas. Playwright controló cuándo aparecía un QR, un fotograma blanco o un error de permisos. Se ejecutó el decodificador real de la aplicación. Las capturas ocultan los códigos y el video. Estos resultados cubren decodificación de imágenes simuladas, no permisos del sistema operativo, enfoque o iluminación con una cámara física.

## Resultados observados

| Caso | Pasos y evidencia |
|---|---|
| T04 | Una compra pagada de dos unidades pasó de 0/2 a 1/2 y 2/2, con canjes desde otra sesión. El QR ampliado de la segunda unidad cambió a «Esta entrada ya fue canjeada» en 5,41 s en la repetición móvil, conservó la selección y permitió volver a la primera unidad activa. Desaparecieron copia y descarga de la unidad usada. El listado reflejó «Parcialmente canjeado» y «Canjeado» al volver. Tras recargar, ambas unidades conservaron el estado. Al demorar la respuesta de la consulta antes de ampliar, el QR se mantuvo oculto hasta recibirla. [Canje parcial](t04-canje-parcial-dialogo.png) · [Canje total](t04-canje-total.png). |
| T07 | Denegación simulada, ingreso manual aceptado, permiso restaurado, video blanco sin POST, cierre con pista liberada y reapertura. La interfaz diferenció la espera de lectura y el error de permisos. [Buscando QR](t07-buscando-qr.png) · [Lectura en horizontal](t07-lectura-horizontal.png). |
| T08 | Canje válido, pase repetido con fecha, código inexistente y código de otro evento. Los dos últimos mostraron el mismo rechazo con una indicación para verificar el evento y pedir el pase correspondiente. El código del otro evento siguió activo. [Canje anterior](t08-canje-previo.png) · [Rechazo](t08-evento-o-codigo-invalido.png). |
| T09 | Cinco QR independientes en el mismo flujo de video, con una sola apertura para la serie. Se sostuvo el primer QR 700 ms tras confirmar, con una sola lectura persistida. La pantalla indicó cuándo estaba lista para otro QR. [Escáner listo](t09-listo-siguiente.png). |
| T13 | El dueño revocó la asignación con el lector abierto. El siguiente QR recibió 403 y no escribió un canje ni una lectura. Se liberó la cámara, se actualizó la lista y el foco volvió al selector. Otro evento asignado siguió disponible y aceptó un ingreso manual. [Recuperación en el selector](t13-evento-revocado.png). |

[Registro de ejecución](resultados.jsonl) · [Revalidación de QR en móvil](t04-revalidacion.jsonl). La serie de cinco lecturas en 390 × 844 registró 52–163 ms desde la inyección del fotograma al POST, 27–55 ms del POST a cabeceras y 17–61 ms hasta que el lector volvió a indicar que estaba listo. La apertura tardó 113–279 ms en tres mediciones. Las cifras incluyen coordinación de Playwright y corresponden a loopback.

## Alcance del cambio

- `/access` distingue apertura, espera de lectura, envío, confirmación y rechazo. Tras confirmar, mantiene el video, bloquea envíos simultáneos y suprime el reenvío de un QR sostenido. Cuando el resultado es incierto, conserva la recuperación P0 y suspende nuevas lecturas durante esa recuperación.
- `/ticket/[id]` vuelve a consultar al montar, recuperar visibilidad y antes de mostrar el QR ampliado. Mientras el detalle visible tiene unidades activas, también consulta cada cinco segundos. Se conserva la unidad por ID. El QR y las acciones de una unidad canjeada salen de la pantalla al confirmar ese estado. `/tickets` actualiza conteos al volver y cada diez segundos mientras está visible. Las tarjetas del listado abren el detalle mediante enlaces accesibles.
