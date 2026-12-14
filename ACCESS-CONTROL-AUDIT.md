# TheNextTicket · Auditoría de Control de acceso y Mis entradas

14 de diciembre de 2026 · Revisión de frontend y backend locales, con regresiones P0, P1 y P2 en QA e implementación parcial P3

## Resumen ejecutivo

**Preparación para eventos: no concluyente para operación completa.** Los dos fallos P0 quedaron corregidos y T10–T14 pasaron en QA aislado. Un canje confirmado puede recuperarse después de perder la respuesta y recargar, sin duplicar el ingreso ni su registro. Al cambiar de evento, las respuestas anteriores dejan de afectar la pantalla actual. La regresión P1 pasó T04, T07–T09 y T13. Confirmó cinco ingresos en una sola apertura de cámara simulada, recuperación tras revocación y actualización del QR tras un canje externo. P2 añadió la actualización explícita del historial y verificó la elegibilidad gratuita y pagada. En un evento mixto, una compra aprobada habilitó además un pase gratuito por asistencia que el listado no muestra. P3 incorporó vigencia y ventanas de ingreso por evento o sesión. V1–V2 y W1–W3 pasaron en PostgreSQL aislado; Chromium verificó configuración, mensaje de puerta y vigencia en el detalle. También se implementaron reversión auditable y estadísticas por evento. R1–R3 y S1–S3 pasaron en PostgreSQL y Chromium. Zonas y asignación física siguen en propuesta. Continúan pendientes la política de acumulación, la cámara en hardware real y el recorrido completo del asistente.

La regresión usó PostgreSQL descartable y sesiones sintéticas en Chromium móvil y escritorio. [Resultados posteriores a la corrección](output/playwright/access-control-audit/p0-regresion/README.md) · [Regresión P1](output/playwright/access-control-audit/p1-regresion/README.md) · [Regresión P2](output/playwright/access-control-audit/p2-regresion/README.md) · [QA de vigencia y ventanas P3](output/playwright/access-control-audit/p3-temporal/README.md) · [QA de reversión y estadísticas P3](output/playwright/access-control-audit/p3-reversion-estadisticas/README.md) · [Línea base de QA](output/playwright/access-control-audit/p0-qa.md) · [Referencias de código](output/playwright/access-control-audit/codigo.md).

## Flujo actual por perfil

| Perfil | Recorrido y reglas observadas |
|---|---|
| Asistente | `/tickets` combina compras pagadas de `GET /tickets/user`, eventos con asistencia y conteos propios de `GET /api/admission/redemption-status`. La tarjeta abre `/ticket/[id]`. El detalle de compra consulta `/tickets/user/ticket/:id`; la ruta gratuita usa el identificador `attendance-<evento>`. `TicketQRCode` solicita `GET /api/admission/passes/:accessId`, muestra el selector por unidad, amplía el QR, copia el código y exporta PNG para pases activos. |
| Operador | Tras iniciar sesión, el menú ofrece `/access` si hay una asignación pendiente o aceptada, o eventos administrables. El operador pendiente acepta su propia invitación con `POST /api/admission/assignments/:id/accept`. Una vez aceptada, selecciona el evento y puede canjear. Una nueva solicitud evaluada después de revocar pierde ese permiso, salvo que tenga permiso propio de administración. |
| Organizador | Un `publisher` dueño del evento puede canjear, invitar cuentas registradas, consultar personal, revocar y ver historial de su evento. Invitar crea o actualiza una asignación pendiente en el módulo. El servicio de invitación inspeccionado no llama a un proveedor de notificaciones. |
| Administrador | Tiene las mismas acciones de gestión para todos los eventos. `managed-events` y `assignments` alimentan el selector. Solo administrador y organizador dueño consultan `staff` e `history`; un operador asignado consulta sus propias asignaciones. |

