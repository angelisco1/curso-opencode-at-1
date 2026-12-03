# Informe de auditoría de accesibilidad WCAG 2.1 AA — web-admin

**Alcance:** `packages/web-admin` y `packages/web-shared` (componentes login/register y estilos base consumidos por web-admin).  
**Fecha:** 3 de diciembre de 2026.  
**Metodología:** Revisión estática de plantillas HTML, CSS y TypeScript contra las pautas WCAG 2.1 nivel AA. Cálculo manual de ratios de contraste según algoritmo de luminancia relativa WCAG.

---

## 1. Resumen ejecutivo

| Severidad | Nivel A | Nivel AA | Total |
|-----------|---------|----------|-------|
| Crítica   | 4       | 0        | **4** |
| Alta      | 1       | 3        | **4** |
| Media     | 4       | 3        | **7** |
| Baja      | 1       | 1        | **2** |
| **Total** | **10**  | **7**    | **17** |

**17 problemas** identificados. La gran mayoría afectan a usuarios de teclado, lectores de pantalla y personas con baja visión o daltonismo.

---

## 2. Hallazgos detallados

---

### AC-01 — Indicador de foco eliminado globalmente en botones

| | |
|---|---|
| **Criterio** | 2.4.7 Focus Visible (AA) |
| **Severidad** | Crítica |
| **Archivos** | `packages/web-admin/src/styles.css:58` y `packages/web-shared/src/lib/styles/base.css:58` |

```css
button {
  font-family: inherit;
  cursor: pointer;
  border: none;
  outline: none;  /* ← elimina el anillo de foco nativo */
  font-size: inherit;
}
```

**Descripción:** Se establece `outline: none` sobre todos los `<button>` del documento. No se define ningún estilo `:focus-visible` alternativo en ningún archivo CSS. Los usuarios de teclado no pueden ver qué botón tiene el foco.

**Impacto:** Usuarios de teclado y lectores de pantalla pierden completamente la referencia visual de qué elemento está activo. Imposible navegar la aplicación usando solo el teclado de forma usable.

**Recomendación:** Eliminar `outline: none` o sustituirlo por un estilo `:focus-visible` visible (p. ej. `box-shadow: 0 0 0 3px var(--green-glow); outline: 2px solid var(--green-light)`).

---

### AC-02 — Elementos `<div>` usados como controles interactivos (dish-form)

| | |
|---|---|
| **Criterio** | 2.1.1 Keyboard (A), 4.1.2 Name, Role, Value (A) |
| **Severidad** | Crítica |
| **Archivos** | `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html:74, 81-82` |

```html
<!-- Línea 74: "botón" añadir ingrediente como div -->
<div class="btn btn-secondary btn-sm" (click)="addIngredient()">
  <lucide-icon name="plus" [size]="14"></lucide-icon>
</div>

<!-- Líneas 81-82: Cancelar y Guardar como divs -->
<div class="btn btn-secondary" [routerLink]="listUrl">Cancelar</div>
<div class="btn btn-primary" (click)="onSubmit()">Guardar</div>
```

**Descripción:** Tres elementos `<div>` actúan como botones y enlaces. No son focusables con Tab, no se activan con Enter/Espacio, y su rol ARIA es `generic` (no `button` ni `link`).

**Impacto:** Usuarios de teclado no pueden añadir ingredientes ni enviar el formulario de creación/edición de platos.

**Recomendación:** Sustituir los `<div>` por `<button>` o `<a>` nativos según corresponda.

---

### AC-03 — Chip de eliminar ingrediente no es accesible por teclado

| | |
|---|---|
| **Criterio** | 2.1.1 Keyboard (A), 4.1.2 Name, Role, Value (A) |
| **Severidad** | Crítica |
| **Archivos** | `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html:58-59` |

```html
<div class="chip-remove" (click)="removeIngredient(ing.ingredientId)">
  <lucide-icon name="trash-2" [size]="12"></lucide-icon>
</div>
```

**Descripción:** `<div>` con handler de click, sin `role="button"`, `tabindex`, ni `aria-label`. No es focusable ni activable por teclado.

**Impacto:** Imposible eliminar ingredientes del plato usando teclado.

**Recomendación:** Usar `<button type="button" aria-label="Eliminar ingrediente X">`.

---

### AC-04 — Botón de logout sin nombre accesible

| | |
|---|---|
| **Criterio** | 4.1.2 Name, Role, Value (A) |
| **Severidad** | Crítica |
| **Archivos** | `packages/web-admin/src/app/core/layout/shell.component.html:75-77` |

