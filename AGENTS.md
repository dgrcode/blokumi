# Project settings

## Package manager

**Always use `pnpm`** — never `npm` or `npx`.

- `npm install` → `pnpm install`
- `npx <tool>` → `pnpm dlx <tool>` (or `pnpm exec <tool>` for a local bin)
- `npm run <script>` → `pnpm <script>`

There are utility scripts to run `pnpm --filter @workspace/...`. Favor `bin/web` and `bin/mobile` over the `pnpm --filter` alternative as it's less verbose.

## Layout

| Path                       | What                                                          |
| -------------------------- | ------------------------------------------------------------- |
| `apps/web`                 | Next.js app, tRPC API, Postgres via drizzle, better-auth      |
| `apps/mobile`              | Expo app, on-device SQLite via drizzle, consumes the tRPC API |
| `packages/shared`          | Zod schemas, types and pure helpers used by both apps         |
| `packages/ui`              | shadcn components for the web app                             |
| `packages/tailwind-config` | Shared Tailwind styles                                        |
| `tools`                    | Standalone scripts and data pipelines                         |
| `bin`                      | Operational shell scripts (deploy, prod shells)               |

Anything used by both apps belongs in `packages/shared`. The mobile app imports the tRPC router's _types_ from the web app; nothing else crosses that boundary.

## Terminology

`docs/glossary.md` gives one name for each concept, for example entry, slot and target. Read it before you name a file, a type, a function or a database column. Use its names in code, docstrings and issues. When a new concept needs a name, or a name changes, update the glossary in the same change.

## Where code goes: `tools/` vs `bin/`

- `tools/` — data pipelines, scrapers, one-off analysis, anything producing or transforming data. Numbered steps per pipeline, intermediate data in a gitignored `data/` dir. Run with `pnpm tsx --env-file tools/.env tools/<name>/<script>.ts`.
- `bin/` — operational shell scripts.

Scripts that write to the database import from `packages/shared`, not from `apps/web`.

## Database

Two separate databases, and they do not share a migration story.

- **Web** — Postgres. `pnpm db:push` is for bootstrapping only, before the first deploy. Once anything is deployed, use `db:generate` + `db:migrate`: `push` diffs against the live database and records nothing, so dev gets the change and production never does.
- **Mobile** — on-device SQLite. Migrations live in `apps/mobile/src/db/migrations/`, are checked in, and are applied at app start by `useSafeMigrations` in `app/_layout.tsx`. Regenerate with `pnpm --filter @workspace/mobile db:generate`.

Nothing in the deploy path applies web migrations — the Dockerfile starts the server and CI triggers Dokploy. That is deliberate: migrations are run by hand so failures are seen rather than auto-resolved.

Each project cloned from this starter must pick its own database name in `docker-compose.yml` and `DATABASE_URL`. They otherwise all use host port 5433 with an identical URL, and `db:push` against the wrong container will drop another project's tables.

## Auth and privileged procedures

better-auth caches sessions in a cookie for five minutes, so `ctx.user.role` and `ctx.user.plan` can be stale. `adminProcedure` and `proProcedure` re-read role, plan and session expiry from the database via `readAuthoritativeGrants` in `apps/web/src/trpc/server.ts`. Any new privileged gate must do the same rather than trusting the context.

Role and plan are orthogonal — an admin may sit on the free plan. Gate on `canUseProFeatures` from `@workspace/shared/capabilities`, never on a plan name.

## Mobile runtime environment

`src/lib/runtime.ts` resolves the environment from the **native application id**, not from an env var, so a release build cannot be pointed at the wrong backend by a mis-set `.env`. The production backend URL is fixed in code; only development resolves one at runtime.

Bundle identifiers in `VARIANT_CONFIG` (`app.config.ts`) and `APP_ID_TO_RUNTIME_ENV` (`runtime.ts`) must stay in step.

Persisted keys go through `environmentStorageKey` so a development build cannot read or clobber production data on the same device.

## Mobile styling

**Always use Uniwind `className` — never `style={{}}`**, even temporarily while debugging. Use Tailwind color classes for debug colors too.

