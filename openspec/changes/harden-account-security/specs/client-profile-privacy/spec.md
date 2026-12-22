## ADDED Requirements

### Requirement: Caché de perfiles por identidad del consultante

El cliente SHALL identificar la consulta de perfil tanto por el usuario objetivo como por la identidad autenticada que realiza la consulta. SHALL habilitarla solo cuando ambos identificadores estén disponibles.

#### Scenario: Cambio de sesión

- **WHEN** un usuario distinto inicia sesión y consulta un perfil que se consultó previamente
- **THEN** la clave de caché se diferencia por la identidad del consultante

### Requirement: Perfil de sesión con proyección explícita y migración

El cliente SHALL persistir únicamente los campos de perfil admitidos en el objeto user. SHALL migrar el formato anterior de autenticación al nuevo formato de persistencia, conservando los tokens de sesión de primer nivel y eliminando los campos de credenciales de user.

#### Scenario: Estado persistido de versión anterior

- **WHEN** la aplicación hidrata una sesión guardada en versión 0 cuyo perfil incluye password, refreshToken incrustado o googleSubject
- **THEN** reescribe el estado en versión 1 sin esos campos en user
- **AND** mantiene los datos de perfil necesarios y los tokens de la sesión

#### Scenario: Actualización de perfil o autenticación

- **WHEN** el cliente recibe un perfil de la API
- **THEN** solo los campos de perfil permitidos llegan al estado persistido de user
