# TheNextTicket · Customer journey de compra

Auditoría del 10 de diciembre de 2026. El evento, comprador, referencias y datos bancarios presentados en las pruebas son ficticios.

| Etapa | Qué hace el comprador | Comportamiento actual | Dependencia |
|---|---|---|---|
| Descubrimiento | Explora el catálogo o llega por un enlace directo | Inicio y /explorar ofrecen navegación al detalle /p/[slug]. El detalle muestra fecha, recinto, organizador, disponibilidad e IVA. El CTA fijo móvil muestra el rango de precios. | FE: rutas del catálogo, EventDetailPage. BE: GET /api/events y /api/events/slug/:slug. |
| Referido | Abre enlace de promotor o WhatsApp | El checkout toma ref de la URL y valida el código. El detalle toma wa, limpia el parámetro y puede transportar el origen mediante la intención de compra. La notificación por WhatsApp depende de configuración y verificación opcional. | FE: EventDetailPage, event-login, PaymentModal. BE: POST /api/promoters/validate y /api/payments/whatsapp-verification. |
| Cuenta | Pulsa Comprar y entra o se registra si hace falta | El visitante todavía no ha seleccionado cantidades. La intención JOIN vive en sessionStorage durante 15 minutos y se consume al regresar. El registro por correo separa credenciales y datos de perfil con verificación. El botón Google depende de configuración. | FE: useRequireAuth, auth/login, auth/register y GoogleAuthButton. BE: POST /api/auth/login, /google, /pre-register y /complete-register. |
| Entradas | Selecciona localidad y cantidad | PaymentModal pide una cotización cuando cambian las cantidades. El backend valida cupo y vigencia y calcula los importes. Una mesa puede representarse como un tipo con cantidad. La revisión no encontró selector de sillas individuales en este flujo. | FE: PaymentModal y ticket-sale-price. BE: POST /api/payments/quote, payment.service.ts, EventTicketType en Prisma. |
| Datos y pago | Confirma información de contacto y factura, términos y método | Seis campos de contacto y facturación, un código de promotor opcional y aceptación de términos. Parte de los datos llega del perfil. La cotización muestra subtotal, IVA y total. | FE: PaymentModal. BE: POST /api/payments/prepare, con total esperado y clave de idempotencia. |
| PayPhone | Revisa el resumen y sale a la pasarela | La respuesta vuelve a /payments/response con identificadores. El servidor confirma con PayPhone y puede mostrar aprobación, abandono, cancelación o estado no definitivo. | FE: PaymentModal, payment-checkout-key y payments/response. BE: POST /api/payments/confirm y payment.service.ts. |
| Transferencia | Reserva, copia importe y datos, transfiere e informa el comprobante | SmartPay se ofrece si está habilitado para el evento. Muestra vigencia, cuenta y código si aplica. Tras reportar hay conciliación automática o revisión, según el resultado. La compra pendiente se consulta por evento al reabrir el checkout. | FE: PaymentModal y SmartPayReviews. BE: GET /api/payments/smartpay/event/:eventId, GET /:attemptId, POST /:attemptId/reference y rutas de conciliación /api/smartpay. |
| Entrega | Busca su entrada y QR | La respuesta aprobada enlaza a Mi entrada y ofrece compartir el evento. La cuenta incluye /tickets y el detalle /ticket/[id]. | FE: TicketQRCode, TicketDetails y payments/response. BE: GET /api/tickets/user y /api/tickets/user/ticket/:ticketId. |

## Pasos y persistencia

- Comprador recurrente con tarjeta. Detalle → entradas → contacto/factura y método → confirmación → PayPhone → respuesta → entrada.
- Comprador nuevo. Se añade el acceso o registro al pulsar Comprar, antes de seleccionar. El retorno con cuenta de prueba abrió el selector.
- Transferencia. Tras datos y método, la reserva se prepara antes de revelar las instrucciones. El comprador cambia a su banco, vuelve, reporta el comprobante, consulta el estado y accede a la entrada al aprobarse.
- Antes de preparar el pago, React conserva cantidades al volver de Datos a Entradas dentro del mismo modal. Una recarga destruye ese borrador. La clave de idempotencia en sessionStorage protege la preparación dentro de la sesión y no guarda la selección.
- Los intentos preparados existen en el backend. SmartPay tiene consulta por comprador y evento. PayPhone depende del retorno y de identificadores del intento. La lista de entradas tiene estados de canje, que son distintos del estado de pago.

[Auditoría](UX-AUDIT.md) · [Hoja de ruta](UX-IMPROVEMENT-ROADMAP.md)
