# Orbit — Plan del proyecto y de la presentación

**Tesis:** *The engineer decides. The agent executes.*
**Producto:** Orbit, un issue tracker estilo Linear (nombre provisional).
**Presentación:** miércoles, en inglés, ~25 min: **10 min de slides + 12–15 min de demo + 1 min de cierre**.

---

## 1. Qué hay en este paquete

| Archivo | Para qué |
|---|---|
| `docs/requirements.md` | Requerimientos, el issue de la demo (ENG-53) y las decisiones de arquitectura. |
| `CLAUDE.md` | El "onboarding" del agente: stack, arquitectura, reglas, flujo de git. |
| `.claude/skills/feature-workflow/SKILL.md` | Tu proceso encodificado: issue → rama → plan → código → tests → Playwright → review → PR. |
| `.claude/agents/code-reviewer.md` | Subagente que revisa el diff sin haber escrito el código. |
| `.mcp.json` | MCPs sin secretos: Supabase (solo lectura) y Playwright. |
| `docs/decision-log.md` | Tus decisiones, tus correcciones al agente y los tiempos reales. |
| `PROMPTS.md` | Prompts por fase de construcción y el del live coding. |

---

## 2. Fase 0 — Setup (≈45 min)

1. **Repo** `orbit` en GitHub, copia este paquete a la raíz y haz el primer commit.
2. **Supabase:** proyecto nuevo. Guarda `DATABASE_URL` (pooler, puerto 6543, `?pgbouncer=true`), `DIRECT_URL` (puerto 5432) y el **Project ref**, que va en `.mcp.json`.
3. **Dos GitHub OAuth Apps:** callback local `http://localhost:3000/api/auth/callback/github` y callback de producción `https://<tu-app>.vercel.app/api/auth/callback/github`.
4. **GitHub MCP** con un fine-grained token (Contents, Pull requests, Issues), en scope local para que el secreto no quede en el repo:
   ```bash
   claude mcp add --transport http github https://api.githubcopilot.com/mcp/ \
     --header "Authorization: Bearer TU_TOKEN"
   ```
5. **Claude Code:** `/mcp`, aprueba los servidores del proyecto y autentica Supabase. Deben quedar conectados github, supabase y playwright.
6. **Vercel:** importa el repo y carga `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `ALLOWED_GITHUB_USERS`, `GITHUB_WEBHOOK_SECRET`.
7. **Protege `main`:** PR obligatorio y CI en verde antes del merge.
8. **Webhook** (después de la Fase 6): `https://<tu-app>.vercel.app/api/webhooks/github`, `application/json`, mismo secreto, evento *Pull requests*.

---

## 3. Calendario

| Día | Qué |
|---|---|
| **Lunes** | Fase 0 y Fases 1–6 de `PROMPTS.md`. Mide cada fase en el decision log. Si vas atrasado, recorta insights y cycles; nunca el board ni el webhook. |
| **Martes** | Fase 7 (seed y pulido), deploy final, slides, **dos ensayos completos de ENG-53**, video de respaldo y un ensayo cronometrado de toda la presentación. |
| **Miércoles** | Ensayo corto, checklist (sección 7) y a presentar. |

---

## 4. Slides (10 minutos, 6 slides)

Cada slide lleva **un título y máximo tres líneas**. Lo demás lo dices tú.

**1. The engineer decides. The agent executes.** · 1 min
- Tu nombre, área de AI.
- *Di:* "In the next 25 minutes you'll see how we build software with AI agents, and why engineers matter more than ever."

**2. Built in [X] hours** · 1.5 min
- Captura de Orbit (o ábrelo en vivo 30 segundos: board, Cmd+K, modo oscuro).
- 1 engineer · 1 AI agent · [X] hours · deployed to production.
- *Di:* "Everything you see was designed by me and written by an agent."

**3. My workflow** · 2.5 min
- Diagrama: **Discover → Define → Design → Build → Verify → Ship**
- Las tres primeras fases son del humano; las tres últimas las ejecuta el agente con supervisión.
- *Di:* cómo entrevistas al cliente (¿qué problema cuesta más hoy?, ¿quién lo usa?, ¿cómo sabremos que funcionó?), cómo eso se vuelve requerimientos y cómo decides la arquitectura antes de escribir una línea.

**4. Context is everything** · 2 min
- Lado a lado: *"Make me a task app"* vs. un prompt con objetivo, restricciones y criterios de aceptación.
- `CLAUDE.md` = the agent's onboarding document.
- *Di:* "The quality of the output depends on the quality of the context. That's engineering, not magic."