```html
<button class="btn-logout" (click)="authService.logout()">
  <lucide-icon name="log-out" [size]="16"></lucide-icon>
</button>
```

**Descripción:** El botón solo contiene un icono SVG (`lucide-icon`). No tiene `aria-label`, `title` ni contenido textual. Un lector de pantalla anunciará «botón» sin indicar su propósito.

**Impacto:** Usuarios de lectores de pantalla no pueden identificar la función del botón de cierre de sesión.

**Recomendación:** Añadir `aria-label="Cerrar sesión"` al `<button>`.

---

### AC-05 — Mensajes de error de formulario no se anuncian a lectores de pantalla

| | |
|---|---|
| **Criterio** | 4.1.3 Status Messages (AA) |
| **Severidad** | Alta |
| **Archivos** | Todos los formularios: `login.component.html:10`, `register.component.html:10`, `employee-form.component.html:12`, `dish-form.component.html:12`, `ingredient-form.component.html:12`, `restaurant-form.component.html:12` y las listas. |

```html
<div class="alert-error">{{ error() }}</div>
```

**Descripción:** Los contenedores de error carecen de `role="alert"` o `aria-live="assertive"`. Cuando el error aparece dinámicamente tras un submit, el lector de pantalla no lo anuncia.

**Impacto:** Usuarios de lectores de pantalla no saben que ocurrió un error tras enviar un formulario.

**Recomendación:** Añadir `role="alert"` (o `aria-live="assertive"`) a cada contenedor `.alert-error`.

---

### AC-06 — Falta `aria-expanded` en toggle de restaurante (sidebar)

| | |
|---|---|
| **Criterio** | 4.1.2 Name, Role, Value (A) |
| **Severidad** | Alta |
| **Archivos** | `packages/web-admin/src/app/core/layout/shell.component.html:20-24` |

```html
<button class="nav-item restaurant-toggle"
        [class.active]="expandedRestaurantId() === r.id"
        (click)="toggleRestaurant(r.id)">
```

**Descripción:** El botón expande/colapsa un submenú pero no comunica su estado con `aria-expanded`.

**Impacto:** Usuarios de lectores de pantalla no saben si el submenú de un restaurante está desplegado o no.

**Recomendación:** Añadir `[attr.aria-expanded]="expandedRestaurantId() === r.id"`.

---

### AC-07 — Botones de icono sin nombre accesible (editar, eliminar)

| | |
|---|---|
| **Criterio** | 4.1.2 Name, Role, Value (A), 1.1.1 Non-text Content (A) |
| **Severidad** | Alta |
| **Archivos** | `dish-list.component.html:51-56`, `ingredient-list.component.html:42-47` |

```html
<a [routerLink]="[d.id, 'edit']" class="btn btn-secondary btn-sm">
  <lucide-icon name="edit" [size]="14"></lucide-icon>
</a>
<button class="btn btn-danger btn-sm" (click)="onDelete(d.id)">
  <lucide-icon name="trash-2" [size]="14"></lucide-icon>
</button>
```

**Descripción:** Enlaces y botones que contienen únicamente un icono SVG sin texto visible, `aria-label` ni `title`. Se anuncian como «botón» / «enlace» sin propósito.

**Impacto:** Usuarios de lectores de pantalla no pueden distinguir entre «Editar» y «Eliminar».

**Recomendación:** Añadir `aria-label="Editar plato"` / `aria-label="Eliminar plato"` respectivamente, u ocultar el icono con `aria-hidden="true"` y proveer texto visible o `aria-label`.

---

### AC-08 — Toggle de disponibilidad sin nombre accesible ni rol

| | |
|---|---|
| **Criterio** | 4.1.2 Name, Role, Value (A) |
| **Severidad** | Alta |
| **Archivos** | `dish-list.component.html:45-47` |

```html
<button class="toggle-btn" [class.active]="d.available"
        (click)="onToggleAvailable(d.id, d)">
  <span class="toggle-dot"></span>
</button>
```

**Descripción:** Botón visual tipo toggle/switch sin `role="switch"`, `aria-checked`, ni `aria-label`. No indica qué plato modifica ni su estado.

**Impacto:** Lectores de pantalla anuncian solo «botón» sin contexto de funcionalidad ni estado.

**Recomendación:** `role="switch"` con `[attr.aria-checked]="d.available"` y `aria-label="Disponibilidad de {{ d.name }}"`.

---

### AC-09 — Contraste insuficiente de texto `--text-muted` en múltiples fondos

