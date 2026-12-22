## Context

El estado de autenticación guardaba la entidad de usuario recibida por la API. Las respuestas de edición anteriores podían contener credenciales y persistirlas accidentalmente en el objeto user. La consulta de perfil utilizaba una clave basada solo en id objetivo.

## Goals / Non-Goals

**Goals**

- Limitar la información del perfil que entra en el store y su almacenamiento persistente.
- Migrar los perfiles previamente almacenados y mantener los datos necesarios para el usuario autenticado.
- Aislar las consultas de perfil por identidad del consultante.

**Non-Goals**

- Cambiar el mecanismo general de sesión, el contrato de edición de perfil, los permisos de roles, los flujos financieros o el seed.
- Certificar infraestructura o proveedores externos.

## Decisions

- `useUserById` añade viewerId a la clave de React Query y habilita la consulta solo con identidad autenticada.
- `profileForSession` selecciona campos de perfil admitidos y proyecta intereses a id y name. Se utiliza en los flujos de sesión y la persistencia.
- Zustand persiste `auth-storage` en versión 1. Su migración selecciona campos de perfil y conserva accessToken y refreshToken en sus propiedades de sesión de primer nivel. Password, refreshToken incrustado en user y googleSubject se eliminan del perfil.
- La autorización real y proyección de datos de las rutas de perfil se controla en backend. Las respuestas de API se verificaron tanto por JSON como por multipart.

## Risks / Trade-offs

- El estado anterior se migra cuando la aplicación actualizada hidrata el store. La gestión de credenciales de sesiones existentes forma parte del contrato de autenticación actual.
- Los resultados de QA de localStorage son una comprobación funcional de la migración con una sesión ficticia. No certifican seguridad completa del almacenamiento del navegador o del perímetro.