**Emisión y pago.** La aprobación marca `PaymentAttempt` aprobado, `Ticket.isPaid` verdadero y registra asistencia. El QR se emite al consultar el detalle. Para acceso gratuito, el servicio verifica la asistencia propia y la existencia de una modalidad gratuita. Para compras, comprueba propiedad y pago y genera una fila por `TicketItem.quantity`. La clave única `(ticketItemId, unitIndex)`, la unicidad de `attendanceId` y el token único evitan regenerar unidades al abrir de nuevo. Dos mesas de un mismo tipo son dos unidades con dos QR. La capacidad cuenta personas incluidas por mesa y la ubicación es una referencia opcional. El canje consume el QR de la mesa completa en una operación. La asistencia en tandas dentro de una mesa queda por definir como regla de producto. [E4, E7 y E8](output/playwright/access-control-audit/codigo.md).

**Canje e historial.** La cámara envía la primera lectura decodificada. En manual, pegar rellena el campo y «Registrar ingreso» envía el formulario. La cámara mantiene el video entre ingresos y espera la confirmación antes de aceptar un QR distinto. Ambos ejecutan el mismo `POST /api/admission/events/:eventId/redeem` con un identificador de intento. El mismo actor puede recuperar el resultado con `GET /api/admission/events/:eventId/redeem/:attemptId` mientras conserve el permiso. En esa pestaña, la recuperación sigue disponible después de recargar. Se comprueba permiso, evento y pago cuando aplica. Para un pase elegible, la transacción actualiza solo si `redeemedAt` es nulo, registra `redeemedBy` y escribe `AdmissionScan`. Respuestas de negocio previstas con HTTP 200: `redeemed`, `already_redeemed` con fecha previa e `invalid`. El historial muestra resultado, operador y fecha de los 100 intentos más recientes del evento. Se vuelve a consultar al seleccionar un evento administrable, tras el canje del gestor o con «Actualizar historial». Durante la actualización y tras un fallo se conserva la última consulta correcta con su fecha y hora. Tras recargar hay que seleccionar de nuevo, salvo preselección de un evento gestionado por URL. El historial no se actualiza en vivo desde otros operadores. [E1–E3](output/playwright/access-control-audit/codigo.md).

**Estado del comprador.** La lista consulta cada diez segundos mientras está visible, al volver y al recuperar foco. Presenta canje parcial o total y puede incluir una compra parcial entre pendientes y canjeados. El detalle vuelve a consultar antes de ampliar, al recuperar visibilidad y cada cinco segundos con unidades activas mientras está visible. Conserva la selección por unidad y retira el QR y las acciones de copia y descarga cuando confirma que esa unidad fue canjeada. La emisión idempotente conserva el canje al recargar. Un intento sin aprobación queda fuera de los endpoints de tickets pagados. La pantalla de compra distingue revisión, pago por completar o en verificación, y la respuesta de pagos tiene texto específico para rechazo. [E4, E5 y E7](output/playwright/access-control-audit/codigo.md).

## Matriz de pruebas

Los estados siguientes corresponden a ejecución. Las inferencias de código se indican en Observado. Los escenarios ejecutados usan datos ficticios de las bases descartables de QA. Las filas BLOCKED describen datos propuestos. Dispositivos D1–D5 en la tabla de cobertura.

