<p align="center">
  <img alt="Blokumi logo" src="docs/logo.png" width="112">
</p>

<h1 align="center">Blokumi</h1>

<p align="center">
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue"></a>
  <a href="apps/mobile"><img alt="Mobile: Expo" src="https://img.shields.io/badge/mobile-Expo-black"></a>
  <a href="apps/web"><img alt="Web: Next.js" src="https://img.shields.io/badge/web-Next.js-black"></a>
  <a href="https://github.com/dgrcode/blokumi/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/dgrcode/blokumi"></a>
</p>

<p align="center">
  <a href="#getting-started">Getting started</a> - <a href="#how-it-works">How it works</a> - <a href="#how-i-built-it-with-ai">Built with AI</a> - <a href="docs/deployment.md">Deployment</a> - <a href="docs/CHANGELOG.md">Changelog</a> - <a href="https://github.com/dgrcode/blokumi/issues">Bug reports</a>
</p>

<p align="center">
  <img alt="Three screens of Blokumi: one meal with its products, the day of today, and the average of the last 7 days" src="docs/hero.png">
</p>

## Blokumi is an open source calorie tracker

Describe a meal or take a photo of it, and Blokumi turns it into products with weights, calories, protein, carbs and fat. Your food log stays on your phone.

**Log food**

- **Text or photo**: A language model reads the meal, splits it into products and estimates each weight.
- **Your products**: Pick products that you saved before, and type the grams.

**Build your product library**