`withUniwind(Component)` is for third-party components that don't accept `className` (`SafeAreaView`, `LinearGradient`, `MaterialCommunityIcons`). Do **not** wrap basic RN components (`View`, `Text`, `Pressable`, `ScrollView`) — they accept `className` already, and wrapping breaks behaviour, e.g. `withUniwind(Pressable)` swallows `onPress` inside lists.

The one exception is a Reanimated animation style: a `useAnimatedStyle` result, or a style object that holds a Reanimated CSS `transition` or `animation`. Reanimated reads these only from the `style` prop of an `Animated` component, and Uniwind has transition classes only in its Pro version. Keep everything else in `className`.

## Reanimated

Never use `runOnJS` from `react-native-reanimated`. Use `scheduleOnRN` from `react-native-worklets` to call back onto the RN thread from a worklet.

## Effects

Avoid `useEffect` when possible. An effect runs only after React renders and commits, so the work in it comes one render late. When the render is large, the user sees the delay.

- Do the work in the event handler that causes the change, not in an effect that watches the result.
- When several places change a value and a component reacts to the change with an effect, move the value to a zustand store. Give the store an action that changes the value and does the work together. Then only the components that read the value render again.
- Use an effect only to synchronize with a system outside React, for example a subscription, a native API or a timer.

## TanStack Query — invalidation after writes

Do not invalidate queries after a write to the on-device database. `invalidateLocalDataOnWrite` (`apps/mobile/src/lib/invalidate-on-write.ts`) listens to the SQLite change events and invalidates every query under `nutrition` and `products` after each write. A query that reads the on-device database must use one of these key prefixes, or `localDataQueryKeys` must get its prefix.

Navigate first after a write, and do not wait for the new data. The screen shows the old data for one refetch, and then the new data. Use animations and subtle loading states to make this change look smooth.

When a write removes the item of a screen that is still mounted, for example while it closes, the query of that screen refetches. Make the query keep its last data when the item is missing, as `useEntryDetail` and `productDetailQuery` do, so that the screen does not show its "not found" state.

For a query that does not read the on-device database, use `invalidateQueries`, not `refetchQueries`. `refetchQueries` only affects queries with a mounted observer. If the target screen is not mounted, the call does nothing, and the screen mounts with the old cache.

## Testing

- `pnpm test` at the root runs everything through turbo.
- `apps/web` uses vitest. `server-only` and `next/headers` are aliased to stubs so the tRPC router imports outside a Next runtime. Procedure tests hit a real Postgres — start it with `pnpm db:start`.
- `apps/mobile` uses jest. Database tests build a real in-memory SQLite from the checked-in migrations via `createSqliteTestDb`.
- `packages/shared` uses vitest.
- End-to-end flows are Maestro, in `apps/mobile/.maestro/`. The two `unauthenticated/` flows need no credentials.

## Manual QA on a device

Do manual QA against the mock backend, the same one that the Maestro flows use: `bin/web dev:maestro` and `bin/mobile dev:maestro`. The mock backend replays cassettes and calls no real third-party service. Then a QA run costs no money, and a problem of an external service cannot block it. `apps/web/mocks/README.md` describes the setup.

- Stop `bin/web dev` and the normal Metro first. The mock servers use the same ports.
- A parse works only for a text that has a cassette in `apps/web/mocks/cassettes/openrouter.ai/parse/`, for example "two fried eggs and a slice of toast". Another text gets a 404.
- Use the real services only when the change under test is the interaction with that service. Ask the user before such a run, because it costs money.

## Simplicity

Simplicity is the goal. Complexity and simplicity both compound: each piece of complexity we add today makes the next change harder and invites more complexity, and each simplification makes the next one easier. Prefer the solution with fewer fields, states, branches and moving parts, even when it gives up a rare edge case.

Look for simplifications while writing code and while reviewing it. A good sign is one change that removes several others.

Before you implement a solution that adds complexity when a simpler one exists, stop and tell the user the trade-off. Name what the complex version adds, what the simple version gives up, and which parts it simplifies. Recommend the simple version, then ask which one to implement.

Example: "We can add a `logged` field to each day, but the persisted query cache does not have that field, so the cache buster must change too. If we count only days with more than 0 kcal, the result is the same except for days whose entries are all 0 kcal, and we need no new field and no buster change. I recommend the simple version. Do you want the 0 kcal check, or the new field and a buster change?"

