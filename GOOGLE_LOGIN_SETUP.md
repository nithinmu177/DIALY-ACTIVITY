# Google Login Setup

1. Open Google Cloud Console and create an OAuth 2.0 Client ID.
2. Choose **Web application**.
3. Add these authorized JavaScript origins:
   - `http://127.0.0.1:5173`
   - `http://localhost:5173`
   - `http://10.135.27.97:5173`
   - `http://127.0.0.1:4177`
   - `http://10.135.27.97:4177`
   - Your real deployed website URL when you publish it.
4. Save the OAuth client. Google can take a minute or two to apply the change.
5. Copy `.env.example` to `.env`.
6. Replace `your-google-oauth-web-client-id.apps.googleusercontent.com` with your real **Web application** Client ID.
7. Restart the app with `npm.cmd run dev`.

If Google shows `Error 400: origin_mismatch`, copy the exact origin from your browser address bar and add it to **Authorized JavaScript origins**. For local development this project usually runs at `http://127.0.0.1:5173`. Do not include a trailing slash or path.

The server reads `.env` automatically. Each Google email gets its own saved dashboard in `server/data/users.json`.
