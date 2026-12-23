## Context

El análisis previo con Playwright y Form CRO verificó Home, Explorar, detalle, entradas y perfil en 390, 768 y 1440 px con datos ficticios, además de checkout de móvil/tablet y evidencia QA anterior de escritorio. Detalle móvil tiene barra fija de compra y Explorar escritorio tiene vista previa lateral. El asistente debe convivir con estas superficies.

## Goals / Non-Goals

**Objetivos:** reutilizar componentes UI y navegación, ofrecer catálogo sin registro, asistencia de compra con precio vigente y estado propio con sesión, mantener el mismo recorrido de compra y ofrecer fallback fácil.

**Fuera del alcance inicial:** navegación autónoma, ejecución de pagos, QR dentro de la conversación, devoluciones operativas, administración de conversaciones, modelos generativos y personalización avanzada.

## Decisions

### Interfaz

Ventana inferior derecha no modal en Home y Explorar, plegable y cerrable. Cabecera «TheNextTicket Assistant» con icono, minimizar, cerrar y reiniciar (confirmar si hay conversación); conversación desplazable con `brand-scrollbar` y campo enviar. Fondo negro, tarjetas gris oscuro, borde neutro, texto blanco y burbuja del visitante lima con texto oscuro; usar `Button`, `Badge`, `Dialog`, `brand-button` y `brand-button-motion` cuando corresponda. Reutilizar las utilidades de fecha, lugar y precio y componentes de tarjeta existentes. Las tarjetas incluyen imagen, título, fecha/lugar, precio final, disponibilidad y «Ver evento». Preguntas rápidas de 2–4 opciones sin abrirse automáticamente.

En móvil bottom sheet adaptado a teclado, altura y área segura. En detalle ayuda inline junto a condiciones, nunca sobre la barra de compra. En checkout ocultar launcher, usar ayuda a petición sin añadir modal simultáneo ni pasos; en confirmación y Mis entradas usar CTA contextual. En pantalla QR y proveedor externo ocultar el asistente. Perfil contiene ayuda discreta. En Explorar, el botón y la ventana se sitúan en la esquina inferior derecha; durante la conversación, el panel puede superponerse a la vista previa y se puede cerrar o minimizar para acceder de nuevo a ella.

### Sesión y consultas

| Consulta | Sin sesión | Con sesión |
|---|---|---|
| Eventos este fin de semana en Guayaquil, por menos de $20 | Filtros públicos y precio final | Igual |
| ¿Hay mesas VIP? ¿Cuántas personas incluyen? | Tipo disponible, capacidad declarada | Igual |
| ¿Puedo pagar por transferencia? | Elegibilidad del evento o enlace a detalle | Igual |
| ¿Cómo solicito reembolso? | FAQ y soporte aprobado | FAQ y soporte, nunca ejecutar reverso |
| ¿Cuáles son mis eventos próximos? | Solicitar login sin revelar datos | Lista propia, enlace existente |
| ¿Mi pago PayPhone/SmartPay se confirmó? | Solicitar login | Estado oficial, recuperación propia |
| ¿Dónde están mis entradas y ya fueron usadas? | Solicitar login | Enlace protegido y estado propio de canje |
| ¿Cuándo puedo ingresar? | Horario público | Ventana y vigencia de pase propio |

El estado de sesión procede del store de autenticación existente. Al cerrar sesión, caducar el token o cambiar de usuario se elimina el historial privado visible y las consultas asociadas. La intención pública podrá conservarse de modo efímero. Iniciar sesión conserva retorno válido al contexto del asistente sin almacenar información financiera. Por defecto no guardar conversaciones privadas en almacenamiento persistente ni enviar texto a analítica. El contenido privado se renderiza de respuestas backend autorizadas y sin QR.

### Integración

Usar Axios `eventApi`, React Query con identidad del actor para consultas privadas, Zustand solo para estado de autenticación existente y estado local efímero para el panel. El backend entrega respuestas tipadas y enlaces de rutas permitidas; el frontend no calcula cargos ni simula confirmaciones. Abrir detalle, checkout, recuperación y ticket mediante rutas/componentes actuales. Los contratos concretos estarán coordinados por el cambio backend homónimo.

### Accesibilidad y CRO

Foco visible, nombre accesible, teclado y Escape, retorno al launcher, región de estado anunciable y respeto de movimiento reducido; el panel no modal permite seguir usando el sitio. En bottom sheet modal, controlar foco y devolverlo al cierre. Medir baseline de apertura checkout, cotización, inicio y aprobación de pago; instrumentar eventos agregados con consentimiento aplicable, sin chat ni PII. Comparar conversión y errores con grupo control si hay muestra suficiente.

## Risks / Trade-offs