| ID | Perfil, dispositivo y datos QA | Esperado | Estado y observado |
|---|---|---|---|
| T01 | Asistente, D1–D4, compra de una unidad | Listar, abrir, ampliar, copiar y descargar PNG | BLOCKED. E5 muestra los controles y exportación. Portapapeles, descarga y foco sin ejecutar. |
| T02 | Asistentes D2 y D4, operador, eventos gratuitos, pagados y mixtos | Canjear un pase gratuito y uno pagado; verificar elegibilidad mixta | PASS en emisión y canje gratuitos y pagados. En un evento mixto, una compra aprobada sin inscripción explícita habilitó un pase adicional por asistencia; ambos fueron canjeables. Política de acumulación pendiente. |
| T03 | Asistente y operador, D1–D4, tres unidades y otra compra de dos mesas iguales | Selección independiente; al canjear una mesa, la otra sigue activa | BLOCKED. E4 comprueba cardinalidad y estado por unidad en el diseño. |
| T04 | Asistente D2, D3 y D4, compra 0/2, 1/2 y 2/2, canje desde otra sesión | Estado correcto con el QR abierto, al volver y al recargar | PASS. El QR abierto cambió a canjeado, la otra unidad siguió disponible y el listado reflejó parcial y total. |
| T05 | Comprador, D1 y D4, compra pendiente y compra rechazada | Comunicación diferenciada; ningún QR utilizable | BLOCKED. E4 y E7 sustentan el filtro de compra pagada. |
| T06 | Admin, dueño, operador invitado y cuenta sin asignación, D1 y D4, dos eventos | Login, selección y ciclo invitar/aceptar/revocar con alcance por rol | BLOCKED. E6 describe controles de servicio y visibilidad. |
| T07 | Operador D2 y D5, permiso concedido/denegado y fotograma sin QR en cámara simulada | Alternativa manual, reapertura y distinción entre espera de lectura y rechazo | PASS en simulación. Denegación con alternativa usada, ningún POST con fotograma blanco, reapertura y lectura horizontal. Hardware pendiente. |
| T08 | Operador D2, QR válido, repetido, inexistente y de otro evento | Mostrar resultado, instrucciones y fecha previa cuando aplique | PASS. El repetido mostró fecha. Inexistente y otro evento mostraron rechazo con indicación operativa. El segundo evento conservó su pase activo. |
| T09 | Operador D2, cinco QR independientes en cámara simulada | Continuar al siguiente sin reabrir ni repetir el QR sostenido | PASS. Una sola apertura para la serie, cinco ingresos y una sola lectura para el QR sostenido. |
| T10 | Admin y dueño, D4, dos eventos y 101 lecturas | Últimas 100 por evento, actualización manual y recuperación | PASS. Canje remoto visible al actualizar, datos y hora preservados tras HTTP 500, consulta correcta al reintentar y aislamiento al cambiar de evento. El operador recibió 403 al pedir historial. |
| T11 | Dos operadores, D2+D4 en sesiones independientes, un mismo pase | Un éxito, un repetido, un estado persistido y dos registros coherentes | PASS. En cinco pares HTTP de la ejecución principal y en dos contextos de navegador se confirmó un éxito y un repetido por pase. |
| T12 | Operador D2 y organizador D4, respuesta perdida y fallo de historial | Estado incierto y recuperación inequívoca del intento | PASS. Tras perder la respuesta y recargar, la consulta devolvió el éxito original con una sola fila de auditoría. Si falló solo el historial, el ingreso conservó su confirmación. |
| T13 | Operador D1 y organizador vía API, asignación revocada con módulo abierto | Denegar, liberar cámara, actualizar las asignaciones y recuperar el flujo | PASS. El POST devolvió 403 sin escrituras. Cámara cerrada, evento retirado, foco en el selector y canje posterior en otro evento permitido. |
| T14 | Operador D2, red lenta, desconexión, 500, recarga y sesión expirada | Espera visible, recuperación y éxito solo al confirmar | PASS. Acción deshabilitada mientras espera, incertidumbre ante desconexión o 500, recuperación del intento, instrucción específica para 401 y canje persistido tras recargar. |
| T15 | Asistente y operador, D1–D5, formulario de acceso, listado y diálogo QR | Teclado, foco, contraste y controles alcanzables | PASS en teclado, foco, tamaño de los controles medidos y reflujo. Axe en cinco estados de pantalla. Pendientes lector de pantalla real, ampliación de texto del sistema y baja iluminación. |
| T16 | Dos cuentas compradoras, D1 y D4, pases propios y datos del otro perfil | Propiedad preservada; reabrir un detalle conserva estado y token | BLOCKED. E4 usa propiedad e índices únicos. |

| Dispositivo | Viewport | Cobertura del navegador |
|---|---|---|
| D1 móvil | 360 × 800 | T13 con cámara simulada y alternativa manual |
| D2 móvil | 390 × 844 | T04 con QR ampliado, T07–T09 con cámara simulada y T11, T12 y T14 con entrada manual |
| D3 tableta | 768 × 1024 | T04 con QR ampliado y canje externo |
| D4 escritorio | 1440 × 900 | T04 tras recarga y T10–T13 con entrada manual y gestión de historial |
| D5 móvil horizontal | 800 × 360 | T07 con reapertura y lectura simulada |

