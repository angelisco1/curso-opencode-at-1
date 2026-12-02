---
name: plan-feature
description: busca la issue en el repositorio con GitHub CLI (gh) y crea un plan accionable como comentario de esa issue. Usala cuando tengas que planificar una nueva funcionalidad o la corrección de un bug.
---

# Planificar una funcionalidad o un bug

Crea un plan de implementación y publícalo como **comentario de la issue** correspondiente usando GitHub CLI (`gh`). No implementes la funcionalidad ni el arreglo durante esta skill.

## Requisitos previos

1. Comprueba que `gh` está instalado y autenticado con `gh auth status`. Si falla, informa al usuario y detén la skill sin planificar.
2. Trabaja sobre el repositorio remoto del proyecto actual (`gh repo view` o `git remote get-url origin`). Si el directorio no es un repositorio con remoto en GitHub, informa y detén.

## Flujo de trabajo

1. **Localiza la issue con `gh`.**
   - Si el usuario indica el número, obtén su contenido con:
     ```bash
     gh issue view <num> --json number,title,body,labels,state,url
     ```
   - Si no lo indica, búscala con `gh issue list --search "<palabras clave de la petición>" --state open --limit 20`. Si hay varias candidatas, muéstraselas al usuario y pídele que elija; si solo hay una coincidencia clara, confírmala brevemente y continúa.
   - Si la issue no existe o está cerrada, pregunta al usuario antes de continuar.
2. **Entiende la petición.** A partir del título y el cuerpo de la issue, determina si es una funcionalidad o un bug, y el resultado esperado.
   - Si falta información imprescindible para definir el objetivo, pregunta antes de redactar el plan.
   - Si una duda no impide planificar, no bloquees el trabajo: regístrala en `Dudas abiertas` y explicita cualquier supuesto en `Decisiones tomadas`.
3. **Investiga el contexto mínimo necesario.** Lee las instrucciones del repositorio, la documentación relacionada y el código y las pruebas afectados. Para un bug, localiza la causa probable y cómo reproducirlo; para una funcionalidad, identifica el flujo actual y los puntos de extensión.
   - No afirmes como hecho algo que no hayas comprobado.
   - Respeta la arquitectura, las convenciones y los comandos de verificación existentes.
   - Limítate a proponer los cambios necesarios; no amplíes el alcance con refactorizaciones ajenas.
4. **Lee la plantilla** `assets/template.md` y úsala como estructura obligatoria del plan.
5. **Comprueba si la issue ya tiene un plan.** Revisa los comentarios con `gh issue view <num> --comments`. Si ya existe un comentario con estructura de plan (metadatos con `estado` y sección `## Tareas`), pregunta al usuario si deseas reemplazarlo o detener la planificación; no lo sobrescribas sin confirmación.
6. **Redacta el plan en español** sustituyendo todos los placeholders de la plantilla:
   - Completa los metadatos y mantén un objetivo concreto y verificable.
   - Delimita explícitamente qué entra y qué queda fuera del alcance.
   - Incluye en el contexto inicial el comportamiento actual, el esperado, la causa conocida o probable de un bug, los archivos y símbolos relevantes, las pruebas existentes y las restricciones técnicas.
   - Descompón el trabajo en tareas secuenciales de **5 a 10 minutos cada una**. Divide cualquier tarea que pueda superar ese tiempo.
   - Cada tarea debe tener un checkbox e incluir obligatoriamente **Código** y **Test**: archivos concretos, cambio a realizar, caso de prueba asociado y comando de verificación. No crees tareas aisladas de exploración, documentación o ejecución de pruebas.
   - En las pruebas, cubre el caso principal y los errores, límites o regresiones relevantes. Para un bug, incluye una prueba que reproduzca el fallo antes del arreglo y pase después.
   - Escribe criterios de aceptación observables y comprobables, cada uno con su checkbox. Incluye la verificación completa pertinente y la ausencia de regresiones.
   - Registra las decisiones que tomes por tu cuenta junto con su justificación. No las ocultes como requisitos del usuario.
   - Deja todos los checkboxes sin marcar en un plan nuevo.
7. **Publica el plan como comentario de la issue.**
   - Guarda el plan en un archivo temporal dentro de `/tmp/opencode` (por ejemplo, `/tmp/opencode/plan-issue-<num>.md`), porque los planes largos no se deben pasar inline.
   - Publícalo con:
     ```bash
     gh issue comment <num> --body-file /tmp/opencode/plan-issue-<num>.md
     ```
   - Si el envío falla, reintenta una vez; si vuelve a fallar, informa al usuario y no des por planificada la issue.
8. **Verifica el resultado.** Vuelve a leer el comentario publicado (`gh issue view <num> --comments`) y comprueba que:
   - El plan quedó como comentario de la issue correcta.
   - No quedan placeholders sin sustituir ni secciones obligatorias vacías.
   - Todas las tareas duran entre 5 y 10 minutos e incluyen código y test.
   - Las tareas y los criterios de aceptación usan checkboxes.
   - El plan permite ejecutar y validar el trabajo sin depender de contexto no documentado.
   Si detectas problemas, corrige el cuerpo con `gh issue comment <num> --edit-last --body-file /tmp/opencode/plan-issue-<num>.md` (solo si tu comentario es el último) o edita el comentario concreto con `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id_comentario> -f body=@/tmp/opencode/plan-issue-<num>.md`.
9. **Avisa en Slack.** Al terminar la planificación, envía un mensaje al canal `curso-opencode` (id `C0CPN0N19H6`) usando Code Mode con `tools.slack.slack_post_message({ channel_id: "C0CPN0N19H6", text: ... })`. El mensaje, en español y de forma breve, debe resumir lo planificado: objetivo del plan, número de tareas, criterios de aceptación y enlace a la issue. Si el envío falla, informa al usuario pero no lo bloquees ni des por fracasada la planificación.
10. **Responde de forma concisa** con la URL de la issue y del comentario publicado y, si las hay, las dudas que requieran atención del usuario.
