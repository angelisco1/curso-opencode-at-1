# Informe de auditoría de seguridad — `@resttek/api` vs OWASP Top 10 (2021)

- **Fecha:** 2026-12-03
- **Alcance:** `packages/api/src` (routes, controllers, middleware de auth, use cases, repositories SQLite, `config/database.ts`, `server.ts`, `app.ts`, `scripts/seed.ts`), `packages/api/package.json` y `package-lock.json` de la raíz.
- **Método:** análisis estático, solo lectura. No se ejecutaron ataques ni se modificó código.
- **Limitaciones:** el shell no estuvo disponible, por lo que no se ejecutó `npm audit`; la revisión de dependencias (A06) se basa en las versiones resueltas en `package-lock.json` y en vulnerabilidades conocidas de esas versiones. El frontend se revisó solo de forma puntual para contextualizar el almacenamiento del token.

---

## 1. Resumen ejecutivo

| Severidad | Nº de hallazgos |
|---|---|
| **Crítica** | 3 |
| **Alta** | 7 |
| **Media** | 7 |
| **Baja** | 4 |
| **Total** | **21** |

**Los tres problemas que explican la mayoría del riesgo:**

1. **Secreto JWT hardcodeado y público (H-01).** Si `JWT_SECRET` no está definido, la API firma y verifica tokens con `'super-secret-resttek-key'`, una constante que está en el repositorio. Cualquiera puede fabricarse un token `admin` válido.
2. **Sin autorización por recurso; multi-tenant roto (H-02).** `authenticate` valida el token pero, salvo en `GET /restaurants`, ningún endpoint comprueba que el recurso (`restaurantId`, `orderId`) pertenezca al restaurante del usuario. Un `camarero` del restaurante A puede leer o modificar platos, ingredientes y pedidos del restaurante B.
3. **Sin rate limiting ni cabeceras de seguridad (H-13, H-14).** Login y registro están expuestos con `cors()` abierto y sin límite de intentos.

| Categoría OWASP | Hallazgos |
|---|---|
| A01 Broken Access Control | H-02, H-03, H-04, H-05, H-06, H-17 |
| A02 Cryptographic Failures | H-01, H-08 |
| A03 Injection | H-09, H-10 |
| A04 Insecure Design | H-11, H-12 |
| A05 Security Misconfiguration | H-13, H-14, H-15 |
| A06 Vulnerable Components | H-16 |
| A07 Identification & Authentication Failures | H-07, H-18 |
| A08 Software & Data Integrity Failures | H-19 |
| A09 Logging & Monitoring Failures | H-20 |
| A10 SSRF | H-21 |

---

## 2. Hallazgos

### H-01 — Secreto JWT hardcodeado con valor por defecto en el código