## Hallazgos

Los pasos identifican el escenario de verificación en QA. El índice E1–E10 documenta el código. La ejecución P0 aporta respuestas y comprobaciones directas de persistencia. Las referencias enlazan al índice de archivos y líneas.

| ID · Severidad · Título | Escenario, esperado y observado | Impacto | Recomendación, complejidad y aceptación |
|---|---|---|---|
| H01 · Alta · Resultado incierto tras perder la respuesta | T12/T14. En la línea base, al perder una respuesta se mostraba un error genérico y el reintento informaba «ya canjeada». **Corregido.** La consulta tras recargar recuperó el resultado original, y un fallo de historial produjo su propio aviso. [Regresión](output/playwright/access-control-audit/p0-regresion/README.md) | Puede rechazarse a la persona cuyo ingreso acaba de registrar el servidor. Una lectura repetida pierde el vínculo con el primer intento del dispositivo. | **Alta.** Identificador idempotente por intento, recuperación autorizada y errores de historial independientes. Inyectar pérdida poscommit y fallo exclusivo de historial. El primer caso debe recuperar el éxito original sin otro canje. El segundo debe conservar el éxito de forma inequívoca. |
| H02 · Alta · Respuesta tardía en otro evento | T10. En la línea base, un GET tardío mostraba el historial de A con B seleccionado. **Corregido.** El panel de B permaneció vacío tras recibir el historial o el canje de A. El resultado se pudo recuperar al volver a A. [Captura posterior](output/playwright/access-control-audit/p0-regresion/t10-historial-aislado.png) | El operador puede atribuir un ingreso al evento equivocado. El gestor puede interpretar personal e historial de otro evento que administra como actuales. | **Media.** Asociar solicitudes y resultados al evento y descartar respuestas obsoletas. Limpiar código y estado al cambiar. Con dos eventos y latencia invertida, el panel debe mostrar solo el evento visible. |
| H03 · Alta · Revocación sin recuperación en pantalla | T13. **Corregido.** Se mantiene la comprobación de permisos por operación. Tras recibir 403, la pantalla libera la cámara, retira el evento y vuelve al selector antes de actualizar las asignaciones. [Captura](output/playwright/access-control-audit/p1-regresion/t13-evento-revocado.png) | El operador puede derivar el ingreso y seguir atendiendo otro evento permitido. | Verificado para el siguiente intento tras confirmar la revocación. La política para operaciones ya iniciadas queda por definir. |
| H04 · Media · Acción de canje poco explícita y cámara interrumpida | T07–T09. **Corregido en simulación.** «Registrar ingreso» explicita la acción, el lector muestra la espera y conserva el video para el siguiente QR. Un QR sostenido no se reenvía. [Regresión](output/playwright/access-control-audit/p1-regresion/README.md) | Elimina la reapertura por persona y distingue espera, rechazo y éxito. | Verificado con cinco lecturas consecutivas. Pendiente cámara física en condiciones de puerta. |
| H05 · Media · QR activo desactualizado en detalle | T04. **Corregido.** El detalle abierto se actualizó tras un canje externo, conservó la unidad seleccionada y retiró sus acciones de presentación. [Captura](output/playwright/access-control-audit/p1-regresion/t04-canje-parcial-dialogo.png) | Reduce presentaciones de códigos ya usados. | Verificado con canje parcial y total, regreso al listado y recarga. |
| H06 · Media · Elegibilidad gratuita y pagada comparten asistencia | T02. En un evento con tipos gratuito y pagado, un comprador sin inscripción gratuita explícita recibió dos QR distintos tras aprobar una sola unidad de pago. Ambos se canjearon y el listado solo ofreció la compra. [Regresión P2](output/playwright/access-control-audit/p2-regresion/README.md) | El equipo de puerta puede registrar dos ingresos para una compra de una unidad y el comprador no ve el origen de ambos derechos. | **Media.** Definir si la acumulación es válida. Si procede, mostrar cada derecho y su origen; si la compra solo otorga la unidad comprada, exigir una inscripción gratuita explícita para emitir el otro pase. |
| H07 · Media · Historial local sin señal de frescura | T10. **Corregido.** El gestor puede actualizar explícitamente y ver la hora de la última consulta correcta. Una actualización fallida conserva los datos y los identifica como previos. [Captura de fallo](output/playwright/access-control-audit/p2-regresion/t10-copia-conservada.png) | Facilita la conciliación entre puertas sin confundir una consulta fallida con un historial vacío. | Verificado con un canje remoto, actualización por teclado, HTTP 500, reintento, recarga y cambio de evento. |