| | |
|---|---|
| **Criterio** | 1.4.3 Contrast Minimum (AA) |
| **Severidad** | Media |
| **Archivos** | `styles.css:13` (`--text-muted: #5c6378`); usado en: `styles.css:215` (`.empty-state`), `dashboard.component.css:7` (`.subtitle`), `restaurant-dashboard.component.css:7`, `shell.component.css:80` (`.nav-section-label`), `shell.component.css:142` (`.nav-loading/.nav-empty`), `shell.component.css:206` (`.user-role`), `login.component.css:35`, `register.component.css:29`, `dish-list.component.css:18` (`.dish-desc`), `restaurant-dashboard.component.css:44` (`.dash-card p`), `dashboard.component.css:44` (`.dash-card p`). |

| Combinación | Ratio | Mínimo exigido | Resultado |
|---|---|---|---|
| `#5c6378` sobre `#1a1e2b` (bg-card) | **2.88 : 1** | 4.5:1 | ❌ FAIL |
| `#5c6378` sobre `#141720` (bg-secondary) | **3.04 : 1** | 4.5:1 | ❌ FAIL |
| `#5c6378` sobre `#0c0e14` (bg-primary) | **3.24 : 1** | 4.5:1 | ❌ FAIL |
| `#5c6378` sobre `#1e2231` (bg-input) | **2.72 : 1** | 4.5:1 | ❌ FAIL |

**Impacto:** Textos como subtítulos, etiquetas de sección de navegación, estados vacíos, descripciones de platos y roles de usuario son ilegibles para personas con baja visión.

**Recomendación:** Aclarar `--text-muted` a un valor que alcance al menos 4.5:1 sobre el fondo más oscuro usado (bg-primary). Un valor como `#7a8194` alcanzaría ≈4.7:1.

---

### AC-10 — Contraste insuficiente en `.alert-error` sobre tarjeta

| | |
|---|---|
| **Criterio** | 1.4.3 Contrast Minimum (AA) |
| **Severidad** | Media |
| **Archivos** | `styles.css:222-228` |

```css
.alert-error {
  background: var(--red-glow);     /* rgba(239,68,68,0.15) */
  color: var(--red);               /* #ef4444 */
}
```

| Combinación | Ratio | Mínimo | Resultado |
|---|---|---|---|
| `#ef4444` sobre fondo efectivo `~rgb(58,36,47)` (card + red glow) | **≈3.97 : 1** | 4.5:1 | ❌ FAIL |

**Impacto:** Los mensajes de error dentro de tarjetas (la mayoría de los formularios) tienen texto con contraste insuficiente.

**Recomendación:** Oscurecer el fondo del alert-error o aclarar el texto (p. ej. texto blanco o un rojo más claro como `#f87171`).

---

### AC-11 — Contraste insuficiente texto blanco sobre botón rojo

| | |
|---|---|
| **Criterio** | 1.4.3 Contrast Minimum (AA) |
| **Severidad** | Media |
| **Archivos** | `styles.css:100-103` |

```css
.btn-danger {
  background: var(--red);   /* #ef4444 */
  color: white;             /* #ffffff */
}
```

| Combinación | Ratio | Mínimo | Resultado |
|---|---|---|---|
| `#ffffff` sobre `#ef4444` | **3.77 : 1** | 4.5:1 | ❌ FAIL |

**Impacto:** El texto de los botones «Eliminar» es difícil de leer para personas con baja visión.

**Recomendación:** Usar un rojo más oscuro (p. ej. `#b91c1c`) que ofrezca ≥4.5:1 con texto blanco, o cambiar texto a negro.

---

### AC-12 — Jerarquía de encabezados salta de h1 a h3

| | |
|---|---|
| **Criterio** | 1.3.1 Info and Relationships (A) |
| **Severidad** | Media |
| **Archivos** | `dashboard.component.html:2,8`, `restaurant-dashboard.component.html:2,8-10,13,16,19` |

```html
<!-- dashboard.component.html -->
<h1>Bienvenido, ...</h1>
<!-- ... -->
<h3>Restaurantes</h3>   <!-- ← salta h2 -->
```

**Descripción:** Ambos dashboards usan `<h3>` como subtítulos de las tarjetas sin un `<h2>` intermedio.

**Impacto:** Usuarios de lectores de pantalla que navegan por encabezados encuentran una jerarquía rota que dificulta la comprensión de la estructura.

**Recomendación:** Cambiar los `<h3>` a `<h2>`.

---

### AC-13 — Sin enlace de «saltar al contenido»