**5. The toolbox** · 2 min
- **Plan mode** → the architect's blueprint · **Skills** → our standard procedures · **MCP** → the USB-C for AI tools · **Subagents** → a second pair of eyes · **CI/CD** → the quality gate nobody skips
- *Di:* "You'll see all five working together in a minute."

**6. Who decided what** · 1 min
- Dos columnas: *I decided* (arquitectura, datos, seguridad, qué probar) / *The agent executed* (código, tests, commits, PRs).
- Una corrección real del decision log: "Here the agent was wrong, and this is how I caught it."
- Transición: "Let's build something live."

**Cierre (después de la demo): What this means for us** · 1 min
- Horas reales vs. una estimación tradicional honesta.
- Guardrails: el humano revisa y responde, los secretos no viven en el repo, CI obligatorio.
- *Di:* "This is what a small AI team can deliver for the whole company."

---

## 5. La demo: un solo cambio (ENG-53, 12–15 min)

**El cambio:** badges de **Overdue** (rojo) y **At risk** (ámbar) en la lista, el board y el detalle del issue, más un filtro "Overdue".

**Por qué este y no otro:**
- **Es seguro:** no toca la base de datos, no agrega dependencias ni llama APIs externas. Es lógica pura de fechas más UI.
- **Es llamativo sin exagerar:** cuando se despliega, el board se llena de badges de color al instante, porque el seed deja issues vencidos y por vencer.
- **Tiene valor de negocio evidente:** cualquier ejecutivo entiende "qué está atrasado".
- **Tiene una trampa perfecta para tu corrección:** el agente puede proponer guardar un campo `isOverdue`, y tú lo corriges en vivo.

| Paso | Qué pasa en pantalla | Qué dices (idea) |
|---|---|---|
| 1 | Muestras ENG-53 en el board, en *Todo*. | *"A real request from the backlog."* |
| 2 | Escribes: `Implement ENG-53 using the feature-workflow skill.` | *"One sentence. The process lives in the skill."* |
| 3 | Claude lee el issue desde Supabase vía MCP. | *"It reads our system directly."* |
| 4 | Claude presenta el plan. **Lo corriges** (abajo). | *"This is the moment that matters."* |
| 5 | Implementa, corre lint, typecheck y tests. | Explicas lo que hace mientras trabaja. |
| 6 | Playwright abre el navegador y verifica los badges. | *"It tests like a user would."* |
| 7 | El subagente revisa el diff. | *"A second pair of eyes."* |
| 8 | Abre el PR. **ENG-53 pasa solo a *In Review* en Orbit.** | Señalas el board. |
| 9 | Revisas el PR y haces merge. | *"The agent never merges. I do."* |
| 10 | Vercel despliega, ENG-53 pasa a *Done*, recargas y aparecen los badges. | Cierre de la demo. |

Mientras corren CI y el deploy (2–3 min), pasas al slide de cierre. Ese tiempo muerto está planeado.

**Tu corrección en el paso 4:**
- Si propone guardar `isOverdue` en la base de datos: *"No. That's derived data. We store the due date and compute the status; otherwise it goes stale."*
- Si calcula "hoy" en el navegador: *"Compute it on the server so everyone sees the same result."*
- Si el plan viene perfecto: dilo en voz alta y pide un ajuste visible, por ejemplo que el tooltip del badge diga cuántos días de atraso lleva.

---

## 6. Plan de contingencia

- **Rama de respaldo:** guarda el mejor ensayo como `demo/eng-53`. Si algo falla en vivo: `git switch demo/eng-53`, push y abres el PR.
- **Después de cada ensayo:** cierra el PR sin merge (o `git revert -m 1 <merge-commit>` si ya hiciste merge) y vuelve a correr el seed para dejar ENG-53 en *Todo*.
- **Video** del ensayo bueno, listo para reproducir y narrar.
- **Hotspot** del celular probado en la sala.

---

## 7. Checklist del miércoles (30 min antes)

- [ ] `/mcp` con github, supabase y playwright conectados
- [ ] `main` limpio, sin ramas ni PRs de ensayo
- [ ] Seed corrido: ENG-53 en *Todo* y hay issues vencidos y por vencer
- [ ] `npm run dev` corriendo
- [ ] Producción abierta con sesión iniciada; webhook probado con un redeliver
- [ ] Zoom al 150% en VS Code y navegador
- [ ] Notificaciones silenciadas, hotspot listo, video de respaldo abierto
