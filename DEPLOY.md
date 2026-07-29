# Deploy Online

Use these settings on a Node host such as Render, Railway, Fly.io, or a VPS.

## Build and Start

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Node version: `20` or newer

The Express server serves both `/api` and the built Vite app from `dist`.

## Environment Variables

Set these on your host:

- `GOOGLE_CLIENT_ID`: your Google OAuth web client ID
- `ADMIN_EMAILS`: comma-separated admin email addresses
- `OPENAI_API_KEY`: optional, enables AI report generation
- `OPENAI_MODEL`: optional, defaults to `gpt-4o-mini`

Do not upload your local `.env` file publicly.

## Google Login

After the host gives you a public URL, add that exact origin to your Google OAuth client:

- `https://your-site.example`

Use only the origin. Do not include a trailing slash or path.
