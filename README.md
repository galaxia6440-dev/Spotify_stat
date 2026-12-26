# LuK Spotify Stats

A personal Spotify analytics dashboard. Every visitor signs in with their own Spotify account. The app reads that user's Spotify data in their own browser session.

## Run locally
1. Install Node.js 20+.
2. Run `npm install`.
3. Create an app at https://developer.spotify.com/dashboard and add `http://localhost:5173` as a Redirect URI.
4. Copy `.env.example` to `.env.local` and set `VITE_SPOTIFY_CLIENT_ID` and `VITE_SPOTIFY_REDIRECT_URI`.
5. Run `npm run dev`.

## Deploy
Deploy to Vercel or Netlify. Set `VITE_SPOTIFY_CLIENT_ID` and `VITE_SPOTIFY_REDIRECT_URI` in the host settings. Register the production redirect URI in Spotify Developer Dashboard.

## Multi-user privacy
Each visitor authorizes their own Spotify account using OAuth Authorization Code with PKCE. No client secret is used in the browser. Tokens are held in sessionStorage for that browser tab. No listening data is sent to a custom backend. Spotify controls API access and may restrict endpoints or developer-mode users.