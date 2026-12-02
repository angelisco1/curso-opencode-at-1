---
name: implement-plan
description: busca el plan en los comentarios de una issue de GitHub con gh y lo implementa tarea a tarea con TDD estricto, commits por tarea, validación de criterios de aceptación y una PR final lista para revisar. Si la issue no tiene plan, no implementa nada.
---

# Implementar un plan

Implementa exclusivamente el plan publicado como comentario de una issue de GitHub. No te limites a explicar cómo hacerlo: crea la rama, escribe el código y las pruebas, actualiza el plan en la issue y crea los commits y la PR correspondientes.

## Entrada: localizar el plan con `gh`

1. Comprueba que `gh` está instalado y autenticado con `gh auth status`. Si falla, informa al usuario y detén la skill.
2. Identifica la issue a partir de la petición del usuario:
   - Si indica el número, úsalo directamente.
   - Si no, búscala con `gh issue list --search "<palabras clave>" --state open --limit 20`. Si hay varias candidatas, pregunta cuál antes de tocar nada.
3. Recupera la issue y sus comentarios:
   ```bash
   gh issue view <num> --json number,title,body,state,url
   gh api repos/{owner}/{repo}/issues/<num>/comments --jq '.[] | {id, author: .user.login, created_at, body}'
   ```
4. Identifica el comentario que contiene el plan: es el que sigue la estructura de plantilla (metadatos con campo `estado`, secciones `## Objetivo`, `## Tareas` con checkboxes y `## Criterios de aceptación`). Guarda su `id` de comentario.
5. **Si no hay plan, detente.** Informa al usuario de que la issue no tiene plan publicado y de que no se implementará nada hasta que exista (puede generarlo con la skill `plan-feature`). No crees ramas, no toques código y no inventes un plan a partir del cuerpo de la issue.
6. Si hay plan, descárgalo a un archivo temporal para trabajar con él:
   ```bash
   gh api repos/{owner}/{repo}/issues/comments/<id_comentario> --jq .body > /tmp/opencode/plan-issue-<num>.md
   ```
7. Lee el plan completo, los `AGENTS.md` aplicables y las instrucciones del repositorio. No inventes ni amplíes su alcance.

## Entrada y preparación del repositorio

1. Antes de crear la rama, revisa `git status --short`. No descartes, sobrescribas ni mezcles cambios del usuario:
   - Si hay cambios ajenos al plan, detente y pide instrucciones.
2. Si el plan tiene un campo `estado`, cámbialo a `en_progreso` al empezar y a `completado` únicamente cuando se hayan verificado todos los criterios.

## Rama obligatoria

Deriva el nombre de la rama de la issue: `issue-<num>-<breve_descripcion>`, donde `<num>` es el número de issue y `<breve_descripcion>` son 2 a 5 palabras del título de la issue en minúsculas, kebab-case, sin acentos ni caracteres especiales.

```text
issue #42 "Validar categoría duplicada al crear un plato"
→ rama: issue-42-validar-categoria-duplicada
```

Valida el nombre con `git check-ref-format --branch`.

Antes de implementar, crea la rama siguiendo estas reglas, usando referencias locales y, solo si no existe la local, su equivalente `origin/` ya disponible. No hagas `fetch` ni `pull` automáticamente:

1. Si ya existe la rama de destino, no la resetees ni la reutilices sin confirmación: detente y pregunta cómo continuar.
2. Si existe `development`, crea la rama del plan directamente desde ella.
3. Si no existe `development`:
   - Busca primero `main` y, si no existe, `master`.
   - Si ninguna existe, detente e informa del bloqueo.
   - Crea `development` desde la rama encontrada y después crea la rama del plan desde `development`.
4. Comprueba con `git branch --show-current` que has quedado en la rama correcta antes de tocar código o tests.

Usa `git switch -c` para las creaciones. No uses `git reset`, `git rebase`, `git stash` ni opciones destructivas para resolver el estado del trabajo.

## TDD estricto por tarea

Trabaja en una única tarea cada vez y respeta su orden. No implementes requisitos de tareas posteriores. Para cada tarea ejecuta el ciclo completo de TDD.

### 4. PLAN Y COMMIT DE LA TAREA

Cuando la tarea esté completamente verificada:

1. Cambia su checkbox de `- [ ]` a `- [x]` en `/tmp/opencode/plan-issue-<num>.md`. No marques tareas futuras.
2. Marca también cualquier criterio de aceptación que ya hayas demostrado con pruebas o comprobaciones concretas. Nunca lo marques solo por deducción.
3. **Sincroniza el plan con la issue**: actualiza el comentario con el cuerpo editado:
   ```bash
   gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id_comentario> -f body=@/tmp/opencode/plan-issue-<num>.md
   ```
   Si la sincronización falla, reintenta una vez; si sigue fallando, informa al usuario pero no bloquees la tarea.
4. Prepara un único commit que incluya conjuntamente el código de la tarea y sus tests. Usa rutas explícitas con `git add`; no incluyas artefactos, secretos ni cambios ajenos. Revisa el diff preparado antes de confirmar. El plan ya no es un archivo del repositorio: no lo commitees.
5. Crea el commit siguiendo Conventional Commits en español y las instrucciones del repositorio; en este proyecto, respeta también `.opencode/commands/commit.md`. En estos casos, debes saltarte la confirmación del mensaje del commit por el usuario para no bloquear el desarrollo.
6. No continúes con la siguiente tarea hasta que el commit se haya creado correctamente.

## Criterios de aceptación y cierre

La implementación no termina cuando se completan las tareas: termina únicamente cuando **todas las tareas y todos los criterios de aceptación están marcados y verificados**.

1. Después del GREEN de la última tarea y antes de su commit, ejecuta la verificación completa indicada por el plan y el repositorio, incluida la suite completa pertinente.
2. Recorre cada criterio de aceptación y compruébalo con evidencia observable: prueba, comando, respuesta HTTP, inspección de datos o verificación documental, según corresponda.
3. Si un criterio falla, no lo marques ni des el plan por terminado. Reprodúcelo con una prueba fallida, aplica el ciclo TDD y repite la verificación completa.
4. Marca todos los criterios satisfechos, cambia `estado` a `completado` si existe y sincroniza de nuevo el comentario del plan en la issue.
5. Verifica que no queden checkboxes sin marcar en las secciones **Tareas** y **Criterios de aceptación** y que el historial contiene un commit por tarea.

Si un bloqueo impide cumplir una tarea o un criterio, conserva su checkbox sin marcar, informa del problema y no presentes el plan como completado.

## PR lista para revisar

Solo si **todas** las tareas y criterios están marcados y verificados:

1. Publica la rama:
   ```bash
   git push -u origin <rama>
   ```
2. Crea la PR contra la rama base usada (`development` si existe; si no, `main` o `master`), con título y cuerpo en español:
   ```bash
   gh pr create --base <rama_base> --title "<titulo breve>" --body-file /tmp/opencode/pr-issue-<num>.md
   ```
   - Escribe el cuerpo en `/tmp/opencode/pr-issue-<num>.md` antes de crearla. Debe incluir: el objetivo del plan, la lista de tareas completadas, los criterios de aceptación verificados con su evidencia, los comandos de verificación ejecutados y su resultado, y una referencia a la issue (`Closes #<num>` si la rama base es la por defecto del repositorio; en otro caso, `Refs #<num>`).
   - No hagas merge, no solicites reviews automáticamente y no cambies la rama por defecto: la PR debe quedar **lista para revisar**.
3. Si el push o la creación de la PR falla, informa al usuario con el error exacto; la implementación sigue siendo válida, pero indica que la PR quedó pendiente.

## Aviso en Slack

Cuando todo esté terminado y verificado, envía un mensaje al canal `curso-opencode` (id `C0CPN0N19H6`) usando Code Mode con `tools.slack.slack_post_message({ channel_id: "C0CPN0N19H6", text: ... })`. El mensaje, en español y de forma breve, debe resumir lo implementado: plan seguido (con enlace a la issue), tareas completadas, pruebas y verificaciones superadas, los commits creados (hash y mensaje) y el enlace a la PR. Si la implementación no terminó por un bloqueo, indícalo también en el mensaje. Si el envío falla, informa al usuario pero no lo consideres un fallo de la implementación.

## Resumen final al usuario

Cuando todo esté terminado, responde en español y de forma concisa con:

- La issue y el comentario del plan utilizados.
- La rama creada, la rama base utilizada y la URL de la PR.
- Las tareas completadas y sus commits, con hash y mensaje.
- Los comandos de verificación ejecutados y su resultado.
- La confirmación de que todos los criterios de aceptación están marcados.
- Cualquier decisión relevante o limitación encontrada, sin ocultar trabajos pendientes.