| | |
|---|---|
| **Criterio** | 2.4.1 Bypass Blocks (A) |
| **Severidad** | Media |
| **Archivos** | `shell.component.html`, `app.component.ts` |

**Descripción:** No existe un enlace de «skip navigation» como primer elemento focusable que permita saltar la barra lateral y acceder directamente al contenido principal.

**Impacto:** Usuarios de teclado deben tabular por todos los elementos de la barra lateral en cada cambio de página.

**Recomendación:** Añadir un enlace visible solo al foco (`position: absolute; left: -9999px; &:focus { left: 0 }`) como primer hijo del `<body>` apuntando al `<main>`.

---

### AC-14 — Tablas sin `<caption>`

| | |
|---|---|
| **Criterio** | 1.3.1 Info and Relationships (A) |
| **Severidad** | Media |
| **Archivos** | `employee-list.component.html:21-38`, `dish-list.component.html:21-62`, `ingredient-list.component.html:21-53`, `restaurant-list.component.html:21-58` |

**Descripción:** Las cuatro tablas de listados carecen de elemento `<caption>` que identifique su contenido.

**Impacto:** Lectores de pantalla no pueden anunciar el propósito de la tabla antes de leer sus celdas.

**Recomendación:** Añadir `<caption class="sr-only">Lista de empleados</caption>` (o equivalente) a cada tabla.

---

### AC-15 — Estados de carga sin alternativa textual ni live region

| | |
|---|---|
| **Criterio** | 4.1.3 Status Messages (AA) |
| **Severidad** | Media |
| **Archivos** | `styles.css:231-246` (`.spinner`), `employee-list.component.html:11`, `dish-list.component.html:11`, `ingredient-list.component.html:11`, `restaurant-list.component.html:11`, `shell.component.html:53` |

```html
<div class="spinner"></div>
```

**Descripción:** El spinner es un pseudo-elemento CSS vacío sin texto, `role="status"`, `aria-label` ni `aria-live`. Los lectores de pantalla no anuncian que la aplicación está cargando datos.

**Impacto:** Usuarios de lectores de pantalla perciben la pantalla «congelada» sin saber que hay una operación en curso.

**Recomendación:** Envolver el spinner en `<div role="status" aria-label="Cargando datos">` o añadir `aria-busy="true"` al contenedor.

---

### AC-16 — Título de página no refleja la vista actual

| | |
|---|---|
| **Criterio** | 2.4.2 Page Titled (A) |
| **Severidad** | Media |
| **Archivos** | `packages/web-admin/src/index.html:8` |

```html
<title>RestTek</title>
```

**Descripción:** El `<title>` es estático y no cambia al navegar entre vistas (SPA Angular). No usa `Title` service de Angular.

**Impacto:** Usuarios de lectores de pantalla no pueden identificar en qué sección están al cambiar de vista.

**Recomendación:** Usar el `Title` service de Angular (`this.title.setTitle(...)`) en cada componente o un `TitleStrategy` global.

---

### AC-17 — Color como único medio para indicar estado

| | |
|---|---|
| **Criterio** | 1.4.1 Use of Color (A) |
| **Severidad** | Baja |
| **Archivos** | `dish-list.component.html:45-47` (toggle), `ingredient-list.component.css:11-19` (`.stock-ok`/`.stock-zero`) |

```css
.stock-ok   { color: var(--green-light); }  /* solo color verde */
.stock-zero { color: var(--red); }          /* solo color rojo */
```

**Descripción:** La disponibilidad de un plato y el nivel de stock se comunican solo mediante color (verde/rojo), sin texto o icono adicional que diferencie los estados.

**Impacto:** Personas con daltonismo o monocromía no pueden distinguir estados activos/inactivos o stock positivo/cero.

**Recomendación:** Añadir indicadores textuales («Disponible»/«No disponible», «Sin stock») o iconos junto al color.

---

### AC-18 — Contraste de texto placeholder insuficiente

| | |
|---|---|
| **Criterio** | 1.4.3 Contrast Minimum (AA) |
| **Severidad** | Baja |
| **Archivos** | `styles.css:141-143` |

```css
.form-control::placeholder {
  color: var(--text-muted);  /* #5c6378 */
}
```

| Combinación | Ratio | Mínimo | Resultado |
|---|---|---|---|
| `#5c6378` sobre `#1e2231` (bg-input) | **2.72 : 1** | 4.5:1 | ❌ FAIL |

**Descripción:** El texto placeholder de todos los inputs tiene contraste insuficiente. Aunque los placeholders son texto suplementario, muchas WCAG interpretations los incluyen en el requisito de contraste.

