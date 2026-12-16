# QA en navegador — Cobranza SmartPay

Chromium de escritorio, frontend temporal, API real de liquidaciones y PostgreSQL aislado. Las cuentas de organizador, administración y banco, el evento, la venta y el PDF fueron ficticios. Las solicitudes externas del navegador quedaron bloqueadas.

| Paso | Resultado |
|---|---|
| Organizador abre Mis ventas → Liquidación → Cortes de comisión SmartPay | Vio el corte principal por $0,58, su referencia, vencimiento y datos de la cuenta ficticia. |
| Organizador reporta $0,20 con un PDF ficticio | El abono quedó «En verificación». Los abonos verificados seguían en $0,00 y el saldo pendiente en $0,58. |
| Administración abre el corte del evento | Descargó el comprobante, indicó la fecha y hora del ingreso y confirmó el abono desde el panel. |
| Ambos perfiles consultan el resultado | El abono aparece «Verificado» por $0,20. El corte original sigue en $0,58 y el saldo pendiente baja a $0,38. PostgreSQL registró una sola fila verificada por 20 centavos. |

La copia de QA usó tipografía de respaldo. La API de prueba devolvió 404 en consultas auxiliares de navegación ajenas a la cobranza. Las llamadas del recorrido de SmartPay y liquidaciones respondieron correctamente. Se cerró el entorno al terminar. No se realizaron transferencias reales ni cambios de código para esta verificación.

[Estado de cuenta inicial](smartpay-browser-01-corte-organizador.png) · [Abono pendiente](smartpay-browser-02-abono-en-revision.png) · [Revisión administrativa](smartpay-browser-03-administracion-revisa.png) · [Abono verificado](smartpay-browser-04-administracion-verifica.png) · [Saldo actualizado del organizador](smartpay-browser-05-saldo-organizador.png)

## Segundo abono y corte complementario

En una nueva base desechable se preparó un corte principal de $0,58 con el primer abono de $0,20 verificado y una compra ficticia confirmada después del cierre del evento.

| Paso | Resultado |
|---|---|
| El organizador reporta el segundo abono de $0,38 | Aparece en verificación y el saldo principal sigue en $0,38. |
| Administración confirma el segundo ingreso | El corte muestra «Pagado», $0,58 de abonos verificados y saldo de $0,00 en ambos perfiles. |
| Administración publica los cortes disponibles | Aparece un solo corte complementario por $0,58, «Por pagar», con su propia referencia y con la venta tardía como única partida. |
| El organizador vuelve a Mis ventas | Ve ambos cortes por separado. El principal conserva su venta original, sus dos abonos y el saldo de $0,00. |

La fecha de cierre ficticia fue el 6 de diciembre a las 19:00 de Guayaquil y la confirmación tardía correspondió a ese domingo a las 23:45. El corte complementario quedó al final de ese domingo. PostgreSQL corroboró un principal de 58 centavos, una venta y dos abonos verificados por 58 centavos, y un complementario de 58 centavos, una venta y cero abonos. La copia temporal usó tipografía de respaldo y omitió rutas auxiliares de otros módulos. Sin cambios de código ni movimientos reales.

[Segundo abono en revisión](smartpay-browser-06-segundo-abono-pendiente.png) · [Administración confirma el pago](smartpay-browser-07-segundo-abono-verificado.png) · [Complementario en Administración](smartpay-browser-08-corte-complementario-admin.png) · [Principal pagado en Mis ventas](smartpay-browser-09-corte-pagado-organizador.png) · [Complementario en Mis ventas](smartpay-browser-10-corte-complementario-organizador.png)
