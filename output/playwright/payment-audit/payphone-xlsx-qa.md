# QA aislado de importación del Reporte global de PayPhone

Se probó en Chromium con la API real de liquidaciones y un PostgreSQL desechable en loopback. El archivo original se leyó en el navegador. Su solicitud de vista previa fue interceptada localmente para comprobar el formato generado sin transmitir los datos del reporte a la API. Las capturas y escrituras corresponden solo a ventas ficticias.

| Caso | Resultado |
|---|---|
| Reporte original y formato de importación | Se leyó el ID y se convirtió una Tarifa Total negativa de $0,06 en seis centavos de costo. La solicitud contenía únicamente el ID y el costo de la venta, además del alcance y la referencia del lote. |
| Vista previa de un reporte ficticio | Mostró una coincidencia, una diferencia, una venta fuera del evento, una fila sin compra asociada y tres filas omitidas. No cambió el estado de ninguna compra. |
| Aplicar el lote | Confirmó el costo de la coincidencia y dejó la diferencia pendiente. La venta ajena permaneció sin conciliar. |
| Vista previa desactualizada | La API devolvió HTTP 409 después de cambiar los costos del corte. Con y sin barra final, la ruta de vista previa mantuvo los datos sin cambios. |
| Datos inválidos y alternativa manual | Se rechazó un XLSX con IDs duplicados. El pegado manual siguió funcionando y la vista previa reconoció una compra ya conciliada. |
| Texto en Mis ventas | La compra mostró $0,06 estimados mientras estaba pendiente y $0,07 confirmados tras conciliar el nuevo costo ficticio. El contador pasó de una compra pendiente a «Costos conciliados». |

TypeScript pasó en ambos repositorios. La copia temporal usó tipografía de respaldo y omitió rutas auxiliares ajenas a liquidaciones. No se movió dinero real.

[Vista previa XLSX](payphone-xlsx-vista-previa-qa.png) · [Lote aplicado](payphone-xlsx-lote-aplicado-qa.png) · [Costo pendiente en Mis ventas](payphone-texto-pendiente-qa.png) · [Costo confirmado en Mis ventas](payphone-texto-confirmado-qa.png)
