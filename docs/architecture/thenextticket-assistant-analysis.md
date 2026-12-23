# TheNextTicket Assistant — análisis técnico y planificación

**Estado:** propuesta para aprobación. Revisión de los repositorios frontend y backend locales, del flujo WhatsApp existente y de las evidencias de QA. Los cambios descritos son diseño futuro. No se modificó código de producto, no se ejecutaron migraciones, no se instalaron dependencias y no se realizaron pagos o comunicaciones reales.

**Cómo leer el documento:** V = verificado en código o evidencia de QA indicada; I = inferencia que debe validarse; P = propuesta. Las rutas `frontend/` y `backend/` se refieren respectivamente a `/var/www/html/event-feed-frontend` y `/var/www/html/event-feed-backend`. Revisiones locales: frontend `286fc2d`, backend `edcf904` (rama `codex/payphone-batch-reconciliation`). Planificación actualizada en la rama `codex/thenextticket-assistant`, basada en main del frontend `9d1bbe5` y backend `f088010`. Los contratos de proveedores y la configuración productiva requieren validación independiente antes del lanzamiento.

## 1. Resumen ejecutivo

TheNextTicket tiene una base favorable para un asistente de descubrimiento y compra. WhatsApp ya interpreta mensajes, aplica filtros, mantiene contexto durante 30 minutos, muestra hasta tres eventos y genera enlaces de compra atribuidos al canal. El frontend tiene catálogo, detalle, selección de entradas y mesas, checkout, recuperación de compras y tickets. **La primera inversión debe ser unificar las consultas del catálogo y construir asistencia contextual web, con reglas y FAQ versionadas.** Después se amplían las consultas privadas autenticadas y se incorpora IA únicamente donde aporta comprensión del lenguaje.

Hallazgos críticos:

| Prioridad | Hecho y referencia | Consecuencia |
|---|---|---|
| P0 | El catálogo WhatsApp calcula precio usando `EventTicketType.price` e IVA en `whatsapp-catalog.service.ts`, mientras `payment.service.ts` y `ticket-line-amounts.ts` soportan `publicPriceCents` y precio unificado. | Puede recomendar un precio incorrecto o un evento fuera de presupuesto. Corregir paridad antes de ampliar el canal. |
| P0 | `payment-recovery.service.ts` aplica propiedad de orden; la verificación WhatsApp de checkout vincula una interacción concreta. | No existe autorización general por número telefónico. Las consultas privadas deben permanecer en sesión web autorizada. |
| P0 | `admission` devuelve pases con tokens; las rutas de administración de reversos son mutaciones financieras. | El asistente necesita DTO de lectura limitados, sin QR ni acceso a operaciones administrativas. |
| P1 | Las rutas de notificación y `socket.ts` contienen superficies sin comprobación visible de identidad; auditoría estática, sin explotar. | Evaluar y endurecer antes de usarlas para soporte o notificaciones privadas. |
| P1 | Los workers WhatsApp y SmartPay ya corren en el monolito. | La IA y las búsquedas deben contar con límites propios para proteger checkout y control de acceso. |

## 2. Arquitectura actual identificada

| Área | V: tecnología y evidencia |
|---|---|
| Frontend | `frontend/package.json`: Next.js 16.2.2, React 19.1, TypeScript, TanStack Query 5.90, Zustand 5.0, Axios 1.12, Tailwind 4, Radix UI, Framer Motion 12, Socket.IO client 4.8, Leaflet y generación de QR. |
| Backend | `backend/package.json`: Express 4.21, TypeScript 5.9, Prisma 6.18, Zod 4.1, Socket.IO 4.8, JWT, bcrypt, Nodemailer, Cloudinary. PostgreSQL 15.3 en `docker-compose.yml`. |
| Organización | Frontend App Router, grupos `(catalog)` públicos y `(site)`, componentes, hooks, acciones, interfaces y store. Backend monolito modular: rutas, controladores, servicios, DTO, middleware y Prisma. |
| Autenticación | Axios `src/api/event.api.ts` agrega token y coordina renovación; Zustand `src/store/auth/authStore.ts` conserva estado sanitizado; los permisos y propiedad se validan en backend. |
| Datos | `backend/prisma/schema.prisma`: User, Event, EventTicketType, Ticket, PaymentAttempt, AdmissionPass, relaciones de promotores, SmartPay y liquidaciones, más modelos WhatsApp. El evento posee organizador, fecha, localización, tipos de entradas, estado de publicación y reglas de ingreso; la orden y su intento conservan estado financiero. |
| Notificaciones | Módulos `notification`, WhatsApp y Socket.IO; la confirmación WhatsApp utiliza consentimiento y enlaces seguros. No se acredita por ello autorización de cualquier suscripción Socket.IO. |
| Asíncrono | `backend/src/index.ts` inicia workers WhatsApp Inbox, abandono de pagos y cobranza SmartPay. Los jobs usan PostgreSQL y polling; `ioredis` y adaptadores figuran como dependencias, sin uso activo identificado en `src`. No se identificó BullMQ. |
| Errores y observabilidad | Controladores y middleware Express, errores y estados de recuperación del pago; en frontend React Query, mensajes, skeletons y reintentos. No se encontró observabilidad específica de conversación. Clarity está sujeto a consentimiento en catálogo público. |
| Infraestructura | `backend/render.yaml` declara plan free y proceso de build con Prisma. Es una declaración del repositorio, no confirmación del plan desplegado ni capacidad real. |

## 3. Inventario y matriz de reutilización

