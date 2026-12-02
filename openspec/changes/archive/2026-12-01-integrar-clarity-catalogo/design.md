## Context

Inicio y Explorar comparten la barra lateral del sitio. La página pública de un evento aloja el checkout. El paquete alojado de Clarity inyecta su script en el documento y no expone una función para detenerlo.

## Goals / Non-Goals

Medir navegación de visitantes sin sesión en el catálogo con consentimiento. La facturación, la autenticación y las pantallas de cuenta quedan fuera del piloto.

## Decisions

- Usar dos layouts raíz de Next.js. Al cruzar del catálogo al resto de rutas el navegador carga un nuevo documento, incluso al navegar con Link.
- Importar la SDK en el navegador tras verificar sesión, preferencia y configuración. Mantener denegado el consentimiento publicitario.
- Guardar la preferencia en el navegador. Cuando se retire en un documento con el script activo, comunicar la denegación y recargar el documento.
- Enmascarar el contenido del catálogo y exigir modo estricto en el proyecto de Clarity. Enviar eventos propios con nombres constantes.
- Activar únicamente al configurar el ID para el entorno elegido. Antes de habilitar producción, revisar el aviso de privacidad vigente, el enmascaramiento y las solicitudes en un navegador.

## Risks / Trade-offs

- Cruces entre el catálogo y el resto del sitio recargan el documento. Dentro de cada grupo se conserva la navegación de Next.js.
- El modo de consentimiento de Clarity por sí solo puede recopilar datos sin cookies. La aplicación controla cuándo se carga el script.

## Activación del piloto

1. Crea un proyecto de pruebas en Microsoft Clarity y habilita Consent Mode y el nivel de enmascaramiento estricto. Mantén desactivadas las integraciones publicitarias.
2. En Vercel, configura `NEXT_PUBLIC_CLARITY_PROJECT_ID` para el entorno Preview con el ID del proyecto de pruebas y vuelve a desplegar esa rama.
3. Verifica en una sesión de prueba la aceptación, la revocación y el salto del catálogo al detalle. Revisa en el panel de Clarity los eventos `catalog_event_selected` y `catalog_event_opened` y comprueba el enmascaramiento de las grabaciones.
4. Mantén pendiente la activación en Production hasta completar la prueba con el servicio real y revisar el aviso de privacidad.

La compilación de producción y la validación estricta de OpenSpec pasaron. La prueba local de Chromium interceptó el script de Clarity, comprobó el rechazo y retiro persistidos, el consentimiento sin publicidad, ambos nombres de evento y una recarga de documento al abrir el detalle. La prueba con el servicio real se realiza antes de activar producción.
