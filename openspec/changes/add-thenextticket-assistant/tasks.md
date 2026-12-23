## 1. Validación de diseño y contratos

- [x] Implementar copy y layout de FAQ v1 según alcance aprobado y validar contrato público con backend.
- [x] Definir puntos de entrada por pantalla, navegación móvil, estados y feature flag.
- [x] Confirmar baseline de compra con las evidencias QA existentes y la fase 0 de paridad.

## 1.1. Paridad de catálogo y checkout (fase 0)

- [x] Usar precio efectivo del backend para entradas históricas y unificadas, con compatibilidad para respuestas anteriores.
- [x] Excluir localidades agotadas o vencidas del mínimo en catálogo y deshabilitar selección.
- [x] Validar detalle, Explorar y checkout en QA aislado. Evidencia en `qa-phase-0.md`.

## 2. MVP público

- [x] Reutilizar Button, Badge, Dialog y estilos de marca para launcher, panel y ayuda contextual.
- [x] Mostrar respuestas rápidas y tarjetas de resultados con utilidades existentes de fecha, lugar y precio.
- [x] Integrar consultas públicas y enlaces a detalle, checkout y FAQ.
- [x] Validar foco, teclado, movimiento reducido, navegación y ausencia de solapamientos.

## 3. Incremento privado

- [x] Integrar autenticación, retorno seguro y caché privada por identidad.
- [x] Mostrar únicamente estados oficiales de compras y entradas, con enlaces protegidos.
- [x] Limpiar datos privados ante logout, expiración y cambio de sesión.
- [x] Incorporar orientación de soporte mediante FAQ y enlaces existentes, sin enviar datos privados.
- [ ] Definir destino y consentimiento del handoff operativo si se habilita soporte humano.

## 4. QA y piloto

- [x] Probar 360, 390, 768 y 1440 en QA aislado con consultas y datos ficticios de fase 1.
- [x] Validar búsquedas públicas, ausencia de datos, filtros, contexto, consulta privada sin sesión y controles de privacidad.
- [x] Validar cambios de sesión, respuesta retrasada, caducidad y propiedad en incremento privado.
- [x] Comprobar independencia del checkout ante caída del asistente y alcance de montaje que excluye QR.
- [x] Probar estados de acceso con pases ficticios y confirmar que el asistente no emite QR ni ejecuta canje.
- [ ] Repetir E2E completo de canje/QR en el piloto posterior.
- [ ] Medir eventos agregados, accesibilidad y regresión de conversión, documentar criterios y evidencias.

Evidencia de fase 1 en `qa-phase-1.md`. Las flags del piloto quedan opt-in.

Evidencia fase 2 en `qa-phase-2.md`.
