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