T11 confirmó un único ingreso y dos filas por par de intentos distintos. T12 confirmó una única fila cuando el mismo intento se reenvió, incluso en paralelo. [Respuestas y persistencia](output/playwright/access-control-audit/p0-regresion/http.jsonl).

## P3 · Reglas propuestas y criterios de aceptación

La vigencia, las ventanas de ingreso, la reversión auditable y las estadísticas están **implementadas y verificadas en QA**. Zonas y asignación física siguen **NOT IMPLEMENTED en admisión**. Sus criterios quedan pendientes de implementación y prueba. Los resultados P0–P2 conservan su alcance.

### P3-01 · Zonas de acceso

**Estado actual.** El permiso del operador y el pase se comprueban por evento. La asignación no identifica zonas ni puertas. [Modelo y servicio de admisión](output/playwright/access-control-audit/codigo.md).

**Regla propuesta.** Definir zonas dentro de un evento y asociar cada puerta a una zona. En un evento con zonas, el pase concede acceso a un conjunto explícito de zonas y el operador solo puede registrar en las puertas autorizadas de su asignación. La pantalla muestra evento, puerta y zona antes de abrir el lector. El servidor valida tanto el alcance del operador como el del pase. El primer ingreso consume la unidad global del pase, aunque se permita en varias puertas. Los controles internos y el reingreso requerirían derechos propios si se incorporan. Los eventos sin zonas conservan el canje por evento.

**Aceptación**

- **Z1.** Un pase para General presentado en VIP devuelve «Este pase corresponde a General» al operador autorizado de VIP. El pase sigue disponible, el intento se registra con motivo de rechazo y el mismo QR puede canjearse en General.
- **Z2.** Un operador de General que selecciona una puerta VIP recibe una denegación sin canje. Dos operadores en puertas autorizadas que leen a la vez un pase válido para ambas obtienen un ingreso y un resultado de canje previo.
- **Z3.** Desactivar una puerta con un lector abierto impide el siguiente ingreso desde esa puerta y pide seleccionar una puerta habilitada. Un evento sin zonas sigue admitiendo sus pases desde el selector habitual.

### P3-02 · Asientos y mesas asignados

**Estado actual.** La venta de mesas registra tipo, cantidad, capacidad y ubicación de referencia. Cada mesa comprada genera un QR de grupo. El catálogo informa que no se reserva una mesa física específica. [Reglas actuales de mesas](output/playwright/access-control-audit/codigo.md).

**Regla propuesta.** Habilitar inventario asignado solo en eventos que lo requieran. Una unidad de compra se vincula a un asiento o mesa física del evento, con identificador único por ubicación y evento. La asignación se confirma junto con la venta y se muestra en el detalle del comprador y en el resultado autorizado de puerta. Una mesa física usa un QR por mesa completa. La capacidad describe el máximo de personas incluidas; el canje de la mesa cuenta una unidad. Las ventas sin asignación física siguen usando capacidad y referencia.

**Aceptación**

- **A1.** Ante dos compras concurrentes del mismo asiento, solo una confirma esa asignación. La otra recibe una alternativa o una salida clara antes de confirmar el pago como venta de ese asiento. Una reserva abandonada vuelve al inventario al vencer su plazo.
- **A2.** Una compra de dos mesas numeradas muestra dos identificadores y dos QR. Canjear Mesa 12 no consume Mesa 13. Si ambas tienen capacidad de seis, el primer canje registra una mesa, con capacidad asociada de seis y sin inferir cuántas personas llegaron.
- **A3.** Una reasignación autorizada antes de canjear conserva un solo derecho, libera la ubicación anterior y deja un registro con actor, momento y motivo. El detalle comprado muestra la nueva ubicación al consultar de nuevo.

