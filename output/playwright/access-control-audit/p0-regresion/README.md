# Regresión P0 · 14 de diciembre de 2026

La [línea base](../p0-qa.md) conserva las respuestas y capturas anteriores a las correcciones.

## Condiciones

PostgreSQL 16.14 en un contenedor descartable, Node.js 24.19.0 con el router Express real de admisión y Next.js 16.2.2 en una copia temporal. Base, frontend y API se enlazaron a loopback. Prisma aplicó el esquema actual mediante `db push`. El cambio usa la clave primaria de `AdmissionScan` y no requiere una migración. Las cuentas, eventos y pases fueron sintéticos. Se inyectaron sesiones independientes de QA para probar admisión. Chromium 160.0.8195.19 headless, con Playwright y entrada manual en 390 × 844 y 1440 × 900. Se bloquearon las solicitudes externas del navegador y se sustituyó la descarga de tipografías por una referencia local. Las capturas ocultan el campo del código.

## Resultados

| Caso | Observado |
|---|---|
| T10 · PASS | Demorar el historial de A y cambiar a B deja visible el historial de B. Se confirmó que un POST de A liberado después de seleccionar B guarda el ingreso en A y mantiene B libre del código y del resultado de A. Al volver a A se recupera el resultado. La recarga y reselección recuperan el historial. El dueño y el administrador recibieron las mismas últimas 100 filas ordenadas de su evento. El operador recibió 403 en la consulta de historial. [Captura de B](t10-historial-aislado.png). |
| T11 · PASS | Cinco pares HTTP en la ejecución principal, otros cinco en la ejecución con navegador y un par en dos contextos de Chromium. Cada par de intentos distintos devuelve un `redeemed` y un `already_redeemed`. El ganador coincide con el actor persistido y cada intento deja una fila. |
| T12 · PASS | El proxy observó HTTP 200 `redeemed` antes de cortar la respuesta. La página indicó «Ingreso sin confirmar». Después de recargar y seleccionar el evento, «Consultar intento» recuperó el éxito original. Repetir el POST con el mismo identificador también devolvió `redeemed` con la fecha original. Quedó una sola fila de historial, incluso al repetir simultáneamente el mismo identificador. Consultar desde otro actor o desde otro evento devolvió 404. Si falla solo la consulta de historial, se preserva el éxito junto a un aviso específico del historial. [Estado incierto](t12-respuesta-incierta.png) · [Recuperación](t12-resultado-recuperado.png) · [Fallo de historial](t12-historial-no-disponible.png). |
| T13 · PASS | Revocar desde el organizador mientras el operador conserva la sesión abierta. Siguiente POST HTTP 403. El pase quedó activo y la pantalla explicó la pérdida de permiso y a quién acudir. |
| T14 · PASS | Una espera inducida de 750 ms dejó la acción deshabilitada y el estado «Confirmando canje…» hasta recibir respuesta. Al abortar antes de enviar o inyectar HTTP 500, se mostró incertidumbre. Consultar dio 404 hasta reintentar con el mismo código; cada reintento confirmó una sola lectura. Un 401 pidió iniciar sesión. La recarga mantuvo persistido el canje previo. |

[Registro de API y persistencia](http.jsonl) · [Registro de Playwright](browser.jsonl). Las marcas ISO de los registros están en UTC. Chromium presentó fechas en America/Bogota. Los tiempos HTTP son de loopback y la espera de 750 ms fue inducida. La cámara y la red del recinto quedan fuera de esta regresión.

## Implementación comprobada

- Frontend `src/app/(site)/(social-event)/access/page.tsx`. Identidad del panel ligada a la cuenta y al evento, control de respuestas de historial obsoletas y estado de recuperación por pestaña con el identificador y la huella del código. El QR sin procesar se conserva únicamente en memoria mientras se usa.
- Backend `src/routes/admission/admission.routes.ts` y `src/services/admission/admission.service.ts`. El POST acepta un identificador opcional, reutiliza el resultado por evento y actor, y confirma el canje junto con la fila de auditoría en la misma transacción. El GET del intento requiere permiso vigente. Publicar el backend antes del frontend para que las nuevas consultas de recuperación estén disponibles.
