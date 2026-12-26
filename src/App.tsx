import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity, ArrowUpRight, BarChart3, Clock3, Disc3, Headphones,
  Heart, LayoutDashboard, ListMusic, LogOut, Music2, RefreshCw,
  ShieldCheck, Sparkles, UserRound, Users, X
} from "lucide-react";
import {
  formatDuration, formatNumber, handleSpotifyCallback, hasSpotifyConfig,
  isLoggedIn, loginWithSpotify, logoutSpotify, spotifyFetch,
  type SpotifyArtist, type SpotifyPlaylist, type SpotifyProfile, type SpotifyTrack
} from "./lib/spotify";

type Section = "overview" | "artists" | "tracks" | "playlists" | "history";
type TimeRange = "short_term" | "medium_term" | "long_term";
type ApiList<T> = { items: T[]; total?: number };
type RecentItem = { track: SpotifyTrack; played_at: string };

const ranges: { id: TimeRange; label: string }[] = [
  { id: "short_term", label: "4 semaines" },
  { id: "medium_term", label: "6 mois" },
  { id: "long_term", label: "Tout temps" }
];

const navItems: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Vue générale", icon: LayoutDashboard },
  { id: "artists", label: "Artistes", icon: Users },
  { id: "tracks", label: "Titres", icon: Music2 },
  { id: "playlists", label: "Playlists", icon: ListMusic },
  { id: "history", label: "Écoutes récentes", icon: Clock3 }
];

function imageOf(images?: { url: string }[]) {
  return images?.[0]?.url || "";
}

