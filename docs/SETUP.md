# OGE — Telegram Mini App setup

## What is in this repository

- Telegram Mini App frontend with a dark responsive interface.
- Express backend that validates Telegram Web App initData on every API request.
- Personal task CRUD: title, description, deadline, priority, status and notes.
- Optional material links and private file attachments (up to 10 MB).
- Supabase PostgreSQL and private Storage bucket schema.

## 1. Create Supabase project

1. Create a Supabase project.
2. Open SQL Editor and run `supabase/schema.sql`.
3. In Project Settings → API, copy the Project URL and service_role key.
4. Keep the service_role key only in server environment variables. Never put it in frontend code or Git.

## 2. Create Telegram bot

1. Create a bot with @BotFather and keep its token private.
2. Deploy this app to a public HTTPS host.
3. Configure the Mini App URL / Main App URL in BotFather.
4. Add a menu button or Main App launch button for users to open the Mini App.
5. Open the app from Telegram. A regular browser session is intentionally not authenticated.

Telegram initData is verified server-side. Do not use initDataUnsafe as an authentication source.

## 3. Environment variables

Copy `.env.example` to `.env` and set:

- TELEGRAM_BOT_TOKEN
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- PORT (optional; defaults to 3000)

Never commit `.env`.

## 4. Run locally

Requires Node.js 20+.

```sh
npm install
npm run dev
```

For Telegram testing, expose the local server through an HTTPS tunnel and configure that URL in BotFather.

## 5. Deploy

Set the same environment variables in the hosting provider, use `npm start`, and configure the public HTTPS URL in BotFather. The host must support a long-running Node.js Express process.

## Security notes

- The backend verifies Telegram initData and rejects expired or invalid signatures.
- All task queries are scoped to the verified Telegram user ID.
- Supabase service role key is server-only.
- Database RLS is enabled; no public browser policies are created.
- Task files are stored in a private bucket and served through short-lived signed URLs.
- The initial implementation allows PDF, JPEG, PNG, WebP, TXT, DOCX and XLSX files up to 10 MB.

## Not included yet

- Consultation scheduling and reminders.
- Push notifications / Telegram bot reminder jobs.
- Editing or deleting existing task links from the UI.
