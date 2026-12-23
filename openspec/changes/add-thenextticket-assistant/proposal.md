## Why

TheNextTicket ya dispone de catálogo, checkout, recuperación de pagos, entradas y un motor de búsqueda conversacional WhatsApp. Un asistente web contextual puede facilitar el descubrimiento y resolver dudas de compra y posventa aprovechando los servicios actuales. El análisis de arquitectura identifica una diferencia potencial entre el precio de catálogo WhatsApp y el precio público unificado que debe resolverse antes de habilitar las recomendaciones.

## What Changes

- Diseñar una ventana flotante no modal adaptada a la marca, con presentación móvil tipo bottom sheet y ayuda contextual en detalle, checkout, confirmación, Mis entradas y perfil.
- Permitir consultas de catálogo, entradas, mesas, métodos de pago y FAQ sin iniciar sesión.
- Permitir a compradores autenticados consultar exclusivamente sus pedidos, estados de pago, entradas, vigencia y canje y acceder a las pantallas existentes.
- Compartir la búsqueda y reglas de negocio con backend y WhatsApp a través del cambio homónimo.
- Aplicar entrega gradual: MVP público, incremento privado y posteriormente adaptación del canal WhatsApp e IA pública opcional, condicionada a evaluación.

## Capabilities

### New Capabilities

- `assistant-web-experience`: interfaz conversacional contextual, estados de sesión, descubrimiento público y asistencia privada de lectura.

## Impact

Frontend Next.js, componentes UI, navegación y hooks de autenticación/consulta existentes. Backend coordinado mediante `add-thenextticket-assistant`. La planificación detallada está en `docs/architecture/thenextticket-assistant-analysis.md`. Se mantienen pendientes de aprobación las tareas de implementación. Fuera del MVP quedan IA generativa, acciones financieras, chat de administración, inventario de Experience y nuevas dependencias de infraestructura.
