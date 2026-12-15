# QA aislado de reembolsos y contracargos

PostgreSQL 16 desechable en localhost y rutas reales de liquidación. Se aplicó la migración `20261215160000_payment_reversal_movements` sobre el esquema anterior. Prisma confirmó que el esquema resultante coincide. Se utilizaron ventas, referencias bancarias y desembolsos ficticios.

| Caso | Resultado |
|---|---|
| Reembolso parcial antes del desembolso | Se reservó $2,00 de principal. El débito confirmado, con $0,06 de comisión e IVA reintegrados, redujo el disponible en $1,94. La revisión anterior se rechazó y una nueva revisión habilitó el saldo ajustado. |
| Acceso afectado y reintento | El pase afectado ya utilizado quedó identificado para revisión y su QR devolvió `invalid`. Los otros dos pases se mantuvieron vigentes. Repetir la misma evidencia devolvió el mismo movimiento. Cambiar su contenido se rechazó. |
| Reembolso total | Se invalidaron las tres unidades, incluyendo pases todavía sin generar. El disponible quedó en cero y registrar un desembolso devolvió HTTP 409. |
| Reembolso y disputa después de desembolsar | Un reembolso de $1,50, un contracargo de $2,00, un cargo del proveedor de $0,20 y una recuperación parcial de $1,30 dejaron $2,40 por recuperar del organizador en este escenario. Se conservó el importe original desembolsado. |
| Reserva creada antes del desembolso y liberada después | Se desembolsó el saldo elegible tras reservar $2,50. Al cerrarse la disputa sin débito, se registró un crédito posterior de $2,50 a favor del organizador. |
| SmartPay directo | Se registró la referencia bancaria de devolución y no se dedujo el principal de fondos de TheNextTicket. |
| Límite y concurrencia | Dos reservas concurrentes sobre el mismo principal disponible produjeron HTTP 200 y 409. Una recuperación superior al saldo del débito se rechazó. |
| Regresión PayPhone | Una diferencia de conciliación siguió bloqueando el desembolso. Tras resolverla, una nueva revisión habilitó un único registro de pago. |

TypeScript pasó en frontend y backend. El registro es administrativo. No se llamó a PayPhone ni a un banco para ejecutar transferencias o devoluciones.

## Puntos de operación

Administración consulta y registra los movimientos mediante GET y POST en `/api/settlements/admin/payment-attempts/:attemptId/reversals`. El identificador del intento aparece en las ventas conciliables de Administración. La sección de revisión y pago muestra reservas y ajustes del corte, además de los ajustes posteriores. El registro de movimientos se hace por API.

El cuerpo del POST usa `operationReference` para la operación y `evidenceReference` para cada movimiento de esa operación. El mismo intento, referencia de evidencia y contenido recupera el movimiento original. Los campos monetarios están en centavos. `taxCents` es la parte de IVA de la comisión de TheNextTicket a reintegrar. El principal corresponde al dinero revertido al comprador. `affectedPassIds` identifica accesos concretos por anular en un reembolso parcial. El total invalida todas las unidades de la compra. Ventas SmartPay siguen sujetas a confirmación bancaria y a la regla comercial de comisiones vigente.

La responsabilidad se registra explícitamente según la evidencia y el acuerdo. La cobranza del saldo posterior, el pago de créditos y la automatización de operaciones con el proveedor requieren un flujo posterior.
