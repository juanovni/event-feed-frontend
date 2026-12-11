# TheNextTicket · Auditoría UX/UI y CRO

**10 de diciembre de 2026** · Frontend real en Next.js y Chromium, API local con datos sintéticos y revisión estática del backend Express/Prisma. La auditoría cubre desde descubrimiento hasta entrega de la entrada. La prioridad es conservar la selección y orientar al comprador cuando falla una cotización o el pago queda sin resolución.

## Skills y método

| Skill | Disponibilidad y responsabilidad |
|---|---|
| `page-cro` | Consultado desde una copia temporal de la última edición independiente. Aplicado al catálogo, detalle, jerarquía, CTA, confianza y claridad del precio. |
| `form-cro` | Disponible en el proyecto. Aplicado al checkout y al reporte de comprobante, con revisión de campos, validación, recuperación y medición. |
| `playwright` | Disponible en el proyecto. Se usó Playwright CLI con Chromium y viewports de 360, 390, 768 y 1440 px. |
| `playwright-interactive` | Sin archivo SKILL.md en el entorno consultado. La inspección interactiva se hizo con Playwright CLI. |

## Hallazgos

**UX-01 · El contexto del evento queda bajo la imagen · Media · Baja · Comprobado en Chromium.**

**Evidencia:** [Evento a 360 px](output/playwright/01-evento-360.png). **Reproducción:** abre un detalle desde un enlace directo a 360 × 800. Observa el primer viewport antes de desplazarte. Fecha, imagen y CTA aparecen antes de que se puedan leer juntos título, recinto y precio contextualizado. La imagen usada es sintética y los controles de desarrollo superpuestos son propios del entorno de prueba. **Impacto:** quien llega desde un enlace necesita corroborar el evento antes de decidir. **Recomendación:** mostrar un bloque breve con título, sede, fecha y precio desde, cerca del CTA, manteniendo el tratamiento visual de marca. **Código:** frontend, [EventDetailPage](src/components/events/event-detail/EventDetailPage.tsx#L370). **Aceptación:** el primer viewport móvil comunica qué evento es, dónde ocurre y cuánto cuesta desde, con una acción de compra visible y orden de lectura coherente.

**UX-02 · Se puede seleccionar más que el cupo mostrado · Alta · Baja–media · Comprobado en interfaz y contrato.**

**Evidencia:** [Dos mesas seleccionadas](output/playwright/03-mesa-390.png), con un cupo sintético de una mesa. **Reproducción:** configura un tipo con cantidad 1, abre el selector e incrementa dos veces. La API de prueba devolvió la cotización para aislar el comportamiento del selector. El backend real comprueba `type.quantity < item.quantity` en la cotización y vuelve a validar al reservar. **Impacto:** el usuario puede construir una selección que el backend rechaza, incluso sin cambios concurrentes. **Recomendación:** limitar el incremento al cupo y mostrar una explicación. Conservar la validación del servidor para cambios de inventario. **Código:** frontend, [PaymentModal](src/components/payment/PaymentModal.tsx#L298). Backend, `src/services/payment/payment.service.ts:89–105`. **Aceptación:** con un cupo de 1 el selector no supera 1. Un conflicto concurrente indica el tipo afectado y permite ajustar la cantidad sin perder los demás tipos.

**UX-03 · El checkout no ofrece reintentar la cotización · Alta · Baja · Comprobado con fallo simulado.**

**Evidencia:** [Cotización fallida a 768 px](output/playwright/05-cotizacion-conexion-768.png). **Reproducción:** interrumpe la petición de cotización al cambiar la cantidad, restaura la red y deja la selección intacta. Se muestra «No se pudo calcular el resumen» y el CTA sigue deshabilitado. **Impacto:** el comprador queda sin una acción clara tras un fallo recuperable. **Recomendación:** mostrar «Reintentar cálculo», preservar cantidades y usar mensajes distintos para desconexión y falta de cupo. **Código:** frontend, [PaymentModal](src/components/payment/PaymentModal.tsx#L325) y [cliente API](src/api/event.api.ts). **Aceptación:** un nuevo intento genera una sola cotización con la selección actual, anuncia el resultado y reactiva el CTA al obtener el total.

**UX-04 · La recarga borra la selección antes de preparar el pago · Alta · Media · Comprobado.**

**Evidencia:** [Selector vacío tras recarga](output/playwright/06-recarga-seleccion-768.png) y [selector en una pestaña nueva](output/playwright/12-cierre-pestana-390.png). **Reproducción:** selecciona cantidades, comprueba que «Volver a las entradas» conserva la selección, recarga el detalle y vuelve a abrir el checkout. Aparece «0 entradas». **Impacto:** repetir una selección compleja tras una interrupción puede provocar abandono. **Recomendación:** conservar un borrador mínimo por evento y sesión de compra, con vigencia y recotización al retomar. **Código:** frontend, [PaymentModal](src/components/payment/PaymentModal.tsx#L291), [event-login](src/utils/event-login.ts) y [payment-checkout-key](src/utils/payment-checkout-key.ts). **Aceptación:** recargar o cerrar accidentalmente y volver según el alcance de persistencia acordado restaura cantidades válidas. El borrador caduca, se elimina al aprobar y excluye datos de facturación.

**UX-05 · La respuesta de PayPhone tiene una salida genérica · Alta · Media · Comprobado con simulación y revisión de código.**

**Evidencia:** [Respuesta no definitiva](output/playwright/11-payphone-pendiente-390.png) y [rechazo inyectado](output/playwright/10-payphone-rechazo-simulado-390.png). **Reproducción:** vuelve a /payments/response con un intento sintético y una respuesta `pending`. La pantalla solo ofrece «Ver mis entradas». Un `rejected` inyectado toma la misma rama del frontend. Ese valor inyectado no demuestra que el backend lo emita para PayPhone. En el código real, un resultado del proveedor fuera de Approved o Canceled termina en error y el frontend indica que no pudo verificarlo. **Impacto:** dificulta distinguir espera, cancelación y fallo de confirmación y deja al usuario sin guía para evitar pagar dos veces. **Recomendación:** definir estados del contrato y una acción contextual de consultar, volver al evento o contactar a soporte con referencia. **Código:** frontend, [PaymentResponsePage](src/app/\(site\)/payments/response/page.tsx#L30). Backend, `src/services/payment/payment.service.ts:491–504`. **Aceptación:** cancelación, confirmación no definitiva, error de red y aprobación tienen texto y acción propios. La acción de retry respeta el mismo intento y el estado pendiente comunica cuándo consultar de nuevo.

**UX-06 · La recuperación de SmartPay depende de reabrir la compra · Alta · Media–alta · Recuperación comprobada con API simulada y acceso revisado en código.**

**Evidencia:** [Instrucciones de transferencia](output/playwright/08-transferencia-1440.png) y [transferencia recuperada](output/playwright/09-transferencia-recuperada-1440.png). **Reproducción:** selecciona transferencia en la API de prueba, prepara la reserva, informa el comprobante, recarga el evento y vuelve a abrir el checkout. El estado en revisión se recupera al consultar la reserva por evento. La revisión de /tickets muestra filtros de canje sin una entrada equivalente para compras pendientes. **Impacto:** quien ya transfirió puede interpretar la ausencia de una entrada como una compra perdida. **Recomendación:** habilitar acceso visible a pedidos pendientes desde Mis entradas y desde la pantalla de salida, con referencia, estado y próximo paso. **Código:** frontend, [PaymentModal](src/components/payment/PaymentModal.tsx#L238) y [tickets](src/app/\(site\)/\(social-event\)/tickets/page.tsx). Backend, `src/services/smartpay/smartpay-checkout.ts:39–48`. **Aceptación:** un usuario autenticado localiza su compra sin recordar el evento o la URL, ve si debe actuar y puede abrir la entrada aprobada desde el mismo lugar.

**UX-07 · La validación de datos agrupa errores al pulsar pagar · Media · Baja–media · Confirmado en código.**

**Evidencia:** [Formulario a 768 px](output/playwright/04-formulario-768.png) y [formulario con referido](output/playwright/07-promotor-whatsapp-1440.png). **Reproducción propuesta:** con una cotización lista, borra correo o identificación, acepta términos y pulsa pagar. El mismo toast pide completar datos y revisar identificación para distintos errores. **Impacto:** en móvil el usuario debe buscar qué campo corregir, en especial con el teclado abierto. **Recomendación:** conservar los grupos de contacto y factura. Señalar campos requeridos, relación con entrega y factura, y formato permitido por documento. Añadir validación inline, `aria-describedby`, foco al primer inválido y autocompletado de nombre y correo. Mantener código de promotor opcional y ocultarlo tras una acción secundaria si el enlace no lo trae. **Código:** frontend, [PaymentModal](src/components/payment/PaymentModal.tsx#L352) y validación de factura en backend, `src/services/payment/payment.service.ts`. **Aceptación:** email inválido y cédula incompleta producen mensajes específicos junto al campo, visibles y anunciados, sin borrar los demás datos. Cualquier ajuste a obligatoriedad requiere validar su uso con producto y facturación.

**UX-08 · La cuenta precede a la selección · Media · Media · Flujo comprobado, impacto CRO por medir.**

**Evidencia:** [Acceso tras pulsar Comprar](output/playwright/02-acceso-360.png). **Reproducción:** con sesión limpia pulsa Comprar entradas. Se abre el acceso antes del selector. Con login simulado se retomó el evento y se abrió el modal. **Impacto:** el visitante debe autenticarse antes de comprobar su combinación y el total. **Recomendación:** probar cotización preliminar de solo lectura o permitir armar un borrador, manteniendo autenticación para reservar y pagar. Conservar ref y origen de WhatsApp al volver y mantener verificación de precios autorizada por servidor. **Código:** frontend, [EventDetailPage](src/components/events/event-detail/EventDetailPage.tsx#L306), [event-login](src/utils/event-login.ts), [login](src/app/\(site\)/auth/login/page.tsx). Backend, `src/routes/payment/payment.routes.ts:26–40`. **Aceptación:** la variante permite verificar disponibilidad y total y vuelve con la misma selección tras autenticación o explica un ajuste de cupo. Medir compras confirmadas, abandono, errores y atribución.

**UX-09 · La mesa se presenta como cantidad de entradas · Media · Baja para contenido · Oportunidad respaldada por simulación.**

**Evidencia:** [Mesa para 4 y contador «2 entradas»](output/playwright/03-mesa-390.png). **Reproducción:** publica una localidad con nombre «Mesa para 4» como tipo de entrada y selecciónala. El resumen cuenta unidades compradas como entradas. El modelo revisado expone tipo, precio, cantidad y vigencia. **Impacto:** el comprador puede dudar de cuántas personas incluye una mesa, si tiene ubicación asignada o cuántos códigos recibirá. **Recomendación:** distinguir unidad comercial y capacidad, especificar condiciones de acceso y asignación si aplican. **Código:** frontend, [PaymentModal](src/components/payment/PaymentModal.tsx#L810). Backend, `prisma/schema.prisma:196`. **Aceptación:** cantidad, capacidad y unidad de precio se entienden antes del pago y concuerdan con las instrucciones de acceso. La disponibilidad de sillas numeradas se confirma con producto antes de diseñar cambios.

## Lectura transversal

- Precio y confianza. La cotización muestra subtotal, IVA y total con moneda. El detalle muestra precios con IVA y el cierre repite el importe. La prueba no documentó cargos inesperados. Los textos «Compra protegida» y «Conexión cifrada» se beneficiarían de acceso contextual a soporte, plazos y condiciones verificables. Mantener la identidad y la jerarquía del CTA.
- Accesibilidad. Se observaron etiquetas, nombres en controles de cantidad, mensajes con `role=status` y botones de método con `aria-pressed`. Queda validar contraste, flujo completo por teclado y lector de pantalla. La confirmación de datos del comprador es la primera candidata para revisar foco de errores.
- Rendimiento. Las pruebas se ejecutaron en desarrollo. No se extrapolan tiempos a producción. La cotización se vuelve a pedir con cada cambio de cantidad y bloquea el avance hasta responder. Medir latencia y frecuencia antes de optimizar la frecuencia de solicitudes.
- Confirmación y QR. El éxito PayPhone lleva a Mi entrada y ofrece compartir. El QR se genera en el detalle de la entrada. Priorizar que el acceso al QR siga siendo visible y comprobar por separado entrega y canje con datos de prueba.
- Datos de formulario. El nombre y correo sirven para identificar al comprador y entregar entradas, la identificación y razón social para facturación, y el comprobante para conciliación. El teléfono se valida incluso si el aviso WhatsApp es opcional. Su uso exacto y necesidad deben confirmarse antes de plantear eliminarlo. No se dispuso de abandono por campo, tasas de finalización ni registros de clientes.

## Cobertura

| Caso | Resultado |
|---|---|
| Catálogo | Explorar renderizó el evento sintético a 1440 px. [Captura](output/playwright/13-explorar-1440.png). |
| Comprador nuevo | Entrada al acceso y retorno con login ficticio a 360 px. Registro completo y OAuth Google revisados en código. |
| Comprador recurrente | Sesión de prueba autenticada, selección, formulario y método de pago. |
| Enlace de promotor | `ref` precargado y nombre validado por la API simulada a 1440 px. Atribución y comisión solo revisadas en código. |
| WhatsApp | Enlace con `wa` sintético y aviso opcional visible a 1440 px. Pendiente probar cliente móvil y verificación en un chat de sandbox. |
| Mesa y sillas | Mesa sintética seleccionada a 390 px. No se encontró una ruta de asignación de sillas individuales en checkout. |
| Pérdida de Internet | Fallo de la solicitud de cotización y restablecimiento simulado a 768 px. |
| Volver y recargar | Volver dentro del modal conserva cantidades. Recargar borra el borrador. Cerrar la pestaña y abrir el detalle en otra pestaña autenticada también mostró 0 entradas. Atrás en el navegador se ejercitó entre dos respuestas de pago simuladas a 390 px. |
| Transferencia y compra pendiente | Reserva, instrucciones, reporte de comprobante y recuperación en revisión tras recarga, con API simulada a 1440 px. |
| PayPhone pendiente y rechazo | Renderizado en Chromium a 390 px con respuestas sintéticas. Pendiente verificar estados de sandbox del proveedor. |

Las resoluciones se distribuyeron entre escenarios. No se ejecutó un producto cartesiano de resoluciones y perfiles. Quedan por verificar los servicios externos, la conciliación con un extracto de sandbox, la entrega real de entrada o aviso, la expansión de QR y su canje, la experiencia real de Google y WhatsApp, las métricas de rendimiento de producción y cifras de conversión. Se revisaron ambos repositorios sin transacciones, datos, pagos o notificaciones de producción. La evidencia contiene únicamente datos ficticios.

[Customer journey](CUSTOMER-JOURNEY.md) · [Hoja de ruta](UX-IMPROVEMENT-ROADMAP.md) · [Evidencias](output/playwright/README.md)
