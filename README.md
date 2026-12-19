# Chat-Bre

Everything you need to build this SvelteKit project, powered by [`sv`](https://github.com/sveltejs/cli) and running exclusively on the [Bun](https://bun.sh) runtime (`@sveltejs/adapter-bun`).

> [!IMPORTANT]
> This project is intended to be installed, developed, built, and run **only with the Bun runtime**. Do not use Node.js, `npm`, `npx`, `pnpm`, or `yarn`.

## Prerequisites

- [Bun](https://bun.sh) installed on your machine.

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
bunx --bun sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
bunx --bun sv@1.7.1 create --template minimal --types ts --add tailwindcss="plugins:typography,forms" sveltekit-adapter="adapter:bun" ai-tools="ide:gemini,claude-code,vscode+delivery:plugin+tools:mcp,svelte-code-writer,svelte-core-bestpractices,svelte-file-editor+mcpSetup:local+agentsMd:yes+optInSkills:none" --install bun .
```

## Adding features

Add features to your project with `sv add`:

```sh
bunx --bun sv add
```

For example, to add Tailwind CSS:

```sh
bunx --bun sv add tailwindcss
```

## Developing

Install dependencies with Bun:

```sh
bun install
```

Start the development server using the Bun runtime:

```sh
bun run --bun dev

# or start the server and open the app in a new browser tab
bun run --bun dev --open
```

To run type checks:

```sh
bun run --bun check

# or in watch mode
bun run --bun check:watch
```

## User notifications and working hours

Apply the migration in `supabase/migrations/` to the Supabase project before deploying the app. It adds personal notification preferences, push subscriptions, in-app notifications, working-hour schedules, and round-robin routing state.

Web Push is optional. Generate one VAPID key pair and configure the public key for the browser and the private key only on the server:

```sh
bunx --bun web-push generate-vapid-keys
```

Set `PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in the deployment environment. Set `WEBHOOK_INGEST_SECRET` to a random secret of at least 32 characters to enable inbound customer messages; without it, the endpoint remains disabled.

Web Push requires browser notification permission and a secure context. SvelteKit does not bundle the service worker during development, so test push registration and delivery on a production deployment or preview; in-app and realtime notifications can still be tested in development.
Personal notification quiet hours are disabled by default; when enabled, notifications remain in the in-app inbox outside that schedule while push and sound are withheld.

The inbound endpoint is `POST /api/webhooks/incoming` and expects a bearer token plus a connected channel and a contact identifier:

```json
{
  "channelId": 1,
  "externalMessageId": "provider-message-id",
  "contact": {
    "name": "Nama Pelanggan",
    "externalId": "provider-contact-id",
    "phone": "+6281100000000"
  },
  "message": "Isi pesan pelanggan"
}
```

Use the channel ID from the same workspace as the configured webhook integration. `externalMessageId` is recommended so retried provider events are safely deduplicated.

## Building

To create a production version of your app using the Bun runtime:

```sh
bun run --bun build
```

Run the production server with Bun:

```sh
bun ./build
```

You can also preview the production build with:

```sh
bun run --bun preview
```