### P3-03 · Vigencia del pase

**Estado actual.** El catálogo distingue «Venta hasta» de la vigencia de ingreso. Las compras y las inscripciones capturan el vencimiento por defecto antes de emitir el QR. «Mis entradas» muestra el plazo y el servidor lo exige al canjear. Una ampliación explícita registra motivo y actor y genera un aviso dentro de la aplicación. [Evidencias V1–V2](output/playwright/access-control-audit/p3-temporal/README.md).

**Regla implementada.** Configurar, cuando corresponda, un vencimiento de ingreso separado del límite de venta. Capturar el derecho y su vigencia al confirmar la compra o la inscripción, aunque el QR se genere después. Mostrar el vencimiento en «Mis entradas» y evaluarlo con el reloj del servidor. Los pases anteriores sin política explícita conservan su elegibilidad. Una ampliación o reprogramación requiere una decisión del organizador, registro del cambio y comunicación al comprador.

**Aceptación**

- **V1 · PASS.** Un tipo dejó de venderse el 14 de diciembre de 2026 a las 17:00 y un pase ya pagado vence el mismo día a las 22:00, en America/Bogota. Con la puerta abierta y los demás requisitos satisfechos, el pase se acepta a las 21:59:59 y se rechaza como «Pase vencido» a partir de las 22:00:00, usando pases distintos para cada prueba.
- **V2 · PASS.** Abrir por primera vez un QR después de su vencimiento no amplía el plazo. Si se corrige la vigencia, el operador ve el nuevo estado y el cambio conserva su registro. Un pase histórico sin vencimiento sigue la regla de ingreso del evento.

### P3-04 · Ventanas de ingreso

**Estado actual.** El organizador o administrador puede configurar una ventana general y sesiones, cada una dentro de la ventana general cuando existe. El operador selecciona el ingreso general o la sesión y el servidor valida esa selección y su horario efectivo. Se guardan instantes UTC y se muestran en la zona IANA del evento. [Evidencias W1–W3](output/playwright/access-control-audit/p3-temporal/README.md).

**Regla implementada.** Configurar apertura y cierre por evento, o por sesión cuando el mismo evento tenga turnos. Un pase para una sesión solo habilita el ingreso de esa sesión. La ventana admite desde la apertura inclusive hasta el cierre exclusivo. Guardar instantes en UTC, presentar y configurar con la zona horaria del evento, y resolver horarios locales ambiguos o inexistentes antes de guardar. La puerta recibe el motivo y la hora útil si llega antes o después. Aplicar estas reglas con el reloj del servidor en la operación de canje. Los eventos sin ventana configurada conservan su flujo. La excepción opcional para un supervisor queda pendiente.

**Aceptación**

- **W1 · PASS.** Para una ventana de 18:00 a 20:00 en America/Bogota, con pases activos, el servidor rechaza a las 17:59:59, admite a partir de las 18:00:00 y rechaza desde las 20:00:00. Alterar la hora del dispositivo no cambia el resultado.
- **W2 · PASS.** Una sesión de 23:00 a 01:00 se configura con fechas de inicio y cierre distintas y permite el ingreso a las 00:30 del día siguiente. Un pase de otro turno sigue activo tras el rechazo. Si la zona del evento cambia de hora estacional, el sistema pide desambiguar una hora local repetida.
- **W3 · PASS.** Con el cierre ya alcanzado, consultar el identificador de un intento confirmado antes del cierre devuelve el resultado original. Un intento nuevo se evalúa con el horario vigente.

### P3-05 · Reversión de canjes

**Estado actual.** El historial identifica el canje vigente que se puede revertir. La reversión agrega una lectura vinculada a la original y libera ese canje y solo ese. La migración conserva los comprobantes históricos cuando el pase aún tiene una fecha registrada. La consulta autorizada devuelve la fecha original y distingue la reversión posterior. [Evidencias R1–R3](output/playwright/access-control-audit/p3-reversion-estadisticas/README.md).

