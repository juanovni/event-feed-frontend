## ADDED Requirements

### Requirement: Asistente contextual y responsive

El frontend SHALL presentar un asistente accesible con la identidad visual del sitio, controles de minimizar, cerrar y reiniciar, respuestas rápidas y campo de consulta, sin apertura automática.

#### Scenario: Navegación en escritorio y móvil
- **WHEN** el visitante abre el asistente en Home o Explorar a 360, 390, 768 o 1440 px
- **THEN** puede interactuar, cerrar y recuperar el foco sin desbordamiento horizontal, con acceso conservado a los controles de navegación y compra

#### Scenario: Posición del asistente en Explorar
- **WHEN** el visitante accede a Explorar y abre el asistente
- **THEN** el botón y la ventana se alinean al borde inferior derecho en escritorio; en móvil el botón se mantiene a la derecha y la ventana ocupa el ancho completo, conservando la opacidad y el control de cierre

#### Scenario: Contexto de compra y QR
- **WHEN** el usuario abre un detalle, checkout o entrada con QR
- **THEN** la ayuda contextual de detalle y checkout respeta el CTA y no añade pasos ni un segundo modal, y el launcher no aparece en la vista del QR o proveedor externo

### Requirement: Descubrimiento público y ayuda de compra

El asistente SHALL permitir consultar eventos, fechas, ciudad, presupuesto, tipos de entradas, mesas, métodos disponibles y FAQ sin exigir autenticación; SHALL mostrar precios y resultados de los datos oficiales y enlaces seguros.

#### Scenario: Consulta pública por presupuesto
- **WHEN** un visitante pregunta por eventos este fin de semana por menos de $20
- **THEN** recibe tarjetas con precio total vigente, fecha, lugar y enlace público, o una aclaración o alternativa si faltan datos

#### Scenario: Información no disponible
- **WHEN** la edad mínima o condición solicitada carece de fuente aprobada
- **THEN** el asistente indica que debe consultar el detalle o soporte

### Requirement: Consultas privadas con sesión

El asistente SHALL solicitar autenticación para consultas de compras, estados de pago, entradas y acceso propios, y SHALL renderizar exclusivamente las proyecciones autorizadas del backend.

#### Scenario: Visitante sin sesión consulta una orden
- **WHEN** intenta preguntar por una compra propia sin autenticar
- **THEN** se ofrece iniciar sesión con retorno permitido sin revelar la existencia de órdenes ni información privada

#### Scenario: Comprador autenticado consulta una compra
- **WHEN** consulta el estado de PayPhone o SmartPay o de sus entradas
- **THEN** aparece un estado oficial y enlace existente de recuperación o entrada, sin QR, comprobantes, datos bancarios ni ejecución de pagos

#### Scenario: Cambio de sesión
- **WHEN** el usuario sale, cambia identidad o la sesión caduca
- **THEN** se limpian datos y caché privada del asistente antes de mostrar contenido a otra sesión

### Requirement: Degradación y métricas

El frontend SHALL mantener independientes las funcionalidades de compra y admisión ante errores del asistente y SHALL medir uso agregado sin texto privado.

#### Scenario: Servicio no disponible
- **WHEN** el asistente tiene timeout o devuelve indisponibilidad
- **THEN** ofrece reintento o rutas normales del sitio y la compra sigue disponible

#### Scenario: Uso de asistencia
- **WHEN** se registran métricas de uso o conversiones asistidas
- **THEN** se recogen solo eventos permitidos y agregados conforme al consentimiento aplicable
