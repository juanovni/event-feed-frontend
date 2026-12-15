# Auditoría transaccional, financiera y comercial de TheNextTicket

15 de diciembre de 2026 · USD · Ecuador

## Diagnóstico ejecutivo

1. **PayPhone monetiza la venta y SmartPay monetiza cero en el código auditado.** PayPhone cobra el precio de la selección más IVA de la entrada. El cálculo de liquidación resta procesamiento y comisión de TheNextTicket. SmartPay envía el mismo total a la cuenta del organizador y guarda ambas tasas de procesamiento y la comisión de plataforma en cero. Con cualquier costo variable de soporte, el SmartPay actual tiene contribución negativa.
2. **La propuesta de precio único mejora la previsibilidad, pero el “neto mínimo” necesita una definición contractual.** El neto de la liquidación, el efectivo recibido en el banco y lo que finalmente conserva el organizador son cifras distintas. Recomiendo garantizar el precio base antes de obligaciones propias del organizador, con el IVA de la entrada identificado por separado. Los promotores, devoluciones, costos del evento y retenciones aplicables deben tener reglas explícitas. Si se promete un neto posterior a promotores, hay que incorporarlos al cálculo.
3. **El mayor vacío es el ciclo financiero posterior al cobro.** Hay reservas, validación, emisión y ajustes de promotores, pero no encontré un flujo integral del principal para reembolso parcial, contracargo, reversión de liquidación y recuperación de saldo. No ampliaría la custodia de fondos sin resolver ese ciclo.
4. **La conciliación PayPhone debe confirmar el neto real por lote.** El costo previsto permite cotizar. El extracto evidencia el descuento efectivo. Un error al liquidar fondos de varios eventos desde un saldo compartido afecta caja aunque la tarifa nominal sea estable.
5. **Deuna merece evaluación por costo y alcance, no activación inmediata.** Hay una propuesta y una tarifa anunciada para empresas. La contratación debe confirmar IVA, acreditación, cobertura y excepciones del canal exacto. La ventaja económica de una tarifa menor se pierde si cae la conversión o suben los costos operativos.

### Alcance y nivel de evidencia

- **Código.** Revisión estática de ambos repositorios en la rama de trabajo PayPhone, con cambios locales previos de conciliación. Su presencia local no acredita su despliegue. OpenSpec de precio único/SmartPay y Deuna se trata como diseño.
- **QA navegador.** Checkout real de frontend en copia aislada, con cuentas, respuestas y abonos ficticios. No mide conversión real, latencia bancaria, aceptación de tarjetas ni funcionamiento del proveedor externo.
- **Simulación.** Los costos operativos y la comisión de promotor son supuestos de sensibilidad. Las tasas de plantilla reproducen un escenario del código, sin inferir tarifas activas, facturación tributaria o configuración de producción.
- **Fuentes externas.** Documentación pública consultada para condiciones anunciadas. Contrato mercantil, facturas, extractos y métricas de producción requieren evidencia adicional.

## 1. Flujos y monetización verificados en código