**Regla implementada.** El organizador dueño o un administrador puede revertir un canje concreto mientras opera el evento, con confirmación y motivo obligatorio. La reversión añade un registro vinculado al canje original y restablece la posibilidad de presentar el pase, sujeto a vigencia, ventana y demás reglas vigentes. Registra actor, hora, motivo y referencia al canje. El campo de puerta depende de la futura implementación de zonas. El operador asignado puede derivar la solicitud a un gestor. Hacer atómicos el cambio de estado y el registro de auditoría. Conservar un comprobante histórico inmutable con el resultado, la fecha y el contexto originales, y mostrar por separado si luego se revirtió.

**Aceptación**

- **R1 · PASS.** El gestor revierte la lectura errónea, el historial conserva original y reversión, y «Mis entradas» vuelve a mostrar un pase elegible tras actualizar. Si el pase ya venció, se refleja el vencimiento. Un operador asignado y un organizador ajeno no pueden revertir.
- **R2 · PASS.** Un doble envío de la misma reversión crea un solo registro y devuelve el mismo resultado. Si la reversión coincide con otro intento de canje, el resultado es coherente con el orden confirmado por la base. Repetir una reversión del canje anterior después de un nuevo canje no libera este último.
- **R3 · PASS.** Si se pierde la respuesta de la reversión, el gestor puede consultar el resultado. Consultar o reenviar el intento de canje original devuelve su comprobante histórico, incluida su fecha original, sin crear otro ingreso ni presentar como actual un ingreso revertido.

### P3-06 · Estadísticas de asistencia

**Estado actual.** El panel resume intentos y unidades con ingreso vigente para el evento completo. El historial sigue mostrando las últimas 100 lecturas. El panel indica la hora de la última consulta correcta y conserva los valores si falla la actualización. [Evidencias S1–S3](output/playwright/access-control-audit/p3-reversion-estadisticas/README.md).

**Regla implementada.** El administrador y el organizador dueño pueden consultar el resumen por evento con hora de última actualización. Distinguir unidades habilitadas, unidades con ingreso vigente, intentos por resultado y reversiones. Contar como habilitadas las unidades adquiridas o registradas con derecho de entrada, aunque todavía no se haya generado el QR. Calcular la tasa de ingreso sobre ese total y mostrar «Sin unidades habilitadas» si el denominador es cero. En eventos mixtos se muestran las fuentes por separado. El denominador y la tasa quedan pendientes de la definición de acumulación. Medir mesas como unidades y, si se muestra su capacidad, rotularla como capacidad asociada. Las personas presentes requieren conteos individuales o registros de entrada y salida.

**Aceptación**

- **S1 · PASS.** Con 10 derechos habilitados y 8 QR generados, seis pases distintos canjeados, una lectura repetida, dos inválidas y una reversión, el resumen del evento muestra 10 unidades habilitadas, 5 ingresos vigentes, tasa del 50 %, seis canjes históricos y una reversión. El intento repetido y los inválidos aparecen en sus propias categorías.
- **S2 · PASS.** Después de más de 100 lecturas, el agregado incluye también las anteriores a las visibles en el historial. Un reintento idempotente por pérdida de respuesta no incrementa las cifras. Consultar un evento distinto devuelve sus propias cifras. Un usuario sin permiso no recibe datos.
- **S3 · PASS.** Tras un error de actualización, el tablero conserva la última consulta correcta con su fecha y hora. Los datos de una mesa de seis siguen diciendo «1 mesa con ingreso vigente» y, si se muestra, «Capacidad asociada: 6».

### Referencias de la inspección inicial P3

