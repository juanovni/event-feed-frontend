# Auditoría previa al despliegue de WhatsApp y TheNextTicket Assistant

**Resultado local** · 19 pruebas de WhatsApp y soporte aprobadas, ninguna omitida. Migraciones aplicadas desde cero en PostgreSQL 16 temporal. TypeScript sin errores en ambos proyectos. Chromium con cuentas ficticias y servicios locales o simulados. No se enviaron mensajes reales ni se ejecutaron cobros.

## Recorridos y correcciones

| Recorrido | Resultado |
| --- | --- |
| Recepción y menú | Se comprobó la firma, la exclusión de otra línea, la deduplicación y las opciones interactivas y antiguas. Ante un error de catálogo se ofrece Explorar. El texto alternativo del carrusel se intenta una sola vez. |
| Eventos y pagos | Pruebas de contexto, ubicación, presupuesto, inventario, precios y métodos. El contexto ahora se separa por línea y remitente. La primera consulta tras actualizar puede perder el contexto temporal anterior. |
| Vinculación y confirmación | El chat indica si se vinculó y diferencia ese paso del pago. Se comprueba que la compra siga pagada. Una respuesta sin identificador o un envío interrumpido no acredita un envío correcto. Los intentos interrumpidos se marcan como fallidos tras cinco minutos, sin reenvío automático. Revisar el estado en el proveedor antes de repetirlos. |
| Preferencias y avisos | La baja se guarda incluso con confirmaciones automáticas desactivadas. Se probaron la ventana de atención, la concurrencia de procesos y los permisos de la bandeja. |
| Consultas privadas | Se probaron las consultas por titular y los estados de sesión, error y lista vacía. Se eliminaron registros de datos de plantillas y errores completos de solicitudes de entradas. |
| Atención humana | Assistant deriva los textos con prefijo de asesor al formulario, sin crear el caso automáticamente. Repetir la asignación al mismo asesor conserva la espera. Se probaron apertura, respuesta, resolución, reapertura y avisos. |
| Métricas | Se probaron respuestas válidas, vencimientos, recurrencia, reasignaciones y filtros. En Chromium se revisaron permisos, escritorio, móvil y enlaces a casos. |

## Repetición en el backend

Usar exclusivamente una base desechable vacía. Los procesos de prueba recorren colas completas. Definir DATABASE_URL para esa base y ejecutar desde event-feed-backend.

```sh
npx prisma migrate deploy &&
SUPPORT_TEST_DATABASE_URL="${DATABASE_URL:?}" node -r ts-node/register/transpile-only --test --test-concurrency=1 tests/support/*.test.cjs tests/whatsapp/*.test.cjs
```

## Pendientes antes de habilitar tráfico

1. Revisar el entorno de destino. Con NODE_ENV=production el backend exige JWT_ACCESS_SECRET y JWT_REFRESH_SECRET propios y distintos al arrancar. Verificar ambos antes de reiniciar.
2. Para alertas internas por WhatsApp configurar WHATSAPP_SUPPORT_ALERT_PHONE con dígitos internacionales. Faltaba en local. El destinatario debe enviar ACTIVAR SEGUIMIENTO antes del aviso y mantener abierta la ventana de 24 horas. Verificar también la bandeja administrativa.
3. En preproducción, con números autorizados, comprobar el desafío del webhook, el menú, imágenes, carrusel, plantillas aprobadas e idiomas, enlaces HTTPS, atención humana y bajas. Contrastar los identificadores con el estado final en Meta. La aceptación del proveedor no garantiza entrega al teléfono.
4. Con compras de prueba contrastar pago pendiente, aprobado y cancelado en PayPhone y SmartPay con Mis entradas y los avisos. Verificar el despliegue sobre una copia de la base existente y revisar los tiempos bajo carga. Estas comprobaciones externas y de carga quedaron fuera de la ejecución local.
