---
name: implement-plan
description: busca el plan en los comentarios de una issue de GitHub con gh y lo implementa tarea a tarea con TDD estricto, commits por tarea, validación de criterios de aceptación y una PR final lista para revisar. El trabajo se hace en git worktrees bajo .opencode (uno por agente cuando hay varios, integrados después en el worktree principal). Si la issue no tiene plan, no implementa nada.
---

# Implementar un plan

Implementa exclusivamente el plan publicado como comentario de una issue de GitHub. No te limites a explicar cómo hacerlo: crea un worktree bajo `.opencode`, escribe ahí el código y las pruebas, actualiza el plan en la issue y crea los commits y la PR correspondientes.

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

## Ramas y worktrees en .opencode

Todo el trabajo del plan se realiza en git worktrees dentro de `.opencode/worktrees/`, nunca directamente en la copia de trabajo del usuario. No uses `git switch` en el repositorio principal para este plan.

Antes de crear worktrees, comprueba que la ruta está ignorada por git (`git check-ignore .opencode/worktrees/probe`); si no lo está, añade `.opencode/worktrees/` al `.gitignore` primero, o `git status` del repositorio principal quedará ensuciado.

Deriva el nombre de la rama principal de la issue: `issue-<num>-<breve_descripcion>`, donde `<num>` es el número de issue y `<breve_descripcion>` son 2 a 5 palabras del título de la issue en minúsculas, kebab-case, sin acentos ni caracteres especiales.

```text
issue #42 "Validar categoría duplicada al crear un plato"
→ rama: issue-42-validar-categoria-duplicada
```

Valida el nombre con `git check-ref-format --branch`.

Elige la rama base siguiendo estas reglas, usando referencias locales y, solo si no existe la local, su equivalente `origin/` ya disponible. No hagas `fetch` ni `pull` automáticamente:

1. Si ya existe la rama principal o el worktree de destino, no los resetees ni los reutilices sin confirmación: detente y pregunta cómo continuar.
2. Si existe `development`, crea las ramas del plan directamente desde ella.
3. Si no existe `development`:
   - Busca primero `main` y, si no existe, `master`.
   - Si ninguna existe, detente e informa del bloqueo.
   - Crea `development` desde la rama encontrada y después crea las ramas del plan desde `development`.

### Worktree principal

Crea el worktree principal para la rama del plan:

```bash
git worktree add .opencode/worktrees/<rama> -b <rama> <rama_base>
```

Comprueba con `git -C .opencode/worktrees/<rama> branch --show-current` que el worktree quedó en la rama correcta antes de tocar código o tests. Todas las operaciones del plan (ediciones, tests, commits) se ejecutan trabajando desde ese directorio o con `git -C .opencode/worktrees/<rama> ...`.

En el caso de un único agente, ese worktree principal es también el worktree de implementación y no hace falta nada más: ahí se sigue el TDD por tarea, se hacen los commits y, al final, se hace el push y la PR.

### Varios agentes: un worktree por agente

Si el plan se va a implementar por varios agentes (porque el usuario lo pide o porque el agente orquestador decida repartirlo entre subagentes), cada agente implementa en su propio worktree y el código se integra después en el worktree principal, que es el que se sube y del que se crea la PR:

1. Reparte las tareas del plan entre los agentes en grupos de trabajo independientes (evita asignar la misma tarea o los mismos archivos a dos agentes). Comunica a cada agente qué tareas le tocan y cuáles están excluidas.
2. Crea el worktree principal (rama `<rama>`) y, además, un worktree por agente con su propia rama derivada de la base:
   ```bash
   git worktree add .opencode/worktrees/<rama> -b <rama> <rama_base>
   git worktree add .opencode/worktrees/<rama>-agente-1 -b <rama>-agente-1 <rama_base>
   git worktree add .opencode/worktrees/<rama>-agente-2 -b <rama>-agente-2 <rama_base>
   ```
   Valida cada nombre de rama con `git check-ref-format --branch` y verifica con `git worktree list` que todos quedaron creados en la rama correcta.