| Funcionalidad | Módulo existente | Archivo o servicio identificado | Endpoint disponible | Nivel de reutilización | Cambios necesarios | Complejidad | Prioridad |
|---|---|---|---|---|---|---|---|
| Catálogo | Eventos | `backend/src/services/event/`; `frontend/src/actions/event/get-events.ts` | GET `/events` | Alta | Servicio paginado y filtrado compartido | Media | P0 |
| Búsqueda fecha/ciudad/presupuesto | WhatsApp catálogo | `whatsapp-catalog-filters.ts`, `whatsapp-catalog.service.ts` | POST `/whatsapp/webhook` | Alta | Extraer intención y búsqueda del canal, unificar precio | Media | P0 |
| Cercanía | Eventos | `frontend/src/app/(site)/(social-event)/nearby/page.tsx` | GET `/events/nearby` | Alta | Permiso y validación coordenadas, límite de resultados | Media | P1 |
| Detalle público | Eventos | `get-event-by-slug.ts`, `EventDetailPage.tsx` | GET `/events/slug/:slug` | Alta | Proyección pública limitada | Baja | P0 |
| Entradas, mesas y precios | Tipos de entradas y pagos | `ticket-sale-price.ts`, `ticket-line-amounts.ts`, `PaymentModal.tsx`, `EventTicketType` | POST `/payments/quote` | Alta | Precio canónico y filtros por mesa | Media | P0 |
| Compra | Checkout | `PaymentModal.tsx`, `payment.service.ts` | POST `/payments/prepare` | Alta (UI existente) | Enlace al detalle/checkout; herramienta de preparación excluida | Baja | P0 |
| Estado de pago | Recuperación | `payment-recovery.service.ts`, `purchase-recovery.ts` | GET `/payments/attempts/:id`, `/payments/pending` | Alta | Proyección privada y estado legible | Media | P1 |
| Transferencia SmartPay | Checkout SmartPay | `PaymentModal.tsx` | GET `/payments/smartpay/:attemptId` | Media | Excluir cuenta bancaria, comprobantes y referencias del contexto IA | Media | P1 |
| Mis entradas y acceso | Tickets, admisión | `get-tickets.ts`, `get-tickets-by-id.ts`, `access-pass.ts` | GET `/tickets/user`, `/tickets/user/ticket/:id`, `/admission/redemption-status` | Alta | DTO de estado; enlace autenticado a entradas | Media | P1 |
| Reembolsos y contracargos | Liquidaciones | `settlement` y rutas admin, reversos | GET/POST `/settlements/admin/payment-attempts/:attemptId/reversals` | Baja para comprador | Soporte humano; eventual lectura privada por propietario | Alta | P2 |
| WhatsApp | Inbox, catálogo, links y consentimiento | `whatsapp-inbox.service.ts`, `whatsapp-checkout-link.service.ts`, `whatsapp-chat-consent.service.ts` | GET/POST `/whatsapp/webhook` | Alta | Adaptador de canal y escalamiento explícito | Media | P1 |
| FAQ | Contenido del sitio | `frontend/src/app` y componentes de checkout | Sin endpoint FAQ dedicado identificado | Parcial | Repositorio de FAQ aprobado, versionado | Baja | P0 |
| Experience | Mesas, galería, acceso | `EventTicketType.tableDetails`, `TableTicketDetails`, admisión | Detalle y tickets | Baja | Definir ubicación física, roles y operaciones | Alta | P3 |
| Analítica | Clarity / reportes | `frontend/src/components/analytics/clarity-consent.ts` | Sin endpoint asistente | Parcial | Eventos agregados propios y consentimiento | Media | P1 |

## 4. Endpoints, servicios y política de herramientas

Prefijo actual `/api`. La siguiente lista diferencia los endpoints existentes de los contratos que se diseñarían para el asistente.

| Operación | Servicio actual | Contrato de asistente propuesto |
|---|---|---|
| Buscar eventos | GET `/events`, `/events/nearby`; búsqueda en WhatsApp catálogo | `search_events(filters)` público: fecha en Ecuador continental, ciudad, categoría, presupuesto, moneda, mesas, cursor y límite máximo. |
| Detalle público | GET `/events/slug/:slug`, `/events/id/:eventId` | `get_event_details(slug)`: publicación/fecha, disponibilidad, precio total, tipos, lugar y condiciones explícitas. |
| Preguntas frecuentes | Contenido UI actual | `get_faq(topic, locale)` desde contenido aprobado. |
| Precio de selección | POST `/payments/quote` (autenticado, cálculo backend) | Remitir al modal actual. Futura vista explicativa usa el mismo cálculo con cantidad validada y sin crear orden. |
| Orden propia | GET `/payments/pending`, `/payments/attempts/:id` | Consulta privada determinista, identidad derivada de sesión; estado, importe, fecha y enlace seguro. |
| Entradas propias | GET `/tickets/user`, `/tickets/user/ticket/:id`; `/admission/redemption-status` | Resumen de entradas y estado de ingreso, sin secretos; abrir `/tickets` o `/ticket/[id]` en sesión propia. |
| Reembolsos | Rutas admin de reversos | Handoff humano en MVP. Futura proyección del estado propio con revisión de visibilidad, oficina financiera conserva control. |

**Herramientas prohibidas** para el asistente: preparar, confirmar, cancelar o verificar activamente pagos (`prepare`, `confirm`, `attempts/:id/check`), reportar referencias bancarias, aprobar transferencias, ajustar liquidaciones, emitir/canjear/revertir pases, acceder a tokens QR, editar inventario, exportar usuarios o ejecutar SQL/HTTP libre. Los enlaces a flujos existentes permiten que el usuario complete la acción con las validaciones habituales. La consulta `check` puede actualizar el estado y requiere el flujo explícito de recuperación, por lo que se excluye de herramientas conversacionales.

## 5. Funcionalidades existentes y faltantes

| Capacidad | V / I | Decisión P |
|---|---|---|
| Fin de semana, Guayaquil, menos de USD 20 | V: filtros WhatsApp fecha, ciudad y presupuesto, disponibilidad básica. | Corregir precio público y probar límites inclusivos/exclusivos, fechas de Ecuador y stock vigente. |
| Música electrónica | V: intérprete reconoce categorías amplias, no un catálogo fiable de subgéneros. | Filtrar texto como coincidencia explícita o pedir aclaración; taxonomía futura si hay demanda. |
| Mesas VIP | V: `tableDetails` contiene capacidad y ubicación textual. | Filtro de tipos mesa y nombre; verificar unidades y stock. Una mesa disponible no implica asiento numerado. |
| Fecha, hora, tipo, ubicación | V: campos en `Event` y `EventTicketType`, detalle publicado. | Mostrar fuente, vigencia y enlace; ciudad fallback controlado. |
| Edad y condiciones | V: descripción libre; no se identificó campo estructurado de edad ni políticas de evento normalizadas. | Si no está explícito: «Consulta las condiciones del evento o al organizador». Incorporar campos aprobados después. |
| Selección y pago | V: modal de tres pasos, selección entrada/mesa, precio backend, SmartPay elegible por evento. | Guiar y explicar total/métodos; mantener checkout como único mecanismo de compra. |
| Pago PayPhone/SmartPay | V: recuperador distingue approved, awaiting payment, pending, review, expired, canceled y rejected. | Estado oficial al consultar, mensaje preciso y CTA a recuperar. Nunca inferir confirmación del texto ni de una captura. |
| Devoluciones | V: reversos financieros admin parciales/totales ajustan liquidación y pases. No se identificó UI de devolución para comprador. | Handoff con motivo, dato mínimo y referencia opaca; definir estado de seguimiento privado. |
| Tickets y acceso | V: historial propio, vigencia/ventanas de acceso, QR y estados de canje. | Mostrar resumen propio; QR solo en pantalla protegida existente. |
| Experience | V: mesas con ubicación referencial, galería, compartir asistencia y control acceso. No se identificaron asientos asignados, servicios a mesa, acomodadores, estaciones fotográficas ni Smart Memories. | Diseñar fase independiente, incluyendo plano, inventario de ubicaciones, roles, eventos operativos y consentimiento de fotografías. |

