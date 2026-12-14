# Índice de evidencia estática de la línea base

FE corresponde a `event-feed-frontend`. BE corresponde al repositorio hermano `event-feed-backend`. Los números son líneas de los árboles locales durante la revisión inicial. Los cambios posteriores están en la [regresión P0](p0-regresion/README.md).

| Ref. | Archivo y líneas | Evidencia |
|---|---|---|
| E1 | FE `src/app/(site)/(social-event)/access/page.tsx:42–70,98–110,155–174` | Selección local, POST de canje, GET de historial posterior, capturas de estado y mensaje de error compartido. |
| E2 | FE `src/app/(site)/(social-event)/access/page.tsx:112–139,164–174` | Cámara trasera preferida, 10 fps, cuadro de 240 × 240, callback de lectura fallida vacío, llamada a stop antes de canjear. |
| E3 | BE `src/services/admission/admission.service.ts:101–140`; `src/routes/admission/admission.routes.ts:56–63` | Autorización previa, alcance por evento, escritura condicional, auditoría transaccional, máximo de 100 y traducción genérica a 403. |
| E4 | BE `src/services/admission/admission.service.ts:58–99`; `prisma/schema.prisma:493–529` | Emisión diferida, propiedad, compra pagada, índices únicos por asistencia y unidad, token único y estado por pase. |
| E5 | FE `src/app/(site)/(social-event)/tickets/page.tsx:14–44`; `src/app/(site)/(social-event)/ticket/ui/TicketQRCode.tsx:107–156` | Conteo por compra con reconsulta, estado por unidad al montar el detalle, diálogo, descarga condicionada y copia. |
| E6 | BE `src/services/admission/admission.service.ts:3–56`; `src/routes/admission/admission.routes.ts:6–19,35–59`; FE `src/components/ui/sidebar/Sidebar.tsx:42–52,85` | Roles, invitaciones internas, revocación y visibilidad del módulo. |
| E7 | BE `src/services/payment/payment-finalization.ts:8–25`; `src/services/ticket/ticket.service.ts:64–83,103–125`; FE `src/app/(site)/payments/response/page.tsx:34–44,120–141`; `src/app/(site)/(social-event)/tickets/ui/PendingPurchases.tsx:34–47` | Confirmación de pago separada de la emisión y estados de compra en pantalla. |
| E8 | FE `src/components/events/TableTicketDetails.tsx`; `src/components/events/add-event-step/TicketsStep.tsx:113–116`; BE `src/services/ticket/ticket.service.ts:21–64` | Capacidad informativa por mesa, ubicación opcional y venta por cantidad de unidades. |
| E9 | FE `src/api/event.api.ts:4–49`; `src/app/(site)/(social-event)/access/page.tsx:72–95,177–199` | Un intento de refresco de sesión, acciones de personal y presentación del historial. |
| E10 | BE `src/services/event-attendance/eventAttendance.service.ts:15–63`; `src/services/payment/payment-finalization.ts:21–23`; FE `src/utils/access-pass.ts:28–40` | Registro y pago comparten asistencia; el catálogo suprime la tarjeta gratuita ante una compra del mismo evento. |
