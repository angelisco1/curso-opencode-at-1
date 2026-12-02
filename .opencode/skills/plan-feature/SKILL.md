---
name: plan-feature
description: crea un plan accionable en Markdown dentro de plans/. Usala cuando tengas que planificar una nueva funcionalidad o la corrección de un bug.
---

# Planificar una funcionalidad o un bug

Crea un plan de implementación; no implementes la funcionalidad ni el arreglo durante esta skill.

## Flujo de trabajo

1. **Entiende la petición.** Determina si es una funcionalidad o un bug, el resultado esperado y el número de issue.
   - Si falta información imprescindible para definir el objetivo o el número de issue, pregunta antes de crear el archivo.
   - Si una duda no impide planificar, no bloquees el trabajo: regístrala en `Dudas abiertas` y explicita cualquier supuesto en `Decisiones tomadas`.
2. **Investiga el contexto mínimo necesario.** Lee las instrucciones del repositorio, la documentación relacionada y el código y las pruebas afectados. Para un bug, localiza la causa probable y cómo reproducirlo; para una funcionalidad, identifica el flujo actual y los puntos de extensión.
   - No afirmes como hecho algo que no hayas comprobado.
   - Respeta la arquitectura, las convenciones y los comandos de verificación existentes.
   - Limítate a proponer los cambios necesarios; no amplíes el alcance con refactorizaciones ajenas.
3. **Lee la plantilla** `assets/template.md` y úsala como estructura obligatoria del plan.
4. **Genera el nombre y la ruta.** Crea `plans/` en la raíz del proyecto si no existe y guarda el plan como:

   ```text
   plans/<fecha>-<num_issue>-<breve_descripcion>.md
   ```

   - `<fecha>`: fecha local actual en formato `YYYY-MM-DD`; obténla con `date +%F`.
   - `<num_issue>`: identificador numérico de la issue, sin `#` ni otros prefijos.
   - `<breve_descripcion>`: entre 2 y 5 palabras en minúsculas y kebab-case, sin acentos ni caracteres especiales.
   - Ejemplo: `plans/2026-11-26-123-validar-categoria-duplicada.md`.
   - No sobrescribas un plan existente sin confirmación.
5. **Redacta el plan en español** sustituyendo todos los placeholders de la plantilla:
   - Completa los metadatos y mantén un objetivo concreto y verificable.
   - Delimita explícitamente qué entra y qué queda fuera del alcance.
   - Incluye en el contexto inicial el comportamiento actual, el esperado, la causa conocida o probable de un bug, los archivos y símbolos relevantes, las pruebas existentes y las restricciones técnicas.
   - Descompón el trabajo en tareas secuenciales de **5 a 10 minutos cada una**. Divide cualquier tarea que pueda superar ese tiempo.
   - Cada tarea debe tener un checkbox e incluir obligatoriamente **Código** y **Test**: archivos concretos, cambio a realizar, caso de prueba asociado y comando de verificación. No crees tareas aisladas de exploración, documentación o ejecución de pruebas.
   - En las pruebas, cubre el caso principal y los errores, límites o regresiones relevantes. Para un bug, incluye una prueba que reproduzca el fallo antes del arreglo y pase después.
   - Escribe criterios de aceptación observables y comprobables, cada uno con su checkbox. Incluye la verificación completa pertinente y la ausencia de regresiones.
   - Registra las decisiones que tomes por tu cuenta junto con su justificación. No las ocultes como requisitos del usuario.
   - Deja todos los checkboxes sin marcar en un plan nuevo.
6. **Verifica el resultado.** Vuelve a leer el archivo y comprueba que:
   - El nombre y la ubicación cumplen el formato indicado.
   - No quedan placeholders sin sustituir ni secciones obligatorias vacías.
   - Todas las tareas duran entre 5 y 10 minutos e incluyen código y test.
   - Las tareas y los criterios de aceptación usan checkboxes.
   - El plan permite ejecutar y validar el trabajo sin depender de contexto no documentado.
7. **Responde de forma concisa** con la ruta del plan y, si las hay, las dudas que requieran atención del usuario.