- **Zonas y vigencia.** Backend `prisma/schema.prisma:478` y `:493`; `src/services/admission/admission.service.ts:104` y `:131`. Restricción de venta en `src/services/ticket/ticket.service.ts:37`. Rotulado del campo en frontend `src/components/events/event-detail/EventDetailPage.tsx:652`.
- **Mesas y horarios.** Frontend `src/components/events/TableTicketDetails.tsx:9`. Backend `prisma/schema.prisma:134` y `:196`, y emisión por unidad en `src/services/admission/admission.service.ts:79`.
- **Reversión y estadísticas.** Backend `src/services/admission/admission.service.ts:111`, `:150` y `:172`; `src/routes/admission/admission.routes.ts:20`. Registro de asistentes por compra en `src/services/payment/payment-finalization.ts:21` y por inscripción en `src/services/event-attendance/eventAttendance.service.ts:53`.

### Orden de adopción

1. **Ventanas y vigencia:** implementadas y verificadas en QA para eventos con turnos o fechas de ingreso estrictas. Los cambios sobre derechos ya adquiridos se registran y la ampliación se activa explícitamente.
2. **Reversión auditable y estadísticas básicas:** implementadas y verificadas en QA. La tasa de eventos mixtos queda pendiente de acordar la elegibilidad.
3. **Zonas y asignación física** cuando el evento necesita controlar sectores o entregar ubicaciones específicas. Ambas requieren que el organizador configure y valide previamente el mapa de puertas o el inventario físico.

## Usabilidad y rendimiento

La regresión P2 verificó en Chromium el foco visible al recorrer el escáner por teclado, tres controles de al menos 44 px de alto y ausencia de desplazamiento horizontal en los cinco tamaños. El diálogo del QR retuvo el foco, cerró con Escape y lo devolvió al control de ampliación. El rechazo se comunica con texto, además del color. La revisión automatizada y las comprobaciones de contraste de la paleta están en la evidencia. Quedan pendientes el lector de pantalla real, la ampliación de texto del sistema, la operación con una mano y la lectura con poca luz. [Regresión de accesibilidad](output/playwright/access-control-audit/p2-regresion/README.md).

| Tramo | Método | Resultado en QA |
|---|---|---|
| Apertura | Clic hasta video disponible y lector abierto | 113–279 ms, tres aperturas en 390 × 844 y 800 × 360. |
| Lectura | Inyección del fotograma hasta inicio del POST | 52–163 ms, cinco QR en 390 × 844. |
| Canje | Inicio del POST hasta recepción de cabeceras | 27–55 ms, cinco canjes del lector simulado sobre loopback. |
| Siguiente escaneo | Cabeceras de confirmación hasta estado visible de lector listo | 17–61 ms y cero toques de reapertura en cinco ingresos. |

Playwright usó Chromium headless, video sintético de 640 × 480 a 30 fps y PostgreSQL/Express en loopback. Las aperturas y los tiempos de la serie incluyen la coordinación del navegador. No se extrapolan a hardware físico, baja iluminación o red de un recinto. [Registro y condiciones P1](output/playwright/access-control-audit/p1-regresion/README.md).

## Roadmap

| Prioridad | Entrega | Criterio de salida |
|---|---|---|
| P0 | Intentos inciertos y contexto obsoleto (H01, H02). | Verificado con T10–T14 en QA. Desplegar primero la API y luego el frontend. |
| P1 | Recuperación tras revocación, continuidad del escáner y actualización del detalle (H03–H05). | T04, T07–T09 y T13 pasan en QA con cámara simulada. Pendiente validación de campo. |
| P2 | Frescura del historial, elegibilidad mixta y accesibilidad (H06, H07). | T10 verificado; política mixta pendiente de definir con base en T02. La revisión de T15 está documentada por alcance. |
| P3 | Vigencia, ventanas, reversión y estadísticas verificadas. [QA V1–V2 y W1–W3](output/playwright/access-control-audit/p3-temporal/README.md) · [QA R1–R3 y S1–S3](output/playwright/access-control-audit/p3-reversion-estadisticas/README.md). | Pendientes el despliegue, la elegibilidad mixta y la adopción de zonas y asignación física según la operación. |

Quedan pendientes las filas marcadas BLOCKED. Las pruebas de cámara requieren hardware y condiciones de puerta representativas. Pagos, invitaciones por canales externos y el historial de migraciones requieren pruebas separadas con servicios de QA.