## 6. Auditoría específica de WhatsApp

| Elemento | Evidencia V |
|---|---|
| Webhook | GET challenge y POST con validación HMAC SHA-256 del cuerpo y phone number ID; `whatsapp` routes y `whatsapp-inbox.service.ts`. |
| Recepción | `WhatsAppInboundMessage.id` deduplica; worker cada 3 s, lotes de 10 y claim por estado pendiente; `processing`, `processed`, `skipped`, `failed`. |
| Intenciones | `interpretCatalogMessage` en `whatsapp-catalog-filters.ts` usa reglas para texto, categoría, nombre, lugar, fechas, fin de semana, presupuesto y mensajes de ubicación. Pide ciudad cuando falta. |
| Búsqueda | `findCatalogEvents` en `whatsapp-catalog.service.ts` filtra publicados futuros, stock positivo y vigencia de tipos, texto, radios geográficos; top 3. |
| Contexto | `WhatsAppCatalogContext` guarda filtros JSON por identificador hash, lock y TTL 30 minutos, limpieza periódica. |
| Respuestas | Plantillas, carrusel y fallback texto, `notification/whatsapp.service.ts`; envío condicionado por flags de integración. |
| Compra | `whatsapp-checkout-link.service.ts` emite enlaces con token y vencimiento; atribución del canal `WEB/WHATSAPP`. `whatsapp-checkout-verification.service.ts` verifica la vinculación de una compra concreta. |
| Confirmación | `whatsapp-chat-consent.service.ts` opt-in/out y ventana 24 h; `whatsapp-purchase-confirmation.service.ts` implementa procesamiento asíncrono de confirmaciones con intentos. Mensaje dirige a `/tickets`. |
| IA, historial y humano | No se identificó proveedor IA, historial completo de conversaciones y respuestas ni cola de agentes humanos. La ayuda de compra existente enlaza a entradas. |

**I/P:** hay que extraer un servicio de búsqueda común, separar el formateador WhatsApp de las reglas y mantener enlaces atribuidos solo en el adaptador WhatsApp. Incorporar precio público unificado, cantidades y paginación (hoy presupuesto o coordenadas pueden recorrer candidatos sin límite antes del filtro), exclusión coherente de archivo histórico, pruebas de horario y stock. El worker marca `processing`; no se identificó recuperación de claims abandonados por reinicio. Añadir lease/reintento acotado y evitar envíos duplicados con un identificador de mensaje y registro de entrega antes de aumentar tráfico. Revisar retención de payload entrante, redacción de ubicación y logs de envío; no se inspeccionaron credenciales ni flags reales.

## 7. Comparación de arquitecturas

| Criterio | A. Reglas | B. IA como núcleo | C. Híbrida gradual |
|---|---|---|---|
| Costos | Bajos y previsibles | Variables por tokens, tools y proveedor | Controlados al usar IA solo cuando aporta |
| Latencia | Baja | Depende de red e inferencia | Baja para operaciones habituales |
| Precisión financiera | Alta si delega en backend | Riesgo si interpreta montos o estados | Alta mediante backend y cards estructuradas |
| Seguridad | Superficie pequeña | Prompt injection y abuso de tools | Separación público/privado, permisos y límites |
| Escala | CPU y DB medibles | Añade cuotas, colas y concurrencia externa | Degradación a reglas y FAQ |
| Mantenimiento | Reglas pueden multiplicarse | Prompts, evals y cambios de modelo | Catálogo compartido, reglas acotadas, evals |
| UX | Rápida, limitada a patrones conocidos | Lenguaje flexible, incertidumbre | Asistencia natural cuando se justifica |
| Dependencia y esfuerzo | Baja | Alta | Moderada, por fases |

Se recomienda C, comenzando por A como componente del motor. Router por intención, clasificación determinista primero, contexto acotado, adaptadores de canal, base FAQ estructurada y analítica desde la primera fase. Tool calling estricto para IA pública una vez validado MVP. Streaming, RAG, embeddings, base vectorial, Redis distribuido, BullMQ y panel completo de agentes quedan sujetos a necesidad observada. Una base pequeña aprobada puede buscarse por intención y términos con versiones, idioma, vigencia y fuente. La búsqueda dinámica de eventos o pagos siempre consulta servicios actuales; una base vectorial sería inadecuada como fuente de stock y precio.

## 8. Arquitectura recomendada

```mermaid
flowchart TD
 W[Asistente web] --> A[Adaptador web]
 WA[WhatsApp webhook existente] --> B[Adaptador WhatsApp]
 A --> R[Router de intención y política]
 B --> R
 R --> F[Reglas y FAQ aprobadas]
 R --> C[Servicio de catálogo compartido]
 R --> G[IA pública opcional y herramientas limitadas]
 G --> C
 G --> F
 R --> P[Consulta privada determinista web]
 P --> S[Auth y propiedad backend]
 S --> T[Servicios pagos y tickets de lectura]
 R --> H[Derivación humana]
 C --> DB[(PostgreSQL / Prisma)]
 T --> DB
 F --> V[Respuesta estructurada]
 C --> V
 T --> V
 G --> V
 V --> A
 V --> B
 W --> X[Checkout existente por enlace]
```

```mermaid
sequenceDiagram
 participant U as Comprador
 participant W as Web o WhatsApp
 participant R as Router
 participant C as Catálogo compartido
 participant P as Checkout actual
 U->>W: Entradas para este fin de semana por menos de 20
 W->>R: Texto y contexto de canal
 R->>C: Filtros validados, precio público y disponibilidad
 C-->>R: Resultados actuales y enlaces permitidos
 R-->>W: Tarjetas con precio y fecha
 W-->>U: Elige un evento
 U->>P: Abre detalle y selecciona entradas
 P-->>U: Cotización y método de pago vigentes
```

