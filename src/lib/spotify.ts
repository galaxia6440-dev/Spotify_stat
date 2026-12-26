const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined;
const REDIRECT_URI = (import.meta.env.VITE_SPOTIFY_REDIRECT_URI as string | undefined) || window.location.origin;
const AUTH_ENDPOINT = "https://accounts.spotify.com/authorize";
const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
const API_BASE = "https://api.spotify.com/v1";
const TOKEN_KEY = "luk_spotify_token";
const VERIFIER_KEY = "luk_spotify_pkce_verifier";
const STATE_KEY = "luk_spotify_oauth_state";

const SCOPES = [
  "user-read-private",
  "user-read-email",
  "user-top-read",
  "user-read-recently-played",
  "user-read-currently-playing",
  "user-read-playback-state",
  "playlist-read-private",
  "playlist-read-collaborative"
].join(" ");

export type SpotifyToken = {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  token_type: string;
};

export type SpotifyImage = { url: string; width?: number; height?: number };
export type SpotifyArtist = { id: string; name: string; images?: SpotifyImage[]; genres?: string[]; followers?: { total: number }; popularity?: number; external_urls?: { spotify: string } };
export type SpotifyTrack = {
  id: string;
  name: string;
  artists: { id: string; name: string }[];
  album: { name: string; images: SpotifyImage[] };
  duration_ms: number;
  popularity?: number;
  preview_url?: string | null;
  external_urls?: { spotify: string };
};
export type SpotifyPlaylist = { id: string; name: string; images: SpotifyImage[]; tracks: { total: number }; owner: { display_name: string }; public: boolean | null };
export type SpotifyProfile = { id: string; display_name: string; email?: string; images: SpotifyImage[]; country?: string; followers: { total: number }; product?: string };

export function hasSpotifyConfig() {
  return Boolean(CLIENT_ID && CLIENT_ID !== "your_spotify_client_id");
}

function base64UrlEncode(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(value: string) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
}

function randomString(length: number) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (value) => chars[value % chars.length]).join("");
}

export async function loginWithSpotify() {
  if (!CLIENT_ID) throw new Error("Il manque le Client ID Spotify. Configure le fichier .env.local.");
  const verifier = randomString(64);
  const challenge = base64UrlEncode(new Uint8Array(await sha256(verifier)));
  const state = randomString(24);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(STATE_KEY, state);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    scope: SCOPES,
    redirect_uri: REDIRECT_URI,
    code_challenge_method: "S256",
    code_challenge: challenge,
    state
  });
  window.location.assign(`${AUTH_ENDPOINT}?${params.toString()}`);
}

export async function handleSpotifyCallback(): Promise<boolean> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const returnedState = params.get("state");
  const error = params.get("error");
  if (error) {
    window.history.replaceState({}, document.title, window.location.pathname);
    throw new Error(error === "access_denied" ? "Connexion Spotify annulée." : `Erreur Spotify : ${error}`);
  }
  if (!code) return false;

  const expectedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  window.history.replaceState({}, document.title, window.location.pathname);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);

  if (!returnedState || returnedState !== expectedState || !verifier) {
    throw new Error("La vérification de sécurité a échoué. Relance la connexion Spotify.");
  }

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: CLIENT_ID || "",
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || "Impossible de récupérer le jeton Spotify.");
  saveToken(data);
  return true;
}

function saveToken(data: { access_token: string; refresh_token?: string; expires_in: number; token_type: string }) {
  const token: SpotifyToken = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    token_type: data.token_type
  };
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(token));
}

function readToken(): SpotifyToken | null {
  const raw = sessionStorage.getItem(TOKEN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SpotifyToken;
  } catch {
    sessionStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

async function getValidToken(): Promise<string> {
  const token = readToken();
  if (!token) throw new Error("Connecte ton compte Spotify pour continuer.");
  if (token.expires_at > Date.now() + 60_000) return token.access_token;
  if (!token.refresh_token) {
    sessionStorage.removeItem(TOKEN_KEY);
    throw new Error("Ta session Spotify a expiré. Reconnecte-toi.");
  }

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: CLIENT_ID || "",
      grant_type: "refresh_token",
      refresh_token: token.refresh_token
    })
  });
  const data = await response.json();
  if (!response.ok) {
    sessionStorage.removeItem(TOKEN_KEY);
    throw new Error("Ta session Spotify a expiré. Reconnecte-toi.");
  }
  saveToken({ ...data, refresh_token: data.refresh_token || token.refresh_token });
  return data.access_token as string;
}

export async function spotifyFetch<T>(path: string): Promise<T> {
  const accessToken = await getValidToken();
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (response.status === 401) {
    sessionStorage.removeItem(TOKEN_KEY);
    throw new Error("Spotify a fermé ta session. Reconnecte-toi.");
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error?.message || `Erreur Spotify (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export function isLoggedIn() {
  return Boolean(readToken());
}

export function logoutSpotify() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
}

export function formatDuration(ms: number) {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes} min ${String(seconds).padStart(2, "0")} s`;
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("fr-FR").format(value);
}