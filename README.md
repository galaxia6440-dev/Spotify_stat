# LuK Spotify Stats

A personal Spotify analytics dashboard. Each visitor connects their own Spotify account and sees their own data in their browser.

## Features
- Spotify sign-in with OAuth 2.0 Authorization Code + PKCE
- Personal profile
- Top artists and tracks over 4 weeks, 6 months, or all time
- Saved playlists and recently played tracks
- Genre overview and responsive dark dashboard

## Stack
React, TypeScript, Vite and Spotify Web API.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
4. Add `http://localhost:5173` as a Redirect URI in the Spotify app settings.
5. Copy `.env.example` to `.env.local` and set:
   ```env
   VITE_SPOTIFY_CLIENT_ID=your_client_id
   VITE_SPOTIFY_REDIRECT_URI=http://localhost:5173
   ```
6. Run `npm run dev`.

## Deploy
Deploy to Vercel, Netlify, or another static host. Set `VITE_SPOTIFY_CLIENT_ID` and `VITE_SPOTIFY_REDIRECT_URI` in the hosting settings. Register the production redirect URI in the Spotify Developer Dashboard.

## Multi-user and privacy
- Each visitor authorizes their own Spotify account.
- OAuth uses PKCE. No client secret is shipped to the browser.
- Tokens stay in sessionStorage for the current browser tab.
- No listening data is sent to a custom backend.
- Users can disconnect with the Déconnexion button.

## Important Spotify access limit
Spotify's Personal tier currently allows the app owner plus up to five authorized users. Every tester must be added to the app's User Management allowlist using the email on their Spotify account. A successful login alone does not grant API access. A public app for a larger audience requires Spotify Business tier approval and the applicable business verification. This is a Spotify platform restriction, not a limit in this code.

Spotify can also change API access, scopes, quotas and endpoint availability.
