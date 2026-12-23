## 1. Validación de diseño y contratos

- [ ] Aprobar copy, layout y catálogo de FAQ, y validar contrato de respuesta con backend.
- [ ] Definir puntos de entrada por pantalla, navegación móvil, estados y feature flag.
- [x] Confirmar baseline de compra con las evidencias QA existentes y la fase 0 de paridad.

## 1.1. Paridad de catálogo y checkout (fase 0)

- [x] Usar precio efectivo del backend para entradas históricas y unificadas, con compatibilidad para respuestas anteriores.
- [x] Excluir localidades agotadas o vencidas del mínimo en catálogo y deshabilitar selección.
- [x] Validar detalle, Explorar y checkout en QA aislado. Evidencia en `qa-phase-0.md`.

## 2. MVP público

- [ ] Reutilizar Button, Badge, Dialog y estilos de marca para launcher, panel y ayuda contextual.
- [ ] Mostrar respuestas rápidas y tarjetas de resultados con utilidades existentes de fecha, lugar y precio.
- [ ] Integrar consultas públicas y enlaces a detalle, checkout y FAQ.
- [ ] Validar foco, teclado, movimiento reducido, navegación y ausencia de solapamientos.

## 3. Incremento privado

- [ ] Integrar autenticación, retorno seguro y caché privada por identidad.
- [ ] Mostrar únicamente estados oficiales de compras y entradas, con enlaces protegidos.
- [ ] Limpiar datos privados ante logout, expiración y cambio de sesión.
- [ ] Implementar orientación a soporte con consentimiento y garantía de destino aprobado.

## 4. QA y piloto

- [ ] Probar 360, 390, 768 y 1440 en QA aislado y con respuestas/órdenes ficticias.
- [ ] Validar búsquedas, ausencia de datos, filtros, contexto, cambio de sesión y controles de privacidad.
- [ ] Comprobar checkout y QR independientes ante timeout o caída del asistente.
- [ ] Medir eventos agregados, accesibilidad y regresión de conversión, documentar criterios y evidencias.