3. Cada agente trabaja únicamente en su worktree y en su rama, y no toca el worktree principal ni el de otros agentes. Todos siguen el mismo TDD estricto por tarea y crean un commit por tarea en su rama.
4. Ningún agente hace push ni crea PR por su cuenta: el push y la PR se hacen solo desde el worktree principal. Tampoco sincronizan el comentario del plan en la issue durante su parte; se sincroniza una única vez desde el worktree principal tras la integración, para evitar carreras sobre el comentario.

### Integración en el worktree principal

Solo cuando todos los agentes hayan terminado su parte con sus commits creados:

1. Comprueba que cada rama de agente tiene sus commits y que no queda trabajo sin commitear en sus worktrees (`git -C .opencode/worktrees/<rama>-agente-<n> status --short`). Si algún agente no terminó o dejó cambios sin commitear, no integres: completa o pregunta antes.
2. Desde el worktree principal, integra cada rama de agente con un merge, en el orden de dependencia de las tareas:
   ```bash
   git -C .opencode/worktrees/<rama> merge --no-ff <rama>-agente-1
   git -C .opencode/worktrees/<rama> merge --no-ff <rama>-agente-2
   ```
   No uses `git rebase`, `git reset` ni opciones destructivas. Si hay conflictos, resuélvelos en el worktree principal y repite el ciclo TDD (prueba que falla → arreglo → pruebas en verde) para validar la integración.
3. Tras integrar todas las ramas, ejecuta la verificación completa del plan en el worktree principal (suite completa y criterios de aceptación) antes de dar el plan por completado.
4. Cuando todo esté verificado, marca en el plan las tareas y criterios pendientes, cambia `estado` a `completado` si existe y sincroniza el comentario en la issue desde el worktree principal.
5. Elimina los worktrees de los agentes ya integrados:
   ```bash
   git worktree remove .opencode/worktrees/<rama>-agente-1
   git worktree remove .opencode/worktrees/<rama>-agente-2
   ```
   No uses `git worktree remove --force` ni `-D` sin confirmación del usuario.

## TDD estricto por tarea

Trabaja siempre dentro del worktree correspondiente (el principal si hay un único agente; el tuyo si eres uno de varios) y en una única tarea cada vez, respetando su orden. No implementes requisitos de tareas posteriores. Para cada tarea ejecuta el ciclo completo de TDD.

### 4. PLAN Y COMMIT DE LA TAREA

Cuando la tarea esté completamente verificada:

1. Cambia su checkbox de `- [ ]` a `- [x]` en `/tmp/opencode/plan-issue-<num>.md`. No marques tareas futuras.
2. Marca también cualquier criterio de aceptación que ya hayas demostrado con pruebas o comprobaciones concretas. Nunca lo marques solo por deducción.
3. **Sincroniza el plan con la issue**: si solo hay un agente, actualiza el comentario con el cuerpo editado:
   ```bash
   gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id_comentario> -f body=@/tmp/opencode/plan-issue-<num>.md
   ```
   Si la sincronización falla, reintenta una vez; si sigue fallando, informa al usuario pero no bloquees la tarea. Si el plan se implementa por varios agentes, salta esta sincronización en cada parte: solo el worktree principal la hace, una vez integrado todo (ver "Integración en el worktree principal").
4. Prepara un único commit que incluya conjuntamente el código de la tarea y sus tests. Usa rutas explícitas con `git add`; no incluyas artefactos, secretos ni cambios ajenos. Revisa el diff preparado antes de confirmar. El plan ya no es un archivo del repositorio: no lo commitees. Recuerda que `.opencode/worktrees/` debe estar ignorado: si el commit del repo principal intenta incluir el worktree, revisa el `.gitignore`.
5. Crea el commit en el worktree siguiendo Conventional Commits en español y las instrucciones del repositorio; en este proyecto, respeta también `.opencode/commands/commit.md`. En estos casos, debes saltarte la confirmación del mensaje del commit por el usuario para no bloquear el desarrollo.
6. No continúes con la siguiente tarea hasta que el commit se haya creado correctamente.

## Criterios de aceptación y cierre

La implementación no termina cuando se completan las tareas: termina únicamente cuando **todas las tareas y todos los criterios de aceptación están marcados y verificados**.

