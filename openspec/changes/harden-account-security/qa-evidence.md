# Evidencias QA P1 y P2 — 22/12/2026

Se verificaron seis correcciones de la auditoría integral en QA aislado y sin operaciones de dinero real. El backend documenta la batería API completa en el cambio homónimo `harden-account-security/qa-evidence.md`.

| Caso | Resultado |
|---|---|
| C01 | PASS, listado restringido a administración sin correos en la respuesta general |
| C02 | PASS, terceros reciben solamente campos de perfil social |
| C03 | PASS, edición propia JSON/multipart sin credenciales y con campos de perfil permitidos |
| A26 | PASS, evento iniciado/finalizado rechazado sin crear orden pendiente |
| B16 | PASS, logout antiguo 403, renovación actual 200 y rotación atómica |
| C05 | PASS, respuesta uniforme HTTP 400 y acceso legítimo 200 |

## Navegador — regresión C03

Playwright hidrató una sesión ficticia persistida en versión 0. Zustand reescribió el estado a versión 1, sin password, refreshToken incrustado ni googleSubject en el objeto user. Verificó que el perfil y tokens de sesión se conservaron y que la vista del perfil cargó correctamente. Resultado PASS. La clave de consulta de perfil incluye ahora la identidad autenticada, revisada mediante el cambio de código y la comprobación TypeScript sin errores.

[Resultado del navegador](qa-evidence/p1-browser.json). Se conservan únicamente los resultados estructurados, sin datos del seed, sesiones de prueba o capturas de cuentas.

## Estado acumulado

88/88 casos únicos aprobados según el último resultado de cada caso de la auditoría. Los seis defectos P1/P2 reprodujeron PASS en su repetición. Quedan pendientes validaciones de infraestructura, proveedores oficiales, frecuencia de autenticación, configuración de secretos y resolución de créditos SmartPay no elegibles. Dictamen NO-GO para certificar producción.
