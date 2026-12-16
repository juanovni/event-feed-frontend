# QA aislado de conciliación PayPhone antes del desembolso

15 de diciembre de 2026 · PostgreSQL 16 local desechable · API real de liquidaciones · ventas y pagos registrados ficticios.

Se creó el esquema base en QA, se aplicaron en orden las migraciones de conciliación y de diferencias pendientes y Prisma confirmó que el esquema final coincide.

| Caso | Resultado |
|---|---|
| Lote con coincidencia, diferencia, venta SmartPay y venta de otro evento | La coincidencia se concilió. La diferencia quedó registrada. Las dos ventas fuera del alcance quedaron sin coincidencia. |
| Diferencia en venta sin conciliar | Revisión y registro del desembolso respondieron HTTP 409. PostgreSQL quedó con cero desembolsos para el corte. |
| Nuevo reporte contradice un costo ya conciliado después de la revisión | Se conservó el costo confirmado de $0,14 y se guardó la diferencia de $0,15 como pendiente. La API del organizador expuso el estado pendiente. Revisión y registro del desembolso volvieron a responder HTTP 409. |
| Reenvío del reporte anterior mientras hay una diferencia nueva | El lote devolvió la diferencia del reporte vigente y conservó el bloqueo. |
| Resolución con motivo y nueva revisión | Un ajuste con referencia incorrecta se rechazó. El ajuste válido desbloqueó la revisión. La revisión vieja se rechazó. La nueva revisión permitió registrar un solo desembolso, incluso al reintentar la misma solicitud. |
| Reporte posterior a un desembolso registrado | El lote devolvió HTTP 409. |

TypeScript pasó en ambos repositorios. Las verificaciones del bloqueo se ejecutaron por HTTP y se comprobaron las filas de pago en PostgreSQL. El QA no envió fondos a ningún proveedor o banco.
