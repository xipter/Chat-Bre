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
