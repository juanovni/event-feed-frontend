# QA aislado de cortes y cobranza SmartPay

PostgreSQL 16 desechable y rutas reales de SmartPay en localhost. Se construyó el esquema anterior, se aplicó `20261215180000_smartpay_fee_collection` y Prisma confirmó que coincide con el esquema esperado.

| Caso | Resultado |
|---|---|
| Corte principal en la fecha de finalización | Un intento al instante exacto de cierre no publicó todavía. Apenas pasó el límite, dos ejecuciones concurrentes produjeron un único corte por $0,58. Incluyó la venta verificada exactamente al cierre y excluyó compras pendientes, PayPhone y ventas SmartPay del modelo anterior. |
| Evento sin ventas elegibles | El disparador administrativo publicó un corte de $0,00 con estado Cerrado. |
| Vencimiento | Publicación el domingo 6 de diciembre a las 19:00 en Guayaquil. Vencimiento el domingo 13 a las 23:59:59.999 local. Justo después, el saldo pasó a Vencido. |
| Reporte y abono parcial | Con un comprobante ficticio de $0,20 en revisión, el saldo quedó en $0,58. Administración verificó el abono y quedaron $0,38. Un segundo abono verificado de $0,38 cerró el saldo en cero. |
| Reintentos, duplicados y rechazo | Repetir el reporte y la verificación no duplicó la aplicación. Se rechazaron un importe superior al saldo y la reutilización de la misma referencia bancaria en otro corte. Rechazar un comprobante dejó el saldo intacto. |
| Acceso a comprobantes y factura | El administrador pudo consultar el archivo original. Un organizador ajeno no pudo descargarlo. La clave ficticia de la factura quedó vinculada al corte. |
| Confirmaciones tardías | Las compras confirmadas el domingo a las 23:59:59.999 y el lunes a las 00:00, hora local, quedaron en dos cortes complementarios distintos, aunque el reporte de transferencia era anterior al cierre del evento. |
| Devolución tras emitir el corte | Una devolución generó $0,12 de saldo a favor en un corte complementario. El corte principal mantuvo su importe y sus abonos. |

TypeScript pasó en ambos repositorios. Se comprobó la lógica de fecha con reloj inyectado y la cobranza por HTTP con comprobantes ficticios. El frontend se verificó por compilación. No se enviaron fondos ni se usaron cuentas reales.

## Configuración operativa

Los cortes positivos necesitan la configuración del banco, cuenta y titular de TheNextTicket mediante `SMARTPAY_FEE_BANK`, `SMARTPAY_FEE_BANK_ACCOUNT` y `SMARTPAY_FEE_BANK_HOLDER`. El proceso publica en la aplicación los cortes disponibles y fija el vencimiento a partir de esa publicación. Los abonos requieren verificación bancaria de Administración. La factura se emite con el sistema de facturación de la empresa y se vincula con su clave. La compensación de un saldo a favor entre cortes queda como operación posterior.