- **Automatic**: The app saves each product that is not in your library yet, and later meals reuse it.
- **Barcodes**: Scan a barcode to fill in the nutrition from [Open Food Facts](https://world.openfoodfacts.org/).
- **Verified products**: Products added by the agent are not verified by default. When entering a product manually or with a barcode, they are marked as verified.

**Follow your day**

- **Targets**: Choose your blocks [<span id='1-source'>[1]</span>](#1-description) per day and a fat multiplier [<span id='2-source'>[2]</span>](#2-description), and the app calculates your calories, protein, carbs and fat. A past day keeps the targets that it had.
- **Analytics**: Compare the last 7 days with your targets.

**Own your data**

- **On your device**: The log is a SQLite database on your phone.
- **Export and import**: Write the log and small copies of its photos to one file, and read it on another device.
- **Sharing is off by default**: The server stores the content of your meals only if you turn it on. Sharing your data is completely optional, and it would help improve the app for everyone.

[<span id="1-description">[1]</span>](#1-source): _block_ is a simple unit inspired by the Zone diet. 1 block of protein is 7 grams, and 1 block of carbs is 9 grams. The amount of fat per block depends on the [fat multiplier](#2-description)

[<span id="2-description">[2]</span>](#2-source): _fat multiplier_ sets how much fat one block has: 1.5 grams times the multiplier. A multiplier of 1 gives 1.5 grams, a multiplier of 2 gives 3 grams, and so on.

<details>
<summary><strong>Are you an AI agent?</strong></summary>
<br/>

Read [`AGENTS.md`](AGENTS.md) before you change code, and [`docs/glossary.md`](docs/glossary.md) before you name anything. Use the mock mode in [Getting started](#getting-started) to run the apps: it needs no API key and costs nothing. Run the [checks](#checks) before you say that a change works.

</details>

## Table of Contents

- [Blokumi is an open source calorie tracker](#blokumi-is-an-open-source-calorie-tracker)
- [Getting started](#getting-started)
  - [Run it with sample answers (Recommended)](#run-it-with-sample-answers-recommended)
  - [Run it with the real services (Advanced)](#run-it-with-the-real-services-advanced)
  - [Checks](#checks)
- [How it works](#how-it-works)
  - [Decisions that shaped the code](#decisions-that-shaped-the-code)
  - [Stack](#stack)
  - [Repository layout](#repository-layout)
- [How I built it with AI](#how-i-built-it-with-ai)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [License](#license)

## Getting started

### Run it with sample answers (Recommended)

The fastest way to try Blokumi is the mock mode. The server replays saved answers of the outside services, so you need no API key and no account with them. A barcode scan still calls Open Food Facts, which is free.

You need Node.js 24, pnpm 9, Docker, and the Android SDK with JDK 17. For iOS, you need Xcode. The end-to-end tests also need [Maestro](https://maestro.mobile.dev/).

1. Install the dependencies and create the environment files.

   ```bash
   pnpm install
   cp apps/web/.env.example apps/web/.env
   cp apps/mobile/.env.example apps/mobile/.env
   ```

2. In `apps/mobile/.env`, set `EXPO_PUBLIC_BACKEND_URL="http://localhost:3000"`.

3. Start Postgres, create the tables and add two test users.

   ```bash
   bin/web db:start
   bin/web db:migrate
   bin/web db:seed
   ```

4. Start the server in mock mode.

   ```bash
   bin/web dev:maestro
   ```

5. In another terminal, build the app and open it on an Android device or emulator.

   ```bash
   bin/mobile android
   ```

6. Log in with `user@example.com` and `password`. Then log "eggs for breakfast".

In mock mode, only the descriptions with a [saved answer](apps/web/mocks/cassettes/openrouter.ai/parse) work. To add a month of sample data, open **Settings > Dev tools > Local database** in the app.

### Run it with the real services (Advanced)

Fill in `apps/web/.env`, and start the server with `bin/web dev`.

| Variable                                   | Service                                                | Needed for                                                                             |
| ------------------------------------------ | ------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`                       | None. Use a long random text                           | Sessions                                                                               |
| `OPENROUTER_API_KEY`                       | [OpenRouter](https://openrouter.ai/)                   | Meals by text or photo, and the check for the same product after a barcode scan        |
| `RESEND_API_KEY`                           | [Resend](https://resend.com/)                          | The emails of sign-up and password reset                                               |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud                                           | Both must have a value, but the sample values are enough if you do not use this button |
| `R2_*`                                     | [Cloudflare R2](https://developers.cloudflare.com/r2/) | Optional: photos that users share                                                      |
| `LANGFUSE_*`                               | [Langfuse](https://langfuse.com/)                      | Optional: traces of the model calls                                                    |
| `NEXT_PUBLIC_POSTHOG_KEY`                  | [PostHog](https://posthog.com/)                        | Usage statistics and error reports                                                     |

**Everything that calls the model needs the pro plan or the admin role**, because each call costs money: meals by text or photo, and the check for the same product after a barcode scan. An admin can use both on any plan, and sets the plan of a user on the web page `/admin`. On a new server, give the first admin the role by hand:

```sql
update users set role = 'admin' where email = 'you@example.com';
```

To run your own server and publish your own app, read [`docs/deployment.md`](docs/deployment.md).

### Checks

```bash
pnpm typecheck
pnpm lint
pnpm test                    # needs bin/web db:start
bin/mobile maestro:android   # needs both apps in mock mode
```

## How it works

```mermaid
flowchart LR
  subgraph Phone
    app[Expo app] --- sqlite[(SQLite<br/>food log)]
  end
  subgraph Server
    api[Next.js + tRPC] --- pg[(Postgres<br/>accounts)]
  end
  app -- "description, photos,<br/>saved products" --> api
  api -- parse --> llm[OpenRouter model]
  app -- barcode --> off[Open Food Facts]
```

The phone owns the food log. The server owns the accounts, and calls the language model. It stores the content of a meal only when the user turns on "Share meals and photos".

### Decisions that shaped the code

- **The model does not search the library.** The phone sends up to 50 saved products with the description: first the ones that match its words, then others from the library. The model chooses from the list or proposes a new product. The server rejects an answer that does not fit the schema, or that uses a product that is not in the list.
- **A log entry keeps its own copy of the nutrition.** When you correct a product, old meals do not change until you ask for it.
- **Logging does not block.** A parse runs in the background, and a failed one can be retried. If the app restarts during a parse, the meal stays in the list as failed, and one tap sends it again.
- **A release build cannot use the wrong server.** The app reads its environment from its installed app id, not from a variable that can be wrong at build time.
- **Tests never pay for a model call.** The end-to-end flows run against saved answers of every outside service. See [`apps/web/mocks`](apps/web/mocks/README.md).

### Stack

| Part     | Tools                                                                      |
| -------- | -------------------------------------------------------------------------- |
| Mobile   | Expo, React Native, Uniwind, Reanimated, Zustand, SQLite with Drizzle      |
| Web, API | Next.js, tRPC, Tailwind CSS, shadcn/ui, better-auth, Postgres with Drizzle |
| Shared   | TypeScript, Zod, pnpm workspaces, Turborepo                                |
| Tests    | Vitest, Jest, Maestro                                                      |
| Services | OpenRouter, Resend, Cloudflare R2, PostHog, Langfuse, EAS, Dokploy         |

### Repository layout

| Path              | What                                                        |
| ----------------- | ----------------------------------------------------------- |
| `apps/mobile`     | The Expo app, with the food log in SQLite                   |
| `apps/web`        | The Next.js app: landing page, accounts, admin page and API |
| `packages/shared` | Schemas, types and helpers that both apps use               |
| `packages/ui`     | shadcn components for the web app                           |
| `tools`, `bin`    | Scripts                                                     |

## How I built it with AI

An AI coding agent wrote most of the code. My work was to decide what to build, set the rules and review the result. The rules are in the repository:

- [`AGENTS.md`](AGENTS.md) has the instructions for the agent: where code goes, how to confirm a problem before solving it, how to review a change, and when to stop and ask.
- [`docs/glossary.md`](docs/glossary.md) gives one name to each concept, so that people and agents use the same words in the code, the issues and the database.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) shows how the app grew.

The project started in a private repository. The public history starts with one commit, because the old one contains my personal food log.

## Known limitations

- The food log is on one device. There is no sync, only export and import.
- I use and test the app on Android. The code also targets iOS, but I have not released it there.
- There is no payment. Only an admin can give the pro plan.
- You need an account, also to log food without the model.
- The model estimates weights and nutrition. Do not use the app for medical decisions.

## Contributing

Ideas and bug reports are welcome as issues, but I do not accept pull requests.

I prefer a good description of the problem and discussing the problem and the solution in English, than a solution implemented in code. Code can contain assumptions and decisions that I disagree with, and they are not always easy to see in a review.

An issue should describe what's the current problem (missing feature, bug, etc), and optionally a proposed solution.

## License

Blokumi is available under the [AGPL-3.0 license](LICENSE).
