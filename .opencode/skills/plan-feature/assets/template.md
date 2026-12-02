---
titulo: "{{titulo}}"
fecha: "{{fecha_yyyy_mm_dd}}"
issue: "{{numero_de_issue}}"
tipo: "{{funcionalidad_o_bug}}"
estado: "pendiente"
---

# {{titulo}}

## Objetivo

{{resultado_concreto_y_verificable_que_debe_lograrse_y_por_que}}

## Alcance

### Incluye

- {{cambio_o_comportamiento_incluido_1}}
- {{cambio_o_comportamiento_incluido_2}}

### No incluye

- {{trabajo_relacionado_pero_expresamente_excluido_1}}
- {{trabajo_relacionado_pero_expresamente_excluido_2}}

## Contexto inicial

### Situación actual

{{comportamiento_actual_y_flujo_relevante_para_un_bug_incluir_sintomas_pasos_de_reproduccion_resultado_actual_y_causa_conocida_o_probable}}

### Resultado esperado

{{comportamiento_esperado_tras_completar_el_plan}}

### Puntos de intervención

- `{{ruta_del_archivo_1}}` — {{simbolo_o_responsabilidad_y_cambio_previsto}}
- `{{ruta_del_archivo_de_pruebas_1}}` — {{pruebas_existentes_y_cobertura_que_hay_que_anadir_o_ajustar}}

### Restricciones y referencias

- {{convencion_arquitectura_dependencia_documentacion_o_restriccion_relevante}}
- **Comandos de verificación:** `{{comandos_existentes_para_pruebas_y_comprobaciones}}`

## Tareas

- [ ] **Tarea 1 — {{titulo_de_la_tarea}} (5-10 min)**
  - **Código:** En `{{ruta_del_archivo}}`, {{cambio_concreto_a_implementar_incluyendo_simbolos_y_fragmentos_necesarios}}.
  - **Test:** En `{{ruta_del_archivo_de_pruebas}}`, {{caso_que_hay_que_crear_o_actualizar_y_resultado_esperado}}.
  - **Verificación:** Ejecutar `{{comando}}`; debe {{resultado_esperado_del_comando}}.

- [ ] **Tarea 2 — {{titulo_de_la_tarea}} (5-10 min)**
  - **Código:** En `{{ruta_del_archivo}}`, {{cambio_concreto_a_implementar_incluyendo_simbolos_y_fragmentos_necesarios}}.
  - **Test:** En `{{ruta_del_archivo_de_pruebas}}`, {{caso_que_hay_que_crear_o_actualizar_y_resultado_esperado}}.
  - **Verificación:** Ejecutar `{{comando}}`; debe {{resultado_esperado_del_comando}}.

<!-- Añade o elimina tareas según sea necesario. Todas deben durar entre 5 y 10 minutos e incluir Código, Test y Verificación. -->

## Criterios de aceptación

- [ ] {{comportamiento_observable_que_confirma_el_objetivo}}
- [ ] {{casos_de_error_limites_o_regresiones_que_deben_quedar_cubiertos}}
- [ ] `{{comando_de_verificacion_completa}}` finaliza correctamente, sin regresiones.
- [ ] {{requisito_de_documentacion_compatibilidad_o_calidad_solo_si_aplica}}

## Dudas abiertas y decisiones

### Dudas abiertas

- {{pregunta_pendiente_responsable_si_se_conoce_e_impacto_en_el_plan_o_ninguna}}

### Decisiones tomadas

- **{{decision}}:** {{justificacion_y_alternativa_descartada_si_es_relevante_o_indicar_que_no_se_han_tomado_decisiones_adicionales}}