function App() {
  const [connected, setConnected] = useState(isLoggedIn());
  const [profile, setProfile] = useState<SpotifyProfile | null>(null);
  const [artists, setArtists] = useState<SpotifyArtist[]>([]);
  const [tracks, setTracks] = useState<SpotifyTrack[]>([]);
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [range, setRange] = useState<TimeRange>("medium_term");
  const [section, setSection] = useState<Section>("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);

  const loadData = useCallback(async () => {
    if (!isLoggedIn()) return;
    setLoading(true);
    setError("");
    try {
      const [me, topArtists, topTracks, userPlaylists, recentTracks] = await Promise.all([
        spotifyFetch<SpotifyProfile>("/me"),
        spotifyFetch<ApiList<SpotifyArtist>>(`/me/top/artists?time_range=${range}&limit=10`),
        spotifyFetch<ApiList<SpotifyTrack>>(`/me/top/tracks?time_range=${range}&limit=10`),
        spotifyFetch<ApiList<SpotifyPlaylist>>("/me/playlists?limit=20"),
        spotifyFetch<{ items: RecentItem[] }>("/me/player/recently-played?limit=20")
      ]);
      setProfile(me);
      setArtists(topArtists.items || []);
      setTracks(topTracks.items || []);
      setPlaylists(userPlaylists.items || []);
      setRecent(recentTracks.items || []);
      setLoadedAt(new Date());
      setConnected(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
      if (!isLoggedIn()) setConnected(false);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    let active = true;
    handleSpotifyCallback()
      .then((didConnect) => {
        if (active && (didConnect || isLoggedIn())) {
          setConnected(true);
          void loadData();
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Connexion impossible.");
      });
    return () => { active = false; };
  }, [loadData]);

  useEffect(() => {
    if (connected) void loadData();
  }, [connected, loadData]);

  const averageDuration = useMemo(() => {
    if (!tracks.length) return "0 min";
    const average = tracks.reduce((sum, track) => sum + track.duration_ms, 0) / tracks.length;
    return `${Math.round(average / 60000)} min`;
  }, [tracks]);

  const uniqueGenres = useMemo(() => {
    const counts = new Map<string, number>();
    artists.forEach((artist) => artist.genres?.forEach((genre) => counts.set(genre, (counts.get(genre) || 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [artists]);

  function signOut() {
    logoutSpotify();
    setConnected(false);
    setProfile(null);
    setArtists([]);
    setTracks([]);
    setPlaylists([]);
    setRecent([]);
    setError("");
  }

  if (!connected) {
    return (
      <main className="login-screen">
        <div className="login-glow login-glow-one" />
        <div className="login-glow login-glow-two" />
        <header className="login-top"><div className="brand"><span className="brand-mark"><Activity size={19} /></span><span>LuK<span className="brand-accent">.</span></span></div><span className="top-label">PERSONAL MUSIC ANALYTICS</span></header>
        <section className="login-content">
          <div className="eyebrow"><span className="pulse-dot" /> YOUR MUSIC. YOUR DATA.</div>
          <h1>Ton univers musical,<br /><span>en chiffres.</span></h1>
          <p className="login-description">Retrouve tes artistes préférés, tes titres les plus écoutés et tes habitudes musicales dans un espace personnel.</p>
          <div className="login-features">
            <div><BarChart3 size={18} /><span>Statistiques détaillées</span></div>
            <div><ShieldCheck size={18} /><span>Connexion Spotify sécurisée</span></div>
            <div><Sparkles size={18} /><span>Ton profil musical</span></div>
          </div>
          <button className="spotify-button" onClick={() => void loginWithSpotify().catch((err) => setError(err.message))} disabled={!hasSpotifyConfig()}>
            <span className="spotify-symbol">●</span> Se connecter avec Spotify <ArrowUpRight size={18} />
          </button>
          {!hasSpotifyConfig() && <p className="setup-hint">Configuration requise : ajoute ton Client ID Spotify dans le fichier .env.local.</p>}
          {error && <p className="error-message">{error}</p>}
          <p className="login-note">Chaque utilisateur se connecte avec son propre compte Spotify.</p>
        </section>
        <footer className="login-footer"><span>LuK SPOTIFY STATS</span><span>BUILT FOR MUSIC LOVERS</span></footer>
      </main>
    );
  }

  const pageTitle = navItems.find((item) => item.id === section)?.label || "Vue générale";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand sidebar-brand"><span className="brand-mark"><Activity size={19} /></span><span>LuK<span className="brand-accent">.</span></span></div>
        <div className="side-caption">ESPACE PERSONNEL</div>
        <nav className="side-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={section === item.id ? "nav-link active" : "nav-link"} onClick={() => setSection(item.id)}><Icon size={18} /><span>{item.label}</span>{section === item.id && <span className="nav-indicator" />}</button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card"><ShieldCheck size={17} /><div><strong>Tes données restent à toi</strong><span>Session privée sur cet appareil.</span></div></div>
          <button className="nav-link logout-link" onClick={signOut}><LogOut size={18} /><span>Déconnexion</span></button>
          <div className="sidebar-version">LUK SPOTIFY STATS <span>v1.0</span></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><div className="breadcrumb">ESPACE PERSONNEL <span>/</span> {pageTitle.toUpperCase()}</div><h2>{pageTitle}</h2></div>
          <div className="topbar-actions">
            <button className="icon-button" title="Actualiser les statistiques" onClick={() => void loadData()} disabled={loading}><RefreshCw size={17} className={loading ? "spin" : ""} /></button>
            <div className="profile-chip">
              {imageOf(profile?.images) ? <img src={imageOf(profile?.images)} alt="" /> : <span className="avatar-fallback"><UserRound size={17} /></span>}
              <div><strong>{profile?.display_name || "Mon compte"}</strong><span>Connecté à Spotify</span></div>
            </div>
          </div>
        </header>

        <div className="content">
          {error && <div className="error-banner"><span>{error}</span><button onClick={() => setError("")}><X size={16} /></button></div>}
          <section className="welcome-row">
            <div><div className="eyebrow"><span className="pulse-dot" /> TON ESPACE MUSICAL</div><h1>Salut, {profile?.display_name?.split(" ")[0] || "toi"} <span className="wave">✦</span></h1><p>Voici ce qui tourne dans tes écouteurs.</p></div>
            <div className="range-switch">{ranges.map((item) => <button key={item.id} className={range === item.id ? "selected" : ""} onClick={() => setRange(item.id)}>{item.label}</button>)}</div>
          </section>

          {loading && !loadedAt ? <div className="loading-panel"><div className="loader" /><span>Récupération de tes statistiques Spotify...</span></div> : (
            <>
              <section className="stats-grid">
                <StatCard icon={<Users size={18} />} label="Artistes favoris" value={String(artists.length)} detail="Dans ton top actuel" />
                <StatCard icon={<Music2 size={18} />} label="Titres favoris" value={String(tracks.length)} detail="Dans ton top actuel" />
                <StatCard icon={<ListMusic size={18} />} label="Playlists" value={formatNumber(playlists.length)} detail="Dans ta bibliothèque" />
                <StatCard icon={<Headphones size={18} />} label="Durée moyenne" value={averageDuration} detail="Par titre de ton top" />
              </section>

              {section === "overview" && <div className="dashboard-grid">
                <section className="panel top-panel"><PanelHeading icon={<Users size={17} />} title="Tes artistes du moment" subtitle="Ceux qui rythment tes journées" action={() => setSection("artists")} /><div className="rank-list">{artists.slice(0, 5).map((artist, index) => <ArtistRow key={artist.id} artist={artist} index={index} />)}{!artists.length && <EmptyState text="Aucun artiste à afficher pour cette période." />}</div></section>
                <section className="panel top-panel"><PanelHeading icon={<Music2 size={17} />} title="Tes titres préférés" subtitle="Ton classement personnel" action={() => setSection("tracks")} /><div className="rank-list">{tracks.slice(0, 5).map((track, index) => <TrackRow key={track.id} track={track} index={index} />)}{!tracks.length && <EmptyState text="Aucun titre à afficher pour cette période." />}</div></section>
                <section className="panel genre-panel"><PanelHeading icon={<Disc3 size={17} />} title="Tes genres musicaux" subtitle="Les styles présents chez tes artistes" /><div className="genre-list">{uniqueGenres.map(([genre, count], index) => <div className="genre-row" key={genre}><span className="genre-index">0{index + 1}</span><span className="genre-name">{genre}</span><span className="genre-count">{count} artiste{count > 1 ? "s" : ""}</span></div>)}{!uniqueGenres.length && <EmptyState text="Les genres apparaîtront ici." />}</div></section>
                <section className="panel recent-panel"><PanelHeading icon={<Clock3 size={17} />} title="Dernières écoutes" subtitle="Tes titres écoutés récemment" action={() => setSection("history")} /><div className="recent-list">{recent.slice(0, 5).map((item, index) => <RecentRow key={item.track.id + item.played_at} item={item} index={index} />)}{!recent.length && <EmptyState text="Aucune écoute récente disponible." />}</div></section>
              </div>}

              {section === "artists" && <section className="panel full-panel"><PanelHeading icon={<Users size={17} />} title="Ton classement d'artistes" subtitle="Classement selon tes écoutes Spotify" /><div className="expanded-grid">{artists.map((artist, index) => <ArtistTile key={artist.id} artist={artist} index={index} />)}</div>{!artists.length && <EmptyState text="Aucun artiste à afficher." />}</section>}
              {section === "tracks" && <section className="panel full-panel"><PanelHeading icon={<Music2 size={17} />} title="Ton classement de titres" subtitle="Les morceaux que tu écoutes le plus" /><div className="expanded-grid">{tracks.map((track, index) => <TrackTile key={track.id} track={track} index={index} />)}</div>{!tracks.length && <EmptyState text="Aucun titre à afficher." />}</section>}
              {section === "playlists" && <section className="panel full-panel"><PanelHeading icon={<ListMusic size={17} />} title="Ta bibliothèque" subtitle="Tes playlists Spotify" /><div className="playlist-grid">{playlists.map((playlist) => <a className="playlist-card" href={`https://open.spotify.com/playlist/${playlist.id}`} target="_blank" rel="noreferrer" key={playlist.id}><div className="playlist-cover">{imageOf(playlist.images) ? <img src={imageOf(playlist.images)} alt="" /> : <ListMusic size={28} />}</div><strong>{playlist.name}</strong><span>{playlist.tracks.total} titres</span></a>)}</div>{!playlists.length && <EmptyState text="Aucune playlist trouvée." />}</section>}
              {section === "history" && <section className="panel full-panel"><PanelHeading icon={<Clock3 size={17} />} title="Écoutes récentes" subtitle="Tes 20 dernières écoutes disponibles" /><div className="history-list">{recent.map((item, index) => <RecentRow key={item.track.id + item.played_at} item={item} index={index} />)}</div>{!recent.length && <EmptyState text="Aucune écoute récente disponible." />}</section>}
              <footer className="content-footer"><span>DONNÉES FOURNIES PAR SPOTIFY</span><span>{loadedAt ? `Actualisé à ${loadedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : "En attente des données"}</span></footer>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return <article className="stat-card"><div className="stat-top"><span className="stat-icon">{icon}</span><span className="stat-dot" /></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div></article>;
}

function PanelHeading({ icon, title, subtitle, action }: { icon: ReactNode; title: string; subtitle: string; action?: () => void }) {
  return <div className="panel-heading"><div className="panel-title-icon">{icon}</div><div className="panel-title-copy"><h3>{title}</h3><p>{subtitle}</p></div>{action && <button className="text-action" onClick={action}>Tout voir <ArrowUpRight size={15} /></button>}</div>;
}

function ArtistRow({ artist, index }: { artist: SpotifyArtist; index: number }) {
  return <div className="rank-row"><span className="rank-number">{String(index + 1).padStart(2, "0")}</span><img className="rank-cover artist-cover" src={imageOf(artist.images)} alt="" /><div className="rank-copy"><strong>{artist.name}</strong><span>{artist.genres?.slice(0, 2).join(" · ") || "Artiste"}</span></div><span className="rank-trailing">{artist.followers ? formatNumber(artist.followers.total) : ""}</span></div>;
}

function TrackRow({ track, index }: { track: SpotifyTrack; index: number }) {
  return <div className="rank-row"><span className="rank-number">{String(index + 1).padStart(2, "0")}</span><img className="rank-cover" src={imageOf(track.album.images)} alt="" /><div className="rank-copy"><strong>{track.name}</strong><span>{track.artists.map((artist) => artist.name).join(", ")}</span></div><span className="rank-trailing">{formatDuration(track.duration_ms)}</span></div>;
}

function ArtistTile({ artist, index }: { artist: SpotifyArtist; index: number }) {
  return <a className="expanded-tile" href={artist.external_urls?.spotify || "#"} target="_blank" rel="noreferrer"><span className="tile-rank">#{index + 1}</span><img src={imageOf(artist.images)} alt="" /><div><strong>{artist.name}</strong><span>{artist.genres?.slice(0, 2).join(" · ") || "Artiste"}</span></div><ArrowUpRight size={16} /></a>;
}

function TrackTile({ track, index }: { track: SpotifyTrack; index: number }) {
  return <a className="expanded-tile" href={track.external_urls?.spotify || "#"} target="_blank" rel="noreferrer"><span className="tile-rank">#{index + 1}</span><img src={imageOf(track.album.images)} alt="" /><div><strong>{track.name}</strong><span>{track.artists.map((artist) => artist.name).join(", ")}</span></div><span className="tile-duration">{formatDuration(track.duration_ms)}</span></a>;
}

function RecentRow({ item, index }: { item: RecentItem; index: number }) {
  const date = new Date(item.played_at);
  return <div className="rank-row recent-row"><span className="rank-number">{String(index + 1).padStart(2, "0")}</span><img className="rank-cover" src={imageOf(item.track.album.images)} alt="" /><div className="rank-copy"><strong>{item.track.name}</strong><span>{item.track.artists.map((artist) => artist.name).join(", ")}</span></div><span className="recent-time">{date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })} · {date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span></div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="empty-state"><Heart size={18} /><span>{text}</span></div>;
}

export default App;