## Confirm the problem before you solve it

This project changes fast. An issue, a TODO, a comment or a step in a plan can describe a problem that no longer exists. The code that it names can be gone, or no user can reach the state that it describes.

Before you plan or build a solution, confirm that the task or the problem exists in the current code. Treat each step of an issue as a claim to verify, also when the issue is detailed and gives a concrete example.

- Find the code that the step names, and read it as it is now.
- Find the callers and the states that lead to the problem. Check that a user or a real code path can reach them.
- Ask "is this needed?" before "how do we build it?".

The best result is to remove the task or the problem completely, because it no longer applies or no one can reach it. Prefer this to any fix.

Before you remove a task, a step or code for this reason, stop and tell the user. Show the evidence: the callers and the states that you checked, and why none of them reaches the problem. Wait for the user to confirm the removal. A wrong removal deletes something that is still needed.

## Write the reason for a decision

When you write a decision in an issue, a pull request description or an architecture doc, write its reason too. This applies most to a decision that a reader does not expect, for example "we do not add X" or "we keep Y as it is".

A decision without a reason cannot be checked. The next reader must not trust an old decision (see "Confirm the problem before you solve it"), so they must find the reason again by investigation. If they do not find it, they can undo a correct decision.

Give the concrete cause in the code or the tools, not a comparison with a default.

- Bad: "No check constraints on `role` and `plan`, as in better-auth's default schema."
- Good: "No check constraints on `role` and `plan`. `auth:generate` overwrites `schemas/auth.ts`, and the better-auth generator cannot write a check constraint. `readAuthoritativeGrants` reads an unknown plan as `free`."

## Code comments

Write comments, JSDoc and docstrings in ASD-STE100 Simplified Technical English: short sentences, the active voice, simple tenses, one word for one meaning, no idioms or metaphors, and no noun clusters of more than three words. Keep code identifiers and file paths exactly as they are.

Apply a different rule to a declaration and to logic.

**Declarations** (a type, a schema, an enum tuple, a constant, a field): write a short docstring that says what the thing is for. Say what each variant means when its name does not say it, and what `undefined` or `null` means when the absence carries meaning. Do not write design rationale, history or rejected alternatives (they go in the commit message or the PR description), and do not restate the type.

**Logic** (a function body, a branch, a statement): the default is no comment. Only three kinds are allowed:

1. An external constraint that the reader cannot find in this codebase: a third-party API quirk, an OS behavior, or a library bug (with an issue link). It must name the external thing.
2. A pointer to related logic, when extracting a helper would be worse: `// see X for the inverse`. It must name X.
3. A docstring at the top of a function or module that states its contract: what it promises, not how it works.

Never narrate the code below a comment, justify a fix, or walk through a code path.

State only what the code itself guarantees, never what the current call sites arrange. If a property belongs to a call site, document it at that call site or nowhere.

Before you write a comment, ask in this order: can a rename make the code clear? Can a named helper make it clear? Is the comment rationale or history (then it goes in the commit message)? If it is still needed, it must fit one of the rules above.

## Pull request reviews

Review a pull request as a conversation with the user, in rounds, before any code changes:

1. Keep a table of the accumulated work: each agreed change, with the files it touches. Show the table at the start of every round, and update it as points are resolved. It must be a Markdown table, not a list, also when it has no rows. Keep each cell short, and put the detail below the table.
2. Below the table, answer the user's questions and list the open points. For each open point, give a recommendation, the reason in the code, and the exact location (name screens and elements by the label a user sees).
3. Repeat until no open points remain. Do not change code during these rounds.
4. Only when no open points remain, agree with the user how to split the work into commits: one commit for each separate decision, and joint commits only where changes belong together. Do not propose a split while a point is open, because the extent of the work is not known yet.
5. Do the work commit by commit. Run the type check, the linter and the tests before each commit. Do not push until the user asks.

Rules for the rounds:

- Before the first round, check the diff against each rule in this file that applies to it. Read each added or changed comment and compare it with "Code comments". Report each rule that the diff breaks as a point.
- Give each point one number when it first appears, and use that number in every round, in the table and in the text. Do not renumber. A sub-point of a point uses the parent number (3.1, 3.2). A new point gets the next free number. A point that is dropped or resolved keeps its number.
- Write each point once in a round, under its number, with its answer and its open question together. Do not split one point into an answers list and a separate open-points list.
- Start each point with a label in capitals that says the intention of the point, for example `1. OBSERVATION - NO CHANGE NEEDED - ...`. These are common labels. When no label fits, write a new label that says the intention, and do not force the point into a label that does not fit:
  - `BUG` - the code does the wrong thing. Give the steps or the input that cause it.
  - `SECURITY ISSUE` - the code exposes data or access.
  - `CHANGE PROPOSED` - the code works, but a different version is better, for example clearer or simpler.
  - `DECISION NEEDED` - the user must choose between options. Give the options and a recommendation.
  - `TEST GAP` - no test, flow or manual check covers the change.
  - `ISSUE OR PR TEXT` - the issue or the PR description does not match the code.
  - `OBSERVATION - NO CHANGE NEEDED` - a fact for the user. Say that you agree with the code as it is.
- Show the code, before and after, when a point is about code. When a point refers to a part of a file, for example a numbered rule in a prompt, name the file and the part.
- Before you say that a piece of UI shows or that it is dead, find the state machines that include it: the states in which it shows and the transitions into those states. Then find out if a user can reach those states. A condition in the component does not prove that the state is reachable.

## Tracking work in issues

Work is tracked in an issue tracker. The terms here are generic. In Linear, a work item is an "issue", a group of work items with one goal is a "project", and a stage of a project is a "milestone".

When you start to discuss a work item with the user, set its status to "In Progress". Do not wait until you write code.

Write a large work item in this order:

1. **Title.**
2. **Goal:** one short paragraph that says what the work must achieve.
3. **TODO:** a checklist of the work. When an item or a step is done, check it or strike it through. When an item or a step is dropped, remove it.
4. **Next steps:** a numbered list of what to do after the TODO items, for example a follow-up work item or a decision to make.
5. **Details:** the full description. Group the work into sections with a letter (A, B, C), and give each step in a section a number (A1, A2, B1). Keep the findings, the decisions and the status of each step here.

Rules:

- The TODO and the next steps use the same references as the details, for example "D2" or "level 3 flows (A5, B3)". A reader can then find the detail of each item.
- Give each step its reference when it first appears, and do not change it. A step that is dropped is removed, and its reference is not used again.
- Do not keep a dropped item or step, for example struck through with a "dropped" note. It adds noise. Strikethrough means done.
- Refer to other work items by their identifier, so that the tracker links them.

Before you propose or create a follow-up work item, look for one that already covers the work. Read each work item that the pull request, the parent work item or the code refers to, and search the tracker. When one exists, refer to it and do not propose the work again.

## Removing a feature or a setting

When you remove a feature, a setting or a UI control, also remove what depends on it. Find each place that reads the removed value, and remove the branches that can no longer run. Remove the helpers, types, schema columns, styles and tests that have no user after the change. Update the docstrings that describe the removed thing. In your report, list the leftovers that you removed, and the ones that you kept with the reason.

## Deploying

### Mobile

When the user says something like "deploy a new version". The steps are the following:

1. update `appVersion` and `bundleVersion` in `apps/mobile/app.config.ts`
2. run `bin/mobile eas:build:android --no-wait`. The build can take minutes to hours on the Expo servers, so do not wait for it to finish. Continue with the next steps when EAS accepts the build and prints the logs URL.
3. commit the change with the message "update version to x.y.z". The diff should only have changes on app.config.ts, let the user know otherwise.
4. tag that commit with "x.y.z"
5. add the new version to /docs/CHANGELOG.md, with the changes from the last version. Put the short hash of the tagged commit below the heading: ``commit: [`1234abc`](https://github.com/dgrcode/blokumi/commit/1234abc)``
6. commit the changelog with the message "add x.y.z to the changelog". It is a second commit because a commit cannot contain its own hash. Do not amend the tagged commit after this step, because its hash changes.

The new version updates based on the changes. If unsure, ask the user to select between reasonable options.