1. Después del GREEN de la última tarea y antes de su commit, ejecuta la verificación completa indicada por el plan y el repositorio, incluida la suite completa pertinente. Si el plan se implementa por varios agentes, esta verificación completa se ejecuta en el worktree principal tras la integración (ver "Integración en el worktree principal"); en los worktrees de los agentes basta la verificación de cada tarea.
2. Recorre cada criterio de aceptación y compruébalo con evidencia observable: prueba, comando, respuesta HTTP, inspección de datos o verificación documental, según corresponda.
3. Si un criterio falla, no lo marques ni des el plan por terminado. Reprodúcelo con una prueba fallida, aplica el ciclo TDD y repite la verificación completa.
4. Marca todos los criterios satisfechos, cambia `estado` a `completado` si existe y sincroniza de nuevo el comentario del plan en la issue (solo desde el worktree principal o, con un único agente, desde su worktree).
5. Verifica que no queden checkboxes sin marcar en las secciones **Tareas** y **Criterios de aceptación** y que el historial de la rama principal contiene un commit por tarea (incluidos los de las ramas de agente integradas).

Si un bloqueo impide cumplir una tarea o un criterio, conserva su checkbox sin marcar, informa del problema y no presentes el plan como completado.

## PR lista para revisar

Solo si **todas** las tareas y criterios están marcados y verificados, y siempre desde el worktree principal (`.opencode/worktrees/<rama>`):

1. Publica la rama principal:
   ```bash
   git -C .opencode/worktrees/<rama> push -u origin <rama>
   ```
2. Crea la PR contra la rama base usada (`development` si existe; si no, `main` o `master`), con título y cuerpo en español:
   ```bash
   gh pr create --base <rama_base> --title "<titulo breve>" --body-file /tmp/opencode/pr-issue-<num>.md
   ```
   - Escribe el cuerpo en `/tmp/opencode/pr-issue-<num>.md` antes de crearla. Debe incluir: el objetivo del plan, la lista de tareas completadas, los criterios de aceptación verificados con su evidencia, los comandos de verificación ejecutados y su resultado, y una referencia a la issue (`Closes #<num>` si la rama base es la por defecto del repositorio; en otro caso, `Refs #<num>`). Si hubo varios agentes, indica también cómo se repartieron las tareas y qué commits aportó cada rama de agente.
   - No hagas merge, no solicites reviews automáticamente y no cambies la rama por defecto: la PR debe quedar **lista para revisar**.
3. Si el push o la creación de la PR falla, informa al usuario con el error exacto; la implementación sigue siendo válida, pero indica que la PR quedó pendiente.
4. Con la PR creada, limpia los worktrees restantes sin destruir trabajo:
   ```bash
   git worktree remove .opencode/worktrees/<rama>
   git branch -d <rama>-agente-1
   git branch -d <rama>-agente-2
   ```
   La rama principal `<rama>` y la PR siguen vivas en el remoto. Si algo falla al eliminar, informa pero no lo consideres un bloqueo.

## Aviso en Slack

Cuando todo esté terminado y verificado, envía un mensaje al canal `curso-opencode` (id `C0CPN0N19H6`) usando Code Mode con `tools.slack.slack_post_message({ channel_id: "C0CPN0N19H6", text: ... })`. El mensaje, en español y de forma breve, debe resumir lo implementado: plan seguido (con enlace a la issue), tareas completadas, pruebas y verificaciones superadas, los commits creados (hash y mensaje) y el enlace a la PR. Si la implementación no terminó por un bloqueo, indícalo también en el mensaje. Si el envío falla, informa al usuario pero no lo consideres un fallo de la implementación.

## Resumen final al usuario

Cuando todo esté terminado, responde en español y de forma concisa con:

- La issue y el comentario del plan utilizados.
- Las ramas creadas (principal y de agentes si los hubo), los worktrees utilizados bajo `.opencode/worktrees/`, la rama base utilizada y la URL de la PR.
- Las tareas completadas y sus commits, con hash y mensaje.
- Los comandos de verificación ejecutados y su resultado.
- La confirmación de que todos los criterios de aceptación están marcados.
- Cualquier decisión relevante o limitación encontrada, sin ocultar trabajos pendientes.
