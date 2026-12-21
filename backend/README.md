# DOVANE API — MVC

Arquitectura **Modelo–Vista–Controlador**:

- `src/models` — acceso a datos (MySQL / memoria)
- `src/controllers` — lógica de petición/respuesta
- `src/routes` — rutas HTTP (capa de entrada)
- `src/services` — Cloudinary, Google, correo, IA
- `src/server.ts` — arranque

## Endpoints

- `/auth/*` cuenta, Google, contraseña, borrado
- `/profile/get` `/profile/save` perfil completo
- `/upload/image` Cloudinary
- `/data/pull` `/data/push` armario, outfits, estilo, visitas
- `/ai/*` visión, VANE, compras

VANE guarda por cuenta las últimas 30 recomendaciones para priorizar prendas menos
recomendadas y evitar repetir looks recientes. Son recomendaciones generadas, no
un registro de prendas realmente usadas. El historial se elimina al borrar los
datos de la cuenta y requiere la misma base de datos que el armario.
