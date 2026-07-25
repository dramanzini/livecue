# Inscripciones

Formulario público de inscripción a campamentos de menores, pensado para
completarse desde el celular (kiosco / link de WhatsApp): un solo scroll,
botones grandes, firma con el dedo. Incluye un panel privado para el
organizador con listado y export CSV.

**Stack:** Express + SQLite (`node:sqlite`, sin dependencias nativas) en el
servidor, React 18 + Vite en el cliente, [zod](https://zod.dev) compartido para
validar con el mismo esquema en los dos lados.

> Requiere **Node ≥ 22.13** (usa el módulo `node:sqlite` incluido en Node).

## Correr

```bash
cd inscripciones
npm install
ADMIN_TOKEN=un-token-secreto npm run dev
```

- Servidor API en `:3001`, cliente Vite en `:5173` (proxy de `/api` al servidor).
- Al arrancar por primera vez se crea un campamento de muestra y el servidor
  imprime sus URLs.

### Producción

```bash
npm run build          # buildea el cliente en client/dist
ADMIN_TOKEN=... npm start   # el servidor sirve el build en :3001
```

## Rutas

| Ruta | Quién | Qué |
|---|---|---|
| `/inscripcion/:campamentoId` | público | formulario de inscripción |
| `/organizador/:campamentoId` | organizador (token) | listado, filtros, firmas, export CSV |

## Variables de entorno

| Variable | Default | Notas |
|---|---|---|
| `PORT` | `3001` | puerto del servidor |
| `ADMIN_TOKEN` | *(vacío)* | **obligatorio** para habilitar el panel del organizador |
| `FIRMA_URL_SECRET` | aleatorio por proceso | secreto HMAC de las URLs firmadas de las firmas |
| `TRUST_PROXY` | apagado | poner `1` detrás de un reverse proxy para que el rate limit vea la IP real |

## Datos y privacidad

- Los datos (incluida salud de menores) viven en SQLite
  (`server/data/inscripciones.sqlite`, fuera de git).
- Las firmas se guardan como PNG en `server/storage/firmas/` (fuera de git y de
  todo directorio estático) y solo se sirven con **URL firmada HMAC que vence a
  los 5 minutos**.
- El servidor **no loguea el body** de las requests y no hay analytics.
- `firmado_en` e `id` los pone siempre el servidor; lo que mande el cliente se
  descarta.
- Índice único `(campamento_id, dni)`: un DNI repetido en el mismo campamento
  devuelve 409 con mensaje claro.
- Rate limit por IP en el endpoint público (5 envíos por minuto).

## Alta de campamentos

Todavía no hay panel de administración: el primer arranque crea un campamento
de muestra. Para crear otros, insertá filas en la tabla `campamento`:

```bash
node -e "
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('server/data/inscripciones.sqlite');
db.prepare('INSERT INTO campamento (id, nombre) VALUES (?, ?)')
  .run(crypto.randomUUID(), 'Campamento de invierno');
"
```
