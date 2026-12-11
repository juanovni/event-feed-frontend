# TheNextTicket · Hoja de ruta UX y CRO

Propuesta para aprobación. La auditoría no incluyó implementación.

| Orden | Trabajo | Hallazgos | Complejidad | Validación |
|---|---|---|---|---|
| 1 | Frenar sobreselección y recuperar cotización con un CTA visible | UX-02, UX-03 | Baja–media | Cupo 0, 1 y agotamiento concurrente. Reconexión con las cantidades intactas. |
| 2 | Mostrar estado accionable de pago y un acceso visible para retomar compras | UX-05, UX-06 | Media–alta | Contratos de estados, recarga, segunda pestaña y recuperación desde otro navegador con sesión. Un intento no definitivo no induce a duplicar el pago. |
| 3 | Validar por campo y explicar el destino de los datos de facturación y contacto | UX-07 | Baja–media | Un error enfoca el campo correspondiente, se anuncia y conserva valores. Validar campos requeridos con producto y soporte fiscal antes de cambiar su obligatoriedad. |
| 4 | Subir título, lugar y precio en el detalle móvil | UX-01 | Baja | Enlace de campaña a 360 y 390 px. Verificación de lectura visual, teclado y orden DOM sin cambiar la identidad gráfica. |
| 5 | Recuperar borrador de selección y simplificar el acceso contextual | UX-04, UX-08 | Media | Restaurar cantidades con vigencia y recotización. Atribución de promotor y origen WhatsApp tras login, registro y cancelación de OAuth. |
| 6 | Aclarar mesa, número de personas y condiciones antes de comprar | UX-09 | Baja para contenido, alta si el producto requiere asignación de sillas | El comprador entiende qué unidad compra y qué recibirá. Probar reglas vigentes con eventos que vendan mesas. |

## Hipótesis de CRO

- Probar «Ver entradas y precios» cuando la acción abre el selector. Para visitantes que aún deban autenticarse, comparar «Inicia sesión para comprar» con «Comprar entradas» acompañado de la explicación visible del acceso. Medir del CTA a selección efectiva y compra confirmada por dispositivo y canal.
- Comparar el orden del primer bloque de detalle móvil con título, recinto y fecha visibles antes de la comunidad. Medir comprensión en pruebas de cinco segundos y transición al selector.
- Probar precarga editable de datos de perfil y facturación solo cuando exista consentimiento y encaje con finalidad. Medir tiempo, errores por campo y finalización. Mantener teléfono e identificación cuando el contrato o la operación los requiera.
- Para recuperación, medir intentos retomados y confirmados por método, tiempo hasta confirmación, reservas vencidas y solicitudes de soporte. Medir confirmación en el backend y deduplicar por intento. Registrar códigos de error y nombres de campos, sin registrar valores.

Antes de experimentar, establecer la línea base de detalle → selección → acceso → cotización → preparación → confirmación → entrada. Segmentar por dispositivo, canal y método. Revisar contraste, foco y lector de pantalla en cada entrega y proteger los tiempos de respuesta de la cotización.
