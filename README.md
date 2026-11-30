# QhuriNet · Front (Angular 22 + Angular Material)

Consola web para generadores y recicladores. Conectada al back Spring Boot (`/api/v1`) con login JWT.
Disponible en **español latinoamericano (es-419, por defecto) e inglés (en-US)**, accesible según WCAG 2.2 AA.

```bash
npm ci
npm start        # http://localhost:4200  (API: environment.development.ts → http://localhost:8088/api/v1)
npm test         # pruebas Karma + Jasmine en Chrome/Edge headless, sin red (incluye axe-core)
npm run build    # usa environment.ts (apiUrl: /api/v1); sin errores ni warnings
```

- Idiomas: `?lang=en-US` en cualquier URL, el selector de la cabecera o el del acceso. Diccionarios en `public/i18n/`.
- Términos y Condiciones: enlace en el pie de página. **Completar `URL_LANDING` en `src/app/core/enlaces.ts`.**

Documentación:

- [`docs/INTEGRACION.md`](docs/INTEGRACION.md): seguridad, endpoints conectados, pruebas y pendientes.
- [`docs/I18N.md`](docs/I18N.md): dónde viven los diccionarios, cómo traducir y cómo agregar un idioma.
- [`docs/ACCESIBILIDAD.md`](docs/ACCESIBILIDAD.md): criterios WCAG 2.2 AA aplicados y cómo se prueban.
- [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md): despliegue en Vercel y conexión con el back.
