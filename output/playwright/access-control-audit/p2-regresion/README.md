# Regresión P2 · 14 de diciembre de 2026

## Entorno

PostgreSQL 16.14 descartable, Node.js 24.19.0, Next.js 16.2.2 y Chromium 160.0.8195.19 headless con Playwright. Base, frontend y API en loopback. Se usaron los routers de admisión y tickets y los servicios reales de inscripción y finalización de pago. La aprobación se invocó en una transacción con un intento sintético, sin proveedor externo. Un adaptador de QA expuso al catálogo las asistencias sintéticas de la base y devolvió una lista vacía de compras pendientes. Se bloquearon las solicitudes del navegador fuera de loopback. Los códigos y campos relevantes se ocultaron en las capturas.

## T02 · Elegibilidad

| Datos y perfil | Esperado | Observado en la API y PostgreSQL |
|---|---|---|
| Asistente inscrito a evento gratuito, sin compra | Emitir un pase por inscripción | Se emitió con la asistencia registrada. |
| Evento exclusivamente pagado, asistente sin compra | Exigir pago para inscribirse | El servicio rechazó la inscripción. |
| Evento exclusivamente pagado, compra aprobada | Emitir el pase comprado | Se emitió el pase de compra. La ruta de asistencia devolvió 404 pese a que la aprobación creó asistencia. |
| Compra pendiente y después rechazada | Ningún pase utilizable | La ruta de compra devolvió 404 en ambos estados. Una cuenta distinta también recibió 404 al intentar consultar una compra ajena. |
| Evento mixto, inscripción gratuita explícita | Emitir un pase gratuito | Se emitió el pase sin compra. La cuenta sin inscripción ni compra recibió 404. |
| Evento mixto, una compra de pago y ninguna inscripción gratuita explícita | La acumulación requiere una regla explícita | Antes de aprobar, la ruta de asistencia devolvió 404. Después de aprobar, se emitieron un pase de compra y otro gratuito por asistencia. Eran distintos, ambos se canjearon con HTTP 200 y PostgreSQL conservó dos ingresos. Abrir de nuevo la ruta de asistencia devolvió el mismo pase. |

El resultado mixto demuestra el comportamiento actual. La política de acumulación sigue pendiente de definición. Si los derechos deben acumularse, el listado debe mostrar ambos e indicar su origen. Si la compra por sí sola debe habilitar solo la unidad comprada, la emisión gratuita debe depender de una inscripción o asignación gratuita explícita. La prueba no cambió la regla de elegibilidad.

En Chromium, una cuenta con una entrada gratuita y otra con una pagada abrieron su QR desde «Mis entradas». El operador registró ambos ingresos y cada diálogo confirmó el canje. Para el comprador del evento mixto, el listado mostró solo el enlace a la compra. **Resultado T02: PASS en emisión y canje de los casos gratuitos y pagados, con la regla mixta pendiente.**

## T10 · Historial

**PASS.** Se sembraron 101 lecturas en el evento A y ninguna en B. El administrador y el dueño recibieron las mismas últimas 100 filas en orden descendente. El operador recibió 403 al consultar el historial. En Chromium se confirmó un canje desde otra sesión, se actualizó el historial con Enter y se comprobó que la acción conservó el foco. Se inyectó un error de red de tipo HTTP 500 en un GET: se conservaron las 100 filas y la hora de la última consulta correcta. Al reintentar, apareció el canje remoto y avanzó la hora. Una respuesta demorada de A no modificó B. La recarga volvió a consultar el evento al seleccionarlo, y un canje local actualizó el historial.

[Última consulta preservada durante el fallo](t10-copia-conservada.png) · [Historial actualizado](t10-historial-actualizado.png).

## T15 · Accesibilidad

**PASS en las comprobaciones de teclado, foco, tamaños y reflujo ejecutadas; revisión de campo pendiente.** Se recorrió en Chromium el selector, la cámara, el campo con etiqueta visible y el registro manual mediante teclado. En 360 × 800, 390 × 844, 768 × 1024, 1440 × 900 y 800 × 360, los tres controles medidos del escáner conservaron un alto mínimo de 44 px, recibieron foco visible y quedaron localizables en pantalla. La página no presentó desplazamiento horizontal en esos tamaños. Tras enviar con Enter, el foco permaneció en el campo y el resultado de rechazo apareció como texto con una indicación operativa en la región de estado.

El diálogo del QR tuvo un control de cierre de 44 × 44 px con nombre en español. Tab permaneció dentro del diálogo, Escape lo cerró y el foco visible volvió al control de ampliación. Se añadieron nombres y estados para ordenar y seleccionar entradas, así como una base oscura bajo los títulos que se superponen a las imágenes.

Axe-core 4.11.0 revisó Control de acceso en móvil y escritorio, «Mis entradas», detalle y diálogo. La verificación final no detectó infracciones automáticas en esos cinco estados. Marcó contrastes en gradientes o elementos solapados para revisión manual, y cuatro elementos de fondo o guardas al abrir el diálogo. El registro conserva los selectores y los motivos. En la paleta del panel, el texto secundario #A3A3A3 sobre #101010 dio 7,54:1. El texto negro sobre el extremo más oscuro del gradiente del botón principal #A7BA00 dio 9,67:1. El acento de foco #E5FF00 sobre #101010 dio 16,89:1. Este cálculo usa luminancia relativa de los pares de colores definidos en CSS; no certifica los fondos fotográficos ni todos los estados transitorios.

Queda pendiente la prueba con lector de pantalla real, ampliación de texto del sistema y operación física con poca luz. Se revisó el atrapamiento de foco con teclado porque axe dejó la verificación de los guardas del diálogo como manual.

[Foco y rechazo textual](t15-foco-y-rechazo.png) · [Diálogo QR](t15-qr-dialogo.png) · [Registro T02/T10 y primera ejecución T15](resultados.jsonl) · [Verificación final de T15](accesibilidad.jsonl).
