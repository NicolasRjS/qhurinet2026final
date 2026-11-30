# Accesibilidad (WCAG 2.2 AA)

## Qué se aplicó

| Área | Implementación |
|---|---|
| Estructura | Enlace «Saltar al contenido», `header`, `nav` (con nombre), `main` y `footer` en la consola y en el acceso; un `h1` por pantalla (título de la cabecera o de la tarjeta de acceso); `h2`/`h3` en tarjetas, paneles y diálogos. |
| Formularios | Cada campo tiene su `<label>` (con `for`/`id` en acceso, Publicar y los diálogos). Los errores llevan `role="alert"` y un `id`, y el campo apunta a ellos con `aria-describedby` y `aria-invalid`. Los botones de envío se deshabilitan mientras responde el servidor (`aria-busy`). |
| Mensajes dinámicos | Estados de carga, avisos y resultados con `role="status"` / `aria-live="polite"`; chat como `role="log"`; anuncio de notificaciones nuevas en la cabecera. |
| Tablas | Tabla de entregas con roles ARIA (`table`, `rowgroup`, `row`, `columnheader`, `cell`) dentro de un `tabpanel`; historial (`mat-table`) con `<caption>` y `scope`; documentos como tabla ARIA. |
| Pestañas | Patrón ARIA tabs: `aria-selected`, `aria-controls`, `tabindex` itinerante, flechas, Inicio y Fin. |
| Diálogos | `role="dialog"`, `aria-modal`, `aria-labelledby` (y `aria-describedby` donde hay texto de apoyo), foco atrapado (`cdkTrapFocus`) y devuelto al cerrar, cierre con Escape. Paneles laterales (notificaciones, rutas guardadas, detalle de punto) reciben el foco al abrir, se cierran con Escape y devuelven el foco. |
| Teclado | Foco visible en todo control (2 px, contraste ≥ 3:1). Los `<input type="file">` ya no usan `display: none`: se alcanzan con Tab y el botón muestra el foco. |
| Contraste | Tokens ajustados sin rediseñar: textos secundarios `#5d6b5f`, placeholder `#5f6a5c` (antes `#8b9186`, 2,95:1), rojo de texto `#9a4a34`, verde de texto `#3f6224`, Plin `#0f7c7d`, bordes de campos `#7a8a7c` (≥ 3:1). La lima `#a3d24a` solo se usa sobre fondo oscuro o como relleno con texto oscuro. |
| Objetivos | Botones y controles de al menos 24 × 24 px. |
| Movimiento | `prefers-reduced-motion: reduce` desactiva transiciones y animaciones. |
| Mapa | Todo lo que se hace en el lienzo se puede hacer con la lista y el teclado (reclamar, abrir puntos, agregar a la ruta, quitar paradas, optimizar, guardar y cargar rutas, filtrar). Los pines tienen nombre accesible con la cantidad y el número de parada. |
| QR | La confirmación de entrega se hace escribiendo el código (no requiere cámara). |
| Idioma | `<html lang>` cambia con el idioma; cada opción del selector declara su `lang`. |

## Cómo se prueba

- `src/app/a11y.spec.ts` renderiza con el router y el back simulado las pantallas de ambos roles, los diálogos y
  paneles principales, el acceso con errores, en español y en inglés, y la página 404, y ejecuta **axe-core**
  (reglas WCAG 2.0/2.1/2.2 A y AA y buenas prácticas) en Chrome headless, incluido el contraste real.
  Exige cero violaciones y comprueba `main`, `h1` y el enlace de salto.
- Excepción documentada: `target-size` no se mide sobre los pines del mapa (pueden quedar juntos según las
  coordenadas reales); aplica la excepción «equivalente» de WCAG 2.5.8 porque cada pin tiene su tarjeta en la lista.
- Revisión manual recomendada: recorrer cada pantalla solo con teclado y con un lector de pantalla (NVDA o VoiceOver).
