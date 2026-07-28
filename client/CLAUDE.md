# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Velocity is a project management web application (issues, teams, workspaces, sprints — Linear-like). Angular 22 (standalone, zoneless-style signals) + Supabase auth + a separate backend API consumed over `/api`.

## Commands

- `ng serve` (or `npm start`) — dev server. Runs `scripts/write-runtime-config.mjs` first (generates runtime config from env vars).
- `ng build` (or `npm run build`) — production build; also runs the runtime-config script first.
- `ng test` (or `npm test`) — unit tests via `@angular/build:unit-test` (Vitest under the hood, jsdom environment). See [Testing](#testing) below.
  - Single file: `ng test --watch=false --include src/app/_core/queries/_tests/status-query.spec.ts`. A directory works too (`--include src/app/_core/queries`), as does `--filter "<regex against suite/test names>"`.
  - `npx vitest run <file>` does **not** work — specs are only meaningful after the Angular builder pre-bundles them.
- `npx eslint .` — lint (angular-eslint + typescript-eslint + prettier integration).
- Use the Angular CLI (`ng generate component`, `ng generate service`, `ng generate directive`, etc.) to scaffold new components/services/directives rather than hand-writing files from scratch, so generated files match project schematics/conventions.

### Environment variables

Required in `.env` (see `.env.example`): `PUBLIC_API_BASE_URL`, `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY`. These are read by `scripts/write-runtime-config.mjs` and written into the Angular environment before serve/build.

The dev server proxies `/api/**` (with `ws: true`, so the WebSocket at `/api/workspaces/:workspaceId/ws` is proxied too) to `http://localhost:5101` (see `proxy.conf.json`) — the backend is expected to run locally on that port alongside the client. Realtime (live notifications, issue updates, sprint updates) all flows over that one WebSocket — the server pushes every event type to every connection and ignores inbound frames, so there is no subscribe protocol and filtering is done client-side. See `_core/realtime/`:

- `realtime-socket.ts` — transport only (connection, reconnect backoff, auth, JSON parsing). Its lifetime is refcounted via `acquire(workspaceId)`; it opens on the first acquire and closes when the last holder releases.
- `notification-realtime.ts` — notifications are app-wide (header popover on every page), so the shell calls `connect(workspaceId)` once per workspace and this stream is never gated.
- `issue-realtime.ts` / `sprint-realtime.ts` — these streams only matter to pages that display issues/sprints, so their cache writes are gated behind a refcount. Pages opt in with `injectIssueRealtime()` / `injectSprintRealtime()` as a field initializer; an event arriving with no subscriber sets a `missed` flag so the next subscriber resyncs instead of reading a drifted cache. **Do not add issue/sprint realtime handling to the shell** — put the subscription on the page that reads the cache.

## Architecture

### Project layout — `_core/`, `_shared/`, features

The app follows the Angular style guide (organize by feature, avoid type-based buckets). Shared code is split into two layers, imported via the `@core/*` and `@_shared/*` tsconfig path aliases (never deep `../../../` relative paths):

- **`src/app/_core/`** — app-wide singletons & plumbing: `api`, `queries`, `mutations`, `realtime`, `auth`, `guards`, `interceptors`, `config`, `permissions`. Import as `@core/queries`, `@core/api/issue-repo`, etc.
- **`src/app/_shared/`** — reusable presentation & helpers: `ui` (spartan primitives), `ui-widgets` (custom components), `pipes`, `utils`, `validators`, `types`. Import as `@_shared/types`, `@_shared/ui-widgets/status-selection/status-selection`, etc.
- **Feature folders** (`teams`, `projects`, `workspaces`, `workspace-settings`, `login`, `signup`, …) own their component + co-located subcomponents.

### Layered data access — repo → query/mutation → component

Data access follows a strict three-layer pattern under `src/app/_core/`, one triplet per domain entity (issue, team, workspace, project, status, priority-level, tag, user, etc.):

1. **`_core/api/*-repo.ts`** — `@Service()`-decorated classes wrapping `HttpClient` calls to `/api/...` endpoints. Returns promises (`lastValueFrom`). No caching/state here.
2. **`_core/queries/*-query.ts`** — `@Service()` classes exposing `queryOptions()` (TanStack Query) per operation, plus a `keys` map of query-key builders. Components call `injectQuery(() => queryService.getX(...))`.
3. **`_core/mutations/*-mutation.ts`** — `@Service()` classes exposing `mutationOptions()`, handling optimistic updates (`onMutate`/`onError` rollback via `queryClient.setQueryData`) and cache invalidation (`onSettled`/`onSuccess`) against the corresponding query's `keys`. In-flight `update` calls are deduplicated/aborted per-field via an internal `AbortController` map (see `issue-mutation.ts`).

This codebase uses Angular 22's `@Service()` decorator (equivalent to `@Injectable({ providedIn: 'root' })`) throughout instead of `@Injectable()` — follow that convention for new injectables.

When adding a new entity, mirror the existing triplet (e.g. `issue-repo.ts` / `issue-query.ts` / `issue-mutation.ts`) rather than inventing a new pattern.

### Routing params via `@signality/core`, not ActivatedRoute

Components read route params/query params reactively using `@signality/core`'s `params<T>()` and `queryParams()` functions (which return signals), not `ActivatedRoute` snapshots/observables directly. Persisted UI/view state (e.g. board vs. list view) uses `@signality/core/browser/storage`'s `storage()` for localStorage-backed signals. See `src/app/teams/issue/issue.ts` and `src/app/teams/team-issues/team-issues.ts` for the pattern. This is a recent, deliberate migration away from a homegrown store (see commit `4c04bf2`) — prefer it over re-deriving params from `ActivatedRoute` or reintroducing a manual store.

### Routing structure

`app.routes.ts` defines a single nested tree: `workspaces/:workspaceId` (guarded by `authGuard`) → `teams/:teamId/issues` → `:issueId`. `signup`/`login` are guarded by `guestGuard` (redirects away if already authenticated). Both guards check `supabase.auth.getSession()` directly — there is no separate auth store/service. All routes are lazy-loaded via `loadComponent`.

### Auth

`_core/auth` exports a single shared `supabase` client (`createClient` from `environment.supabaseUrl`/`environment.publishableDefaultKey`). The `auth` HTTP interceptor (`_core/interceptors/auth.ts`) attaches `Authorization: Bearer <access_token>` from the current Supabase session to every outgoing request — it does not maintain its own token cache.

### UI library (`_shared/ui`) and custom widgets (`_shared/ui-widgets`)

`src/app/_shared/ui/*` holds a local spartan/ui (Brain + Helm) component library, one directory per primitive (button, dialog, select, sidebar, table, etc.), each with a `src/lib` folder. Config lives in `components.json` (`componentsPath: src/app/_shared/ui`, import alias `@spartan-ng/helm`). Use the `spartan` skill / `@spartan-ng/cli` generators to add new primitives rather than hand-rolling them — this keeps the Brain/Helm split (headless behavior vs. styled wrapper) consistent.

`src/app/_shared/ui-widgets/*` holds the hand-written, app-specific reusable components kept separate from the generated spartan primitives — domain-specific selection widgets (`assignee-selection`, `status-selection`, `priority-level-selection`, `project-selection`, `tag-selection`, `team-selection`, `date-selection`, etc.) plus shared presentational pieces (`editor`, `logo`, `empty-state`, `user-avatar`, `issue-filter-bar`) and the `theme` store. Import via `@_shared/ui-widgets/<name>/<name>`.

### Feature structure

Top-level route features (`login`, `signup`, `projects`, `workspaces`, `workspace-settings`, `teams`) each own their component + co-located subcomponents in nested folders (e.g. `teams/issue/sub-issues/sub-issue-accordion`, `workspaces/shell/{header,sidebar}`). Popovers/dialogs for CRUD-ish actions (`new-status-popover`, `edit-priority-popover`, `delete-priority-alert-dialog`, `new-issue-dialog`, etc.) are separate small standalone components rather than being folded into the parent component.

### Types

`_shared/types/*.ts` defines one type per entity, all extending `Base` (`_shared/types/base.ts`, presumably `id`/`createdAt`/`updatedAt`/`deletedAt`/`createdById`). `CreateXRequest`/`UpdateXRequest` types are derived with `Omit`/`Partial` from the entity type rather than declared independently — follow this when adding a new entity type.

## Testing

Vitest + jsdom through `@angular/build:unit-test`. Two conventions:

- **Non-component units** (repos, queries, mutations, guards, interceptors, utils, pipes, validators) put their spec in a `_tests/` subfolder of the unit's own directory — `src/app/_core/queries/_tests/status-query.spec.ts`, not beside the source.
- **Component specs stay colocated** next to the component, where `ng generate` puts them.

### Shared test support — `src/testing/` (import via `@testing/*`)

`test-providers.ts` is wired in as the builder's `providersFile`, so **every** spec already has `provideHttpClient()` + `provideHttpClientTesting()` (no spec can make a real XHR), `provideRouter([])`, and a **fresh `QueryClient` per test**. A spec only provides what it wants to assert on.

`setup.ts` is the `setupFiles` entry: it polyfills the jsdom gaps (`matchMedia`, `ResizeObserver`, `IntersectionObserver`, `document.execCommand`), stops the Supabase auto-refresh ticker, and clears `localStorage`/fixture ids/mocks/timers around every test.

Also available: `fixtures.ts` (`makeIssue`, `makeStatus`, … — sequential ids, fixed timestamps), `query.ts` (`makeTestQueryClient`, `provideTestQuery`, `runMutation`, `callQueryFn`), `supabase.ts` (`stubSession`, `stubNoSession`, `stubStorageBucket`, …), `route.ts` (`provideRouteParams`, `routeHarness`), `websocket.ts` (`installFakeWebSocket`), `time.ts` (`freezeClock`), `dom.ts` (`textOf`, `click`, `typeInto`).

### Gotchas that will bite

- **`vi.mock()` of first-party modules does not work.** The builder patches it to throw for relative specifiers, and `@core/*` aliases don't exist at runtime because sources are pre-bundled. Mock through **TestBed DI overrides**; for the module-level `supabase` const (which has no DI seam) use `vi.spyOn` via the helpers in `@testing/supabase`.
- **Zoneless**: never set `fixture.autoDetect = false` (it throws). `await fixture.whenStable()`. Set required signal inputs with `componentRef.setInput()` *before* the first change detection, and await stability **between** simulated DOM events — a browser runs CD per event, and collapsing two events into one tick makes `[value]`-style bindings miss a revert.
- **`errorOnUnknownElements`/`errorOnUnknownProperties` are forced on** by the builder. Stub heavy children with `TestBed.overrideComponent(Cmp, { remove: { imports: [Child] }, add: { imports: [ChildStub] } })`, matching selector and input names exactly.
- **Never use bare `vi.useFakeTimers()`** for clock-dependent code — it fakes `setTimeout` and deadlocks TanStack Query and the realtime reconnect backoff. Use `freezeClock()` (Luxon `Settings.now`) instead.
- **CDK virtual scroll renders zero items in jsdom** (`getBoundingClientRect()` returns zeros). Test the virtualization math as pure functions; for containers assert the inputs handed to the viewport, never rendered row counts.
- The vendored spartan primitives under `_shared/ui/` are excluded from test discovery.

## Conventions

- Component/directive selectors are prefixed `vel-` (elements, kebab-case) / `vel` (attributes, camelCase) — enforced by eslint (`@angular-eslint/component-selector` / `directive-selector`).
- Prettier: single quotes, 80 print width; Angular template files use `singleAttributePerLine`.
- Prefer signals, `input()`/`output()`, and standalone components/OnPush change detection (enforced as eslint warnings: `prefer-signals`, `prefer-standalone`, `prefer-on-push-component-change-detection`).
- `type` over `interface` for type definitions (`@typescript-eslint/consistent-type-definitions`).
- Use named effects instead of declaring it in constructor
- Do not create/generate unit tests on every feature that I prompt