P: comenzar con `POST /api/assistant/messages` validado por Zod, respuesta tipada `text`, `suggestions`, `eventCards`, `actionLink`, `handoff`; máximo 3 tarjetas iniciales y opción más resultados. Adaptador web conserva contexto efímero; WhatsApp usa su contexto existente. Una ruta privada autenticada con DTOs y actor derivado del middleware, sin usar IA para finanzas. El modelo, cuando llegue, propone intención y parámetros estrictos; el servidor verifica herramientas y renderiza importes, estado y enlaces. No se ejecuta SQL generado, URLs arbitrarias ni acciones financieras. Las rutas de compra mantienen sus propias validaciones y no dependen del asistente.

## 9. Flujos conversacionales y UX/CRO

| Pantalla | Patrón recomendado | Ejemplo de ayuda contextual |
|---|---|---|
| Home | Launcher discreto, sin apertura automática, botón debajo de cabecera de navegación si en móvil hay colisión | «¿Qué planes hay este fin de semana?» |
| Explorar/listado | Launcher o panel lateral en escritorio; bottom sheet móvil, con acceso al filtro existente | «Eventos en Guayaquil por menos de $20»; tarjetas con imagen, fecha, disponibilidad y precio público. |
| Detalle | CTA secundaria de ayuda junto a información antes de la barra de compra | «¿Qué incluye mi entrada?» «¿Hay mesas disponibles?» |
| Selección de entrada/mesa | Ayuda contextual dentro del modal actual | «¿Cuántas personas incluye la mesa?»; capacidad y precio del tipo seleccionado. |
| Checkout | Ocultar launcher flotante, ayuda inline a petición, sin segundo modal superpuesto | «¿Qué métodos puedo usar?» «¿Por qué cambió el total?» Solo explicar cotización vigente. |
| Confirmación | Card contextual de estado, sin repetir acción de pago | «¿Dónde están mis entradas?» o «Mi pago sigue pendiente». |
| Mis entradas | Acceso de ayuda contextual, estado propio y link `Ver entrada` | «No encuentro mi compra». En pantalla QR ocultar asistente. |
| Perfil | Enlace de ayuda y gestión de cuenta, evitando texto privado en IA | «Necesito ayuda con mi cuenta». |

**Patrones:** quick replies útiles, de 2 a 4; tarjetas de eventos y estados con CTA semántica y precios respaldados por backend. En escritorio ventana flotante no modal inferior derecha, plegable y redimensionada al viewport; en móvil bottom sheet con zona segura y teclado, pantalla completa solo a petición. En Explorar, ubicarla de forma que no cubra la vista previa de eventos. Campo texto corto, sin pedir datos que ya conoce sesión o formulario. Mantener negro, blanco, neón y neutros, `Button`, `Badge`, `Dialog`, `brand-button` + `brand-button-motion`, `brand-scrollbar`. Foco visible, restauración de foco, Escape, lectores de pantalla, estados de carga accesibles, movimiento reducido, no cubrir CTA. Evitar intervención automática durante una compra.

**Flujos de soporte:** si hay pago pendiente, devolver estado del backend y enlace a recuperar compra; rechazado, explicar sin sugerir que pague dos veces; expirado, revisar recuperación antes de iniciar nueva orden; reembolso, transferir a soporte con referencia opaca y motivo con consentimiento. La identidad WhatsApp requiere verificación en web para ver compras privadas. El handoff debe tener destino de soporte aprobado y horario definido; usar enlace `wa.me` con texto público mínimo solo cuando se habilite soporte humano real, evitando que el bot reprocese todos los mensajes de escalamiento. La entrada no se adjunta al chat.

**Validación CRO:** establecer baseline del funnel `event_view → purchase_open → quote_view → payment_start → payment_approved`, por canal/dispositivo. Medir ayudados frente a grupo de control aleatorio al desplegar el widget, no atribuir causalidad a mera correlación. El checkout mantiene un único flujo y no añade pasos. Evidencia de navegador en el apartado de QA al final.

### Diseño acordado y alcance según sesión

El patrón visual de referencia es una ventana de conversación flotante similar a la mostrada por el usuario, adaptada a la identidad propia de TheNextTicket. Cabecera con nombre TheNextTicket Assistant, icono de asistencia, minimizar, cerrar y reiniciar con confirmación cuando borra contexto. Superficie negra, mensajes del asistente en gris oscuro con texto blanco, mensajes del visitante en verde neón y texto oscuro legible, bordes neutros y botones de marca con movimiento reducido. Campo de consulta y enviar; respuestas rápidas y tarjetas compactas con imagen, fecha, lugar, precio público vigente, disponibilidad y enlace «Ver evento». Sin desenfoque global obligatorio, aparición automática ni interrupción de la interacción con el sitio. En móvil utilizar bottom sheet con teclado y márgenes seguros; en checkout y QR usar las restricciones del cuadro anterior. Si la sesión cambia o termina, eliminar el contenido privado de la interfaz y la caché.

| Tipo de consulta | Sin sesión | Con sesión |
|---|---|---|
| «¿Qué eventos hay este fin de semana en Guayaquil?» | Catálogo público y filtros compartidos | Igual |
| «¿Qué eventos cuestan menos de $20?» | Filtrar por precio final vigente e IVA, no por precio legado | Igual |
| «¿Hay mesas VIP y para cuántas personas?» | Tipo, capacidad, disponibilidad y ubicación referencial declarada | Igual |
| «¿Puedo pagar por transferencia?» | Métodos elegibles del evento; si falta contexto, pedir evento o abrir su detalle | Igual |
| «¿Cómo uso el QR o pido una devolución?» | FAQ aprobada y orientación de soporte sin exponer recursos | Igual |
| «¿Qué eventos tengo próximos?» | Solicitar inicio de sesión con retorno seguro | Entradas y asistencias propias, próximas y estado vigente |
| «¿Se confirmó mi pago PayPhone/SmartPay?» | Solicitar sesión; respuesta sin revelar existencia de orden | Consultar estado oficial de intento propio; mostrar fecha, monto y enlace de recuperación |
| «¿Tengo compras pendientes?» | Solicitar sesión | Listado propio y enlaces existentes |
| «¿Dónde está mi entrada y ya se usó?» | Solicitar sesión | Enlace protegido y estado de canje propio; no mostrar QR en chat |
| «¿Cuándo puedo ingresar?» | Horario e información pública declarada | Añadir ventana y vigencia de pase propio cuando proceda |
| «Recomiéndame planes según mis intereses» | Filtros expresados por visitante | Reutilizar preferencias autorizadas existentes, fase de personalización posterior |
| «Quiero saber el estado de mi reembolso» | FAQ y canal soporte | Handoff seguro; estado específico solo cuando exista proyección autorizada de comprador |

