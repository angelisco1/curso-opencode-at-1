# Resttek: guía para agentes

## Comandos

Ejecuta los comandos desde la raíz. Es un monorepo de **npm workspaces**: un único `npm install` instala y enlaza los cinco paquetes (Node 22+, npm 10+).

```bash
npm run dev:api        # Express + SQLite, :3000
npm run dev:admin      # Angular, :4200
npm run dev:empleados  # Angular, :4201
npm run dev:clientes   # Angular, :4202
npm test               # solo tests de @resttek/api
npm run test -w @resttek/api -- src/services/order.service.test.ts  # un archivo
npm run seed           # puebla packages/api/resttek.db; ver limitación abajo
```

Para verificar un frontend, compila el workspace afectado; no hay tests de Angular ni scripts agregados de build/lint/typecheck:

```bash
npm run build -w @resttek/web-admin
npm run build -w @resttek/web-empleados
npm run build -w @resttek/web-clientes
```

Los frontends usan URLs relativas `/api/v1` y sus `proxy.conf.json` redirigen `/api` a `localhost:3000`; arranca la API además del frontend. El healthcheck es `GET /health`, sin el prefijo `/api/v1`.

## Estructura que condiciona los cambios

- `packages/api/src/server.ts` inicializa la BD y arranca Express; `app.ts` monta las rutas. El contexto `employee` usa DDD/hexagonal bajo `contexts/employee/{domain,application,infrastructure}`. `restaurant`, `dish`, `ingredient` y `order` usan carpetas transversales `models/`, `repositories/`, `services/`, `controllers/` y `routes/`: conserva el estilo del dominio que modifiques.
- La API es ESM con aliases de `tsconfig.json`. Los imports TypeScript usan sufijo `.js` (por ejemplo, `@config/database.js`), resuelto por `tsx` y por `vite-tsconfig-paths` en Vitest. En routers anidados se necesita `Router({ mergeParams: true })` para conservar `restaurantId`.
- `@resttek/web-shared` se consume directamente desde `src/index.ts`, sin build propio. Exporta ahí cualquier API pública nueva y reinicia el dev server de Angular tras cambiar la librería; sus cambios afectan a los tres frontends.
- En `web-admin` y `web-empleados`, los componentes consumen stores con signals y los stores convierten los servicios HTTP con `firstValueFrom`. En `web-clientes`, los componentes llaman a los servicios con `.subscribe()`; el único store es el carrito local.
- Los estilos comunes están duplicados: Angular carga `packages/web-*/src/styles.css`, no `web-shared/src/lib/styles/base.css`. Replica los cambios comunes en las tres apps o se desincronizarán.

## Base de datos y tests

- El esquema se crea con `CREATE TABLE IF NOT EXISTS` en `packages/api/src/config/database.ts`; no hay framework de migraciones. La BD local es `packages/api/resttek.db`; con `NODE_ENV=test`, `Database` usa `:memory:`.
- Los tests `*.test.ts` viven junto al código de la API. Los de repositorios usan SQLite en memoria y cierran la conexión en `afterAll`; los de servicios/casos de uso usan mocks locales. No hay cobertura HTTP de rutas/middleware.
- **Limitación actual del seed:** inserta empleados con `restaurant_id` antes de crear los restaurantes, por lo que falla por clave foránea con una BD nueva. Además, los IDs aleatorios hacen que repetirlo pueda duplicar platos y pedidos; no lo trates como un reset idempotente sin corregirlo.

La referencia detallada de dominio y arquitectura está en `docs/arquitectura/` y `docs/dominio/`; contrástala con el código antes de fiarte de afirmaciones operativas del README.