**Impacto:** Personas con baja visión pueden no ver las pistas de formato de los campos.

**Recomendación:** Aclarar el color del placeholder a al menos `#7a8194`.

---

### AC-19 — Atributo `alt=""` en logos de restaurantes

| | |
|---|---|
| **Criterio** | 1.1.1 Non-text Content (A) |
| **Severidad** | Baja |
| **Archivos** | `restaurant-list.component.html:38` |

```html
<img [src]="r.logoUrl" alt="" class="restaurant-logo" />
```

**Descripción:** El logo del restaurante se marca como decorativo (`alt=""`), pero un logo es contenido informativo que identifica visualmente al restaurante.

**Impacto:** Usuarios de lectores de pantalla no reciben información del logo, perdiendo un elemento de identificación.

**Recomendación:** Usar `alt="Logo de {{ r.name }}"` para los logos.

---

## 3. Tabla resumen final

| ID | Título | Criterio WCAG | Nivel | Severidad |
|----|--------|---------------|-------|-----------|
| AC-01 | Focus visible eliminado en botones | 2.4.7 | AA | Crítica |
| AC-02 | Divs como controles interactivos (dish-form) | 2.1.1, 4.1.2 | A | Crítica |
| AC-03 | Chip eliminar ingrediente no focusable | 2.1.1, 4.1.2 | A | Crítica |
| AC-04 | Botón logout sin nombre accesible | 4.1.2 | A | Crítica |
| AC-05 | Errores de formulario no anunciados | 4.1.3 | AA | Alta |
| AC-06 | Falta aria-expanded en toggle sidebar | 4.1.2 | A | Alta |
| AC-07 | Botones de icono sin nombre accesible | 4.1.2, 1.1.1 | A | Alta |
| AC-08 | Toggle disponibilidad sin rol/nombre | 4.1.2 | A | Alta |
| AC-09 | Contraste --text-muted insuficiente | 1.4.3 | AA | Media |
| AC-10 | Contraste alert-error sobre card | 1.4.3 | AA | Media |
| AC-11 | Contraste btn-danger blanco/rojo | 1.4.3 | AA | Media |
| AC-12 | Jerarquía h1→h3 sin h2 | 1.3.1 | A | Media |
| AC-13 | Sin enlace «saltar al contenido» | 2.4.1 | A | Media |
| AC-14 | Tablas sin `<caption>` | 1.3.1 | A | Media |
| AC-15 | Spinner sin texto ni live region | 4.1.3 | AA | Media |
| AC-16 | Título de página estático | 2.4.2 | A | Media |
| AC-17 | Color como único indicador de estado | 1.4.1 | A | Baja |
| AC-18 | Contraste de placeholder insuficiente | 1.4.3 | AA | Baja |
| AC-19 | alt="" en logos de restaurantes | 1.1.1 | A | Baja |

---

## 4. Aspectos ya correctos

| Aspecto | Detalle |
|---------|---------|
| **Idioma del documento** | `<html lang="es">` declarado correctamente en `index.html:2`. |
| **Etiqueta `<title>`** | Presente y descriptiva (`RestTek`), aunque estática (ver AC-16). |
| **Meta viewport** | `<meta name="viewport" content="width=device-width, initial-scale=1">` presente. |
| **Asociación label-input** | Los formularios de empleado, ingrediente y restaurante usan `<label for="...">` vinculado al `id` del input. Login y register también lo hacen correctamente. |
| **Uso de `<main>` y `<nav>`** | Elementos semánticos HTML5 correctamente empleados en `shell.component.html`. |
| **Contraste texto principal** | `--text-primary: #e8eaf0` sobre `--bg-primary: #0c0e14` = **≈18.2:1** ✓ |
| **Contraste texto secundario** | `--text-secondary: #8b92a8` sobre `--bg-card: #1a1e2b` = **≈5.67:1** ✓ |
| **Contraste verde sobre oscuro** | `--green-light: #4ade80` sobre `--bg-card: #1a1e2b` = **≈9.94:1** ✓ |
| **Contraste botón primario** | `#22c55e` sobre `#0c0e14` = **≈8.39:1** ✓ |
| **Focus en inputs** | `.form-control:focus` aplica borde verde y glow (visualmente perceptible), aunque falta `:focus-visible`. |
| **Autocompletado** | Los campos de login y register usan `autocomplete="email"`, `autocomplete="current-password"`, etc. |
| **Navegación semántica** | Los enlaces del sidebar usan `routerLinkActive="active"` que aplica una clase visual distinguishable. |

---

*Fin del informe.*
