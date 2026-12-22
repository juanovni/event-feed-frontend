## Why

La auditoría integral identificó la exposición de credenciales en la respuesta de edición de perfil. La versión anterior podía persistir esos campos dentro del objeto user, y la caché de perfil se identificaba solo por el usuario consultado. La corrección del backend requiere proteger también el estado del cliente y los perfiles históricos persistidos.

## What Changes

- Identificar las consultas de perfil por usuario consultado y por sesión autenticada.
- Seleccionar explícitamente los campos de perfil admitidos en el store de autenticación.
- Migrar las sesiones persistidas de versión 0 a versión 1, eliminando campos de credenciales del objeto user y conservando la sesión.
- Documentar las pruebas P1 y P2 de la auditoría integral junto con el cambio homónimo del backend.

## Capabilities

### New Capabilities

- `client-profile-privacy` — Aislamiento de la caché de perfiles y persistencia de perfil seguro.

## Impact

Frontend Next.js, hooks de consulta y store Zustand. Se conserva el contrato de sesión existente. Las correcciones API de listado, perfiles, logout, renovación, login y órdenes se implementan en el backend en el cambio `harden-account-security`.
