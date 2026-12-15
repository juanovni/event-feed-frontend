# Frontend de TheNextTicket

## Estilos y componentes

- Reutiliza los componentes de `src/components/ui` y los estilos de marca de `src/app/globals.css` al diseñar o modificar una pantalla. Conserva la tipografía y los colores del tema existente.
- Usa `Badge` de `src/components/ui/badge.tsx` para categorías informativas. En el catálogo, usa `variant="outline"` dentro de `.social-theme` para aplicar el texto y borde lima.
- Usa `Button` de `src/components/ui/button.tsx` para las acciones. Aplica `brand-button` a la acción principal y `variant="outline"` a las secundarias. Para acciones que navegan, usa `Button asChild` con un `Link`.
- Combina `brand-button` con `brand-button-motion` en los botones neón para reutilizar el efecto de «Explorar eventos» y «Abrir mapa», que respeta la preferencia de movimiento reducido.
- Usa botones con `type="button"`, `aria-pressed` y estilos de foco visibles para filtros seleccionables. Distingue el estado activo con el color de marca y conserva un nombre accesible.
- Reutiliza `InterestedButton` para marcar interés en eventos. En el estado activo («Interesado»), aplica `var(--brand-accent)` al texto y al ícono, incluso al pasar el cursor, usa un borde negro y expón el estado con `aria-pressed`. En la vista previa de Explorar, iguala su ancho y altura con el botón principal «Ir al evento».
- Usa `brand-scrollbar` en paneles con desplazamiento propio para compartir el grosor y los colores de la barra principal de la página.
- Al crear tarjetas de evento, reutiliza los componentes de categoría y las utilidades existentes para fecha, lugar y precio. Escoge el elemento interactivo según la acción: enlace para navegar y botón para seleccionar. Mantén los controles independientes fuera de otro botón o enlace.
