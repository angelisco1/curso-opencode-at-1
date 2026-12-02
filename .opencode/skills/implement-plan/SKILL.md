---
name: implement-plan
description: implementar un plan de Markdown. Usala cuando te pidan implementar un plan, tarea a tarea, con TDD estricto, commits por tarea y validación de todos los criterios de aceptación.
---

# Implementar un plan

Implementa exclusivamente el plan que indique el usuario. No te limites a explicar cómo hacerlo: crea la rama, escribe el código y las pruebas, actualiza el plan y crea los commits correspondientes.

## Entrada y preparación

1. Identifica la ruta del plan a partir de la petición del usuario. Si no la ha indicado o hay varias coincidencias y no se puede determinar con certeza, pregúntala antes de modificar nada.
2. Lee el plan completo, los `AGENTS.md` aplicables y las instrucciones del repositorio. Comprueba que el archivo existe y que contiene tareas y criterios de aceptación; no inventes ni amplíes su alcance.
3. Antes de crear la rama, revisa `git status --short`. No descartes, sobrescribas ni mezcles cambios del usuario:
   - Si hay cambios ajenos al plan, detente y pide instrucciones.
   - El plan puede estar modificado o sin versionar; consérvalo e inclúyelo en el primer commit de trabajo.
4. Si el plan tiene un campo `estado`, cámbialo a `en_progreso` al empezar y a `completado` únicamente cuando se hayan verificado todos los criterios.

## Rama obligatoria

Deriva el nombre de la rama del nombre del archivo del plan, sin ruta ni extensión `.md`, eliminando únicamente el prefijo de fecha `YYYY-MM-DD-`.

```text
plans/2026-11-26-1-login-registro-jwt.md
→ rama: 1-login-registro-jwt
```

No añadas prefijos como `feature/` ni cambies el resto del nombre. Valida el resultado con `git check-ref-format --branch`.

Antes de implementar, crea la rama siguiendo estas reglas, usando referencias locales y, solo si no existe la local, su equivalente `origin/` ya disponible. No hagas `fetch`, `pull` ni `push` automáticamente:

1. Si ya existe la rama de destino, no la resetees ni la reutilices sin confirmación: detente y pregunta cómo continuar.
2. Si existe `development`, crea la rama del plan directamente desde ella.
3. Si no existe `development`:
   - Busca primero `main` y, si no existe, `master`.
   - Si ninguna existe, detente e informa del bloqueo.
   - Crea `development` desde la rama encontrada y después crea la rama del plan desde `development`.
4. Comprueba con `git branch --show-current` que has quedado en la rama correcta antes de tocar código o tests.

Usa `git switch -c` para las creaciones. Conserva el plan sin versionar durante los cambios de rama y no uses `git reset`, `git rebase`, `git stash` ni opciones destructivas para resolver el estado del trabajo.

## TDD estricto por tarea

Trabaja en una única tarea cada vez y respeta su orden. No implementes requisitos de tareas posteriores. Para cada tarea ejecuta el ciclo completo de TDD.

### 4. PLAN Y COMMIT DE LA TAREA

Cuando la tarea esté completamente verificada:

1. Cambia su checkbox de `- [ ]` a `- [x]` en el plan. No marques tareas futuras.
2. Marca también cualquier criterio de aceptación que ya hayas demostrado con pruebas o comprobaciones concretas. Nunca lo marques solo por deducción.
3. Prepara un único commit que incluya conjuntamente:
   - El código de la tarea.
   - Sus tests.
   - El cambio del checkbox de la tarea y los demás cambios del plan correspondientes.
   - El propio archivo del plan si todavía estaba sin versionar.
4. Usa rutas explícitas con `git add`; no incluyas artefactos, secretos ni cambios ajenos. Revisa el diff preparado antes de confirmar.
5. Crea el commit siguiendo Conventional Commits en español y las instrucciones del repositorio; en este proyecto, respeta también `.opencode/commands/commit.md`. En estos casos, debes saltarte la confirmación del mensaje del commit por el usuario para no bloquear el desarrollo.
6. No continúes con la siguiente tarea hasta que el commit se haya creado correctamente.

## Criterios de aceptación y cierre

La implementación no termina cuando se completan las tareas: termina únicamente cuando **todas las tareas y todos los criterios de aceptación están marcados y verificados**.

1. Después del GREEN de la última tarea y antes de su commit, ejecuta la verificación completa indicada por el plan y el repositorio, incluida la suite completa pertinente.
2. Recorre cada criterio de aceptación y compruébalo con evidencia observable: prueba, comando, respuesta HTTP, inspección de datos o verificación documental, según corresponda.
3. Si un criterio falla, no lo marques ni des el plan por terminado. Reprodúcelo con una prueba fallida, aplica el ciclo TDD y repite la verificación completa.
4. Marca todos los criterios satisfechos, cambia `estado` a `completado` si existe e incluye estos cambios del plan en el commit de la última tarea.
5. Verifica que no queden checkboxes sin marcar en las secciones **Tareas** y **Criterios de aceptación**, que no haya cambios propios sin commitear y que el historial contiene un commit por tarea.
6. No hagas push, merge, rebase, amend ni abras una PR: no forman parte de esta skill.

Si un bloqueo impide cumplir una tarea o un criterio, conserva su checkbox sin marcar, informa del problema y no presentes el plan como completado.

## Resumen final al usuario

Cuando todo esté terminado, responde en español y de forma concisa con:

- La rama creada y la rama base utilizada.
- Las tareas completadas y sus commits, con hash y mensaje.
- Los comandos de verificación ejecutados y su resultado.
- La confirmación de que todos los criterios de aceptación están marcados.
- Cualquier decisión relevante o limitación encontrada, sin ocultar trabajos pendientes.