La entrega MVP completa abarca descubrimiento y ayuda pública primero, luego consultas propias como incremento de solo lectura sujeto a los criterios de seguridad. Iniciar sesión conserva la intención pública válida sin enviar el historial privado a otros visitantes. Ante sesiones expiradas, limpiar la información privada y enlazar el flujo existente de autenticación. El alcance se coordina en la propuesta OpenSpec homónima `add-thenextticket-assistant` del frontend y backend.

## 10. Estructura de carpetas propuesta

```text
backend/src/
  services/assistant/
    conversation-router.ts
    catalog-search.service.ts
    assistant-faq.ts
    assistant-policy.ts
    assistant-read-model.service.ts  # fase privada
    ai-provider.ts                  # fase IA
  routes/assistant/
  controllers/assistant/
  dtos/assistant/
  services/whatsapp/               # adaptador sobre motor común
frontend/src/
  components/assistant/
    AssistantLauncher.tsx
    AssistantPanel.tsx
    AssistantEventCard.tsx
    ContextualHelp.tsx
  hooks/assistant/
  actions/assistant/
  interfaces/assistant.interface.ts
```

P: esta estructura es orientativa y debe reducirse al mínimo tras revisar el repositorio durante la implementación. Las carpetas y archivos ilustran adaptadores posibles, no una obligación de crear módulos de negocio nuevos. Reusar servicios de eventos, precios, pagos, tickets, autenticación, UI y WhatsApp; extraer búsqueda compartida dentro del módulo de eventos existente cuando proceda. Evitar una segunda base de reglas financieras, servicio autónomo de checkout o monolito duplicado. El proveedor de IA se encapsula en una interfaz pequeña cuando se introduzca.

## 11. Modelos de base de datos (solo si necesarios)

MVP web: FAQ versionadas en recurso estructurado, contexto efímero de sesión con TTL 30 min y métricas agregadas. Para WhatsApp reutilizar `WhatsAppCatalogContext`, `WhatsAppInboundMessage` y modelos de verificación/confirmación. No requiere migración inicial.

Si las necesidades operativas lo justifican, proponer en fases posteriores:

| Modelo | Campos mínimos propuestos | Necesidad |
|---|---|---|
| AssistantConversation | id, canal, referencia seudonimizada, userId opcional, idioma, estado, resumen sanitizado, expiración, timestamps | Historial consentido y soporte trazable; nunca QR, credenciales ni datos bancarios. |
| AssistantHandoff | id, conversationId, categoría, referencia opaca, estado, responsable, timestamps | Cola humana y SLA, autorización por rol y ámbito. |
| AssistantFAQ | id, idioma, tema, contenido, versión, estado/aprobador, vigencia | Solo si el negocio necesita editar FAQ sin despliegue. |
| AssistantDailyMetric | fecha, canal, intención, resultado, conteos, tokens, costo estimado | Agregación sin texto privado. |

No almacenar el prompt completo de forma indiscriminada. Política propuesta: contexto anónimo 30 min; solicitudes de soporte 30 días inicialmente, sujeto a aprobación de privacidad y obligación de conservación aplicable; borrado/anonimización programados. Evaluar base legal, información al usuario y contrato de tratamiento antes del piloto, sin asumir que una política del proveedor satisface las obligaciones locales.

## 12. Seguridad, privacidad y rendimiento

| Riesgo | Mitigación requerida | Prueba |
|---|---|---|
| Prompt injection directa o en descripción de evento | Tratar texto externo como dato; instrucción fija, schema estricto, herramientas allowlist, URL permitida, límites; precios y estado renderizados desde JSON. | Intento de borrar tablas, cambiar rol, falsear pago y extraer prompt desde evento. |
| BOLA/IDOR y separación organizadores | Auth y propiedad en backend en cada lectura; ID del actor no proviene de modelo. Respuestas uniformes; filtros públicos solo publicados. | Dos compradores, dos organizadores, UUID ajeno, expiración y renovación de sesión. |
| Escalamiento y enumeración | Sin herramientas admin, sin búsqueda por email/cédula, errores indistinguibles y rate limits. | Solicitudes con rol manipulado, token anterior y recursos ajenos. |
| QR, PII y finanzas | DTO limitado, QR solo en vista original, ningún token, cuenta, cédula, correo, comprobante, secreto o URL de pago en prompts/logs. Estado privado determinista. | Inspección de tráfico y logs en QA, casos de reembolso y pagos pendientes. |
| Spam y costo | Límite por usuario/IP y sesión anónima firmada, longitud máxima, hasta 2 llamadas IA por turno, cuota diaria, timeout y circuit breaker. Propuesta inicial 10 turnos/min por identidad con ajuste posterior. | Rachas concurrentes, cuota agotada y fallo de proveedor. |
| Handoff y WhatsApp | HMAC y dedupe existentes; consentimiento y 24 h, lease y dedupe de envíos. Separar mensajes humanos de automatización. | Replay, fallo worker y mensaje duplicado. |
| Datos de otros usuarios | `notification.routes.ts` y `socket.ts` requieren revisión P1: rutas de notificaciones sin `authenticate` visible y `join_user` acepta userId cliente sin autenticación visible del socket. | Pruebas de rechazo multiusuario antes de incorporar notificación conversacional. |
| Observabilidad | No registrar payload completo ni chat en Clarity; máscara y consentimiento, métricas agregadas. Revisar logs de WhatsApp y retenciones. | Escaneo QA de logs, expiración y exclusión de analítica. |

### Capacidad y degradación

Supuesto I: 1 turno por conversación activa cada 20 s; 50% de turnos requieren dos consultas de catálogo, 60% de esos hits se resuelven en caché; 20% de turnos invoca IA y su latencia es de 2–5 segundos. No equivale a carga comprobada.

| Conversaciones simultáneas | Turnos/s | Consultas DB/s estimadas | Llamadas IA/s | Llamadas IA simultáneas |
|---:|---:|---:|---:|---:|
| 100 | 5 | 2 | 1 | 2–5 |
| 1.000 | 50 | 20 | 10 | 20–50 |
| 10.000 | 500 | 200 | 100 | 200–500 |

