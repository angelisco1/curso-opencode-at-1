---
description: Prepara y crea un commit siguiendo Conventional Commits
---

Prepara los cambios pendientes y crea un commit siguiendo estrictamente la especificación [Conventional Commits v1.0.0](https://www.conventionalcommits.org/es/v1.0.0/).

Contexto aportado al invocar el comando: $ARGUMENTS

## Estado del repositorio

!`git status --short 2>/dev/null || echo "(no es un repositorio git)"`

## Cambios preparados

!`git diff --cached 2>/dev/null || echo "(sin cambios preparados)"`

Este apartado puede estar vacío: el comando debe preparar los cambios pendientes con `git add` antes de commitear.

## Últimos commits (para respetar el estilo del repositorio)

!`git log --oneline -8 2>/dev/null || echo "(sin commits previos)"`

## Formato del mensaje

```
<tipo>[(<ámbito>)][!]: <descripción>

[cuerpo opcional]

[footer(s) opcional(es)]
```

- `tipo`: uno de `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` o `revert`.
- `ámbito`: opcional, corto y en minúsculas (por ejemplo `api`, `db`, `routes`).
- `!` o un footer `BREAKING CHANGE: <descripción>` cuando el cambio rompe la compatibilidad.
- `descripción`: en español, imperativo, en minúsculas, sin punto final; la cabecera completa no debe superar los 72 caracteres.
- `cuerpo`: opcional, explica el **qué** y el **por qué**, nunca el cómo; separado por una línea en blanco.
- `footer`: referencias (`Refs: #123`) y `BREAKING CHANGE:`; separado por una línea en blanco.

## Reglas

1. Basa el mensaje **solo** en el diff de los cambios que hayas preparado; no inventes cambios.
2. **Sí debes ejecutar `git add` y `git commit`**: prepara los cambios pendientes (respetando `.gitignore` y las exclusiones que indique el contexto) y crea el commit, aunque el apartado «Cambios preparados» aparezca vacío. Si no hay ningún cambio que preparar, indícalo y termina sin hacer commit.
3. Agrupa todo en un único commit. Si los cambios mezclan propósitos claramente distintos, propón dividirlos en varios commits y espera confirmación.
4. Si el diff contiene secretos, credenciales o artefactos generados (`*.db*`, `node_modules/`, etc.), avisa y no hagas commit.
5. **No debes hacer** `git push`, ni usar `--amend` ni `rebase`, ni reescribir el historial, salvo petición explícita en el contexto.
6. Si hay contexto en los argumentos, úsalo para elegir tipo y ámbito; si ya viene con formato Conventional Commits, valídalo y respétalo.
7. Antes de hacer el commit, muestra el mensaje al usuario y preguntale si le parece bien o no. En caso de que no, prepara otro mensaje y se lo vuelves a proponer, hasta que le parezca un buen mensaje. Cuando te de el OK, entonces continua con el commit.
8. Tras el `git add`, ejecuta el commit con `git commit -m "<cabecera>"` y un `-m` adicional por cada párrafo del cuerpo y por cada footer, escapando correctamente el texto.
9. Al terminar, muestra el commit creado con `git log -1 --stat` y confirma el mensaje final.
