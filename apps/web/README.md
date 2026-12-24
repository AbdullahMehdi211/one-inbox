# One Inbox Web

The One Inbox web application is a responsive inbox dashboard for workspace teams. It connects to the NestJS API using bearer-token authentication.

## Configure and run

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL` to the API origin. The default is `http://localhost:4000`.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to register a local account or sign in. Follow the repository [clean install guide](../../CLEAN_INSTALL.md) to configure PostgreSQL, the API, worker, and Ollama.

## Checks

```bash
npm run lint
npm run build
npm run test:e2e
```

The Playwright suite starts the local API and frontend when needed. It uses the configured development database, creates synthetic test records that remain there, and calls local Ollama for classification. Do not point it at production or customer data. See [release validation](../../RELEASE_VALIDATION.md) for current results.