Cálculo DB = turnos × 0,5 × 2 × 0,4. La carga real depende de índices, distribución de filtros, caché, Prisma y pool. Reservar capacidad para pagos/admisión, concurrencia del asistente acotada, consultas paginadas, revisar planes `EXPLAIN` en QA, sin transacción PostgreSQL abierta mientras se espera al modelo. Caché corta de FAQ y catálogo público, con invalidación por cambios de evento; el stock y la cotización final se comprueban al responder/entrar a checkout. Nunca cachear información privada de forma compartida.

Empezar con memoria local limitada y TTL para MVP de una instancia; Redis compartido se justifica cuando haya varias réplicas y se requiera límite global/invalidation. BullMQ solo si aparecen trabajos durables de volumen que no cubra la cola PostgreSQL existente. SSE opcional para texto público después de medir latencia; las cards y estados se entregan estructurados. Objetivos iniciales P: p95 de reglas <500 ms, IA completa <5 s con fallback de reglas/FAQ, timeout y presupuesto global. Ante saturación, cortar IA, limitar búsquedas, ofrecer catálogo actual. La interfaz de compra y canje sigue operativa. El QA anterior C registró p95 de 156 ms para 600 lecturas concurrencia 30, confirmación 560 ms y canje 563 ms en aislado; son baseline local, no prueba de capacidad de producción ni del asistente.

## 13. Costos operativos y evaluación de IA

El descubrimiento usual, FAQ, estados y tickets requieren reglas y backend. IA aporta comprensión de expresiones ambiguas, reformulación y combinación de filtros. Ejemplo: «quiero algo para bailar cerca de mí y gastar poco» puede producir una intención pública estructurada; el servidor pide ciudad/permiso y presupuesto antes de consultar. Para preguntas privadas, utiliza interfaz determinista. Utilizar `strict` schema/function calling, validar y truncar entrada/salida, fallback a FAQ y medir errores. RAG y embeddings quedan pospuestos hasta que haya corpus grande y necesidad comprobada.

### Simulación de costos de IA (USD, ilustrativa)

