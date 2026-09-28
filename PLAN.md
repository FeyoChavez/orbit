# Orbit — Plan del proyecto y de la presentación

**Tesis de la presentación:** *The engineer decides. The agent executes.*
**Producto:** Orbit, un issue tracker estilo Linear (nombre provisional, cámbialo si quieres).
**Presentación:** miércoles, en inglés, ~40 min (≈25 min de slides + ≈15 min de demo en vivo).

---

## 1. Qué hay en este paquete

| Archivo | Para qué |
|---|---|
| `docs/requirements.md` | Requerimientos FR/NFR, issues reservados para la demo y ADRs. Es tu "fase de análisis" y un slide por sí mismo. |
| `CLAUDE.md` | El "onboarding" del agente: stack, arquitectura, reglas, flujo de git. |
| `.claude/skills/feature-workflow/SKILL.md` | La skill que obliga al agente a seguir tu proceso: issue → rama → plan → código → tests → Playwright → review → PR. |
| `.claude/agents/code-reviewer.md` | Subagente que revisa el diff sin haber escrito el código. |
| `.mcp.json` | MCPs del proyecto sin secretos: Supabase (solo lectura) y Playwright. |
| `docs/decision-log.md` | Donde anotas tus decisiones y correcciones al agente. Es la evidencia de tu tesis. |
| `PROMPTS.md` | Los prompts de cada fase de construcción y el del live coding. |

---

## 2. Fase 0 — Setup (≈45 min, hazlo primero)

1. **Repo:** crea `orbit` en GitHub, clónalo y copia todo este paquete a la raíz. Primer commit: `chore: project kickoff`.
2. **Supabase:** crea un proyecto nuevo (si llegaste al límite del plan gratuito, pausa uno viejo). Guarda:
   - `DATABASE_URL` → connection string del *transaction pooler* (puerto 6543) con `?pgbouncer=true`
   - `DIRECT_URL` → connection string de la *session* / conexión directa (puerto 5432)
   - El **Project ref** (Project Settings → General). Pégalo en `.mcp.json` en lugar de `YOUR_SUPABASE_PROJECT_REF`.
3. **GitHub OAuth Apps** (dos, porque cada una admite un solo callback):
   - Local: callback `http://localhost:3000/api/auth/callback/github`
   - Producción: callback `https://<tu-app>.vercel.app/api/auth/callback/github`
4. **GitHub MCP** (con secreto, así que NO va en `.mcp.json`). Crea un fine-grained token con acceso al repo (Contents, Pull requests, Issues: read/write) y agrégalo en scope local:
   ```bash
   claude mcp add --transport http github https://api.githubcopilot.com/mcp/ \
     --header "Authorization: Bearer TU_TOKEN"
   ```
   Buen punto para un slide: *"los secretos nunca viven en el repo"*.
5. **Claude Code:** abre el proyecto, corre `/mcp`, aprueba los servidores del proyecto y autentica Supabase (OAuth en el navegador). Los tres deben quedar conectados: github, supabase, playwright.
6. **Vercel:** importa el repo y carga las variables (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `ALLOWED_GITHUB_USERS`, `GITHUB_WEBHOOK_SECRET`, `ANTHROPIC_API_KEY`).
7. **Protección de `main`** en GitHub: requerir PR y CI en verde antes del merge.
8. **Webhook de GitHub** (después de la Fase 6): Settings → Webhooks → `https://<tu-app>.vercel.app/api/webhooks/github`, content type `application/json`, el mismo secreto, evento *Pull requests*. Prueba con "Redeliver".

---

## 3. Calendario

### Lunes (hoy) — Construir
| Bloque | Qué |
|---|---|
| Mañana | Fase 0 + Fases 1 y 2 (foundation, issues core) |
| Tarde | Fases 3, 4 y 5 (board, command palette, cycles/insights) |
| Noche | Fase 6 (webhook) y arranque de la 7 |

Mide cada fase en `docs/decision-log.md`. **El tiempo total real es el número más importante de tu presentación.**
Si vas atrasado, recorta en este orden: insights → cycles (dejar solo asignación) → atajos G+L/G+B. Nunca recortes el webhook ni el board: son el corazón de la demo.

### Martes — Pulir y preparar
- Mañana: terminar Fase 7 (seed, pulido, E2E). Deploy final.
- Mediodía: **slides** (estructura en la sección 4).
- Tarde: **ensayo completo de la demo con cada issue reservado** (ver sección 6), guardando las ramas de respaldo. Grabar el video de respaldo.
- Noche: segundo ensayo cronometrado de toda la presentación.

### Miércoles
- Ensayo corto en la mañana, checklist (sección 7) y a presentar.

---

## 4. Estructura de la presentación (≈40 min)