- **Categoría OWASP:** A02 Cryptographic Failures (también A05)
- **Severidad:** Crítica
- **Archivos:**
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:5`
- **Descripción:** Tanto la firma como la verificación de tokens usan un secreto por defecto si la variable de entorno no está definida. Además, `dotenv` figura en `package.json` pero **no se importa ni se ejecuta en ningún punto de `src/`**, por lo que la API no carga ningún `.env`: funcionará con el secreto por defecto salvo que la variable se exporte en el proceso.

  ```ts
  // middlewares.ts:4
  const JWT_SECRET: string = process.env.JWT_SECRET || 'super-secret-resttek-key'
  // BcryptAuthService.ts:5
  const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-resttek-key'
  ```

- **Impacto:** Cualquier persona con acceso al repositorio puede firmar tokens válidos con `role: 'admin'` y obtener control total sobre la API: crear empleados admin, modificar o borrar restaurantes, platos, ingredientes y pedidos. No requiere credenciales.
- **Mitigación recomendada:** Eliminar el valor por defecto y hacer que el arranque falle si `JWT_SECRET` no está definido. Usar un secreto aleatorio de ≥ 256 bits gestionado en un gestor de secretos, cargarlo con `dotenv` (ya es dependencia) solo en desarrollo y prever rotación. Unificar el secreto en un único módulo de configuración para no duplicarlo.

---

### H-02 — Sin autorización por recurso: los endpoints anidados no validan la pertenencia al restaurante

- **Categoría OWASP:** A01 Broken Access Control
- **Severidad:** Crítica
- **Archivos:**
  - `packages/api/src/routes/ingredient.routes.ts:14-18`
  - `packages/api/src/routes/dish.routes.ts:14-18`
  - `packages/api/src/controllers/ingredient.controller.ts:15,25,34,46,59`
  - `packages/api/src/controllers/dish.controller.ts:17,28,37,49,65`
  - `packages/api/src/controllers/order.controller.ts:30-36,72-76`
- **Descripción:** `authorize([...])` solo comprueba el **rol global** del token. Ningún controlador compara `req.params.restaurantId` (ni el `restaurantId` del recurso) con `req.user.restaurantId`. Un `manager`, `camarero` o `cocinero` autenticado puede operar sobre **cualquier** restaurante cambiando el identificador en la URL.

  ```ts
  // dish.routes.ts:14-18 — solo se valida el rol, no la pertenencia al restaurante
  router.post('/', authenticate, authorize(['admin', 'manager']), dishController.create)
  router.put('/:id',  authenticate, authorize(['admin', 'manager']), dishController.update)
  router.delete('/:id', authenticate, authorize(['admin', 'manager']), dishController.delete)
  ```
  ```ts
  // ingredient.controller.ts:46 — update busca solo por id, ignora restaurantId
  const ingredient = await this.ingredientService.update(req.params.id as string, { ... })
  ```
  ```ts
  // order.controller.ts:30-36 — restaurantId llega por query y no se contrasta con el token
  const { restaurantId } = req.query
  const orders = await this.orderService.listActive(restaurantId)
  ```

- **Impacto:** Un empleado del restaurante A puede crear, modificar y eliminar platos e ingredientes del restaurante B, leer sus pedidos activos y cambiar el estado de sus ítems. Fuga de datos entre inquilinos y manipulación del menú/stock de la competencia. `GET /orders/active?restaurantId=...` permite enumerar restaurantes.
- **Mitigación recomendada:** Añadir un middleware de pertenencia (p. ej. `authorizeRestaurant`) que compare `req.params.restaurantId === req.user.restaurantId` (con paso libre para `admin`) y aplicarlo a todas las rutas anidadas. En `PUT/DELETE /:id`, cargar el recurso y verificar `resource.restaurantId === user.restaurantId` antes de mutar. Derivar el `restaurantId` de `/orders/active` del token, no de la query. Añadir tests negativos multi-tenant.

---

### H-03 — Contraseñas débiles y públicas creadas por el seed (admin incluido)

- **Categoría OWASP:** A07 Identification & Authentication Failures (también A05)
- **Severidad:** Crítica
- **Archivos:** `packages/api/src/scripts/seed.ts:22,51,206-216`
- **Descripción:** El seed crea el admin y todos los empleados con **la contraseña igual al email** y lo imprime en consola.

  ```ts
  // seed.ts:22
  passwordHash: await authService.hashPassword('admin@resttek.com'),
  // seed.ts:51
  passwordHash: await authService.hashPassword(emp.email),
  // seed.ts:27
  console.log('Admin created: admin@resttek.com / admin@resttek.com')
  ```

- **Impacto:** Si el seed se ejecuta contra una BD que acaba expuesta (el archivo `resttek.db` ya existe en el repo de trabajo, aunque está ignorado por `.gitignore`), el admin se toma con `admin@resttek.com / admin@resttek.com`. Como además no hay rate limiting (H-13), el ataque es trivial.
- **Mitigación recomendada:** Generar contraseñas aleatorias en el seed (o leerlas de variables de entorno) y forzar su cambio en el primer inicio de sesión. No registrar credenciales en consola. Garantizar que el seed solo se ejecute con `NODE_ENV=development`.

---

### H-04 — IDOR en `GET /orders/:id`: cualquier usuario autenticado lee pedidos ajenos

- **Categoría OWASP:** A01 Broken Access Control
- **Severidad:** Alta
- **Archivos:** `packages/api/src/routes/order.routes.ts:17`, `packages/api/src/controllers/order.controller.ts:57-68`, `packages/api/src/services/order.service.ts:57-63`
- **Descripción:** El endpoint solo exige `authenticate` y busca por id sin comprobar pertenencia.

  ```ts
  // order.routes.ts:17
  router.get('/:id', authenticate, orderController.getById.bind(orderController))
  // order.controller.ts:59
  const order = await this.orderService.getById(req.params.id as string)
  ```

- **Impacto:** Los pedidos incluyen `clientId`, `tableId`, notas y platos. Cualquier usuario registrado (el registro es libre, ver H-11) puede leer pedidos de cualquier cliente y restaurante adivinando o reutilizando ids.
- **Mitigación recomendada:** Permitir el acceso solo si `order.clientId === req.user.id` o si `req.user.restaurantId === order.restaurantId` con rol de empleado, o si es `admin`. Devolver 404 en lugar de 403 para no revelar existencia.

---

### H-05 — Cualquier rol (incluido `cliente`) puede cambiar el estado de ítems de cualquier pedido

- **Categoría OWASP:** A01 Broken Access Control
- **Severidad:** Alta
- **Archivos:** `packages/api/src/routes/order.routes.ts:18`, `packages/api/src/controllers/order.controller.ts:70-85`
- **Descripción:** `PATCH /orders/:orderId/items/:itemId/status` no tiene `authorize` y no valida que el pedido pertenezca al restaurante del usuario.

  ```ts
  // order.routes.ts:18
  router.patch('/:orderId/items/:itemId/status', authenticate, orderController.updateItemStatus.bind(orderController))
  ```

- **Impacto:** Un cliente (o un empleado de otro restaurante) puede marcar ítems como `entregado` (lo que los saca de la cola de cocina) o devolverlos a `pendiente`, interrumpiendo la operación del restaurante.
- **Mitigación recomendada:** Restringir a `admin`, `manager`, `cocinero` (y opcionalmente `camarero` para ciertas transiciones) y verificar que el pedido pertenece al `restaurantId` del token. Validar también la máquina de estados (`pendiente → preparando → listo → entregado`), que hoy acepta saltos arbitrarios.

---

### H-06 — Un `cliente` autenticado puede crear pedidos en cualquier restaurante con platos sin validar

- **Categoría OWASP:** A01 Broken Access Control / A04 Insecure Design
- **Severidad:** Alta
- **Archivos:** `packages/api/src/routes/order.routes.ts:14`, `packages/api/src/controllers/order.controller.ts:7-26`, `packages/api/src/services/order.service.ts:21-51`
- **Descripción:** `POST /orders` no restringe roles; `restaurantId` viene del body y no se contrasta con nada; los `items[].dishId` no se validan contra la carta del restaurante ni su disponibilidad.

  ```ts
  // order.controller.ts:9-17
  const { restaurantId, tableId, items } = req.body
  const clientId = user?.id ?? null
  const order = await this.orderService.create({ restaurantId, tableId: tableId ?? null, clientId, items })
  ```

- **Impacto:** Se pueden insertar pedidos con `dishId` inexistentes (aparecen con nombre nulo en las colas) o en restaurantes ajenos. Si el rol del token es de empleado, el pedido queda además vinculado a `clientId` del empleado en lugar de a un cliente.
- **Mitigación recomendada:** Verificar que el restaurante existe, que cada `dishId` pertenece a ese restaurante y está `available`, y que `quantity` es un entero en un rango razonable. Para empleados, requerir que `restaurantId === req.user.restaurantId`.

---

### H-07 — Sin políticas de contraseña ni límites de longitud en el hash

- **Categoría OWASP:** A07 Identification & Authentication Failures
- **Severidad:** Alta
- **Archivos:** `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:38`, `CreateEmployeeUseCase.ts:28`, `AuthController.ts:28-33`, `domain/Employee.ts:50`
- **Descripción:** La contraseña se pasa directamente a bcrypt sin validar longitud ni complejidad; `Employee.create` solo comprueba que el *hash* no esté vacío. Un cuerpo `{ "email": "a@b.co", "password": "" }` ... llega a `hashPassword('')` y se almacena un hash de contraseña vacía.

  ```ts
  // RegisterClientUseCase.ts:38
  const passwordHash = await this.authService.hashPassword(dto.password)
  ```

- **Impacto:** Contraseñas vacías o de un carácter, reutilizables y adivinables. bcrypt además trunca a 72 bytes, por lo que contraseñas muy largas no aportan más seguridad y sí coste.
- **Mitigación recomendada:** Crear un value object `Password` que exija longitud mínima (p. ej. 12) y máxima (72 bytes), rechazar contraseñas filtradas (lista HIBP) y validar tipos en el controlador (que `password` sea string). Aplicarlo en registro y en creación de empleados.

---

### H-08 — Token JWT sin revocación, con expiración larga y sin emisor/audiencia

- **Categoría OWASP:** A02 Cryptographic Failures / A07
- **Severidad:** Alta
- **Archivos:** `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:17-19`, `middlewares.ts:24-27`
- **Descripción:** El token se firma con `expiresIn: '8h'` y sin `issuer`/`audience`/`algorithm`. El payload (`id`, `role`, `restaurantId`) es estático: no hay `jti` ni versión, por lo que un cambio de rol o la eliminación de un empleado **no invalida** los tokens ya emitidos.

  ```ts
  // BcryptAuthService.ts:17-19
  generateToken(payload: any): string {
      return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' })
  }
  // middlewares.ts:25
  const decoded = jwt.verify(token, JWT_SECRET)
  ```

- **Impacto:** Un empleado despedido o degradado conserva sus permisos hasta 8 horas después. No existe endpoint de logout ni lista de revocación. `jwt.verify` sin `algorithms` explícito acepta cualquier algoritmo soportado por la librería con esa clave.
- **Mitigación recomendada:** Fijar `algorithms: ['HS256']` (o mejor, usar RS256/EdDSA con clave pública/privada), declarar `issuer` y `audience` y validarlos, reducir la expiración (15-30 min) con refresh tokens rotativos, añadir `jti` y una lista negra o versión de usuario para revocar. Implementar `POST /auth/logout`. Almacena el token en `localStorage` (ver H-19) agrava el problema ante XSS.

---

### H-09 — Mensajes de error que reflejan entrada del usuario y errores internos

- **Categoría OWASP:** A03 Injection (reflected input en respuestas) / A05
- **Severidad:** Media
- **Archivos:** `packages/api/src/errors/DomainErrors.ts:21-24,105-109,135-139,153-157`, `models/order.model.ts:29-35`, `models/dish.model.ts:25-31`, `controllers/order.controller.ts:20-24`
- **Descripción:** Varios errores de dominio interpolan el valor recibido en el mensaje, y el `errorHandler` lo devuelve tal cual en JSON. En `order.controller.ts` además se devuelve `error.message` de **cualquier** `Error`, incluidos los de `dish.model.ts:35,38` que son `Error` genéricos.

  ```ts
  // DomainErrors.ts:22-24
  constructor(message?: string) { super(message ?? 'Invalid role') }
  // Role.ts:17
  throw new InvalidRoleError(`Invalid role: ${value}. Must be one of: ...`)
  // order.controller.ts:20-21
  if (error instanceof Error) { res.status(400).json({ error: error.message }) }
  ```

- **Impacto:** La API es JSON y Angular escapa por defecto (`{{ }}`), por lo que **no hay XSS directo**; el riesgo es que un cliente que renderice `message` con `innerHTML` acabe ejecutando el payload, y que se filtren detalles internos (validaciones, nombres de campo). Los errores 500 genéricos sí se gestionan bien en `errorHandler.ts:32`.
- **Mitigación recomendada:** Devolver mensajes genéricos y, si se quiere detalle, un código de error estable (`INVALID_ROLE`) con el valor ofensante sólo en logs. En `order.controller.ts`, reenviar a `next(error)` para usar el `errorHandler` central en lugar de devolver `error.message`.

---

### H-10 — `logoUrl` acepta cualquier cadena sin validar esquema ni dominio

- **Categoría OWASP:** A03 Injection (URL)/ A10 SSRF (potencial)
- **Severidad:** Media
- **Archivos:** `packages/api/src/controllers/restaurant.controller.ts:17,72`, `services/restaurant.service.ts:132`
- **Descripción:** `logoUrl` se almacena sin validación y se devuelve en las respuestas públicas y de pedidos (`restaurantLogoUrl`).

  ```ts
  // restaurant.controller.ts:17
  logoUrl: req.body.logoUrl ?? null
  ```

- **Impacto:** Se puede guardar `javascript:` o `data:` como logo; si el frontend lo usa en `<img [src]>` o como enlace sin sanear, se convierte en vector de XSS almacenado. También permite usar la API como hosting de enlaces a contenido externo.
- **Mitigación recomendada:** Validar que sea una URL `http(s)` (o relativa) con un parser, opcionalmente con lista blanca de dominios, y limitar su longitud. En el frontend, sanitizar antes de renderizar.

---

### H-11 — Registro público de clientes sin protección anti-abuso (enumeración de emails)

- **Categoría OWASP:** A04 Insecure Design
- **Severidad:** Media
- **Archivos:** `packages/api/src/contexts/employee/infrastructure/http/auth.routes.ts:7`, `RegisterClientUseCase.ts:33-36`, `errorHandler.ts:15-29`
- **Descripción:** `POST /auth/register` está abierto, no hay CAPTCHA ni rate limiting y la respuesta ante un email existente es un 400 con `"Email is already in use"`.

  ```ts
  // RegisterClientUseCase.ts:33-36
  const existingEmployee = await this.employeeRepo.findByEmail(dto.email)
  if (existingEmployee) { throw new DuplicatedEmailError() }
  ```

- **Impacto:** Permite confirmar qué emails están registrados (útil para phishing dirigido) y crear cuentas de forma masiva, llenando la tabla `employees`. El registro sí fuerza `role: 'cliente'` (`RegisterClientUseCase.ts:46`), por lo que **no** hay escalada de privilegios: eso está bien hecho.
- **Mitigación recomendada:** Rate limiting por IP y por email en `/auth/register` y `/auth/login`, respuesta uniforme (p. ej. enviar un correo de verificación con respuesta idéntica exista o no la cuenta) y verificación de email antes de activar la cuenta.

---

### H-12 — `POST /orders` permite cantidades arbitrarias: amplificación y creación masiva de filas

- **Categoría OWASP:** A04 Insecure Design
- **Severidad:** Media
- **Archivos:** `packages/api/src/services/order.service.ts:26-37`, `config/database.ts:157-166`
- **Descripción:** Por cada unidad se inserta una fila independiente, sin límite superior ni validación de tipo.

  ```ts
  // order.service.ts:27-36
  for (const item of request.items) {
      for (let i = 0; i < item.quantity; i++) {
          items.push({ id: randomUUID(), dishId: item.dishId, quantity: 1, notes: item.notes, status: 'pendiente' })
      }
  }
  ```

- **Impacto:** Un solo request con `quantity: 5_000_000` (o `1e9`, o `Infinity`) bloquea el bucle de eventos, agota memoria y luego intenta miles de millones de `INSERT` secuenciales sin transacción. Denegación de servicio con una petición autenticada. Si `items` no es un array, `for...of` lanza un TypeError que acaba en un 500.
- **Mitigación recomendada:** Validar en el servicio que `items` es un array no vacío con un máximo de elementos, que `quantity` es un entero entre 1 y un límite (p. ej. 50) y envolver la inserción en una transacción (`BEGIN`/`COMMIT`) para que un fallo no deje pedidos a medias.

---

### H-13 — Sin rate limiting ni bloqueo de cuentas en login y registro

- **Categoría OWASP:** A05 Security Misconfiguration / A07
- **Severidad:** Alta
- **Archivos:** `packages/api/src/app.ts:16-27`, `auth.routes.ts:6-7`, `LoginUseCase.ts:28-38`
- **Descripción:** No hay ningún middleware de límite de peticiones (`express-rate-limit`, `helmet`, etc. no son dependencias). El login solo distingue "existe/no existe" para lanzar el mismo error, lo cual es correcto contra enumeración, pero no hay contador de intentos fallidos.

  ```ts
  // app.ts:16-20
  app.use(cors())
  app.use(express.json())
  app.use('/api/v1/orders', orderRoutes)
  app.use('/api/v1/auth', authRoutes)
  ```

- **Impacto:** Fuerza bruta ilimitada de contraseñas (gravísimo combinado con H-03) y enumeración de credenciales por credential stuffing.
- **Mitigación recomendada:** Añadir `express-rate-limit` (o `rate-limiter-flexible`) con límites estrictos por IP y por cuenta en `/auth/login` y `/auth/register`, bloqueo temporal tras N intentos y retraso uniforme en la comparación (ver H-18).

---

### H-14 — CORS abierto a cualquier origen y sin cabeceras de seguridad

- **Categoría OWASP:** A05 Security Misconfiguration
- **Severidad:** Alta
- **Archivos:** `packages/api/src/app.ts:16-17`
- **Descripción:** `cors()` sin opciones refleja cualquier origen (`Access-Control-Allow-Origin: *`), y no se establece ninguna cabecera de seguridad (HSTS, `X-Content-Type-Options`, `X-Frame-Options`, CSP, `Referrer-Policy`). Tampoco se configura `app.set('trust proxy', ...)` ni se desactiva `x-powered-by`.

  ```ts
  // app.ts:16-17
  app.use(cors())
  app.use(express.json())
  ```

- **Impacto:** Cualquier sitio web puede hacer peticiones a la API desde el navegador de la víctima usando el token que ésta tenga en `localStorage`. Al no haber CSP ni `X-Frame-Options`, la superficie para clickjacking y para explotar un eventual XSS es mayor. `express.json()` sin `limit` permite cuerpos de hasta 100 kb por petición.
- **Mitigación recomendada:** Configurar `cors({ origin: [lista blanca de dominios del front], credentials: true })`, añadir `helmet()` con una CSP adecuada, `app.disable('x-powered-by')`, `app.set('trust proxy', 1)` si va detrás de un proxy, y `express.json({ limit: '100kb' })`.

---

### H-15 — Sin validación de tipos en los cuerpos de las peticiones (errores 500 evitables)

- **Categoría OWASP:** A05 Security Misconfiguration / A04
- **Severidad:** Media
- **Archivos:** `packages/api/src/controllers/restaurant.controller.ts:10-18`, `dish.controller.ts:11-19`, `ingredient.controller.ts:11-16`, `services/dish.service.ts:103,118`, `services/ingredient.service.ts:87`, `services/restaurant.service.ts:105-119`
- **Descripción:** Los controladores copian `req.body.*` sin comprobar tipos. Las validaciones del servicio asumen que son strings o números (`props.name.trim()`, `props.price <= 0`, `PHONE_REGEX.test(props.phone)`), de modo que un `name: {}` o `price: "abc"` lanza un `TypeError` que termina en 500.

  ```ts
  // dish.service.ts:103,118
  if (props.price <= 0) { throw new InvalidPriceError() }
  ingredients: props.ingredients.map(i => validateDishIngredient(i)),
  // restaurant.service.ts:105
  if (!props.name || props.name.trim() === '') { throw new RestaurantNameRequiredError() }
  ```

- **Impacto:** Respuestas 500 ante entradas legítimas malformadas, ruido en logs y pérdida de la validación de negocio. Un `price: "1e10"` o `currentStock: NaN` pueden acabar almacenados como texto.
- **Mitigación recomendada:** Validar el esquema de entrada en el borde con `zod`, `joi` o un DTO tipado por endpoint (`z.object({...}).parse(req.body)`), devolviendo 400 con detalles. Añadir tests de controlador con cuerpos inválidos.

---

### H-16 — Dependencias con vulnerabilidades conocidas (`cors 2.8.6`, `body-parser 2.2.2`, `tar 6.2.1`, `node-gyp 8.4.1`)

- **Categoría OWASP:** A06 Vulnerable and Outdated Components
- **Severidad:** Alta
- **Archivos:** `packages/api/package.json:11-18`, `package-lock.json:6237-6239,5626-5628,10626-10628,8545-8547`
- **Descripción:** Versiones resueltas en el lockfile y su estado:

  | Paquete | Instalado | Observación |
  |---|---|---|
  | `cors` | **2.8.6** | La rama 2.8.x ha recibido correcciones posteriores de Denegación de Servicio por RegExp en el parsing de `Origin` (aviso de seguridad del proyecto, corregido en 2.8.5+ con actualizaciones hasta la 2.8.19, que es la que declara `@types/cors` en `package.json`). Está muy por detrás de la última. |
  | `body-parser` | **2.2.2** | Corrige CVE-2024-45590 (DoS con URL-encoded); conviene subir a la última 2.2.x porque existen avisos posteriores en la rama. |
  | `tar` | **6.2.1** | Dependencia de instalación de `node-gyp` (vía `sqlite3`). Vulnerable a creación/sobrescritura arbitraria de archivos al extraer (CVE-2025-64718), corregida en 6.2.2. |
  | `node-gyp` | **8.4.1** | Dependencia de instalación de `sqlite3`; rama antigua que arrastra `tar` 6.x, `make-fetch-happen` y `minimatch` 3.x. |
  | `express` | 5.2.1 | Correctiva reciente; sin CVE conocido abierto para esta versión. |
  | `jsonwebtoken` | 9.0.3 | Última publicada; sin CVE abierto. |
  | `bcrypt` | 6.0.0 | Última publicada. |
  | `dotenv` | 17.3.1 | Última publicada (aunque no se usa, ver H-01). |

  Estas observaciones se basan en las versiones del lockfile y en advisories públicos conocidos; **no se ejecutó `npm audit`** (shell no disponible), por lo que deben confirmarse con esa herramienta antes de priorizar.

- **Impacto:** `cors` y `body-parser` se ejecutan en **cada** petición y son superficie directa de DoS. `tar`/`node-gyp` son dependencias de instalación (mayor riesgo en CI) que han tenido vulnerabilidades de escritura de archivos.
- **Mitigación recomendada:** Ejecutar `npm audit` (no fue posible en esta auditoría) y `npm audit fix`, actualizar `cors` a ≥ 2.8.19, `body-parser`/`express` a la última, y considerar `better-sqlite3` o `node:sqlite` para eliminar `node-gyp`/`tar`. Activar Dependabot/Renovate y `npm audit` en CI.

---

### H-17 — `GET /restaurants/:id` (ruta privada) devuelve cualquier restaurante a cualquier usuario autenticado

- **Categoría OWASP:** A01 Broken Access Control
- **Severidad:** Media
- **Archivos:** `packages/api/src/routes/restaurant.routes.ts:16`, `controllers/restaurant.controller.ts:25-32`
- **Descripción:** La ruta solo exige `authenticate` y no filtra por `restaurantId` del usuario. Devuelve además `email` y `phone` de contacto y los nombres del propietario (`ownerFirstName`, `ownerLastName`), datos que **no** expone la ruta pública.

  ```ts
  // restaurant.routes.ts:16
  router.get('/:id', authenticate, restaurantController.getById)
  // restaurant.controller.ts:85-88  (toJSON incluye ownerFirstName / ownerLastName)
  ```

- **Impacto:** Cualquier usuario registrado puede consultar los datos del propietario de cualquier restaurante. Es una fuga de información de bajo a medio impacto (no credenciales), pero innecesaria.
- **Mitigación recomendada:** Restringir a `admin` o a usuarios cuyo `restaurantId` coincida con el id solicitado, y usar un DTO distinto para no empleados que omita los datos del propietario.

---

### H-18 — Diferencia de tiempo en el login según existencia del email (enumeración de usuarios)

- **Categoría OWASP:** A07 Identification & Authentication Failures
- **Severidad:** Media
- **Archivos:** `packages/api/src/contexts/employee/application/LoginUseCase.ts:29-38`
- **Descripción:** Si el empleado no existe se responde de inmediato; si existe, se ejecuta `bcrypt.compare` (decenas de milisegundos). La diferencia es medible remotamente y permite distinguir emails registrados.

  ```ts
  // LoginUseCase.ts:29-38
  const employee = await this.employeeRepository.findByEmail(dto.email)
  if (!employee) { throw new InvalidCredentialsError() }
  const isValid = await this.authService.comparePasswords(dto.passwordRaw, employee.passwordHash)
  ```

- **Impacto:** Enumeración de cuentas válidas, que facilita ataques dirigidos (y, junto con H-03, saber qué emails existen es medio camino para entrar).
- **Mitigación recomendada:** Ejecutar siempre una comparación bcrypt contra un hash fijo cuando el usuario no exista, y devolver el mismo error y latencia aproximada. Complementar con rate limiting (H-13).

---

### H-19 — Sin transacciones ni integridad en escrituras de varias filas

- **Categoría OWASP:** A08 Software & Data Integrity Failures
- **Severidad:** Media
- **Archivos:** `packages/api/src/repositories/order.repository.ts:44-56`, `dish.repository.ts:56-78`, `config/database.ts:89-172`
- **Descripción:** Los repositorios ejecutan varios `INSERT`/`DELETE` seguidos sin `BEGIN`/`COMMIT`. Además, el esquema se crea con `CREATE TABLE IF NOT EXISTS` concatenado y separado por `;` (`database.ts:167`), sin versionado ni checksum.

  ```ts
  // dish.repository.ts:71-77
  await this.db.run('DELETE FROM dish_ingredients WHERE dish_id = ?', [dish.id])
  for (const ingredient of dish.ingredients) {
      await this.db.run('INSERT INTO dish_ingredients (dish_id, ingredient_id, quantity) VALUES (?, ?, ?)', [...])
  }
  ```

- **Impacto:** Un fallo intermedio (caída, error de FK) deja pedidos sin ítems o platos sin ingredientes: datos parcialmente escritos e inconsistentes. No hay migraciones versionadas, por lo que evolucionar el esquema en producción es arriesgado.
- **Mitigación recomendada:** Envolver las escrituras múltiples en transacciones (`BEGIN` ... `COMMIT` con `ROLLBACK` en error) en los repositorios, y adoptar un sistema de migraciones versionadas (p. ej. `node-pg-migrate` adaptado, `umzug` o scripts numerados con checksum).

---

### H-20 — Sin registro de eventos de seguridad ni manejo de errores no capturados

- **Categoría OWASP:** A09 Security & Logging Failures
- **Severidad:** Media
- **Archivos:** `packages/api/src/server.ts:14-17`, `contexts/shared/infrastructure/http/errorHandler.ts:32`, `middlewares.ts:28-30`
- **Descripción:** No existe ningún logger: los errores 500 se devuelven como `Something went wrong` **sin registrar la causa**; el middleware de auth descarta la excepción (`catch {}`); no se registran logins fallidos, cambios de rol, creaciones de empleados ni intentos 403. Tampoco hay `process.on('unhandledRejection')` ni `uncaughtException`.

  ```ts
  // errorHandler.ts:32
  res.status(500).json({ error: 'InternalServerError', message: 'Something went wrong' })
  // middlewares.ts:28-30
  } catch { res.status(401).json({ error: 'Unauthorized: Invalid token' }) }
  ```

- **Impacto:** Imposible detectar o investigar intentos de fuerza bruta, accesos indebidos o fallos internos. En producción un 500 no deja rastro alguno.
- **Mitigación recomendada:** Introducir un logger estructurado (pino o winston) con niveles, registrar `err.stack` en el `errorHandler` sin filtrarlo al cliente, registrar eventos de seguridad (login ok/fallo, 401/403, creación de admin, cambios de estado de pedidos) con id de petición, y añadir manejadores de proceso que cierren la BD y salgan de forma controlada.

---

### H-21 — Sin protección frente a SSRF en la única entrada de tipo URL

- **Categoría OWASP:** A10 Server-Side Request Forgery
- **Severidad:** Baja
- **Archivos:** `packages/api/src/controllers/restaurant.controller.ts:17,72`
- **Descripción:** La API **no realiza ninguna petición HTTP saliente** (no hay `fetch`, `axios` ni `http.request` en `src/`), por lo que **no hay superficie SSRF activa**. El único dato con forma de URL es `logoUrl`, que se almacena y se devuelve sin fetch.
- **Impacto:** Nulo hoy. Se registra como riesgo latente: si en el futuro se añade una función que descargue o valide `logoUrl` desde el servidor (p. ej. para generar miniaturas), se convertirá en SSRF sin las salvaguardas adecuadas.
- **Mitigación recomendada:** Si se implementa alguna descarga, validar esquema `https`, resolver el host y rechazar rangos privados/loopback/link-local, limitar redirecciones y tamaño, y usar una lista blanca de dominios. Mantener la validación de `logoUrl` recomendada en H-10.

---

### H-22 — `express.json()` sin límite de tamaño y sin manejo de JSON malformado

- **Categoría OWASP:** A05 Security Misconfiguration
- **Severidad:** Baja
- **Archivos:** `packages/api/src/app.ts:17`
- **Descripción:** Se usa el valor por defecto (100 kb), que es razonable, pero no se trata el `SyntaxError` que lanza body-parser ante JSON inválido: llega al `errorHandler`, no es `AppError` y se responde 500 en lugar de 400.
- **Impacto:** Respuestas engañosas y ruido; consumo de memoria acotado por el límite por defecto.
- **Mitigación recomendada:** Detectar `err.type === 'entity.parse.failed'` en el `errorHandler` y devolver 400; fijar explícitamente `express.json({ limit: '100kb' })`.

---

### H-23 — `limit`/`offset` de `GET /employees` aceptan valores arbitrarios

- **Categoría OWASP:** A05 Security Misconfiguration
- **Severidad:** Baja
- **Archivos:** `packages/api/src/controllers/EmployeeController.ts:38-40`
- **Descripción:** `parseInt(req.query.limit) || 10` acepta `limit=1000000` o `limit=-1`; `role` no se valida.

  ```ts
  // EmployeeController.ts:38-39
  const limit = parseInt(req.query.limit as string) || 10
  const offset = parseInt(req.query.offset as string) || 0
  ```

- **Impacto:** Solo afecta a `admin`, por lo que el riesgo es bajo (volcado masivo accidental, offsets negativos). Los valores se pasan como parámetros, así que no hay inyección SQL.
- **Mitigación recomendada:** Acotar `limit` a un máximo (p. ej. 100), exigir `offset >= 0` y validar `role` contra `VALID_ROLES`.

---

### H-24 — Ruta pública de platos no verifica que el restaurante exista

- **Categoría OWASP:** A04 Insecure Design
- **Severidad:** Baja
- **Archivos:** `packages/api/src/routes/dish.public.routes.ts:13`, `controllers/dish.controller.ts:72-80`
- **Descripción:** `GET /public/restaurants/:restaurantId/dishes` devuelve `[]` con 200 para un `restaurantId` inexistente, mientras que la ruta pública de restaurantes sí devuelve 404 (`RestaurantNotFoundError`). Inconsistencia menor en la API pública.
- **Impacto:** Bajo; confusión de clientes y imposibilidad de distinguir "restaurante sin platos" de "restaurante inexistente".
- **Mitigación recomendada:** Comprobar la existencia del restaurante antes de listar platos y devolver 404 si no existe, igual que en `restaurant.public.routes.ts`.

---

## 3. Tabla resumen de hallazgos

| ID | Título | OWASP | Severidad |
|---|---|---|---|
| H-01 | Secreto JWT hardcodeado con valor por defecto | A02 | Crítica |
| H-02 | Sin autorización por recurso (multi-tenant roto) | A01 | Crítica |
| H-03 | Contraseñas débiles y públicas creadas por el seed | A07 | Crítica |
| H-04 | IDOR en `GET /orders/:id` | A01 | Alta |
| H-05 | Cualquier rol cambia el estado de ítems de cualquier pedido | A01 | Alta |
| H-06 | `POST /orders` sin validar restaurante ni platos | A01/A04 | Alta |
| H-07 | Sin políticas de contraseña | A07 | Alta |
| H-08 | JWT sin revocación, 8 h de vida y sin `issuer`/`audience`/`algorithms` | A02/A07 | Alta |
| H-13 | Sin rate limiting ni bloqueo de cuentas | A05/A07 | Alta |
| H-14 | CORS abierto a cualquier origen y sin cabeceras de seguridad | A05 | Alta |
| H-16 | Dependencias con vulnerabilidades conocidas | A06 | Alta |
| H-09 | Mensajes de error que reflejan entrada del usuario | A03 | Media |
| H-10 | `logoUrl` sin validar esquema ni dominio | A03/A10 | Media |
| H-11 | Registro público sin anti-abuso; enumeración de emails | A04 | Media |
| H-12 | `POST /orders` con cantidades arbitrarias (amplificación) | A04 | Media |
| H-15 | Sin validación de tipos en los cuerpos | A05/A04 | Media |
| H-17 | `GET /restaurants/:id` filtra datos del propietario | A01 | Media |
| H-18 | Diferencia de tiempo en el login (enumeración) | A07 | Media |
| H-19 | Sin transacciones ni migraciones versionadas | A08 | Media |
| H-20 | Sin registro de eventos de seguridad ni de errores 500 | A09 | Media |
| H-21 | Riesgo SSRF latente en `logoUrl` (sin superficie activa) | A10 | Baja |
| H-22 | `express.json()` sin límite explícito; JSON malformado → 500 | A05 | Baja |
| H-23 | `limit`/`offset` de `GET /employees` sin acotar | A05 | Baja |
| H-24 | Ruta pública de platos no verifica que el restaurante exista | A04 | Baja |

---

## 4. Controles existentes que están bien hechos

- **Consultas SQL parametrizadas en todos los repositorios.** Todas las consultas de `restaurant.repository.ts`, `ingredient.repository.ts`, `dish.repository.ts`, `order.repository.ts` y `SqliteEmployeeRepository.ts` usan placeholders `?` con los valores en un array aparte; no hay concatenación de entrada del usuario en el SQL. Incluso `findAll` de empleados construye la consulta dinámicamente pero añade solo `?` (`SqliteEmployeeRepository.ts:30-36`). **No se ha encontrado ninguna inyección SQL.**
- **Hashing de contraseñas con bcrypt** (coste 10) en `BcryptAuthService.ts:9-11`; las contraseñas en claro nunca se almacenan y los controladores de empleados **no devuelven `passwordHash`** en las respuestas (`EmployeeController.ts:23-30,43-50,62-69`).
- **Separación de responsabilidades entre autenticación y autorización** (`authenticate` + `authorize(roles)`) aplicada de forma sistemática: todas las rutas privadas tienen `authenticate` y casi todas un `authorize` explícito. Los roles se validan con un value object contra una lista cerrada (`Role.ts`), el registro público fuerza `role: 'cliente'` y no existe ningún endpoint que permita cambiar el propio rol.
- **Mensaje de error uniforme en el login** (`InvalidCredentialsError`, mismo error para email inexistente y contraseña incorrecta) y estado 401 correcto, lo que evita la enumeración directa de cuentas por mensaje.
- **Errores de dominio tipados** (`AppError` y subclases) con un `errorHandler` central que oculta los detalles internos en los 500 (`errorHandler.ts:32`) y mapea códigos de estado de forma declarativa.
- **Validación de datos de negocio en el dominio:** `Email` con regex, `PHONE_REGEX`, `normalizeDishCategory`, `normalizeIngredientUnit`, `normalizeOrderStatus`, `validateDishIngredient`, precio > 0, stock ≥ 0, nombres obligatorios. Los enums se normalizan en minúsculas antes de compararse.
- **Claves foráneas activas** (`PRAGMA foreign_keys = ON` en `database.ts:31`) con `ON DELETE CASCADE` en `dish_ingredients` y `order_items`, lo que evita filas huérfanas y, en la práctica, impide crear empleados con un `restaurantId` inexistente.
- **IDs generados en el servidor con `randomUUID()`** (criptográficamente seguro) en lugar de confiar en ids del cliente.
- **El `clientId` del pedido se toma del token** (`order.controller.ts:10-11`), no del body, evitando suplantación de cliente en la creación de pedidos. `GET /orders/mine` también deriva el id del token.
- **La rama no-admin de `GET /restaurants` filtra por el `restaurantId` del token** (`restaurant.controller.ts:36-48`): es el único lugar donde existe un control de pertenencia y puede servir como patrón a replicar.
- **`.gitignore` excluye `.env`, `*.db` y `*.log`**, por lo que ni la BD local ni eventuales secretos de entorno están versionados.
- **Separación explícita entre rutas públicas y privadas** (`*.public.routes.ts`), con una superficie pública mínima (listado de restaurantes y platos disponibles) que no expone datos sensibles.
- **Tests de repositorios con SQLite en memoria** (`NODE_ENV=test` → `:memory:`), lo que facilita añadir tests de autorización negativos en el futuro.
