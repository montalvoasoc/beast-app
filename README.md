# Beast

App personal de gimnasio, instalable en iPhone como web app. Sin servidor, sin cuentas y sin dependencias: HTML, CSS y JavaScript. Funciona sin conexión y los datos se quedan en el teléfono.

**Instalar:** abre la página en Safari → Compartir → Agregar a pantalla de inicio.

## Archivos

| Archivo | Qué hace |
|---|---|
| `ui.js` | Utilidades, iconos, logo, ventanas, avisos y animaciones |
| `exercises.js` | Catálogo de ejercicios, tipos de registro y alternativas |
| `storage.js` | Guardado, migraciones, copias internas, fotos, respaldo y recuperación |
| `analytics.js` | Historial, progresión, récords, consistencia, proyección, insights e hitos |
| `charts.js` | Gráficas SVG, mapa de calor y mapa muscular |
| `body.js` | Cuerpo: registro diario, comidas, metas y fotos |
| `workout.js` | Entreno activo, sustituciones, descanso y cierre |
| `progress.js` | Progreso, indicador semanal y resumen del año |
| `routine.js` | Rutina, biblioteca y rutinas guardadas |
| `setup.js` | Plantillas y primera configuración |
| `app.js` | Hoy, Ajustes, navegación y eventos |
| `splash.js`, `sw.js` | Apertura y copia sin conexión |

## Datos

- Estado en `localStorage`, clave `beast.v1` (la misma desde la primera versión). Fotos en IndexedDB `beast`.
- La migración a 4.0 solo agrega campos y puede repetirse sin cambiar el resultado. Antes guarda el original en `beast.v1.pre4` y en IndexedDB `beast-safe`.
- Si los datos no se pueden abrir, la app no escribe nada y muestra una pantalla de recuperación.

## Publicar una versión

Cambia el número en `sw.js` (`V`) y en los `?v=` de `index.html`: deben coincidir. La app nunca se recarga sola con un entreno o un formulario abierto.

## Pruebas

Requieren Node y Playwright. Usan solo datos ficticios.

```bash
tests/run.sh
```

`OLD=<carpeta con la versión 3.6>` agrega las pruebas de actualización real y de regreso a 3.6.