- Cuando el backend no responde, mostrar error y enlaces a catálogo o compras actuales; no bloquear checkout.
- La referencia de diseño inspira el patrón de interacción; el diseño resultante utiliza componentes y paleta propios.
- FAQ, acciones y campos públicos requieren aprobación de contenido. Consultas personalizadas de recomendaciones se posponen hasta validar datos autorizados y beneficio.

### Base de preguntas frecuentes y contrato de fase 0

Contenido inicial propuesto para la siguiente entrega pública, basado en los flujos actuales. Queda sujeto a revisión editorial antes de mostrarse a compradores.

| Consulta | Respuesta basada en el sistema |
|---|---|
| ¿Dónde compro una entrada? | Abre el detalle del evento, selecciona la localidad disponible y revisa el total antes de confirmar. |
| ¿El precio incluye IVA? | El precio público mostrado incluye IVA según las condiciones vigentes de la entrada; el checkout confirma la cotización antes del pago. |
| ¿Puedo pagar por transferencia? | Consulta el evento. SmartPay aparece si la transferencia está habilitada y es elegible; PayPhone permanece según configuración de checkout. |
| ¿Dónde encuentro mis entradas? | Inicia sesión y abre Mis entradas. Las compras confirmadas y asistencias registradas se muestran allí. |
| ¿Cómo sé si se confirmó mi pago? | Inicia sesión y revisa el estado oficial de tu compra; si está pendiente, utiliza las opciones de recuperación existentes. |
| ¿Cómo solicito una devolución? | Consulta las condiciones del evento y contacta al canal de soporte aprobado; el asistente no promete la aprobación del reembolso. |

Contrato comprobado de catálogo: las respuestas de eventos exponen `price` histórico, `publicPriceCents` de política publicada y `salePriceCents` efectivo en centavos. El cliente usa `salePriceCents` primero, con compatibilidad de respuestas anteriores. Se conservan `quantity`, `validUntil`, `eventDate`, `pastEventArchive` y metadatos de mesa. Solo la cotización del checkout revalida la selección y el importe vigente antes del pago. El contrato del endpoint conversacional se cierra al empezar la fase pública.

## Implementación de fase 1

Se incorpora `POST /api/assistant/messages` sin sesión y FAQ v1, con contexto efímero de filtros por 30 minutos. El contrato y las flags `ASSISTANT_PUBLIC_ENABLED` y `NEXT_PUBLIC_ASSISTANT_ENABLED` se documentan en `qa-phase-1.md`. En escritorio, Home sitúa el diálogo inferior derecho y Explorar lo sitúa a la izquierda de la vista previa. El checkout usa ayuda inline dentro del modal; el asistente no se monta sobre el QR. La gestión de recursos privados permanece prevista para fase 2.

## Implementación de fase 2

El asistente utiliza el endpoint autenticado `/assistant/private/messages` al existir una sesión, con tarjetas de compras y accesos de solo lectura y enlaces a las pantallas actuales. Se elimina el contexto privado en logout, cambio de actor y caducidad; una respuesta retrasada se descarta. El backend aplica propiedad también por UUID. No se almacena historial privado ni se invocan operaciones mutantes. Evidencia y contrato en `qa-phase-2.md`.

## Implementación de fase 3 (coordinación backend)

La búsqueda y FAQ públicas ya se resuelven por el mismo motor en web y WhatsApp. El cliente web mantiene el contrato HTTP y la autenticación privada de fase 2. Las pruebas de paridad de canal y de no exposición privada se encuentran en `qa-phase-3.md` de la propuesta backend homónima.

El usuario confirmó la prueba manual local de fase 3. No se proporcionaron pasos individuales ni capturas adicionales; los resultados automatizados se conservan en la evidencia backend.

## Implementación de fase 4 (coordinación backend)

El contrato de web permanece compatible. El asistente puede interpretar expresiones públicas ambiguas y solicitar ciudad o presupuesto faltante cuando el clasificador está habilitado. El navegador no contiene credenciales ni accede al proveedor; el backend obtiene los importes y la disponibilidad oficiales. La evidencia de QA y la configuración opt-in se registran en `qa-phase-4.md` de backend.

La repetición en QA real del clasificador corrigió el vocabulario regional y amplió el margen del backend a 5,5 segundos, dentro del timeout web existente de 6,5 segundos. GPT-6 Luna superó R401–R410 y la regresión simulada F401–F411. El desglose de tokens, latencia y costos se encuentra en el QA de la propuesta backend.

## Ajuste de posición del asistente en Explorar

El botón flotante y el panel de escritorio comparten la alineación inferior derecha de Home. En móvil el botón conserva su margen derecho y la ventana utiliza todo el ancho. El efecto de opacidad y los controles de cierre se mantienen. Las nuevas pruebas de navegador y sus mediciones constan en `qa-phase-1.md`, sección Ajuste de posición.
