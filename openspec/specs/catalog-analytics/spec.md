# catalog-analytics Specification

## Purpose

Medir la navegación en el catálogo de TheNextTicket con Microsoft Clarity y consentimiento opcional, manteniendo fuera de la captura las pantallas de cuenta y compra.

## Requirements

### Requirement: Consentimiento para la captura de catálogo

La aplicación SHALL cargar Clarity únicamente en Inicio y Explorar, para visitantes sin sesión que hayan aceptado analítica y cuando haya un ID de proyecto configurado.

#### Scenario: Sin consentimiento, con rechazo o sin configuración
- **WHEN** el visitante aún no elige, rechaza la analítica o el proyecto no está configurado
- **THEN** puede usar el catálogo sin que se inicie Clarity

#### Scenario: Consentimiento explícito de analítica
- **WHEN** un visitante sin sesión acepta la analítica en una pantalla incluida
- **THEN** la aplicación inicia Clarity con consentimiento de analítica y denegación de publicidad

#### Scenario: Retiro del consentimiento
- **WHEN** el visitante retira el consentimiento
- **THEN** la decisión se conserva y Clarity no se carga al volver al catálogo

### Requirement: Aislamiento de pantallas excluidas

La aplicación SHALL aislar la captura del detalle del evento, checkout, autenticación, tickets, perfil y administración.

#### Scenario: Navegación desde Explorar
- **WHEN** un visitante con captura activa pulsa Ir al evento
- **THEN** el detalle se abre en un documento sin el script de Clarity

### Requirement: Eventos analíticos sin identificadores propios

El piloto SHALL registrar la selección de tarjetas y la navegación al detalle con nombres fijos y enmascarar el texto capturado en el catálogo.

#### Scenario: Selección de un evento
- **WHEN** el visitante selecciona una tarjeta o navega a su detalle
- **THEN** el evento analítico no incluye texto de búsqueda, datos de cuenta ni códigos de promotor