| # | Slide (en inglés) | Min | Contenido |
|---|---|---|---|
| 1 | **The engineer decides. The agent executes.** | 1 | Título, tu nombre y área. |
| 2 | **Meet Orbit** | 2 | Abres la app en vivo: board, Cmd+K, modo oscuro. Remate: *"Built by one engineer and an AI agent in [X] hours."* |
| 3 | **What changed** | 3 | Antes: el cuello de botella era escribir código. Hoy: es decidir bien qué construir y cómo. Las bases (arquitectura, ingeniería) valen más que nunca. |
| 4 | **My workflow** | 2 | Discover → Define → Design → Build → Verify → Ship. Quién lidera cada fase: humano en las tres primeras, agente supervisado en las tres últimas. |
| 5 | **Discover: the client interview** | 3 | Tus preguntas: ¿qué problema cuesta más hoy?, ¿quién lo usa?, ¿qué pasa si falla?, ¿cómo sabremos que funcionó?, ¿qué NO debe hacer? Cómo ayudas al cliente a aterrizar ideas. |
| 6 | **Define: requirements** | 2 | Captura de `requirements.md`: FR con criterios de aceptación y NFR. |
| 7 | **Design: decisions before code** | 2 | Los ADRs: monolito modular, Postgres, Server Actions + un webhook. Con las alternativas que rechazaste. |
| 8 | **Context engineering** | 3 | *Bad prompt vs. good prompt* lado a lado ("make me a task app" vs. el prompt de la Fase 2). Y `CLAUDE.md` como el onboarding del agente. |
| 9 | **The toolbox** | 3 | Plan mode = el plano del arquitecto. Skills = el manual de procedimientos. MCP = el USB-C de la IA. Subagents = delegar a un especialista. CI/CD = el control de calidad que nadie se salta. |
| 10 | **Who decided what / Where the agent was wrong** | 3 | Tabla de decisiones y 2–3 correcciones reales del decision log. Es el slide más importante para tu tesis. |
| 11 | **Live: from issue to production** | 15 | La demo (sección 5). |
| 12 | **Guardrails and what this means for us** | 2 | Humano responsable, revisión, secretos fuera del repo, CI obligatorio. Números: horas reales vs. estimación tradicional honesta. Qué podría hacer el área de AI con esto. |
| — | **Q&A** | — | |

---

## 5. Guion del live coding (≈15 min)

**Antes de empezar** (ya preparado): Orbit en producción abierto en una pestaña, VS Code con Claude Code en otra, el board visible con ENG-51, 52 y 53 en *Todo*.

| Paso | Qué haces | Qué dices (idea) |
|---|---|---|
| 1. Elegir | Muestras los tres issues y la audiencia vota a mano alzada. | *"You're the product owner today."* |
| 2. Pedir | Escribes: `Implement ENG-53 using the feature-workflow skill.` | *"One sentence. The process is encoded in a skill."* |
| 3. Leer | Claude lee el issue desde la base de datos vía Supabase MCP. | *"It reads our system directly — no copy-paste."* |
| 4. Plan | Claude presenta el plan. **Lo corriges en voz alta** (abajo). | *"This is the moment that matters."* |
| 5. Construir | Implementa y corre lint, typecheck y tests. | Mientras trabaja, explicas qué está haciendo. |
| 6. Verificar | Playwright MCP abre el navegador y prueba el flujo. | *"It tests like a user would."* |
| 7. Revisar | El subagente revisor revisa el diff. | *"A second pair of eyes that didn't write the code."* |
| 8. PR | GitHub MCP abre el PR. **En Orbit, el issue pasa solo a *In Review*.** | Señalas el board. |
| 9. Merge | Revisas el PR brevemente, CI en verde, haces merge tú. | *"The agent never merges. I do."* |
| 10. Producción | Vercel despliega, el issue pasa a *Done* solo, recargas y la función nueva está en vivo. | Cierre. |

Mientras esperas CI y el deploy (2–3 min), vuelve al slide 12 y habla de guardrails. Ese tiempo muerto está planeado.

### La corrección planeada en el paso 4

Ensaya para saber qué propone el agente y ten lista una corrección real y fácil de entender:

- **ENG-53 (overdue/at-risk):** si propone una columna nueva `isOverdue` → *"No. That's derived data; store the due date, compute the status. Otherwise it goes stale."* Si calcula la fecha en el cliente → *"Compute it on the server, one source of truth for 'today'."*
- **ENG-52 (AI estimate):** *"The model call stays on the server, the output must be constrained to 1, 2, 3, 5 or 8, and it never applies the estimate by itself — the human accepts it."*
- **ENG-51 (burndown):** si propone una tabla nueva de snapshots → *"We already have the activity log with completedAt. Derive it from there; no new table."*

Si el plan ya viene perfecto, dilo en voz alta y pide un ajuste de UX (por ejemplo, el texto del badge). Lo importante es que vean que tú apruebas.

---

## 6. Plan de contingencia

- **Ramas de respaldo:** el martes ensaya cada issue completo. Guarda cada resultado como `demo/eng-51`, `demo/eng-52`, `demo/eng-53`. Si en vivo algo falla: `git switch demo/eng-53`, push y abres el PR.
- **No contamines `main` al ensayar:** después de cada ensayo, cierra el PR sin merge (o si hiciste merge, `git revert -m 1 <merge-commit>`), y vuelve a correr el seed para dejar ENG-51..53 en *Todo*.
- **Video:** graba la demo completa del ensayo bueno. Si todo falla, lo reproduces y lo narras.
- **Internet:** usa hotspot de tu celular como respaldo y pruébalo en la sala antes.
- **Si solo te da tiempo de ensayar dos issues**, ofrece solo esos dos en la votación.

---

## 7. Checklist del miércoles (30 min antes)

- [ ] `claude` abierto en el repo, `/mcp` con github, supabase y playwright conectados
- [ ] `main` actualizado, sin ramas ni PRs de ensayo abiertos
- [ ] Seed corrido: ENG-51..53 en *Todo*
- [ ] `npm run dev` corriendo (Playwright lo necesita)
- [ ] Producción abierta y con sesión iniciada; webhook probado con un redeliver
- [ ] Zoom de VS Code y navegador al 150% para que se lea desde el fondo
- [ ] Notificaciones silenciadas, hotspot listo, video de respaldo abierto en otra pestaña