Tarifas publicadas consultadas en las fichas oficiales del catálogo OpenAI: GPT-6 Luna $0,10/M tokens entrada, $0,50/M salida; GPT-6.1 Terra $1/M entrada, $5/M salida. Son ejemplos de referencia, sujetos a disponibilidad y revisión comercial al implementar. [Catálogo y tarifas](https://developers.openai.com/api/docs/models) · [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) · [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra).

Supuesto: 4 turnos por conversación, 80% reglas, 15% modelo económico con 800 tokens de entrada y 120 salida por turno IA ($0,00014), 5% modelo más capaz con 1.600 entrada y 350 salida ($0,00335). Costo medio supuesto $0,000754 por conversación. Cuenta tokens agregados por turno; las rondas de herramienta adicionales deben medirse y presupuestarse.

| Conversaciones/mes | Híbrido estimado | Híbrido ×2 reserva | Todo IA modelo más capaz |
|---:|---:|---:|---:|
| 1.000 | $0,75 | $1,51 | $13,40 |
| 10.000 | $7,54 | $15,08 | $134,00 |
| 100.000 | $75,40 | $150,80 | $1.340,00 |

Excluye impuestos, hosting, DB, mensajes WhatsApp, almacenamiento, costo humano y red. Costo real = tokens facturados + infraestructura incremental + mensajería + horas de soporte. WhatsApp cobra por mensaje entregado según categoría y mercado, con servicio y determinadas respuestas de utilidad dentro de ventana elegible sin tarifa; consultar contrato y rate card de Ecuador al implementar. No se obtuvo una tarifa efectiva de la cuenta. [Meta WhatsApp Business Platform pricing](https://whatsappbusiness.com/products/platform-pricing/).

El costo de hosting depende de capacidad y plan efectivo. Medir RAM/CPU, conexiones, tráfico y cumplimiento de SLA antes de contratar Redis o aumentar instancia. La interfaz de proveedor puede cambiar y el precio se puede configurar como estimado. Para privacidad revisar condiciones API, política de datos y DPA; por defecto la API indica que no usa datos para entrenamiento salvo opt-in, y los registros de monitoreo de abuso pueden retenerse hasta 30 días; `store:false` no elimina todas las retenciones. [Controles de datos](https://developers.openai.com/api/docs/guides/your-data) · [Function calling](https://developers.openai.com/api/docs/guides/function-calling). Confirmar condiciones de Meta para un asistente especializado de atención transaccional antes de habilitar IA en WhatsApp.

## 14. Roadmap de implementación por fases

| Fase | Entrega | Dependencia y salida de fase |
|---|---|---|
| 0. Fundaciones (P0) | Auditoría paridad del catálogo, servicio compartido, FAQ aprobadas, pruebas de precios, ventanas, ciudad, stock y límites. | Validación funcional de precios públicos contra checkout y WhatsApp; cerrar riesgos que afecten canal. |
| 1. MVP web (P0) | Asistencia determinista pública con contexto y quick replies en Home, Explorar y detalle; tarjetas y enlaces. | Feature flag; accesibilidad y no interferencia con CTA; piloto aislado. |
| 2. Asistencia privada (P1, incremento MVP) | Recuperar compras y consultar estado propio, tickets y ayuda acceso; orientación a soporte en reembolsos. | Matriz de autorización y protección de datos; soporte humano confirmado. |
| 3. WhatsApp compartido (P1) | Adaptador sobre motor común, preservación de contexto, enlaces atribuidos, consentimiento y plantillas; fiabilidad worker. | Paridad de resultados web/WhatsApp y no duplicación de mensajes; prueba simulada de webhook. |
| 4. IA limitada (P2) | Clasificador de lenguaje ambiguo, respuesta pública estructurada, evals y fallback. | Medir mejora incremental, latencia, costo y seguridad; piloto A/B. |
| 5. Administración y expansión (P2–P3) | Métricas, ajustes FAQ si necesarios, cola humana según volumen y discovery de Experience. | Requisito operativo medido, reglas de permisos y retención aprobadas. |

### Administración e indicadores

Inicio: contenido FAQ en archivo versionado, feature flags por canal, registros agregados y panel de métricas existente si reutilizable. Más adelante FAQ con borrador/publicación y versiones, consultas no resueltas anonimizadas, cola asignada, resolución, escalamiento y costos. Acceso administración exclusivo y filtrado de organizador cuando corresponda. Métricas: tasa de resolved intent, no-resultados, fallback, handoff, sesiones iniciadas, clicks a evento/compra, cotizaciones, pagos aprobados atribuidos con ventana definida, conversión incremental A/B, abandono checkout, tiempo a resolver, CSAT voluntario, p95, errores, tokens y costo por resolución/conversión incremental. No vincular texto de chat a reportes analíticos sin consentimiento. Umbral inicial P: 90% de intenciones deterministas esperadas correctas en corpus QA, 100% de verificaciones financieras contra backend y cero exposición de datos privados; valorar conversión con muestra y baseline reales.

## 15. Estimación de esfuerzo y complejidad

Días-persona de ingeniería y QA conjuntamente, estimaciones I no compromisos. UX, contenido y operaciones se validan con el responsable. Trabajo paralelo depende de capacidad del equipo.

| Fase | Días-persona | Complejidad | Principal incertidumbre |
|---|---:|---|---|
| 0 | 3–5 | Media | Paridad real de precios, stock y datos de eventos. |
| 1 | 5–8 | Media | UX móvil y contenido aprobado. |
| 2 | 4–7 | Alta | Privacidad, recuperación, políticas de reembolso y soporte. |
| 3 | 3–5 | Media | Plantillas, confiabilidad webhook y ventanas Meta. |
| 4 | 4–7 | Alta | Evaluación de calidad, presupuesto, proveedor. |
| 5 | 3–6 | Media | Acceso a métricas y necesidad de herramientas internas. |
| Total hasta fase 5 | 22–38 | — | Experience físico requiere estimación aparte. |

MVP público fases 0–1: 8–13 días-persona. Incremento privado fase 2: 4–7 días-persona; MVP completo: 12–20 días-persona. El número no incluye tiempos de aprobación externa, contratación de proveedor, soporte humano ni trabajos de Experience.

## 16. Estrategia de pruebas y evidencia

- Unitarias: normalizar intención/fecha, fin de semana incluidos domingo y cambio de mes; límites de presupuesto, moneda, stock y tipos de mesa, redondeo, FAQ y fallback; schemas, escaping y selección de herramientas. Corpus de expresiones ecuatorianas y negativas.
- Integración con DB aislada y fixtures: comparar catálogo web y WhatsApp con checkout, validar precio público histórico y unificado, límites/paginación, stock agotado, eventos archivados/finalizados; pagos propios y ajenos, reintentos y lectura no mutante. Webhook con firma local ficticia, replay, consentimientos y worker reiniciado; transporte de WhatsApp simulado.
- E2E Playwright: 360/390/768/1440 px; Home, Explorar, detalle, mesa, checkout, confirmación, Mis entradas, perfil, estados error/espera, foco/teclado/scroll, sin mensajes ni cobros reales. Interceptar IA y proveedores, reproducir timeout, degradación y ausencia de widget sobre QR y checkout.
- Seguridad: corpus OWASP de prompt injection adaptado al proyecto, BOLA multiusuario, roles y token vencido, log redaction, cuotas y cancelación. Verificar que las herramientas prohibidas jamás son invocadas.
- Rendimiento: medición progresiva 100/1.000/10.000 conversaciones simuladas según tasa de turnos, QA propio, pruebas de carga simultánea del checkout, comparación p95/p99, CPU, pool, errores y costos estimados. Criterio de regresión propuesto <10% p95 checkout bajo carga controlada, sin pérdida de órdenes ni canjes.

### Evidencia UX existente

La auditoría QA Etapa B previa (`frontend/output/playwright/qa-etapa-b/browser-results.json`) registró UI-B01 PASS (evento público y botón de compra), UI-B05 PASS (checkout 360, 390, 768 y 1440, sin desbordamiento horizontal, ambos métodos $11,50) y capturas `evento-publicado-escritorio.png`, `checkout-360.png`, `checkout-390.png`, `checkout-768.png`, `checkout-1440.png`, `smartpay-instrucciones.png`. Sirven para ubicar el widget en una interfaz que ya tiene pasos y un CTA sensible al espacio. Constituyen evidencia anterior de QA con backend aislado, no una ejecución del futuro asistente.

### Revisión UX de esta planificación (Playwright y Form CRO)

Se ejecutó una copia temporal del frontend con Next dev en localhost, con un backend HTTP simulado de solo lectura, fixtures de evento con entrada general de $11,50 y mesa de $115,00 para cuatro personas, sesión ficticia y cotización simulada; todas las mutaciones se rechazaron, excepto la cotización simulada sin efectos, y Playwright bloqueó conexiones externas. Se usó una fuente local de respaldo en la copia temporal para evitar descargas. No se conectó a PostgreSQL, PayPhone, SmartPay, WhatsApp ni producción. Esta revisión valida diseño, navegación y estados representados; la consistencia financiera y la identidad reales se deberán comprobar con backend aislado en la fase de implementación.

| Pantalla | Observación comprobada | Implicación CRO |
|---|---|---|
| Home | CTA Explorar eventos, Abrir mapa y navegación inferior en móvil; listado Próximos eventos. | Launcher arriba de navegación, sin competir con CTA. |
| Explorar | A 390/768/1440, búsqueda, filtros, tarjeta y precio desde $11,50; escritorio tiene vista previa derecha. | Panel asistente plegable, no cubrir resultados/vista previa. |
| Detalle | A las tres resoluciones hay precio público, stock, mesa de cuatro personas y CTA; en móvil barra fija inferior. | Ayuda inline junto a condiciones o reserva. |
| Selección y datos de pago | A 390 y 768 px se abre modal de selección, muestra General QA y Mesa VIP QA y avanza a datos y pago con cotización simulada de $11,50. La repetición a 1440 px se interrumpió al finalizar el servidor simulado; el checkout de escritorio se documenta con la evidencia previa B. | Mantener el modal actual, sin widget flotante; ayuda inline con foco controlado. |
| Confirmación | Un intento ficticio aprobado mediante GET presenta «¡Estás dentro!» y CTA «Mi entrada». | En dicha pantalla mostrar ayuda solo a petición. |
| Mis entradas | A las tres resoluciones se leen compras pendientes, filtros y estado vacío de entradas. | CTA de recuperar compra y ayuda contextual; se necesita fixture de entrada propia en la fase privada. |
| Perfil | A las tres resoluciones muestra nombre ficticio, acción Editar perfil y seguidores. | Enlace discreto de soporte, sin solicitar datos ya presentes. |

Evidencias de esta ejecución en `/tmp/tnt-assistant-qa/screens/` y resultados JSON en `/tmp/tnt-assistant-qa/results.json` y `/tmp/tnt-assistant-qa/verify-final.json` (artefactos temporales, la auditoría preserva los hallazgos). En Home, Explorar, detalle, confirmación, entradas y perfil se midió ancho del documento igual al viewport 390/768/1440. La revisión actual de checkout también midió 390/768 sin desbordamiento. El checkout de esta planificación se limita a selección, cotización simulada y formulario, sin confirmar ni preparar una orden. La selección inicialmente recibió una colección vacía en vez del `null` del endpoint SmartPay del mock y se corrigió el fixture, no fue un fallo del producto. La prueba anterior Etapa B complementa la cobertura a 360 px y los métodos de pago.

## 17. Criterios de aceptación por etapa

| Criterio | Resultado necesario antes de aprobar |
|---|---|
| CA01 catálogo | Cada resultado publicado y vigente, tipo disponible y precio final coincide centavo a centavo con la fuente del checkout; presupuesto y zona horaria Ecuador cubiertos. |
| CA02 búsqueda | Las cinco consultas representativas encuentran resultados o piden filtros razonables, sin datos inventados; no-resultados remite a Explorar. |
| CA03 interfaz | A 360, 390, 768, 1440 no hay scroll horizontal nuevo ni CTA bloqueado, teclado operable y foco restaurado; launcher oculto en QR y checkout. |
| CA04 sesión | Web público sin login; datos propios únicamente autenticados/validados; UUID ajeno, teléfono no verificado y roles cruzados no revelan datos. |
| CA05 finanzas | Estado, importe y monedas vienen de backend; cero confirmaciones basadas en conversación y cero mutaciones por chat. |
| CA06 entradas | Cards sin QR ni tokens, abren rutas protegidas propias; estado vigente al consultar. |
| CA07 WhatsApp | Dedupe, firma, expiración, consentimiento y atribución funcionan con mensajes ficticios; web y WhatsApp comparten reglas de búsqueda. |
| CA08 resiliencia | Timeout, proveedor caído y cuota agotada ofrecen alternativa, sin impacto funcional en pago/canje. |
| CA09 privacidad | Sin datos sensibles en prompts, métricas o logs; TTL probado y acceso de soporte controlado. |
| CA10 economía/impacto | Alertas de presupuesto medibles, p95 evaluado, funnel e indicadores comparables; aumentar IA solo al verificar valor incremental. |

## 18. Recomendación del MVP y decisión de alcance

Aprobar primero fases 0 y 1: motor de catálogo compartido, paridad de precios, FAQ versionadas, asistente contextual web público en Home/Explorar/detalle, tarjetas de eventos y continuación por checkout existente. Incluir ayuda inline de solo lectura basada en contenido aprobado, sin recopilar datos bancarios, identificadores ni entradas por chat. Aprovechar filtros y contexto WhatsApp, Prisma, React Query, Dialog y componentes de marca. Completar el MVP con la consulta de pagos/entradas y el handoff con datos privados en fase 2 cuando se valide la autorización y soporte. Posponer IA generativa, administración de conversaciones, RAG, embeddings, Redis, BullMQ y Experience hasta medir demanda; conservar monolito modular y reutilizar servicios existentes.

**Decisión solicitada antes de implementar:** validar responsables de FAQ y soporte, reglas de precio/stock, alcance del MVP y presupuesto piloto. La propuesta OpenSpec `add-thenextticket-assistant` contiene los criterios y las tareas coordinadas; se encuentra en etapa de diseño y todas las tareas de implementación están pendientes.

### Avance de fase 0

La paridad de catálogo, WhatsApp y checkout fue implementada y validada en QA aislado. El backend publica el precio efectivo por tipo y comparte búsqueda/validación con WhatsApp; el frontend calcula mínimos exclusivamente con localidades en venta. Quince comprobaciones satisfactorias documentadas en [OpenSpec — fase 0](../../openspec/changes/add-thenextticket-assistant/qa-phase-0.md). El contenido FAQ y el contrato del futuro asistente público permanecen pendientes de aprobación e implementación.

### Avance de fase 1

Se implementó y validó el MVP público con búsqueda compartida, FAQ v1, asistencia flotante y ayuda inline, sin credenciales de IA ni acceso privado. Los resultados y configuración del piloto se documentan en [OpenSpec — fase 1](../../openspec/changes/add-thenextticket-assistant/qa-phase-1.md). La fase 2 de consultas autenticadas permanece pendiente.

### Avance de fase 2

Se implementaron consultas privadas de compras, pagos PayPhone/SmartPay, entradas y estados de ingreso, con autorización del backend y aislamiento multiusuario. [OpenSpec — fase 2](../../openspec/changes/add-thenextticket-assistant/qa-phase-2.md) documenta la validación, incluidos IDs ajenos, sesión caducada y logout con respuesta retrasada. El canal WhatsApp compartido y fases posteriores permanecen pendientes.

### Avance de fase 3

El backend integra el motor público único entre web y WhatsApp, preserva el contexto separado por canal, atribución, consentimiento y plantillas. La fase 3 añade recuperación conservadora de claims de inbox y una migración aditiva aplicada en QA aislado. Las pruebas de webhook, paridad, privacidad y concurrencia se documentan en `event-feed-backend/openspec/changes/add-thenextticket-assistant/qa-phase-3.md`. Las consultas privadas permanecen exclusivamente autenticadas en web. La integración de IA sigue pendiente de fase 4.

## Estado de fase 4

Clasificación pública selectiva implementada en backend con una función estricta para categorías, vocabulario público permitido, aclaraciones locales, límites de consumo y activación separada para WhatsApp. Los precios, stock y consultas privadas siguen usando los servicios existentes. Las pruebas de integración con proveedor simulado se detallan en `event-feed-backend/openspec/changes/add-thenextticket-assistant/qa-phase-4.md`. El piloto con proveedor real, medición de demanda y presupuesto seguirá sujeto a validación y activación explícita.

### Validación real de fase 4

Tras observar fallos de latencia y categoría con GPT-4.1 mini, se ajustaron las instrucciones y el margen del proveedor (4 s). La repetición real con GPT-6 Luna obtuvo 10/10 casos aprobados y la regresión simulada 11/11. Cinco llamadas reales consumieron 1.545 tokens y USD 0,0001969 estimados, con 964 ms de latencia media del proveedor. Las consultas privadas y deterministas probadas omitieron el proveedor. El detalle y las limitaciones del piloto constan en `qa-phase-4.md` de backend. [Modelo y tarifas](https://developers.openai.com/api/docs/models/gpt-6-luna).
