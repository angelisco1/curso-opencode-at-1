# Paquetes del monorepo y cómo arrancarlos

Resttek es un **monorepo npm workspaces** con 5 paquetes bajo `packages/*`: 1 API (Express + TypeScript) y 4 paquetes Angular (3 aplicaciones + 1 librería compartida). Un único `npm install` desde la raíz instala y enlaza todos.

## Relación entre paquetes

```mermaid
flowchart TB
    subgraph mono["Monorepo resttek · npm workspaces"]
        subgraph front["Frontends Angular 21"]
            WA["@resttek/web-admin<br/>npm run dev:admin<br/>http://localhost:4200"]
            WE["@resttek/web-empleados<br/>npm run dev:empleados<br/>http://localhost:4201"]
            WC["@resttek/web-clientes<br/>npm run dev:clientes<br/>http://localhost:4202"]
            WS["@resttek/web-shared<br/>librería · sin servidor propio"]
        end

        API["@resttek/api<br/>npm run dev:api<br/>http://localhost:3000"]
        DB[("SQLite<br/>packages/api/resttek.db")]
    end

    WA -->|"importa"| WS
    WE -->|"importa"| WS
    WC -->|"importa"| WS

    WA -.->|"proxy /api"| API
    WE -.->|"proxy /api"| API
    WC -.->|"proxy /api"| API

    API --> DB
```

- **Línea continua**: dependencia de código (los tres frontends importan `@resttek/web-shared`).
- **Línea discontinua**: petición HTTP en desarrollo; cada `proxy.conf.json` redirige `/api` a `http://localhost:3000`.
- Los frontends **no dependen entre sí** y la API **no depende de ningún frontend**.
- `web-shared` no se arranca: se consume directamente desde su `src/index.ts`, sin build propio.

## Comandos y URLs

Todos los comandos se ejecutan **desde la raíz del repositorio**.

| Paquete | Comando | URL de escucha |
| --- | --- | --- |
| `@resttek/api` | `npm run dev:api` | `http://localhost:3000` (rutas bajo `/api/v1`, healthcheck en `/health`) |
| `@resttek/web-admin` | `npm run dev:admin` | `http://localhost:4200` |
| `@resttek/web-empleados` | `npm run dev:empleados` | `http://localhost:4201` |
| `@resttek/web-clientes` | `npm run dev:clientes` | `http://localhost:4202` |
| `@resttek/web-shared` | — (librería, sin dev server) | — |

Otros comandos útiles desde la raíz: `npm test` (tests de la API con Vitest), `npm run seed` (puebla la BD), `npm run build -w @resttek/web-admin` (y equivalentes para los otros dos frontends).

> Los frontends usan URLs relativas `/api/v1`, así que **la API debe estar arrancada** para que funcionen, aunque Angular arranque por separado.

## Para qué sirve cada paquete

### `@resttek/api`
Backend Express 5 en TypeScript (ESM, arrancado con `tsx watch`). Expone la REST API `/api/v1` (auth, empleados, restaurantes, ingredientes, platos y pedidos) con autenticación JWT + bcrypt, y persiste en **SQLite** (`packages/api/resttek.db`, en memoria con `NODE_ENV=test`). Incluye los tests de Vitest y el script de seed. Combina DDD/hexagonal en el contexto `employee` con carpetas por capas en el resto de dominios.

### `@resttek/web-admin`
Aplicación Angular de **backoffice para administradores**: dashboard global y por restaurante, y gestión de restaurantes, platos, ingredientes y empleados. Componentes standalone con signals; los stores convierten los servicios HTTP con `firstValueFrom`.

### `@resttek/web-empleados`
Aplicación Angular para el **personal del restaurante**: vistas operativas de cocina, barra y salón sobre los pedidos. Mismo patrón de stores con signals que `web-admin`.

### `@resttek/web-clientes`
Aplicación Angular de **cara al cliente**: listado de restaurantes, carta, carrito y consulta/creación de pedidos, con registro de nuevos clientes. Los componentes consumen los servicios con `.subscribe()` y el carrito es un store local.

### `@resttek/web-shared`
Librería Angular **compartida por las tres apps** (dependencia `@resttek/web-shared` en cada `package.json`). Exporta desde `src/index.ts` la autenticación (`AuthService`, `AuthStore`, `authGuard`), los interceptors HTTP de token y errores, y los componentes de login y registro. Al cambiarla hay que reiniciar el dev server de Angular porque afecta a los tres frontends.
