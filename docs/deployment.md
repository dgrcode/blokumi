# Deployment

How to run your own copy of Blokumi.

- [Change the identity](#change-the-identity)
- [Deploy the server](#deploy-the-server)
- [Database migrations](#database-migrations)
- [Publish the mobile app](#publish-the-mobile-app)
- [Production shell](#production-shell)

## Change the identity

### Name and addresses

- `packages/shared/src/constants/index.ts`: the name of the app, the contact email, the sender of the emails, the address of the source code, the legal region and the link schemes.
- `apps/web/src/lib/site.ts`: `SITE_TAGLINE`, the short description in the page title and in search results.

### Icons

Replace the two SVG files in `marketing/brand/assets/`, without a background, and make all the icons from them. `icon-small.svg` has a smaller margin and is for the favicon, and `icon.svg` is for everything else. You need ImageMagick and `rsvg-convert`.

```bash
tools/brand-assets/generate-web-icons.sh
tools/brand-assets/generate-mobile-icons.sh
```

The mobile script makes the development icons too. It makes every solid shape of `icon.svg` yellow, so that you can tell the two apps apart. A shape is solid when `fill` is its last attribute, so a shape with `fill-opacity` after it keeps its color.

### Mobile app id

Development and production are two apps with two ids. Change the ids, the link schemes and the server address together in these files:

- `apps/mobile/app.config.ts`: both ids and the `slug`.
- `apps/mobile/src/lib/runtime.ts`: both ids in `APP_ID_TO_RUNTIME_ENV`, the server address in `EXPECTED_BACKEND_URL`, and the names of the stored keys and of the database.
- `apps/mobile/eas.json`: the production id, in `submit`.
- `apps/mobile/package.json`: the development id and link scheme, in the `maestro:*` scripts.
- `apps/mobile/.maestro/flows/subflows/seed.yaml`: the development link scheme.
- `apps/mobile/src/__mocks__/` and the tests that use these values. `pnpm test` shows which ones.

A production build always uses `EXPECTED_BACKEND_URL`. It ignores `EXPO_PUBLIC_BACKEND_URL`.

Then check the result for each app:

```bash
RUNTIME_ENV=development bin/mobile exec expo config --type public
RUNTIME_ENV=production bin/mobile exec expo config --type public
```

## Deploy the server

The server is a Docker image that listens on port 3000, with a Postgres database. The GitHub Actions workflow in `.github/workflows/deploy.yml` builds the image after a push to `main`, saves it as `ghcr.io/<owner>/<repository>:main`, and asks [Dokploy](https://dokploy.com/) to deploy it.

### GitHub

Add these repository variables:

- `CI_ENABLED`: `true`. Without it, the workflow does nothing.
- `DOKPLOY_URL`

Add these variables to a GitHub environment with the name `production`:

- `NEXT_PUBLIC_BASE_URL`: the public address of the server.
- `NEXT_PUBLIC_POSTHOG_KEY`: the build needs a value, also if you do not use PostHog.
- `DOKPLOY_APPLICATION_ID`

Add the repository secret `DOKPLOY_API_KEY`.

To get a Telegram message after each deployment, also add the secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. For a topic in a group, add `TELEGRAM_INFRASTUCTURE_THREAD_ID`, with this spelling.

The web app sends its statistics to the EU region of PostHog. If your PostHog project is in the US region, change `eu` to `us` in the PostHog addresses in `apps/web/next.config.ts`, `apps/web/src/app/posthog-page-views.tsx` and `apps/web/src/lib/posthog-server.ts`.

A new `NEXT_PUBLIC_*` variable must go in three places: the GitHub environment, `build-args` in `deploy.yml`, and `ARG` and `ENV` in `apps/web/Dockerfile`. Next.js writes these values into the code during the build, so a change needs a new build.

### Dokploy

1. Create an application with the Docker provider and the image from GitHub. If the image is private, add a GitHub token that can read packages.
2. Under **Environment**, add the variables of `apps/web/.env.example` with your own values. Set `RUNTIME_ENV` to `production`. The [README](../README.md#run-it-with-the-real-services-advanced) says what each variable does.
3. Under **Domains**, add your domain with port 3000 and HTTPS.
4. Create the tables. See [Database migrations](#database-migrations).
5. Push to `main`, or start the workflow by hand.

The server sends its emails from `APP_NO_REPLY_EMAIL`, so verify that domain in Resend. Without these emails, new users cannot confirm their account.

## Database migrations

No deployment runs the Postgres migrations. You run them by hand, so that you see a failure at once. Run them before you deploy code that needs them.

After a change in `apps/web/src/db/schemas/`, create a migration, read it, and apply it to your local database:

```bash
bin/web db:generate --name=describe_change
bin/web db:migrate
```

To apply the migrations to production, put the production values in `apps/web/.env.production`. Open the [production shell](#production-shell) with `bin/web prod`, and run this command in it:

```bash
pnpm db:migrate
```

If you do not use Ghostty, run this command from the root of the repository instead:

```bash
(set -a; source apps/web/.env.production; set +a; bin/web db:migrate)
```

The mobile app applies its own SQLite migrations when it starts. See [`apps/mobile/src/db/README.md`](../apps/mobile/src/db/README.md).

## Publish the mobile app

The builds run on [EAS](https://expo.dev/eas). Install its command and connect the app to a project of your account:

```bash
pnpm add --global eas-cli
cd apps/mobile
eas init
```

`eas init` cannot change `app.config.ts`. Copy the project id that it prints to two places in that file: `extra.eas.projectId`, and the end of `updates.url`.

Create `apps/mobile/.env.production`. Git ignores this file. To send no usage statistics and no error reports, leave out the two PostHog values:

```bash
RUNTIME_ENV="production"
EXPO_PUBLIC_POSTHOG_KEY="<the project key>"
EXPO_PUBLIC_POSTHOG_API_HOST="<the address of PostHog>"
```

Every installed app contains the `EXPO_PUBLIC_` values, so do not put a secret in them.

The builds and the updates read these values from EAS, and not from the file. Send the file to EAS, and do it again after each change:

```bash
cd apps/mobile
eas env:push production --path .env.production
```

The command stops if your Expo account shares a variable with the same name with all its projects. Delete the shared variable first, or set the value for this project with `eas env:create`.

Then build the app from the root of the repository:

```bash
bin/mobile eas:build:android
```

### Updates without a new build

`bin/eas-update --message "Describe the update"` publishes the JavaScript code to the installed apps that have the same version. A change of native code, for example a new native package or a new icon, needs a new version and a new build.

## Production shell

`bin/web prod` opens a [Ghostty](https://ghostty.org/) window with a red theme and the values of `apps/web/.env.production`, so that you do not confuse it with a local terminal. It needs this line in your `~/.zshrc` or `~/.bashrc`:

```bash
[ -n "$EXTRA_SCRIPT" ] && source "$EXTRA_SCRIPT"
```