| Flujo | Resultado financiero y operativo | Evidencia |
|---|---|---|
| PayPhone | Checkout muestra subtotal, IVA de entrada y total. Backend toma tipo y cantidad, vuelve a consultar tarifa y disponibilidad, calcula y envía subtotal más IVA al proveedor. Guarda comisión, tasas y costo previsto por venta. El neto resta comisión e IVA de TheNextTicket y costo previsto o conciliado. Rama local incluye lote, diferencias y revisión previa al desembolso. | [Checkout](/var/www/html/event-feed-frontend/src/components/payment/PaymentModal.tsx:940) · [Preparación](/var/www/html/event-feed-backend/src/services/payment/payment.service.ts:188) · [Importe al proveedor](/var/www/html/event-feed-backend/src/services/payment/payment.service.ts:312) · [Liquidación](/var/www/html/event-feed-backend/src/services/settlement/settlement.service.ts:165) |
| SmartPay | Piloto según conexión activa por organizador y evento. La transferencia va al organizador. El sistema verifica cuenta, importe exacto, moneda, referencia, ventana y duplicados. Hay avisos, revisión y carga de extractos. El checkout guarda comisión de plataforma y costo de procesamiento en cero. No genera cuenta por cobrar a favor de TheNextTicket. | [Cálculo por medio](/var/www/html/event-feed-backend/src/services/payment/payment.service.ts:224) · [Conciliación](/var/www/html/event-feed-backend/src/services/smartpay/smartpay-reconciliation.ts:40) · [Extractos](/var/www/html/event-feed-backend/src/services/smartpay/smartpay-statement.ts:96) |
| Deuna | Propuesta local de integración, con API y conciliación pendientes de implementación. La página comercial de Empresas anuncia 2 % por operación digital y acredita al siguiente día laborable en Banco Pichincha. El anuncio no prueba IVA incluido, condiciones para este comercio ni tratamiento contractual de reversos. El enlace publicado requiere móvil y app Deuna. Probar QR escritorio y enlace móvil con contrato y sandbox propios. | [Diseño local](/var/www/html/event-feed-backend/openspec/changes/integrate-deuna-payments/design.md) · [Deuna Empresas](https://www.deuna.ec/negocios/empresas) |
| Entradas, mesas y órdenes | La comisión de evento es porcentual sobre el subtotal de la orden o fija multiplicada por unidades pagadas. Una mesa configurada como tipo de entrada cuenta como una unidad comercial. La reserva es un estado operativo de compra, sin tarifa independiente encontrada. No hay combinación fija + porcentaje ni cargo fijo por orden en el cálculo auditado. | [Calculadora](/var/www/html/event-feed-backend/src/services/settlement/settlement.service.ts:45) · [Tarifa de evento](/var/www/html/event-feed-backend/src/routes/event-review/event-review.routes.ts:174) · [Modelo](/var/www/html/event-feed-backend/prisma/schema.prisma:208) |
| Organizadores y promotores | Existe configuración global y reemplazo por evento. No encontré una tarifa contractual por organizador heredada automáticamente por sus eventos. El promotor se atribuye por orden y su cálculo puede ser fijo por unidad o porcentual sobre el subtotal elegible. El organizador le paga directamente y lo ve como obligación separada. Hay ajustes de promotor por reembolso y contracargo. | [Configuración global y cálculo](/var/www/html/event-feed-backend/src/services/settlement/settlement.service.ts:18) · [Comisión del promotor](/var/www/html/event-feed-backend/src/services/payment/promoter-commission.ts:1) · [Ajustes](/var/www/html/event-feed-backend/src/routes/promoter/promoter.routes.ts:84) |

PayPhone publica **5 % + IVA sobre su comisión**, deducidos del cobro, y retiro bancario Business sin cargo. El contrato y los estados de cuenta determinan las condiciones efectivas, costos extraordinarios y cobertura de reversos. Un desembolso de TheNextTicket al organizador es una operación separada del retiro de la billetera de PayPhone. [Tarifa Business](https://help.payphone.app/hc/es/articles/31453492724763--Cu%C3%A1nto-cuesta-usar-Payphone-Business) · [Retiro bancario](https://help.payphone.app/hc/es/articles/31453833566107--C%C3%B3mo-retiro-a-mi-cuenta-bancaria-desde-Payphone-Business)

## 2. Distribución de costos y responsabilidades

| Concepto | Actual según código | Política recomendada |
|---|---|---|
| Procesamiento PayPhone | PayPhone deduce del saldo del comercio. El cálculo de liquidación lo descuenta de lo remitido al organizador. | Incluir un costo previsto al fijar el precio público común. Conciliar por lote y registrar desvíos reales. TheNextTicket absorbe solo la parte que rompe el mínimo pactado, con umbral de alerta y revisión de tarifa para ventas futuras. |
| Comisión de TheNextTicket | Sale de la liquidación PayPhone. SmartPay genera cero. | Misma comisión comercial por evento en ambos medios. Deducción del desembolso PayPhone y cuenta por cobrar SmartPay por corte de evento. Publicar un único precio final. |
| IVA de entrada, comisión y procesamiento | Tres conceptos. IVA de entrada aumenta el cobro. IVA de comisión y procesamiento están en la liquidación. La configuración no identifica por sí sola al obligado tributario. | Determinar emisor, base, tratamiento y responsable por concepto. Contabilidad concilia factura y liquidación. El IVA recaudado no es ingreso de TheNextTicket. [SRI, facturación electrónica](https://www.sri.gob.ec/facturacion-electronica) |
| Promotor | Obligación y pago del organizador. Ajustes trazables en ese subflujo. | Mantenerlo como costo del organizador o declararlo expresamente dentro de la garantía y cotizarlo. Un incentivo financiado por TheNextTicket reduce su contribución. |
| Reembolsos y contracargos | Ajustes de promotor encontrados. Falta responsabilidad ejecutable del principal y cierre de efectivo. | Definir condiciones contractuales por motivo, medio, momento y responsable. Antes de pagar, deducir el principal que corresponda. Después de pagar, registrar saldo recuperable o pérdida autorizada. Definir quién soporta tarifas no devueltas, si el contrato las contempla. |
| Conciliación bancaria | Revisión y extractos operados en SmartPay. Sin tarifa operativa modelada en checkout ni costo por revisión. | Incluir revisión normal en comisión; medir costo por orden y por excepción. Cobrar extras al organizador solo por servicios pactados y distinguibles. |
| Descuentos y promociones | No encontré un motor general de cupones aplicado a la cotización revisada. El código de promotor atribuye comisión. | Registrar patrocinador, importe, vigencia y prorrateo. Descuento del organizador reduce su base según acuerdo. Descuento financiado por plataforma reduce su contribución. Evitar recargo condicionado a tarjeta. |

**Modelos evaluados.** Cobrar todos los cargos al comprador como incremento específico de tarjeta entra en conflicto con la paridad del precio prevista en el art. 50. Cargar todos los costos al organizador es fácil de operar, pero mantiene el neto variable. Subsidiarlos desde TheNextTicket facilita adquisición y puede producir pérdidas transaccionales. El modelo compartido recomendado usa precio final común, comisión contractual, ahorro SmartPay para el organizador y cobertura controlada por TheNextTicket frente a desviaciones de PayPhone. El desglose público debe mostrar desde la oferta el total y los impuestos y cargos aplicables. [Ley Orgánica de Defensa del Consumidor, arts. 9, 19 y 50](https://controlelectrico.gob.ec/wp-content/uploads/downloads/2024/08/LEY_ORGANICA_DE_DEFENSA_DEL_CONSUMIDOR.pdf)

## 3. Economía por orden

Importes en USD. Una unidad comercial por orden, mesas en $250 y $500. Tasas ilustrativas de la plantilla de código con IVA de entrada, de comisión y de procesamiento del 15 %, comisión de TheNextTicket del 5 % de la base y PayPhone del 5 % del procesado más IVA de esa comisión. Promotor hipotético del 5 % de la base a cargo del organizador. Costo variable hipotético de TheNextTicket de $0,30 PayPhone y $0,60 SmartPay por orden. Para SmartPay se supone costo financiero bancario directo de $0,00 y su administración se contempla en los $0,60. No se presupone exención ni tasa tributaria universal. Las cantidades de IVA son reservas ilustrativas sobre la operación mostrada, sin computar créditos, retenciones o tributos del contrato real.

El ingreso bruto de TheNextTicket es su comisión sin IVA. La contribución resta el costo operativo variable y cualquier desvío o subsidio asumido por TheNextTicket. En estas tablas se supone coincidencia exacta con el costo previsto, sin devoluciones, contracargos ni incobrables. El neto de organizador en la última columna se expresa antes y después del promotor y de reservar el IVA de la entrada, para distinguir caja recibida y resultado comercial. En la propuesta el mínimo se fija **después de reservar el IVA de la entrada y antes de la obligación de promotor**. Es una recomendación explícita para evitar garantizar un neto superior al realmente cotizado. El ejemplo de OpenSpec de $11,21 usa supuestos distintos y se mantiene como ejemplo de una entrada sin IVA propio y comisión de $0,56 con IVA.

[CSV con los 28 escenarios y separación de cada IVA](/var/www/html/event-feed-frontend/output/playwright/payment-audit/simulaciones-usd.csv)

### Actual según código y tasas de plantilla

| Medio | Base | Total comprador | Proc. con IVA | IVA entrada / TNT / proc. | Promotor | Ingreso TNT sin IVA | Contribución TNT | Organizador antes / después de promotor e IVA entrada |
|---|---:|---:|---:|---|---:|---:|---:|---|
| PayPhone | 5.00 | 5.75 | 0.33 | 0.75 / 0.04 / 0.04 | 0.25 | 0.25 | -0.05 | 5.13 / 4.13 |
| SmartPay | 5.00 | 5.75 | 0.00 | 0.75 / 0.00 / 0.00 | 0.25 | 0.00 | -0.60 | 5.75 / 4.75 |
| PayPhone | 10.00 | 11.50 | 0.67 | 1.50 / 0.08 / 0.09 | 0.50 | 0.50 | 0.20 | 10.25 / 8.25 |
| SmartPay | 10.00 | 11.50 | 0.00 | 1.50 / 0.00 / 0.00 | 0.50 | 0.00 | -0.60 | 11.50 / 9.50 |
| PayPhone | 20.00 | 23.00 | 1.32 | 3.00 / 0.15 / 0.17 | 1.00 | 1.00 | 0.70 | 20.53 / 16.53 |
| SmartPay | 20.00 | 23.00 | 0.00 | 3.00 / 0.00 / 0.00 | 1.00 | 0.00 | -0.60 | 23.00 / 19.00 |
| PayPhone | 50.00 | 57.50 | 3.31 | 7.50 / 0.38 / 0.43 | 2.50 | 2.50 | 2.20 | 51.31 / 41.31 |
| SmartPay | 50.00 | 57.50 | 0.00 | 7.50 / 0.00 / 0.00 | 2.50 | 0.00 | -0.60 | 57.50 / 47.50 |
| PayPhone | 100.00 | 115.00 | 6.61 | 15.00 / 0.75 / 0.86 | 5.00 | 5.00 | 4.70 | 102.64 / 82.64 |
| SmartPay | 100.00 | 115.00 | 0.00 | 15.00 / 0.00 / 0.00 | 5.00 | 0.00 | -0.60 | 115.00 / 95.00 |
| PayPhone | 250.00 | 287.50 | 16.54 | 37.50 / 1.88 / 2.16 | 12.50 | 12.50 | 12.20 | 256.58 / 206.58 |
| SmartPay | 250.00 | 287.50 | 0.00 | 37.50 / 0.00 / 0.00 | 12.50 | 0.00 | -0.60 | 287.50 / 237.50 |
| PayPhone | 500.00 | 575.00 | 33.06 | 75.00 / 3.75 / 4.31 | 25.00 | 25.00 | 24.70 | 513.19 / 413.19 |
| SmartPay | 500.00 | 575.00 | 0.00 | 75.00 / 0.00 / 0.00 | 25.00 | 0.00 | -0.60 | 575.00 / 475.00 |

### Propuesta de precio único y neto mínimo

| Medio | Base | Total comprador | Proc. con IVA | IVA entrada / TNT / proc. | Promotor | Ingreso TNT sin IVA | Contribución TNT | Organizador antes / después de promotor e IVA entrada |
|---|---:|---:|---:|---|---:|---:|---:|---|
| PayPhone | 5.00 | 6.41 | 0.37 | 0.75 / 0.04 / 0.05 | 0.25 | 0.25 | -0.05 | 5.75 / 4.75 |
| SmartPay | 5.00 | 6.41 | 0.00 | 0.75 / 0.04 / 0.00 | 0.25 | 0.25 | -0.35 | 6.12 / 5.12 |
| PayPhone | 10.00 | 12.82 | 0.74 | 1.50 / 0.08 / 0.10 | 0.50 | 0.50 | 0.20 | 11.50 / 9.50 |
| SmartPay | 10.00 | 12.82 | 0.00 | 1.50 / 0.08 / 0.00 | 0.50 | 0.50 | -0.10 | 12.24 / 10.24 |
| PayPhone | 20.00 | 25.62 | 1.47 | 3.00 / 0.15 / 0.19 | 1.00 | 1.00 | 0.70 | 23.00 / 19.00 |
| SmartPay | 20.00 | 25.62 | 0.00 | 3.00 / 0.15 / 0.00 | 1.00 | 1.00 | 0.40 | 24.47 / 20.47 |
| PayPhone | 50.00 | 64.06 | 3.68 | 7.50 / 0.38 / 0.48 | 2.50 | 2.50 | 2.20 | 57.50 / 47.50 |
| SmartPay | 50.00 | 64.06 | 0.00 | 7.50 / 0.38 / 0.00 | 2.50 | 2.50 | 1.90 | 61.18 / 51.18 |
| PayPhone | 100.00 | 128.12 | 7.37 | 15.00 / 0.75 / 0.96 | 5.00 | 5.00 | 4.70 | 115.00 / 95.00 |
| SmartPay | 100.00 | 128.12 | 0.00 | 15.00 / 0.75 / 0.00 | 5.00 | 5.00 | 4.40 | 122.37 / 102.37 |
| PayPhone | 250.00 | 320.29 | 18.41 | 37.50 / 1.88 / 2.40 | 12.50 | 12.50 | 12.20 | 287.50 / 237.50 |
| SmartPay | 250.00 | 320.29 | 0.00 | 37.50 / 1.88 / 0.00 | 12.50 | 12.50 | 11.90 | 305.91 / 255.91 |
| PayPhone | 500.00 | 640.58 | 36.83 | 75.00 / 3.75 / 4.80 | 25.00 | 25.00 | 24.70 | 575.00 / 475.00 |
| SmartPay | 500.00 | 640.58 | 0.00 | 75.00 / 3.75 / 0.00 | 25.00 | 25.00 | 24.40 | 611.83 / 511.83 |

### Sensibilidad y pérdidas

- **PayPhone con ticket de $5.** A 5 % de comisión, $0,25 de ingreso sin IVA menos $0,30 de costo variable da **−$0,05**. Con esos supuestos el punto de equilibrio es aproximadamente $6 de base, antes de reservas de riesgo. Una tarifa mínima por orden pactada con el organizador puede cubrir ese costo y mantener un precio público común.
- **SmartPay actual.** Con $0 de ingreso y $0,60 operativos hipotéticos, pierde **$0,60** en todos los tamaños. A 5 % la base de equilibrio es $12 si se cobra toda la comisión. Para una entrada de $20 el cargo de $1 dejaría $0,40 antes de incobrables. Si SmartPay recauda efectivamente solo el 60 % de ese cargo, la contribución esperada baja a cero.
- **Garantía financiada por TheNextTicket.** Con el ejemplo de $11,21 y $0,49 de base de comisión, quedan $0,19 tras $0,30 operativos antes de diferencias. Si TheNextTicket absorbe más de $0,19, la orden pasa a pérdida. Si además subsidia un descuento, el umbral baja por el mismo importe.
- **Exposición de mesas.** Una devolución de principal sin recuperación después del desembolso puede consumir la contribución de muchas ventas. Aprobar retiros con un saldo agregado sin reserva por evento mezcla exposición y efectivo disponible. Medir devoluciones, recuperaciones, pérdida por contracargo y máximos de saldo a desembolsar por evento.
- **Deuna.** En una orden de $11,50, aplicar la tasa de 2 % anunciada de forma ilustrativa da $0,23 antes de verificar su IVA y cualquier cargo adicional, frente a $0,67 con IVA en PayPhone bajo los supuestos de la tabla. La comparación contractual debe usar costo integral, acreditación, soporte, pérdidas y tasa de éxito. Mantener la tarifa Deuna como variable hasta obtener una cotización comercial aplicable. [Deuna Empresas](https://www.deuna.ec/negocios/empresas)

## 4. Arquitectura, integridad y riesgo financiero

| Prioridad | Evidencia y riesgo | Acción defensiva y criterio de aceptación |
|---|---|---|
| Alta | Backend toma precios y comisiones de registros propios, controla disponibilidad y valida el total esperado de checkout cuando se envía. La interfaz usa una tasa pública independiente para mostrar el precio antes de cotizar. La prueba de divergencia indujo un cambio de $11,50 a $11,60 sin aviso específico durante la comparación entre detalle y cotización. Diferencias reales de configuración o redondeo deben verificarse con la configuración activa. | Una fuente de configuración monetaria versionada. Cotización con ID, moneda, desglose, expiración y huella de selección. Toda preparación paga exige una cotización válida. Pruebas de redondeo para fracciones de centavo, varias unidades, mesa y combinación de gratuitas. |
| Alta | Historias monetarias guardadas en centavos dentro de `TicketSettlement`, pero `Ticket` conserva importes Float y la verificación PayPhone reconvierte a centavos. El checkout trabaja con tipos de precio que también usan Float. | Adoptar importe canónico en centavos, compararlo con PayPhone en su unidad original y migrar con comparación de históricos. Bases, retiros, impuestos y ajustes suman exactamente. |
| Alta | La preparación utiliza clave única, huella, bloqueo y reserva transaccional. La llamada externa y el guardado de URL se realizan después de reservar. Una respuesta ambigua requiere recuperación. La confirmación comprueba propiedad, referencia, monto y moneda; finaliza de manera transaccional. | Registro durable del evento del proveedor, conciliación periódica y cola de revisión para aprobaciones tardías, carreras con cancelación y pérdida de respuesta. Verificar con sandbox qué garantías ofrece el proveedor para consultar una preparación ambigua. |
| Alta | SmartPay exige coincidencia exacta de importe, cuenta y moneda. Su validación tiene referencias únicas y protección entre aviso, revisión y extracto. Los pagos incompletos, excedentes y con reserva expirada requieren tratamiento explícito de fondos. | Bandeja y subregistro de fondos sin asignar por cuenta e importe. Separar “abono verificado” de “entrada emitida”. Probar parciales, exceso, varios abonos, duplicados y retorno de fondos; impedir emisión múltiple. Auditar identidad de quien confirma el ingreso y el origen del aviso. |
| Alta | Hay un único intento por ticket y una liquidación por ticket. El modelo actual representa la compra y su estado, con escaso soporte para múltiples operaciones financieras posteriores. | Evolución compatible a orden, líneas, intentos y asientos de cobro, devolución, ajuste, saldo por cobrar y pago. Unicidad por proveedor/comercio/referencia y asignaciones explícitas por corte. |
| Alta | No encontré flujo integral de devoluciones, contracargos y reversos de principal. Ajustar promotor no reconcilia el principal ni revoca por sí solo una entrada. | Registrar reversos parciales/totales, emitir documentos vinculados según corresponda, definir revocación y conciliar el saldo con adquirente. Asignar responsabilidad y reserva por evento. |
| Media | Administración guarda revisión y pago de liquidación. El lote local registra referencia y ajustes. La trazabilidad financiera sigue repartida entre modelos de compra, conciliación y descarga del proveedor. | Identificador de corte y lote persistente, referencias bancarias, evidencia inalterable y registro de actor. Separar pago registrado, transferencia bancaria confirmada y conciliación. Exportación por organizador, evento y moneda con totales reconciliables. |
| Media | La plantilla del repositorio contiene valores de ejemplo para credenciales de siembra. Su uso en ambientes compartidos no está verificado. Los datos de facturación y comprobantes son sensibles. | Revisar que los ejemplos no se compartan con ambientes expuestos. Minimizar acceso y retención, redactar registros y no incluir identificaciones, teléfonos, cuentas ni secretos en telemetría. |

Evidencia de implementación. [Preparación y confirmación](/var/www/html/event-feed-backend/src/services/payment/payment.service.ts:130) · [Recuperación](/var/www/html/event-feed-backend/src/services/payment/payment-recovery.service.ts:35) · [Finalización transaccional](/var/www/html/event-feed-backend/src/services/payment/payment-finalization.ts:11) · [Validación SmartPay](/var/www/html/event-feed-backend/src/services/smartpay/smartpay-reconciliation.ts:40) · [Modelo de pago](/var/www/html/event-feed-backend/prisma/schema.prisma:435) · [Revisión y pago](/var/www/html/event-feed-backend/src/routes/settlement/settlement.routes.ts:129)

## 5. Checkout y CRO

| Prioridad | Hallazgo o hipótesis | Mejora y medición |
|---|---|---|
| Alta | El detalle y la selección presentan IVA incluido estimado en frontend. El último paso muestra el importe de la cotización. Esto favorece transparencia cuando ambas fuentes coinciden. | Mostrar explícitamente el precio final de cada selección y la misma cifra en el CTA. Si caduca la cotización, resaltar importe anterior y actual y pedir confirmación. Medir discrepancias y abandono posterior al cambio de precio. |
| Alta | Inicio de sesión requerido para pasar de la selección al checkout. La pantalla de datos incluye seis campos obligatorios de contacto/facturación, aceptación de términos y promotor opcional. Traspaso externo en PayPhone añade un paso. | Medir el corte en autenticación. Validar con facturación qué datos deben pedirse en qué momento. Reutilizar datos del perfil, mejorar autocompletado, ofrecer enlace de acceso simple o checkout invitado si el modelo de entrega lo permite. Mantener recuperación de compras y validación de identidad donde corresponda. |
| Alta | SmartPay incorpora datos bancarios, reserva y número de comprobante; el pago puede quedar pendiente de validación. Un usuario que confunde reporte con acreditación puede repetir el pago. | Destacar importe exacto, banco, beneficiario, vencimiento y ayuda. Copia accesible y explicación de “comprobante recibido”, “abono verificado” y “entradas disponibles”. Medir transferencias imperfectas, referencias no reportadas, repetición y tiempo hasta emisión. |
| Media | Un código de promotor no válido bloquea el avance mientras hay texto; hay opción para continuar sin promotor. Puede haber abandono si se interpreta como un requisito. | Mostrar código opcional en sección desplegable y acción próxima para omitirlo. Medir intentos fallidos y recuperación. |
| Media | Los mensajes y los CTA varían entre escritorio y móvil por componentes responsivos. Los grupos largos de campos compiten con resumen y método. | Mantener total y CTA visibles, usar teclados adecuados y probar foco, errores, lectura de precio, volver sin perder selección y teclado virtual. Medir por dispositivo y método. |

**Instrumentación mínima.** Registrar vista del detalle, selección, solicitud y respuesta de cotización, inicio de sesión, errores por campo sin valores, elección del método, preparación, salida a PayPhone, retorno, reporte SmartPay, aprobación y emisión. Relacionar por identificadores opacos, separar errores de validación de fallos del proveedor y calcular compra aprobada por inicio de checkout. Medir tiempo a aprobación, contacto a soporte, cobro efectivo de comisión y margen por método. Las hipótesis de abandono requieren datos.

### Evidencia Playwright

| Escenario | Resultado |
|---|---|
| PayPhone en 1440 × 1000 | El detalle presentó $11,50. Tras seleccionar una General y completar datos ficticios, el paso de confirmación mostró $11,50 en total y CTA. La preparación simulada recibió 1150 centavos y clave de idempotencia. La navegación al proveedor fue interceptada en Chromium. [Resumen PayPhone](output/playwright/payment-audit/payphone-total.png) |
| Regreso PayPhone | Con respuestas simuladas, el comprador vio «Pago por completar» y pudo consultar el mismo intento hasta ver «Tu compra se realizó correctamente». [Pendiente](output/playwright/payment-audit/payphone-pendiente.png) · [Confirmado](output/playwright/payment-audit/payphone-confirmado.png) |
| SmartPay en 390 × 844 | La misma selección mostró $11,50 en el CTA. Se vieron los datos bancarios ficticios y, al reportar una referencia ficticia, el checkout indicó que el comprobante estaba en revisión. [Datos bancarios](output/playwright/payment-audit/smartpay-datos-bancarios.png) · [En revisión](output/playwright/payment-audit/smartpay-en-revision.png) |
| Divergencia de cotización inducida | Con el detalle en $11,50 y una respuesta de cotización de $11,60, la nueva cifra apareció en resumen y CTA. El detalle conservó el importe original y no se mostró un aviso específico del cambio en ese paso. Es un riesgo reproducido con una divergencia deliberada, no evidencia de desalineación en producción. [Captura de contraste](output/playwright/payment-audit/diferencia-cotizacion-simulada.png) |

Los fixtures simularon la API financiera y el resultado de PayPhone. Chromium bloqueó peticiones a dominios externos y el frontend temporal usó tipografía de respaldo. Las 28 filas del CSV se comprobaron en centavos. Los escenarios actuales se cotejaron con las funciones reales del backend de cobro, impuestos y promotor. Los del modelo propuesto se verificaron como simulación, incluido el precio mínimo que cubre los cargos.

## 6. Benchmark comercial

| Plataforma | Condición pública verificada | Implicación para TheNextTicket |
|---|---|---|
| BuenPlan Ecuador | Publica que BuenPlan y el organizador coordinan reembolsos en cancelaciones. La FAQ consultada no publica tarifa general para organizadores. | Comparar responsabilidad y experiencia en cancelación. Solicitar oferta comercial para comparar tasas. [FAQ oficial](https://www.buenplan.com.ec/help/) |
| Ticketplus para Ecuador | Publica planes con mensualidad más porcentaje sobre entrada y cargo de servicio. La tabla consultada mostraba Basic a USD 25 al mes más 5 %, sin impuestos. El selector de país y la cotización determinan las condiciones aplicables a la cuenta. | Comparar costo mensual efectivo a distintos volúmenes y confirmar qué costos de pasarela quedan aparte. [Oferta para Ecuador](https://whitelabel.ticketplus.com/ecuador/) |
| Eventbrite, EE. UU. | Anuncia 3,7 % + USD 1,79 por ticket y 2,9 % de procesamiento por orden en la página consultada. País y modalidad importan. | Ejemplo de combinación fija, porcentaje y procesamiento separado por orden. Los valores no constituyen referencia contractual para Ecuador. [Precios oficiales](https://www.eventbrite.com/organizer/pricing/) |
| Ticket Tailor, Reino Unido | Publica GBP 0,60 por ticket en modalidad por uso y créditos desde GBP 0,22, más IVA. El procesador aplica sus propias tarifas. | Ejemplo de tarifa plana y procesador separado, útil para comparar el costo de mesas y descuentos por volumen. [Precios oficiales](https://www.tickettailor.com/pricing) |

## 7. Modelo recomendado y orden de implementación

| Fase | Impacto / riesgo / esfuerzo | Entrega y medición |
|---|---|---|
| P0. Base financiera | Alto / alto / medio | Confirmar contratos, obligaciones por rol y facturas, medir costo variable y fijar el significado del neto mínimo. Documentar dueño de devolución y contracargo. Cerrar diferencias entre bruto, acreditado, desembolsado y saldo por evento. |
| P0. Desembolso PayPhone | Alto / alto / medio | Operar lote contra extracto real, mostrar excepciones y validar idempotencia y bloqueo antes del pago. Medir porcentaje conciliado automáticamente, desvío y tiempo de cierre. Mantener PayPhone como opción de tarjeta de referencia. |
| P1. Monetización SmartPay | Alto / medio-alto / medio | Activar comisión contractual por evento, corte y vencimiento de siete días ya propuesto, cobro bancario verificado y cortes tardíos. Sostener el ahorro del organizador y medir recuperación y mora. Pilotar con cupos de exposición por organizador. |
| P1. Precio público y CRO | Alto / medio / medio | Cotización canónica, precio final común y vista previa de neto para organizador. Probar formularios y continuidad sin sacrificar datos necesarios. Medir aprobación por inicio, por dispositivo, medio y rango de importe. |
| P1. Registro financiero | Alto / alto / alto | Centavos canónicos, eventos de pago, asientos y reversos inmutables, corte, evidencia y exportación. Automatizar pruebas de integridad de saldo y permisos antes de escalar la operación. |
| P2. Escalamiento comercial | Medio-alto / medio / medio | Evaluar tarifa híbrida contractual con mínimo por orden y tope en mesas, escalas por volumen y organizer default con reemplazo por evento. Mantener cargos administrativos ligados a servicios definidos. Validar contribución por cohorte antes de ofertar precios. |
| P2. Deuna | Medio-alto / medio-alto / medio-alto | Obtener cotización, canal, credenciales y API de sandbox, verificar firma, consulta del pago, devoluciones y liquidación. Comparar costo efectivo, cobertura de QR/links y conversión antes de habilitar en eventos. |

**Criterio de sostenibilidad.** El precio debe cubrir costos de la pasarela y responsabilidades acordadas. La comisión de TheNextTicket debe cubrir operación variable, pérdidas esperadas y cobranza, dejando contribución positiva. Un porcentaje uniforme es fácil de explicar pero subfinancia órdenes pequeñas de revisión manual y puede resultar caro en mesas. Probar una tarifa comercial por organizador basada en volumen y costo, con excepción explícita por evento, antes de convertirla en regla de producto. La elasticidad y el margen objetivo requieren datos propios.
