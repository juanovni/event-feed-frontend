# QA aislado de precio único y neto mínimo

PostgreSQL 16 desechable, API real de cotización y preparación, y Chromium con el frontend aislado. La migración `20261215170000_unified_ticket_price` se aplicó sobre el esquema previo y Prisma confirmó que el resultado coincide con el modelo.

| Caso | Resultado |
|---|---|
| Activación y edición de neto | El dueño previsualizó un neto distinto por tipo de entrada. El servidor rechazó confirmar ese neto con una versión anterior y rechazó la activación por otro usuario. |
| Precio público y paridad | El evento y la cotización mostraron $12,82 por General. La solicitud interceptada de PayPhone y la orden SmartPay registraron 1.282 centavos en USD. |
| Cantidades y gratuidad | Tres entradas General más una cortesía cotizaron $38,46. Una cortesía sola cotizó $0,00. |
| Validez e historial de precio | El backend rechazó un total alterado y una cotización expirada con HTTP 409, antes de llamar a PayPhone. Un cambio en la tasa global después de activar el evento conservó los importes pactados. |
| PayPhone en Mis ventas | Neto mínimo $10,00, IVA de entrada $1,50 y comisión de plataforma $0,58 con IVA. El costo previsto fue $0,74. Al conciliar un costo simulado de $0,75, TheNextTicket cubrió $0,01 y el desembolso calculado quedó en $11,50. El neto tras reservar el IVA quedó en $10,00. |
| SmartPay en Mis ventas | Se mostraron $12,82 recibidos directamente, $0,58 de comisión registrada con IVA, $1,50 de IVA de entrada y $10,74 de neto después de comisión e IVA. El cálculo no genera un desembolso de TheNextTicket. |
| Verificación visual | Chromium comprobó el total en el detalle del evento y el desglose del organizador en formato de escritorio. La copia de frontend usó tipografía de respaldo. |

PayPhone respondió mediante un interceptor local, incluyendo una confirmación ficticia. SmartPay usó una conexión ficticia con preparación real de la orden y una confirmación de QA en la base local. No se envió dinero, ni se conectó a Banco Guayaquil o a PayPhone. El registro de la comisión SmartPay pertenece a este precio. Su corte y su cobranza quedan para la fase correspondiente.

[Precio público](precio-unico-qa-publico.png) · [Resumen del organizador](precio-unico-qa-liquidacion.png) · [Detalle de las compras](precio-unico-qa-detalle.png)
