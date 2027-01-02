# Cadence Life OS — Architecture & Product Decision Log

## ADR-001: Preserve `PersonalLifeOS_DB` and Extend Incrementally
- **Date:** 2027-01-02
- **Status:** Accepted
- **Context:** The existing repository uses Dexie 4.4.6 (`PersonalLifeOS_DB`, schema v7) with 42+ tables, typed repositories (`src/repositories/*`), and 278 passing tests.
- **Decision:** Do NOT replace `PersonalLifeOS_DB` or rewrite existing repositories. Introduce additive Dexie schema versions (v8+) for new tables (`projects`, `memories`, `memoryVersions`, `savedViews`, `timeLogs`, etc.) and additive fields on existing records (`tasks`, `notes`, `decisions`, `goals`, `settings`) while keeping all existing v1–v7 tables, routes, and data intact.
- **Consequences:** Existing user data, backup formats, and all 278 baseline tests remain valid during and after upgrades.

## ADR-002: Design Token Alignment Without Breaking User Accent Choice
- **Date:** 2027-01-02
- **Status:** Accepted
- **Context:** Constitution Section 2 specifies a warm editorial palette: Canvas `#F7F6F2`, Surface `#FFFFFF`, Ink `#25252D`, Signature Violet `#7865D7`, and semantic status fills (`#DCECE5`, `#F5E7CE`, `#F3DEDC`, `#DDE8F6`) with dark mode, reduced motion, and compact/comfortable density.
- **Decision:** Update `src/index.css` and `src/utils/theme.ts` so the default accent is Signature Violet (`#7865D7`), the light canvas is `#F7F6F2`, ink is `#25252D`, and semantic tokens expose both soft fills and accessible foregrounds. Retain user-selectable accent overrides in `SettingsView` while defaulting new/default profiles to `#7865D7`. Add `data-density="compact" | "comfortable"` and `prefers-reduced-motion` / user-toggled reduced motion support.
- **Consequences:** Immediate visual alignment across all existing and new views without hardcoding per-component hex colors.

## ADR-003: Unify Memory, Notes, Decisions, and Graph on a Shared Record + Relationship Model
- **Date:** 2027-01-02
- **Status:** Accepted
- **Context:** Existing `db.relationships` connects `EntityType` + `id` pairs, and `LifeGraphService` traverses them. Constitution Sections 5 and 6 require a 9-category Memory Engine (with pinning, locking, version history, provenance) and an interactive Knowledge Graph with typed edges.
- **Decision:** Keep `db.relationships` as the canonical edge store (adding optional `relationType`, `strength`, `isSuggested`, `confidence`, `notes`, `updatedAt` fields) and bridge existing entities (`note`, `idea`, `decision`, `task`, `goal`, `project`, `person`, `event`, `document`, `vaultResource`, `commitment`, `open_loop`, `memory`) into a unified `MemoryRecord` + `GraphService` layer.
- **Consequences:** Notes, tasks, decisions, people, and memories all appear in the same graph without duplicating or migrating away existing records.

## ADR-004: Zero-Dependency / Minimal-Dependency Local-First Engineering
- **Date:** 2027-01-02
- **Status:** Accepted
- **Context:** Constitution requires offline-first reliability, fast builds, and no unnecessary dependencies.
- **Decision:** Implement Kanban drag-and-drop (HTML5 Drag & Drop + pointer/touch + keyboard move controls), Markdown rendering/sanitization (safe custom parser/sanitizer or vetted lightweight library), and the interactive Knowledge Graph (HTML5 Canvas / SVG with pan, zoom, spatial indexing, and keyboard list fallback) cleanly in TypeScript/React without bloated external graph/UI frameworks.
- **Consequences:** Small bundle size, full control over accessibility, keyboard navigation, reduced motion, and Capacitor Android compatibility.
